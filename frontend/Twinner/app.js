const API_BASE = 'http://localhost:3000/api/diamonds';
let currentRole = 'customer';

// Role-based UI visibility
const roleConfig = {
  miner: { register: true, verify: true, transfer: false, query: true },
  cutter: { register: true, verify: true, transfer: false, query: true },
  certifier: { register: true, verify: true, transfer: false, query: true },
  retailer: { register: false, verify: false, transfer: true, query: true },
  customer: { register: false, verify: true, transfer: false, query: true }
};

// Stage configuration for sequential flow
const stageConfig = {
  miner: { stage: 'ROUGH', fields: ['diamondId','carat', 'color', 'clarity', 'country', 'mine', 'location', 'latitude', 'longitude'] },
  cutter: { stage: 'CUT', fields: ['diamondId','cut', 'shape'] },
  certifier: { stage: 'CERTIFIED', fields: ['diamondId','kimberleyProcessCert'] }
};

function na(v){ return (v===undefined || v===null || v==='') ? 'NA' : v; }

function updateUIForRole(role) {
  currentRole = role || currentRole || 'customer';
  const cfg = roleConfig[currentRole] || roleConfig.customer;
  const sections = {
    register: document.getElementById('register'),
    verify: document.getElementById('verify'),
    transfer: document.getElementById('transfer'),
    query: document.getElementById('query')
  };
  const links = {
    register: document.querySelector('[data-route="register"]'),
    verify: document.querySelector('[data-route="verify"]'),
    transfer: document.querySelector('[data-route="transfer"]'),
    query: document.querySelector('[data-route="query"]')
  };
  Object.keys(cfg).forEach((key) => {
    const show = cfg[key];
    if (sections[key]) sections[key].style.display = show ? '' : 'none';
    if (links[key]) links[key].style.display = show ? 'inline-block' : 'none';
  });
  updateFormFieldsForRole(currentRole);
}

function updateFormFieldsForRole(role) {
  const formGroups = document.querySelectorAll('#register-form .form-group');
  const stageCfg = stageConfig[role];
  if (!stageCfg) return;

  formGroups.forEach(group => {
    const input = group.querySelector('input, select, textarea');
    if (input) {
      group.style.display = 'none';
      input.required = false;
      input.setCustomValidity('');
      group.classList.remove('has-error');
      const errorMsg = group.querySelector('.error-message');
      if (errorMsg) errorMsg.remove();
    }
  });

  formGroups.forEach(group => {
    const input = group.querySelector('input, select, textarea');
    if (input) {
      const fieldName = input.name;
      if (stageCfg.fields.includes(fieldName)) {
        group.style.display = '';
        input.required = ['diamondId','carat','color','clarity','country','cut','shape','kimberleyProcessCert'].includes(fieldName);
      }
    }
  });

  const submitButton = document.querySelector('#register-form button[type="submit"]');
  if (submitButton) {
    if (role === 'miner') submitButton.textContent = 'Register';
    else if (role === 'cutter') submitButton.textContent = 'Register Cut';
    else if (role === 'certifier') submitButton.textContent = 'Register Certificate';
  }

  const formTitle = document.querySelector('#register h2');
  if (formTitle) {
    if (role === 'miner') formTitle.textContent = 'Register Diamond';
    else if (role === 'cutter') formTitle.textContent = 'Register Cut & Shape';
    else if (role === 'certifier') formTitle.textContent = 'Register Certificate';
  }
}

const roleSelectEl = document.getElementById('role-select');
if (roleSelectEl) {
  roleSelectEl.addEventListener('change', (e) => updateUIForRole(e.target.value));
  updateUIForRole(roleSelectEl.value);
}

document.querySelectorAll('.nav-link').forEach((link) => {
  link.addEventListener('click', (e) => {
    e.preventDefault();
    const route = link.getAttribute('data-route');
    document.querySelectorAll('.nav-link').forEach((l) => l.classList.remove('active'));
    link.classList.add('active');
    document.querySelectorAll('.section').forEach((s) => s.classList.remove('visible'));
    const target = document.getElementById(route);
    if (target) target.classList.add('visible');
  });
});

function el(id) { return document.getElementById(id); }
function truncateHash(hash, size = 12) {
  if (!hash || typeof hash !== 'string') return '—';
  if (hash.length <= size) return hash;
  return `${hash.slice(0, size)}…`;
}
function showError(container, err) {
  const msg = (err && err.response && err.response.data && (err.response.data.error || err.response.data.message)) || err.message || 'Request failed';
  container.innerHTML = `<div class="card-box"><span class="badge fail">Error</span> ${msg}</div>`;
}

// Register per role
el('register-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const out = el('register-result');
  out.innerHTML = '<div class="card-box">Submitting…</div>';

  const diamondId = el('reg-diamondId').value.trim();

  try {
    if (currentRole === 'miner') {
      const payload = {
        diamondId,
        carat: parseFloat(el('reg-carat').value),
        color: el('reg-color').value.trim(),
        clarity: el('reg-clarity').value.trim(),
        country: el('reg-country').value.trim(),
        mine: el('reg-mine').value.trim(),
        location: el('reg-location').value.trim(),
        latitude: el('reg-lat').value ? parseFloat(el('reg-lat').value) : undefined,
        longitude: el('reg-lon').value ? parseFloat(el('reg-lon').value) : undefined,
        // cut/shape optional at miner step
        cut: el('reg-cut').value || undefined,
        shape: el('reg-shape').value || undefined,
      };
      await axios.post(`${API_BASE}/register`, payload, { headers: { 'X-User-Role': currentRole } });
    } else if (currentRole === 'cutter') {
      const payload = {
        cut: el('reg-cut').value.trim(),
        shape: el('reg-shape').value.trim()
      };
      await axios.post(`${API_BASE}/${encodeURIComponent(diamondId)}/register-cut`, payload, { headers: { 'X-User-Role': currentRole } });
    } else if (currentRole === 'certifier') {
      const payload = { kimberleyProcessCert: el('reg-kp').value.trim() };
      await axios.post(`${API_BASE}/${encodeURIComponent(diamondId)}/register-cert`, payload, { headers: { 'X-User-Role': currentRole } });
    }

    out.innerHTML = `
      <div class="card-box">
        <div class="kv">
          <div class="k">Status</div><div class="v"><span class="badge pass">Registered</span></div>
          <div class="k">Diamond ID</div><div class="v">${diamondId}</div>
        </div>
      </div>`;
    e.target.reset();
  } catch (err) {
    showError(out, err);
  }
});

// Verify (all roles allowed except retailer per visibility above)
el('verify-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const out = el('verify-result');
  out.innerHTML = '<div class="card-box">Verifying…</div>';

  const diamondId = el('ver-diamondId').value.trim();
  const submitToBlockchain = el('ver-submit-chain').checked;
  const attrs = {
    carat: el('ver-carat').value ? parseFloat(el('ver-carat').value) : undefined,
    color: el('ver-color').value || undefined,
    clarity: el('ver-clarity').value || undefined,
    cut: el('ver-cut').value || undefined,
    shape: el('ver-shape').value || undefined,
  };

  try {
    const { data } = await axios.post(
      `${API_BASE}/${encodeURIComponent(diamondId)}/verify-ai`,
      { attributes: attrs, submitToBlockchain },
      { headers: { 'X-User-Role': currentRole } }
    );
    const report = data && data.report ? data.report : data;
    const badge = report.result === 'PASS' ? '<span class="badge pass">Authentic</span>' : '<span class="badge fail">Not Authentic</span>';
    const anomalies = (report.anomalies && report.anomalies.length)
      ? `<ul class="list">${report.anomalies.map((a) => `<li class="list-item"><span>${a}</span></li>`).join('')}</ul>`
      : '<span class="badge muted">No anomalies</span>';

    out.innerHTML = `
      <div class="card-box">
        <div class="kv">
          <div class="k">Result</div><div class="v">${badge}</div>
          <div class="k">Score</div><div class="v">${report.matchScore}%</div>
          <div class="k">Method</div><div class="v">AI Verification</div>
          <div class="k">When</div><div class="v">${report.timestamp}</div>
        </div>
        <hr />
        <div class="kv">
          <div class="k">Hash Similarity</div><div class="v">${report.details?.hashSimilarity ?? '—'}%</div>
          <div class="k">Field Score</div><div class="v">${report.details?.fieldScore ?? '—'}%</div>
          <div class="k">Pattern Similarity</div><div class="v">${report.details?.patternSimilarity ?? '—'}%</div>
        </div>
        <div style="margin-top:10px;">
          <div class="k" style="margin-bottom:6px; font-weight:600; color:#3a4266;">Anomalies</div>
          ${anomalies}
        </div>
      </div>`;
  } catch (err) {
    showError(out, err);
  }
});

// Transfer: only retailer role has UI and backend permission
el('transfer-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const out = el('transfer-result');
  out.innerHTML = '<div class="card-box">Transferring…</div>';

  const diamondId = el('tr-diamondId').value.trim();
  const payload = {
    newOwner: el('tr-newOwner').value.trim(),
    notes: el('tr-notes').value,
  };

  try {
    const { data } = await axios.post(`${API_BASE}/${encodeURIComponent(diamondId)}/transfer`, payload, { headers: { 'X-User-Role': currentRole } });
    out.innerHTML = `
      <div class="card-box">
        <div class="kv">
          <div class="k">Status</div><div class="v"><span class="badge pass">Transferred</span></div>
          <div class="k">Diamond ID</div><div class="v">${diamondId}</div>
          <div class="k">New Owner</div><div class="v">${payload.newOwner}</div>
        </div>
      </div>`;
    e.target.reset();
  } catch (err) {
    showError(out, err);
  }
});

// Query Diamond + History
el('query-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const out = el('query-result');
  const histOut = el('history-result');
  out.innerHTML = '<div class="card-box">Loading…</div>';
  histOut.innerHTML = '';

  const diamondId = el('q-diamondId').value.trim();
  try {
    const { data } = await axios.get(`${API_BASE}/${encodeURIComponent(diamondId)}`, { headers: { 'X-User-Role': currentRole } });
    const d = data && data.data ? data.data : data;
    const attrs = d.attributes || {};
    const origin = d.origin || {};
    const twin = d.digitalTwin || {};
    const primaryHash = twin.primaryHash || twin.hash || '';

    out.innerHTML = `
      <div class="card-box">
        <div class="kv">
          <div class="k">Diamond ID</div><div class="v">${d.diamondId || diamondId}</div>
          <div class="k">Stage</div><div class="v">${na(d.stage)}</div>
          <div class="k">Owner</div><div class="v">${na(d.owner)}</div>
          <div class="k">Digital Twin Hash</div><div class="v">${truncateHash(primaryHash)}</div>
        </div>
        <hr />
        <div class="kv">
          <div class="k">Carat</div><div class="v">${na(attrs.carat)}</div>
          <div class="k">Color</div><div class="v">${na(attrs.color)}</div>
          <div class="k">Clarity</div><div class="v">${na(attrs.clarity)}</div>
          <div class="k">Cut</div><div class="v">${na(attrs.cut)}</div>
          <div class="k">Shape</div><div class="v">${na(attrs.shape)}</div>
        </div>
        <div class="kv" style="margin-top:10px;">
          <div class="k">Origin Country</div><div class="v">${na(origin.country)}</div>
          <div class="k">Mine</div><div class="v">${na(origin.mine)}</div>
          <div class="k">Location</div><div class="v">${na(origin.location)}</div>
          <div class="k">GPS</div><div class="v">${origin.gpsCoordinates ? `${origin.gpsCoordinates.latitude}, ${origin.gpsCoordinates.longitude}` : 'NA'}</div>
          <div class="k">KP Cert</div><div class="v">${na(origin.kimberleyProcessCert)}</div>
        </div>
      </div>`;

    try {
      if (currentRole === 'retailer' || currentRole === 'customer') {
        const { data: histData } = await axios.get(`${API_BASE}/${encodeURIComponent(diamondId)}/history`, { headers: { 'X-User-Role': currentRole } });
        const history = histData && histData.data ? histData.data : histData;
        if (Array.isArray(history) && history.length) {
          histOut.innerHTML = `
            <div class="card-box">
              <div style="font-weight:700; color:#1d2340; margin-bottom:8px;">Blockchain History</div>
              ${history.map((h) => {
                const ts = h.timestamp || h.TxId || h.txId || h.blockTimestamp || '—';
                const action = h.action || h.event || h.type || 'Transaction';
                return `<div class=\"list-item\"><div>${action}</div><div class=\"meta\">${ts}</div></div>`;
              }).join('')}
            </div>`;
        } else {
          histOut.innerHTML = '<div class="card-box"><span class="badge muted">No history found</span></div>';
        }
      } else {
        histOut.innerHTML = '<div class="card-box"><span class="badge muted">History restricted</span></div>';
      }
    } catch (histErr) {
      histOut.innerHTML = '<div class="card-box"><span class="badge muted">History unavailable</span></div>';
      console.error(histErr);
    }
  } catch (err) {
    showError(out, err);
  }
});