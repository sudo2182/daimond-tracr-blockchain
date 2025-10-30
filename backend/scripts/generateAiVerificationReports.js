// backend/scripts/generateAiVerificationReports.js
// Auto-generate AI verification reports for all diamonds in MongoDB

require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/database');
const Diamond = require('../models/Diamond');
const digitalTwin = require('../utils/digitalTwinGenerator');
const { generateReport } = require('../utils/DiamondVerifier');

async function generateAiVerificationReports() {
  try {
    await connectDB();
    console.log('Connected to MongoDB');

    const diamonds = await Diamond.find({});
    if (!diamonds.length) {
      console.log('No diamonds found. Populate data first (e.g., scripts/generateTestData.js).');
      process.exit(0);
    }

    let updatedCount = 0;
    for (const diamond of diamonds) {
      try {
        // Prepare inputs
        const currentAttributes = { ...diamond.attributes };
        const storedDigitalTwin = {
          hash: (diamond.digitalTwin && diamond.digitalTwin.primaryHash) || '',
          inclusionMap: (diamond.digitalTwin && diamond.digitalTwin.inclusionMap) || {},
        };
        // Use stored inclusion map if present to better reflect a re-scan; otherwise generate a fresh one
        const currentInclusionMap = storedDigitalTwin.inclusionMap && storedDigitalTwin.inclusionMap.pattern
          ? storedDigitalTwin.inclusionMap
          : digitalTwin.generateInclusionMap();

        // Compute report with same thresholds as controller
        const report = generateReport(
          {
            currentAttributes,
            storedDigitalTwin,
            currentInclusionMap,
          },
          {
            baselineAttributes: diamond.attributes,
            matchThreshold: 85,
            minUniquenessScore: 0.75,
            minPatternSimilarity: 60,
          }
        );

        if (!Array.isArray(diamond.verificationHistory)) {
          diamond.verificationHistory = [];
        }
        diamond.verificationHistory.push(report);
        await diamond.save();
        updatedCount += 1;

        console.log(
          `✓ ${diamond.diamondId}: ${report.result} (match ${report.matchScore}%, pattern ${report.details.patternSimilarity}%)`
        );
      } catch (perDocErr) {
        console.error(`Failed to generate report for ${diamond.diamondId}:`, perDocErr.message || perDocErr);
      }
    }

    console.log(`\n✅ AI verification reports generated for ${updatedCount} diamond(s).`);
    process.exit(0);
  } catch (error) {
    console.error('Error generating AI verification reports:', error);
    process.exit(1);
  } finally {
    try { await mongoose.connection.close(); } catch (_) {}
  }
}

generateAiVerificationReports();