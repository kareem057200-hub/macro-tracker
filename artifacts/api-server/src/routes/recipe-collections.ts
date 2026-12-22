import { Router } from 'express';
import { getAuth } from '@clerk/express';
import { eq } from 'drizzle-orm';
import { db, recipeCollectionsTable } from '@workspace/db';
import { PublishRecipeCollectionBody, GetRecipeCollectionResponse } from '@workspace/api-zod';
import { sanitizeCollectionRecipes } from '../lib/shared-recipes';
import { localizeJsonResponses } from '../lib/request-language';

const router = Router();
localizeJsonResponses(router);
const publicSelect = {
  code: recipeCollectionsTable.code, title: recipeCollectionsTable.title,
  recipes: recipeCollectionsTable.recipes, updatedAt: recipeCollectionsTable.updatedAt,
};
const limits = new Map<string, { count: number; reset: number }>();
router.use(['/recipe-collections', '/account/recipe-collection'], (req, res, next) => {
  res.setHeader('Cache-Control', 'private, no-store');
  const key = req.ip ?? 'unknown';
  const now = Date.now();
  let limit = limits.get(key);
  if (!limit || limit.reset <= now) {
    if (limits.size > 5000) limits.delete(limits.keys().next().value!);
    limit = { count: 0, reset: now + 60000 };
    limits.set(key, limit);
  }
  if (++limit.count > 60) { res.status(429).json({ error: 'طلبات كثيرة. انتظر دقيقة ثم حاول.' }); return; }
  next();
});
function response(row: typeof recipeCollectionsTable.$inferSelect | {
  code: string; title: string; recipes: Record<string, unknown>[]; updatedAt: Date;
}) {
  return GetRecipeCollectionResponse.parse({ code: row.code, title: row.title, recipes: row.recipes, updatedAt: row.updatedAt.toISOString() });
}
router.get('/recipe-collections/:code', async (req, res) => {
  const code = req.params.code.trim().toUpperCase();
  if (!/^[A-Z0-9-]{2,20}$/.test(code)) { res.status(400).json({ error: 'الكود من حرفين إلى 20 حرفًا أو رقمًا.' }); return; }
  try {
    const [row] = await db.select(publicSelect).from(recipeCollectionsTable).where(eq(recipeCollectionsTable.code, code)).limit(1);
    if (!row) { res.status(404).json({ error: 'لا توجد وصفات منشورة بهذا الكود.' }); return; }
    res.json(response(row));
  } catch {
    req.log.warn({ category: 'recipe-lookup' }, 'Recipe collection unavailable');
    res.status(503).json({ error: 'تعذر تحميل الوصفات الآن.' });
  }
});
router.get('/account/recipe-collection', async (req, res) => {
  const ownerId = getAuth(req).userId;
  if (!ownerId) { res.status(401).json({ error: 'سجّل الدخول لإدارة كود وصفاتك.' }); return; }
  try {
    const [row] = await db.select(publicSelect).from(recipeCollectionsTable).where(eq(recipeCollectionsTable.ownerId, ownerId)).limit(1);
    res.json(row ? response(row) : null);
  } catch { res.status(503).json({ error: 'تعذر تحميل مجموعة وصفاتك.' }); }
});
router.put('/account/recipe-collection', async (req, res) => {
  const ownerId = getAuth(req).userId;
  if (!ownerId) { res.status(401).json({ error: 'سجّل الدخول لنشر وصفاتك.' }); return; }
  const body = PublishRecipeCollectionBody.safeParse(req.body);
  if (!body.success || !body.data.title.trim()) { res.status(400).json({ error: 'تحقق من الكود والعنوان ووافق على النشر العام.' }); return; }
  let recipes: Record<string, unknown>[];
  try { recipes = sanitizeCollectionRecipes(body.data.recipes); }
  catch (error) { res.status(400).json({ error: error instanceof Error ? error.message : 'بيانات الوصفات غير صالحة.' }); return; }
  try {
    const value = { ownerId, code: body.data.code.toUpperCase(), title: body.data.title.trim(), recipes, updatedAt: new Date() };
    const [row] = await db.insert(recipeCollectionsTable).values(value).onConflictDoUpdate({
      target: recipeCollectionsTable.ownerId,
      set: { code: value.code, title: value.title, recipes, updatedAt: value.updatedAt },
    }).returning();
    res.json(response(row));
  } catch (error) {
    const value = error as { code?: string; cause?: { code?: string } };
    if (value.code === '23505' || value.cause?.code === '23505') {
      res.status(409).json({ error: 'هذا الكود مستخدم. اختر كودًا آخر.' }); return;
    }
    req.log.warn({ category: 'recipe-publish' }, 'Recipe collection publish failed');
    res.status(503).json({ error: 'لم تُنشر الوصفات. حاول مرة أخرى.' });
  }
});
router.delete('/account/recipe-collection', async (req, res) => {
  const ownerId = getAuth(req).userId;
  if (!ownerId) { res.status(401).json({ error: 'سجّل الدخول لإلغاء النشر.' }); return; }
  try {
    await db.delete(recipeCollectionsTable).where(eq(recipeCollectionsTable.ownerId, ownerId));
    res.json({ deleted: true });
  } catch { res.status(503).json({ error: 'تعذر إلغاء النشر. حاول مرة أخرى.' }); }
});

const escapeHtml = (value: unknown) =>
  String(value ?? '').replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);

type PublicRecipe = {
  name?: string;
  recipe?: {
    servings?: number;
    ingredients?: Array<{ amount: number; food: Record<string, number> & { name?: string } }>;
  };
};

/** Public page for a collection the owner explicitly chose to publish. */
router.get('/u/:code', async (req, res): Promise<void> => {
  const code = req.params.code.trim().toUpperCase();
  if (!/^[A-Z0-9-]{2,20}$/.test(code)) {
    res.status(404).type('html').send('<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><title>ماكروز</title><h1>الحساب غير موجود</h1></html>');
    return;
  }
  const [row] = await db.select(publicSelect)
    .from(recipeCollectionsTable)
    .where(eq(recipeCollectionsTable.code, code))
    .limit(1);
  const cards = ((row?.recipes ?? []) as PublicRecipe[]).map((item) => {
    const ingredients = item.recipe?.ingredients ?? [];
    const servings = Number.isFinite(item.recipe?.servings) && (item.recipe?.servings ?? 0) > 0
      ? item.recipe!.servings!
      : 1;
    const perServing = (key: string) => Math.round(
      ingredients.reduce((sum, ingredient) =>
        sum + (Number.isFinite(ingredient.food[key]) ? ingredient.food[key] : 0) * ingredient.amount / 100, 0,
      ) / servings,
    );
    return `<article><h2>${escapeHtml(item.name)}</h2><p><b>${perServing('calories')}</b> سعرة للحصة</p>`
      + `<p>بروتين ${perServing('protein')} · كربوهيدرات ${perServing('carbs')} · دهون ${perServing('fat')}</p>`
      + `<ul>${ingredients.map((ingredient) => `<li>${escapeHtml(ingredient.food.name)} (${escapeHtml(ingredient.amount)})</li>`).join('')}</ul></article>`;
  }).join('');
  const title = escapeHtml(row?.title ?? 'ماكروز');
  const content = row
    ? `<h1>${title}</h1><p>${row.recipes.length} وصفة · للاستيراد في ماكروز استخدم الرمز <strong>${escapeHtml(row.code)}</strong></p>${cards}`
    : '<h1>الحساب غير موجود</h1>';
  res.status(row ? 200 : 404).type('html').send(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
<style>body{font-family:system-ui;background:#171614;color:#f3ecdd;margin:0 auto;max-width:520px;padding:20px}article{background:#211f1b;border-radius:18px;padding:16px;margin:12px 0}b{color:#e0b860;font-size:26px}</style></head>
<body>${content}</body></html>`);
});

export default router;
