const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { validateRelease } = require('../scripts/validate-release.cjs');

test('Play release uses a remote, auto-incremented Android version code', () => {
  const root = path.resolve(__dirname, '..');
  const eas = JSON.parse(fs.readFileSync(path.join(root, 'eas.json'), 'utf8'));
  const app = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8'));
  assert.equal(eas.cli.appVersionSource, 'remote');
  assert.equal(eas.build['play-internal'].autoIncrement, true);
  assert.equal(eas.build['play-internal'].env.EXPO_PUBLIC_DOMAIN, 'macro-tracker-kareem057200.replit.app');
  assert.equal(eas.build['play-production'].env.EXPO_PUBLIC_DOMAIN, 'macro-tracker-kareem057200.replit.app');
  assert.ok(Number.isInteger(app.expo.android.versionCode) && app.expo.android.versionCode > 0);
  assert.ok(app.expo.ios.bundleIdentifier);
  assert.ok(app.expo.android.package);
  assert.ok(app.expo.extra.eas.projectId);
  assert.ok(app.expo.android.adaptiveIcon.foregroundImage);
  assert.ok(app.expo.plugins.some((plugin) => Array.isArray(plugin) && plugin[0] === 'expo-image-picker'));
  assert.ok(eas.build['ios-production']);
  assert.equal(eas.build['ios-production'].extends, 'play-production');
  assert.equal(eas.build['ios-production'].ios.autoIncrement, true);
  assert.equal(app.expo.android.permissions.includes('android.permission.health.READ_STEPS'), true);
  assert.ok(app.expo.plugins.includes('react-native-health-connect'));
  const buildProperties = app.expo.plugins.find((plugin) => Array.isArray(plugin) && plugin[0] === 'expo-build-properties');
  assert.equal(buildProperties[1].android.minSdkVersion, 26);
});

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

test('allows configured iOS production release and requires its Apple RevenueCat key', () => {
  const ios = {
    ...good,
    EAS_BUILD_PROFILE: 'ios-production',
    EXPO_PUBLIC_REVENUECAT_IOS_API_KEY: 'appl_fixture',
    EXPO_PUBLIC_REVENUECAT_PLAY_SANDBOX_TESTING: 'false',
    EXPO_PUBLIC_STARTUP_DIAGNOSTICS: 'false',
  };
  assert.doesNotThrow(() => validateRelease(ios));
  assert.throws(() => validateRelease({ ...ios, EXPO_PUBLIC_REVENUECAT_IOS_API_KEY: undefined }));
  assert.throws(() => validateRelease({ ...ios, EXPO_PUBLIC_REVENUECAT_IOS_API_KEY: 'goog_fixture' }));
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

test('public release explicitly disables test purchase and startup diagnostic paths', () => {
  const eas = require('../eas.json');
  const profile = eas.build['play-production'];
  assert.equal(profile.extends, 'play-internal');
  const production = { ...good, ...profile.env, EAS_BUILD_PROFILE: 'play-production' };
  assert.doesNotThrow(() => validateRelease(production));
  for (const flag of ['EXPO_PUBLIC_REVENUECAT_PLAY_SANDBOX_TESTING', 'EXPO_PUBLIC_STARTUP_DIAGNOSTICS']) {
    for (const value of ['true', undefined]) {
      assert.throws(() => validateRelease({ ...production, [flag]: value }));
    }
  }
  assert.throws(() => validateRelease({ ...production, EXPO_PUBLIC_REVENUECAT_MODE: 'test' }));
  assert.throws(() => validateRelease({ ...production, EXPO_PUBLIC_DOMAIN: 'example.replit.dev' }));
});
