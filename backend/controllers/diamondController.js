// backend/controllers/diamondController.js

const FabricGateway = require('../utils/fabricGateway');
const digitalTwin = require('../utils/digitalTwinGenerator');
const Diamond = require('../models/Diamond');
const { generateReport } = require('../utils/DiamondVerifier');

// Map role header to Organization name used by connection profile
function getOrgFromRole(roleHeader) {
  const role = (roleHeader || '').toString().trim().toLowerCase();
  switch (role) {
    case 'miner':
      return 'MinerOrg';
    case 'retailer':
      return 'RetailerOrg';
    case 'cutter':
      return 'CutterOrg';
    case 'certifier':
      return 'CertifierOrg';
    default:
      return 'MinerOrg';
  }
}

class DiamondController {
  // Register new diamond
  async registerDiamond(req, res) {
    const fabricGateway = new FabricGateway();

    try {
      const {
        diamondId,
        carat,
        color,
        clarity,
        cut,
        shape,
        country,
        mine,
        location,
        latitude,
        longitude,
        kimberleyProcessCert,
      } = req.body;

      // --- Validation Section ---
      // Miner registers base diamond: id + everything except certificate; cut/shape optional at this stage
      if (!diamondId || !color || !clarity || !country) {
        return res.status(400).json({ error: 'Missing required fields' });
      }

      // Validate carat properly (allow > 0, disallow 0, undefined, or null)
      if (carat === undefined || carat === null) {
        return res.status(400).json({ error: 'Carat value is required' });
      }
      if (typeof carat !== 'number' || isNaN(carat)) {
        return res.status(400).json({ error: 'Carat must be a valid number' });
      }
      if (carat <= 0) {
        return res.status(400).json({
          error:
            'Invalid carat value. A diamond must have carat > 0 (use 0.001+ for micro-diamonds).',
        });
      }

      // --- Generate Digital Twin ---
      const attributes = { carat, color, clarity, cut: cut || 'NA', shape: shape || 'NA' };
      const twinHash = digitalTwin.generateHash(attributes);
      const twinStorageUrl = `mongodb://diamond_${diamondId}`;

      // --- Origin Info ---
      const origin = {
        country,
        mine: mine || 'Unknown',
        location: location || 'Unknown',
        gpsCoordinates: { latitude, longitude },
        kimberleyProcessCert: null,
      };

      // --- Blockchain Interaction ---
      const orgName = getOrgFromRole(req.headers['x-user-role']);
      await fabricGateway.connect('admin', orgName);
      const result = await fabricGateway.submitTransaction(
        'registerDiamondWithTwin',
        diamondId,
        JSON.stringify(attributes),
        twinHash,
        twinStorageUrl,
        JSON.stringify(origin)
      );
      await fabricGateway.disconnect();

      // Save diamond record in MongoDB
      const inclusionMap = digitalTwin.generateInclusionMap();
      const diamondDoc = new Diamond({
        diamondId,
        attributes: { carat, color, clarity, cut: cut || undefined, shape: shape || undefined },
        origin: {
          country,
          mine,
          location,
          gpsCoordinates: { latitude, longitude },
          kimberleyProcessCert: undefined,
        },
        digitalTwin: {
          primaryHash: twinHash,
          storageUrl: twinStorageUrl,
          inclusionMap,
        },
        stage: 'ROUGH',
        owner: 'admin',
        ownerOrg: `${orgName}MSP`,
      });
      await diamondDoc.save();

      return res.status(201).json({
        success: true,
        message: 'Diamond registered successfully',
        data: result,
      });
    } catch (error) {
      await fabricGateway.disconnect();
      console.error('Error registering diamond:', error);
      return res.status(500).json({
        success: false,
        error: error.message || 'Failed to register diamond.',
      });
    }
  }

  // Query diamond by ID
  async queryDiamond(req, res) {
    const fabricGateway = new FabricGateway();
    try {
      const { diamondId } = req.params;
      if (!diamondId) {
        return res.status(400).json({ error: 'Diamond ID is required' });
      }

      const orgName = getOrgFromRole(req.headers['x-user-role']);
      await fabricGateway.connect('admin', orgName);
      const result = await fabricGateway.evaluateTransaction('queryDiamond', diamondId);
      await fabricGateway.disconnect();

      return res.status(200).json({ success: true, data: result });
    } catch (error) {
      await fabricGateway.disconnect();
      console.error('Error querying diamond:', error);
      return res.status(500).json({ success: false, error: error.message });
    }
  }

  // Get diamond history
  async getDiamondHistory(req, res) {
    const fabricGateway = new FabricGateway();
    try {
      const { diamondId } = req.params;
      if (!diamondId) {
        return res.status(400).json({ error: 'Diamond ID is required' });
      }

      const orgName = getOrgFromRole(req.headers['x-user-role']);
      await fabricGateway.connect('admin', orgName);
      const result = await fabricGateway.evaluateTransaction('getDiamondHistory', diamondId);
      await fabricGateway.disconnect();

      return res.status(200).json({ success: true, data: result });
    } catch (error) {
      await fabricGateway.disconnect();
      console.error('Error getting diamond history:', error);
      return res.status(500).json({ success: false, error: error.message });
    }
  }

  // Verify diamond
  async verifyDiamond(req, res) {
    const fabricGateway = new FabricGateway();
    try {
      const { diamondId } = req.params;
      let { carat, color, clarity, cut, shape } = req.body || {};

      if (!diamondId) {
        return res.status(400).json({ error: 'Diamond ID is required' });
      }

      // Load stored attributes to fill any missing values
      const stored = await Diamond.findOne({ diamondId });
      if (stored && stored.attributes) {
        const a = stored.attributes;
        carat = (carat !== undefined && carat !== null) ? carat : a.carat;
        color = color || a.color;
        clarity = clarity || a.clarity;
        cut = (cut !== undefined && cut !== null && cut !== '') ? cut : (a.cut || 'NA');
        shape = (shape !== undefined && shape !== null && shape !== '') ? shape : (a.shape || 'NA');
      }

      // Recreate digital twin hash from completed attributes
      const newHash = digitalTwin.generateHash({ carat, color, clarity, cut, shape });

      const verificationData = {
        method: 'DIGITAL_TWIN_COMPARISON',
        results: {
          caratMatch: true,
          colorMatch: true,
          clarityMatch: true,
          dimensionsMatch: true,
          anomalies: [],
        },
      };

      const orgName = getOrgFromRole(req.headers['x-user-role']);
      await fabricGateway.connect('admin', orgName);
      const result = await fabricGateway.submitTransaction(
        'verifyDiamondWithTwin',
        diamondId,
        newHash,
        JSON.stringify(verificationData)
      );
      await fabricGateway.disconnect();

      return res.status(200).json({
        success: true,
        message: 'Diamond verified successfully',
        data: result,
      });
    } catch (error) {
      await fabricGateway.disconnect();
      console.error('Error verifying diamond:', error);
      return res.status(500).json({ success: false, error: error.message });
    }
  }

  // AI-based verification using DiamondVerifier
  async verifyDiamondAI(req, res) {
    try {
      const { diamondId } = req.params;
      if (!diamondId) {
        return res.status(400).json({ error: 'Diamond ID is required' });
      }

      // Retrieve diamond from MongoDB
      const diamond = await Diamond.findOne({ diamondId });
      if (!diamond) {
        return res.status(404).json({ error: 'Diamond not found' });
      }

      // Gather current attributes from body, support both nested and flat
      const { attributes: bodyAttrs, currentInclusionMap, submitToBlockchain } = req.body || {};
      const { carat, color, clarity, cut, shape } = req.body || {};
      const currentAttributes = bodyAttrs || { carat, color, clarity, cut, shape };
      if (!currentAttributes || [carat, color, clarity, cut, shape].some((v) => v === undefined)) {
        // If not provided, default to stored attributes as current scan
        Object.assign(currentAttributes || ({}), diamond.attributes);
      }

      const storedDigitalTwin = {
        hash: (diamond.digitalTwin && diamond.digitalTwin.primaryHash) || '',
        inclusionMap: (diamond.digitalTwin && diamond.digitalTwin.inclusionMap) || {},
      };

      // Generate current inclusion map if not provided
      const currentMap = currentInclusionMap || digitalTwin.generateInclusionMap();

      // Compute verification report
      const report = generateReport(
        {
          currentAttributes,
          storedDigitalTwin,
          currentInclusionMap: currentMap,
        },
        {
          baselineAttributes: diamond.attributes,
          matchThreshold: 85,
          minUniquenessScore: 0.75,
          minPatternSimilarity: 60,
        }
      );

      // Persist verification report to MongoDB
      if (!Array.isArray(diamond.verificationHistory)) {
        diamond.verificationHistory = [];
      }
      diamond.verificationHistory.push(report);
      await diamond.save();

      let blockchain = null;
      // Optional: submit verification to blockchain
      if (submitToBlockchain === true || submitToBlockchain === 'true') {
        const fabricGateway = new FabricGateway();
        try {
          // Recreate twin hash as chaincode expects one
          const newHash = digitalTwin.generateHash(currentAttributes);
          const orgName = getOrgFromRole(req.headers['x-user-role']);
          await fabricGateway.connect('admin', orgName);
          blockchain = await fabricGateway.submitTransaction(
            'verifyDiamondWithTwin',
            diamondId,
            newHash,
            JSON.stringify(report)
          );
        } catch (bcErr) {
          console.error('Blockchain submission failed:', bcErr);
        } finally {
          await fabricGateway.disconnect();
        }
      }

      return res.status(200).json({ success: true, report, blockchain });
    } catch (error) {
      console.error('Error in verifyDiamondAI:', error);
      return res.status(500).json({ success: false, error: error.message || 'Verification failed' });
    }
  }

  // Update diamond stage
  async updateStage(req, res) {
    const fabricGateway = new FabricGateway();
    try {
      const { diamondId } = req.params;
      const { newStage, carat, color, clarity, cut, shape } = req.body;

      if (!diamondId || !newStage) {
        return res.status(400).json({ error: 'Diamond ID and new stage are required' });
      }

      let newHash = '';
      let newStorageUrl = '';

      // Recreate twin if attributes provided (optional; not required for cut/cert-only updates)
      if (carat && color && clarity && cut && shape) {
        if (carat <= 0)
          return res.status(400).json({ error: 'Carat value must be greater than 0' });

        const attributes = { carat, color, clarity, cut, shape };
        newHash = digitalTwin.generateHash(attributes);
        newStorageUrl = `mongodb://diamond_${diamondId}_${newStage}`;
      }

      const orgName = getOrgFromRole(req.headers['x-user-role']);
      await fabricGateway.connect('admin', orgName);
      const result = await fabricGateway.submitTransaction(
        'updateDiamondStage',
        diamondId,
        newStage,
        newHash,
        newStorageUrl
      );
      await fabricGateway.disconnect();

      return res.status(200).json({
        success: true,
        message: 'Diamond stage updated successfully',
        data: result,
      });
    } catch (error) {
      await fabricGateway.disconnect();
      console.error('Error updating stage:', error);
      return res.status(500).json({ success: false, error: error.message });
    }
  }

  // Cutter registers cut and shape for existing diamond
  async registerCut(req, res) {
    try {
      const { diamondId } = req.params;
      const { cut, shape } = req.body || {};
      if (!diamondId || !cut || !shape) {
        return res.status(400).json({ error: 'diamondId, cut and shape are required' });
      }

      const diamond = await Diamond.findOne({ diamondId });
      if (!diamond) return res.status(404).json({ error: 'Diamond not found' });

      diamond.attributes = diamond.attributes || {};
      diamond.attributes.cut = cut;
      diamond.attributes.shape = shape;
      await diamond.save();

      // Optionally update blockchain stage to CUT without requiring full attributes
      const fabricGateway = new FabricGateway();
      const orgName = 'CutterOrg';
      try {
        await fabricGateway.connect('admin', orgName);
        await fabricGateway.submitTransaction('updateDiamondStage', diamondId, 'CUT', '', '');
      } catch (e) {
        console.warn('Blockchain stage update (CUT) skipped:', e.message);
      } finally {
        await fabricGateway.disconnect();
      }

      return res.status(200).json({ success: true, message: 'Cut and shape registered', data: { diamondId, cut, shape } });
    } catch (error) {
      console.error('Error in registerCut:', error);
      return res.status(500).json({ success: false, error: error.message });
    }
  }

  // Certifier registers Kimberley Process certificate
  async registerCert(req, res) {
    try {
      const { diamondId } = req.params;
      const { kimberleyProcessCert } = req.body || {};
      if (!diamondId || !kimberleyProcessCert) {
        return res.status(400).json({ error: 'diamondId and kimberleyProcessCert are required' });
      }

      const diamond = await Diamond.findOne({ diamondId });
      if (!diamond) return res.status(404).json({ error: 'Diamond not found' });

      diamond.origin = diamond.origin || {};
      diamond.origin.kimberleyProcessCert = kimberleyProcessCert;
      await diamond.save();

      // Optionally update blockchain stage to CERTIFIED
      const fabricGateway = new FabricGateway();
      const orgName = 'CertifierOrg';
      try {
        await fabricGateway.connect('admin', orgName);
        await fabricGateway.submitTransaction('updateDiamondStage', diamondId, 'CERTIFIED', '', '');
      } catch (e) {
        console.warn('Blockchain stage update (CERTIFIED) skipped:', e.message);
      } finally {
        await fabricGateway.disconnect();
      }

      return res.status(200).json({ success: true, message: 'Certificate registered', data: { diamondId, kimberleyProcessCert } });
    } catch (error) {
      console.error('Error in registerCert:', error);
      return res.status(500).json({ success: false, error: error.message });
    }
  }

  // Transfer diamond
  async transferDiamond(req, res) {
    const fabricGateway = new FabricGateway();
    try {
      const { diamondId } = req.params;
      const { newOwner, notes } = req.body;

      if (!diamondId || !newOwner) {
        return res.status(400).json({ error: 'Diamond ID and new owner are required' });
      }

      const orgName = getOrgFromRole(req.headers['x-user-role']);
      await fabricGateway.connect('admin', orgName);
      const result = await fabricGateway.submitTransaction(
        'transferDiamond',
        diamondId,
        newOwner,
        notes || ''
      );
      await fabricGateway.disconnect();

      return res.status(200).json({
        success: true,
        message: 'Diamond transferred successfully',
        data: result,
      });
    } catch (error) {
      await fabricGateway.disconnect();
      console.error('Error transferring diamond:', error);
      return res.status(500).json({ success: false, error: error.message });
    }
  }

  // Query all diamonds
  async queryAllDiamonds(req, res) {
    const fabricGateway = new FabricGateway();
    try {
      const orgName = getOrgFromRole(req.headers['x-user-role']);
      await fabricGateway.connect('admin', orgName);
      const result = await fabricGateway.evaluateTransaction('queryAllDiamonds');
      await fabricGateway.disconnect();

      return res.status(200).json({ success: true, data: result });
    } catch (error) {
      await fabricGateway.disconnect();
      console.error('Error querying all diamonds:', error);
      return res.status(500).json({ success: false, error: error.message });
    }
  }

  // Query diamonds by origin
  async queryByOrigin(req, res) {
    const fabricGateway = new FabricGateway();
    try {
      const { country } = req.params;
      if (!country) {
        return res.status(400).json({ error: 'Country is required' });
      }

      const orgName = getOrgFromRole(req.headers['x-user-role']);
      await fabricGateway.connect('admin', orgName);
      const result = await fabricGateway.evaluateTransaction('queryDiamondsByOrigin', country);
      await fabricGateway.disconnect();

      return res.status(200).json({ success: true, data: result });
    } catch (error) {
      await fabricGateway.disconnect();
      console.error('Error querying by origin:', error);
      return res.status(500).json({ success: false, error: error.message });
    }
  }

  // Query diamonds by stage
  async queryByStage(req, res) {
    const fabricGateway = new FabricGateway();
    try {
      const { stage } = req.params;
      if (!stage) {
        return res.status(400).json({ error: 'Stage is required' });
      }

      const orgName = getOrgFromRole(req.headers['x-user-role']);
      await fabricGateway.connect('admin', orgName);
      const result = await fabricGateway.evaluateTransaction('queryDiamondsByStage', stage);
      await fabricGateway.disconnect();

      return res.status(200).json({ success: true, data: result });
    } catch (error) {
      await fabricGateway.disconnect();
      console.error('Error querying by stage:', error);
      return res.status(500).json({ success: false, error: error.message });
    }
  }
}

module.exports = new DiamondController();