import test from 'node:test';
import assert from 'node:assert/strict';
import { localDayKey, normalizeWidgetSummary } from '../lib/widgets/widget-summary-policy.ts';

const labels = {
  brand: 'Macros',
  caloriesLeft: '500 kcal left',
  calorieProgress: 'Calories 100 / 600',
  proteinProgress: 'Protein 20 / 50 g',
  addMeal: 'Add a meal',
  stepsTitle: 'Today’s steps',
  stepsCount: '4,000',
  stepsGoal: 'Goal: 8,000',
  stepsMessage: 'Keep going',
};

test('widget summary date keys use the device local calendar day', () => {
  assert.equal(localDayKey(new Date(2026, 11, 20, 23, 59)), '2026-12-20');
});

test('stale-day widget data clears daily totals but keeps non-private goals', () => {
  const summary = normalizeWidgetSummary({
    dayKey: '2026-12-19',
    calorieGoal: 2100,
    caloriesLogged: 1640,
    proteinGoal: 125,
    proteinLogged: 98,
    steps: 7342,
    stepsGoal: 9000,
    updatedAt: 42,
  }, '2026-12-20', labels);

  assert.deepEqual({
    dayKey: summary.dayKey,
    calorieGoal: summary.calorieGoal,
    caloriesLogged: summary.caloriesLogged,
    proteinGoal: summary.proteinGoal,
    proteinLogged: summary.proteinLogged,
    steps: summary.steps,
    stepsGoal: summary.stepsGoal,
    updatedAt: summary.updatedAt,
  }, {
    dayKey: '2026-12-20',
    calorieGoal: 2100,
    caloriesLogged: 0,
    proteinGoal: 125,
    proteinLogged: 0,
    steps: null,
    stepsGoal: 9000,
    updatedAt: 0,
  });
  assert.equal('userId' in summary, false);
});

test('widget summary rejects invalid numeric values and limits daily values', () => {
  const summary = normalizeWidgetSummary({
    dayKey: '2026-12-20',
    calorieGoal: Number.NaN,
    caloriesLogged: -20,
    proteinGoal: 100,
    proteinLogged: Number.POSITIVE_INFINITY,
    steps: -100,
    stepsGoal: 0,
    updatedAt: 0,
    labels,
  }, '2026-12-20', labels);

  assert.equal(summary.calorieGoal, 0);
  assert.equal(summary.caloriesLogged, 0);
  assert.equal(summary.proteinLogged, 0);
  assert.equal(summary.steps, 0);
  assert.equal(summary.stepsGoal, 1);
});
