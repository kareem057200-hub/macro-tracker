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
export default router;
