// GET  /api/auth  → who am I (or 401 + sign-in options)
// POST /api/auth  → { method:'google', credential } | { method:'password', email, passcode }
// DELETE /api/auth → sign out
const { makeCookie, clearCookie, readSession, findMember } = require('./_gsheet');

const options = () => ({
  googleClientId: process.env.GOOGLE_CLIENT_ID || null,
  passwordLogin: !!process.env.TEAM_PASSCODE,
  voiceAI: !!process.env.ANTHROPIC_API_KEY,
});

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'GET') {
      const s = readSession(req);
      if (!s) return res.status(401).json({ error: 'signed out', ...options() });
      return res.status(200).json({ user: { id: s.id, email: s.email, name: s.name }, ...options() });
    }
    if (req.method === 'DELETE') {
      res.setHeader('Set-Cookie', clearCookie());
      return res.status(200).json({ ok: true });
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

    const { method, credential, email, passcode } = req.body || {};
    let verifiedEmail = null;

    if (method === 'google') {
      const cid = process.env.GOOGLE_CLIENT_ID;
      if (!cid) return res.status(400).json({ error: 'Google sign-in is not set up yet.' });
      const r = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential || '')}`);
      const info = await r.json().catch(() => ({}));
      if (!r.ok || info.aud !== cid || String(info.email_verified) !== 'true') return res.status(401).json({ error: 'Google sign-in failed.' });
      verifiedEmail = info.email;
    } else if (method === 'password') {
      const pass = process.env.TEAM_PASSCODE;
      if (!pass) return res.status(400).json({ error: 'Password sign-in is off.' });
      if (!email || passcode !== pass) return res.status(401).json({ error: 'Wrong email or password.' });
      verifiedEmail = email;
    } else {
      return res.status(400).json({ error: 'Unknown sign-in method.' });
    }

    const user = await findMember(verifiedEmail);
    if (!user) return res.status(403).json({ error: `${verifiedEmail} isn't on the Dost& Co team list yet. Ask GD to add your email to the Team tab in Master Ops.` });
    res.setHeader('Set-Cookie', makeCookie(user));
    return res.status(200).json({ user, ...options() });
  } catch (e) {
    return res.status(502).json({ error: String(e.message || e) });
  }
};
