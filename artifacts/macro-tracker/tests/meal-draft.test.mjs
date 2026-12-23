import { test } from 'node:test';
import assert from 'node:assert/strict';
import { previousMealDays, yesterdayMealOptions } from '../lib/repeat-meal-options.ts';
import { groupDiaryDays, macrosFor } from '../lib/meal-draft.ts';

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

test('quick-add repeat picker groups all prior dates without including today or malformed dates', () => {
  const days = previousMealDays([
    entry('2026-12-19', 'الغداء', 'older', 500, 25),
    entry('2026-12-20', 'العشاء', 'recent', 600, 30),
    entry('2026-12-21', 'الفطور', 'today', 300, 15),
    entry('invalid', 'الغداء', 'bad', 100, 5),
  ], '2026-12-21');
  assert.deepEqual(days.map(({ date, entries: items }) => ({ date, ids: items.map(({ id }) => id) })), [
    { date: '2026-12-20', ids: ['recent'] },
    { date: '2026-12-19', ids: ['older'] },
  ]);
  assert.deepEqual(previousMealDays([], 'not-a-date'), []);
});

test('history groups diary days newest-first and calculates daily totals in one pass', () => {
  const days = groupDiaryDays([
    entry('2026-12-19', 'الغداء', 'older', 500, 25),
    entry('2026-12-20', 'العشاء', 'recent-1', 600, 30),
    entry('2026-12-20', 'العشاء', 'recent-2', 200, 10),
  ]);
  assert.deepEqual(days.map(({ date, entries: items, totals }) => ({
    date,
    ids: items.map(({ id }) => id),
    totals,
  })), [
    { date: '2026-12-20', ids: ['recent-1', 'recent-2'], totals: { calories: 800, protein: 40, carbs: 40, fat: 4 } },
    { date: '2026-12-19', ids: ['older'], totals: { calories: 500, protein: 25, carbs: 20, fat: 2 } },
  ]);
});

test('serving-based foods scale by servings while gram and milliliter foods scale per 100', () => {
  const meal = { id: 'meal', name: 'وجبة', calories: 835, protein: 23.6, carbs: 96.1, fat: 39.9, nutritionBasis: 'serving' };
  assert.deepEqual(macrosFor(meal, 1), { calories: 835, protein: 23.6, carbs: 96.1, fat: 39.9 });
  assert.deepEqual(macrosFor(meal, 0.5), { calories: 418, protein: 11.8, carbs: 48.1, fat: 20 });
  assert.deepEqual(macrosFor({ ...meal, nutritionBasis: '100ml' }, 400), {
    calories: 3340, protein: 94.4, carbs: 384.4, fat: 159.6,
  });
});
