import test from 'node:test';
import assert from 'node:assert/strict';
import { allRestaurantFoods, getFoodByBarcode, searchLocalSaudiDishes, searchRestaurantFoods } from '../lib/foods.ts';
import { officialSaudiFoods } from '../lib/official-saudi-foods.ts';
import { saudiRestaurantFoods } from '../lib/saudi-restaurants.ts';

test('finds Saudi dishes with Arabic spellings and everyday aliases offline', () => {
  const cases = [
    ['كبسه دجاج', 'SAUDI-SFCT-2026-CHICKEN-KABSA'],
    ['مظبي', 'SAUDI-USDA-ROASTED-CHICKEN-MADHBI'],
    ['رز بخاري', 'SAUDI-SFCT-2026-BUKHARI-CHICKEN'],
    ['شاورما', 'SAUDI-USDA-SHAWARMA-ESTIMATE'],
    ['تَمِيس', 'SAUDI-USDA-TAMEES-BREAD-PROXY'],
    ['بيض بالطماطم', 'SAUDI-RECIPE-SHAKSHUKA'],
    ['مصوب', 'SAUDI-FRONTIERS-2025-MASOUB'],
    ['عريكه', 'SAUDI-FRONTIERS-2025-AREEKA'],
    ['حمص بالطحينه', 'SAUDI-USDA-HUMMUS-ESTIMATE'],
    ['مطبق دجاج', 'SAUDI-SFCT-2026-CHICKEN-MUTABBAQ'],
    ['بابا غنوج', 'SAUDI-BAHRAIN-2025-MUTABAL'],
    ['tahini salad', 'SAUDI-ESTIMATE-TAHINI-SALAD'],
  ];

  for (const [query, expectedId] of cases) {
    assert.ok(
      searchLocalSaudiDishes(query).some((food) => food.id === expectedId),
      `expected "${query}" to find ${expectedId}`,
    );
  }
});

test('keeps every local dish sourced, adjustable, and visibly approximate', () => {
  const foods = searchLocalSaudiDishes('مندي');
  const mandi = foods.find((food) => food.id === 'SAUDI-FRONTIERS-2025-CHICKEN-MANDI');
  assert.ok(mandi);
  assert.equal(mandi.source, 'manual');
  assert.equal(mandi.nutritionIsApproximate, true);
  assert.equal(mandi.nutritionConfidence, 'low');
  assert.equal(mandi.nutritionComplete, true);
  assert.ok(mandi.sourceId);
  assert.match(mandi.sourceUrl, /^https:\/\//);
  assert.ok(mandi.servingOptions.some((option) => option.label === 'صحن متوسط'));
});

test('does not guess values absent from sources', () => {
  const foods = searchLocalSaudiDishes('بخاري');
  assert.ok(foods.length > 0);
  for (const food of foods) {
    assert.equal(food.fiber, undefined);
    assert.equal(food.nutritionConfidence, 'low');
    assert.match(food.nutritionConfidenceReason, /غير محدد/);
  }
});

test('official Saudi restaurant and grocery records preserve their exact source serving', () => {
  const bigMac = officialSaudiFoods.find((food) => food.id === 'official-mcdonalds-sa-big-mac');
  assert.ok(bigMac);
  assert.equal(bigMac.nutritionBasis, 'serving');
  assert.equal(bigMac.servingUnit, 'سندويتش');
  assert.equal(bigMac.serving, 'السندويتش كامل (225 غ)');
  assert.equal(bigMac.calories, 603);
  assert.match(bigMac.sourceUrl, /^https:\/\/www\.mcdonalds\.com\/sa\//);

  const milk = officialSaudiFoods.find((food) => food.id === 'official-almarai-protein-milk-vanilla-400ml');
  assert.ok(milk);
  assert.equal(milk.nutritionBasis, 'serving');
  assert.equal(milk.serving, 'العبوة كاملة (400 مل)');
  assert.equal(milk.calories, 288);
  assert.equal(milk.protein, 34);
  assert.equal(milk.packageQuantity, '400 مل');

  const fiveGuysFries = officialSaudiFoods.find((food) => food.id === 'official-fiveguys-little-fries');
  assert.ok(fiveGuysFries);
  assert.equal(fiveGuysFries.serving, 'الحصة كاملة (256 غ)');
  assert.deepEqual(
    { calories: fiveGuysFries.calories, protein: fiveGuysFries.protein, carbs: fiveGuysFries.carbs, fat: fiveGuysFries.fat },
    { calories: 694, protein: 10, carbs: 74, fat: 41 },
  );

  const pizzaSlice = officialSaudiFoods.find((food) => food.id === 'official-pizzahut-medium-pan-super-supreme-slice');
  assert.ok(pizzaSlice);
  assert.equal(pizzaSlice.servingUnit, 'شريحة');
  assert.equal(pizzaSlice.nutritionBasis, 'serving');
  assert.match(pizzaSlice.sourceUrl, /pizzahut-me\.com/);

  const pudding = officialSaudiFoods.find((food) => food.id === 'official-arla-protein-pudding-chocolate-200g');
  assert.ok(pudding);
  assert.equal(pudding.nutritionBasis, 'serving');
  assert.equal(pudding.serving, 'العبوة كاملة (200 غ)');
  assert.equal(pudding.protein, 20);
  assert.equal(pudding.nutritionIsApproximate, false);
  assert.equal(pudding.nutritionConfidence, 'high');
  assert.match(pudding.sourceUrl, /^https:\/\/mea\.arla\.com\//);

  assert.ok(searchRestaurantFoods('ماك تشيكن').some((food) => food.id === 'official-mcdonalds-sa-mcchicken'));
  assert.ok(searchLocalSaudiDishes('بودينغ أرلا شوكولاتة').some((food) => food.id === pudding.id));
  const nadaCoffee = searchLocalSaudiDishes('حليب ندى بروتين قهوة')
    .find((food) => food.id === 'official-nada-protein-coffee-milk-320ml');
  assert.ok(nadaCoffee);
  assert.equal(nadaCoffee.nutritionBasis, 'serving');
  assert.equal(nadaCoffee.serving, 'العبوة كاملة (320 مل)');
  assert.deepEqual(
    { calories: nadaCoffee.calories, protein: nadaCoffee.protein, carbs: nadaCoffee.carbs, fat: nadaCoffee.fat },
    { calories: 278.4, protein: 30.4, carbs: 32, fat: 0.16 },
  );
});

test('official manufacturer GTIN scans resolve to the complete whole-package label', async () => {
  const codes = [
    ['5711953195228', 'official-arla-protein-yoghurt-strawberry-150g'],
    ['5711953195235', 'official-arla-protein-yoghurt-blueberry-150g'],
    ['5711953195242', 'official-arla-protein-yoghurt-peach-passionfruit-150g'],
    ['4100290056124', 'official-arla-protein-pudding-chocolate-200g'],
    ['4100290056162', 'official-arla-protein-pudding-salted-caramel-200g'],
    ['5711953210129', 'official-arla-protein-pudding-creme-brulee-200g'],
    ['4100290056209', 'official-arla-protein-pudding-hazelnut-latte-200g'],
  ];
  for (const [barcode, expectedId] of codes) {
    assert.equal((await getFoodByBarcode(barcode))?.id, expectedId);
  }

  const food = await getFoodByBarcode('5711953195228');
  assert.ok(food);
  assert.equal(food.name, 'زبادي أرلا بروتين فراولة');
  assert.equal(food.nutritionBasis, 'serving');
  assert.equal(food.servingUnit, 'عبوة');
  assert.equal(food.packageQuantity, '150 غ');
  assert.deepEqual(
    { calories: food.calories, protein: food.protein, carbs: food.carbs, fat: food.fat },
    { calories: 99, protein: 15, carbs: 8.4, fat: 0.6 },
  );
});

test('loads the v10 restaurant catalog with honest source confidence and no fabricated macros', () => {
  assert.equal(saudiRestaurantFoods.length, 388);
  assert.equal(new Set(saudiRestaurantFoods.map((food) => food.id)).size, 388);
  assert.equal(allRestaurantFoods.length, 429);
  assert.equal(new Set(allRestaurantFoods.map((food) => food.id)).size, 429);
  assert.equal(searchRestaurantFoods('').length, 429);
  assert.equal(saudiRestaurantFoods.filter((food) => food.nutritionComplete !== false && food.nutritionConfidence === 'high').length, 10);
  assert.equal(saudiRestaurantFoods.filter((food) => food.nutritionComplete !== false && food.nutritionConfidence === 'medium').length, 327);
  assert.equal(saudiRestaurantFoods.filter((food) => food.nutritionComplete === false).length, 51);

  for (const food of saudiRestaurantFoods) {
    assert.ok(food.sourceId);
    assert.ok(food.serving);
    assert.equal(food.nutritionBasis, 'serving');
    assert.match(food.sourceUrl, /^(https:\/\/|http:\/\/dp\.dominos\.sa\/)/);
    assert.equal(typeof food.calories, 'number');

    if (food.nutritionComplete === false) {
      assert.equal(food.nutritionConfidence, 'low');
      assert.ok(food.missingNutrition.length > 0);
      assert.match(food.nutritionConfidenceReason, /^(مصدر ثانوي:|مصدر رسمي جزئي:)/);
      for (const [missingLabel, field] of [
        ['البروتين', 'protein'],
        ['الكربوهيدرات', 'carbs'],
        ['الدهون', 'fat'],
      ]) {
        if (food.missingNutrition.includes(missingLabel)) {
          assert.equal(food[field], undefined, `${food.id} must not store missing ${field} as zero`);
        } else {
          assert.equal(typeof food[field], 'number', `${food.id} should retain sourced ${field}`);
        }
      }
    } else if (food.nutritionConfidence === 'high') {
      assert.equal(food.nutritionIsApproximate, false);
      assert.match(food.nutritionConfidenceReason, /^مصدر رسمي:/);
    } else {
      assert.equal(food.nutritionConfidence, 'medium');
      assert.equal(food.nutritionIsApproximate, true);
      assert.match(food.nutritionConfidenceReason, /^مصدر ثانوي:/);
    }
  }

  const searchable = new Set(searchRestaurantFoods('مطاعم').map((food) => food.id));
  for (const food of saudiRestaurantFoods) {
    assert.ok(searchable.has(food.id), `${food.id} should be in the restaurant catalog`);
  }
  assert.ok(searchRestaurantFoods('دومينوز', "دومينوز بيتزا (Domino's)").length > 0);
  assert.ok(searchRestaurantFoods('البيك — بيج بيك').some((food) => food.id === 'albaik-big-baik-reg'));
  assert.ok(!searchLocalSaudiDishes('مطاعم').some((food) => food.id === 'albaik-big-baik-reg'));

  const dominoPizza = saudiRestaurantFoods.find((food) => food.id === 'dominos-sa-margherita-m');
  assert.ok(dominoPizza);
  assert.equal(dominoPizza.nutritionConfidence, 'high');
  assert.equal(dominoPizza.serving, 'بيتزا كاملة (6 قطع)');
  assert.deepEqual(
    { calories: dominoPizza.calories, protein: dominoPizza.protein, carbs: dominoPizza.carbs, fat: dominoPizza.fat },
    { calories: 1019, protein: 24, carbs: 162, fat: 31 },
  );

  const mamaNoura = saudiRestaurantFoods.find((food) => food.id === 'mn-chicken-shawarma-sandwich');
  assert.ok(mamaNoura);
  assert.equal(mamaNoura.nutritionComplete, false);
  assert.equal(mamaNoura.calories, 369);
  assert.equal(mamaNoura.protein, undefined);
  assert.match(mamaNoura.nutritionConfidenceReason, /^مصدر رسمي جزئي:/);
});
