import { ReplitConnectors } from '@replit/connectors-sdk';
import { getAuth } from '@clerk/express';
import type { Request, Response, NextFunction } from 'express';

export function validSubscriptions(items: any[], entitlement: string, environment: string, now = Date.now()) {
  return items.filter(s => s.environment === environment && s.gives_access === true &&
    s.pending_payment !== true && typeof s.current_period_ends_at === 'number' &&
    s.current_period_ends_at > now && s.entitlements?.items?.some((e: any) => e.id === entitlement));
}

export async function subscriptionStatus(userId: string) {
  const mode = process.env.EXPO_PUBLIC_REVENUECAT_MODE === 'live' ? 'live' : 'test';
  const project = process.env.REVENUECAT_PROJECT_ID;
  const entitlement = process.env.REVENUECAT_ENTITLEMENT_ID;
  const empty = { configured: Boolean(project && entitlement), mode, active: false, expiresAt: null } as {
    configured: boolean; mode: 'test' | 'live'; active: boolean; expiresAt: string | null;
  };
  if (!project || !entitlement) return empty;
  const environment = mode === 'test' ? 'sandbox' : 'production';
  const prefix = `/v2/projects/${encodeURIComponent(project)}/customers/${encodeURIComponent(userId)}/subscriptions`;
  let path: string | null = `${prefix}?environment=${environment}&limit=100`;
  const items: any[] = [];
  const connector = new ReplitConnectors();
  while (path) {
    if (!path.startsWith(prefix)) throw new Error('Invalid subscription pagination');
    const response = await connector.proxy('revenuecat', path, { method: 'GET' });
    if (response.status === 404) return empty;
    if (!response.ok) throw new Error(`Subscription service ${response.status}`);
    const body = await response.json() as any;
    if (!Array.isArray(body.items)) throw new Error('Invalid subscription response');
    items.push(...body.items);
    path = body.next_page ?? null;
    if (items.length > 1000) throw new Error('Subscription pagination limit');
  }
  // Read provider truth each time: expiry, refunds, cancellation and renewals do
  // not rely on order-sensitive webhook updates or locally trusted purchases.
  const valid = validSubscriptions(items, entitlement, environment);
  if (!valid.length) return empty;
  return { ...empty, active: true, expiresAt: new Date(Math.max(...valid.map(s => s.current_period_ends_at))).toISOString() };
}

const inFlight = new Set<string>();
export async function requirePaidAi(req: Request, res: Response, next: NextFunction) {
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
