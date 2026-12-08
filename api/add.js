// POST /api/add — create or update one record. Only whitelisted fields can be written.
const { TABLES, checkAuth, create, update, getRecord } = require('./_airtable');

const LEAD = ['Lead Name', 'Company', 'Contact Name', 'Designation', 'Email', 'Phone', 'Source', 'Referred By',
  'Requirement Summary', 'Budget Band', 'Engagement', 'Monthly Budget', 'Retainer Months', 'Estimated Value', 'Stage',
  'Date Received', 'Last Contacted', 'Next Follow-up', 'Next Action', 'Next Action Due', 'Services Interested', 'Owner',
  'Lost Reason', 'Proposal Link'];
const PROJECT = ['Project Name', 'Engagement Type', 'Requirements / Brief', 'Drive Folder', 'Tentative Cost',
  'Monthly Budget', 'Retainer Months', 'Kickoff Date', 'Target Delivery', 'Status', 'Health', 'Priority', 'Client',
  'Capabilities Involved', 'Project Owner', 'Account Manager', 'Creative Lead', 'Next Action', 'Next Action Due'];
const ALLOWED = {
  lead: LEAD, update_lead: LEAD,
  resource: ['Name', 'Type', 'Own Rate', 'Own Pricing Unit', 'Tools', 'Languages', 'City', 'Work Mode', 'Phone',
    'Email', 'Portfolio', 'Showreel', 'Availability', 'Available From', 'Resource Status', 'Internal Notes',
    'Primary Capability', 'Secondary Capabilities', 'Band'],
  project: PROJECT, request: PROJECT,
  update_project: ['Status', 'Health', 'Priority', 'Kickoff Date', 'Target Delivery', 'Actual Delivery',
    'Next Action', 'Next Action Due', 'Blockers', 'Tentative Cost', 'Monthly Budget', 'Retainer Months', 'Engagement Type'],
  convert_lead: [],
};
const TABLE_FOR = { lead: TABLES.leads, update_lead: TABLES.leads, resource: TABLES.resources, project: TABLES.projects,
  request: TABLES.projects, update_project: TABLES.projects };

function clean(type, input) {
  const out = {};
  for (const k of ALLOWED[type]) {
    const v = input[k];
    if (v === undefined || v === '' || (Array.isArray(v) && !v.length && !type.startsWith('update'))) continue;
    out[k] = v;
  }
  return out;
}
const today = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10); // IST date

async function log(kind, recId, name, oldS, newS, comment, user) {
  try {
    await create(TABLES.statusLog, {
      'Log Entry': `${name}: ${oldS || '—'} → ${newS}`, 'Record Type': kind, 'Old Status': oldS || '', 'New Status': newS,
      Date: new Date().toISOString(), Comment: comment || `Updated by ${user.name} via Wire`,
      [kind === 'Lead' ? 'Lead' : 'Project']: [recId], 'Changed By': [user.id],
    });
  } catch (_) { /* nice-to-have */ }
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const user = checkAuth(req, res); if (!user) return;
  try {
    const { type, fields = {}, recordId, newClientName } = req.body || {};
    if (!ALLOWED[type]) return res.status(400).json({ error: `Unknown type: ${type}` });
    const f = clean(type, fields);

    if ((type === 'project' || type === 'request') && newClientName && !f.Client) {
      const c = await create(TABLES.clients, { 'Client Name': String(newClientName).trim(), 'Relationship Owner': [user.id] });
      f.Client = [c.id];
    }

    if (type === 'update_lead' || type === 'update_project') {
      if (!recordId) return res.status(400).json({ error: 'recordId is required' });
      const rec = await update(TABLE_FOR[type], recordId, f);
      const newS = type === 'update_lead' ? f.Stage : f.Status, oldS = fields._old;
      if (newS && oldS !== newS) {
        const nm = type === 'update_lead' ? (rec.fields.Company || rec.fields['Lead Name']) : rec.fields['Project Name'];
        await log(type === 'update_lead' ? 'Lead' : 'Project', recordId, nm || 'Record', oldS, newS, fields._comment, user);
      } else if (fields._comment) {
        await log(type === 'update_lead' ? 'Lead' : 'Project', recordId, 'Note', '', newS || 'Note', fields._comment, user);
      }
      return res.status(200).json({ ok: true, id: rec.id });
    }

    if (type === 'convert_lead') {
      // Won lead → client (if needed) + project, all linked back to the lead.
      if (!recordId) return res.status(400).json({ error: 'recordId is required' });
      const lead = (await getRecord(TABLES.leads, recordId)).fields;
      let clientId = (lead['Converted Client'] || lead.Clients || [])[0];
      const clientName = fields.clientName || lead.Company || lead['Lead Name'];
      if (!clientId) clientId = (await create(TABLES.clients, { 'Client Name': clientName, 'Source Lead': [recordId], 'Client Status': 'Active', 'Relationship Owner': lead.Owner || [user.id] })).id;
      const retainer = lead.Engagement === 'Retainer';
      const proj = await create(TABLES.projects, {
        'Project Name': fields.projectName || `${clientName} – ${retainer ? 'Retainer' : 'Project'}`,
        Client: [clientId], 'Source Lead': [recordId], Leads: [recordId],
        'Engagement Type': retainer ? 'Monthly retainer' : 'One-time',
        'Tentative Cost': lead['Estimated Value'] || undefined, 'Monthly Budget': lead['Monthly Budget'] || undefined,
        'Retainer Months': lead['Retainer Months'] || undefined,
        'Capabilities Involved': lead['Services Interested'] || undefined, 'Requirements / Brief': lead['Requirement Summary'] || undefined,
        'Project Owner': lead.Owner || [user.id], Status: 'Confirmed', Health: 'On track', 'Kickoff Date': fields.kickoff || today(),
        'Target Delivery': fields.targetDelivery || undefined,
      });
      await update(TABLES.leads, recordId, { Stage: 'Won', 'Converted Client': [clientId], 'Converted Project': [proj.id] });
      await log('Lead', recordId, clientName, fields._old, 'Won', `Won and converted to a project by ${user.name}`, user);
      return res.status(200).json({ ok: true, id: proj.id });
    }

    const required = { lead: 'Company', resource: 'Name', project: 'Project Name', request: 'Project Name' }[type];
    if (!f[required]) return res.status(400).json({ error: `${required} is required` });
    const rec = await create(TABLE_FOR[type], f);
    if (type === 'lead') await log('Lead', rec.id, f.Company, '', f.Stage || 'New', `Added by ${user.name} via Wire`, user);
    return res.status(200).json({ ok: true, id: rec.id });
  } catch (e) {
    return res.status(502).json({ error: String(e.message || e) });
  }
};
