import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fetchJson, searchFoods } from '../lib/foods.ts';

function mockProduct(overrides = {}) {
  return {
    product_name: 'Test Nutrition Drink',
    brands: 'Test Brand',
    quantity: '250 ml',
    serving_size: '250 ml',
    nutrition_data_per: '100ml',
    nutriments: {
      'energy-kcal_100g': 120,
      proteins_100g: 8,
      carbohydrates_100g: 10,
      fat_100g: 4,
      fiber_100g: 0,
    },
    ...overrides,
  };
}

async function withMockFetch(fetcher, action) {
  const original = globalThis.fetch;
  globalThis.fetch = fetcher;
  try {
    return await action();
  } finally {
    globalThis.fetch = original;
  }
}

test('Open Food Facts requests abort at the configured deadline with a localized error', async () => {
  await withMockFetch((_url, { signal }) => new Promise((_, reject) => {
    signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
  }), async () => {
    await assert.rejects(fetchJson('https://foods.example.test/search', 5), /انتهت مهلة البحث/);
  });
});

test('external cancellation aborts an in-flight product request distinctly from a timeout', async () => {
  const controller = new AbortController();
  await withMockFetch((_url, { signal }) => new Promise((_, reject) => {
    const abort = () => reject(new DOMException('Aborted', 'AbortError'));
    if (signal.aborted) abort();
    else signal.addEventListener('abort', abort, { once: true });
  }), async () => {
    const request = fetchJson('https://foods.example.test/cancel', 10_000, controller.signal);
    setTimeout(() => controller.abort(), 5);
    await assert.rejects(request, (error) => error?.name === 'AbortError');
  });
});

test('Saudi product search retries one transient connection failure', async () => {
  let calls = 0;
  await withMockFetch(async () => {
    calls += 1;
    if (calls === 1) throw new Error('temporary connection failure');
    return new Response(JSON.stringify({ products: [], count: 0, page: 1, page_size: 40 }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }, async () => {
    const result = await searchFoods('transient-retry-check-v10', 1, 'saudi');
    assert.equal(result.foods.length, 0);
    assert.equal(calls, 2);
  });
});

test('large calorie-to-macro mismatch lowers confidence without changing reported values', async () => {
  const inconsistent = mockProduct({
    product_name: 'Inconsistent Juice',
    nutriments: {
      'energy-kcal_100g': 500,
      proteins_100g: 1,
      carbohydrates_100g: 1,
      fat_100g: 0.5,
    },
  });
  await withMockFetch(async () => new Response(JSON.stringify({
    hits: [inconsistent], count: 1, page: 1, page_size: 40, is_count_exact: true,
  }), { status: 200, headers: { 'Content-Type': 'application/json' } }), async () => {
    const result = await searchFoods('inconsistent-juice-test', 1, 'global');
    assert.equal(result.foods[0].calories, 500);
    assert.equal(result.foods[0].nutritionConfidence, 'low');
    assert.match(result.foods[0].nutritionConfidenceReason, /لا تتوافق/);
  });
});

test('normalizes vitamin and mineral source values only when their units are known', async () => {
  const product = mockProduct({
    product_name: 'Micronutrient Label Test',
    nutriments: {
      'energy-kcal_100g': 120,
      proteins_100g: 8,
      carbohydrates_100g: 10,
      fat_100g: 4,
      iron_100g: 0.002,
      iron_unit: 'g',
      'vitamin-b12_100g': 0.003,
      'vitamin-b12_unit': 'mg',
      calcium_100g: 80,
      calcium_unit: 'mg',
      'vitamin-d_100g': 15,
      'vitamin-d_unit': 'µg',
    },
  });
  await withMockFetch(async () => new Response(JSON.stringify({
    hits: [product], count: 1, page: 1, page_size: 40, is_count_exact: true,
  }), { status: 200, headers: { 'Content-Type': 'application/json' } }), async () => {
    const result = await searchFoods('micronutrient-label-test', 1, 'global');
    assert.equal(result.foods[0].iron, 2);
    assert.equal(result.foods[0].vitaminB12, 3);
    assert.equal(result.foods[0].calcium, 80);
    assert.equal(result.foods[0].vitaminD, 15);
  });
});

test('normal rounding differences do not lower nutrition confidence', async () => {
  const plausible = mockProduct({ product_name: 'Plausible Drink' });
  await withMockFetch(async () => new Response(JSON.stringify({
    hits: [plausible], count: 1, page: 1, page_size: 40, is_count_exact: true,
  }), { status: 200, headers: { 'Content-Type': 'application/json' } }), async () => {
    const result = await searchFoods('plausible-drink-test', 1, 'global');
    assert.notEqual(result.foods[0].nutritionConfidence, 'low');
  });
});

test('products with the same name but different brands or package sizes get distinct stable ids', async () => {
  const products = [
    mockProduct({ brands: 'Brand One', quantity: '250 ml' }),
    mockProduct({ brands: 'Brand Two', quantity: '500 ml' }),
  ];
  await withMockFetch(async () => new Response(JSON.stringify({
    hits: products, count: 2, page: 1, page_size: 40, is_count_exact: true,
  }), { status: 200, headers: { 'Content-Type': 'application/json' } }), async () => {
    const first = await searchFoods('same-name-one', 1, 'global');
    const second = await searchFoods('same-name-two', 1, 'global');
    assert.notEqual(first.foods[0].id, first.foods[1].id);
    assert.equal(first.foods[0].id, second.foods[0].id);
  });
});
