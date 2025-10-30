#!/usr/bin/env bash
set -euo pipefail

BASE="http://localhost:${PORT:-3000}/api/diamonds"

role() { echo -H "X-User-Role: $1"; }

json() { jq -c "."; }

DIAMOND_ID="DIA_DEMO_$(date +%H%M%S)"

echo "\n==> Miner registers base diamond: $DIAMOND_ID"
curl -sS -X POST "$BASE/register" \
  $(role miner) -H 'Content-Type: application/json' \
  -d @- <<JSON | json
{
  "diamondId": "$DIAMOND_ID",
  "carat": 1.25,
  "color": "D",
  "clarity": "VVS1",
  "cut": "NA",
  "shape": "NA",
  "country": "Botswana",
  "mine": "Jwaneng",
  "location": "Jwaneng, Botswana",
  "latitude": -24.60,
  "longitude": 24.74
}
JSON

echo "\n==> Cutter registers cut & shape"
curl -sS -X POST "$BASE/$DIAMOND_ID/register-cut" \
  $(role cutter) -H 'Content-Type: application/json' \
  -d '{"cut":"Excellent","shape":"Round"}' | json

echo "\n==> Certifier registers KP certificate"
curl -sS -X POST "$BASE/$DIAMOND_ID/register-cert" \
  $(role certifier) -H 'Content-Type: application/json' \
  -d '{"kimberleyProcessCert":"KP-2025-DEMO-0001"}' | json

echo "\n==> Verify (AI) with current attributes (will PASS)"
curl -sS -X POST "$BASE/$DIAMOND_ID/verify-ai" \
  $(role certifier) -H 'Content-Type: application/json' \
  -d '{"attributes":{"carat":1.25,"color":"D","clarity":"VVS1","cut":"Excellent","shape":"Round"},"submitToBlockchain":true}' | json

echo "\n==> Query diamond"
curl -sS "$BASE/$DIAMOND_ID" $(role customer) | json

echo "\n==> Retailer transfers ownership to customer:alice"
curl -sS -X POST "$BASE/$DIAMOND_ID/transfer" \
  $(role retailer) -H 'Content-Type: application/json' \
  -d '{"newOwner":"customer:alice","notes":"Sold"}' | json

echo "\n==> Done. Diamond ID: $DIAMOND_ID"


