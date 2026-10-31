import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculateMeal, explicitMealMass, parseMealRecipe, parseMealText } from '../src/lib/meal-estimation';

const resolve = (text: string) => {
  const parts = parseMealText(text);
  assert(parts, text);
  return calculateMeal(parts);
};
test('stable count portions support Arabic digits and ordinary foods', () => {
  for (const [text, grams] of [
    ['حبة بيض مسلوق', 50], ['٥ بيضات مسلوقة', 250],
    ['خمس بيضات مسلوقة', 250], ['حبة موز', 118], ['حبة تفاح', 182],
    ['حبة برتقال', 131], ['صحن أرز', 250], ['٥ معالق أرز', 75], ['كوب رز', 158],
    ['100 غرام سمك تونة', 100],
  ] as const) {
    const first = resolve(text);
    assert.equal(first.portionGrams, grams, text);
    assert.deepEqual(resolve(text), first);
    assert.match(first.sourceId, /USDA-FDC/);
  }
});
test('weighed foods preserve quantity, units and cooking state', () => {
  assert.equal(resolve('تفاح ١٥٠٫٥ غرام').portionGrams, 150.5);
  assert.equal(resolve('0.2 كيلو موز').portionGrams, 200);
  assert.equal(resolve('100 غرام رز').calories, 130);
  assert.equal(resolve('100g raw unenriched long grain white rice').calories, 365);
  assert.equal(resolve('100 غرام تونة بالزيت').calories, 198);
  assert.equal(explicitMealMass('100 غرام رز مع 150 غرام دجاج'), null);
});
test('mixed meal per100 values scale exactly once to component totals', () => {
  const mixed = resolve('100 غرام رز مع 150 غرام صدر دجاج');
  assert.equal(mixed.portionGrams, 250);
  assert.equal(mixed.calories, 151);
  assert.equal(mixed.calories * mixed.portionGrams / 100, 377.5);
  const oil = resolve('صحن رز مع ملعقة زيت زيتون');
  assert.equal(oil.portionGrams, 264);
  assert(Math.abs(oil.calories * 2.64 - (325 + 123.76)) < 0.001);
});
test('does not misresolve modifications, unknown ingredients, bad portions or unknown model IDs', () => {
  for (const text of ['عصير تفاح', 'تفاح مقلي', 'موز 100 مل', 'بيض مسلوق نيء', '-100 غرام موز', '0 غرام موز', '100 غرام رز مع طعام غير معروف']) {
    assert.equal(parseMealText(text), null, text);
  }
  for (const items of [
    [{ id: 'not-a-food', quantity: 1, unit: 'g' }],
    [{ id: '171688', quantity: -1, unit: 'g' }],
    [{ id: '171688', quantity: 1, unit: 'spoon' }],
    [{ id: '171688', quantity: 10001, unit: 'g' }],
  ]) assert.throws(() => calculateMeal(items as any));
  for (const value of [null, {}, { items: null }, { items: [{ id: '171688', quantity: null, unit: 'g' }] }]) {
    assert.throws(() => parseMealRecipe(value));
  }
});
