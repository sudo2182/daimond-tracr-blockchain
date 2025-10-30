// chaincode/diamond-contract/lib/diamondContract.js

'use strict';

const { Contract } = require('fabric-contract-api');

class DiamondContract extends Contract {

    // Initialize ledger with sample data (optional)
    async initLedger(ctx) {
        console.info('============= START : Initialize Ledger ===========');
        
        const diamonds = [
            {
                diamondId: 'DIA_SAMPLE_001',
                attributes: {
                    carat: 1.25,
                    color: 'D',
                    clarity: 'VVS1',
                    cut: 'Excellent',
                    shape: 'Round'
                },
                origin: {
                    country: 'Botswana',
                    mine: 'Jwaneng Mine',
                    location: 'Jwaneng, Botswana',
                    gpsCoordinates: { latitude: -24.6022, longitude: 24.7461 },
                    kimberleyProcessCert: 'KP-2025-BTW-001234'
                },
                digitalTwin: {
                    primaryHash: 'a1b2c3d4e5f6...',
                    storageUrl: 'mongodb://diamond_001',
                    scanType: '3D_MESH',
                    scanDate: new Date().toISOString()
                },
                stage: 'ROUGH',
                owner: 'MinerOrg',
                ownerOrg: 'MinerOrgMSP',
                verificationStatus: {
                    verified: true,
                    lastVerificationDate: new Date().toISOString(),
                    verificationCount: 1,
                    averageConfidence: 100.0
                },
                registeredDate: new Date().toISOString(),
                lastUpdated: new Date().toISOString()
            }
        ];

        for (const diamond of diamonds) {
            await ctx.stub.putState(diamond.diamondId, Buffer.from(JSON.stringify(diamond)));
            console.info(`Diamond ${diamond.diamondId} initialized`);
        }

        console.info('============= END : Initialize Ledger ===========');
    }

    // ==========================================
    // REGISTRATION & DIGITAL TWIN FUNCTIONS
    // ==========================================

    async registerDiamondWithTwin(ctx, diamondId, attributesJSON, digitalTwinHash, twinStorageUrl, originJSON) {
        // MSP enforcement: Only MinerOrgMSP can register new diamonds
        const mspId = ctx.clientIdentity.getMSPID();
        if (mspId !== 'MinerOrgMSP') {
            throw new Error('Only miners can register diamonds.');
        }
        console.info('============= START : Register Diamond with Digital Twin ===========');

        // Check if diamond already exists
        const exists = await this.diamondExists(ctx, diamondId);
        if (exists) {
            throw new Error(`Diamond ${diamondId} already exists`);
        }

        // Parse JSON inputs
        const attributes = JSON.parse(attributesJSON);
        const origin = JSON.parse(originJSON);

        // Validate country of origin (conflict diamond check)
        this._validateOrigin(origin.country);

        // Get submitter identity
        const clientIdentity = ctx.clientIdentity;
        const owner = clientIdentity.getID();
        const ownerOrg = clientIdentity.getMSPID();

        // Use deterministic tx timestamp
        const txTime = this._getTxTimestampISO(ctx);

        // Create diamond record
        const diamond = {
            docType: 'diamond',
            diamondId: diamondId,
            attributes: {
                carat: parseFloat(attributes.carat),
                color: attributes.color,
                clarity: attributes.clarity,
                cut: attributes.cut,
                shape: attributes.shape
            },
            origin: {
                country: origin.country,
                mine: origin.mine,
                location: origin.location,
                gpsCoordinates: origin.gpsCoordinates,
                kimberleyProcessCert: origin.kimberleyProcessCert
            },
            digitalTwin: {
                primaryHash: digitalTwinHash,
                storageUrl: twinStorageUrl,
                scanType: '3D_MESH',
                scanDate: txTime,
                scanDevice: 'SCANNER_MODEL_X'
            },
            stage: 'ROUGH',
            owner: owner,
            ownerOrg: ownerOrg,
            verificationStatus: {
                verified: true,
                lastVerificationDate: txTime,
                verificationCount: 1,
                averageConfidence: 100.0
            },
            registeredDate: txTime,
            lastUpdated: txTime
        };

        // Store on blockchain
        await ctx.stub.putState(diamondId, Buffer.from(JSON.stringify(diamond)));

        // Emit event
        const eventPayload = Buffer.from(JSON.stringify({
            diamondId: diamondId,
            owner: owner,
            country: origin.country,
            timestamp: txTime
        }));
        ctx.stub.setEvent('DiamondRegistered', eventPayload);

        console.info('============= END : Register Diamond ===========');
        return JSON.stringify(diamond);
    }

    // ==========================================
    // VERIFICATION FUNCTIONS
    // ==========================================

    async verifyDiamondWithTwin(ctx, diamondId, newDigitalTwinHash, verificationDataJSON) {
        // MSP enforcement: All MSPs can verify
        // (No MSP restriction here)
        console.info('============= START : Verify Diamond ===========');

        // Retrieve diamond
        const diamondBytes = await ctx.stub.getState(diamondId);
        if (!diamondBytes || diamondBytes.length === 0) {
            throw new Error(`Diamond ${diamondId} does not exist`);
        }

        const diamond = JSON.parse(diamondBytes.toString());
        const verData = JSON.parse(verificationDataJSON);

        // Compare digital twin hashes
        const originalHash = diamond.digitalTwin.primaryHash;
        const matchScore = this._calculateMatchScore(originalHash, newDigitalTwinHash, verData);

        // Determine authenticity (95% threshold)
        const isAuthentic = matchScore >= 95.0;

        // Get verifier identity
        const verifier = ctx.clientIdentity.getID();
        const txTime = this._getTxTimestampISO(ctx);

        // Create verification record
        const verification = {
            verificationId: `VER_${diamondId}_${ctx.stub.getTxID()}`,
            timestamp: txTime,
            verifier: verifier,
            originalTwinHash: originalHash,
            newTwinHash: newDigitalTwinHash,
            matchScore: matchScore,
            isAuthentic: isAuthentic,
            verificationMethod: verData.method || 'HASH_COMPARISON',
            anomaliesDetected: verData.anomalies || []
        };

        // Update diamond verification status
        diamond.verificationStatus.verificationCount += 1;
        diamond.verificationStatus.lastVerificationDate = verification.timestamp;
        diamond.verificationStatus.verified = isAuthentic;

        // Update rolling average confidence
        const totalVerifications = diamond.verificationStatus.verificationCount;
        const currentAvg = diamond.verificationStatus.averageConfidence;
        diamond.verificationStatus.averageConfidence = 
            ((currentAvg * (totalVerifications - 1)) + matchScore) / totalVerifications;

        diamond.lastUpdated = txTime;

        // Save updated diamond
        await ctx.stub.putState(diamondId, Buffer.from(JSON.stringify(diamond)));

        // Save verification record separately
        const verKey = `VERIFICATION_${verification.verificationId}`;
        await ctx.stub.putState(verKey, Buffer.from(JSON.stringify(verification)));

        // Emit event
        const eventPayload = Buffer.from(JSON.stringify({
            diamondId: diamondId,
            isAuthentic: isAuthentic,
            matchScore: matchScore,
            timestamp: txTime
        }));
        ctx.stub.setEvent('DiamondVerified', eventPayload);

        console.info('============= END : Verify Diamond ===========');
        return JSON.stringify({ verification, updatedDiamond: diamond });
    }

    // ==========================================
    // STAGE TRANSITION FUNCTIONS
    // ==========================================

    async updateDiamondStage(ctx, diamondId, newStage, newDigitalTwinHash, newTwinStorageUrl) {
        // MSP enforcement: stage-specific restrictions
        const mspId = ctx.clientIdentity.getMSPID();
        if (newStage === 'CUT' && mspId !== 'CutterOrgMSP') {
            throw new Error('Only CutterOrgMSP can update stage to CUT.');
        }
        if (newStage === 'CERTIFIED' && mspId !== 'CertifierOrgMSP') {
            throw new Error('Only CertifierOrgMSP can update stage to CERTIFIED.');
        }
        console.info('============= START : Update Diamond Stage ===========');

        const validStages = ['ROUGH', 'CUT', 'POLISHED', 'CERTIFIED', 'RETAIL', 'SOLD'];

        if (!validStages.includes(newStage)) {
            throw new Error(`Invalid stage: ${newStage}`);
        }

        const diamondBytes = await ctx.stub.getState(diamondId);
        if (!diamondBytes || diamondBytes.length === 0) {
            throw new Error(`Diamond ${diamondId} does not exist`);
        }

        const diamond = JSON.parse(diamondBytes.toString());

        // Verify stage progression (can't go backwards)
        const currentStageIndex = validStages.indexOf(diamond.stage);
        const newStageIndex = validStages.indexOf(newStage);

        if (newStageIndex <= currentStageIndex) {
            throw new Error(`Cannot transition from ${diamond.stage} to ${newStage}`);
        }

        const txTime = this._getTxTimestampISO(ctx);
        // Update stage
        const previousStage = diamond.stage;
        diamond.stage = newStage;
        diamond.lastUpdated = txTime;

        // If new digital twin provided (after cutting/polishing)
        if (newDigitalTwinHash && newTwinStorageUrl) {
            // Store previous twin as history
            if (!diamond.digitalTwin.history) {
                diamond.digitalTwin.history = [];
            }

            diamond.digitalTwin.history.push({
                hash: diamond.digitalTwin.primaryHash,
                storageUrl: diamond.digitalTwin.storageUrl,
                stage: previousStage,
                timestamp: txTime
            });

            // Update to new twin
            diamond.digitalTwin.primaryHash = newDigitalTwinHash;
            diamond.digitalTwin.storageUrl = newTwinStorageUrl;
            diamond.digitalTwin.scanDate = txTime;
        }
    await ctx.stub.putState(diamondId, Buffer.from(JSON.stringify(diamond)));

    // Emit event
    const eventPayload = Buffer.from(JSON.stringify({
        diamondId: diamondId,
        previousStage: previousStage,
        newStage: newStage,
        twinUpdated: !!newDigitalTwinHash,
        timestamp: txTime
    }));
    ctx.stub.setEvent('DiamondStageUpdated', eventPayload);

    console.info('============= END : Update Diamond Stage ===========');
    return JSON.stringify(diamond);
}

// ==========================================
// OWNERSHIP TRANSFER FUNCTIONS
// ==========================================

async transferDiamond(ctx, diamondId, newOwner, transferNotes) {
    // MSP enforcement: Only Miner/Retailer can transfer; only Retailer can transfer to customer
    const mspId = ctx.clientIdentity.getMSPID();
    if (mspId !== 'MinerOrgMSP' && mspId !== 'RetailerOrgMSP') {
        throw new Error('Only miners or retailers can transfer diamonds.');
    }
    if (/customer/i.test(String(newOwner || ''))) {
        if (mspId !== 'RetailerOrgMSP') {
            throw new Error('Only retailers can transfer diamonds to customers.');
        }
    }
    console.info('============= START : Transfer Diamond ===========');

    const diamondBytes = await ctx.stub.getState(diamondId);
    if (!diamondBytes || diamondBytes.length === 0) {
        throw new Error(`Diamond ${diamondId} does not exist`);
    }

    const diamond = JSON.parse(diamondBytes.toString());

    // Verify current owner is performing transfer
    const currentOwner = ctx.clientIdentity.getID();
    if (diamond.owner !== currentOwner) {
        throw new Error(`Only the current owner can transfer this diamond`);
    }

    const txTime = this._getTxTimestampISO(ctx);
    // Record previous owner
    const previousOwner = diamond.owner;

    // Update ownership
    diamond.owner = newOwner;
    diamond.ownerOrg = ctx.clientIdentity.getMSPID();
    diamond.lastUpdated = txTime;

    // Create transfer record
    const transfer = {
        transferId: `TXN_${diamondId}_${ctx.stub.getTxID()}`,
        diamondId: diamondId,
        from: previousOwner,
        to: newOwner,
        timestamp: txTime,
        stage: diamond.stage,
        notes: transferNotes || '',
        verificationStatus: diamond.verificationStatus.verified
    };

    await ctx.stub.putState(diamondId, Buffer.from(JSON.stringify(diamond)));

    // Store transfer record
    const transferKey = `TRANSFER_${transfer.transferId}`;
    await ctx.stub.putState(transferKey, Buffer.from(JSON.stringify(transfer)));

    // Emit event
    const eventPayload = Buffer.from(JSON.stringify(transfer));
    ctx.stub.setEvent('DiamondTransferred', eventPayload);

    console.info('============= END : Transfer Diamond ===========');
    return JSON.stringify(transfer);
}

// ==========================================
// QUERY FUNCTIONS
// ==========================================

async queryDiamond(ctx, diamondId) {
    console.info('============= START : Query Diamond ===========');

    const diamondBytes = await ctx.stub.getState(diamondId);

    if (!diamondBytes || diamondBytes.length === 0) {
        throw new Error(`Diamond ${diamondId} does not exist`);
    }

    console.info('============= END : Query Diamond ===========');
    return diamondBytes.toString();
}

async getDiamondHistory(ctx, diamondId) {
    // RBAC: History allowed for Miner or Retailer (Customer enforced at API layer)
    this._requireRole(ctx, ['miner', 'retailer']);
    console.info('============= START : Get Diamond History ===========');

    const iterator = await ctx.stub.getHistoryForKey(diamondId);
    const history = [];

    let result = await iterator.next();
    while (!result.done) {
        let isoTs = '';
        const ts = result.value.timestamp;
        if (ts) {
            let seconds = 0;
            let nanos = 0;
            if (ts.seconds && typeof ts.seconds === 'object' && ts.seconds.low !== undefined) {
                seconds = ts.seconds.low;
            } else if (typeof ts.seconds === 'number') {
                seconds = ts.seconds;
            }
            if (typeof ts.nanos === 'number') {
                nanos = ts.nanos;
            }
            const millis = (seconds * 1000) + Math.floor(nanos / 1000000);
            try { isoTs = new Date(millis).toISOString(); } catch (_) { isoTs = ''; }
        }
        const modification = {
            txId: result.value.txId,
            timestamp: isoTs,
            isDelete: result.value.isDelete,
            value: result.value.value.toString('utf8')
        };
        history.push(modification);
        result = await iterator.next();
    }

    await iterator.close();

    console.info('============= END : Get Diamond History ===========');
    return JSON.stringify(history);
}

async queryDiamondsByOrigin(ctx, country) {
    console.info('============= START : Query Diamonds by Origin ===========');

    const queryString = {
        selector: {
            docType: 'diamond',
            'origin.country': country
        }
    };

    const result = await this._getQueryResultForQueryString(ctx, JSON.stringify(queryString));

    console.info('============= END : Query Diamonds by Origin ===========');
    return result;
}

async queryDiamondsByStage(ctx, stage) {
    console.info('============= START : Query Diamonds by Stage ===========');

    const queryString = {
        selector: {
            docType: 'diamond',
            stage: stage
        }
    };

    const result = await this._getQueryResultForQueryString(ctx, JSON.stringify(queryString));

    console.info('============= END : Query Diamonds by Stage ===========');
    return result;
}

async queryUnverifiedDiamonds(ctx) {
    console.info('============= START : Query Unverified Diamonds ===========');

    const queryString = {
        selector: {
            docType: 'diamond',
            'verificationStatus.verified': false
        }
    };

    const result = await this._getQueryResultForQueryString(ctx, JSON.stringify(queryString));

    console.info('============= END : Query Unverified Diamonds ===========');
    return result;
}

async queryAllDiamonds(ctx) {
    console.info('============= START : Query All Diamonds ===========');

    const queryString = {
        selector: {
            docType: 'diamond'
        }
    };

    const result = await this._getQueryResultForQueryString(ctx, JSON.stringify(queryString));

    console.info('============= END : Query All Diamonds ===========');
    return result;
}

// ==========================================
// HELPER FUNCTIONS
// ==========================================

async diamondExists(ctx, diamondId) {
    const diamondBytes = await ctx.stub.getState(diamondId);
    return diamondBytes && diamondBytes.length > 0;
}

_validateOrigin(country) {
    // Sanctioned countries list
    const sanctionedCountries = ['RUSSIA', 'NORTH_KOREA', 'IRAN', 'SYRIA'];

    if (sanctionedCountries.includes(country.toUpperCase())) {
        throw new Error(`Cannot register diamonds from sanctioned country: ${country}`);
    }

    return true;
}

_calculateMatchScore(originalHash, newHash, verificationData) {
    // Exact hash match
    if (originalHash === newHash) {
        return 100.0;
    }

    // Attribute-based similarity
    let score = 0;

    if (verificationData.caratMatch === true) score += 25;
    if (verificationData.colorMatch === true) score += 25;
    if (verificationData.clarityMatch === true) score += 25;
    if (verificationData.dimensionsMatch === true) score += 25;

    // Apply penalties for anomalies
    if (verificationData.anomalies && verificationData.anomalies.length > 0) {
        score -= (verificationData.anomalies.length * 5);
    }

    return Math.max(0, Math.min(100, score));
}

async _getQueryResultForQueryString(ctx, queryString) {
    const iterator = await ctx.stub.getQueryResult(queryString);
    const results = [];

    let result = await iterator.next();
    while (!result.done) {
        const strValue = Buffer.from(result.value.value.toString()).toString('utf8');
        let record;
        try {
            record = JSON.parse(strValue);
        } catch (err) {
            console.log(err);
            record = strValue;
        }
        results.push(record);
        result = await iterator.next();
    }

    await iterator.close();
    return JSON.stringify(results);
}

    // Helper to derive a deterministic ISO timestamp from transaction header
    _getTxTimestampISO(ctx) {
        const ts = ctx.stub.getTxTimestamp();
        const millis = (ts.seconds.low * 1000) + Math.floor(ts.nanos / 1000000);
        return new Date(millis).toISOString();
    }

    // =============================
    // RBAC Helpers
    // =============================
    _resolveRoleFromMSP(mspid) {
        switch (String(mspid || '').trim()) {
            case 'MinerOrgMSP': return 'miner';
            case 'RetailerOrgMSP': return 'retailer';
            case 'CutterOrgMSP': return 'cutter';
            case 'CertifierOrgMSP': return 'certifier';
            default: return 'unknown';
        }
    }

    _requireRole(ctx, allowedRoles) {
        const mspid = ctx.clientIdentity.getMSPID();
        const role = this._resolveRoleFromMSP(mspid);
        if (!allowedRoles.includes(role)) {
            throw new Error(`Access denied: role '${role}' (MSP '${mspid}') not permitted`);
        }
    }
}
module.exports = DiamondContract;