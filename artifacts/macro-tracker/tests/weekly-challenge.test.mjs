import { test } from 'node:test';
import assert from 'node:assert/strict';
import { earnedStreakBadges, weeklyChallengeProgress } from '../lib/weekly-challenge.ts';

const entry = (date, id, protein) => ({
  id, date, meal: 'الفطور',
  food: { id: 'food', name: 'Food', calories: 100, protein: 10, carbs: 10, fat: 1 },
  grams: 100, calories: 100, protein, carbs: 10, fat: 1,
});

test('weekly protein challenge counts qualifying days from Sunday through today only', () => {
  const progress = weeklyChallengeProgress([
    entry('2026-12-20', 'sun-a', 60),
    entry('2026-12-20', 'sun-b', 40),
    entry('2026-12-21', 'mon', 99),
    entry('2026-12-22', 'tue', 100),
    entry('2026-12-23', 'wed', 120),
    entry('2026-12-19', 'previous-week', 200),
    entry('2026-12-24', 'future', 200),
  ], 100, '2026-12-23');

  assert.deepEqual(progress, {
    weekStart: '2026-12-20',
    daysCompleted: 3,
    targetDays: 5,
    completed: false,
  });
});

test('weekly challenge completes at five qualifying days and badges use streak thresholds', () => {
  const progress = weeklyChallengeProgress(
    ['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24'].map((date, index) => entry(date, `${index}`, 100)),
    100,
    '2026-12-24',
  );
  assert.equal(progress.completed, true);
  assert.deepEqual(earnedStreakBadges(14).map(({ days }) => days), [3, 7, 14]);
  assert.deepEqual(earnedStreakBadges(2), []);
});
