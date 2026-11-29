import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';

const requireBuild = createRequire(new URL('../../api-server/package.json', import.meta.url));
const { transformSync } = requireBuild('esbuild');
const code = transformSync(
  readFileSync(new URL('../lib/workout-rest-alerts.ts', import.meta.url), 'utf8'),
  { format: 'cjs', loader: 'ts', target: 'node22' },
).code;

function setup({
  platform = 'android',
  permission = { granted: true, canAskAgain: true },
  response,
  scheduled = [],
} = {}) {
  const calls = [];
  const mocks = {
    'expo-notifications': {
      AndroidImportance: { HIGH: 4 },
      SchedulableTriggerInputTypes: { TIME_INTERVAL: 'timeInterval' },
      setNotificationChannelAsync: async (id, config) => { calls.push(['channel', id, config]); },
      getPermissionsAsync: async () => permission,
      requestPermissionsAsync: async () => {
        calls.push(['request']);
        return response ?? { granted: true, canAskAgain: true };
      },
      scheduleNotificationAsync: async (request) => {
        calls.push(['schedule', request]);
        scheduled.push({ identifier: 'rest-notification', content: request.content });
        return 'rest-notification';
      },
      getAllScheduledNotificationsAsync: async () => scheduled,
      cancelScheduledNotificationAsync: async (id) => { calls.push(['cancel', id]); },
    },
    'react-native': { Platform: { OS: platform } },
    '@/lib/i18n': { tx: (text) => text },
  };
  const module = { exports: {} };
  runInNewContext(code, {
    module,
    exports: module.exports,
    require: (name) => {
      if (!mocks[name]) throw new Error(`Unexpected import: ${name}`);
      return mocks[name];
    },
  });
  return { ...module.exports, calls, scheduled };
}

test('Android rest alert uses a vibrating high-priority channel and one-shot timer', async () => {
  const fixture = setup();
  const result = await fixture.scheduleWorkoutRestAlert(Date.now() + 62_100, 'session-123');
  assert.equal(result.kind, 'scheduled');
  assert.equal(result.notificationId, 'rest-notification');
  const channel = fixture.calls.find(([kind]) => kind === 'channel');
  assert.equal(channel[1], 'workout-rest-alerts-v1');
  assert.deepEqual(Array.from(channel[2].vibrationPattern), [0, 350, 150, 350, 150, 350]);
  const request = fixture.calls.find(([kind]) => kind === 'schedule')[1];
  assert.equal(request.content.data.kind, 'workout_rest');
  assert.equal(request.content.data.workoutId, 'session-123');
  assert.equal(request.content.sound, 'default');
  assert.ok(request.trigger.seconds >= 62 && request.trigger.seconds <= 63);
  assert.equal(request.trigger.repeats, false);
  assert.equal(request.trigger.channelId, 'workout-rest-alerts-v1');
});

test('rest alerts can be found by workout session after returning to the app', async () => {
  const fixture = setup({
    scheduled: [
      { identifier: 'other-alert', content: { data: { kind: 'workout_rest', workoutId: 'other-session' } } },
      { identifier: 'this-alert', content: { data: { kind: 'workout_rest', workoutId: 'session-123' } } },
    ],
  });
  assert.equal(await fixture.findScheduledWorkoutRestAlert('session-123'), 'this-alert');
  assert.equal(await fixture.findScheduledWorkoutRestAlert('missing'), null);
});

test('iOS requests notification permission when needed and schedules without Android channel', async () => {
  const fixture = setup({ platform: 'ios', permission: { granted: false, canAskAgain: true } });
  const result = await fixture.scheduleWorkoutRestAlert(Date.now() + 30_000);
  assert.equal(result.kind, 'scheduled');
  assert.equal(result.notificationId, 'rest-notification');
  assert.ok(fixture.calls.some(([kind]) => kind === 'request'));
  assert.ok(!fixture.calls.some(([kind]) => kind === 'channel'));
  const request = fixture.calls.find(([kind]) => kind === 'schedule')[1];
  assert.equal('channelId' in request.trigger, false);
});

test('denied permission, web, and invalid durations never create a scheduled alert', async () => {
  const denied = setup({ permission: { granted: false, canAskAgain: false } });
  const deniedResult = await denied.scheduleWorkoutRestAlert(Date.now() + 30_000);
  assert.equal(deniedResult.kind, 'permission-denied');
  assert.equal(deniedResult.canAskAgain, false);
  assert.ok(!denied.calls.some(([kind]) => kind === 'request'));
  assert.ok(!denied.calls.some(([kind]) => kind === 'schedule'));

  const web = setup({ platform: 'web' });
  assert.equal((await web.scheduleWorkoutRestAlert(Date.now() + 30_000)).kind, 'unsupported');
  assert.deepEqual(web.calls, []);

  const invalid = setup();
  assert.equal((await invalid.scheduleWorkoutRestAlert(Number.NaN)).kind, 'unsupported');
  assert.deepEqual(invalid.calls, []);
});

test('scheduled rest alerts can be canceled when the timer is skipped or stopped', async () => {
  const fixture = setup();
  await fixture.cancelWorkoutRestAlert('rest-notification');
  assert.deepEqual(fixture.calls, [['cancel', 'rest-notification']]);
});
