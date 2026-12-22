// GET   /api/os                         → every section of Master Ops (live Sheet, or the read-only snapshot)
// POST  /api/os  { tab, values }        → add a row (IDs and Last updated are stamped here)
// PATCH /api/os  { tab, row, values }   → change cells on one row (formula columns are refused)
const { SCHEMA, LIVE, readAll, addRow, updateRow, checkAuth } = require('./_gsheet');

module.exports = async (req, res) => {
  const s = checkAuth(req, res); if (!s) return;
  try {
    if (req.method === 'GET') return res.status(200).json(await readAll());
    if (!['POST', 'PATCH'].includes(req.method)) return res.status(405).json({ error: 'Method not allowed' });
    if (!LIVE) return res.status(409).json({ error: 'This is a read-only preview. Connect the Google Sheet to add and edit.' });
    const { tab, row, values } = req.body || {};
    const t = SCHEMA.tabs[tab];
    if (!t || t.readonly) return res.status(400).json({ error: 'That section can’t be edited here.' });
    if (!values || typeof values !== 'object') return res.status(400).json({ error: 'Nothing to save.' });
    const who = s.email || s.name || 'Wire';
    if (req.method === 'POST') {
      const missing = (t.required || []).filter((h) => !String(values[h] ?? '').trim());
      if (missing.length) return res.status(400).json({ error: 'Fill in: ' + missing.join(', ') });
      return res.status(200).json({ ok: true, ...(await addRow(tab, { ...values }, who)) });
    }
    if (!Number.isInteger(row) || row < 2) return res.status(400).json({ error: 'Which row?' });
    return res.status(200).json({ ok: true, ...(await updateRow(tab, row, { ...values }, who)) });
  } catch (e) {
    return res.status(502).json({ error: String(e.message || e) });
  }
};
