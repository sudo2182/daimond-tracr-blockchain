const mongoose = require('mongoose');

const DiamondSchema = new mongoose.Schema(
  {
    diamondId: { type: String, required: true, index: true, unique: true },
    attributes: {
      carat: { type: Number, required: true },
      color: { type: String, required: true },
      clarity: { type: String, required: true },
      cut: { type: String, required: false, default: 'NA' },
      shape: { type: String, required: false, default: 'NA' },
    },
    origin: {
      country: { type: String, required: true },
      mine: { type: String },
      location: { type: String },
      gpsCoordinates: {
        latitude: { type: Number },
        longitude: { type: Number },
      },
      kimberleyProcessCert: { type: String, default: 'NA' },
    },
    digitalTwin: {
      primaryHash: { type: String, required: true },
      storageUrl: { type: String },
      inclusionMap: { type: mongoose.Schema.Types.Mixed },
    },
    verificationHistory: [
      new mongoose.Schema(
        {
          matchScore: { type: Number, required: true },
          anomalies: [{ type: String }],
          result: { type: String, enum: ['PASS', 'FAIL'], required: true },
          timestamp: { type: Date, default: Date.now },
          details: { type: mongoose.Schema.Types.Mixed },
        },
        { _id: false }
      ),
    ],
    stage: { type: String, default: 'ROUGH' },
    owner: { type: String, default: 'admin' },
    ownerOrg: { type: String, default: 'MinerOrgMSP' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Diamond', DiamondSchema);