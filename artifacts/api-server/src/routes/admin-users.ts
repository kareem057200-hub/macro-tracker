import { randomUUID } from "node:crypto";
import { and, eq, gt, inArray, ne, sql } from "drizzle-orm";
import { clerkClient } from "@clerk/express";
import { Router } from "express";
import {
  GetAdminUsersQueryParams,
  GetAdminUsersResponse,
  GrantAdminUserAccessBody,
  GrantAdminUserAccessResponse,
} from "@workspace/api-zod";
import { accessGrantsTable, aiUsageEventsTable, db } from "@workspace/db";
import { adminSubscriptionSummary } from "../lib/subscriptions";
import { grantPromotionalEntitlement, RevenueCatHttpError } from "../lib/revenuecat-access";
import { getAdminUserEmail, toIsoTimestamp } from "../lib/admin-user-data";
import { getAdminAccessPolicy } from "../lib/admin-access-policy";
import { requireAdmin } from "./admin";
import { ADMIN_ADJUST_SOURCE } from "../lib/admin-access-policy";

const router = Router();

router.get("/admin/users", requireAdmin, async (req, res): Promise<void> => {
  res.set("Cache-Control", "no-store");
  const parsed = GetAdminUsersQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: "خيارات البحث أو الصفحة غير صالحة." });
    return;
  }
  const query = parsed.data.query?.trim();
  const offset = parsed.data.offset ?? 0;
  const limit = parsed.data.limit ?? 25;

  let failureStage = "clerk_user_list";
  try {
    const page = await clerkClient.users.getUserList({
      limit,
      offset,
      ...(query ? { query } : {}),
    });
    if (!Array.isArray(page.data) || typeof page.totalCount !== "number") {
      throw new Error("Invalid Clerk user-list response");
    }
    const userIds = page.data.map((user) => user.id);
    failureStage = "active_access_grants";
    const activeGrants = userIds.length
      ? await db.select().from(accessGrantsTable).where(and(
          inArray(accessGrantsTable.userId, userIds),
          eq(accessGrantsTable.status, "granted"),
          ne(accessGrantsTable.source, ADMIN_ADJUST_SOURCE),
          gt(accessGrantsTable.expiresAt, new Date()),
        ))
      : [];
    const monthStart = new Date();
    monthStart.setUTCDate(1);
    monthStart.setUTCHours(0, 0, 0, 0);
    failureStage = "ai_usage_summary";
    const usageRows = userIds.length
      ? await db.select({
          userId: aiUsageEventsTable.userId,
          requestCount: sql<number>`count(*)::int`,
          unpricedRequests: sql<number>`count(*) filter (where ${aiUsageEventsTable.estimatedCostUsd} is null)::int`,
          totalTokens: sql<number>`coalesce(sum(${aiUsageEventsTable.inputTokens} + ${aiUsageEventsTable.outputTokens}), 0)::int`,
          estimatedUsd: sql<number>`coalesce(sum(${aiUsageEventsTable.estimatedCostUsd}), 0)::float8`,
          estimatedMonthUsd: sql<number>`coalesce(sum(${aiUsageEventsTable.estimatedCostUsd}) filter (where ${aiUsageEventsTable.createdAt} >= ${monthStart}), 0)::float8`,
          lastUsedAt: sql<Date | null>`max(${aiUsageEventsTable.createdAt})`,
        })
          .from(aiUsageEventsTable)
          .where(inArray(aiUsageEventsTable.userId, userIds))
          .groupBy(aiUsageEventsTable.userId)
      : [];
    const usageByUser = new Map(usageRows.map((row) => [row.userId, row]));
    const grantsByUser = new Map<string, typeof activeGrants>();
    for (const grant of activeGrants) {
      grantsByUser.set(grant.userId, [...(grantsByUser.get(grant.userId) ?? []), grant]);
    }

    let nextIndex = 0;
    const summaries = new Array(page.data.length);
    failureStage = "subscription_summaries";
    const worker = async () => {
      while (nextIndex < page.data.length) {
        const index = nextIndex++;
        const user = page.data[index];
        try {
          const subscription = await adminSubscriptionSummary(user.id);
          const activePromotionalGrant = (grantsByUser.get(user.id) ?? [])
            .filter((grant) => grant.expiresAt.getTime() > Date.now())
            .sort((a, b) => b.expiresAt.getTime() - a.expiresAt.getTime())[0];
          const active = subscription.active;
          const promotionalActive = active && Boolean(activePromotionalGrant);
          const expiresAt = subscription.expiresAt ? Date.parse(subscription.expiresAt) : 0;
          const email = getAdminUserEmail(user);
          const accessType = subscription.adjusted ? "manual" : subscription.storeActive && promotionalActive
            ? "combined"
            : promotionalActive
              ? "promotional"
              : subscription.storeActive
                ? "store"
                : active
                  ? "promotional"
                  : "none";
          summaries[index] = {
            userId: user.id,
            name: [user.firstName, user.lastName].filter(Boolean).join(" ").trim(),
            email,
            createdAt: new Date(user.createdAt).toISOString(),
            aiSpend: (() => {
              const usage = usageByUser.get(user.id);
              return {
                requestCount: usage?.requestCount ?? 0,
                unpricedRequests: usage?.unpricedRequests ?? 0,
                totalTokens: usage?.totalTokens ?? 0,
                estimatedUsd: Number(usage?.estimatedUsd ?? 0),
                estimatedMonthUsd: Number(usage?.estimatedMonthUsd ?? 0),
                lastUsedAt: toIsoTimestamp(usage?.lastUsedAt),
              };
            })(),
            subscription: {
              active,
              adjusted: subscription.adjusted,
              adjustmentRevision: subscription.adjustmentRevision,
              status: subscription.providerUnavailable ? "unavailable" : active ? "active" : "inactive",
              expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
              accessType,
              periodDays: subscription.adjusted ? null : activePromotionalGrant?.durationDays ?? subscription.periodDays,
              daysRemaining: subscription.daysRemaining,
            },
          };
        } catch (error) {
          req.log.warn({
            errorType: error instanceof Error ? error.name : "unknown",
            providerStatus: error instanceof RevenueCatHttpError ? error.status : undefined,
            operation: error instanceof RevenueCatHttpError ? error.operation : undefined,
          }, "Unable to verify one admin user's subscription");
          const policy = await getAdminAccessPolicy(user.id).catch(() => null);
          const email = getAdminUserEmail(user);
          summaries[index] = {
            userId: user.id,
            name: [user.firstName, user.lastName].filter(Boolean).join(" ").trim(),
            email,
            createdAt: new Date(user.createdAt).toISOString(),
            aiSpend: (() => {
              const usage = usageByUser.get(user.id);
              return {
                requestCount: usage?.requestCount ?? 0,
                unpricedRequests: usage?.unpricedRequests ?? 0,
                totalTokens: usage?.totalTokens ?? 0,
                estimatedUsd: Number(usage?.estimatedUsd ?? 0),
                estimatedMonthUsd: Number(usage?.estimatedMonthUsd ?? 0),
                lastUsedAt: toIsoTimestamp(usage?.lastUsedAt),
              };
            })(),
            subscription: {
              active: false,
              adjusted: false,
              adjustmentRevision: policy?.id ?? 0,
              status: "unavailable",
              expiresAt: null,
              accessType: "unknown",
              periodDays: null,
              daysRemaining: null,
            },
          };
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(2, page.data.length) }, () => worker()));
    failureStage = "response_validation";
    res.json(GetAdminUsersResponse.parse({
      total: page.totalCount,
      offset,
      limit,
      users: summaries,
    }));
  } catch (error) {
    req.log.error({
      errorType: error instanceof Error ? error.name : "unknown",
      failureStage,
    }, "Admin user directory request failed");
    res.status(503).json({ error: "تعذر تحميل دليل المستخدمين الآن. حاول مرة أخرى." });
  }
});

router.post("/admin/users/:userId/grant", requireAdmin, async (req, res): Promise<void> => {
  res.set("Cache-Control", "no-store");
  const userId = Array.isArray(req.params.userId) ? req.params.userId[0] : req.params.userId;
  const parsed = GrantAdminUserAccessBody.safeParse(req.body);
  if (!userId || !parsed.success) {
    res.status(400).json({ error: "حدد مستخدمًا مسجلًا ومدة وسببًا صالحين للمنح." });
    return;
  }

  try {
    await clerkClient.users.getUser(userId);
  } catch (error) {
    const details = error as { status?: number; statusCode?: number };
    if (details.status === 404 || details.statusCode === 404) {
      res.status(404).json({ error: "لم يتم العثور على هذا المستخدم المسجل." });
      return;
    }
    req.log.error({ errorType: error instanceof Error ? error.name : "unknown" }, "Clerk user verification failed for admin grant");
    res.status(503).json({ error: "تعذر التحقق من المستخدم الآن. لم يُمنح الاشتراك." });
    return;
  }

  const [pendingGrant] = await db.select({ id: accessGrantsTable.id }).from(accessGrantsTable).where(and(
    eq(accessGrantsTable.userId, userId),
    eq(accessGrantsTable.source, "admin"),
    eq(accessGrantsTable.status, "pending"),
    gt(accessGrantsTable.expiresAt, new Date()),
  )).limit(1);
  if (pendingGrant) {
    res.status(409).json({ error: "توجد منحة سابقة لم تُحسم نتيجتها. حدّث حالة العضو قبل إنشاء منحة أخرى." });
    return;
  }
  try {
    const current = await adminSubscriptionSummary(userId);
    if (current.adjusted) {
      res.status(409).json({ error: "يوجد تعديل إداري لهذا العضو. استخدم تعديل الأيام أو ألغِ التعديل قبل المنح الترويجي." });
      return;
    }
  } catch {
    res.status(503).json({ error: "تعذر التحقق من حالة الوصول. لم تُنشأ منحة." });
    return;
  }

  const grantRef = randomUUID();
  const plannedStart = new Date();
  const plannedExpiry = new Date(plannedStart.getTime() + parsed.data.durationDays * 86_400_000);
  let [grant] = await db.insert(accessGrantsTable).values({
    userId,
    source: "admin",
    sourceRef: grantRef,
    durationDays: parsed.data.durationDays,
    startsAt: plannedStart,
    expiresAt: plannedExpiry,
    status: "pending",
    reason: parsed.data.reason.trim(),
  }).returning();

  try {
    const result = await grantPromotionalEntitlement(userId, parsed.data.durationDays);
    [grant] = await db.update(accessGrantsTable).set({
      startsAt: result.startsAt,
      expiresAt: result.expiresAt,
      status: "granted",
    }).where(eq(accessGrantsTable.id, grant.id)).returning();
    req.log.info({ targetUserId: userId, durationDays: parsed.data.durationDays }, "Admin granted promotional access");
    res.json(GrantAdminUserAccessResponse.parse({
      userId,
      durationDays: parsed.data.durationDays,
      expiresAt: grant.expiresAt.toISOString(),
    }));
  } catch (error) {
    const definiteFailure = error instanceof RevenueCatHttpError && error.status < 500;
    if (definiteFailure) {
      await db.update(accessGrantsTable).set({ status: "failed" }).where(eq(accessGrantsTable.id, grant.id));
    }
    req.log.error({
      errorType: error instanceof Error ? error.name : "unknown",
      providerStatus: error instanceof RevenueCatHttpError ? error.status : undefined,
      operation: error instanceof RevenueCatHttpError ? error.operation : undefined,
    }, "RevenueCat promotional grant failed");
    res.status(503).json({
      error: definiteFailure
        ? "تعذر تأكيد المنحة من RevenueCat. لم تُسجّل كاشتراك مفعل."
        : "نتيجة المنحة غير محسومة. حدّث حالة العضو قبل المحاولة مرة أخرى لتجنب تكرار الأيام.",
    });
  }
});

export default router;
