// Shared helpers: Airtable access + team sign-in sessions. Secrets never leave the server.
const crypto = require('crypto');

const BASE_ID = process.env.AIRTABLE_BASE_ID || 'appqIDspj2zqzYwYI';
const TOKEN = process.env.AIRTABLE_TOKEN;
const API = `https://api.airtable.com/v0/${BASE_ID}`;
const SECRET = process.env.SESSION_SECRET || crypto.createHash('sha256').update('wire:' + (TOKEN || '')).digest('hex');
const COOKIE = 'wire_s';
const MAX_AGE = 60 * 60 * 24 * 30; // 30 days

const TABLES = {
  leads: 'Leads', projects: 'Projects', clients: 'Clients', resources: 'Resources', team: 'Team',
  assignments: 'Resource Assignments', invoices: 'Client Invoices', payouts: 'Freelancer Payouts',
  capabilities: 'Capabilities', bands: 'Bands', statusLog: 'Status Log', proposals: 'Cost Proposals',
};

/* ---------- Airtable ---------- */
async function at(path, opts = {}) {
  const r = await fetch(`${API}/${path}`, {
    ...opts,
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json', ...(opts.headers || {}) },
  });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Airtable ${r.status}: ${body?.error?.message || body?.error?.type || r.statusText}`);
  return body;
}
async function listAll(table, fields) {
  const out = []; let offset;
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
const getRecord = (table, id) => at(`${encodeURIComponent(table)}/${id}`);
async function create(table, fields) {
  const b = await at(encodeURIComponent(table), { method: 'POST', body: JSON.stringify({ records: [{ fields }], typecast: true }) });
  return b.records[0];
}
async function update(table, id, fields) {
  const b = await at(encodeURIComponent(table), { method: 'PATCH', body: JSON.stringify({ records: [{ id, fields }], typecast: true }) });
  return b.records[0];
}

/* ---------- sessions ---------- */
const b64 = (s) => Buffer.from(s).toString('base64url');
const sig = (s) => crypto.createHmac('sha256', SECRET).update(s).digest('base64url');
function makeCookie(user) {
  const payload = b64(JSON.stringify({ id: user.id, email: user.email, name: user.name, exp: Date.now() + MAX_AGE * 1000 }));
  return `${COOKIE}=${payload}.${sig(payload)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${MAX_AGE}`;
}
const clearCookie = () => `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
function readSession(req) {
  const raw = (req.headers.cookie || '').split(';').map((s) => s.trim()).find((s) => s.startsWith(COOKIE + '='));
  if (!raw) return null;
  const [payload, mac] = raw.slice(COOKIE.length + 1).split('.');
  if (!payload || !mac) return null;
  const a = Buffer.from(sig(payload)), b = Buffer.from(mac);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try { const s = JSON.parse(Buffer.from(payload, 'base64url').toString()); return s.exp > Date.now() ? s : null; } catch { return null; }
}
async function findMember(email) {
  if (!email) return null;
  const team = await listAll(TABLES.team, ['Name', 'Email', 'Active', 'Role']);
  const m = team.find((t) => String(t.fields.Email || '').trim().toLowerCase() === String(email).trim().toLowerCase());
  if (!m || m.fields.Active === false) return null;
  return { id: m.id, email: m.fields.Email, name: m.fields.Name, role: m.fields.Role };
}

function checkAuth(req, res) {
  if (!TOKEN) { res.status(500).json({ error: 'AIRTABLE_TOKEN is not set on the server.' }); return null; }
  const s = readSession(req);
  if (!s) { res.status(401).json({ error: 'Please sign in.' }); return null; }
  return s;
}

module.exports = { at, TABLES, listAll, getRecord, create, update, makeCookie, clearCookie, readSession, findMember, checkAuth };
