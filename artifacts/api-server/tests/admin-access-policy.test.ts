import assert from "node:assert/strict";
import test from "node:test";
import { accessSnapshotMatches, adjustedAccessExpiry, effectiveAdminAccess, manualAccessFallback } from "../src/lib/admin-access-policy";
import { AdjustAdminUserAccessBody } from "@workspace/api-zod";

const now = Date.UTC(2026, 9, 30);
const day = 86_400_000;
const iso = (days: number) => new Date(now + days * day).toISOString();

test("request-validator date coercion does not create a false adjustment conflict", () => {
  for (const action of ["adjust", "reset"] as const) {
    const input = AdjustAdminUserAccessBody.parse({
      action, deltaDays: action === "reset" ? 0 : -7,
      reason: "تصحيح مدة الوصول", revision: 3, expectedExpiresAt: iso(30),
    });
    assert.ok(input.expectedExpiresAt instanceof Date);
    assert.equal(accessSnapshotMatches({ adjustmentRevision: 3, expiresAt: iso(30) }, input), true);
    assert.equal(accessSnapshotMatches({ adjustmentRevision: 4, expiresAt: iso(30) }, input), false);
    assert.equal(accessSnapshotMatches({ adjustmentRevision: 3, expiresAt: iso(31) }, input), false);
    assert.equal(accessSnapshotMatches({ adjustmentRevision: 3, expiresAt: null }, input), false);
  }
});

test("snapshot matching distinguishes null expiry and compares equivalent timezone representations", () => {
  const input = AdjustAdminUserAccessBody.parse({
    action: "adjust", deltaDays: 7, reason: "إضافة أيام", revision: 0, expectedExpiresAt: null,
  });
  assert.equal(accessSnapshotMatches({ adjustmentRevision: 0, expiresAt: null }, input), true);
  assert.equal(accessSnapshotMatches({ adjustmentRevision: 0, expiresAt: iso(30) }, input), false);
  assert.equal(accessSnapshotMatches(
    { adjustmentRevision: 0, expiresAt: "2026-10-30T03:00:00+03:00" },
    { revision: 0, expectedExpiresAt: new Date("2026-10-30T00:00:00.000Z") },
  ), true);
});

test("adding days extends existing access; free and expired accounts start now", () => {
  assert.equal(adjustedAccessExpiry(iso(30), 7, now).toISOString(), iso(37));
  assert.equal(adjustedAccessExpiry(null, 7, now).toISOString(), iso(7));
  assert.equal(adjustedAccessExpiry(iso(-10), 7, now).toISOString(), iso(7));
});

test("reducing days subtracts from access and clamps immediate revocation to now", () => {
  assert.equal(adjustedAccessExpiry(iso(30), -7, now).toISOString(), iso(23));
  assert.equal(adjustedAccessExpiry(iso(2), -7, now).toISOString(), iso(0));
  assert.throws(() => adjustedAccessExpiry(null, -1, now), /No active days/);
  assert.throws(() => adjustedAccessExpiry(iso(-1), -1, now), /No active days/);
});

test("adjustment limits reject zero, fractions, invalid numbers and overflows", () => {
  for (const invalid of [0, 1.1, -1.1, 366, -366, Infinity, NaN]) {
    assert.throws(() => adjustedAccessExpiry(iso(30), invalid, now));
  }
  assert.equal(adjustedAccessExpiry(null, 365, now).toISOString(), iso(365));
});

test("manual cap wins over paid and promotional expiry, even after renewal and expiry", () => {
  const policy = { status: "adjusted", expiresAt: new Date(iso(5)) };
  assert.deepEqual(effectiveAdminAccess(iso(30), policy, now), { adjusted: true, active: true, expiresAt: iso(5) });
  assert.deepEqual(effectiveAdminAccess(iso(365), policy, now + 6 * day), { adjusted: true, active: false, expiresAt: iso(5) });
});

test("extension unlocks access without a purchase and reset returns provider truth", () => {
  const policy = { status: "adjusted", expiresAt: new Date(iso(7)) };
  assert.equal(effectiveAdminAccess(null, policy, now).active, true);
  assert.deepEqual(effectiveAdminAccess(iso(30), { ...policy, status: "reset" }, now),
    { adjusted: false, active: true, expiresAt: iso(30) });
  assert.equal(effectiveAdminAccess(null, { ...policy, status: "reset" }, now).active, false);
  assert.equal(effectiveAdminAccess(iso(0), policy, now + 7 * day).active, false);
});

test("an additive admin grant never shortens store access and remains usable during provider outages", () => {
  const policy = { id: 9, status: "additive", expiresAt: new Date(iso(7)) };
  assert.deepEqual(effectiveAdminAccess(iso(30), policy, now), {
    adjusted: true, active: true, expiresAt: iso(30),
  });
  assert.deepEqual(manualAccessFallback(policy, now), {
    active: true, expiresAt: iso(7), adjusted: true, adjustmentRevision: 9,
    storeActive: false, periodDays: null, daysRemaining: 7, providerUnavailable: true,
  });
  assert.equal(manualAccessFallback({ ...policy, status: "reset" }, now), null);
});

test("generated request contract validates signed integer duration, reason and revision", () => {
  const input = { action: "adjust", deltaDays: -7, reason: "تعويض للعضو", revision: 0, expectedExpiresAt: iso(30) };
  assert.equal(AdjustAdminUserAccessBody.safeParse(input).success, true);
  for (const patch of [{ deltaDays: -366 }, { deltaDays: 1.5 }, { reason: "ا" }, { revision: -1 }, { action: "delete" }]) {
    assert.equal(AdjustAdminUserAccessBody.safeParse({ ...input, ...patch }).success, false);
  }
});
