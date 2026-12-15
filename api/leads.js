// /api/leads — the Leads list, straight from the Airtable "Leads" table.
// GET                         → { leads:[{id, fields}], team:[{id,name}] }
// POST { action:'add', fields }                 → create one lead
// POST { action:'update', id, fields }          → change a lead (stage changes go to the Status Log)
// POST { action:'import', rows:[fields...] }    → add many leads from an Excel upload (skips duplicates)
const { TABLES, at, checkAuth, listAll, create, update } = require('./_airtable');

const READ = ['Lead Name', 'Company', 'Contact Name', 'Designation', 'Phone', 'Email', 'Source', 'Referred By',
  'Requirement Summary', 'Budget Band', 'Engagement', 'Monthly Budget', 'Retainer Months', 'Estimated Value', 'Stage',
  'Date Received', 'Last Contacted', 'Next Follow-up', 'Next Action', 'Owner', 'Lost Reason', 'Proposal Link',
  'LinkedIn', 'Industry', 'Reach-out Status', 'Last Reach-out', 'Reach-out Notes'];
const REACH = ['Not contacted', 'Reached out', 'Connection sent', 'Connected', 'Message sent', 'Email sent', 'Follow-up sent',
  'Replied', 'Meeting booked', 'Not interested'];
const WRITE = READ.filter((f) => f !== 'Owner');
const STAGES = ['New', 'Contacted', 'Discovery Scheduled', 'Discovery Done', 'Brief Received', 'Proposal in Progress',
  'Proposal Sent', 'Negotiation', 'Won', 'Lost', 'Nurture'];
const NUM = ['Monthly Budget', 'Retainer Months', 'Estimated Value'];
const DATE = ['Date Received', 'Last Contacted', 'Next Follow-up', 'Last Reach-out'];
const today = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);

function clean(input, team) {
  const out = {};
  for (const k of WRITE) {
    let v = input[k];
    if (v === undefined || v === null) continue;
    if (typeof v === 'string') v = v.trim();
    if (v === '') { if (input._clear) out[k] = null; continue; }
    if (NUM.includes(k)) { const n = Number(String(v).replace(/[₹,\s]|rs\.?/gi, '')); if (!isFinite(n)) continue; v = n; }
    if (DATE.includes(k)) { if (!/^\d{4}-\d{2}-\d{2}$/.test(String(v))) continue; }
    if (k === 'Email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) continue;
    if ((k === 'Proposal Link' || k === 'LinkedIn') && !/^https?:\/\//i.test(v)) { if (k === 'LinkedIn' && /linkedin\.com/i.test(v)) v = 'https://' + v.replace(/^\/+/, ''); else continue; }
    if (k === 'Reach-out Status') { const m = REACH.find((s) => s.toLowerCase() === String(v).toLowerCase()); if (!m) continue; v = m; }
    if (k === 'Stage') { const m = STAGES.find((s) => s.toLowerCase() === String(v).toLowerCase()); if (!m) continue; v = m; }
    out[k] = v;
  }
  // Owner: accept record ids or names ("GD", "Saurav", "Mallika Garg")
  const o = input.Owner;
  if (o !== undefined && o !== null && o !== '') {
    const list = Array.isArray(o) ? o : String(o).split(/[,&/]| and /i);
    const ids = list.map((x) => String(x).trim()).filter(Boolean).map((x) => {
      if (/^rec[A-Za-z0-9]{14}$/.test(x)) return x;
      const l = x.toLowerCase();
      const m = team.find((t) => t.name.toLowerCase() === l) || team.find((t) => t.name.toLowerCase().split(' ')[0] === l)
        || (l === 'gd' ? team.find((t) => /gaurav/i.test(t.name)) : null);
      return m && m.id;
    }).filter(Boolean);
    if (ids.length) out.Owner = [...new Set(ids)];
  } else if (input._clear && 'Owner' in input) out.Owner = [];
  if (!out['Lead Name'] && (out.Company || out['Contact Name'])) out['Lead Name'] = out.Company || out['Contact Name'];
  return out;
}
const key = (f) => `${String(f.Company || f['Lead Name'] || '').trim().toLowerCase()}|${String(f['Contact Name'] || '').trim().toLowerCase()}`;

async function logStage(id, name, oldS, newS, user) {
  try {
    await create(TABLES.statusLog, {
      'Log Entry': `${name}: ${oldS || '—'} → ${newS}`, 'Record Type': 'Lead', 'Old Status': oldS || '', 'New Status': newS,
      Date: new Date().toISOString(), Comment: `Changed by ${user.name} in the portal`, Lead: [id], 'Changed By': [user.id],
    });
  } catch (_) { /* the log is a nice-to-have */ }
}

module.exports = async (req, res) => {
  const user = checkAuth(req, res); if (!user) return;
  try {
    const teamRecs = await listAll(TABLES.team, ['Name', 'Active']);
    const team = teamRecs.filter((t) => t.fields.Name).map((t) => ({ id: t.id, name: t.fields.Name, active: t.fields.Active !== false }));

    if (req.method === 'GET') {
      const leads = await listAll(TABLES.leads, READ);
      return res.status(200).json({ leads, team, stages: STAGES, reach: REACH });
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
    const { action, id, fields = {}, rows } = req.body || {};

    if (action === 'add') {
      const f = clean(fields, team);
      if (!f.Company && !f['Contact Name']) return res.status(400).json({ error: 'Add at least a company or a contact name.' });
      if (!f.Stage) f.Stage = 'New';
      if (!f['Date Received']) f['Date Received'] = today();
      if (!f.Owner) f.Owner = [user.id];
      const rec = await create(TABLES.leads, f);
      return res.status(200).json({ ok: true, lead: { id: rec.id, fields: rec.fields } });
    }

    if (action === 'update') {
      if (!/^rec[A-Za-z0-9]{14}$/.test(id || '')) return res.status(400).json({ error: 'Which lead?' });
      const f = clean({ ...fields, _clear: true }, team);
      const before = (await at(`${encodeURIComponent(TABLES.leads)}/${id}`)).fields;
      if (f.Stage && f.Stage !== before.Stage) f['Last Contacted'] = f['Last Contacted'] || today();
      const rec = await update(TABLES.leads, id, f);
      if (f.Stage && f.Stage !== before.Stage) await logStage(id, before.Company || before['Lead Name'] || 'Lead', before.Stage, f.Stage, user);
      return res.status(200).json({ ok: true, lead: { id: rec.id, fields: rec.fields } });
    }

    if (action === 'reach') {
      // one outreach step: set the status, stamp today's date, add a line to the history
      if (!/^rec[A-Za-z0-9]{14}$/.test(id || '')) return res.status(400).json({ error: 'Which lead?' });
      const status = REACH.find((x) => x === fields.status);
      if (!status) return res.status(400).json({ error: 'Unknown reach-out status' });
      const before = (await at(`${encodeURIComponent(TABLES.leads)}/${id}`)).fields;
      const d = today(), nice = new Date(d + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
      const line = `${nice}: ${status}${fields.channel ? ' (' + fields.channel + ')' : ''} — ${user.name}${fields.note ? ' · ' + String(fields.note).slice(0, 300) : ''}`;
      const f = { 'Reach-out Status': status, 'Last Reach-out': d, 'Reach-out Notes': [line, before['Reach-out Notes'] || ''].filter(Boolean).join('\n') };
      if (status !== 'Not contacted') f['Last Contacted'] = d;
      const stage = before.Stage || 'New';
      let newStage = null;
      if (status === 'Not interested' && stage !== 'Won') newStage = 'Lost';
      else if (status === 'Meeting booked' && ['New', 'Contacted'].includes(stage)) newStage = 'Discovery Scheduled';
      else if (status !== 'Not contacted' && stage === 'New') newStage = 'Contacted';
      if (newStage) f.Stage = newStage;
      const rec = await update(TABLES.leads, id, f);
      if (newStage) await logStage(id, before.Company || before['Lead Name'] || 'Lead', stage, newStage, user);
      return res.status(200).json({ ok: true, lead: { id: rec.id, fields: rec.fields } });
    }

    if (action === 'import') {
      if (!Array.isArray(rows) || !rows.length) return res.status(400).json({ error: 'No rows to add.' });
      if (rows.length > 2000) return res.status(400).json({ error: 'Up to 2,000 leads at a time, please.' });
      const existing = new Set((await listAll(TABLES.leads, ['Lead Name', 'Company', 'Contact Name'])).map((r) => key(r.fields)));
      const toAdd = []; let dupes = 0, blank = 0;
      for (const r of rows) {
        const f = clean(r, team);
        if (!f.Company && !f['Contact Name']) { blank++; continue; }
        const k = key(f); if (existing.has(k)) { dupes++; continue; }
        existing.add(k);
        if (!f.Stage) f.Stage = 'New';
        if (!f['Date Received']) f['Date Received'] = today();
        toAdd.push(f);
      }
      let added = 0; const failed = [];
      for (let i = 0; i < toAdd.length; i += 10) {
        const batch = toAdd.slice(i, i + 10);
        try {
          await at(encodeURIComponent(TABLES.leads), { method: 'POST', body: JSON.stringify({ records: batch.map((fields) => ({ fields })), typecast: true }) });
          added += batch.length;
        } catch (e) {
          for (const f of batch) { // find the bad row(s)
            try { await create(TABLES.leads, f); added++; } catch (e2) { failed.push({ lead: f.Company || f['Contact Name'], error: String(e2.message || e2) }); }
          }
        }
      }
      return res.status(200).json({ ok: true, added, dupes, blank, failed });
    }
    return res.status(400).json({ error: 'Unknown action' });
  } catch (e) {
    return res.status(502).json({ error: String(e.message || e) });
  }
};
