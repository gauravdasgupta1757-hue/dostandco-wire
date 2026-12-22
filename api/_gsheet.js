// Shared server helpers: the Master Ops Google Sheet (via a Google service account) + team sign-in sessions.
// Env: MASTER_SHEET_ID, GOOGLE_SERVICE_ACCOUNT_JSON (the whole key file, raw or base64), SESSION_SECRET.
// Without the two Google variables the Wire runs on a bundled read-only snapshot (api/_data/seed.json).
const crypto = require('crypto');
const SCHEMA = require('../os/schema.json');

const SHEET_ID = process.env.MASTER_SHEET_ID;
const SA_RAW = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
// Preferred route: the "Wire bridge" Apps Script deployed from the Master Sheet as a web app (no Google Cloud setup).
const BRIDGE_URL = process.env.SHEET_BRIDGE_URL || '';
const BRIDGE_TOKEN = process.env.SHEET_BRIDGE_TOKEN || '';
const SA_LIVE = !!(SHEET_ID && SA_RAW);
const LIVE = !!(BRIDGE_URL && BRIDGE_TOKEN) || SA_LIVE;
const SECRET = process.env.SESSION_SECRET || crypto.createHash('sha256').update('wire:' + (process.env.AIRTABLE_TOKEN || '')).digest('hex');
const COOKIE = 'wire_s';
const MAX_AGE = 60 * 60 * 24 * 30;

/* ---------- Google auth (service account JWT → access token) ---------- */
let SA = null, TOKEN = null;
function sa() {
  if (SA) return SA;
  const raw = SA_RAW.trim().startsWith('{') ? SA_RAW : Buffer.from(SA_RAW, 'base64').toString();
  SA = JSON.parse(raw); return SA;
}
async function token() {
  if (TOKEN && TOKEN.exp > Date.now() + 60000) return TOKEN.value;
  const { client_email, private_key } = sa();
  const now = Math.floor(Date.now() / 1000);
  const b = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const unsigned = `${b({ alg: 'RS256', typ: 'JWT' })}.${b({ iss: client_email, scope: 'https://www.googleapis.com/auth/spreadsheets', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 })}`;
  const sig = crypto.createSign('RSA-SHA256').update(unsigned).sign(private_key, 'base64url');
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${unsigned}.${sig}` }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error('Google sign-in for the Sheet failed: ' + (j.error_description || j.error));
  TOKEN = { value: j.access_token, exp: Date.now() + j.expires_in * 1000 };
  return TOKEN.value;
}
async function gs(path, opts = {}) {
  const r = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}${path}`, {
    ...opts, headers: { Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json', ...(opts.headers || {}) },
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Google Sheets ${r.status}: ${j.error?.message || r.statusText}`);
  return j;
}

/* ---------- reading ---------- */
const q = (tab) => `'${tab.replace(/'/g, "''")}'`;
const colL = (n) => { let s = ''; n++; while (n) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
const serialToISO = (n) => new Date(Math.round((n - 25569) * 86400000)).toISOString().slice(0, 10);

function clean(tab, values) {
  const t = SCHEMA.tabs[tab]; if (!t) return { headers: [], rows: [] };
  const cols = t.cols, hs = cols.map((c) => c.h);
  const inputs = cols.map((c, i) => (c.calc ? -1 : i)).filter((i) => i >= 0);
  const key = tab === 'Project P&L' ? [0] : inputs.length ? inputs : hs.map((_, i) => i);
  const rows = [];
  (values || []).slice(1).forEach((raw, k) => {
    const v = hs.map((_, i) => {
      let x = raw[i]; if (x === undefined || x === null) x = '';
      if (typeof x === 'number' && ['date', 'month'].includes(cols[i].type)) x = serialToISO(x);
      return x;
    });
    if (tab === 'Receivables' ? v[0] !== '' : key.some((i) => v[i] !== '' && v[i] !== 0)) rows.push({ r: k + 2, v });
  });
  return { headers: hs, rows };
}

async function bridge(body) {
  const r = await fetch(BRIDGE_URL, { method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ token: BRIDGE_TOKEN, ...body }) });
  const text = await r.text();
  let j; try { j = JSON.parse(text); } catch { throw new Error('The Sheet bridge did not answer (check the Apps Script deployment).'); }
  if (j.error) throw new Error('Sheet: ' + j.error);
  return j;
}
// never let typed text become a formula in the Sheet
const safe = (v) => (typeof v === 'string' && /^[=+\-@]/.test(v) && isNaN(Number(v)) ? "'" + v : v);
function convert(tab, values) {
  const cols = SCHEMA.tabs[tab].cols, out = {};
  for (const [h, v] of Object.entries(values)) { const c = cols.find((x) => x.h === h); if (c && !c.calc) out[h] = safe(toCell(c, v)); }
  return out;
}

async function readAll() {
  if (BRIDGE_URL && BRIDGE_TOKEN) {
    const j = await bridge({ action: 'read' });
    const out = { live: true };
    for (const [tab, t] of Object.entries(SCHEMA.tabs)) {
      const b = j.tabs[tab]; const hs = t.cols.map((c) => c.h);
      if (!b) { out[tab] = { headers: hs, rows: [] }; continue; }
      out[tab] = { headers: hs, rows: b.rows.map((r) => ({ r: r.r, v: hs.map((h) => { const i = b.headers.indexOf(h); return i < 0 || r.v[i] == null ? '' : r.v[i]; }) })) };
    }
    return out;
  }
  if (!SA_LIVE) return { live: false, ...require('./_data/seed.json') };
  const tabs = Object.keys(SCHEMA.tabs).filter((t) => !['Dashboard', 'Muse'].includes(t));
  const extra = ['Muse', 'Dashboard'].filter((t) => SCHEMA.tabs[t]);
  const ranges = tabs.map((t) => `${q(t)}!A1:${colL(Math.max(1, SCHEMA.tabs[t].cols.length) - 1)}1000`)
    .concat(extra.map((t) => (t === 'Muse' ? `${q('Muse')}!A4:B60` : `${q('Dashboard')}!B5:I31`)));
  const p = new URLSearchParams({ valueRenderOption: 'UNFORMATTED_VALUE', dateTimeRenderOption: 'SERIAL_NUMBER' });
  ranges.forEach((r) => p.append('ranges', r));
  const j = await gs(`/values:batchGet?${p}`);
  const out = { live: true };
  tabs.forEach((t, i) => { out[t] = clean(t, j.valueRanges[i].values); });
  if (!extra.length) return out;
  const mu = j.valueRanges[tabs.length].values || [];
  out.Muse = { headers: ['Topic', 'Text'], rows: mu.map((v, k) => ({ r: k + 4, v: [v[0] || '', v[1] || ''] })).filter((x) => x.v[0]) };
  const d = j.valueRanges[tabs.length + 1].values || [];
  const cell = (row, col) => ((d[row - 5] || [])[col.charCodeAt(0) - 66] ?? '');
  out.Dashboard = {
    settings: { targetMargin: cell(5, 'C'), gst: cell(5, 'F'), usd: cell(5, 'I') },
    blocks: ['B', 'E', 'H'].map((c) => {
      const nx = String.fromCharCode(c.charCodeAt(0) + 1);
      return { title: cell(7, c), items: [8, 9, 10, 11, 12, 13, 14, 15].map((r) => ({ label: cell(r, c), value: cell(r, nx) })) };
    }),
    outlook: Array.from({ length: 12 }, (_, k) => {
      const r = 20 + k, m = cell(r, 'B');
      return { month: typeof m === 'number' ? serialToISO(m) : m, oneTime: cell(r, 'C'), retainer: cell(r, 'E'), total: cell(r, 'F'), cum: cell(r, 'H') };
    }),
  };
  return out;
}

/* ---------- writing ---------- */
const ID_PREFIX = { Leads: 'L', 'Outreach Log': 'O', Pipeline: 'OP', Proposals: 'PR', Clients: 'C', Tasks: 'T', 'Project Team & Costs': 'TC',
  Resources: 'R', Invoices: 'INV', Expenses: 'E', Payouts: 'PO', 'Deck Library': 'D', Talent: 'TL', 'Talent Bookings': 'TB' };
const stamp = () => new Date(Date.now() + 330 * 60000).toISOString().replace('T', ' ').slice(0, 19); // IST
const isStatus = (c) => c.type === 'list' && /status|stage|health|outcome|payment released/i.test(c.h);

function toCell(c, v) {
  if (v === undefined || v === null) return '';
  if (['inr', 'num', 'usd'].includes(c.type) && v !== '') { const n = Number(String(v).replace(/[₹,\s]/g, '')); return isNaN(n) ? v : n; }
  if (c.type === 'pct' && v !== '') { let n = Number(String(v).replace('%', '')); if (isNaN(n)) return v; return n > 1 ? n / 100 : n; }
  return v;
}
function nextId(tab, rows) {
  const today = new Date();
  if (tab === 'Projects' && SCHEMA.tabs.Projects.cols[0].h === 'Project code') {
    const n = Math.max(0, ...rows.map((r) => parseInt(String(r.v[0]).split('/')[1], 10) || 0)) + 1;
    return `DCO/${String(n).padStart(4, '0')}/${today.getFullYear()}`;
  }
  const p = ID_PREFIX[tab]; if (!p) return null;
  const n = Math.max(0, ...rows.map((r) => (String(r.v[0]).startsWith(p + '-') ? parseInt(String(r.v[0]).slice(p.length + 1), 10) || 0 : 0))) + 1;
  return `${p}-${String(n).padStart(4, '0')}`;
}

async function logStatus(entries) {
  if (!entries.length) return;
  await gs(`/values/${encodeURIComponent(q('Status Log') + '!A:G')}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`, {
    method: 'POST', body: JSON.stringify({ values: entries }),
  });
}

// add one row: first row where every input column is empty (formula rows are pre-filled, so append() would land at the bottom)
async function addRow(tab, values, who) {
  if (BRIDGE_URL && BRIDGE_TOKEN) return bridge({ action: 'add', tab, values: convert(tab, values) });
  const t = SCHEMA.tabs[tab];
  const p = new URLSearchParams({ valueRenderOption: 'UNFORMATTED_VALUE' });
  const j = await gs(`/values/${encodeURIComponent(`${q(tab)}!A1:${colL(t.cols.length - 1)}1000`)}?${p}`);
  const all = j.values || [];
  const inputs = t.cols.map((c, i) => (c.calc ? -1 : i)).filter((i) => i >= 0);
  let row = 2;
  while (row - 1 < all.length && inputs.some((i) => (all[row - 1] || [])[i] !== undefined && (all[row - 1] || [])[i] !== '')) row++;
  const existing = clean(tab, all).rows;
  const data = [], now = new Date().toISOString().slice(0, 10);
  const id = nextId(tab, existing);
  if (id && !values[t.cols[0].h]) values[t.cols[0].h] = id;
  if (t.cols.some((c) => c.h === 'Last updated')) values['Last updated'] = now;
  t.cols.forEach((c, i) => {
    if (c.calc || !(c.h in values) || values[c.h] === '') return;
    data.push({ range: `${q(tab)}!${colL(i)}${row}`, values: [[toCell(c, values[c.h])]] });
  });
  await gs('/values:batchUpdate', { method: 'POST', body: JSON.stringify({ valueInputOption: 'USER_ENTERED', data }) });
  const log = t.cols.filter((c) => isStatus(c) && values[c.h]).map((c) => [stamp(), tab, values[t.cols[0].h] || '', c.h, '', values[c.h], who]);
  await logStatus(log);
  return { row, id: values[t.cols[0].h] || null };
}

async function updateRow(tab, row, values, who) {
  if (BRIDGE_URL && BRIDGE_TOKEN) return bridge({ action: 'update', tab, row, values: convert(tab, values) });
  const t = SCHEMA.tabs[tab];
  const p = new URLSearchParams({ valueRenderOption: 'UNFORMATTED_VALUE' });
  const cur = ((await gs(`/values/${encodeURIComponent(`${q(tab)}!A${row}:${colL(t.cols.length - 1)}${row}`)}?${p}`)).values || [[]])[0] || [];
  const data = [], log = [];
  if (t.cols.some((c) => c.h === 'Last updated')) values['Last updated'] = new Date().toISOString().slice(0, 10);
  t.cols.forEach((c, i) => {
    if (c.calc || !(c.h in values)) return;
    const old = cur[i] ?? '', nv = toCell(c, values[c.h]);
    if (String(old) === String(nv)) return;
    data.push({ range: `${q(tab)}!${colL(i)}${row}`, values: [[nv]] });
    if (isStatus(c)) log.push([stamp(), tab, cur[0] || '', c.h, old, nv, who]);
  });
  if (data.length) await gs('/values:batchUpdate', { method: 'POST', body: JSON.stringify({ valueInputOption: 'USER_ENTERED', data }) });
  await logStatus(log);
  return { changed: data.length };
}

/* ---------- sessions ---------- */
const b64 = (s) => Buffer.from(s).toString('base64url');
const sign = (s) => crypto.createHmac('sha256', SECRET).update(s).digest('base64url');
function makeCookie(user) {
  const payload = b64(JSON.stringify({ id: user.id, email: user.email, name: user.name, exp: Date.now() + MAX_AGE * 1000 }));
  return `${COOKIE}=${payload}.${sign(payload)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${MAX_AGE}`;
}
const clearCookie = () => `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
function readSession(req) {
  const raw = (req.headers.cookie || '').split(';').map((s) => s.trim()).find((s) => s.startsWith(COOKIE + '='));
  if (!raw) return null;
  const [payload, mac] = raw.slice(COOKIE.length + 1).split('.');
  if (!payload || !mac) return null;
  const a = Buffer.from(sign(payload)), b = Buffer.from(mac);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try { const s = JSON.parse(Buffer.from(payload, 'base64url').toString()); return s.exp > Date.now() ? s : null; } catch { return null; }
}
// team list = Team tab of the Sheet (or the snapshot), plus any emails in TEAM_EMAILS
async function findMember(email) {
  if (!email) return null;
  const e = String(email).trim().toLowerCase();
  const extra = String(process.env.TEAM_EMAILS || '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
  let team = [['Gaurav Dasgupta', 'gaurav@dostandco.in'], ['Mallika Garg', 'mallika@dostandco.in'], ['Saurav Arya', 'saurav@dostandco.in'],
    ['Tamanna Punjabi', 'tammana@dostandco.in']].map(([name, email]) => ({ name, email, active: true }));
  if (SCHEMA.tabs.Team) try {
    const t = LIVE ? clean('Team', (await gs(`/values/${encodeURIComponent(q('Team') + '!A1:H200')}?valueRenderOption=UNFORMATTED_VALUE`)).values)
      : require('./_data/seed.json').Team;
    const H = t.headers;
    team = team.concat(t.rows.map((r) => ({ name: r.v[H.indexOf('Name')], email: String(r.v[H.indexOf('Email')] || '').toLowerCase(), active: r.v[H.indexOf('Active')] !== 'No' })));
  } catch (_) { /* fall through to TEAM_EMAILS */ }
  const m = team.find((x) => x.email === e && x.active);
  if (m) return { id: m.email, email: m.email, name: m.name };
  if (extra.includes(e)) return { id: e, email: e, name: e.split('@')[0] };
  return null;
}
function checkAuth(req, res) {
  const s = readSession(req);
  if (!s) { res.status(401).json({ error: 'Please sign in.' }); return null; }
  return s;
}

module.exports = { SCHEMA, LIVE, readAll, addRow, updateRow, makeCookie, clearCookie, readSession, findMember, checkAuth };
