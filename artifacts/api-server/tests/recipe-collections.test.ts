import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { eq, inArray } from 'drizzle-orm';
import { db, pool, recipeCollectionsTable } from '@workspace/db';
import router from '../src/routes/recipe-collections';
import { ensureRecipeCollectionsTable } from '../src/lib/recipe-collection-schema';
import { sanitizeSharedRecipe } from '../src/lib/shared-recipes';

const recipe = {
  id: 'recipe-1', name: 'وصفة اختبار صناعية', privateOwner: 'must-not-leak', calories: 9999,
  recipe: {
    servings: 4, yieldGrams: 250, notes: 'مكونات اختبار فقط',
    ingredients: [
      { id: 'one', amount: 200, food: { id: 'milk', name: 'حليب اختبار', brand: '', source: 'manual', nutritionBasis: '100ml', calories: 60, protein: 3, carbs: 5, fat: 3, email: 'must-not-leak' } },
      { id: 'two', amount: 100, food: { id: 'flour', name: 'دقيق اختبار', brand: '', source: 'manual', nutritionBasis: '100g', calories: 360, protein: 10, carbs: 75, fat: 2 } },
    ],
  },
};
test('public recipe sanitizer uses ingredient values, strips unrelated fields, and rejects invalid inputs', () => {
  const clean = sanitizeSharedRecipe(recipe) as any;
  assert.equal(clean.calories, 192);
  assert.equal(clean.privateOwner, undefined);
  assert.equal(clean.recipe.ingredients[0].food.email, undefined);
  assert.throws(() => sanitizeSharedRecipe({ ...recipe, recipe: { ...recipe.recipe, yieldGrams: 0 } }));
  assert.throws(() => sanitizeSharedRecipe({ ...recipe, recipe: { ...recipe.recipe, ingredients: [{ ...recipe.recipe.ingredients[0], amount: -1 }] } }));
});

test('real development database: publish/update/code collision/isolation/revocation through HTTP routes', async () => {
  await ensureRecipeCollectionsTable();
  const suffix = randomUUID().slice(0, 8).toUpperCase();
  const ownerA = `recipe-test-A-${suffix}`, ownerB = `recipe-test-B-${suffix}`;
  const code = `T${suffix}`, code2 = `U${suffix}`;
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => { (req as any).log = { warn() {} }; next(); });
  app.use(router);
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address() as { port: number };
  const request = async (method: string, path: string, owner?: string, body?: unknown) => {
    const res = await fetch(`http://127.0.0.1:${address.port}${path}`, {
      method, headers: { 'Content-Type': 'application/json', ...(owner ? { 'x-test-owner': owner } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    return { status: res.status, data: await res.json() as any, cache: res.headers.get('cache-control') };
  };
  const input = { code, title: 'مجموعة اختبار صناعية', recipes: [recipe], publicConsent: true };
  try {
    assert.equal((await request('PUT', '/account/recipe-collection', undefined, input)).status, 401);
    assert.equal((await request('PUT', '/account/recipe-collection', ownerA, { ...input, publicConsent: false })).status, 400);
    assert.equal((await request('PUT', '/account/recipe-collection', ownerA, input)).status, 200);
    const publicRead = await request('GET', `/recipe-collections/${code.toLowerCase()}`);
    assert.equal(publicRead.status, 200);
    assert.match(publicRead.cache!, /no-store/);
    assert.equal(publicRead.data.ownerId, undefined);
    assert.equal(publicRead.data.recipes[0].calories, 192);
    assert.equal((await request('GET', '/account/recipe-collection', ownerB)).data, null);
    assert.equal((await request('PUT', '/account/recipe-collection', ownerB, input)).status, 409);
    assert.equal((await request('DELETE', '/account/recipe-collection', ownerB)).status, 200);
    assert.equal((await request('GET', `/recipe-collections/${code}`)).status, 200);
    assert.equal((await request('PUT', '/account/recipe-collection', ownerA, { ...input, code: code2, title: 'محدثة' })).status, 200);
    assert.equal((await request('GET', `/recipe-collections/${code}`)).status, 404);
    assert.equal((await request('GET', `/recipe-collections/${code2}`)).data.title, 'محدثة');
    assert.equal((await request('DELETE', '/account/recipe-collection', ownerA)).status, 200);
    assert.equal((await request('GET', `/recipe-collections/${code2}`)).status, 404);
    const [row] = await db.select().from(recipeCollectionsTable).where(eq(recipeCollectionsTable.ownerId, ownerA));
    assert.equal(row, undefined);
  } finally {
    await db.delete(recipeCollectionsTable).where(inArray(recipeCollectionsTable.ownerId, [ownerA, ownerB]));
    await new Promise<void>(resolve => server.close(() => resolve()));
    await pool.end();
  }
});
