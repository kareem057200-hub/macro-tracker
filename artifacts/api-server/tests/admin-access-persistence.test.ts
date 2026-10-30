import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { eq } from "drizzle-orm";
import { accessGrantsTable, db, pool } from "@workspace/db";
import { ADMIN_ADJUST_SOURCE, effectiveAdminAccess, getAdminAccessPolicy } from "../src/lib/admin-access-policy";

test("administrative expiry persists independently of purchases and reset preserves audit history", async () => {
  // No real Clerk/RevenueCat customer, purchase or existing account is modified.
  const userId = `local-policy-test-${randomUUID()}`;
  const providerExpiry = new Date(Date.now() + 30 * 86_400_000).toISOString();
  const insert = async (status: string, expiresAt: Date) => {
    const [event] = await db.insert(accessGrantsTable).values({
      userId, source: ADMIN_ADJUST_SOURCE, sourceRef: randomUUID(),
      durationDays: status === "reset" ? 0 : -7, startsAt: new Date(),
      expiresAt, status, reason: "Automated isolated policy test",
    }).returning();
    return event;
  };
  try {
    assert.equal(await getAdminAccessPolicy(userId), null);
    const cutoff = new Date(Date.now() - 1000);
    const expired = await insert("adjusted", cutoff);
    const stored = await getAdminAccessPolicy(userId);
    assert.equal(stored?.id, expired.id);
    assert.equal(stored?.expiresAt.toISOString(), cutoff.toISOString());
    assert.equal(effectiveAdminAccess(providerExpiry, stored).active, false);
    const reset = await insert("reset", new Date());
    const latest = await getAdminAccessPolicy(userId);
    assert.equal(latest?.id, reset.id);
    assert.deepEqual(effectiveAdminAccess(providerExpiry, latest),
      { adjusted: false, expiresAt: providerExpiry, active: true });
    const history = await db.select().from(accessGrantsTable).where(eq(accessGrantsTable.userId, userId));
    assert.equal(history.length, 2);
    assert.equal(history.find((event) => event.id === expired.id)?.status, "adjusted");
  } finally {
    await db.delete(accessGrantsTable).where(eq(accessGrantsTable.userId, userId));
    await pool.end();
  }
});
