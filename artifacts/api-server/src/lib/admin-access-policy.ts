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
  const expiresAt = adjusted ? policy.expiresAt.toISOString() : providerExpiry;
  return { adjusted, expiresAt, active: expiresAt !== null && Date.parse(expiresAt) > now };
}

export function adjustedAccessExpiry(currentExpiry: string | null, deltaDays: number, now = Date.now()) {
  if (!Number.isInteger(deltaDays) || deltaDays === 0 || Math.abs(deltaDays) > 365) {
    throw new Error("Invalid adjustment");
  }
  const base = Math.max(now, currentExpiry ? Date.parse(currentExpiry) : now);
  if (deltaDays < 0 && base <= now) throw new Error("No active days to reduce");
  return new Date(Math.max(now, base + deltaDays * 86_400_000));
}
