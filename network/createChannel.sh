#!/bin/bash
set -euo pipefail

# Export Fabric binaries and config from fabric-samples (for any host-side tools if used)
export PATH="$PATH:../../fabric-samples/bin"
export FABRIC_CFG_PATH="../../fabric-samples/config"

echo "=== Create channel and join peers ==="

# Sign channel config tx with Miner admin
docker exec cli peer channel signconfigtx \
  -f ./channel-artifacts/diamondchannel.tx

# Sign channel config tx with Retailer admin
docker exec \
  -e CORE_PEER_LOCALMSPID=RetailerOrgMSP \
  -e CORE_PEER_ADDRESS=host.docker.internal:9051 \
  -e CORE_PEER_TLS_ROOTCERT_FILE=/opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/peerOrganizations/retailer.diamond.com/peers/peer0.retailer.diamond.com/tls/ca.crt \
  -e CORE_PEER_MSPCONFIGPATH=/opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/peerOrganizations/retailer.diamond.com/users/Admin@retailer.diamond.com/msp \
  cli peer channel signconfigtx \
  -f ./channel-artifacts/diamondchannel.tx

# Sign channel config tx with Cutter admin
docker exec \
  -e CORE_PEER_LOCALMSPID=CutterOrgMSP \
  -e CORE_PEER_ADDRESS=host.docker.internal:11051 \
  -e CORE_PEER_TLS_ROOTCERT_FILE=/opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/peerOrganizations/cutter.diamond.com/peers/peer0.cutter.diamond.com/tls/ca.crt \
  -e CORE_PEER_MSPCONFIGPATH=/opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/peerOrganizations/cutter.diamond.com/users/Admin@cutter.diamond.com/msp \
  cli peer channel signconfigtx \
  -f ./channel-artifacts/diamondchannel.tx

# Sign channel config tx with Certifier admin
docker exec \
  -e CORE_PEER_LOCALMSPID=CertifierOrgMSP \
  -e CORE_PEER_ADDRESS=host.docker.internal:12051 \
  -e CORE_PEER_TLS_ROOTCERT_FILE=/opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/peerOrganizations/certifier.diamond.com/peers/peer0.certifier.diamond.com/tls/ca.crt \
  -e CORE_PEER_MSPCONFIGPATH=/opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/peerOrganizations/certifier.diamond.com/users/Admin@certifier.diamond.com/msp \
  cli peer channel signconfigtx \
  -f ./channel-artifacts/diamondchannel.tx

# Create channel with TLS to orderer (orderer requires TLS for etcdRaft)
docker exec \
  cli peer channel create \
  -o orderer.orderer.diamond.com:7050 \
  -c diamondchannel \
  -f ./channel-artifacts/diamondchannel.tx \
  --outputBlock ./channel-artifacts/diamondchannel.block \
  --tls --cafile /opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/ordererOrganizations/orderer.diamond.com/orderers/orderer.orderer.diamond.com/tls/ca.crt \
 

# Join Miner peer
docker exec cli peer channel join -b ./channel-artifacts/diamondchannel.block

# Join Retailer peer
docker exec \
  -e CORE_PEER_LOCALMSPID=RetailerOrgMSP \
  -e CORE_PEER_ADDRESS=peer0.retailer.diamond.com:9051 \
  -e CORE_PEER_TLS_ROOTCERT_FILE=/opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/peerOrganizations/retailer.diamond.com/peers/peer0.retailer.diamond.com/tls/ca.crt \
  -e CORE_PEER_MSPCONFIGPATH=/opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/peerOrganizations/retailer.diamond.com/users/Admin@retailer.diamond.com/msp \
  cli peer channel join -b ./channel-artifacts/diamondchannel.block

# Join Cutter peer
docker exec \
  -e CORE_PEER_LOCALMSPID=CutterOrgMSP \
  -e CORE_PEER_ADDRESS=peer0.cutter.diamond.com:11051 \
  -e CORE_PEER_TLS_ROOTCERT_FILE=/opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/peerOrganizations/cutter.diamond.com/peers/peer0.cutter.diamond.com/tls/ca.crt \
  -e CORE_PEER_MSPCONFIGPATH=/opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/peerOrganizations/cutter.diamond.com/users/Admin@cutter.diamond.com/msp \
  cli peer channel join -b ./channel-artifacts/diamondchannel.block

# Join Certifier peer
docker exec \
  -e CORE_PEER_LOCALMSPID=CertifierOrgMSP \
  -e CORE_PEER_ADDRESS=peer0.certifier.diamond.com:12051 \
  -e CORE_PEER_TLS_ROOTCERT_FILE=/opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/peerOrganizations/certifier.diamond.com/peers/peer0.certifier.diamond.com/tls/ca.crt \
  -e CORE_PEER_MSPCONFIGPATH=/opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/peerOrganizations/certifier.diamond.com/users/Admin@certifier.diamond.com/msp \
  cli peer channel join -b ./channel-artifacts/diamondchannel.block

# Update anchor peers for Miner
docker exec \
  cli peer channel update \
  -o orderer.orderer.diamond.com:7050 \
  -c diamondchannel \
  -f ./channel-artifacts/MinerOrgMSPanchors.tx \
  --tls --cafile /opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/ordererOrganizations/orderer.diamond.com/orderers/orderer.orderer.diamond.com/tls/ca.crt \
 

# Update anchor peers for Retailer
docker exec \
  -e CORE_PEER_LOCALMSPID=RetailerOrgMSP \
  -e CORE_PEER_ADDRESS=peer0.retailer.diamond.com:9051 \
  -e CORE_PEER_MSPCONFIGPATH=/opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/peerOrganizations/retailer.diamond.com/users/Admin@retailer.diamond.com/msp \
  cli peer channel update \
  -o orderer.orderer.diamond.com:7050 \
  -c diamondchannel \
  -f ./channel-artifacts/RetailerOrgMSPanchors.tx \
  --tls --cafile /opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/ordererOrganizations/orderer.diamond.com/orderers/orderer.orderer.diamond.com/tls/ca.crt \
 

# Update anchor peers for Cutter
docker exec \
  -e CORE_PEER_LOCALMSPID=CutterOrgMSP \
  -e CORE_PEER_ADDRESS=peer0.cutter.diamond.com:11051 \
  -e CORE_PEER_MSPCONFIGPATH=/opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/peerOrganizations/cutter.diamond.com/users/Admin@cutter.diamond.com/msp \
  cli peer channel update \
  -o orderer.orderer.diamond.com:7050 \
  -c diamondchannel \
  -f ./channel-artifacts/CutterOrgMSPanchors.tx \
  --tls --cafile /opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/ordererOrganizations/orderer.diamond.com/orderers/orderer.orderer.diamond.com/tls/ca.crt \
 

# Update anchor peers for Certifier
docker exec \
  -e CORE_PEER_LOCALMSPID=CertifierOrgMSP \
  -e CORE_PEER_ADDRESS=peer0.certifier.diamond.com:12051 \
  -e CORE_PEER_MSPCONFIGPATH=/opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/peerOrganizations/certifier.diamond.com/users/Admin@certifier.diamond.com/msp \
  cli peer channel update \
  -o orderer.orderer.diamond.com:7050 \
  -c diamondchannel \
  -f ./channel-artifacts/CertifierOrgMSPanchors.tx \
  --tls --cafile /opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/ordererOrganizations/orderer.diamond.com/orderers/orderer.orderer.diamond.com/tls/ca.crt \
 

echo "=== ✅ Channel ready ==="
