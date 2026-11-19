import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateFoodLoggingStreak } from '../lib/logging-streak.ts';

const entries = (...dates) => dates.map((date) => ({ date }));

test('counts consecutive food-log days through today', () => {
  assert.deepEqual(
    calculateFoodLoggingStreak(entries('2026-11-17', '2026-11-18', '2026-11-19'), '2026-11-19'),
    { days: 3, loggedToday: true },
  );
});

test('keeps yesterday streak visible until today ends, but ignores future diary dates', () => {
  assert.deepEqual(
    calculateFoodLoggingStreak(entries('2026-11-17', '2026-11-18', '2026-11-20'), '2026-11-19'),
    { days: 2, loggedToday: false },
  );
});

test('a single missed day restarts the streak at yesterday, while older logs reset it to zero', () => {
  assert.deepEqual(calculateFoodLoggingStreak(entries('2026-11-18'), '2026-11-19'), {
    days: 1,
    loggedToday: false,
  });
  assert.deepEqual(calculateFoodLoggingStreak(entries('2026-11-16'), '2026-11-19'), {
    days: 0,
    loggedToday: false,
  });
});
