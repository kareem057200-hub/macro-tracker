import { and, count, eq, gt, inArray } from "drizzle-orm";
import { getAuth } from "@clerk/express";
import { Router } from "express";
import {
  GetAdminAccessCouponResponse,
  RedeemAccessCouponBody,
  RedeemAccessCouponResponse,
  UpdateAdminAccessCouponBody,
  UpdateAdminAccessCouponResponse,
} from "@workspace/api-zod";
import { accessCouponSettingsTable, accessGrantsTable, db } from "@workspace/db";
import { activeEntitlementExpiry, getRevenueCatAccessSnapshot, grantPromotionalEntitlement, RevenueCatHttpError } from "../lib/revenuecat-access";
import { requireAdmin } from "./admin";
import { hashRateLimitKey, isPersistentRateLimited } from "../lib/barcode-rate-limit";
import { persistentRateLimitStore } from "../lib/persistent-rate-limit-store";
import { localizeJsonResponses } from "../lib/request-language";

const router = Router();
const couponId = 1;
const redeemWindowMs = 15 * 60 * 1000;
const accountRedeemAttemptLimit = 8;
const ipRedeemAttemptLimit = 30;

const defaultCoupon = {
  id: couponId,
  revision: 0,
  enabled: false,
  code: "",
  durationDays: 30,
  maxRedemptions: 100,
  expiresAt: null as Date | null,
  updatedAt: new Date(0),
};

localizeJsonResponses(router);

async function loadCoupon() {
  const [row] = await db.select().from(accessCouponSettingsTable).where(eq(accessCouponSettingsTable.id, couponId)).limit(1);
  return row ?? defaultCoupon;
}

async function countRedemptions(code: string): Promise<number> {
  if (!code) return 0;
  const [result] = await db.select({ value: count() }).from(accessGrantsTable).where(and(
    eq(accessGrantsTable.source, "coupon"),
    eq(accessGrantsTable.sourceRef, code),
    inArray(accessGrantsTable.status, ["pending", "granted"]),
  ));
  return Number(result?.value ?? 0);
}

function couponResponse(row: typeof defaultCoupon, redemptionCount: number) {
  return {
    enabled: row.enabled,
    code: row.code,
    durationDays: row.durationDays,
    maxRedemptions: row.maxRedemptions,
    redemptionCount,
    expiresAt: row.expiresAt,
    revision: row.revision,
  };
}

router.get("/admin/access-coupon", requireAdmin, async (_req, res): Promise<void> => {
  res.set("Cache-Control", "no-store");
  const row = await loadCoupon();
  const redemptionCount = await countRedemptions(row.code);
  res.json(GetAdminAccessCouponResponse.parse(couponResponse(row, redemptionCount)));
});

router.put("/admin/access-coupon", requireAdmin, async (req, res): Promise<void> => {
  res.set("Cache-Control", "no-store");
  const parsed = UpdateAdminAccessCouponBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "تحقق من رمز القسيمة ومدتها وحد الاستخدام." });
    return;
  }
  const input = parsed.data;
  const code = input.code.trim().toUpperCase();
  const expiresAt = input.expiresAt ? new Date(input.expiresAt) : null;
  if (input.enabled && code.length < 12) {
    res.status(400).json({ error: "يجب أن يتكون رمز القسيمة المفعّل من 12 حرفًا على الأقل." });
    return;
  }
  if (input.enabled && expiresAt && expiresAt.getTime() <= Date.now()) {
    res.status(400).json({ error: "أدخل رمزًا صالحًا، واجعل تاريخ انتهاء القسيمة في المستقبل." });
    return;
  }
  const values = {
    revision: input.revision + 1,
    enabled: input.enabled,
    code,
    durationDays: input.durationDays,
    maxRedemptions: input.maxRedemptions,
    expiresAt,
    updatedAt: new Date(),
  };
  const rows = input.revision === 0
    ? await db.insert(accessCouponSettingsTable).values({ id: couponId, ...values }).onConflictDoNothing().returning()
    : await db.update(accessCouponSettingsTable).set(values)
      .where(and(eq(accessCouponSettingsTable.id, couponId), eq(accessCouponSettingsTable.revision, input.revision)))
      .returning();
  if (!rows.length) {
    res.status(409).json({ error: "تغيرت إعدادات القسيمة في جلسة أخرى. حدّث الصفحة قبل الحفظ." });
    return;
  }
  const saved = rows[0];
  const redemptionCount = await countRedemptions(saved.code);
  res.json(UpdateAdminAccessCouponResponse.parse(couponResponse(saved, redemptionCount)));
});

router.post("/access-coupon/redeem", async (req, res): Promise<void> => {
  res.set("Cache-Control", "no-store");
  const userId = getAuth(req).userId;
  if (!userId) {
    res.status(401).json({ error: "سجّل الدخول أولًا لاستخدام القسيمة." });
    return;
  }
  const clientAddress = req.ip ?? req.socket.remoteAddress ?? "unknown";
  let accountLimited: boolean;
  let ipLimited: boolean;
  try {
    [accountLimited, ipLimited] = await Promise.all([
      isPersistentRateLimited(
        persistentRateLimitStore,
        `coupon-account:${hashRateLimitKey(`account:${userId}`)}`,
        redeemWindowMs,
        accountRedeemAttemptLimit,
      ),
      isPersistentRateLimited(
        persistentRateLimitStore,
        `coupon-ip:${hashRateLimitKey(`ip:${clientAddress}`)}`,
        redeemWindowMs,
        ipRedeemAttemptLimit,
      ),
    ]);
  } catch (error) {
    req.log.error({ errorType: error instanceof Error ? error.name : "unknown" }, "Coupon rate-limit storage failed");
    res.status(503).json({ error: "تعذر التحقق من حد محاولات القسائم. حاول بعد قليل." });
    return;
  }
  if (accountLimited || ipLimited) {
    res.status(429).set("Retry-After", "900").json({ error: "محاولات كثيرة. انتظر قليلًا ثم حاول مجددًا." });
    return;
  }
  const parsed = RedeemAccessCouponBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "اكتب رمز قسيمة صالحًا." });
    return;
  }
  const code = parsed.data.code.trim().toUpperCase();

  const reservation = await db.transaction(async (tx) => {
    const [coupon] = await tx.select().from(accessCouponSettingsTable)
      .where(eq(accessCouponSettingsTable.id, couponId)).for("update");
    if (!coupon || !coupon.enabled || coupon.code !== code ||
        (coupon.expiresAt && coupon.expiresAt.getTime() <= Date.now())) {
      return { kind: "invalid" as const };
    }
    const [existing] = await tx.select().from(accessGrantsTable).where(and(
      eq(accessGrantsTable.source, "coupon"),
      eq(accessGrantsTable.sourceRef, code),
      eq(accessGrantsTable.userId, userId),
    )).limit(1);
    if (existing?.status === "granted") return { kind: "redeemed" as const };
    if (existing?.status === "pending") return { kind: "pending" as const };
    const [used] = await tx.select({ value: count() }).from(accessGrantsTable).where(and(
      eq(accessGrantsTable.source, "coupon"),
      eq(accessGrantsTable.sourceRef, code),
      inArray(accessGrantsTable.status, ["pending", "granted"]),
    ));
    if (Number(used?.value ?? 0) >= coupon.maxRedemptions) return { kind: "limit" as const };

    const now = new Date();
    const expiresAt = new Date(now.getTime() + coupon.durationDays * 86_400_000);
    if (existing) {
      const [updated] = await tx.update(accessGrantsTable).set({
        status: "pending",
        durationDays: coupon.durationDays,
        startsAt: now,
        expiresAt,
      }).where(eq(accessGrantsTable.id, existing.id)).returning();
      return { kind: "reserved" as const, grant: updated, durationDays: coupon.durationDays };
    }
    const [grant] = await tx.insert(accessGrantsTable).values({
      userId,
      source: "coupon",
      sourceRef: code,
      durationDays: coupon.durationDays,
      startsAt: now,
      expiresAt,
      status: "pending",
    }).onConflictDoNothing().returning();
    return grant
      ? { kind: "reserved" as const, grant, durationDays: coupon.durationDays }
      : { kind: "pending" as const };
  });

  if (reservation.kind === "invalid") {
    res.status(400).json({ error: "القسيمة غير صالحة أو انتهت صلاحيتها." });
    return;
  }
  if (reservation.kind === "limit") {
    res.status(400).json({ error: "اكتمل عدد مرات استخدام هذه القسيمة." });
    return;
  }
  if (reservation.kind === "redeemed") {
    res.status(409).json({ error: "استخدمت هذه القسيمة من قبل على هذا الحساب." });
    return;
  }
  if (reservation.kind === "pending") {
    res.status(409).json({ error: "يجري التحقق من طلب القسيمة. حدّث حالة الاشتراك بعد قليل ولا تُدخل الرمز مرة أخرى." });
    return;
  }

  try {
    const grant = await grantPromotionalEntitlement(userId, reservation.durationDays);
    await db.update(accessGrantsTable).set({
      startsAt: grant.startsAt,
      expiresAt: grant.expiresAt,
      status: "granted",
    }).where(eq(accessGrantsTable.id, reservation.grant.id));
    res.json(RedeemAccessCouponResponse.parse({
      durationDays: reservation.durationDays,
      expiresAt: grant.expiresAt,
    }));
  } catch (error) {
    if (error instanceof RevenueCatHttpError && error.status < 500) {
      req.log.error({ providerStatus: error.status, operation: error.operation }, "RevenueCat rejected coupon grant");
      await db.update(accessGrantsTable).set({ status: "failed" }).where(eq(accessGrantsTable.id, reservation.grant.id));
      res.status(503).json({ error: "تعذر تأكيد القسيمة من خدمة الاشتراك. يمكنك المحاولة لاحقًا." });
      return;
    }
    // The remote service may have accepted a request before the connection
    // failed. Keep the reservation pending to avoid accidentally granting twice.
    req.log.error({ errorType: error instanceof Error ? error.name : "unknown" }, "Coupon redemption confirmation was inconclusive");
    res.status(503).json({ error: "تعذر تأكيد نتيجة القسيمة. انتظر قليلًا وحدّث حالة الاشتراك قبل إعادة المحاولة." });
  }
});

export default router;
