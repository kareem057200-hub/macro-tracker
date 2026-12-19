import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  isBarcodeSearchQuery,
  matchesLocalFoodSearch,
  normalizeBarcodeDigits,
  normalizeFoodSearchText,
} from '../lib/food-search-normalization.ts';

test('Arabic food search ignores hamza, tashkeel and taa marbuta differences', () => {
  assert.equal(normalizeFoodSearchText('أَرُزٌ ة'), 'ارز ه');
  assert.equal(matchesLocalFoodSearch('الحليب', { name: 'حليب', brand: 'المراعي' }), true);
  assert.equal(matchesLocalFoodSearch('أَلْأُرُز', { name: 'الأرز', brand: '' }), true);
  assert.equal(matchesLocalFoodSearch('زباديه', { name: 'زبادية', brand: '' }), true);
  assert.equal(matchesLocalFoodSearch('مندي', { name: 'فول مدمس بقليل من الزيت', brand: 'أطباق خليجية' }), false);
});

test('Arabic and Persian barcode digits are searched as numeric barcodes', () => {
  const barcode = '6281234567890';
  assert.equal(normalizeBarcodeDigits('٦٢٨١٢٣٤٥٦٧٨٩٠'), barcode);
  assert.equal(isBarcodeSearchQuery('٦٢٨١ ٢٣٤٥ ٦٧٨٩٠'), true);
  assert.equal(matchesLocalFoodSearch('٦٢٨١٢٣٤٥٦٧٨٩٠', {
    name: 'منتج تجريبي',
    brand: '',
    barcode,
  }), true);
  assert.equal(isBarcodeSearchQuery('منتج ٦٢٨١٢٣٤٥٦٧٨٩٠'), false);
});
