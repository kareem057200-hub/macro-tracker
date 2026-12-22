import test from 'node:test';
import assert from 'node:assert/strict';
import { confidentProductMatch } from '../lib/manual-food-analysis.ts';

const food = {
  id: 'labneh-1',
  name: 'لبنة قليلة الدسم',
  brand: 'بلدي فارمز',
  calories: 110,
  protein: 8,
  carbs: 6,
  fat: 5,
  nutritionBasis: '100g',
  nutritionConfidence: 'high',
  packageQuantity: '400 g',
};

test('matches the exact barcode before checking product name or package text', () => {
  const barcodeFood = { ...food, barcode: '5060811380604' };
  assert.deepEqual(confidentProductMatch([barcodeFood], {
    name: 'OCR returned another name',
    brand: 'Another brand',
    barcode: '5060811380604',
    packageSize: '400 g',
  }), { food: barcodeFood, needsPackageReview: false });
});

test('does not fill an exact barcode when both known package sizes differ', () => {
  const barcodeFood = { ...food, barcode: '5060811380604' };
  assert.equal(confidentProductMatch([barcodeFood], {
    name: 'Another OCR name',
    brand: 'Another brand',
    barcode: '5060811380604',
    packageSize: '1 kg',
  }), null);
});

test('an exact barcode and requested package select the matching size among conflicting variants', () => {
  const matching = { ...food, barcode: '5060811380604', packageQuantity: '425 ml' };
  const otherVariant = { ...food, barcode: '5060811380604', packageQuantity: '320 ml', carbs: 8 };
  assert.deepEqual(confidentProductMatch([matching, otherVariant], {
    name: 'Protein Milk',
    brand: 'Brand',
    barcode: '5060811380604',
    packageSize: '425 ml',
  }), { food: matching, needsPackageReview: false });
});

test('does not autofill when known package sizes differ', () => {
  assert.equal(confidentProductMatch([food], {
    name: 'لبنة قليلة الدسم 200 g',
    brand: 'بلدي فارمز',
  }), null);
});

test('fills when name, brand, and equivalent package sizes match', () => {
  assert.deepEqual(confidentProductMatch([food], {
    name: 'لبنة قليلة الدسم 400 غ',
    brand: 'بلدي فارمز',
    packageSize: '0.4 kg',
  }), { food, needsPackageReview: false });
});

test('fills an unknown-size match only with a review warning', () => {
  const unknownPackage = { ...food, packageQuantity: undefined };
  assert.deepEqual(confidentProductMatch([unknownPackage], {
    name: 'لبنة قليلة الدسم',
    brand: 'بلدي فارمز',
  }), { food: unknownPackage, needsPackageReview: true });
});

test('refuses unknown-size matches when any nutrition value conflicts', () => {
  const anotherVariant = { ...food, id: 'labneh-2', packageQuantity: '250 g', carbs: 9 };
  assert.equal(confidentProductMatch([food, anotherVariant], {
    name: 'لبنة قليلة الدسم',
    brand: 'بلدي فارمز',
  }), null);
});

test('requires exact product name and a matching brand', () => {
  assert.equal(confidentProductMatch([food], {
    name: 'لبنة كاملة الدسم',
    brand: 'بلدي فارمز',
  }), null);
  assert.equal(confidentProductMatch([food], {
    name: 'لبنة قليلة الدسم',
    brand: 'المراعي',
  }), null);
});
