// backend/utils/enrollAdmin.js 

const { Wallets } = require('fabric-network'); 
const fs = require('fs'); 
const path = require('path'); 

const ORGS = [
  { orgName: 'MinerOrg', domain: 'miner.diamond.com', mspId: 'MinerOrgMSP' },
  { orgName: 'RetailerOrg', domain: 'retailer.diamond.com', mspId: 'RetailerOrgMSP' },
  { orgName: 'CutterOrg', domain: 'cutter.diamond.com', mspId: 'CutterOrgMSP' },
  { orgName: 'CertifierOrg', domain: 'certifier.diamond.com', mspId: 'CertifierOrgMSP' }
];

async function enrollAdminForOrg(wallet, { orgName, domain, mspId }, { force = false } = {}) {
  try {
    const label = `admin-${orgName}`;
    const exists = await wallet.get(label);
    if (exists) {
      if (force) {
        console.log(`Admin for ${orgName} exists; forcing re-enrollment by overwriting ${label}`);
        await wallet.remove(label);
      } else {
        console.log(`Admin for ${orgName} already exists in wallet as ${label}`);
        return;
      }
    }

    const keyPath = path.join(
      __dirname,
      `../../network/organizations/peerOrganizations/${domain}/users/Admin@${domain}/msp/keystore`
    );
    const certDir = path.join(
      __dirname,
      `../../network/organizations/peerOrganizations/${domain}/users/Admin@${domain}/msp/signcerts`
    );

    const keyFiles = fs.readdirSync(keyPath);
    const keyFile = keyFiles[0];
    const privateKey = fs.readFileSync(path.join(keyPath, keyFile), 'utf8');
    const certFiles = fs.readdirSync(certDir);
    const certFile = certFiles.find((f) => f.endsWith('.pem')) || certFiles[0];
    const certificate = fs.readFileSync(path.join(certDir, certFile), 'utf8');

    const identity = {
      credentials: { certificate, privateKey },
      mspId,
      type: 'X.509'
    };

    await wallet.put(label, identity);
    console.log(`✓ Enrolled ${label} (${mspId}) into wallet`);
  } catch (err) {
    console.error(`✗ Failed to enroll admin for ${orgName}: ${err.message || err}`);
  }
}

async function main() {
  try {
    const walletPath = path.join(__dirname, '../wallet');
    const wallet = await Wallets.newFileSystemWallet(walletPath);
    const force = (process.env.FORCE_ENROLL || '').toLowerCase() === 'true' || process.argv.includes('--force');

    for (const org of ORGS) {
      await enrollAdminForOrg(wallet, org, { force });
    }

    console.log('✓ Admin enrollment completed for all organizations');
  } catch (error) {
    console.error(`Failed to enroll admins: ${error}`);
    process.exit(1);
  }
}

main();