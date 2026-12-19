import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeFoodDisplayName,
  saveFoodNameAlias,
  withSavedFoodName,
} from '../lib/food-name-alias.ts';

const food = {
  id: 'off-1001',
  barcode: '1001',
  name: 'Original snack',
  brand: 'Brand',
  calories: 420,
  protein: 8,
  carbs: 65,
  fat: 14,
  source: 'Open Food Facts',
};

test('normalizes and validates saved food names', () => {
  assert.equal(normalizeFoodDisplayName('  رقائق   الشوفان  '), 'رقائق الشوفان');
  assert.equal(normalizeFoodDisplayName('  '), null);
  assert.equal(normalizeFoodDisplayName('x'.repeat(121)), null);
  assert.equal(normalizeFoodDisplayName('صنف\u0000مخفي'), null);
});

test('saves a personal alias without changing nutrition or previous snapshots', () => {
  const customFoods = [];
  const productLibrary = [{ ...food }];
  const editedDiarySnapshot = { ...food, calories: 900 };
  const alias = saveFoodNameAlias(editedDiarySnapshot, 'شوفان مقرمش', customFoods, productLibrary);

  assert.equal(alias.customFoods[0].name, 'شوفان مقرمش');
  assert.equal(alias.customFoods[0].calories, 420);
  assert.equal(alias.productLibrary[0].name, 'شوفان مقرمش');
  assert.equal(food.name, 'Original snack');
  assert.deepEqual(customFoods, []);
  assert.equal(productLibrary[0].name, 'Original snack');
});

test('applies a saved alias to later results sharing its barcode', () => {
  const alias = { ...food, name: 'شوفان مقرمش' };
  const latestCatalogResult = { ...food, id: 'off-new-id', name: 'Catalog name' };
  assert.equal(withSavedFoodName(latestCatalogResult, [alias]).name, 'شوفان مقرمش');
  assert.equal(withSavedFoodName(latestCatalogResult, []).name, 'Catalog name');
});
