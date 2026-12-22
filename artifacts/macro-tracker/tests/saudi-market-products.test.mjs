import test from 'node:test';
import assert from 'node:assert/strict';
import { getFoodByBarcode, searchLocalSaudiDishes } from '../lib/foods.ts';
import { saudiMarketFoodByBarcode, saudiMarketProducts } from '../lib/saudi-market-products.ts';

test('imports all unique Saudi grocery catalog entries without filling unknown macros', () => {
  assert.equal(saudiMarketProducts.length, 173);
  assert.equal(saudiMarketProducts.filter((food) => food.nutritionComplete !== false).length, 116);
  assert.equal(saudiMarketProducts.filter((food) => food.nutritionComplete === false).length, 57);
  assert.equal(new Set(saudiMarketProducts.map((food) => food.id)).size, saudiMarketProducts.length);

  for (const food of saudiMarketProducts.filter((item) => item.nutritionComplete === false)) {
    assert.equal('calories' in food, false);
    assert.ok(food.missingNutrition.length > 0);
    assert.equal(food.nutritionConfidence, 'low');
  }
});

test('uses official manufacturer tables and identifies derived calories', () => {
  const officialFood = (name) => saudiMarketProducts.find((food) => food.name === name);
  const fullFatYogurt = officialFood('المراعي كامل الدسم');
  assert.equal(fullFatYogurt?.nutritionComplete, true);
  assert.equal(fullFatYogurt?.calories, 120);
  assert.equal(fullFatYogurt?.protein, 7);
  assert.equal(fullFatYogurt?.carbs, 11);
  assert.equal(fullFatYogurt?.fat, 6);
  assert.match(fullFatYogurt?.sourceUrl ?? '', /almarai\.com/);

  const lactoseFreeMilk = officialFood('المراعي خالي اللاكتوز');
  assert.equal(lactoseFreeMilk?.nutritionComplete, true);
  assert.equal(lactoseFreeMilk?.nutritionBasis, 'serving');
  assert.equal(lactoseFreeMilk?.calories, 153);
  assert.equal(lactoseFreeMilk?.protein, 8);

  const derivedCalories = officialFood('ندى Greek توت مشكل 16غ');
  assert.equal(derivedCalories?.nutritionComplete, true);
  assert.equal(derivedCalories?.calories, 100);
  assert.equal(derivedCalories?.nutritionConfidence, 'medium');
  assert.match(derivedCalories?.nutritionConfidenceReason ?? '', /محسوبة من الماكروز/);
});

test('keeps serving and per-100g bases distinct for imported products', () => {
  const burgerBun = searchLocalSaudiDishes('لوزين برجر بالسمسم')
    .find((food) => food.nutritionComplete !== false);
  assert.ok(burgerBun);
  assert.equal(burgerBun.nutritionBasis, 'serving');
  assert.equal(burgerBun.servingUnit, 'حبة');
  assert.equal(burgerBun.calories, 177);
  assert.equal(burgerBun.protein, 8);

  const oats = searchLocalSaudiDishes('Quaker شوفان أبيض')
    .find((food) => food.nutritionComplete !== false);
  assert.ok(oats);
  assert.equal(oats.nutritionBasis, '100g');
  assert.equal(oats.calories, 392);
});

test('looks up every listed barcode alias before calling Open Food Facts', async () => {
  const food = await getFoodByBarcode('6281007033053');
  assert.ok(food);
  assert.equal(food.name, 'المراعي شرائح قليلة الدسم');
  assert.equal(food.barcode, '6281007033053');
  assert.equal(saudiMarketFoodByBarcode.get('6281007184489')?.id, food.id);
});

test('maps the documented duplicate Nada Greek plain product to one searchable entry', () => {
  const results = searchLocalSaudiDishes('ندى Greek سادة 16غ');
  assert.equal(results.filter((food) => food.name.includes('Greek سادة')).length, 1);
  assert.equal(results[0]?.name, 'ندى Greek سادة 0%');
});
