import { and, desc, eq } from "drizzle-orm";
import { accessGrantsTable, db } from "@workspace/db";

// Administrative access decisions, NOT a copy of purchases or store billing.
// Append-only events keep the reason/history and prevent expired caps reverting
// silently to a longer store entitlement. Only an explicit reset removes a cap.
export const ADMIN_ADJUST_SOURCE = "admin_adjust";

export function accessSnapshotMatches(
  current: { adjustmentRevision: number; expiresAt: string | null },
  expected: { revision: number; expectedExpiresAt: Date | null },
) {
  if (current.adjustmentRevision !== expected.revision) return false;
  if (current.expiresAt === null || expected.expectedExpiresAt === null) {
    return current.expiresAt === null && expected.expectedExpiresAt === null;
  }
  // The generated request validator coerces date-time JSON strings into Date.
  // Compare instants, never a serialized string to a Date object.
  return Date.parse(current.expiresAt) === expected.expectedExpiresAt.getTime();
}

export async function getAdminAccessPolicy(userId: string) {
  const [event] = await db.select().from(accessGrantsTable).where(and(
    eq(accessGrantsTable.userId, userId),
    eq(accessGrantsTable.source, ADMIN_ADJUST_SOURCE),
  )).orderBy(desc(accessGrantsTable.id)).limit(1);
  return event ?? null;
}

export function effectiveAdminAccess(
  providerExpiry: string | null,
  policy: { status: string; expiresAt: Date } | null,
  now = Date.now(),
) {
  const adjusted = policy?.status === "adjusted";
  const additive = policy?.status === "additive";
  const policyExpiry = adjusted || additive ? policy.expiresAt.toISOString() : null;
  const expiresAt = adjusted
    ? policyExpiry
    : additive
      ? [providerExpiry, policyExpiry].filter((value): value is string => value !== null)
        .sort((left, right) => Date.parse(right) - Date.parse(left))[0] ?? null
      : providerExpiry;
  return { adjusted: adjusted || additive, expiresAt, active: expiresAt !== null && Date.parse(expiresAt) > now };
}

export function manualAccessFallback(
  policy: { status: string; expiresAt: Date; id?: number } | null,
  now = Date.now(),
) {
  if (!policy || (policy.status !== "adjusted" && policy.status !== "additive")) return null;
  const access = effectiveAdminAccess(null, policy, now);
  return {
    active: access.active,
    expiresAt: access.expiresAt,
    adjusted: access.adjusted,
    adjustmentRevision: policy.id ?? 0,
    storeActive: false,
    periodDays: null,
    daysRemaining: access.expiresAt ? Math.max(0, Math.ceil((Date.parse(access.expiresAt) - now) / 86_400_000)) : null,
    providerUnavailable: true,
  };
}

export function adjustedAccessExpiry(currentExpiry: string | null, deltaDays: number, now = Date.now()) {
  if (!Number.isInteger(deltaDays) || deltaDays === 0 || Math.abs(deltaDays) > 365) {
    throw new Error("Invalid adjustment");
  }
  const base = Math.max(now, currentExpiry ? Date.parse(currentExpiry) : now);
  if (deltaDays < 0 && base <= now) throw new Error("No active days to reduce");
  return new Date(Math.max(now, base + deltaDays * 86_400_000));
}
