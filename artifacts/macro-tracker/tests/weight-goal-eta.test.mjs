import test from 'node:test';
import assert from 'node:assert/strict';
import { estimateWeightGoalEta } from '../lib/weight-goal-eta.ts';

test('estimates a goal date from at least two weeks of real weigh-ins', () => {
  const result = estimateWeightGoalEta([
    { date: '2026-12-01', kilograms: 80 },
    { date: '2026-12-08', kilograms: 79.5 },
    { date: '2026-12-15', kilograms: 79 },
    { date: '2026-12-22', kilograms: 78.5 },
  ], 70, 'lose', '2026-12-23');
  assert.ok(result);
  assert.equal(result.weeksRemaining, 17);
  assert.equal(result.estimatedDate, '2027-04-21');
});

test('does not estimate with too little, stale, opposite-direction, or implausible data', () => {
  assert.equal(estimateWeightGoalEta([
    { date: '2026-12-01', kilograms: 80 },
    { date: '2026-12-08', kilograms: 79 },
  ], 70, 'lose', '2026-12-08'), null);
  assert.equal(estimateWeightGoalEta([
    { date: '2026-11-01', kilograms: 80 },
    { date: '2026-11-08', kilograms: 79 },
    { date: '2026-11-15', kilograms: 78 },
  ], 70, 'lose', '2026-12-20'), null);
  assert.equal(estimateWeightGoalEta([
    { date: '2026-12-01', kilograms: 78 },
    { date: '2026-12-08', kilograms: 79 },
    { date: '2026-12-15', kilograms: 80 },
  ], 70, 'lose', '2026-12-15'), null);
  assert.equal(estimateWeightGoalEta([
    { date: '2026-12-01', kilograms: 80 },
    { date: '2026-12-08', kilograms: 76 },
    { date: '2026-12-15', kilograms: 72 },
  ], 70, 'lose', '2026-12-15'), null);
});
