// GET /api/data — reads every table the dashboard needs, in one call.
const { TABLES, checkAuth, listAll } = require('./_airtable');

const FIELDS = {
  leads: ['Lead Name', 'Company', 'Contact Name', 'Designation', 'Phone', 'Email', 'Source', 'Referred By', 'Stage',
    'Engagement', 'Monthly Budget', 'Retainer Months', 'Estimated Value', 'Weighted Value', 'Budget Band',
    'Date Received', 'Last Contacted', 'Next Follow-up', 'Next Action', 'Next Action Due', 'Requirement Summary',
    'Services Interested', 'Owner', 'Lost Reason', 'Proposal Link', 'Converted Project', 'Fit Score'],
  projects: ['Project Name', 'Client', 'Status', 'Health', 'Priority', 'Engagement Type', 'Kickoff Date',
    'Target Delivery', 'Actual Delivery', 'Contract Value', 'Tentative Cost', 'Monthly Budget', 'Retainer Months',
    'Invoiced', 'Received', 'Receivable Outstanding', 'Est. Gross Margin', 'Est. Total Out Cost', 'Actual Total Out',
    'Payouts Pending', 'Project Owner', 'Account Manager', 'Creative Lead', 'Next Action', 'Next Action Due', 'Blockers',
    'Revisions Included', 'Revisions Used', 'Requirements / Brief', 'Capabilities Involved', 'Target Margin %', 'Source Lead'],
  clients: ['Client Name', 'Industry', 'Client Type', 'Tier', 'Client Status', 'Lifetime Revenue', 'Relationship Owner'],
  resources: ['Name', 'Type', 'Primary Capability', 'Secondary Capabilities', 'Band', 'Own Rate', 'Own Pricing Unit',
    'City', 'Work Mode', 'Availability', 'Available From', 'Resource Status', 'Phone', 'Email', 'Portfolio',
    'Avg Quality Rating', 'On-time %'],
  team: ['Name', 'Role', 'Active', 'Email'],
  assignments: ['Assignment', 'Project', 'Resource', 'Role on Project', 'Status', 'Start Date', 'Due Date',
    'Submitted Date', 'Brief Sent Date', 'Agreed Out Cost', 'Owner', 'Next Action', 'Next Action Due'],
  invoices: ['Invoice No.', 'Project', 'Milestone', 'Invoice Date', 'Due Date', 'Total', 'Amount Received',
    'Balance', 'Status', 'Owner', 'Received Date'],
  payouts: ['Payout ID', 'Resource', 'Project', 'Gross Amount', 'Net Paid', 'Due Date', 'Paid Date', 'Status', 'Owner'],
  capabilities: ['Capability', 'Category'],
  bands: ['Band', 'Experience Range'],
};

module.exports = async (req, res) => {
  if (!checkAuth(req, res)) return;
  try {
    const keys = Object.keys(FIELDS);
    const lists = await Promise.all(keys.map((k) => listAll(TABLES[k], FIELDS[k])));
    const tables = {};
    keys.forEach((k, i) => (tables[k] = lists[i]));
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ generatedAt: new Date().toISOString(), tables });
  } catch (e) {
    res.status(502).json({ error: String(e.message || e) });
  }
};
