import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';

const requireBuild = createRequire(new URL('../../api-server/package.json', import.meta.url));
const { transformSync } = requireBuild('esbuild');
const code = transformSync(readFileSync(new URL('../lib/device-permissions.ts', import.meta.url), 'utf8'),
  { format: 'cjs', loader: 'ts', target: 'node22' }).code;
function setup(options = {}) {
  const calls = [], saved = new Map();
  const constants = { executionEnvironment: options.go ? 'storeClient' : 'standalone',
    easConfig: { projectId: options.projectMissing ? undefined : 'test-project' } };
  const permission = options.permission ?? { granted: false, canAskAgain: true };
  const allowed = options.response ?? { granted: true, canAskAgain: true };
  const mocks = {
    '@react-native-async-storage/async-storage': {
      setItem: async (key, value) => { calls.push(`save:${key}`); if (options.storageFails) throw new Error('disk'); saved.set(key, value); },
      removeItem: async key => { calls.push(`remove:${key}`); saved.delete(key); },
    },
    'expo-constants': { default: constants, ExecutionEnvironment: { StoreClient: 'storeClient' }, __esModule: true },
    'react-native': { Platform: { OS: options.platform ?? 'android' } },
    'expo-notifications': {
      AndroidImportance: { HIGH: 4 },
      setNotificationChannelAsync: async () => { calls.push('channel'); },
      getPermissionsAsync: async () => permission,
      requestPermissionsAsync: async () => { calls.push('request'); return allowed; },
      getExpoPushTokenAsync: async () => { calls.push('token'); if (options.tokenFails) throw new Error('network'); return { data: 'ExpoPushToken[testfixture]' }; },
    },
    '@workspace/api-client-react': {
      registerPushDevice: async data => { calls.push('register'); assert.equal(data.platform, options.platform ?? 'android'); if (options.registerFails) throw new Error('network'); },
      unregisterPushDevice: async () => { calls.push('unregister'); },
    },
  };
  const module = { exports: {} };
  runInNewContext(code, { module, exports: module.exports, require: name => {
    if (!mocks[name]) throw new Error(`Unexpected import: ${name}`);
    return mocks[name];
  } });
  return { run: () => module.exports.enableDevicePush('test-user'), calls, saved };
}
test('Android channel precedes OS permission; registration precedes saved enabled state', async () => {
  const s = setup();
  assert.equal(await s.run(), 'ExpoPushToken[testfixture]');
  assert.deepEqual(s.calls, ['channel', 'request', 'token', 'register', 'save:macro-opted-in-push-owner-v1', 'save:macro-opted-in-push-token-v1']);
  assert.equal(s.saved.size, 2);
});
test('web, Expo Go and missing project do not prompt or register', async () => {
  for (const o of [{ platform: 'web' }, { go: true }, { projectMissing: true }]) {
    const s = setup(o); await assert.rejects(s.run()); assert.deepEqual(s.calls, []);
  }
});
test('permanent rejection is not repeatedly prompted; fresh rejection never registers', async () => {
  for (const o of [
    { permission: { granted: false, canAskAgain: false } },
    { response: { granted: false, canAskAgain: false } },
  ]) {
    const s = setup(o); await assert.rejects(s.run()); assert.equal(s.saved.size, 0);
    assert.ok(!s.calls.includes('register'));
    if (o.permission) assert.ok(!s.calls.includes('request'));
  }
});
test('already granted permission is not asked again; iOS does not create Android channel', async () => {
  const s = setup({ platform: 'ios', permission: { granted: true, canAskAgain: true } });
  await s.run(); assert.deepEqual(s.calls, ['token', 'register', 'save:macro-opted-in-push-owner-v1', 'save:macro-opted-in-push-token-v1']);
});
test('token and API failures do not persist a false enabled state', async () => {
  for (const o of [{ tokenFails: true }, { registerFails: true }]) {
    const s = setup(o); await assert.rejects(s.run(), /تسجيل الجهاز/);
    assert.equal(s.saved.size, 0); assert.ok(!s.calls.includes('save'));
  }
});
test('local storage failure rolls back registration instead of claiming success', async () => {
  const s = setup({ storageFails: true }); await assert.rejects(s.run(), /تعذر حفظ/);
  assert.equal(s.calls.at(-1), 'unregister'); assert.equal(s.saved.size, 0);
});
