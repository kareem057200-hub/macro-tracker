const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { prepareFirebase } = require('../scripts/prepare-firebase.cjs');

test('Android build configuration validates identity and excludes service-account credentials', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'firebase-test-'));
  try {
    fs.writeFileSync(path.join(root, 'app.json'), JSON.stringify({
      expo: { android: { package: 'com.example.test' } },
    }));
    const file = path.join(root, 'input.json');
    const env = {
      EAS_BUILD_PLATFORM: 'android',
      EAS_BUILD_PROFILE: 'play-internal',
      GOOGLE_SERVICES_JSON: file,
      EXPO_PUBLIC_DOMAIN: 'macro-tracker-kareem057200.replit.app',
    };
    assert.throws(() => prepareFirebase(root, { ...env, GOOGLE_SERVICES_JSON: '' }), /file variable/);
    fs.writeFileSync(file, JSON.stringify({ type: 'service_account', private_key: 'dummy' }));
    assert.throws(() => prepareFirebase(root, env), /Do not use a service-account/);
    const client = { project_info: { project_number: '123' }, client: [{
      client_info: { mobilesdk_app_id: 'test', android_client_info: { package_name: 'wrong.package' } },
    }] };
    fs.writeFileSync(file, JSON.stringify(client));
    assert.throws(() => prepareFirebase(root, env), /matching this app/);
    client.client[0].client_info.android_client_info.package_name = 'com.example.test';
    fs.writeFileSync(file, JSON.stringify(client));
    assert.equal(prepareFirebase(root, env), true);
    const configuredApp = JSON.parse(fs.readFileSync(path.join(root, 'app.json')));
    assert.equal(configuredApp.expo.android.googleServicesFile, './google-services.json');
    assert.equal(configuredApp.expo.extra.replitClerkProxyUrl, 'https://macro-tracker-kareem057200.replit.app/api/__clerk');
    assert.equal(prepareFirebase(root, { ...env, EAS_BUILD_PROFILE: 'play-production' }), true);
    assert.throws(() => prepareFirebase(root, { ...env, EAS_BUILD_PROFILE: 'play-production', GOOGLE_SERVICES_JSON: '' }), /file variable/);
    assert.throws(() => prepareFirebase(root, { ...env, EXPO_PUBLIC_DOMAIN: 'app.replit.dev' }), /production app hostname/);
    assert.equal(prepareFirebase(root, {}), false);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
