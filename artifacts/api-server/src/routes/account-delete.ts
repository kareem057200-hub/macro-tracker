import { Router, type IRouter } from "express";
import { clerkClient, getAuth } from "@clerk/express";
import { eq } from "drizzle-orm";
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
      await tx.delete(accessGrantsTable).where(eq(accessGrantsTable.userId, userId));
      await tx.delete(aiUsageEventsTable).where(eq(aiUsageEventsTable.userId, userId));
    });
  } catch (error) {
    req.log?.error(
      { errorType: error instanceof Error ? error.name : "unknown" },
      "Account data deletion failed",
    );
    res.status(503).json({ error: "Account data could not be deleted. Retry later." });
    return;
  }

  try {
    await clerkClient.users.deleteUser(userId);
    res.json({ deleted: true });
  } catch (error) {
    req.log?.error(
      { errorType: error instanceof Error ? error.name : "unknown" },
      "Clerk account deletion failed after account data removal",
    );
    res.status(503).json({ error: "Account data was removed, but account deletion could not be completed. Retry." });
  }
});

export default router;
