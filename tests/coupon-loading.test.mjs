import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCouponState } from '../lib/loadCouponState.mjs';

test('transient failure recovers with one fresh read', async () => {
  let calls = 0;
  const data = await loadCouponState({ fetchImpl: async (url, options) => {
    assert.equal(url, '/api/state');
    assert.equal(options.cache, 'no-store');
    if (++calls === 1) throw new TypeError('Network failure');
    return { ok: true, json: async () => ({ week: { id: 'current' } }) };
  }});
  assert.equal(calls, 2);
  assert.equal(data.week.id, 'current');
});

test('stalled requests are bounded even when transport ignores abort', async () => {
  const signals = [];
  await assert.rejects(loadCouponState({ timeoutMs: 10, fetchImpl: (_, options) => {
    signals.push(options.signal);
    return new Promise(() => {});
  }}), /timed out/);
  assert.equal(signals.length, 2);
  assert.ok(signals.every(signal => signal.aborted));
});

test('timeout covers stalled response bodies too', async () => {
  await assert.rejects(loadCouponState({ timeoutMs: 10, fetchImpl: async () => ({
    ok: true, json: () => new Promise(() => {}),
  }) }), /timed out/);
});

test('persistent server failure is surfaced after two attempts', async () => {
  let calls = 0;
  await assert.rejects(loadCouponState({ fetchImpl: async () => {
    calls += 1;
    return { ok: false, status: 503, json: async () => ({ error: 'Unavailable' }) };
  }}), /Unavailable/);
  assert.equal(calls, 2);
});
