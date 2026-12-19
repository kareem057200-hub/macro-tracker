import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSmartReminderPlan,
  canSendSmartReminder,
  isSmartReminderQuietHour,
} from '../lib/smart-reminder-copy.ts';

test('smart reminder policy stays within waking hours and the daily limit', () => {
  assert.equal(isSmartReminderQuietHour(23), true);
  assert.equal(isSmartReminderQuietHour(6), true);
  assert.equal(isSmartReminderQuietHour(12), false);
  assert.equal(canSendSmartReminder('meal', { hour: 12, sentToday: 1 }), true);
  assert.equal(canSendSmartReminder('water', { hour: 12, sentToday: 2 }), false);
  assert.equal(canSendSmartReminder('meal', { hour: 23, sentToday: 0 }), false);
  assert.equal(canSendSmartReminder('protein', {
    hour: 18, sentToday: 0, proteinGoalReached: true,
  }), false);
});

test('plans no more than two messages per day and never repeats a message in the week', () => {
  const now = new Date(2026, 11, 20, 8, 0);
  const plan = buildSmartReminderPlan({
    today: '2026-12-20',
    now,
    proteinGoalReached: false,
    random: () => 0.42,
  });
  assert.ok(plan.length <= 14);
  assert.ok(plan.length >= 2);
  assert.ok(plan.every((item) => item.date > now && !isSmartReminderQuietHour(item.date.getHours())));
  assert.equal(new Set(plan.map((item) => item.message.id)).size, plan.length);
  const perDay = new Map();
  for (const item of plan) {
    const key = item.date.toDateString();
    perDay.set(key, (perDay.get(key) ?? 0) + 1);
  }
  assert.ok([...perDay.values()].every((count) => count <= 2));
  assert.equal(plan.filter((item) => item.date.toDateString() === now.toDateString() && item.message.kind === 'protein').length, 1);
});

test('does not schedule a protein prompt after the goal is reached', () => {
  const now = new Date(2026, 11, 20, 8, 0);
  const plan = buildSmartReminderPlan({
    today: '2026-12-20',
    now,
    proteinGoalReached: true,
    random: () => 0.3,
  });
  assert.equal(plan.some((item) => item.date.toDateString() === now.toDateString() && item.message.kind === 'protein'), false);
});

test('Ramadan mode moves reminders to the evening between sunset and quiet hours', () => {
  const now = new Date(2026, 11, 20, 8, 0);
  const plan = buildSmartReminderPlan({
    today: '2026-12-20',
    now,
    proteinGoalReached: true,
    ramadanMode: true,
    random: () => 0.4,
  });
  const today = plan.filter((item) => item.date.toDateString() === now.toDateString());
  assert.deepEqual(today.map((item) => item.date.getHours()), [20, 21]);
  assert.ok(today.every((item) => item.date.getHours() >= 19 && item.date.getHours() < 22));
});
