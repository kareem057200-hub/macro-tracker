import test from 'node:test';
import assert from 'node:assert/strict';
import { getFoodByBarcode, searchLocalSaudiDishes } from '../lib/foods.ts';
import { saudiMarketFoodByBarcode, saudiMarketProducts } from '../lib/saudi-market-products.ts';

test('imports all unique Saudi grocery catalog entries without filling unknown macros', () => {
  assert.equal(saudiMarketProducts.length, 174);
  assert.equal(saudiMarketProducts.filter((food) => food.nutritionComplete !== false).length, 122);
  assert.equal(saudiMarketProducts.filter((food) => food.nutritionComplete === false).length, 52);
  assert.equal(new Set(saudiMarketProducts.map((food) => food.id)).size, saudiMarketProducts.length);

  for (const food of saudiMarketProducts.filter((item) => item.nutritionComplete === false)) {
    assert.equal('calories' in food, false);
    assert.ok(food.missingNutrition.length > 0);
    assert.equal(food.nutritionConfidence, 'low');
  }
});

test('uses verified Saudi package nutrition and keeps serving bases explicit', () => {
  const food = (name) => saudiMarketProducts.find((item) => item.name === name);

  const grenadeBar = food('Grenade كيك عيد ميالد');
  assert.equal(grenadeBar?.barcode, '5060221204606');
  assert.equal(grenadeBar?.nutritionComplete, true);
  assert.equal(grenadeBar?.nutritionBasis, 'serving');
  assert.equal(grenadeBar?.calories, 218);
  assert.equal(grenadeBar?.protein, 21);
  assert.equal(grenadeBar?.carbs, 21);
  assert.equal(grenadeBar?.fat, 8.1);
  assert.equal(grenadeBar?.fiber, 4.5);
  assert.match(grenadeBar?.sourceUrl ?? '', /greenspotsa\.com/);

  const grenadeSpread = food('Grenade سبريد كراميل مملح');
  assert.equal(grenadeSpread?.barcode, '5060811380604');
  assert.equal(grenadeSpread?.nutritionBasis, '100g');
  assert.equal(grenadeSpread?.protein, 20);
  assert.equal(grenadeSpread?.carbs, 35);
  assert.equal(grenadeSpread?.fiber, 2.8);
  assert.equal(grenadeSpread?.sugar, 5.1);

  const fish = food('الكبير فيليه سمك بالبقسماط 330غ');
  assert.equal(fish?.nutritionComplete, true);
  assert.equal(fish?.calories, 184);
  assert.equal(fish?.protein, 16);
  assert.equal(fish?.fiber, 1.2);
  assert.equal(fish?.sodium, 538);

  const dariOneKilo = food('Dari صدور دجاج طرية 1 كغ');
  const dariTwoKilo = food('Dari صدور دجاج طرية 2 كغ');
  assert.equal(dariOneKilo?.nutritionComplete, false);
  assert.equal(dariTwoKilo?.nutritionComplete, false);
  assert.deepEqual(dariOneKilo?.missingNutrition, ['الكربوهيدرات']);
  assert.deepEqual(dariTwoKilo?.missingNutrition, ['الكربوهيدرات']);
  assert.notEqual(dariOneKilo?.sourceUrl, dariTwoKilo?.sourceUrl);
  assert.match(dariTwoKilo?.nutritionConfidenceReason ?? '', /أكد المستخدم/);

  const sauce = food('Freshly بافلو حار');
  assert.equal(sauce?.nutritionComplete, true);
  assert.equal(sauce?.nutritionBasis, 'serving');
  assert.equal(sauce?.calories, 4);
  assert.equal(sauce?.nutritionConfidence, 'medium');
  assert.match(sauce?.nutritionConfidenceReason ?? '', /محسوبة من الماكروز/);
  assert.equal(sauce?.sodium, 2800);

  const arlaDrink = food('Arla شيك بروتين فراولة وتوت 20غ');
  assert.equal(arlaDrink?.nutritionComplete, true);
  assert.equal(arlaDrink?.barcode, '5711953207129');
  assert.equal(arlaDrink?.nutritionBasis, '100ml');
  assert.equal(arlaDrink?.protein, 8);
  assert.equal(arlaDrink?.sugar, 3.5);
  assert.match(arlaDrink?.sourceUrl ?? '', /arla\.nl/);

  const nadaCoffee = food('ندى Power Milk قهوة 40غ');
  assert.equal(nadaCoffee?.nutritionComplete, true);
  assert.equal(nadaCoffee?.nutritionBasis, '100ml');
  assert.equal(nadaCoffee?.calories, 87);
  assert.equal(nadaCoffee?.protein, 9.5);
  assert.equal(nadaCoffee?.carbs, 10);
  assert.equal(nadaCoffee?.sugar, 10);
  assert.equal(nadaCoffee?.nutritionConfidence, 'medium');
  assert.match(nadaCoffee?.nutritionConfidenceReason ?? '', /الصفحة الرسمية المباشرة لا تعرض الطاقة/);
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
