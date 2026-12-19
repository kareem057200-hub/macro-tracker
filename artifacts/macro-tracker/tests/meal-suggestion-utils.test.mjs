import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groupEntriesByMeal, suggestedPortionGrams } from '../lib/meal-suggestion-utils.ts';

test('never creates a food suggestion when no calorie budget remains', () => {
  assert.equal(suggestedPortionGrams(884, 100, 0, 0), null);
});

test('caps oil portions at a small condiment amount and omits amounts below its minimum', () => {
  assert.equal(suggestedPortionGrams(884, 100, 0, 250), 20);
  assert.equal(suggestedPortionGrams(884, 100, 0, 10), null);
});

test('uses smaller portions for dense foods and normal portions for ordinary foods', () => {
  assert.equal(suggestedPortionGrams(600, 50, 20, 300), 50);
  assert.equal(suggestedPortionGrams(165, 4, 0, 300), 180);
});

test('meal names containing the old delimiter remain intact and do not merge', () => {
  const groups = groupEntriesByMeal([
    { date: '2026-12-19', meal: 'وجبة::متأخرة', id: 'a' },
    { date: '2026-12-19', meal: 'وجبة', id: 'b' },
    { date: '2026-12-18', meal: 'خارج النطاق', id: 'c' },
  ], '2026-12-19', '2026-12-19');
  assert.equal(groups.length, 2);
  assert.equal(groups[0].name, 'وجبة::متأخرة');
  assert.deepEqual(groups[0].entries.map((entry) => entry.id), ['a']);
});
