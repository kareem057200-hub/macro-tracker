import { test } from 'node:test';
import assert from 'node:assert/strict';
import { yesterdayMealOptions } from '../lib/repeat-meal-options.ts';

const food = { id: 'rice', name: 'Rice', calories: 130, protein: 2.7, carbs: 28, fat: 0.3 };
const entry = (date, meal, id, calories, protein) => ({
  id, date, meal, food, grams: 100, calories, protein, carbs: 20, fat: 2,
});

test('quick-repeat options include only yesterday breakfast, lunch, and dinner with logged totals', () => {
  const options = yesterdayMealOptions([
    entry('2026-12-19', 'الفطور', 'b1', 250, 12.2),
    entry('2026-12-19', 'الفطور', 'b2', 90, 4.1),
    entry('2026-12-19', 'الغداء', 'l1', 610, 31),
    entry('2026-12-19', 'وجبة خفيفة', 's1', 150, 5),
    entry('2026-12-18', 'العشاء', 'old', 500, 25),
    entry('2026-12-20', 'العشاء', 'today', 700, 35),
  ], '2026-12-20');

  assert.deepEqual(options.map(({ meal, calories, protein }) => ({ meal, calories, protein })), [
    { meal: 'الفطور', calories: 340, protein: 16.3 },
    { meal: 'الغداء', calories: 610, protein: 31 },
  ]);
  assert.deepEqual(options[0].entries.map(({ id }) => id), ['b1', 'b2']);
});

test('quick-repeat options reject invalid dates and do not return empty meal groups', () => {
  assert.deepEqual(yesterdayMealOptions([], 'not-a-date'), []);
  assert.deepEqual(yesterdayMealOptions([entry('2026-12-19', 'العشاء', 'd1', 400, 20)], '2026-12-20')
    .map(({ meal }) => meal), ['العشاء']);
});
