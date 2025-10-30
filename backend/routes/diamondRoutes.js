// backend/routes/diamondRoutes.js 

const express = require('express'); 
const router = express.Router(); 
const diamondController = require('../controllers/diamondController'); 

// RBAC configuration
const allowedRoles = {
  register: ['miner'],
  updateStage: ['cutter', 'certifier'],
  transfer: ['retailer'],
  verifyAI: ['miner', 'cutter', 'certifier', 'customer'],
  verify: ['miner', 'cutter', 'certifier', 'customer'],
  registerCut: ['cutter'],
  registerCert: ['certifier'],
  getHistory: ['retailer', 'customer']
};

function normalizeRole(roleRaw) {
  return String(roleRaw || '').trim().toLowerCase();
}

// Middleware per instruction: checkRole(action)
function checkRole(action) {
  return (req, res, next) => {
    const role = normalizeRole(req.headers['x-user-role']);
    const allowed = allowedRoles[action] || [];
    if (!allowed.includes(role)) {
      return res.status(403).json({ error: `Role ${role} not allowed to perform ${action}` });
    }
    next();
  };
}

// Lightweight async wrapper to surface unexpected errors to Express
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// Basic param hardening
router.param('diamondId', (req, res, next, diamondId) => {
  if (typeof diamondId !== 'string') {
    return res.status(400).json({ error: 'Invalid diamondId' });
  }
  const cleaned = diamondId.trim();
  if (!cleaned || !/^[A-Za-z0-9_.-]+$/.test(cleaned)) {
    return res.status(400).json({ error: 'diamondId must be alphanumeric, underscore, dot or dash' });
  }
  req.params.diamondId = cleaned;
  next();
});

router.param('country', (req, res, next, country) => {
  if (typeof country !== 'string') {
    return res.status(400).json({ error: 'Invalid country' });
  }
  const cleaned = country.trim();
  if (!cleaned || !/^[A-Za-z0-9 ._-]+$/.test(cleaned)) {
    return res.status(400).json({ error: 'country contains invalid characters' });
  }
  req.params.country = cleaned;
  next();
});

router.param('stage', (req, res, next, stage) => {
  if (typeof stage !== 'string') {
    return res.status(400).json({ error: 'Invalid stage' });
  }
  const cleaned = stage.trim();
  if (!cleaned || !/^[A-Za-z0-9_.-]+$/.test(cleaned)) {
    return res.status(400).json({ error: 'stage must be alphanumeric, underscore or dash' });
  }
  req.params.stage = cleaned;
  next();
});

// Register new diamond 
router.post('/register', checkRole('register'), wrap(diamondController.registerDiamond)); 

// Query diamond by ID 
router.get('/:diamondId', wrap(diamondController.queryDiamond)); 

// Get diamond history 
router.get('/:diamondId/history', checkRole('getHistory'), wrap(diamondController.getDiamondHistory)); 

// Verify diamond 
router.post('/:diamondId/verify', checkRole('verify'), wrap(diamondController.verifyDiamond)); 

// AI-based verification
router.post('/:diamondId/verify-ai', checkRole('verifyAI'), wrap(diamondController.verifyDiamondAI));

// Cutter registers cut and shape
router.post('/:diamondId/register-cut', checkRole('registerCut'), wrap(diamondController.registerCut));

// Certifier registers KP certificate
router.post('/:diamondId/register-cert', checkRole('registerCert'), wrap(diamondController.registerCert));

// Update diamond stage 
router.put('/:diamondId/stage', checkRole('updateStage'), wrap(diamondController.updateStage)); 

// Transfer diamond 
router.post('/:diamondId/transfer', checkRole('transfer'), wrap(diamondController.transferDiamond)); 

// Query all diamonds 
router.get('/', wrap(diamondController.queryAllDiamonds)); 

// Query by origin 
router.get('/origin/:country', wrap(diamondController.queryByOrigin)); 

// Query by stage 
router.get('/stage/:stage', wrap(diamondController.queryByStage)); 

module.exports = router;