import { ReplitConnectors } from "@replit/connectors-sdk";
import { customerWriter } from "./revenuecat-customer-write";

type RevenueCatList<T> = { items?: T[]; next_page?: string | null };
type RevenueCatSubscription = {
  environment?: string;
  gives_access?: boolean;
  pending_payment?: boolean;
  current_period_starts_at?: number;
  current_period_ends_at?: number;
  entitlements?: { items?: Array<{ id?: string }> };
};
type RevenueCatEntitlement = { entitlement_id?: string; expires_at?: number };

export class RevenueCatHttpError extends Error {
  readonly status: number;

  constructor(status: number, readonly operation: string = "unknown") {
    super(`RevenueCat request failed (${status})`);
    this.name = "RevenueCatHttpError";
    this.status = status;
  }
}

export type RevenueCatAccessSnapshot = {
  subscriptions: RevenueCatSubscription[];
  entitlements: RevenueCatEntitlement[];
};

function revenueCatConfig() {
  const projectId = process.env.REVENUECAT_PROJECT_ID;
  const entitlementId = process.env.REVENUECAT_ENTITLEMENT_ID;
  if (!projectId || !entitlementId) return null;
  return { projectId, entitlementId };
}

export async function listItems<T>(
  connector: ReplitConnectors,
  root: string,
  resource: string,
  environment?: "production",
): Promise<T[]> {
  const prefix = `${root}/${resource}`;
  const params = new URLSearchParams({ limit: "100" });
  if (environment) params.set("environment", environment);
  let path: string | null = `${prefix}?${params.toString()}`;
  const items: T[] = [];
  while (path) {
    if (!path.startsWith(prefix)) throw new Error("Invalid RevenueCat pagination");
    let response: Response | null = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        response = await connector.proxy("revenuecat", path, { method: "GET" });
      } catch (error) {
        if (attempt === 2) throw error;
        await new Promise((resolve) => setTimeout(resolve, 250 * (attempt + 1)));
        continue;
      }
      if (response.status === 404) return [];
      if (response.ok) break;
      if (response.status !== 429 && response.status < 500) {
        throw new RevenueCatHttpError(response.status, resource);
      }
      if (attempt === 2) throw new RevenueCatHttpError(response.status, resource);
      await new Promise((resolve) => setTimeout(resolve, 250 * (attempt + 1)));
    }
    if (!response?.ok) throw new RevenueCatHttpError(response?.status ?? 503, resource);
    const body = (await response.json()) as RevenueCatList<T>;
    if (!Array.isArray(body.items)) throw new Error("Invalid RevenueCat list response");
    items.push(...body.items);
    path = body.next_page ?? null;
    if (items.length > 1000) throw new Error("RevenueCat pagination limit exceeded");
  }
  return items;
}

export async function getRevenueCatAccessSnapshot(
  userId: string,
  environment?: "production",
): Promise<RevenueCatAccessSnapshot> {
  const config = revenueCatConfig();
  if (!config) throw new Error("RevenueCat is not configured");
  const root = `/v2/projects/${encodeURIComponent(config.projectId)}/customers/${encodeURIComponent(userId)}`;
  const connector = new ReplitConnectors();
  const [subscriptions, entitlements] = await Promise.all([
    listItems<RevenueCatSubscription>(connector, root, "subscriptions"),
    listItems<RevenueCatEntitlement>(connector, root, "active_entitlements", environment),
  ]);
  return { subscriptions, entitlements };
}

export function activeEntitlementExpiry(
  entitlements: RevenueCatEntitlement[],
  entitlementId: string,
  now = Date.now(),
): number | null {
  const expiries = entitlements
    .filter((item) => item.entitlement_id === entitlementId && typeof item.expires_at === "number" && item.expires_at > now)
    .map((item) => item.expires_at as number);
  return expiries.length ? Math.max(...expiries) : null;
}

export function promotionalGrantPeriod(currentExpiry: number | null, durationDays: number, now = Date.now()) {
  if (!Number.isInteger(durationDays) || durationDays < 1 || durationDays > 365) {
    throw new Error("Invalid promotional duration");
  }
  const startsAt = Math.max(now, currentExpiry ?? 0);
  return {
    startsAt,
    expiresAt: startsAt + durationDays * 24 * 60 * 60 * 1000,
  };
}

async function ensureRevenueCatCustomer(userId: string): Promise<void> {
  const config = revenueCatConfig();
  if (!config) throw new Error("RevenueCat is not configured");
  const connector = new ReplitConnectors();
  const root = `/v2/projects/${encodeURIComponent(config.projectId)}/customers`;
  const path = `${root}/${encodeURIComponent(userId)}`;
  const existing = await connector.proxy("revenuecat", path, { method: "GET" });
  if (existing.ok) return;
  if (existing.status !== 404) throw new RevenueCatHttpError(existing.status, "get_customer");

  const created = await customerWriter(connector)(root, { id: userId });
  if (!created.ok && created.status !== 409) {
    throw new RevenueCatHttpError(created.status, "create_customer");
  }
}

export async function grantPromotionalEntitlement(
  userId: string,
  durationDays: number,
): Promise<{ startsAt: Date; expiresAt: Date }> {
  const config = revenueCatConfig();
  if (!config) throw new Error("RevenueCat is not configured");
  await ensureRevenueCatCustomer(userId);
  const current = await getRevenueCatAccessSnapshot(userId);
  const currentExpiry = activeEntitlementExpiry(current.entitlements, config.entitlementId);
  const period = promotionalGrantPeriod(currentExpiry, durationDays);
  const connector = new ReplitConnectors();
  const path = `/v2/projects/${encodeURIComponent(config.projectId)}/customers/${encodeURIComponent(userId)}/actions/grant_entitlement`;
  const response = await customerWriter(connector)(path, {
    entitlement_id: config.entitlementId, expires_at: period.expiresAt,
  });
  if (!response.ok) throw new RevenueCatHttpError(response.status, "grant_entitlement");
  return { startsAt: new Date(period.startsAt), expiresAt: new Date(period.expiresAt) };
}
