import assert from 'node:assert/strict';
import test from 'node:test';
import { summarizeMacroDistribution } from '../lib/macro-distribution.ts';

const entry = (date, calories, protein, carbs, fat) => ({ date, calories, protein, carbs, fat });

test('summarizes a seven-day macro mix by energy share and logged-day average', () => {
  const result = summarizeMacroDistribution([
    entry('2026-10-27', 900, 30, 100, 20),
    entry('2026-10-28', 600, 40, 60, 10),
    entry('2026-11-03', 650, 54, 87, 22),
  ], '2026-11-03');

  assert.deepEqual(result.days, [
    '2026-10-28', '2026-10-29', '2026-10-30', '2026-10-31',
    '2026-11-01', '2026-11-02', '2026-11-03',
  ]);
  assert.equal(result.loggedDays, 2);
  assert.equal(result.entryCount, 2);
  assert.deepEqual(result.totals, { calories: 1250, protein: 94, carbs: 147, fat: 32 });
  assert.equal(result.dailyAverages.protein, 47);
  assert.equal(result.dailyAverages.carbs, 73.5);
  assert.equal(result.macroEnergyKcal, 1252);
  assert.ok(Math.abs(result.shares.protein - 30) < 0.1);
  assert.ok(Math.abs(result.shares.carbs - 47) < 0.1);
  assert.ok(Math.abs(result.shares.fat - 23) < 0.1);
});

test('returns zero shares for an empty week', () => {
  const result = summarizeMacroDistribution([], '2026-11-03');
  assert.equal(result.loggedDays, 0);
  assert.equal(result.macroEnergyKcal, 0);
  assert.deepEqual(result.shares, { protein: 0, carbs: 0, fat: 0 });
});
