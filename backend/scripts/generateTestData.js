require('dotenv').config();
const mongoose = require('mongoose');
const Diamond = require('../models/Diamond');
const digitalTwin = require('../utils/digitalTwinGenerator');

const sampleDiamonds = [
  {
    diamondId: 'DIA_001_2025',
    attributes: { carat: 1.25, color: 'D', clarity: 'VVS1', cut: 'Excellent', shape: 'Round' },
    origin: {
      country: 'Botswana',
      mine: 'Jwaneng Mine',
      location: 'Jwaneng, Botswana',
      gpsCoordinates: { latitude: -24.6022, longitude: 24.7461 },
      kimberleyProcessCert: 'KP-2025-BTW-001234'
    }
  },
  {
    diamondId: 'DIA_002_2025',
    attributes: { carat: 0.75, color: 'E', clarity: 'VS1', cut: 'Very Good', shape: 'Princess' },
    origin: {
      country: 'Canada',
      mine: 'Ekati Mine',
      location: 'Northwest Territories',
      gpsCoordinates: { latitude: 64.7075, longitude: -110.6147 },
      kimberleyProcessCert: 'KP-2025-CAN-005678'
    }
  },
  {
    diamondId: 'DIA_003_2025',
    attributes: { carat: 2.01, color: 'F', clarity: 'IF', cut: 'Excellent', shape: 'Emerald' },
    origin: {
      country: 'South Africa',
      mine: 'Cullinan Mine',
      location: 'Pretoria',
      gpsCoordinates: { latitude: -25.4718, longitude: 28.5181 },
      kimberleyProcessCert: 'KP-2025-ZAF-009012'
    }
  }
];

async function generateTestData() {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/diamond-supply-chain');
    console.log('Connected to MongoDB');

    await Diamond.deleteMany({});
    console.log('Cleared existing diamonds');

    for (const diamondData of sampleDiamonds) {
      const hash = digitalTwin.generateHash(diamondData.attributes);
      const inclusionMap = digitalTwin.generateInclusionMap();

      const diamond = new Diamond({
        ...diamondData,
        digitalTwin: {
          primaryHash: hash,
          storageUrl: `mongodb://diamond_${diamondData.diamondId}`,
          inclusionMap
        },
        stage: 'ROUGH',
        owner: 'admin',
        ownerOrg: 'MinerOrgMSP'
      });

      await diamond.save();
      console.log(`✓ Generated ${diamondData.diamondId}`);
    }

    console.log('✅ Test data generated successfully!');
    process.exit(0);
  } catch (error) {
    console.error('Error generating test data:', error);
    process.exit(1);
  }
}
generateTestData();