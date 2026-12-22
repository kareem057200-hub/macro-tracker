import { Router, type IRouter } from 'express';
import { getAuth } from '@clerk/express';
import { and, desc, eq } from 'drizzle-orm';
import {
  ApproveAdminFoodCorrectionParams,
  ApproveAdminFoodCorrectionResponse,
  GetAdminFoodCorrectionsResponse,
  GetApprovedFoodCorrectionQueryParams,
  GetApprovedFoodCorrectionResponse,
  RejectAdminFoodCorrectionParams,
  RejectAdminFoodCorrectionResponse,
  SubmitFoodCorrectionBody,
  SubmitFoodCorrectionResponse,
} from '@workspace/api-zod';
import { db, foodCorrectionsTable } from '@workspace/db';
import { approveCorrection, findApprovedCorrection, queueCorrection } from '../lib/food-corrections';
import { requireAdmin } from './admin';

const router: IRouter = Router();
const submissions = new Map<string, { count: number; resetAt: number }>();
const text = (value: unknown, max: number) =>
  typeof value === 'string' ? value.trim().slice(0, max) : '';

router.post('/food-corrections', async (req, res): Promise<void> => {
  const userId = getAuth(req).userId;
  if (!userId) {
    res.status(401).json({ error: 'سجّل الدخول لإرسال التصحيح.' });
    return;
  }
  const parsed = SubmitFoodCorrectionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'راجع القيم الغذائية والكمية المحددة.' });
    return;
  }
  const values = parsed.data.values;
  if (!parsed.data.productName.trim() || values.protein + values.carbs + values.fat > 100) {
    res.status(400).json({ error: 'راجع اسم المنتج ومجموع الماكروز.' });
    return;
  }
  const now = Date.now();
  let bucket = submissions.get(userId);
  if (!bucket || bucket.resetAt <= now) {
    if (submissions.size > 5000) {
      for (const [key, value] of submissions) {
        if (value.resetAt <= now) submissions.delete(key);
      }
    }
    bucket = { count: 0, resetAt: now + 60 * 60 * 1000 };
    submissions.set(userId, bucket);
  }
  if (++bucket.count > 20) {
    res.status(429).json({ error: 'طلبات كثيرة. حاول لاحقًا.' });
    return;
  }

  await queueCorrection({
    productName: parsed.data.productName,
    brand: parsed.data.brand ?? '',
    barcode: parsed.data.barcode,
    packageSize: parsed.data.packageSize,
    basis: parsed.data.basis,
  }, parsed.data.oldValues ?? null, parsed.data.values);
  res.json(SubmitFoodCorrectionResponse.parse({ pending: true }));
});

router.get('/food-corrections/approved', async (req, res): Promise<void> => {
  const parsed = GetApprovedFoodCorrectionQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: 'هوية المنتج غير صالحة.' });
    return;
  }
  const row = await findApprovedCorrection({
    productName: text(parsed.data.name, 120),
    brand: text(parsed.data.brand, 120),
    barcode: parsed.data.barcode,
  });
  res.json(GetApprovedFoodCorrectionResponse.parse(
    row && !row.needsPackageReview
      ? {
          calories: row.product.calories,
          protein: row.product.protein,
          carbs: row.product.carbs,
          fat: row.product.fat,
        }
      : null,
  ));
});

router.get('/admin/food-corrections', requireAdmin, async (_req, res): Promise<void> => {
  const rows = await db.select().from(foodCorrectionsTable)
    .where(eq(foodCorrectionsTable.status, 'pending'))
    .orderBy(desc(foodCorrectionsTable.createdAt))
    .limit(100);
  res.json(GetAdminFoodCorrectionsResponse.parse(rows));
});

router.post('/admin/food-corrections/:id/approve', requireAdmin, async (req, res): Promise<void> => {
  const params = ApproveAdminFoodCorrectionParams.safeParse(req.params);
  if (!params.success || !(await approveCorrection(params.data.id))) {
    res.status(404).json({ error: 'التصحيح غير موجود أو سبق مراجعته.' });
    return;
  }
  res.json(ApproveAdminFoodCorrectionResponse.parse({ ok: true }));
});

router.post('/admin/food-corrections/:id/reject', requireAdmin, async (req, res): Promise<void> => {
  const params = RejectAdminFoodCorrectionParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: 'معرف التصحيح غير صالح.' });
    return;
  }
  const [updated] = await db.update(foodCorrectionsTable)
    .set({ status: 'rejected', reviewedAt: new Date() })
    .where(and(eq(foodCorrectionsTable.id, params.data.id), eq(foodCorrectionsTable.status, 'pending')))
    .returning({ id: foodCorrectionsTable.id });
  if (!updated) {
    res.status(404).json({ error: 'التصحيح غير موجود أو سبق مراجعته.' });
    return;
  }
  res.json(RejectAdminFoodCorrectionResponse.parse({ ok: true }));
});

export default router;
