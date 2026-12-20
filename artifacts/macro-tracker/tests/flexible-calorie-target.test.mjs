import test from 'node:test';
import assert from 'node:assert/strict';
import { getFlexibleCalorieTarget } from '../lib/flexible-calorie-target.ts';

test('redistributes calories across the full week without changing the weekly average', () => {
  const base = 2000;
  const plan = { days: [5, 6], extraCalories: 300 };
  const weeklyTargets = Array.from({ length: 7 }, (_, weekday) => {
    const date = new Date(2026, 11, 20 + weekday, 12);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    return getFlexibleCalorieTarget(base, plan, key);
  });
  assert.equal(weeklyTargets.reduce((sum, value) => sum + value, 0), base * 7);
  assert.equal(weeklyTargets[5], base + 300);
  assert.equal(weeklyTargets[6], base + 300);
});

test('falls back to the base goal for empty or invalid plans and dates', () => {
  assert.equal(getFlexibleCalorieTarget(1800, { days: [], extraCalories: 200 }, '2026-12-20'), 1800);
  assert.equal(getFlexibleCalorieTarget(1800, { days: [0, 1, 2, 3], extraCalories: 200 }, '2026-12-20'), 1800);
  assert.equal(getFlexibleCalorieTarget(1800, { days: [0], extraCalories: 200 }, 'not-a-date'), 1800);
});
