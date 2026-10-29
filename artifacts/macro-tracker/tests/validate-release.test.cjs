const { test } = require('node:test');
const assert = require('node:assert/strict');
const { validateRelease } = require('../scripts/validate-release.cjs');

const good = {
  EAS_BUILD_PROFILE: 'play-internal',
  EXPO_PUBLIC_DOMAIN: 'example.com',
  EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY: 'pk_live_fixture',
  EXPO_PUBLIC_REVENUECAT_MODE: 'live',
  EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY: 'goog_fixture',
};

test('allows configured release and leaves preview untouched', () => {
  assert.doesNotThrow(() => validateRelease(good));
  assert.doesNotThrow(() => validateRelease({ ...good, EAS_BUILD_PROFILE: 'device-test' }));
  assert.throws(() => validateRelease({ EAS_BUILD_PROFILE: 'device-test' }));
  assert.doesNotThrow(() => validateRelease({ EAS_BUILD_PROFILE: 'preview' }));
});

test('rejects missing inputs, development hosts, test keys and wrong modes', () => {
  for (const field of Object.keys(good).filter(k => k !== 'EAS_BUILD_PROFILE')) {
    assert.throws(() => validateRelease({ ...good, [field]: undefined }));
  }
  for (const domain of ['https://example.com', 'example.com/api', 'localhost', 'demo.replit.dev']) {
    assert.throws(() => validateRelease({ ...good, EXPO_PUBLIC_DOMAIN: domain }));
  }
  assert.throws(() => validateRelease({ ...good, EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY: 'pk_test_fixture' }));
  assert.throws(() => validateRelease({ ...good, EXPO_PUBLIC_REVENUECAT_MODE: 'test' }));
  assert.throws(() => validateRelease({ ...good, EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY: 'test_fixture' }));
});

test('validation errors never include supplied credential values', () => {
  const value = 'private-fixture-not-for-logs';
  assert.throws(
    () => validateRelease({ ...good, EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY: value }),
    error => !error.message.includes(value),
  );
});
