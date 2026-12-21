import { Router, type IRouter } from "express";
import { clerkClient, getAuth } from "@clerk/express";
import { and, eq, sql } from "drizzle-orm";
import { deleteRevenueCatCustomer } from "../lib/revenuecat-delete";
import {
  accountFavoritesTable,
  accountSyncTable,
  accessGrantsTable,
  aiUsageEventsTable,
  db,
  pushDevicesTable,
  recipeCollectionsTable,
} from "@workspace/db";

const router: IRouter = Router();

router.delete("/account", async (req, res): Promise<void> => {
  res.set("Cache-Control", "no-store");
  const userId = getAuth(req).userId;
  if (!userId) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }

  try {
    await db.transaction(async (tx) => {
      await tx.delete(accountSyncTable).where(eq(accountSyncTable.userId, userId));
      await tx.delete(accountFavoritesTable).where(eq(accountFavoritesTable.userId, userId));
      await tx.delete(pushDevicesTable).where(eq(pushDevicesTable.userId, userId));
      await tx.delete(recipeCollectionsTable).where(eq(recipeCollectionsTable.ownerId, userId));
      // Keep coupon redemptions, without the user id, so the redemption limit still holds.
      await tx.update(accessGrantsTable)
        .set({ userId: sql`'deleted:' || ${accessGrantsTable.id}` })
        .where(and(eq(accessGrantsTable.userId, userId), eq(accessGrantsTable.source, "coupon")));
      await tx.delete(accessGrantsTable).where(eq(accessGrantsTable.userId, userId));
      await tx.delete(aiUsageEventsTable).where(eq(aiUsageEventsTable.userId, userId));
      // Last step inside the transaction: if Clerk fails, all deletions roll back.
      await clerkClient.users.deleteUser(userId);
    });
  } catch (error) {
    req.log?.error(
      { errorType: error instanceof Error ? error.name : "unknown" },
      "Account deletion failed",
    );
    res.status(503).json({ error: "Account could not be deleted. Retry later." });
    return;
  }

  try {
    await deleteRevenueCatCustomer(userId);
  } catch (error) {
    req.log?.warn(
      { errorType: error instanceof Error ? error.name : "unknown" },
      "RevenueCat customer record could not be deleted",
    );
  }
  res.json({ deleted: true });
});

export default router;
