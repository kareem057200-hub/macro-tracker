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

const router: IRouter = Router();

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

router.get("/account/sync", async (req, res): Promise<void> => {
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

router.put("/account/sync", async (req, res): Promise<void> => {
  const userId = authenticatedUserId(req);
  if (!userId) {
    res.status(401).json({ error: "يجب تسجيل الدخول لمزامنة بياناتك." });
    return;
  }

  const parsed = SaveAccountSyncBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "بيانات المزامنة غير صالحة." });
    return;
  }

  const updatedAt = new Date();
  const [record] = await db
    .insert(accountSyncTable)
    .values({
      userId,
      snapshot: parsed.data.snapshot,
      updatedAt,
    })
    .onConflictDoUpdate({
      target: accountSyncTable.userId,
      set: {
        snapshot: parsed.data.snapshot,
        updatedAt,
      },
    })
    .returning({
      snapshot: accountSyncTable.snapshot,
      updatedAt: accountSyncTable.updatedAt,
    });

  res.json(
    SaveAccountSyncResponse.parse({
      snapshot: record.snapshot,
      updatedAt: record.updatedAt.toISOString(),
    }),
  );
});

export default router;
