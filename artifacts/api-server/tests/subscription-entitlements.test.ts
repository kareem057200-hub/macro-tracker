import assert from "node:assert/strict";
import test from "node:test";
import { activeEntitlementExpiry, listItems, promotionalGrantPeriod, RevenueCatHttpError } from "../src/lib/revenuecat-access";
import { validSubscriptions, subscriptionVerificationIssue, isDevelopmentAiPreviewAllowed } from "../src/lib/subscriptions";

const now = Date.UTC(2026, 9, 30);
test('inactive payment reasons distinguish sandbox, admin expiry and store pending', () => {
  const input = { active: false, adjusted: false, mode: 'live' as const, sandboxPurchase: false, pendingPayment: false };
  assert.equal(subscriptionVerificationIssue(input), 'none');
  assert.equal(subscriptionVerificationIssue({ ...input, sandboxPurchase: true }), 'test_purchase');
  assert.equal(subscriptionVerificationIssue({ ...input, pendingPayment: true }), 'pending_payment');
  assert.equal(subscriptionVerificationIssue({ ...input, sandboxPurchase: true, adjusted: true }), 'admin_adjustment');
  assert.equal(subscriptionVerificationIssue({ ...input, sandboxPurchase: true, mode: 'test' }), 'none');
  assert.equal(subscriptionVerificationIssue({ ...input, sandboxPurchase: true, adjusted: true, active: true }), 'none');
});

test('AI preview access is opt-in and development-only', () => {
  assert.equal(isDevelopmentAiPreviewAllowed(true, 'development'), true);
  assert.equal(isDevelopmentAiPreviewAllowed(false, 'development'), false);
  assert.equal(isDevelopmentAiPreviewAllowed(true, 'production'), false);
});

test("provider failures expose status and operation without response or customer data", () => {
  const error = new RevenueCatHttpError(403, 'grant_entitlement');
  assert.equal(error.status, 403);
  assert.equal(error.operation, 'grant_entitlement');
  assert.equal(error.message, 'RevenueCat request failed (403)');
});

test("RevenueCat subscription reads retry a transient rate limit before marking a member unavailable", async () => {
  const statuses = [429, 200];
  let attempts = 0;
  const connector = {
    proxy: async () => {
      attempts++;
      const status = statuses.shift() ?? 500;
      return new Response(JSON.stringify({ items: [{ id: "sub-1" }] }), {
        status, headers: { "Content-Type": "application/json" },
      });
    },
  };

  const result = await listItems<{ id: string }>(
    connector as never, "/v2/projects/project/customers/user", "subscriptions",
  );
  assert.deepEqual(result, [{ id: "sub-1" }]);
  assert.equal(attempts, 2);
});

test("RevenueCat subscription reads keep permanent client failures explicit", async () => {
  let attempts = 0;
  const connector = {
    proxy: async () => {
      attempts++;
      return new Response("{}", { status: 403 });
    },
  };
  await assert.rejects(
    listItems(connector as never, "/v2/projects/project/customers/user", "subscriptions"),
    (error: unknown) => error instanceof RevenueCatHttpError && error.status === 403,
  );
  assert.equal(attempts, 1);
});

test("active entitlement expiry ignores other entitlements and expired access", () => {
  assert.equal(activeEntitlementExpiry([
    { entitlement_id: "macro_pro", expires_at: now + 10_000 },
    { entitlement_id: "macro_pro", expires_at: now - 1 },
    { entitlement_id: "other", expires_at: now + 1_000_000 },
  ], "macro_pro", now), now + 10_000);
  assert.equal(activeEntitlementExpiry([{ entitlement_id: "macro_pro", expires_at: now - 1 }], "macro_pro", now), null);
});

test("valid subscriptions require the matching environment and verified entitlement", () => {
  const base = {
    environment: "sandbox",
    gives_access: true,
    pending_payment: false,
    current_period_starts_at: now - 10,
    current_period_ends_at: now + 10_000,
    entitlements: { items: [{ id: "macro_pro" }] },
  };
  assert.equal(validSubscriptions([base], "macro_pro", "sandbox", now).length, 1);
  assert.equal(validSubscriptions([{ ...base, environment: "production" }], "macro_pro", "sandbox", now).length, 0);
  assert.equal(validSubscriptions([{ ...base, pending_payment: true }], "macro_pro", "sandbox", now).length, 0);
  assert.equal(validSubscriptions([{ ...base, entitlements: { items: [{ id: "other" }] } }], "macro_pro", "sandbox", now).length, 0);
});

test("live AI access accepts verified production access, not sandbox or expired purchases", () => {
  const paid = {
    environment: "production",
    gives_access: true,
    pending_payment: false,
    current_period_ends_at: now + 10_000,
    entitlements: { items: [{ id: "macro_pro" }] },
  };
  assert.equal(validSubscriptions([paid], "macro_pro", "production", now).length, 1);
  for (const invalid of [
    { ...paid, environment: "sandbox" },
    { ...paid, current_period_ends_at: now },
    { ...paid, current_period_ends_at: now - 1 },
    { ...paid, gives_access: false },
    { ...paid, pending_payment: true },
    { ...paid, entitlements: { items: [] } },
  ]) {
    assert.equal(validSubscriptions([invalid], "macro_pro", "production", now).length, 0);
  }
});

test("promotional grant starts after existing active access and uses the requested day count", () => {
  const futureExpiry = now + 5 * 86_400_000;
  const period = promotionalGrantPeriod(futureExpiry, 30, now);
  assert.equal(period.startsAt, futureExpiry);
  assert.equal(period.expiresAt, futureExpiry + 30 * 86_400_000);
  assert.throws(() => promotionalGrantPeriod(null, 0, now), /Invalid promotional duration/);
});
