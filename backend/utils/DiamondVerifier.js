// backend/utils/DiamondVerifier.js
// Utility to verify a diamond against its blockchain-stored digital twin

const crypto = require('crypto');

function canonicalizeAttributes(attrs) {
  if (!attrs || typeof attrs !== 'object') return '';
  const keys = Object.keys(attrs).sort();
  const obj = {};
  for (const k of keys) {
    const v = attrs[k];
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      // Shallow canonicalization for nested objects
      obj[k] = canonicalizeAttributes(v);
    } else {
      obj[k] = v;
    }
  }
  return JSON.stringify(obj);
}

function hashAttributes(attrs) {
  const data = canonicalizeAttributes(attrs);
  return crypto.createHash('sha256').update(data).digest('hex');
}

function similarityOfHashes(h1, h2) {
  if (!h1 || !h2) return 0;
  const len = Math.min(h1.length, h2.length);
  if (!len) return 0;
  let matches = 0;
  for (let i = 0; i < len; i++) {
    if (h1[i] === h2[i]) matches++;
  }
  return parseFloat(((matches / len) * 100).toFixed(2));
}

function fieldMatchScore(currentAttrs, baselineAttrs) {
  if (!currentAttrs || !baselineAttrs) return null;
  const keys = new Set([...Object.keys(currentAttrs), ...Object.keys(baselineAttrs)]);
  let matchCount = 0;
  let total = 0;
  for (const k of keys) {
    total++;
    const a = currentAttrs[k];
    const b = baselineAttrs[k];
    if (typeof a === 'number' && typeof b === 'number') {
      // Tolerance for numeric differences (e.g., carat measurement noise)
      if (Math.abs(a - b) <= 0.01) matchCount++;
    } else if (a !== undefined && b !== undefined && String(a).toLowerCase() === String(b).toLowerCase()) {
      matchCount++;
    }
  }
  if (!total) return 0;
  return parseFloat(((matchCount / total) * 100).toFixed(2));
}

function parsePattern(pattern) {
  try {
    const arr = typeof pattern === 'string' ? JSON.parse(pattern) : pattern;
    if (!Array.isArray(arr)) return [];
    return arr
      .map((incl) => ({
        type: incl.type || 'unknown',
        x: typeof incl.x === 'number' ? incl.x : parseFloat(incl.x),
        y: typeof incl.y === 'number' ? incl.y : parseFloat(incl.y),
        z: typeof incl.z === 'number' ? incl.z : parseFloat(incl.z),
      }))
      .filter((i) => !Number.isNaN(i.x) && !Number.isNaN(i.y) && !Number.isNaN(i.z));
  } catch (e) {
    return [];
  }
}

function fingerprintInclusion(i) {
  // Quantize coordinates to reduce noise
  const q = (n) => Math.round(n * 10) / 10; // nearest 0.1
  return `${i.type}:${q(i.x)},${q(i.y)},${q(i.z)}`;
}

function jaccardSimilarity(a, b) {
  if (a.length === 0 && b.length === 0) return 100;
  const A = new Set(a);
  const B = new Set(b);
  let intersection = 0;
  A.forEach((v) => {
    if (B.has(v)) intersection++;
  });
  const union = new Set([...A, ...B]).size;
  return parseFloat(((intersection / union) * 100).toFixed(2));
}

function detectAnomalies(currentMap, baselineMap, opts = {}) {
  const anomalies = [];
  const minUniquenessScore = opts.minUniquenessScore ?? 0.75;
  const minPatternSimilarity = opts.minPatternSimilarity ?? 60; // percent

  const currPattern = parsePattern(currentMap && currentMap.pattern);
  const basePattern = parsePattern(baselineMap && baselineMap.pattern);
  const currFp = currPattern.map(fingerprintInclusion);
  const baseFp = basePattern.map(fingerprintInclusion);
  const patternSimilarity = jaccardSimilarity(currFp, baseFp);

  if (patternSimilarity < minPatternSimilarity) {
    anomalies.push(`Pattern mismatch (similarity ${patternSimilarity}%)`);
  }

  const currUnique = currentMap && typeof currentMap.uniquenessScore === 'number' ? currentMap.uniquenessScore : null;
  if (currUnique !== null && currUnique < minUniquenessScore) {
    anomalies.push(`Low uniqueness score (${currUnique})`);
  }

  return { anomalies, patternSimilarity };
}

function computeMatchScore(currentAttributes, storedHash, options = {}) {
  const attrsHash = hashAttributes(currentAttributes || {});
  const hashSimilarity = similarityOfHashes(attrsHash, storedHash || '');
  const fieldScore = options.baselineAttributes ? fieldMatchScore(currentAttributes, options.baselineAttributes) : null;

  // Weighted combination: prefer fieldScore if available
  let score = hashSimilarity;
  if (typeof fieldScore === 'number') {
    score = Math.round((fieldScore * 0.7 + hashSimilarity * 0.3) * 100) / 100;
  }
  return { score, hashSimilarity, fieldScore };
}

function generateReport({ currentAttributes, storedDigitalTwin, currentInclusionMap }, opts = {}) {
  // storedDigitalTwin: { hash: string, inclusionMap: { pattern, uniquenessScore, generatedAt } }
  const match = computeMatchScore(currentAttributes, storedDigitalTwin && storedDigitalTwin.hash, {
    baselineAttributes: opts.baselineAttributes,
  });
  const anomaliesRes = detectAnomalies(currentInclusionMap, storedDigitalTwin && storedDigitalTwin.inclusionMap, opts);
  const timestamp = new Date().toISOString();

  const matchThreshold = opts.matchThreshold ?? 85; // percent
  const pass = match.score >= matchThreshold && anomaliesRes.anomalies.length === 0;

  return {
    matchScore: match.score,
    anomalies: anomaliesRes.anomalies,
    result: pass ? 'PASS' : 'FAIL',
    timestamp,
    // Extra details to aid debugging/traceability
    details: {
      hashSimilarity: match.hashSimilarity,
      fieldScore: match.fieldScore,
      patternSimilarity: anomaliesRes.patternSimilarity,
      thresholds: { matchThreshold, minUniquenessScore: opts.minUniquenessScore ?? 0.75, minPatternSimilarity: opts.minPatternSimilarity ?? 60 },
    },
  };
}

module.exports = {
  computeMatchScore,
  detectAnomalies,
  generateReport,
};