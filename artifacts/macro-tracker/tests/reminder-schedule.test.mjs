import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  intervalReminderTimes,
  localReminderNotificationIds,
  orphanLocalReminderNotificationIds,
  parseLocalReminderTime,
} from '../lib/reminder-schedule.ts';

test('interval reminders repeat only inside a daytime window', () => {
  assert.deepEqual(
    intervalReminderTimes(
      parseLocalReminderTime('08:00'),
      parseLocalReminderTime('22:00'),
      6,
    ),
    [{ hour: 8, minute: 0 }, { hour: 14, minute: 0 }, { hour: 20, minute: 0 }],
  );
});

test('interval reminders support windows crossing midnight', () => {
  assert.deepEqual(
    intervalReminderTimes(
      parseLocalReminderTime('22:00'),
      parseLocalReminderTime('03:00'),
      2,
    ),
    [{ hour: 22, minute: 0 }, { hour: 0, minute: 0 }, { hour: 2, minute: 0 }],
  );
});

test('equal window boundaries and invalid interval sizes schedule nothing', () => {
  const start = parseLocalReminderTime('09:00');
  assert.deepEqual(intervalReminderTimes(start, start, 1), []);
  assert.deepEqual(intervalReminderTimes(start, parseLocalReminderTime('12:00'), 5), []);
});

test('notification ids include the legacy id without duplicates', () => {
  assert.deepEqual(
    localReminderNotificationIds({ notificationId: 'old', notificationIds: ['new', 'old'] }),
    ['new', 'old'],
  );
});

test('orphan cleanup only selects other personal reminder notifications', () => {
  const scheduled = [
    { identifier: 'owned', content: { data: { kind: 'personal_reminder', reminderId: 'r1' } } },
    { identifier: 'other', content: { data: { kind: 'personal_reminder', reminderId: 'r2' } } },
    { identifier: 'test', content: { data: { kind: 'personal_reminder', reminderId: 'test' } } },
    { identifier: 'rest', content: { data: { kind: 'workout_rest' } } },
  ];
  assert.deepEqual(orphanLocalReminderNotificationIds(scheduled, ['owned']), ['other']);
});
