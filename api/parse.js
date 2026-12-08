// POST /api/parse — turn a spoken description into form fields.
// Body: { form: 'lead', transcript: '...', today: 'YYYY-MM-DD', fields: [{ key, label, type, options? }] }
const { checkAuth } = require('./_airtable');

const MODEL = process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5';

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  if (!checkAuth(req, res)) return;
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return res.status(501).json({ error: 'Voice AI is not set up (ANTHROPIC_API_KEY missing).' });

  const { form, transcript, today, fields = [] } = req.body || {};
  if (!transcript || !fields.length) return res.status(400).json({ error: 'Nothing to parse.' });

  const spec = fields.map((f) => {
    let line = `- "${f.key}" (${f.type}): ${f.label}`;
    if (f.options?.length) line += ` — choose from: ${f.options.map((o) => JSON.stringify(o)).join(', ')}`;
    return line;
  }).join('\n');

  const prompt = `You fill in a form for Dost& Co, an Indian advertising agency, from what a team member said out loud.
Form: ${form}. Today is ${today}. Amounts are Indian rupees: "2 lakh" = 200000, "50k" = 50000, "1.5 cr" = 15000000.

Fields:
${spec}

Rules:
- Only include fields the speaker actually gave information for. Never invent values.
- For fields with choices, use one of the exact choice strings (for "multi" fields, an array of them).
- Dates: YYYY-MM-DD; resolve words like "tomorrow" or "next Friday" from today.
- Numbers: plain numbers with no symbols or commas.
- For "__btype" use "Retainer" if they talk about a monthly/retainer budget, else "One-time".
- Put the substance of the request (what the client needs, context, notes) into the main long-text field in clean sentences.
- Reply with one JSON object only, no prose.

What they said:
"""${String(transcript).slice(0, 4000)}"""`;

  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: MODEL, max_tokens: 1200, messages: [{ role: 'user', content: prompt }] }),
    });
    const body = await r.json();
    if (!r.ok) throw new Error(body?.error?.message || `Anthropic ${r.status}`);
    const text = (body.content || []).map((c) => c.text || '').join('');
    const json = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
    const allowed = new Set(fields.map((f) => f.key));
    const out = {};
    for (const k in json) if (allowed.has(k) && json[k] !== null && json[k] !== '') out[k] = json[k];
    return res.status(200).json({ fields: out });
  } catch (e) {
    return res.status(502).json({ error: String(e.message || e) });
  }
};
