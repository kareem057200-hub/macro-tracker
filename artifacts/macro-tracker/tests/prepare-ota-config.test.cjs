const { test } = require('node:test');
const assert = require('node:assert/strict');
const { prepareOtaConfig } = require('../scripts/prepare-ota-config.cjs');

const runtimeVersion = '2c0935cc14f350dde4e044016d583eee5cc08c10';
const domain = 'macro-tracker-kareem057200.replit.app';

test('production OTA embeds the native Clerk proxy and installed runtime', () => {
  const config = {
    expo: {
      runtimeVersion: { policy: 'fingerprint' },
      extra: { eas: { projectId: 'project-id' } },
    },
  };

  const prepared = prepareOtaConfig(config, {
    EXPO_PUBLIC_DOMAIN: domain,
    EXPO_PUBLIC_ANDROID_RUNTIME_VERSION: runtimeVersion,
  });

  assert.equal(prepared.expo.runtimeVersion, runtimeVersion);
  assert.equal(prepared.expo.extra.replitClerkProxyUrl, `https://${domain}/api/__clerk`);
  assert.deepEqual(prepared.expo.extra.eas, { projectId: 'project-id' });
});

test('production OTA uses the published proxy when the EAS domain variable is absent', () => {
  const config = {
    expo: {
      extra: { replitClerkProxyUrl: `https://${domain}/api/__clerk` },
    },
  };

  const prepared = prepareOtaConfig(config, {
    EXPO_PUBLIC_ANDROID_RUNTIME_VERSION: runtimeVersion,
  });

  assert.equal(prepared.expo.extra.replitClerkProxyUrl, `https://${domain}/api/__clerk`);
});

test('production OTA refuses a development host or a missing runtime', () => {
  const config = { expo: {} };
  assert.throws(
    () => prepareOtaConfig(config, { EXPO_PUBLIC_DOMAIN: 'preview.replit.dev', EXPO_PUBLIC_ANDROID_RUNTIME_VERSION: runtimeVersion }),
    /published app hostname/,
  );
  assert.throws(
    () => prepareOtaConfig(config, { EXPO_PUBLIC_DOMAIN: domain }),
    /40-character runtime version/,
  );
});
