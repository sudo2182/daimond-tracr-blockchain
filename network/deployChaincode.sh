# network/deployChaincode.sh 

#!/bin/bash 
set -euo pipefail

# Export Fabric binaries and config from fabric-samples (for any host-side tools if used)
export PATH="$PATH:../../fabric-samples/bin"
export FABRIC_CFG_PATH="../../fabric-samples/config"

echo "=========================================" 
echo "Deploying Diamond Chaincode" 
echo "=========================================" 

# Package chaincode 
echo "Packaging chaincode..." 
docker exec cli peer lifecycle chaincode package diamond.tar.gz --path /opt/gopath/src/github.com/chaincode/diamond-contract --lang node --label diamond_1.0 

# Install on MinerOrg peer 
echo "Installing chaincode on MinerOrg peer..." 
docker exec cli peer lifecycle chaincode install diamond.tar.gz || true 

# Install on RetailerOrg peer 
echo "Installing chaincode on RetailerOrg peer..." 
docker exec -e CORE_PEER_LOCALMSPID=RetailerOrgMSP -e CORE_PEER_ADDRESS=peer0.retailer.diamond.com:9051 -e CORE_PEER_MSPCONFIGPATH=/opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/peerOrganizations/retailer.diamond.com/users/Admin@retailer.diamond.com/msp cli peer lifecycle chaincode install diamond.tar.gz || true 

# Install on CutterOrg peer
echo "Installing chaincode on CutterOrg peer..." 
docker exec -e CORE_PEER_LOCALMSPID=CutterOrgMSP -e CORE_PEER_ADDRESS=peer0.cutter.diamond.com:11051 -e CORE_PEER_MSPCONFIGPATH=/opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/peerOrganizations/cutter.diamond.com/users/Admin@cutter.diamond.com/msp cli peer lifecycle chaincode install diamond.tar.gz || true 

# Install on CertifierOrg peer
echo "Installing chaincode on CertifierOrg peer..." 
docker exec -e CORE_PEER_LOCALMSPID=CertifierOrgMSP -e CORE_PEER_ADDRESS=peer0.certifier.diamond.com:12051 -e CORE_PEER_MSPCONFIGPATH=/opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/peerOrganizations/certifier.diamond.com/users/Admin@certifier.diamond.com/msp cli peer lifecycle chaincode install diamond.tar.gz || true 

# Get package ID 
echo "Getting package ID..." 
PACKAGE_ID=$(docker exec cli peer lifecycle chaincode queryinstalled | grep diamond_1.0 | awk '{print $3}' | sed 's/,$//') 
echo "Package ID: $PACKAGE_ID" 

# Approve for MinerOrg 
echo "Approving chaincode for MinerOrg..." 
docker exec cli peer lifecycle chaincode approveformyorg -o orderer.orderer.diamond.com:7050 --channelID diamondchannel --name diamond --version 1.0 --package-id $PACKAGE_ID --sequence 1 --tls --cafile /opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/ordererOrganizations/orderer.diamond.com/orderers/orderer.orderer.diamond.com/tls/ca.crt || true 
docker exec cli peer lifecycle chaincode approveformyorg -o orderer.orderer.diamond.com:7050 --channelID diamondchannel --name diamond --version 1.0 --package-id $PACKAGE_ID --sequence 1 --init-required --tls --cafile /opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/ordererOrganizations/orderer.diamond.com/orderers/orderer.orderer.diamond.com/tls/ca.crt || true 

# Approve for RetailerOrg 
echo "Approving chaincode for RetailerOrg..." 
docker exec -e CORE_PEER_LOCALMSPID=RetailerOrgMSP -e CORE_PEER_ADDRESS=peer0.retailer.diamond.com:9051 -e CORE_PEER_MSPCONFIGPATH=/opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/peerOrganizations/retailer.diamond.com/users/Admin@retailer.diamond.com/msp cli peer lifecycle chaincode approveformyorg -o orderer.orderer.diamond.com:7050 --channelID diamondchannel --name diamond --version 1.0 --package-id $PACKAGE_ID --sequence 1 --tls --cafile /opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/ordererOrganizations/orderer.diamond.com/orderers/orderer.orderer.diamond.com/tls/ca.crt || true 
docker exec -e CORE_PEER_LOCALMSPID=RetailerOrgMSP -e CORE_PEER_ADDRESS=peer0.retailer.diamond.com:9051 -e CORE_PEER_MSPCONFIGPATH=/opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/peerOrganizations/retailer.diamond.com/users/Admin@retailer.diamond.com/msp cli peer lifecycle chaincode approveformyorg -o orderer.orderer.diamond.com:7050 --channelID diamondchannel --name diamond --version 1.0 --package-id $PACKAGE_ID --sequence 1 --init-required --tls --cafile /opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/ordererOrganizations/orderer.diamond.com/orderers/orderer.orderer.diamond.com/tls/ca.crt || true 
docker exec -e CORE_PEER_LOCALMSPID=RetailerOrgMSP -e CORE_PEER_ADDRESS=peer0.retailer.diamond.com:9051 -e CORE_PEER_TLS_ROOTCERT_FILE=/opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/peerOrganizations/retailer.diamond.com/peers/peer0.retailer.diamond.com/tls/ca.crt -e CORE_PEER_MSPCONFIGPATH=/opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/peerOrganizations/retailer.diamond.com/users/Admin@retailer.diamond.com/msp cli peer lifecycle chaincode approveformyorg -o orderer.orderer.diamond.com:7050 --channelID diamondchannel --name diamond --version 1.0 --package-id $PACKAGE_ID --sequence 1 --init-required --tls --cafile /opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/ordererOrganizations/orderer.diamond.com/orderers/orderer.orderer.diamond.com/tls/ca.crt || true 

# Approve for CutterOrg
echo "Approving chaincode for CutterOrg..." 
docker exec -e CORE_PEER_LOCALMSPID=CutterOrgMSP -e CORE_PEER_ADDRESS=peer0.cutter.diamond.com:11051 -e CORE_PEER_MSPCONFIGPATH=/opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/peerOrganizations/cutter.diamond.com/users/Admin@cutter.diamond.com/msp cli peer lifecycle chaincode approveformyorg -o orderer.orderer.diamond.com:7050 --channelID diamondchannel --name diamond --version 1.0 --package-id $PACKAGE_ID --sequence 1 --tls --cafile /opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/ordererOrganizations/orderer.diamond.com/orderers/orderer.orderer.diamond.com/tls/ca.crt || true 
docker exec -e CORE_PEER_LOCALMSPID=CutterOrgMSP -e CORE_PEER_ADDRESS=peer0.cutter.diamond.com:11051 -e CORE_PEER_MSPCONFIGPATH=/opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/peerOrganizations/cutter.diamond.com/users/Admin@cutter.diamond.com/msp cli peer lifecycle chaincode approveformyorg -o orderer.orderer.diamond.com:7050 --channelID diamondchannel --name diamond --version 1.0 --package-id $PACKAGE_ID --sequence 1 --init-required --tls --cafile /opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/ordererOrganizations/orderer.diamond.com/orderers/orderer.orderer.diamond.com/tls/ca.crt || true 
docker exec -e CORE_PEER_LOCALMSPID=CutterOrgMSP -e CORE_PEER_ADDRESS=peer0.cutter.diamond.com:11051 -e CORE_PEER_TLS_ROOTCERT_FILE=/opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/peerOrganizations/cutter.diamond.com/peers/peer0.cutter.diamond.com/tls/ca.crt -e CORE_PEER_MSPCONFIGPATH=/opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/peerOrganizations/cutter.diamond.com/users/Admin@cutter.diamond.com/msp cli peer lifecycle chaincode approveformyorg -o orderer.orderer.diamond.com:7050 --channelID diamondchannel --name diamond --version 1.0 --package-id $PACKAGE_ID --sequence 1 --init-required --tls --cafile /opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/ordererOrganizations/orderer.diamond.com/orderers/orderer.orderer.diamond.com/tls/ca.crt || true 

# Approve for CertifierOrg
echo "Approving chaincode for CertifierOrg..." 
docker exec -e CORE_PEER_LOCALMSPID=CertifierOrgMSP -e CORE_PEER_ADDRESS=peer0.certifier.diamond.com:12051 -e CORE_PEER_MSPCONFIGPATH=/opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/peerOrganizations/certifier.diamond.com/users/Admin@certifier.diamond.com/msp cli peer lifecycle chaincode approveformyorg -o orderer.orderer.diamond.com:7050 --channelID diamondchannel --name diamond --version 1.0 --package-id $PACKAGE_ID --sequence 1 --tls --cafile /opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/ordererOrganizations/orderer.diamond.com/orderers/orderer.orderer.diamond.com/tls/ca.crt || true 
docker exec -e CORE_PEER_LOCALMSPID=CertifierOrgMSP -e CORE_PEER_ADDRESS=peer0.certifier.diamond.com:12051 -e CORE_PEER_MSPCONFIGPATH=/opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/peerOrganizations/certifier.diamond.com/users/Admin@certifier.diamond.com/msp cli peer lifecycle chaincode approveformyorg -o orderer.orderer.diamond.com:7050 --channelID diamondchannel --name diamond --version 1.0 --package-id $PACKAGE_ID --sequence 1 --init-required --tls --cafile /opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/ordererOrganizations/orderer.diamond.com/orderers/orderer.orderer.diamond.com/tls/ca.crt || true 
docker exec -e CORE_PEER_LOCALMSPID=CertifierOrgMSP -e CORE_PEER_ADDRESS=peer0.certifier.diamond.com:12051 -e CORE_PEER_TLS_ROOTCERT_FILE=/opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/peerOrganizations/certifier.diamond.com/peers/peer0.certifier.diamond.com/tls/ca.crt -e CORE_PEER_MSPCONFIGPATH=/opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/peerOrganizations/certifier.diamond.com/users/Admin@certifier.diamond.com/msp cli peer lifecycle chaincode approveformyorg -o orderer.orderer.diamond.com:7050 --channelID diamondchannel --name diamond --version 1.0 --package-id $PACKAGE_ID --sequence 1 --init-required --tls --cafile /opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/ordererOrganizations/orderer.diamond.com/orderers/orderer.orderer.diamond.com/tls/ca.crt || true 

# Check commit readiness 
echo "Checking commit readiness..." 
docker exec cli peer lifecycle chaincode checkcommitreadiness --channelID diamondchannel --name diamond --version 1.0 --sequence 1 --init-required --output json 

# Commit chaincode 
echo "Committing chaincode..." 
docker exec cli peer lifecycle chaincode commit -o orderer.orderer.diamond.com:7050 --channelID diamondchannel --name diamond --version 1.0 --sequence 1 \
  --peerAddresses peer0.miner.diamond.com:7051 \
  --tlsRootCertFiles /opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/peerOrganizations/miner.diamond.com/peers/peer0.miner.diamond.com/tls/ca.crt \
  --peerAddresses peer0.retailer.diamond.com:9051 \
  --tlsRootCertFiles /opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/peerOrganizations/retailer.diamond.com/peers/peer0.retailer.diamond.com/tls/ca.crt \
  --peerAddresses peer0.cutter.diamond.com:11051 \
  --tlsRootCertFiles /opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/peerOrganizations/cutter.diamond.com/peers/peer0.cutter.diamond.com/tls/ca.crt \
  --peerAddresses peer0.certifier.diamond.com:12051 \
  --tlsRootCertFiles /opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/peerOrganizations/certifier.diamond.com/peers/peer0.certifier.diamond.com/tls/ca.crt \
  --init-required --tls --cafile /opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/ordererOrganizations/orderer.diamond.com/orderers/orderer.orderer.diamond.com/tls/ca.crt 

# Wait for commit 
sleep 5 

# Verify 
echo "Verifying deployment..." 
docker exec cli peer lifecycle chaincode querycommitted --channelID diamondchannel --name diamond 

echo "=========================================" 
echo "Chaincode deployed successfully!" 
echo "=========================================" 

# Initialize ledger (optional) 
echo "Initializing ledger..." 
docker exec cli peer chaincode invoke -o orderer.orderer.diamond.com:7050 -C diamondchannel -n diamond --isInit -c '{"function":"initLedger","Args":[]}' --tls --cafile /opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/ordererOrganizations/orderer.diamond.com/orderers/orderer.orderer.diamond.com/tls/ca.crt 

echo "=========================================" 
echo "Chaincode ready for use!" 
echo "========================================="