const { test } = require('node:test');
const assert = require('node:assert/strict');
const { verifyOtaConfig } = require('../scripts/verify-ota-config.cjs');

const runtimeVersion = '2c0935cc14f350dde4e044016d583eee5cc08c10';
const domain = 'macro-tracker-kareem057200.replit.app';
const config = {
  expo: {
    runtimeVersion,
    extra: { replitClerkProxyUrl: `https://${domain}/api/__clerk` },
  },
};

test('verifies an OTA manifest targets the installed Android runtime and published proxy', () => {
  assert.equal(verifyOtaConfig(config, { EXPO_PUBLIC_ANDROID_RUNTIME_VERSION: runtimeVersion }), true);
  assert.equal(verifyOtaConfig(config, {
    EXPO_PUBLIC_ANDROID_RUNTIME_VERSION: runtimeVersion,
    EXPO_PUBLIC_DOMAIN: domain,
  }), true);
});

test('rejects a runtime mismatch and an unpublished Clerk proxy', () => {
  assert.throws(
    () => verifyOtaConfig(config, { EXPO_PUBLIC_ANDROID_RUNTIME_VERSION: 'a'.repeat(40) }),
    /does not match the installed Android runtime/,
  );
  assert.throws(
    () => verifyOtaConfig({
      expo: { runtimeVersion, extra: { replitClerkProxyUrl: 'https://preview.replit.dev/api/__clerk' } },
    }, { EXPO_PUBLIC_ANDROID_RUNTIME_VERSION: runtimeVersion }),
    /published HTTPS app hostname/,
  );
});
