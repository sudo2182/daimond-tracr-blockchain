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
      url: 'grpcs://localhost:7050',
      tlsCACerts: {
        path:
          '../network/organizations/ordererOrganizations/orderer.diamond.com/orderers/orderer.orderer.diamond.com/tls/ca.crt'
      },
      grpcOptions: {
        'ssl-target-name-override': 'orderer.orderer.diamond.com',
        hostnameOverride: 'orderer.orderer.diamond.com'
      }
    }
  },
  peers: {
    'peer0.miner.diamond.com': {
      url: 'grpcs://localhost:7051',
      tlsCACerts: {
        path:
          '../network/organizations/peerOrganizations/miner.diamond.com/peers/peer0.miner.diamond.com/tls/ca.crt'
      },
      grpcOptions: {
        'ssl-target-name-override': 'peer0.miner.diamond.com',
        hostnameOverride: 'peer0.miner.diamond.com'
      }
    },
    'peer0.retailer.diamond.com': {
      url: 'grpcs://localhost:9051',
      tlsCACerts: {
        path:
          '../network/organizations/peerOrganizations/retailer.diamond.com/peers/peer0.retailer.diamond.com/tls/ca.crt'
      },
      grpcOptions: {
        'ssl-target-name-override': 'peer0.retailer.diamond.com',
        hostnameOverride: 'peer0.retailer.diamond.com'
      }
    },
    'peer0.cutter.diamond.com': {
      url: 'grpcs://localhost:11051',
      tlsCACerts: {
        path:
          '../network/organizations/peerOrganizations/cutter.diamond.com/peers/peer0.cutter.diamond.com/tls/ca.crt'
      },
      grpcOptions: {
        'ssl-target-name-override': 'peer0.cutter.diamond.com',
        hostnameOverride: 'peer0.cutter.diamond.com'
      }
    },
    'peer0.certifier.diamond.com': {
      url: 'grpcs://localhost:12051',
      tlsCACerts: {
        path:
          '../network/organizations/peerOrganizations/certifier.diamond.com/peers/peer0.certifier.diamond.com/tls/ca.crt'
      },
      grpcOptions: {
        'ssl-target-name-override': 'peer0.certifier.diamond.com',
        hostnameOverride: 'peer0.certifier.diamond.com'
      }
    }
  }
};