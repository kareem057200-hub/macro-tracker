import test from 'node:test';
import assert from 'node:assert/strict';
import { orderedMealNames } from '../lib/ramadan-mode.ts';

test('Ramadan mode orders stored diary meal categories as iftar, snack, and suhoor', () => {
  assert.deepEqual(
    orderedMealNames(true),
    ['العشاء', 'الغداء', 'الفطور', 'وجبة خفيفة'],
  );
});

test('standard mode preserves the normal meal order and appends custom meals', () => {
  assert.deepEqual(
    orderedMealNames(false, ['قبل التمرين', 'الفطور']),
    ['الفطور', 'الغداء', 'العشاء', 'وجبة خفيفة', 'قبل التمرين'],
  );
});
