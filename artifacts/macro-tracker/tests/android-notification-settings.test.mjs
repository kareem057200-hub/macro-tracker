import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';

const requireBuild = createRequire(new URL('../../api-server/package.json', import.meta.url));
const { transformSync } = requireBuild('esbuild');
const code = transformSync(
  readFileSync(new URL('../lib/android-notification-settings.ts', import.meta.url), 'utf8'),
  { format: 'cjs', loader: 'ts', target: 'node22' },
).code;

function setup({ platform = 'android', failIntent = false } = {}) {
  const calls = [];
  const module = { exports: {} };
  runInNewContext(code, {
    module,
    exports: module.exports,
    require: (name) => {
      if (name === 'expo-constants') return { expoConfig: { android: { package: 'com.macros.nutritiontracker' } } };
      if (name === 'expo-intent-launcher') return {
        startActivityAsync: async (...args) => {
          calls.push(['intent', ...args]);
          if (failIntent) throw new Error('Settings activity unavailable');
        },
      };
      if (name === 'react-native') return {
        Platform: { OS: platform },
        Linking: { openSettings: async () => { calls.push(['app-settings']); } },
      };
      throw new Error(`Unexpected import: ${name}`);
    },
  });
  return { ...module.exports, calls };
}

test('opens the exact-alarm settings page for this app', async () => {
  const fixture = setup();
  await fixture.openAndroidExactAlarmSettings();
  assert.deepEqual(JSON.parse(JSON.stringify(fixture.calls)), [[
    'intent',
    'android.settings.REQUEST_SCHEDULE_EXACT_ALARM',
    { data: 'package:com.macros.nutritiontracker' },
  ]]);
});

test('falls back to app settings if the exact-alarm screen is unavailable', async () => {
  const fixture = setup({ failIntent: true });
  await fixture.openAndroidExactAlarmSettings();
  assert.equal(fixture.calls[1][0], 'app-settings');
});

test('exact-alarm settings are never launched on non-Android platforms', async () => {
  const fixture = setup({ platform: 'ios' });
  await assert.rejects(fixture.openAndroidExactAlarmSettings());
  assert.deepEqual(fixture.calls, []);
});

test('Android build config declares exact-alarm access without the restricted alarm-clock permission', () => {
  const config = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8'));
  assert.ok(config.expo.android.permissions.includes('SCHEDULE_EXACT_ALARM'));
  assert.ok(!config.expo.android.permissions.includes('USE_EXACT_ALARM'));
});
