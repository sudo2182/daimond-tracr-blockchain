module.exports = {
  name: 'diamond-network',
  version: '1.0.0',
  client: {
    organization: 'MinerOrg',
    connection: {
      timeout: {
        peer: { endorser: '300' },
        orderer: '300'
      }
    }
  },
  channels: {
    diamondchannel: {
      orderers: ['orderer.orderer.diamond.com'],
      peers: {
        'peer0.miner.diamond.com': {
          endorsingPeer: true,
          chaincodeQuery: true,
          ledgerQuery: true,
          eventSource: true
        },
        'peer0.retailer.diamond.com': {
          endorsingPeer: true,
          chaincodeQuery: true,
          ledgerQuery: true,
          eventSource: true
        },
        'peer0.cutter.diamond.com': {
          endorsingPeer: true,
          chaincodeQuery: true,
          ledgerQuery: true,
          eventSource: true
        },
        'peer0.certifier.diamond.com': {
          endorsingPeer: true,
          chaincodeQuery: true,
          ledgerQuery: true,
          eventSource: true
        }
      }
    }
  },
  organizations: {
    MinerOrg: {
      mspid: 'MinerOrgMSP',
      peers: ['peer0.miner.diamond.com'],
      certificateAuthorities: ['ca.miner.diamond.com'],
      adminPrivateKeyPath:
        '../network/organizations/peerOrganizations/miner.diamond.com/users/Admin@miner.diamond.com/msp/keystore',
      adminCertPath:
        '../network/organizations/peerOrganizations/miner.diamond.com/users/Admin@miner.diamond.com/msp/signcerts/cert.pem'
    },
    RetailerOrg: {
      mspid: 'RetailerOrgMSP',
      peers: ['peer0.retailer.diamond.com'],
      certificateAuthorities: ['ca.retailer.diamond.com'],
      adminPrivateKeyPath:
        '../network/organizations/peerOrganizations/retailer.diamond.com/users/Admin@retailer.diamond.com/msp/keystore',
      adminCertPath:
        '../network/organizations/peerOrganizations/retailer.diamond.com/users/Admin@retailer.diamond.com/msp/signcerts/cert.pem'
    },
    CutterOrg: {
      mspid: 'CutterOrgMSP',
      peers: ['peer0.cutter.diamond.com'],
      certificateAuthorities: ['ca.cutter.diamond.com'],
      adminPrivateKeyPath:
        '../network/organizations/peerOrganizations/cutter.diamond.com/users/Admin@cutter.diamond.com/msp/keystore',
      adminCertPath:
        '../network/organizations/peerOrganizations/cutter.diamond.com/users/Admin@cutter.diamond.com/msp/signcerts/cert.pem'
    },
    CertifierOrg: {
      mspid: 'CertifierOrgMSP',
      peers: ['peer0.certifier.diamond.com'],
      certificateAuthorities: ['ca.certifier.diamond.com'],
      adminPrivateKeyPath:
        '../network/organizations/peerOrganizations/certifier.diamond.com/users/Admin@certifier.diamond.com/msp/keystore',
      adminCertPath:
        '../network/organizations/peerOrganizations/certifier.diamond.com/users/Admin@certifier.diamond.com/msp/signcerts/cert.pem'
    }
  },
  orderers: {
    'orderer.orderer.diamond.com': {
      url: 'grpc://localhost:7050'
    }
  },
  peers: {
    'peer0.miner.diamond.com': {
      url: 'grpc://localhost:7051'
    },
    'peer0.retailer.diamond.com': {
      url: 'grpc://localhost:9051'
    },
    'peer0.cutter.diamond.com': {
      url: 'grpc://localhost:11051'
    },
    'peer0.certifier.diamond.com': {
      url: 'grpc://localhost:12051'
    }
  }
};