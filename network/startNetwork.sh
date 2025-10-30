#!/bin/bash
set -euo pipefail

# Export Fabric binaries and point FABRIC_CFG_PATH to this network directory
export PATH="$PATH:../../fabric-samples/bin"
export FABRIC_CFG_PATH="$PWD"

echo "=== Checking Fabric binaries on PATH ==="
command -v cryptogen >/dev/null || { echo "cryptogen not found on PATH"; exit 1; }
command -v configtxgen >/dev/null || { echo "configtxgen not found on PATH"; exit 1; }

echo "=== Generating crypto materials ==="
cryptogen generate --config=./crypto-config.yaml --output="organizations"

echo "=== Generating genesis block (etcdraft) ==="
configtxgen -profile DiamondOrdererGenesis -channelID system-channel -outputBlock ./system-genesis-block/genesis.block

echo "=== Generating channel tx ==="
configtxgen -profile DiamondChannel -outputCreateChannelTx ./channel-artifacts/diamondchannel.tx -channelID diamondchannel

echo "=== Generating anchor peer updates ==="
configtxgen -profile DiamondChannel -outputAnchorPeersUpdate ./channel-artifacts/MinerOrgMSPanchors.tx -channelID diamondchannel -asOrg MinerOrgMSP
configtxgen -profile DiamondChannel -outputAnchorPeersUpdate ./channel-artifacts/RetailerOrgMSPanchors.tx -channelID diamondchannel -asOrg RetailerOrgMSP
configtxgen -profile DiamondChannel -outputAnchorPeersUpdate ./channel-artifacts/CutterOrgMSPanchors.tx -channelID diamondchannel -asOrg CutterOrgMSP
configtxgen -profile DiamondChannel -outputAnchorPeersUpdate ./channel-artifacts/CertifierOrgMSPanchors.tx -channelID diamondchannel -asOrg CertifierOrgMSP

echo "=== Starting docker compose ==="
docker compose up -d
sleep 10

echo "=== ✅ Network up ==="
