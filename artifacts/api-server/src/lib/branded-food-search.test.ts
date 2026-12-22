import test from 'node:test';
import assert from 'node:assert/strict';
import { lookupBrandedFood } from './branded-food-search';

const reply = (data: unknown, sources = true) => (async () => new Response(JSON.stringify({ candidates: [{
  content: { parts: [{ text: JSON.stringify(data) }] },
  groundingMetadata: { groundingChunks: sources ? [{ web: { uri: 'https://example.com/menu', title: 'Menu' } }] : [] },
}] }))) as typeof fetch;
const item = { brand: 'Barns', name: 'iced latte', quantity: 2 };
const good = { found: true, servingGrams: 300, calories: 180, protein: 9, carbs: 15, fat: 9 };

test('grounded result is converted per 100 g; ungrounded or implausible results are rejected', async () => {
  process.env.GEMINI_API_KEY = 'test';
  const found = await lookupBrandedFood(item, 'ar', undefined, reply(good));
  assert.equal(found?.calories, 60);
  assert.equal(found?.portionGrams, 600);
  assert.equal(await lookupBrandedFood(item, 'ar', undefined, reply(good, false)), null);
  assert.equal(await lookupBrandedFood(item, 'ar', undefined, reply({ ...good, calories: 900 })), null);
  assert.equal(await lookupBrandedFood(item, 'ar', undefined, reply(good, false)), null);
});
