// backend/utils/fabricGateway.js 

const { Gateway, Wallets } = require('fabric-network'); 
const fs = require('fs'); 
const path = require('path'); 

function loadConnectionProfile() {
  const useTls = (process.env.FABRIC_USE_TLS || 'true').toLowerCase() === 'true';
  // Lazy require based on env to avoid bundling both at startup
  const profile = useTls
    ? require('../config/connection-profile.tls')
    : require('../config/connection-profile');
  return { profile, useTls };
}

class FabricGateway { 
    constructor() { 
        this.gateway = null; 
        this.contract = null; 
        this.network = null; 
    } 

    async connect(userName = 'admin', orgName = 'MinerOrg') { 
        try { 
            // Create wallet 
            const walletPath = path.join(__dirname, '../wallet'); 
            const wallet = await Wallets.newFileSystemWallet(walletPath); 

            // Check if user exists in wallet 
            const identityLabel = userName === 'admin' ? `admin-${orgName}` : userName; 
            const identity = await wallet.get(identityLabel); 
            if (!identity) { 
                throw new Error(`Identity ${identityLabel} does not exist in wallet. Please enroll user first.`); 
            } 

            // Select connection profile (TLS or non-TLS) 
            const { profile: selectedProfile, useTls } = loadConnectionProfile();
            console.log(`[Gateway] TLS mode: ${useTls ? 'enabled' : 'disabled'}`);

            // Deep clone so we can safely mutate organization without affecting cached module
            this.gateway = new Gateway(); 
            const profile = JSON.parse(JSON.stringify(selectedProfile));
            if (!profile.client) profile.client = {};
            profile.client.organization = orgName;

            // Validate TLS cert paths when TLS is enabled
            if (useTls) {
                try {
                    const ordererName = 'orderer.orderer.diamond.com';
                    const ordererCaRel = profile.orderers?.[ordererName]?.tlsCACerts?.path;
                    if (!ordererCaRel) {
                        throw new Error('Missing orderer tlsCACerts path in profile');
                    }
                    const ordererCaPath = path.resolve(__dirname, '..', ordererCaRel);
                    if (!fs.existsSync(ordererCaPath)) {
                        throw new Error(`Orderer TLS CA not found at ${ordererCaPath}`);
                    }

                    const orgPeers = profile.organizations?.[orgName]?.peers || [];
                    const primaryPeer = orgPeers[0];
                    const peerCaRel = profile.peers?.[primaryPeer]?.tlsCACerts?.path;
                    if (!peerCaRel) {
                        throw new Error(`Missing tlsCACerts path for ${primaryPeer}`);
                    }
                    const peerCaPath = path.resolve(__dirname, '..', peerCaRel);
                    if (!fs.existsSync(peerCaPath)) {
                        throw new Error(`Peer TLS CA not found at ${peerCaPath}`);
                    }
                } catch (e) {
                    console.error(`[Gateway] TLS validation error: ${e.message}`);
                    throw e;
                }
            }
            // First try with discovery enabled; if it fails or network retrieval fails, fallback to no-discovery
            try {
                await this.gateway.connect(profile, {
                    wallet,
                    identity: identityLabel,
                    discovery: { enabled: true, asLocalhost: true }
                });
                try {
                    this.network = await this.gateway.getNetwork('diamondchannel');
                } catch (netErr) {
                    const nmsg = (netErr && netErr.message) ? netErr.message : String(netErr);
                    if (/DiscoveryService|access denied|FORBIDDEN/i.test(nmsg)) {
                        console.warn(`[Gateway] Network discovery failed ('${nmsg}'). Falling back to no-discovery.`);
                        this.gateway.disconnect();
                        this.gateway = new Gateway();
                        await this.gateway.connect(profile, {
                            wallet,
                            identity: identityLabel,
                            discovery: { enabled: false }
                        });
                        this.network = await this.gateway.getNetwork('diamondchannel');
                    } else {
                        throw netErr;
                    }
                }
            } catch (discErr) {
                const msg = (discErr && discErr.message) ? discErr.message : String(discErr);
                if (/DiscoveryService|access denied|FORBIDDEN/i.test(msg)) {
                    console.warn(`[Gateway] Discovery failed ('${msg}'). Falling back to no-discovery.`);
                    this.gateway = new Gateway();
                    await this.gateway.connect(profile, {
                        wallet,
                        identity: identityLabel,
                        discovery: { enabled: false }
                    });
                    this.network = await this.gateway.getNetwork('diamondchannel');
                } else {
                    throw discErr;
                }
            }

            // Get contract
            this.contract = this.network.getContract('diamond'); 

            console.log('✓ Connected to Fabric network'); 
            return this.contract; 

        } catch (error) { 
            console.error(`Failed to connect to Fabric network: ${error}`); 
            throw error; 
        } 
    } 

    async disconnect() { 
        if (this.gateway) { 
            this.gateway.disconnect(); 
            console.log('✓ Disconnected from Fabric network'); 
        } 
    } 

    async submitTransaction(functionName, ...args) { 
        try { 
            if (!this.contract) { 
                throw new Error('Not connected to contract. Call connect() first.'); 
            } 

            try {
                const result = await this.contract.submitTransaction(functionName, ...args);
                return JSON.parse(result.toString());
            } catch (err) {
                const msg = (err && err.message) ? err.message : String(err);
                if (/DiscoveryService|failed constructing descriptor|endorsement plan/i.test(msg)) {
                    console.warn(`[Gateway] Submit failed due to discovery ('${msg}'). Retrying with no-discovery.`);
                    // Reconnect with discovery disabled and retry once
                    const { profile: selectedProfile } = loadConnectionProfile();
                    const walletPath = path.join(__dirname, '../wallet');
                    const wallet = await Wallets.newFileSystemWallet(walletPath);
                    // Reuse the last known identity + org by inferring from client.organization
                    const orgName = (selectedProfile.client && selectedProfile.client.organization) || 'MinerOrg';
                    const identityLabel = `admin-${orgName}`;
                    this.gateway.disconnect();
                    this.gateway = new Gateway();
                    const profile = JSON.parse(JSON.stringify(selectedProfile));
                    await this.gateway.connect(profile, {
                        wallet,
                        identity: identityLabel,
                        discovery: { enabled: false }
                    });
                    this.network = await this.gateway.getNetwork('diamondchannel');
                    this.contract = this.network.getContract('diamond');
                    const retry = await this.contract.submitTransaction(functionName, ...args);
                    return JSON.parse(retry.toString());
                }
                throw err;
            }

        } catch (error) { 
            console.error(`Failed to submit transaction: ${error}`); 
            throw error; 
        } 
    } 

    async evaluateTransaction(functionName, ...args) { 
        try { 
            if (!this.contract) { 
                throw new Error('Not connected to contract. Call connect() first.'); 
            } 

            try {
                const result = await this.contract.evaluateTransaction(functionName, ...args);
                return JSON.parse(result.toString());
            } catch (err) {
                const msg = (err && err.message) ? err.message : String(err);
                if (/DiscoveryService|failed constructing descriptor|endorsement plan/i.test(msg)) {
                    console.warn(`[Gateway] Evaluate failed due to discovery ('${msg}'). Retrying with no-discovery.`);
                    const { profile: selectedProfile } = loadConnectionProfile();
                    const walletPath = path.join(__dirname, '../wallet');
                    const wallet = await Wallets.newFileSystemWallet(walletPath);
                    const orgName = (selectedProfile.client && selectedProfile.client.organization) || 'MinerOrg';
                    const identityLabel = `admin-${orgName}`;
                    this.gateway.disconnect();
                    this.gateway = new Gateway();
                    const profile = JSON.parse(JSON.stringify(selectedProfile));
                    await this.gateway.connect(profile, {
                        wallet,
                        identity: identityLabel,
                        discovery: { enabled: false }
                    });
                    this.network = await this.gateway.getNetwork('diamondchannel');
                    this.contract = this.network.getContract('diamond');
                    const retry = await this.contract.evaluateTransaction(functionName, ...args);
                    return JSON.parse(retry.toString());
                }
                throw err;
            }

        } catch (error) { 
            console.error(`Failed to evaluate transaction: ${error}`); 
            throw error; 
        } 
    } 
} 

module.exports = FabricGateway;
