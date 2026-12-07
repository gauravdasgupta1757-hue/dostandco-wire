// Shared Airtable helpers. The token never leaves the server.
const BASE_ID = process.env.AIRTABLE_BASE_ID || 'appqIDspj2zqzYwYI';
const TOKEN = process.env.AIRTABLE_TOKEN;
const API = `https://api.airtable.com/v0/${BASE_ID}`;

// Table names exactly as they appear in the Dost& Co CRM base.
const TABLES = {
  leads: 'Leads',
  projects: 'Projects',
  clients: 'Clients',
  resources: 'Resources',
  team: 'Team',
  assignments: 'Resource Assignments',
  invoices: 'Client Invoices',
  payouts: 'Freelancer Payouts',
  capabilities: 'Capabilities',
  bands: 'Bands',
  statusLog: 'Status Log',
};

function checkAuth(req, res) {
  const pass = process.env.TEAM_PASSCODE;
  if (!TOKEN) {
    res.status(500).json({ error: 'AIRTABLE_TOKEN is not set on the server.' });
    return false;
  }
  if (pass && req.headers['x-team-key'] !== pass) {
    res.status(401).json({ error: 'Wrong or missing team passcode.' });
    return false;
  }
  return true;
}

async function at(path, opts = {}) {
  const r = await fetch(`${API}/${path}`, {
    ...opts,
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      'Content-Type': 'application/json',
      ...(opts.headers || {}),
    },
  });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) {
    const msg = body?.error?.message || body?.error?.type || r.statusText;
    throw new Error(`Airtable ${r.status}: ${msg}`);
  }
  return body;
}

async function listAll(table, fields) {
  const out = [];
  let offset;
  do {
    const p = new URLSearchParams({ pageSize: '100' });
    (fields || []).forEach((f) => p.append('fields[]', f));
    if (offset) p.set('offset', offset);
    const body = await at(`${encodeURIComponent(table)}?${p}`);
    out.push(...body.records.map((r) => ({ id: r.id, createdTime: r.createdTime, fields: r.fields })));
    offset = body.offset;
  } while (offset);
  return out;
}

async function create(table, fields) {
  const body = await at(encodeURIComponent(table), {
    method: 'POST',
    body: JSON.stringify({ records: [{ fields }], typecast: true }),
  });
  return body.records[0];
}

async function update(table, id, fields) {
  const body = await at(encodeURIComponent(table), {
    method: 'PATCH',
    body: JSON.stringify({ records: [{ id, fields }], typecast: true }),
  });
  return body.records[0];
}

module.exports = { TABLES, checkAuth, listAll, create, update };
