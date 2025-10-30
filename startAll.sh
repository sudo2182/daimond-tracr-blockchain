#!/usr/bin/env bash

# Diamond Blockchain + Digital Twin — Phase 7: Master Startup Script
# Starts MongoDB, Hyperledger Fabric network, creates channel, deploys chaincode,
# enrolls admin, launches backend, and opens the Twinner frontend.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$SCRIPT_DIR"
BACKEND="$ROOT/backend"
NETWORK="$ROOT/network"
FRONTEND="$ROOT/frontend/Twinner"
SCRIPTS_DIR="$ROOT/scripts"

# Ensure Fabric binaries and config are available on PATH for custom network
export PATH="$PATH:$ROOT/../fabric-samples/bin"
export FABRIC_CFG_PATH="$ROOT/../fabric-samples/config"

log() { echo -e "[\033[1;34m$(date +'%H:%M:%S')\033[0m] $*"; }
ok()  { echo -e "\033[1;32m✓\033[0m $*"; }
warn(){ echo -e "\033[1;33m⚠\033[0m $*"; }
err() { echo -e "\033[1;31m✗\033[0m $*"; }

log "Initializing startup for Diamond Supply Chain (Twinner UI)"

# Ensure directories exist
mkdir -p "$BACKEND/logs" "$BACKEND/data/db" "$FRONTEND"

# 1) Start MongoDB
log "Starting MongoDB (localhost:27017)"
if pgrep -x mongod >/dev/null 2>&1; then
  ok "MongoDB already running"
else
  if command -v mongod >/dev/null 2>&1; then
    nohup mongod --dbpath "$BACKEND/data/db" --bind_ip 127.0.0.1 --port 27017 \
      > "$BACKEND/logs/mongo.log" 2>&1 &
    sleep 3
    ok "MongoDB started (dbpath: $BACKEND/data/db)"
  else
    warn "mongod not found. If you use Homebrew: brew services start mongodb-community"
    warn "Continuing, but backend may fail to connect without MongoDB."
  fi
fi

# 2) Start Hyperledger Fabric network
log "Checking Docker availability for Fabric network"
if ! command -v docker >/dev/null 2>&1; then
  err "Docker is required for the Fabric network. Please install Docker Desktop and retry."
  exit 1
fi

log "Starting Hyperledger Fabric network"
(
  cd "$NETWORK"
  # Verify required binaries first
  if ! command -v cryptogen >/dev/null 2>&1 || ! command -v configtxgen >/dev/null 2>&1; then
    err "Fabric binaries not found (cryptogen/configtxgen)."
    echo "Install Fabric binaries and add them to PATH (fabric-samples/bin)."
    echo "Docs: https://hyperledger-fabric.readthedocs.io/en/latest/install.html"
    exit 1
  fi
  bash startNetwork.sh
)
sleep 5
ok "Network started"

log "Creating Fabric channel"
(
  cd "$NETWORK"
  bash createChannel.sh
)
sleep 5
ok "Channel created (diamondchannel)"

log "Deploying chaincode"
(
  cd "$NETWORK"
  bash deployChaincode.sh
)
sleep 5
ok "Chaincode deployed (diamond)"

# 3) Backend dependencies
log "Ensuring backend dependencies are installed"
(
  cd "$BACKEND"
  if [ ! -d node_modules ]; then
    npm install
  else
    ok "Backend dependencies already installed"
  fi
)

# 4) Enroll admin user for Fabric wallet
log "Enrolling admin user into backend wallet"
(
  cd "$BACKEND"
  npm run enroll || true
)
sleep 1
ok "Admin enrollment step completed"

# 5) Start backend server
log "Starting backend server (http://localhost:3000)"
(
  cd "$BACKEND"
  nohup npm run dev > "$BACKEND/logs/backend.log" 2>&1 &
)
sleep 3
ok "Backend started"

# 6) Prepare scripts (axios dependency)
log "Preparing demo scripts (axios dependency)"
(
  mkdir -p "$SCRIPTS_DIR"
  cd "$SCRIPTS_DIR"
  if [ ! -d node_modules ]; then
    npm init -y >/dev/null 2>&1 || true
    npm install axios >/dev/null 2>&1 || true
    ok "Installed axios for demo script"
  else
    ok "Demo script dependencies already installed"
  fi
)

# 7) Start frontend static server
log "Starting Twinner frontend (http://localhost:8080)"
(
  cd "$FRONTEND"
  nohup python3 -m http.server 8080 > "$FRONTEND/server.log" 2>&1 &
)
sleep 2
ok "Frontend started"

echo ""
echo "=============================================="
echo " Diamond Supply Chain — Twinner Startup Summary"
echo "----------------------------------------------"
echo " MongoDB:        mongodb://localhost:27017/diamond-supply-chain"
echo " Fabric channel: diamondchannel"
echo " Chaincode:      diamond"
echo " API:            http://localhost:3000/api/diamonds"
echo " Frontend:       http://localhost:8080/"
echo " Logs:           $BACKEND/logs, $FRONTEND/server.log"
echo " Demo script:    node $SCRIPTS_DIR/demo.js"
echo "=============================================="
echo ""

ok "All services initialized. You can now run the demo script or use the testing checklist."