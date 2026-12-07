// POST /api/add — creates or updates one record. Only whitelisted fields can be written.
const { TABLES, checkAuth, create, update } = require('./_airtable');

const ALLOWED = {
  lead: ['Lead Name', 'Company', 'Contact Name', 'Designation', 'Email', 'Phone', 'Source', 'Referred By',
    'Requirement Summary', 'Budget Band', 'Estimated Value', 'Stage', 'Date Received', 'Next Follow-up',
    'Next Action', 'Next Action Due', 'Services Interested', 'Owner'],
  resource: ['Name', 'Type', 'Own Rate', 'Own Pricing Unit', 'Tools', 'Languages', 'City', 'Work Mode', 'Phone',
    'Email', 'Portfolio', 'Showreel', 'Availability', 'Available From', 'Resource Status', 'Internal Notes',
    'Primary Capability', 'Secondary Capabilities', 'Band'],
  project: ['Project Name', 'Engagement Type', 'Requirements / Brief', 'Drive Folder', 'Tentative Cost',
    'Kickoff Date', 'Target Delivery', 'Status', 'Health', 'Priority', 'Client', 'Capabilities Involved',
    'Project Owner', 'Account Manager', 'Creative Lead', 'Next Action', 'Next Action Due'],
  update_project: ['Status', 'Health', 'Priority', 'Kickoff Date', 'Target Delivery', 'Actual Delivery',
    'Next Action', 'Next Action Due', 'Blockers', 'Tentative Cost'],
};
ALLOWED.request = ALLOWED.project;

const TABLE_FOR = {
  lead: TABLES.leads, resource: TABLES.resources, project: TABLES.projects,
  request: TABLES.projects, update_project: TABLES.projects,
};

function clean(type, input) {
  const out = {};
  for (const k of ALLOWED[type]) {
    const v = input[k];
    if (v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length)) continue;
    out[k] = v;
  }
  return out;
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  if (!checkAuth(req, res)) return;
  try {
    const { type, fields = {}, recordId, newClientName, addedBy } = req.body || {};
    if (!ALLOWED[type]) return res.status(400).json({ error: `Unknown type: ${type}` });
    const f = clean(type, fields);

    // A project or request for a client who isn't in the base yet: create the client first.
    if ((type === 'project' || type === 'request') && newClientName && !f.Client) {
      const c = await create(TABLES.clients, { 'Client Name': String(newClientName).trim() });
      f.Client = [c.id];
    }

    if (type === 'update_project') {
      if (!recordId) return res.status(400).json({ error: 'recordId is required' });
      const rec = await update(TABLE_FOR[type], recordId, f);
      if (fields._oldStatus && f.Status && fields._oldStatus !== f.Status) {
        try {
          await create(TABLES.statusLog, {
            'Log Entry': `${rec.fields['Project Name'] || 'Project'}: ${fields._oldStatus} → ${f.Status}`,
            'Old Status': fields._oldStatus,
            'New Status': f.Status,
            Date: new Date().toISOString(),
            Comment: fields._comment || (addedBy ? `Updated by ${addedBy} via Wire` : 'Updated via Wire'),
            Project: [recordId],
          });
        } catch (_) { /* the log is a nice-to-have */ }
      }
      return res.status(200).json({ ok: true, id: rec.id });
    }

    const required = { lead: 'Company', resource: 'Name', project: 'Project Name', request: 'Project Name' }[type];
    if (!f[required]) return res.status(400).json({ error: `${required} is required` });

    const rec = await create(TABLE_FOR[type], f);
    return res.status(200).json({ ok: true, id: rec.id });
  } catch (e) {
    return res.status(502).json({ error: String(e.message || e) });
  }
};
