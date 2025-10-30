require('dotenv').config();
const axios = require('axios');

async function main() {
  const base = `http://localhost:${process.env.PORT || 3000}/api/diamonds`;
  const headers = { 'x-user-role': 'miner', 'Content-Type': 'application/json' };

  const diamonds = [
    {
      diamondId: 'DIA_DEMO_001',
      carat: 1.25,
      color: 'D',
      clarity: 'VVS1',
      cut: 'Excellent',
      shape: 'Round',
      country: 'Botswana',
      mine: 'Jwaneng',
      location: 'Jwaneng, Botswana',
      latitude: -24.60,
      longitude: 24.74,
      kimberleyProcessCert: 'KP-2025-BTW-100001'
    },
    {
      diamondId: 'DIA_DEMO_002',
      carat: 0.78,
      color: 'E',
      clarity: 'VS1',
      cut: 'Very Good',
      shape: 'Princess',
      country: 'Canada',
      mine: 'Ekati',
      location: 'Northwest Territories',
      latitude: 64.70,
      longitude: -110.61,
      kimberleyProcessCert: 'KP-2025-CAN-100002'
    },
    {
      diamondId: 'DIA_DEMO_003',
      carat: 2.03,
      color: 'F',
      clarity: 'IF',
      cut: 'Excellent',
      shape: 'Emerald',
      country: 'South Africa',
      mine: 'Cullinan',
      location: 'Pretoria',
      latitude: -25.47,
      longitude: 28.51,
      kimberleyProcessCert: 'KP-2025-ZAF-100003'
    }
  ];

  // Register
  for (const d of diamonds) {
    try {
      const res = await axios.post(`${base}/register`, d, { headers });
      console.log('Registered:', d.diamondId, res.data?.success ? '✓' : res.data);
    } catch (e) {
      console.error('Register failed:', d.diamondId, e.response?.data || e.message);
    }
  }

  // Query each by ID (works with LevelDB state)
  for (const d of diamonds) {
    try {
      const res = await axios.get(`${base}/${d.diamondId}`, { headers: { 'x-user-role': 'customer' } });
      console.log('Query', d.diamondId, '-> stage:', res.data?.data?.stage, 'ownerOrg:', res.data?.data?.ownerOrg);
    } catch (e) {
      console.error('Query failed:', d.diamondId, e.response?.data || e.message);
    }
  }

  // Verify one via API using deterministic attributes
  try {
    const verHeaders = { 'x-user-role': 'certifier', 'Content-Type': 'application/json' };
    const verifyBody = { carat: 1.25, color: 'D', clarity: 'VVS1', cut: 'Excellent', shape: 'Round' };
    const res = await axios.post(`${base}/DIA_DEMO_001/verify`, verifyBody, { headers: verHeaders });
    console.log('Verify DIA_DEMO_001:', res.data?.success ? '✓' : res.data);
  } catch (e) {
    console.error('Verify failed:', e.response?.data || e.message);
  }
}

main();


