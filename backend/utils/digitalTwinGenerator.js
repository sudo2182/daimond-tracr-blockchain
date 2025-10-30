// backend/utils/digitalTwinGenerator.js

const crypto = require('crypto');

class DigitalTwinGenerator {
  generateHash(diamond) {
    // Deterministic hash: canonicalize and default missing values to 'NA' for strings
    const canonical = {
      carat: Number(diamond.carat),
      color: String(diamond.color || 'NA'),
      clarity: String(diamond.clarity || 'NA'),
      cut: String(diamond.cut || 'NA'),
      shape: String(diamond.shape || 'NA'),
    };
    const data = JSON.stringify(canonical);

    return crypto.createHash('sha256').update(data).digest('hex');
  }

  generateInclusionMap() {
    const numInclusions = Math.floor(Math.random() * 5) + 1;
    const inclusions = [];

    for (let i = 0; i < numInclusions; i++) {
      inclusions.push({
        x: parseFloat((Math.random() * 10).toFixed(2)),
        y: parseFloat((Math.random() * 10).toFixed(2)),
        z: parseFloat((Math.random() * 10).toFixed(2)),
        type: ['crystal', 'feather', 'cloud', 'pinpoint'][Math.floor(Math.random() * 4)],
      });
    }

    return {
      pattern: JSON.stringify(inclusions),
      uniquenessScore: parseFloat((Math.random() * 0.3 + 0.7).toFixed(3)),
      generatedAt: new Date().toISOString(),
    };
  }

  verifyDiamond(originalHash, currentDiamond) {
    const currentHash = this.generateHash(currentDiamond);

    if (originalHash === currentHash) {
      return {
        isAuthentic: true,
        confidence: 100,
        method: 'EXACT_HASH_MATCH',
      };
    }

    const similarity = this._calculateSimilarity(originalHash, currentHash);

    return {
      isAuthentic: similarity > 95,
      confidence: similarity,
      method: 'FUZZY_MATCH',
    };
  }

  _calculateSimilarity(hash1, hash2) {
    let matches = 0;
    const length = Math.min(hash1.length, hash2.length);

    for (let i = 0; i < length; i++) {
      if (hash1[i] === hash2[i]) matches++;
    }

    return parseFloat(((matches / length) * 100).toFixed(2));
  }

  generateVerificationData(originalDiamond, currentDiamond) {
    return {
      caratMatch: Math.abs(originalDiamond.carat - currentDiamond.carat) < 0.01,
      colorMatch: originalDiamond.color === currentDiamond.color,
      clarityMatch: originalDiamond.clarity === currentDiamond.clarity,
      dimensionsMatch: true,
      anomalies: [],
      method: 'DIGITAL_TWIN_COMPARISON',
    };
  }
}

module.exports = new DigitalTwinGenerator();