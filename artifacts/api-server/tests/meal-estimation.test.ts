import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculateMeal, explicitMealMass, isUnresolvedJuice, parseMealRecipe, parseMealText, proteinPowderLabelEstimate } from '../src/lib/meal-estimation';
import { normalizeFoodText, referenceFoods, referenceNutrition } from '../src/lib/reference-nutrition';

const resolve = (text: string) => {
  const parts = parseMealText(text);
  assert(parts, text);
  return calculateMeal(parts);
};
test('every curated Arabic and English food alias maps uniquely to its USDA record', () => {
  const aliases = new Set<string>();
  for (const food of referenceFoods) {
    for (const alias of food.aliases) {
      const key = normalizeFoodText(alias);
      assert(!aliases.has(key), `duplicate alias: ${alias}`);
      aliases.add(key);
      const result = referenceNutrition(alias);
      assert.equal(result?.sourceId, `USDA-FDC-${food.id}`, alias);
      assert.equal(result?.calories, food.calories, alias);
      assert.equal(result?.protein, food.protein, alias);
      assert.equal(result?.carbs, food.carbs, alias);
      assert.equal(result?.fat, food.fat, alias);
    }
  }
});
test('stable count portions support Arabic digits and ordinary foods', () => {
  for (const [text, grams] of [
    ['حبة بيض مسلوق', 50], ['٥ بيضات مسلوقة', 250],
    ['خمس بيضات مسلوقة', 250], ['حبة موز', 118], ['حبة تفاح', 182],
    ['حبة برتقال', 131], ['صحن أرز', 250], ['٥ معالق أرز', 75], ['كوب رز', 158],
    ['100 غرام سمك تونة', 100],
    ['حبة برقوق', 66], ['حبة كيوي', 69], ['حبة كمثرى', 178],
    ['قطعة بطيخ', 286], ['كوب حب رمان', 87],
    ['بياض بيض 200 جرام', 200], ['حبة بياض بيض', 33],
    ['كاسة عصير برتقال', 248], ['كوب من عصير تفاح', 248],
    ['glass of orange juice', 248],
    ['كوب حليب كامل الدسم', 244], ['حبة فراولة', 12],
    ['طماطم', 123], ['كوب خيار', 104],
    ['تمرة مجدول', 24], ['كوب شوفان', 81],
    ['10 جرام كاكاو باودر', 10], ['ملعقة كاكاو بودرة', 5.4],
    ['سكوب بروتين بودرة', 32], ['مكيال واي بروتين', 32],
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
  assert.equal(resolve('بياض بيض 200 جرام').calories, 52);
  assert.equal(resolve('بياض بيض 200 جرام').sourceId, 'USDA-FDC-172183');
  assert.equal(resolve('البرقوق 100 غرام').sourceId, 'USDA-FDC-169949');
  assert.equal(resolve('كاسة عصير برتقال').calories, 45);
  assert.equal(resolve('10 جرام كاكاو باودر').sourceId, 'USDA-FDC-169593');
  assert.equal(resolve('10 جرام كاكاو باودر').calories, 228);
  assert.equal(resolve('10 جرام كاكاو باودر').calories * 0.1, 22.8);
  assert.equal(resolve('سكوب بروتين بودرة').sourceId, 'USDA-FDC-173180');
  assert.equal(resolve('سكوب بروتين بودرة').portionGrams, 32);
  assert.match(resolve('كاسة عصير برتقال').notes, /USDA/);
  assert.equal(explicitMealMass('100 غرام رز مع 150 غرام دجاج'), null);
});
test('complete protein scoop label is parsed without inventing its macros', () => {
  const result = proteinPowderLabelEstimate('سكوب بروتين 27 جرام بروتين زيرو كارب زيرو دهون');
  assert(result);
  assert.equal(result.portionGrams, 32);
  assert.equal(result.protein * 0.32, 27);
  assert.equal(result.calories * 0.32, 108);
  assert.equal(result.carbs, 0);
  assert.equal(result.fat, 0);
  assert.equal(result.sourceId, 'USDA-FDC-173180');
  assert.match(result.notes, /قيم أدخلها المستخدم/);
  assert.equal(proteinPowderLabelEstimate('سكوب بروتين 27 جرام بروتين'), null);
});
test('mixed meal per100 values scale exactly once to component totals', () => {
  const mixed = resolve('100 غرام رز مع 150 غرام صدر دجاج');
  assert.equal(mixed.portionGrams, 250);
  assert.equal(mixed.calories, 151);
  assert.equal(mixed.calories * mixed.portionGrams / 100, 377.5);
  assert.equal(mixed.fiber, 0.16);
  assert.equal(mixed.sugar, 0.02);
  assert.equal(mixed.sodium, 44.8);
  assert.equal(mixed.potassium, 167.6);
  const oil = resolve('صحن رز مع ملعقة زيت زيتون');
  assert.equal(oil.portionGrams, 264);
  assert(Math.abs(oil.calories * 2.64 - (325 + 123.76)) < 0.001);
});
test('does not misresolve modifications, unknown ingredients, bad portions or unknown model IDs', () => {
  for (const text of ['عصير تفاح محلى', 'تفاح مقلي', 'موز 100 مل', 'بيض مسلوق نيء', '-100 غرام موز', '0 غرام موز', '100 غرام رز مع طعام غير معروف']) {
    assert.equal(parseMealText(text), null, text);
  }
  assert.equal(isUnresolvedJuice('كاسة عصير'), true);
  assert.equal(isUnresolvedJuice('glass of juice'), true);
  assert.equal(isUnresolvedJuice('كاسة عصير برتقال'), false);
  assert.equal(isUnresolvedJuice('cup of apple juice'), false);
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
