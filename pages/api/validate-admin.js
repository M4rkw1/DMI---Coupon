import { isAdmin } from '../../lib/supabase';
import { createSession, sameOrigin, sessionCookie } from '../../lib/adminSession.mjs';
export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!['GET', 'POST', 'DELETE'].includes(req.method)) {
    res.setHeader('Allow', 'GET, POST, DELETE');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  if (!sameOrigin(req)) return res.status(403).json({ error: 'Not authorised' });
  if (req.method === 'DELETE') {
    res.setHeader('Set-Cookie', sessionCookie(''));
    return res.status(200).json({ ok: true });
  }
  if (!isAdmin(req)) return res.status(401).json({ error: 'Not authorised' });
  if (req.method === 'POST') res.setHeader('Set-Cookie', sessionCookie(createSession(process.env.ADMIN_PASS)));
  return res.status(200).json({ ok: true });
}
