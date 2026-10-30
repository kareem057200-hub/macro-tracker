import { randomUUID } from "node:crypto";
import { Router } from "express";
import { sql } from "drizzle-orm";
import { clerkClient } from "@clerk/express";
import { AdjustAdminUserAccessBody, AdjustAdminUserAccessParams, AdjustAdminUserAccessResponse } from "@workspace/api-zod";
import { accessGrantsTable, db } from "@workspace/db";
import { ADMIN_ADJUST_SOURCE, adjustedAccessExpiry } from "../lib/admin-access-policy";
import { adminSubscriptionSummary } from "../lib/subscriptions";
import { requireAdmin } from "./admin";

const router = Router();
class AdjustmentConflict extends Error {}

router.post("/admin/users/:userId/adjust", requireAdmin, async (req, res): Promise<void> => {
  res.set("Cache-Control", "no-store");
  const params = AdjustAdminUserAccessParams.safeParse(req.params);
  const body = AdjustAdminUserAccessBody.safeParse(req.body);
  if (!params.success || !body.success || body.data.reason.trim().length < 3 ||
      (body.data.action === "adjust" && body.data.deltaDays === 0) ||
      (body.data.action === "reset" && body.data.deltaDays !== 0)) {
    res.status(400).json({ error: "حدد زيادة أو تقليلًا من ١ إلى ٣٦٥ يومًا مع سبب صالح." });
    return;
  }
  const { userId } = params.data;
  const input = body.data;
  try {
    await clerkClient.users.getUser(userId);
    const result = await db.transaction(async (tx) => {
      // Serialize administrative changes per account, including concurrent tabs.
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`admin-access:${userId}`}))`);
      const current = await adminSubscriptionSummary(userId);
      if (current.adjustmentRevision !== input.revision ||
          current.expiresAt !== input.expectedExpiresAt) throw new AdjustmentConflict();
      if (input.action === "reset" && !current.adjusted) throw new AdjustmentConflict();
      let expiresAt: Date;
      if (input.action === "reset") {
        const provider = await adminSubscriptionSummary(userId, true);
        expiresAt = provider.expiresAt ? new Date(provider.expiresAt) : new Date();
      } else {
        if (input.deltaDays < 0 && !current.active) {
          res.status(400).json({ error: "لا توجد أيام فعالة لتقليلها." });
          return null;
        }
        expiresAt = adjustedAccessExpiry(current.expiresAt, input.deltaDays);
      }
      const [event] = await tx.insert(accessGrantsTable).values({
        userId, source: ADMIN_ADJUST_SOURCE, sourceRef: randomUUID(),
        durationDays: input.deltaDays, startsAt: new Date(), expiresAt,
        status: input.action === "reset" ? "reset" : "adjusted",
        reason: input.reason.trim(),
      }).returning();
      return {
        userId, adjusted: input.action !== "reset",
        expiresAt: input.action === "reset" && expiresAt.getTime() <= Date.now() ? null : expiresAt.toISOString(),
        revision: event.id,
      };
    });
    if (!result) return;
    req.log.info({ targetUserId: userId, action: input.action, deltaDays: input.deltaDays, revision: result.revision }, "Admin application access updated");
    res.json(AdjustAdminUserAccessResponse.parse(result));
  } catch (error) {
    if (error instanceof AdjustmentConflict) {
      res.status(409).json({ error: "تغيّرت حالة الاشتراك منذ فتح النافذة. حدّث القائمة وافتح التعديل من جديد؛ لم تُحفظ أي أيام." });
      return;
    }
    const status = (error as { status?: number; statusCode?: number }).status ?? (error as { statusCode?: number }).statusCode;
    if (status === 404) {
      res.status(404).json({ error: "لم يتم العثور على المستخدم." });
      return;
    }
    req.log.error({ errorType: error instanceof Error ? error.name : "unknown" }, "Admin access adjustment failed");
    res.status(503).json({ error: "تعذر حفظ التعديل والتحقق من الاشتراك الآن. حدّث القائمة قبل إعادة المحاولة." });
  }
});

export default router;
