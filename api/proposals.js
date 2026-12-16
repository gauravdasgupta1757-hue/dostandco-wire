// /api/proposals — the Cost Proposals repository, straight from the Airtable "Cost Proposals" table.
// GET                                   → { proposals:[{id, fields}], team:[{id,name}], statuses }
// POST { action:'update', id, fields }  → change Status, Sent Date or Notes
const { TABLES, checkAuth, listAll, update } = require('./_airtable');

const READ = ['Proposal', 'Proposal No.', 'Brand', 'Project Name', 'Status', 'Version', 'Proposal Date', 'Sent Date',
  'Prepared By', 'Scope', 'Duration (Months)', 'Monthly Cost', 'Total Cost (excl. GST)', 'Line Items', 'Payment Terms',
  'Terms & Disclaimers', 'Team Structure', 'Design', 'Proposal PDF', 'Proposal Link', 'Notes'];
const STATUSES = ['Draft', 'Sent', 'Negotiating', 'Approved', 'Rejected', 'Superseded'];

module.exports = async (req, res) => {
  const user = checkAuth(req, res); if (!user) return;
  try {
    if (req.method === 'GET') {
      const [proposals, teamRecs] = await Promise.all([listAll(TABLES.proposals, READ), listAll(TABLES.team, ['Name'])]);
      // PDFs: pass only what the page needs; Airtable attachment links expire after a few hours, so they are fetched fresh each time.
      proposals.forEach((p) => { const a = p.fields['Proposal PDF']; if (a) p.fields['Proposal PDF'] = a.map((x) => ({ url: x.url, filename: x.filename })); });
      const team = teamRecs.filter((t) => t.fields.Name).map((t) => ({ id: t.id, name: t.fields.Name }));
      return res.status(200).json({ proposals, team, statuses: STATUSES });
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
    const { action, id, fields = {} } = req.body || {};
    if (action !== 'update' || !/^rec[A-Za-z0-9]{14}$/.test(id || '')) return res.status(400).json({ error: 'Unknown request.' });
    const f = {};
    if (fields.Status !== undefined) { const m = STATUSES.find((s) => s.toLowerCase() === String(fields.Status).toLowerCase()); if (!m) return res.status(400).json({ error: 'Unknown status.' }); f.Status = m; }
    if (fields['Sent Date'] !== undefined) { const d = String(fields['Sent Date'] || ''); if (d && !/^\d{4}-\d{2}-\d{2}$/.test(d)) return res.status(400).json({ error: 'Bad date.' }); f['Sent Date'] = d || null; }
    if (fields.Notes !== undefined) f.Notes = String(fields.Notes || '').slice(0, 10000);
    const rec = await update(TABLES.proposals, id, f);
    return res.status(200).json({ ok: true, proposal: { id: rec.id, fields: rec.fields } });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
};
