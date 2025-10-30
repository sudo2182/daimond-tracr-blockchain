#!/usr/bin/env node
/**
 * Diamond Blockchain + Digital Twin — Phase 7 Demo Scenario
 * Uses axios to run a full workflow:
 *  1) Register demo diamond (DEMO_001)
 *  2) Query diamond
 *  3) Update stage to CUT with slight weight change
 *  4) Verify AI authenticity and print match score
 *  5) Transfer diamond to retailer
 *  6) Get and display blockchain history
 */

const axios = require('axios');

const BASE_URL = 'http://localhost:3000/api/diamonds';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const log = (msg) => console.log(`[${new Date().toISOString()}] ${msg}`);
const sep = () => console.log('------------------------------------------------------------');

async function registerDiamond(diamond) {
  log(`Registering diamond ${diamond.diamondId} ...`);
  const res = await axios.post(`${BASE_URL}/register`, diamond, {
    headers: { 'Content-Type': 'application/json' },
  });
  if (!res.data || res.data.success !== true) throw new Error('Register failed');
  log('✓ Registered successfully');
  return res.data;
}

async function queryDiamond(diamondId) {
  log(`Querying diamond ${diamondId} ...`);
  const res = await axios.get(`${BASE_URL}/${diamondId}`);
  if (!res.data || res.data.success !== true) throw new Error('Query failed');
  log('✓ Query succeeded');
  return res.data.data;
}

async function updateStage(diamondId, payload) {
  log(`Updating stage for ${diamondId} to ${payload.newStage} ...`);
  const res = await axios.put(`${BASE_URL}/${diamondId}/stage`, payload, {
    headers: { 'Content-Type': 'application/json' },
  });
  if (!res.data || res.data.success !== true) throw new Error('Update stage failed');
  log('✓ Stage updated');
  return res.data.data;
}

async function verifyAi(diamondId, attrs) {
  log(`Verifying AI authenticity for ${diamondId} ...`);
  const res = await axios.post(
    `${BASE_URL}/${diamondId}/verify-ai`,
    { ...attrs, submitToBlockchain: false },
    { headers: { 'Content-Type': 'application/json' } }
  );
  if (!res.data || res.data.success !== true) throw new Error('AI verify failed');
  const report = res.data.report;
  log(`✓ AI verification report: result=${report.result}, matchScore=${report.matchScore}%`);
  return report;
}

async function transferDiamond(diamondId, newOwner, notes) {
  log(`Transferring ${diamondId} to ${newOwner} ...`);
  const res = await axios.post(
    `${BASE_URL}/${diamondId}/transfer`,
    { newOwner, notes },
    { headers: { 'Content-Type': 'application/json' } }
  );
  if (!res.data || res.data.success !== true) throw new Error('Transfer failed');
  log('✓ Transfer succeeded');
  return res.data.data;
}

async function getHistory(diamondId) {
  log(`Fetching blockchain history for ${diamondId} ...`);
  const res = await axios.get(`${BASE_URL}/${diamondId}/history`);
  if (!res.data || res.data.success !== true) throw new Error('History fetch failed');
  log(`✓ History returned with ${Array.isArray(res.data.data) ? res.data.data.length : 'N'} entries`);
  return res.data.data;
}

function printJson(obj) {
  console.log(JSON.stringify(obj, null, 2));
}

async function runDemo() {
  const diamondId = process.env.DEMO_DIAMOND_ID || `DEMO_${Date.now()}`;

  const registerPayload = {
    diamondId,
    carat: 1.02,
    color: 'G',
    clarity: 'VS1',
    cut: 'EXCELLENT',
    shape: 'ROUND',
    country: 'Botswana',
    mine: 'Jwaneng',
    location: 'Pit A',
    latitude: -24.56,
    longitude: 25.85,
    kimberleyProcessCert: 'KPC-2025-0001'
  };

  try {
    sep();
    log('Phase 1: Register diamond');
    const reg = await registerDiamond(registerPayload);
    await sleep(1000);
    sep();

    log('Phase 2: Query diamond');
    const q = await queryDiamond(diamondId);
    printJson(q);
    await sleep(800);
    sep();

    log('Phase 3: Update stage to CUT with slight weight change');
    const stagePayload = {
      newStage: 'CUT',
      carat: 1.00, // slight polishing/cutting change
      color: 'G',
      clarity: 'VS1',
      cut: 'EXCELLENT',
      shape: 'ROUND'
    };
    const upd = await updateStage(diamondId, stagePayload);
    printJson(upd);
    await sleep(1000);
    sep();

    log('Phase 4: Verify diamond authenticity using AI');
    const aiReport = await verifyAi(diamondId, stagePayload);
    printJson(aiReport);
    await sleep(800);
    sep();

    log('Phase 5: Transfer diamond to Retailer');
    const transferRes = await transferDiamond(diamondId, 'RetailerUser', 'Transfer to retailer for sale');
    printJson(transferRes);
    await sleep(800);
    sep();

    log('Phase 6: Retrieve blockchain history');
    const hist = await getHistory(diamondId);
    printJson(hist);
    sep();
    log('Demo completed successfully.');
  } catch (error) {
    console.error('Demo failed:', error.response?.data || error.message || error);
    process.exit(1);
  }
}

runDemo();