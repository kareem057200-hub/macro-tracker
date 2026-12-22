import { eq } from "drizzle-orm";
import { getAuth } from "@clerk/express";
import { Router, type IRouter, type Request } from "express";
import {
  GetAccountSyncResponse,
  SaveAccountSyncBody,
  SaveAccountSyncResponse,
  SyncAccountFavoritesBody,
  SyncAccountFavoritesResponse,
} from "@workspace/api-zod";
import { db, accountSyncTable, accountFavoritesTable } from "@workspace/db";
import { reconcileFavorites } from "../lib/favorites-sync";
import { validDiary, retainDiaryDeletions } from "../lib/diary-validation";
import { preventAccountSyncCaching } from "../lib/account-sync-cache";
import { localizeJsonResponses } from "../lib/request-language";

const router: IRouter = Router();
localizeJsonResponses(router);

router.post("/account/favorites", async (req, res): Promise<void> => {
  const userId = authenticatedUserId(req);
  if (!userId) {
    res.status(401).json({ error: "يجب تسجيل الدخول لمزامنة المفضلة." });
    return;
  }
  const parsed = SyncAccountFavoritesBody.safeParse(req.body);
  if (!parsed.success || new Set(parsed.data.entries.map((e) => e.key)).size !== parsed.data.entries.length ||
      parsed.data.entries.some(({ key, food }) => food && (
        key !== (food.barcode || food.id) ||
        (food.image && !/^https:\/\//i.test(food.image)) ||
        (food.nutritionComplete !== false &&
          [food.calories, food.protein, food.carbs, food.fat].some((n) => n === undefined)) ||
        (food.nutritionComplete === false &&
          (!food.missingNutrition || food.nutritionConfidence !== "low" || !food.nutritionConfidenceReason))
      ))) {
    res.status(400).json({ error: "بيانات المفضلة غير صالحة." });
    return;
  }
  const entries = await db.transaction(async (tx) => {
    await tx.insert(accountFavoritesTable).values({ userId, entries: [] }).onConflictDoNothing();
    const [record] = await tx.select().from(accountFavoritesTable)
      .where(eq(accountFavoritesTable.userId, userId)).for("update");
    const current = SyncAccountFavoritesResponse.parse({ entries: record.entries }).entries;
    const next = reconcileFavorites(current, parsed.data.entries);
    await tx.update(accountFavoritesTable).set({ entries: next.map((entry) => ({
      ...entry, food: entry.food ? { ...entry.food } : null,
    })) })
      .where(eq(accountFavoritesTable.userId, userId));
    return next;
  });
  res.json(SyncAccountFavoritesResponse.parse({ entries }));
});

function authenticatedUserId(req: Request): string | null {
  return getAuth(req).userId ?? null;
}

router.get("/account/sync", preventAccountSyncCaching, async (req, res): Promise<void> => {
  const userId = authenticatedUserId(req);
  if (!userId) {
    res.status(401).json({ error: "يجب تسجيل الدخول لمزامنة بياناتك." });
    return;
  }

  const [record] = await db
    .select({
      snapshot: accountSyncTable.snapshot,
      updatedAt: accountSyncTable.updatedAt,
    })
    .from(accountSyncTable)
    .where(eq(accountSyncTable.userId, userId))
    .limit(1);

  res.json(
    GetAccountSyncResponse.parse({
      snapshot: record?.snapshot ?? null,
      updatedAt: record?.updatedAt?.toISOString() ?? null,
    }),
  );
});

router.put("/account/sync", preventAccountSyncCaching, async (req, res): Promise<void> => {
  const userId = authenticatedUserId(req);
  if (!userId) {
    res.status(401).json({ error: "يجب تسجيل الدخول لمزامنة بياناتك." });
    return;
  }

  if (req.body?.protocol !== 2) {
    res.status(426).json({ error: "حدّث التطبيق قبل المزامنة لحماية سجلاتك." });
    return;
  }
  const parsed = SaveAccountSyncBody.safeParse(req.body);
  if (!parsed.success || !validDiary(parsed.data.snapshot)) {
    res.status(400).json({ error: "بيانات المزامنة غير صالحة." });
    return;
  }

  const record = await db.transaction(async (tx) => {
    // The initial insert is also conditional: concurrent first writers cannot
    // both succeed with a null version.
    if (parsed.data.expectedUpdatedAt === null) {
      const [created] = await tx.insert(accountSyncTable).values({
        userId, snapshot: retainDiaryDeletions({}, parsed.data.snapshot), updatedAt: new Date(),
      }).onConflictDoNothing().returning();
      return created ?? null;
    }
    const [current] = await tx.select().from(accountSyncTable)
      .where(eq(accountSyncTable.userId, userId)).for("update");
    if (!current || current.updatedAt.toISOString() !== parsed.data.expectedUpdatedAt) return null;
    const [updated] = await tx.update(accountSyncTable).set({
      snapshot: retainDiaryDeletions(current.snapshot, parsed.data.snapshot),
      updatedAt: new Date(Math.max(Date.now(), current.updatedAt.getTime() + 1)),
    }).where(eq(accountSyncTable.userId, userId)).returning();
    return updated;
  });
  if (!record) {
    res.status(409).json({ error: "تغيرت نسخة الحساب؛ أعد جلبها قبل الحفظ." });
    return;
  }

  res.json(
    SaveAccountSyncResponse.parse({
      snapshot: record.snapshot,
      updatedAt: record.updatedAt.toISOString(),
    }),
  );
});

export default router;
