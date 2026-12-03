import test from 'node:test';
import assert from 'node:assert/strict';
import { createSession, authorizeAdmin, sessionCookie, SESSION_SECONDS } from '../lib/adminSession.mjs';
const secret = 'test-only-password';
const now = 1800000000000;
const token = createSession(secret, now);
const request = (headers = {}) => ({ headers: { host: 'coupon.example', cookie: `rig_admin_session=${token}`, ...headers } });
test('session survives subsequent requests without password, until expiry', () => {
  assert.equal(authorizeAdmin(request(), secret, now + 1000), true);
  assert.equal(authorizeAdmin(request(), secret, now + SESSION_SECONDS * 1000), false);
});
test('forged sessions and changed passwords are rejected', () => {
  assert.equal(authorizeAdmin(request(), 'changed', now), false);
  for (const value of ['', token + '.extra', token.replace(/.$/, 'z'), 'invalid'])
    assert.equal(authorizeAdmin(request({ cookie: `rig_admin_session=${value}` }), secret, now), false);
  assert.equal(authorizeAdmin(request(), '', now), false);
});
test('cookie authentication rejects cross-site requests', () => {
  assert.equal(authorizeAdmin(request({ origin: 'https://other.example' }), secret, now), false);
  assert.equal(authorizeAdmin(request({ 'sec-fetch-site': 'cross-site' }), secret, now), false);
  assert.equal(authorizeAdmin(request({ origin: 'https://coupon.example' }), secret, now), true);
});
test('persistent cookie protects token and logout expires it', () => {
  assert.match(sessionCookie(token, true), /HttpOnly; SameSite=Strict; Max-Age=2592000; Secure/);
  assert.match(sessionCookie('', true), /Max-Age=0/);
  assert.equal(authorizeAdmin({ headers: { 'x-admin-pass': secret } }, secret), true);
});
