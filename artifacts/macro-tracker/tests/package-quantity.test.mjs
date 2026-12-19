import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultConsumedAmount, parsePackageQuantity } from '../lib/package-quantity.ts';

test('parses clear package weights and volumes', () => {
  assert.deepEqual(parsePackageQuantity('170 g'), { amount: 170, unit: 'g' });
  assert.deepEqual(parsePackageQuantity('1.5 kg'), { amount: 1500, unit: 'g' });
  assert.deepEqual(parsePackageQuantity('500 ml'), { amount: 500, unit: 'ml' });
  assert.deepEqual(parsePackageQuantity('0.5 L'), { amount: 500, unit: 'ml' });
});

test('parses Arabic digits and units', () => {
  assert.deepEqual(parsePackageQuantity('١٧٠ غ'), { amount: 170, unit: 'g' });
  assert.deepEqual(parsePackageQuantity('٢٥٠ مل'), { amount: 250, unit: 'ml' });
});

test('parses pounds, ounces, and decimal commas', () => {
  assert.deepEqual(parsePackageQuantity('1,5 L'), { amount: 1500, unit: 'ml' });
  assert.deepEqual(parsePackageQuantity('1,5 kg'), { amount: 1500, unit: 'g' });
  assert.deepEqual(parsePackageQuantity('1 oz'), { amount: 28.35, unit: 'g' });
  assert.deepEqual(parsePackageQuantity('1 lb'), { amount: 453.59, unit: 'g' });
  assert.deepEqual(parsePackageQuantity('8 fl oz'), { amount: 236.59, unit: 'ml' });
});

test('does not guess unclear or multipack amounts', () => {
  for (const value of [undefined, '', '4 x 125 g', 'family pack', '0 g', '20 kg', '1,2,3 kg']) {
    assert.equal(parsePackageQuantity(value), null, String(value));
  }
});

test('prefills only when package and nutrition units match', () => {
  assert.equal(defaultConsumedAmount('170 g', '100g'), '170');
  assert.equal(defaultConsumedAmount('500 ml', '100ml'), '500');
  assert.equal(defaultConsumedAmount('500 ml', '100g'), '');
  assert.equal(defaultConsumedAmount(undefined, '100g'), '');
});
