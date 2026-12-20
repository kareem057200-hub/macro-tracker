import test from 'node:test';
import assert from 'node:assert/strict';
import { foodMatchesAllergies } from '../lib/allergy-filter.ts';

test('filters obvious allergen names without treating missing information as safe', () => {
  assert.equal(foodMatchesAllergies('خبز قمح كامل', ['wheat']), true);
  assert.equal(foodMatchesAllergies('Greek yogurt', ['dairy']), true);
  assert.equal(foodMatchesAllergies('Almond flour', ['nuts']), true);
  assert.equal(foodMatchesAllergies('صدر دجاج مشوي', ['nuts']), false);
  assert.equal(foodMatchesAllergies('', ['gluten']), false);
});
