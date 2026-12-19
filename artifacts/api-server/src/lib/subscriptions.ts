import { getAuth } from '@clerk/express';
import type { Request, Response, NextFunction } from 'express';
import { activeEntitlementExpiry, getRevenueCatAccessSnapshot } from './revenuecat-access';
import { effectiveAdminAccess, getAdminAccessPolicy, manualAccessFallback } from './admin-access-policy';
import { PositiveTtlCache } from './positive-ttl-cache';

export function validSubscriptions(items: any[], entitlement: string, environment: string, now = Date.now()) {
  return items.filter(s => s.environment === environment && s.gives_access === true &&
    s.pending_payment !== true && typeof s.current_period_ends_at === 'number' &&
    s.current_period_ends_at > now && s.entitlements?.items?.some((e: any) => e.id === entitlement));
}

export function subscriptionVerificationIssue(input: {
  active: boolean; adjusted: boolean; mode: 'live' | 'test';
  sandboxPurchase: boolean; pendingPayment: boolean;
}) {
  if (input.active) return 'none' as const;
  if (input.adjusted) return 'admin_adjustment' as const;
  if (input.mode === 'live' && input.sandboxPurchase) return 'test_purchase' as const;
  if (input.pendingPayment) return 'pending_payment' as const;
  return 'none' as const;
}

export function isDevelopmentAiPreviewAllowed(allowPreview: boolean, nodeEnv = process.env.NODE_ENV) {
  return allowPreview && nodeEnv === 'development';
}

type ActiveSubscriptionStatus = {
  configured: true;
  mode: 'test' | 'live';
  active: true;
  expiresAt: string | null;
  verificationIssue: 'none';
};
const activeSubscriptionStatusCache = new PositiveTtlCache<ActiveSubscriptionStatus>(60_000, 10_000);

export function invalidateSubscriptionStatusCache(userId: string): void {
  activeSubscriptionStatusCache.delete(userId);
}

export async function subscriptionStatus(userId: string) {
  const mode = process.env.EXPO_PUBLIC_REVENUECAT_MODE === 'live' ? 'live' : 'test';
  const cached = activeSubscriptionStatusCache.get(userId);
  if (cached?.mode === mode && (!cached.expiresAt || Date.parse(cached.expiresAt) > Date.now())) {
    return cached;
  }
  if (cached) activeSubscriptionStatusCache.delete(userId);
  const project = process.env.REVENUECAT_PROJECT_ID;
  const entitlement = process.env.REVENUECAT_ENTITLEMENT_ID;
  const empty = { configured: Boolean(project && entitlement), mode, active: false, expiresAt: null } as {
    configured: boolean; mode: 'test' | 'live'; active: boolean; expiresAt: string | null;
  };
  if (!project || !entitlement) return empty;
  const environment = mode === 'test' ? 'sandbox' : 'production';
  const policy = await getAdminAccessPolicy(userId);
  let snapshot;
  try {
    snapshot = await getRevenueCatAccessSnapshot(userId, mode === 'live' ? 'production' : undefined);
  } catch (error) {
    const fallback = manualAccessFallback(policy);
    if (!fallback) throw error;
    return {
      ...empty,
      active: fallback.active,
      expiresAt: fallback.expiresAt,
      verificationIssue: fallback.active ? 'none' : 'admin_adjustment',
    };
  }
  // Read provider truth each time: expiry, refunds, cancellation and renewals do
  // not rely on order-sensitive webhook updates or locally trusted purchases.
  // Promotional grants are production entitlements even during Google Play
  // license testing. Test mode checks both environments; the paid-AI gate still
  // blocks production AI while the server is configured for test billing.
  const valid = validSubscriptions(snapshot.subscriptions, entitlement, environment);
  const grantExpiry = activeEntitlementExpiry(snapshot.entitlements, entitlement);
  const expiries = [
    ...valid.map((subscription) => subscription.current_period_ends_at as number),
    ...(grantExpiry ? [grantExpiry] : []),
  ];
  const providerExpiry = expiries.length ? new Date(Math.max(...expiries)).toISOString() : null;
  const access = effectiveAdminAccess(providerExpiry, policy);
  const sandboxPurchase = validSubscriptions(snapshot.subscriptions, entitlement, 'sandbox').length > 0;
  const pendingPayment = snapshot.subscriptions.some(s =>
    s.environment === environment && s.pending_payment === true &&
    s.entitlements?.items?.some((e: { id?: string }) => e.id === entitlement));
  const verificationIssue = subscriptionVerificationIssue({
    active: access.active, adjusted: access.adjusted, mode, sandboxPurchase, pendingPayment,
  });
  const result = { ...empty, active: access.active, expiresAt: access.expiresAt, verificationIssue };
  if (result.active && result.configured) {
    activeSubscriptionStatusCache.set(userId, result as ActiveSubscriptionStatus);
  }
  return result;
}

export async function adminSubscriptionSummary(userId: string, ignorePolicy = false) {
  const project = process.env.REVENUECAT_PROJECT_ID;
  const entitlement = process.env.REVENUECAT_ENTITLEMENT_ID;
  const policy = ignorePolicy ? null : await getAdminAccessPolicy(userId);
  if (!project || !entitlement) {
    const fallback = manualAccessFallback(policy);
    if (fallback) return fallback;
    throw new Error('RevenueCat is not configured');
  }
  let snapshot;
  try {
    snapshot = await getRevenueCatAccessSnapshot(userId);
  } catch (error) {
    const fallback = manualAccessFallback(policy);
    if (!fallback) throw error;
    return fallback;
  }
  const now = Date.now();
  const storeSubscriptions = [
    ...(process.env.EXPO_PUBLIC_REVENUECAT_MODE === 'live' ? [] : validSubscriptions(snapshot.subscriptions, entitlement, 'sandbox', now)),
    ...validSubscriptions(snapshot.subscriptions, entitlement, 'production', now),
  ];
  const storeExpiry = storeSubscriptions.length
    ? Math.max(...storeSubscriptions.map((subscription) => subscription.current_period_ends_at as number))
    : null;
  const grantExpiry = activeEntitlementExpiry(snapshot.entitlements, entitlement, now);
  const expiry = Math.max(storeExpiry ?? 0, grantExpiry ?? 0);
  const period = storeSubscriptions
    .filter((subscription) => typeof subscription.current_period_starts_at === 'number')
    .sort((a, b) => (b.current_period_ends_at as number) - (a.current_period_ends_at as number))[0];
  const periodDays = period
    ? Math.max(1, Math.ceil(((period.current_period_ends_at as number) - (period.current_period_starts_at as number)) / 86_400_000))
    : null;
  const access = effectiveAdminAccess(expiry > now ? new Date(expiry).toISOString() : null, policy, now);
  return {
    active: access.active,
    expiresAt: access.expiresAt,
    adjusted: access.adjusted,
    adjustmentRevision: policy?.id ?? 0,
    storeActive: storeExpiry !== null && storeExpiry > now,
    periodDays,
    daysRemaining: access.expiresAt ? Math.max(0, Math.ceil((Date.parse(access.expiresAt) - now) / 86_400_000)) : null,
    providerUnavailable: false,
  };
}

const inFlight = new Set<string>();
export async function requirePaidAi(
  req: Request,
  res: Response,
  next: NextFunction,
  options: { allowDevelopmentPreview?: boolean } = {},
) {
  const userId = getAuth(req).userId;
  if (!userId) { res.status(401).json({ error: 'سجّل الدخول لاستخدام الذكاء الاصطناعي المدفوع.' }); return; }
  if (inFlight.has(userId)) {
    res.status(429).set('Retry-After', '3').json({ error: 'لديك طلب ذكاء اصطناعي جارٍ. انتظر اكتماله ثم أعد المحاولة.' }); return;
  }
  inFlight.add(userId);
  const release = () => inFlight.delete(userId);
  res.once('close', release);
  res.once('finish', release);
  try {
    if (isDevelopmentAiPreviewAllowed(options.allowDevelopmentPreview === true)) {
      req.log.warn({ feature: 'photo_meal_estimate' }, 'Using development-only AI preview access');
      next();
      return;
    }
    const status = await subscriptionStatus(userId);
    if (!status.configured) { res.status(503).json({ error: 'الاشتراكات قيد الإعداد.' }); return; }
    // Sandbox can exercise real AI in development (owner-funded Replit credits),
    // but freely simulated purchases must never unlock production AI.
    if (status.mode === 'test' && process.env.NODE_ENV === 'production') {
      res.status(503).json({ error: 'الدفع تجريبي حاليًا؛ لم يُفعّل الذكاء الاصطناعي المدفوع في النسخة المنشورة بعد. حسابات المكتبة المرجعية متاحة.' }); return;
    }
    if (!status.active) { res.status(402).json({ error: 'يتطلب التحليل اشتراك ماكروز. افتح صفحة الاشتراك من حسابي.' }); return; }
    if (res.destroyed || res.writableEnded) { release(); return; }
    req.log.info({ feature: req.path, billingMode: status.mode }, 'Verified subscriber AI request');
    next();
  } catch {
    res.status(503).json({ error: 'تعذر التحقق من الاشتراك. لم يبدأ التحليل؛ حاول لاحقًا.' });
  }
}
