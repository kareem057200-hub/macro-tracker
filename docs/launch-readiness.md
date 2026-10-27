# Notifications and subscriptions readiness

Audit date: 2026-10-27. **Status: blocked; not approved for launch.**

This is a configuration audit, not proof of successful delivery or purchases.
No prices, identifiers, products, or live billing settings were changed.
The previously authorized RevenueCat connection was attached for read-only checks.

## Verified against RevenueCat

- The connected account can access the server-configured project `proj3e0b7997` (`macrox`). Access does not establish legal ownership or payout ownership.
- The configured client public key matches that project's Test Store (key not recorded).
- Shared billing mode is `test`.
- Server entitlement `entlac6e283389` has lookup key `macro_pro`, matching the client.
- Current active offering `macro_pro` links `$rc_monthly` to `macro_monthly` (P1M) and `$rc_annual` to `macro_annual` (P1Y).
- Both products are active Test Store products and linked to the expected entitlement.
- The provider returned no indicative price for either selected product. The approved SAR 14.80/month and SAR 99.80/year prices therefore remain unverified. No price was modified.
- Other scaffold products exist but are not attached to the current offering.
- There is no iOS RevenueCat app in this project. The Android app specifies `com.macros.nutritiontracker`, but Play service-account credentials are not configured, and the listed products belong only to Test Store.

## Code inspection

- Client identifies RevenueCat customers with the signed-in account, serializes identity changes, and asks the server to verify purchases/restores.
- Server checks environment, entitlement, access, pending payment, and expiry. Test-mode subscriptions cannot unlock production AI.
- UI displays provider `priceString`, not hardcoded prices.
- Client currently reads only the Test Store key even when mode is live. Live-mode migration needs explicit approval and platform-specific configuration before release.
- Notification opt-in checks for an Expo project ID before requesting permission, creates an Android channel, obtains a push token, and registers it. Opt-out removes the server registration before clearing local state.
- Registration validates token format; it does not prove token/project ownership.
- Broadcast code counts Expo ticket acceptance, not actual device delivery. It does not retrieve delivery receipts.

## Blocked verification

The checked-in `app.json` has the notifications plugin, but no Expo owner/project ID, iOS bundle identifier, or Android package identifier. A build may receive additional configuration elsewhere; no installed build or confirmed build identity was available for this audit.

Still required:

1. Confirm that the connected RevenueCat project and store accounts belong to the intended owner; confirm the intended Expo project and unchanged app identifiers.
2. Supply an existing configured installed test build and test device access. Verify denied permission, granted permission, registration, actual receipt in foreground/background, and opt-out preventing further delivery. Use an isolated recipient, not a broadcast to real users.
3. In Test Store, verify displayed prices, monthly/annual purchases, cancellation, restoration, expiration, server entitlement activation, and account switching. No purchase was executed during this audit.
4. Before store release, repeat purchases/restores with the target store's sandbox and correctly linked products. Test Store configuration alone is insufficient for store readiness.

## Local checks

The existing subscription-presentation tests were located but did not run: installed Node 20 does not support `--experimental-strip-types`, and `tsx` is not available in the API workspace. Neither invocation constitutes a passing test. No dependencies were changed for this audit.
