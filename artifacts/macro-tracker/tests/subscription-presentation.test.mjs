import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deriveSubscriptionState, isSubscriptionTestMode } from '../lib/subscription-presentation.ts';

test('only configured server-confirmed active subscription is presented as subscribed', () => {
  const ok = (configured, active) => ({ kind: 'ok', status: { configured, active, mode: 'test', expiresAt: null } });
  assert.equal(deriveSubscriptionState(ok(true, true), 'owner'), 'active');
  assert.equal(deriveSubscriptionState(ok(true, false), 'owner'), 'inactive');
  assert.equal(deriveSubscriptionState(ok(false, true), 'owner'), 'unavailable');
  assert.equal(deriveSubscriptionState(ok(false, false), 'owner'), 'unavailable');
  assert.equal(deriveSubscriptionState(ok(true, true), null), 'signedOut');
});
test('unknown or failed checks never become inactive or active', () => {
  for (const kind of ['idle', 'loading', 'offline', 'error', 'unavailable', 'signedOut']) {
    const expected = ['idle', 'loading'].includes(kind) ? 'checking' : kind;
    assert.equal(deriveSubscriptionState({ kind }, 'owner'), expected);
  }
});
test('test warning uses configured mode until the server has confirmed its mode', () => {
  for (const kind of ['signedOut', 'idle', 'loading', 'offline', 'error', 'unavailable']) {
    assert.equal(isSubscriptionTestMode({ kind }, 'test'), true);
    assert.equal(isSubscriptionTestMode({ kind }, 'live'), false);
  }
  const server = mode => ({ kind: 'ok', status: { configured: true, active: false, mode, expiresAt: null } });
  assert.equal(isSubscriptionTestMode(server('test'), 'live'), true);
  assert.equal(isSubscriptionTestMode(server('live'), 'test'), false);
});
