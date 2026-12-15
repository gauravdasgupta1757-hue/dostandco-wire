// GET  /api/sheets            → latest upload per tool (file, rows, who, when) — no row data
// GET  /api/sheets?tool=leads → the newest upload for that tool, with its columns and rows
// POST /api/sheets            → { tool, file, columns:[...], rows:[[...]...] } saves a new upload
const crypto = require('crypto');
const { at, checkAuth } = require('./_airtable');

const TABLE = encodeURIComponent('Uploaded Sheets');
const TOOLS = ['finance', 'leads', 'projects', 'talent'];
const CHUNK = 90000; // Airtable long text holds 100k characters per cell
const META = ['File', 'Tool', 'Batch', 'Part', 'Parts', 'Row Count', 'Uploaded By', 'Uploaded At'];

async function list(params) {
  const out = []; let offset;
  do {
    const p = new URLSearchParams({ pageSize: '100', ...params.q });
    (params.fields || []).forEach((f) => p.append('fields[]', f));
    if (offset) p.set('offset', offset);
    const b = await at(`${TABLE}?${p}`);
    out.push(...b.records); offset = b.offset;
  } while (offset);
  return out;
}
function latestBatches(recs) {
  const best = {};
  for (const r of recs) {
    const f = r.fields; if (!f.Tool || !f.Batch) continue;
    const t = f['Uploaded At'] || r.createdTime;
    if (!best[f.Tool] || t > best[f.Tool].at) best[f.Tool] = { tool: f.Tool, batch: f.Batch, file: f.File, rows: f['Row Count'] || 0, by: f['Uploaded By'] || '', at: t };
  }
  return best;
}

module.exports = async (req, res) => {
  const s = checkAuth(req, res); if (!s) return;
  try {
    if (req.method === 'GET') {
      const meta = await list({ fields: META, q: { 'filterByFormula': '{Part}=1' } });
      const best = latestBatches(meta);
      const tool = req.query.tool;
      if (!tool) return res.status(200).json({ sheets: best });
      if (!TOOLS.includes(tool)) return res.status(400).json({ error: 'Unknown tool' });
      const b = best[tool];
      if (!b) return res.status(200).json({ sheet: null });
      const parts = await list({ fields: ['Part', 'Columns', 'Rows'], q: { filterByFormula: `{Batch}='${b.batch.replace(/'/g, '')}'` } });
      parts.sort((x, y) => (x.fields.Part || 0) - (y.fields.Part || 0));
      const columns = JSON.parse(parts[0]?.fields.Columns || '[]');
      const rows = JSON.parse(parts.map((p) => p.fields.Rows || '').join('') || '[]');
      return res.status(200).json({ sheet: { ...b, columns, rows } });
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

    const { tool, file, columns, rows } = req.body || {};
    if (!TOOLS.includes(tool)) return res.status(400).json({ error: 'Pick where this sheet goes.' });
    if (!Array.isArray(columns) || !columns.length || !Array.isArray(rows)) return res.status(400).json({ error: 'The sheet looks empty.' });
    if (rows.length > 20000) return res.status(400).json({ error: 'That sheet has more than 20,000 rows. Split it and try again.' });
    const json = JSON.stringify(rows);
    const chunks = []; for (let i = 0; i < json.length; i += CHUNK) chunks.push(json.slice(i, i + CHUNK));
    if (!chunks.length) chunks.push('[]');
    const batch = crypto.randomBytes(6).toString('hex');
    const now = new Date().toISOString();
    const recs = chunks.map((c, i) => ({ fields: {
      File: String(file || 'Sheet').slice(0, 200), Tool: tool, Batch: batch, Part: i + 1, Parts: chunks.length,
      'Row Count': rows.length, Columns: i === 0 ? JSON.stringify(columns) : '', Rows: c,
      'Uploaded By': s.name || s.email, 'Uploaded At': now } }));
    for (let i = 0; i < recs.length; i += 10) {
      await at(TABLE, { method: 'POST', body: JSON.stringify({ records: recs.slice(i, i + 10), typecast: true }) });
    }
    return res.status(200).json({ ok: true, tool, rows: rows.length, at: now });
  } catch (e) {
    return res.status(502).json({ error: String(e.message || e) });
  }
};
