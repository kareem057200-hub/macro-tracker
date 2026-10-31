import { test } from 'node:test';
import assert from 'node:assert/strict';
import { referenceNutrition, referenceFoods, normalizeFoodText } from '../src/lib/reference-nutrition';
import { localizeApiResponse, requestLanguage } from '../src/lib/request-language';
import { validSubscriptions } from '../src/lib/subscriptions';
import { macrosFor } from '../../macro-tracker/lib/meal-draft';
import { fieldsFromAnalysis, nutritionMetaForSave } from '../../macro-tracker/lib/manual-food-analysis';
import { DiaryStore } from '../../macro-tracker/lib/diary-store';
import { parseDecimalInput } from '../../macro-tracker/lib/number-input';
import type { FoodProduct } from '../../macro-tracker/lib/foods';
import { AnalyzeFoodNutritionResponse } from '@workspace/api-zod';

test('every Arabic and English alias resolves uniquely to its documented reference', () => {
  const seen = new Set<string>();
  for (const food of referenceFoods) {
    for (const alias of food.aliases) {
      assert(!seen.has(normalizeFoodText(alias)), alias);
      seen.add(normalizeFoodText(alias));
      const result = referenceNutrition(alias)!;
      assert.equal(result.sourceId, `USDA-FDC-${food.id}`, alias);
      assert.equal(AnalyzeFoodNutritionResponse.safeParse(result).success, true);
      assert.equal(result.basis, '100g');
      assert.equal(result.confidence, 'medium');
      assert.match(result.notes, /الجزء المأكول/);
      assert.match(result.notes, /CC0/);
      assert.equal(result.calories, food.calories);
      assert.equal(result.protein, food.protein);
      assert.equal(result.carbs, food.carbs);
      assert.equal(result.fat, food.fat);
      for (const quantity of ['150 g', '١٥٠ غرام', '۱۵۰ جرام', '150.5 grams', '١٥٠٫٥ غ', '0.1505 kg']) {
        assert.deepEqual(referenceNutrition(`${alias} ${quantity}`), result);
        assert.deepEqual(referenceNutrition(`${quantity} ${alias}`), result);
      }
      for (let i = 0; i < 5; i++) assert.deepEqual(referenceNutrition(alias), result);
    }
    assert.equal(referenceNutrition(food.name)?.sourceId, `USDA-FDC-${food.id}`);
  }
});

test('English food presentation changes names and notes without changing sourced nutrition or diary identifiers', () => {
  const arabic = referenceNutrition('banana', 'ar')!;
  const english = referenceNutrition('banana', 'en')!;
  assert.equal(english.productName, 'Banana');
  assert.equal(english.sourceId, arabic.sourceId);
  assert.equal(english.sourceUrl, arabic.sourceUrl);
  assert.equal(english.calories, arabic.calories);
  assert.equal(english.protein, arabic.protein);
  assert.equal(english.carbs, arabic.carbs);
  assert.equal(english.fat, arabic.fat);
  assert.match(english.notes, /fixed USDA.*100 g edible portion/i);
  assert.doesNotMatch(english.notes, /[\u0600-\u06ff]/);
  assert.equal(localizeApiResponse({ error: 'تعذر إكمال الرد. حاول مرة أخرى.', productName: 'تمر هندي خاص' }, 'en').error, 'The response could not be completed. Try again.');
  assert.equal(localizeApiResponse({ error: 'تعذر إكمال الرد. حاول مرة أخرى.', productName: 'تمر هندي خاص' }, 'en').productName, 'تمر هندي خاص');
  assert.equal(requestLanguage({ get: () => 'en-GB,en;q=0.9' }), 'en');
  assert.equal(requestLanguage({ get: () => 'ar-SA,ar;q=0.9' }), 'ar');
  assert.equal(requestLanguage({ get: () => undefined }), 'ar');
});

test('preparation, skin and enrichment never silently collapse to another food', () => {
  for (const text of [
    'rice', 'ارز', 'دجاج', 'chicken breast', 'egg', 'بيض', 'بطاطس',
    'fried banana', 'banana bread', 'عصير برتقال محلى', 'عصير تفاح محلى', 'مانجو بالحليب',
    'cooked spinach', 'raw hard boiled egg', 'hard boiled egg raw',
    'fresh cooked enriched long grain white rice', 'رز كبسة', 'سلطة جزر',
    'تفاح بدون قشر', 'موز بالقشر', 'صدر دجاج مقلي', 'soft boiled egg',
    'بياض بيض مقلي', 'عصير تفاح محلى', 'orange juice with sugar',
    'roasted skinless boneless chicken breast with oil',
    'banana 0g', 'banana -5g', 'banana +5g', 'banana .5g',
    'banana 1.2.3g', 'banana 1,500g', 'banana 1e3g',
    'banana 100ml', 'banana 2 pieces', '100g banana 200g',
    'banana 100g apple', 'Brand banana', 'banana 10g 20g',
  ]) assert.equal(referenceNutrition(text), null, text);
  assert.equal(referenceNutrition('raw unenriched long grain white rice')?.calories, 365);
  assert.equal(referenceNutrition('cooked enriched long grain white rice')?.calories, 130);
  assert.equal(referenceNutrition('raw skinless boneless chicken breast')?.calories, 120);
  assert.equal(referenceNutrition('roasted skinless boneless chicken breast')?.calories, 165);
  assert.equal(referenceNutrition('بياض بيض 200 جرام')?.sourceId, 'USDA-FDC-172183');
  assert.equal(referenceNutrition('بياض بيض 200 جرام')?.calories, 52);
  assert.equal(referenceNutrition('كاسة عصير برتقال'), null);
  assert.equal(referenceNutrition('apple juice')?.sourceId, 'USDA-FDC-173933');
  assert.equal(referenceNutrition('عصير برتقال 100 غرام')?.calories, 45);
  assert.equal(referenceNutrition('  أَكَلْتُ   مَوْزَة  ١٥٠٫٥ غرام ')?.calories, 89);
});

test('decimal reference values scale once and saved diary snapshots survive reload and catalog edits', async () => {
  const result = referenceNutrition('موز ١٥٠٫٥ غرام')!;
  const fields = fieldsFromAnalysis(result, {
    name: '', brand: '', calories: '', protein: '', carbs: '', fat: '', basis: '100g',
  });
  const food = {
    id: result.sourceId, name: fields.name, brand: fields.brand, basis: fields.basis,
    calories: parseDecimalInput(fields.calories)!, protein: parseDecimalInput(fields.protein)!,
    carbs: parseDecimalInput(fields.carbs)!, fat: parseDecimalInput(fields.fat)!,
    ...nutritionMetaForSave(result, false),
  } as FoodProduct;
  const grams = parseDecimalInput('١٥٠٫٥')!;
  const totals = macrosFor(food, grams);
  assert.deepEqual(totals, { calories: 134, protein: 1.6, carbs: 34.3, fat: 0.5 });
  const entry = { id: 'reference-entry', food, grams, ...totals, date: '2026-10-27', meal: 'الفطور' };
  const empty = () => ({ entries: [], customFoods: [] });
  const values = new Map<string, string>();
  const disk = { getItem: async (key: string) => values.get(key) ?? null,
    setItem: async (key: string, value: string) => { values.set(key, value); } };
  const store = new DiaryStore('guest', disk, empty(), x => x as any, null, () => {});
  await store.load();
  store.update({ entries: [entry], customFoods: [food] });
  await store.persist();
  const expected = JSON.parse(JSON.stringify(entry));
  // Editing a custom catalog record must not recalculate saved historical meals.
  const reload = new DiaryStore('guest', disk, empty(), x => x as any, null, () => {});
  await reload.load();
  reload.update({ ...reload.current, customFoods: [{ ...food, calories: 999 }] });
  await reload.persist();
  const again = new DiaryStore('guest', disk, empty(), x => x as any, null, () => {});
  await again.load();
  assert.deepEqual(again.current.entries[0], expected);
  assert.equal(again.current.entries[0].food.nutritionConfidence, 'medium');
  assert.match(again.current.entries[0].food.nutritionConfidenceReason, /173944/);
});
test('reference values never change with repeated descriptions or Arabic digits', () => {
  for (let i = 0; i < 12; i++) {
    assert.deepEqual(referenceNutrition('خوخ 150 جرام'), referenceNutrition('خوخ ١٥٠ جرام'));
    assert.equal(referenceNutrition('خوخ 150 جرام')?.calories, 39);
    assert.equal(referenceNutrition('أكلت تفاحة 150 جرام')?.calories, 52);
    assert.equal(referenceNutrition('تفاح 300 جرام')?.calories, 52);
  }
});
test('plum and expanded common-food references resolve to fixed USDA values', () => {
  const plum = referenceNutrition('البرقوق 100 غرام')!;
  assert.equal(plum.sourceId, 'USDA-FDC-169949');
  assert.equal(plum.productName, 'برقوق طازج');
  assert.equal(plum.calories, 46);
  assert.equal(plum.fiber, 1.4);
  assert.equal(plum.sugar, 9.92);
  assert.equal(plum.sodium, 0);
  assert.equal(plum.potassium, 157);
  assert.equal(referenceNutrition('raw plums')?.sourceId, 'USDA-FDC-169949');
  assert.equal(referenceNutrition('كمثرى')?.sourceId, 'USDA-FDC-169118');
  assert.equal(referenceNutrition('حمص حب مسلوق')?.sourceId, 'USDA-FDC-173757');
  assert.equal(referenceNutrition('جبن فيتا')?.sourceId, 'USDA-FDC-173420');
  assert.equal(referenceNutrition('مشروم')?.sourceId, 'USDA-FDC-169251');
});
test('never mistakes modified foods, liquids or mixtures for raw reference food', () => {
  for (const text of ['خوخ 150 جرام 200 جرام', 'خوخ -150 جرام', 'عصير تفاح 150 مل', 'تفاح مقلي 150 جرام', 'خوخ 150 جرام وتفاح 100 جرام', 'تفاح بدون قشر 150 جرام', 'سلطة خضراء 160 جرام']) {
    assert.equal(referenceNutrition(text), null);
  }
});
test('server entitlement filtering separates sandbox, refunds, expiry, other products', () => {
  const good = { environment: 'production', gives_access: true, current_period_ends_at: 1000, entitlements: { items: [{ id: 'pro' }] } };
  assert.equal(validSubscriptions([good], 'pro', 'production', 500).length, 1);
  for (const change of [{ environment: 'sandbox' }, { gives_access: false }, { current_period_ends_at: 1 }, { pending_payment: true }, { entitlements: { items: [{ id: 'other' }] } }]) {
    assert.equal(validSubscriptions([{ ...good, ...change }], 'pro', 'production', 500).length, 0);
  }
});
