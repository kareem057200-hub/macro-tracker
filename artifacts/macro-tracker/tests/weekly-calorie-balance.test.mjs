import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateWeeklyCalorieSummary } from '../lib/weekly-calorie-balance.ts';

test('weekly average combines daily totals rather than food rows', () => {
  const result = calculateWeeklyCalorieSummary([
    { date: '2026-12-20', calories: 500 },
    { date: '2026-12-20', calories: 1000 },
    { date: '2026-12-21', calories: 1800 },
  ], '2026-12-22', '2026-12-22');
  assert.deepEqual(result, { loggedDays: 2, averageCalories: 1650 });
});

test('weekly average ignores future days, other weeks, and invalid numbers', () => {
  const result = calculateWeeklyCalorieSummary([
    { date: '2026-12-21', calories: 1200 },
    { date: '2026-12-23', calories: 2000 },
    { date: '2026-12-13', calories: 1800 },
    { date: '2026-12-21', calories: Number.NaN },
  ], '2026-12-22', '2026-12-22');
  assert.deepEqual(result, { loggedDays: 1, averageCalories: 1200 });
});

test('weekly summary stays empty when no valid day is logged', () => {
  assert.deepEqual(
    calculateWeeklyCalorieSummary([], 'not-a-date'),
    { loggedDays: 0, averageCalories: null },
  );
});
