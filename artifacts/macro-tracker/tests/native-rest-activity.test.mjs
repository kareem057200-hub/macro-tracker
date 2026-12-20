import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => readFileSync(path.join(root, file), 'utf8');

test('app shortcuts route to meal photo, barcode scan, and workout screens on both platforms', () => {
  const config = JSON.parse(read('app.json')).expo;
  const plugin = read('plugins/with-app-shortcuts.js');
  assert.ok(config.plugins.includes('./plugins/with-app-shortcuts'));
  for (const route of [
    'macro-tracker://quick-food?mode=photo',
    'macro-tracker://scan',
    'macro-tracker://workouts',
  ]) {
    assert.ok(plugin.includes(route), `missing shortcut route: ${route}`);
  }
  assert.match(plugin, /UIApplicationShortcutItems/);
  assert.match(plugin, /android\.app\.shortcuts/);
  assert.match(plugin, /performActionFor shortcutItem: UIApplicationShortcutItem/);
  assert.match(plugin, /NSSupportsLiveActivities = true/);
});

test('rest time uses an iOS Live Activity and retains Android completion alerts', () => {
  const iosActivity = read('lib/widgets/ios-widgets.tsx');
  const workoutSession = read('app/workout-session.tsx');
  const restAlerts = read('lib/workout-rest-alerts.ts');
  assert.match(iosActivity, /createLiveActivity\('WorkoutRestTimer'/);
  assert.match(iosActivity, /timerInterval=\{interval\}/);
  assert.match(iosActivity, /countsDown/);
  assert.match(workoutSession, /showWorkoutRestLiveActivity/);
  assert.match(restAlerts, /انتهى وقت الراحة/);
  assert.match(restAlerts, /scheduleNotificationAsync/);
});
