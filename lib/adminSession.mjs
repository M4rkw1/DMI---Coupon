import { createHmac, timingSafeEqual } from 'node:crypto';
export const SESSION_SECONDS = 30 * 24 * 60 * 60;
const COOKIE = 'rig_admin_session';
const signature = (value, secret) => createHmac('sha256', secret).update(`rig-admin:${value}`).digest('hex');
export function createSession(secret, now = Date.now()) {
  const expires = String(Math.floor(now / 1000) + SESSION_SECONDS);
  return `${expires}.${signature(expires, secret)}`;
}
export function sameOrigin(req) {
  if (req.headers['sec-fetch-site'] === 'cross-site') return false;
  if (!req.headers.origin) return true;
  try { return new URL(req.headers.origin).host === req.headers.host; } catch { return false; }
}
export function authorizeAdmin(req, secret, now = Date.now()) {
  if (!secret) return false;
  if (req.headers['x-admin-pass']) return req.headers['x-admin-pass'] === secret;
  if (!sameOrigin(req)) return false;
  const token = (req.headers.cookie || '').split(';').map(s => s.trim()).find(s => s.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
  if (!token) return false;
  const [expires, mac, extra] = token.split('.');
  if (extra !== undefined || !/^\d+$/.test(expires) || !/^[a-f0-9]{64}$/.test(mac || '') || Number(expires) <= Math.floor(now / 1000)) return false;
  return timingSafeEqual(Buffer.from(mac), Buffer.from(signature(expires, secret)));
}
export function sessionCookie(token, secure = process.env.NODE_ENV === 'production') {
  return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${token ? SESSION_SECONDS : 0}${secure ? '; Secure' : ''}`;
}
