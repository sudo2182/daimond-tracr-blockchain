#!/bin/bash

# Upgrade Diamond chaincode with RBAC enforcement

set -euo pipefail

export PATH="$PATH:../../fabric-samples/bin"
export FABRIC_CFG_PATH="../../fabric-samples/config"

CC_NAME="diamond"
CC_PATH="/opt/gopath/src/github.com/chaincode/diamond-contract"
CC_LANG="node"
CC_LABEL="diamond_1.3"
CC_VERSION="1.3"
CC_SEQUENCE="6"
CHANNEL_ID="diamondchannel"

echo "========================================="
echo "Upgrading $CC_NAME chaincode to version $CC_VERSION (sequence $CC_SEQUENCE)"
echo "========================================="

echo "Packaging chaincode..."
docker exec cli peer lifecycle chaincode package ${CC_NAME}.tar.gz --path ${CC_PATH} --lang ${CC_LANG} --label ${CC_LABEL}

echo "Installing chaincode on MinerOrg peer..."
docker exec cli peer lifecycle chaincode install ${CC_NAME}.tar.gz

echo "Installing chaincode on RetailerOrg peer..."
docker exec -e CORE_PEER_LOCALMSPID=RetailerOrgMSP \
  -e CORE_PEER_ADDRESS=peer0.retailer.diamond.com:9051 \
  -e CORE_PEER_MSPCONFIGPATH=/opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/peerOrganizations/retailer.diamond.com/users/Admin@retailer.diamond.com/msp \
  cli peer lifecycle chaincode install ${CC_NAME}.tar.gz

echo "Installing chaincode on CutterOrg peer..."
docker exec -e CORE_PEER_LOCALMSPID=CutterOrgMSP \
  -e CORE_PEER_ADDRESS=peer0.cutter.diamond.com:11051 \
  -e CORE_PEER_MSPCONFIGPATH=/opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/peerOrganizations/cutter.diamond.com/users/Admin@cutter.diamond.com/msp \
  cli peer lifecycle chaincode install ${CC_NAME}.tar.gz

echo "Installing chaincode on CertifierOrg peer..."
docker exec -e CORE_PEER_LOCALMSPID=CertifierOrgMSP \
  -e CORE_PEER_ADDRESS=peer0.certifier.diamond.com:12051 \
  -e CORE_PEER_MSPCONFIGPATH=/opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/peerOrganizations/certifier.diamond.com/users/Admin@certifier.diamond.com/msp \
  cli peer lifecycle chaincode install ${CC_NAME}.tar.gz

echo "Getting new package ID..."
PACKAGE_ID=$(docker exec cli peer lifecycle chaincode queryinstalled | grep ${CC_LABEL} | awk '{print $3}' | sed 's/,$//')
echo "Package ID: ${PACKAGE_ID}"

if [ -z "${PACKAGE_ID}" ]; then
  echo "Failed to obtain PACKAGE_ID. Aborting."
  exit 1
fi

echo "Approving chaincode for MinerOrg..."
docker exec cli peer lifecycle chaincode approveformyorg -o orderer.orderer.diamond.com:7050 \
  --channelID ${CHANNEL_ID} --name ${CC_NAME} --version ${CC_VERSION} \
  --package-id ${PACKAGE_ID} --sequence ${CC_SEQUENCE} --tls \
  --cafile /opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/ordererOrganizations/orderer.diamond.com/orderers/orderer.orderer.diamond.com/tls/ca.crt

echo "Approving chaincode for RetailerOrg..."
docker exec -e CORE_PEER_LOCALMSPID=RetailerOrgMSP \
  -e CORE_PEER_ADDRESS=peer0.retailer.diamond.com:9051 \
  -e CORE_PEER_MSPCONFIGPATH=/opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/peerOrganizations/retailer.diamond.com/users/Admin@retailer.diamond.com/msp \
  cli peer lifecycle chaincode approveformyorg -o orderer.orderer.diamond.com:7050 \
  --channelID ${CHANNEL_ID} --name ${CC_NAME} --version ${CC_VERSION} \
  --package-id ${PACKAGE_ID} --sequence ${CC_SEQUENCE} --tls \
  --cafile /opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/ordererOrganizations/orderer.diamond.com/orderers/orderer.orderer.diamond.com/tls/ca.crt

echo "Approving chaincode for CutterOrg..."
docker exec -e CORE_PEER_LOCALMSPID=CutterOrgMSP \
  -e CORE_PEER_ADDRESS=peer0.cutter.diamond.com:11051 \
  -e CORE_PEER_MSPCONFIGPATH=/opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/peerOrganizations/cutter.diamond.com/users/Admin@cutter.diamond.com/msp \
  cli peer lifecycle chaincode approveformyorg -o orderer.orderer.diamond.com:7050 \
  --channelID ${CHANNEL_ID} --name ${CC_NAME} --version ${CC_VERSION} \
  --package-id ${PACKAGE_ID} --sequence ${CC_SEQUENCE} --tls \
  --cafile /opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/ordererOrganizations/orderer.diamond.com/orderers/orderer.orderer.diamond.com/tls/ca.crt

echo "Approving chaincode for CertifierOrg..."
docker exec -e CORE_PEER_LOCALMSPID=CertifierOrgMSP \
  -e CORE_PEER_ADDRESS=peer0.certifier.diamond.com:12051 \
  -e CORE_PEER_MSPCONFIGPATH=/opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/peerOrganizations/certifier.diamond.com/users/Admin@certifier.diamond.com/msp \
  cli peer lifecycle chaincode approveformyorg -o orderer.orderer.diamond.com:7050 \
  --channelID ${CHANNEL_ID} --name ${CC_NAME} --version ${CC_VERSION} \
  --package-id ${PACKAGE_ID} --sequence ${CC_SEQUENCE} --tls \
  --cafile /opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/ordererOrganizations/orderer.diamond.com/orderers/orderer.orderer.diamond.com/tls/ca.crt

echo "Checking commit readiness..."
docker exec cli peer lifecycle chaincode checkcommitreadiness --channelID ${CHANNEL_ID} --name ${CC_NAME} \
  --version ${CC_VERSION} --sequence ${CC_SEQUENCE} --output json

echo "Committing chaincode definition..."
docker exec cli peer lifecycle chaincode commit -o orderer.orderer.diamond.com:7050 \
  --channelID ${CHANNEL_ID} --name ${CC_NAME} --version ${CC_VERSION} \
  --sequence ${CC_SEQUENCE} --tls \
  --cafile /opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/ordererOrganizations/orderer.diamond.com/orderers/orderer.orderer.diamond.com/tls/ca.crt \
  --peerAddresses peer0.miner.diamond.com:7051 \
  --tlsRootCertFiles /opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/peerOrganizations/miner.diamond.com/peers/peer0.miner.diamond.com/tls/ca.crt \
  --peerAddresses peer0.retailer.diamond.com:9051 \
  --tlsRootCertFiles /opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/peerOrganizations/retailer.diamond.com/peers/peer0.retailer.diamond.com/tls/ca.crt \
  --peerAddresses peer0.cutter.diamond.com:11051 \
  --tlsRootCertFiles /opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/peerOrganizations/cutter.diamond.com/peers/peer0.cutter.diamond.com/tls/ca.crt \
  --peerAddresses peer0.certifier.diamond.com:12051 \
  --tlsRootCertFiles /opt/gopath/src/github.com/hyperledger/fabric/peer/organizations/peerOrganizations/certifier.diamond.com/peers/peer0.certifier.diamond.com/tls/ca.crt

sleep 3

echo "Query committed to verify..."
docker exec cli peer lifecycle chaincode querycommitted --channelID ${CHANNEL_ID} --name ${CC_NAME}

echo "========================================="
echo "Chaincode upgrade completed."
echo "========================================="