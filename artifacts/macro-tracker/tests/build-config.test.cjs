const { test } = require('node:test');
const assert = require('node:assert/strict');
const { getRequiredClerkPublishableKey } = require('../scripts/build-config.cjs');

test('static app build rejects a missing Clerk publishable key', () => {
  assert.throws(
    () => getRequiredClerkPublishableKey({}),
    /Missing Clerk publishable key/,
  );
});

test('static app build rejects a malformed Clerk key without exposing it', () => {
  assert.throws(
    () => getRequiredClerkPublishableKey({ CLERK_PUBLISHABLE_KEY: 'not-a-key' }),
    /Invalid Clerk publishable key format/,
  );
});

test('static app build accepts either configured Clerk key variable', () => {
  assert.equal(getRequiredClerkPublishableKey({ CLERK_PUBLISHABLE_KEY: ' pk_test_example== ' }), 'pk_test_example==');
  assert.equal(getRequiredClerkPublishableKey({ EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY: 'pk_live_example==' }), 'pk_live_example==');
});
