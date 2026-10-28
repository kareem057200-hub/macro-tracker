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

The initial audit found no Expo owner/project ID, iOS bundle identifier, or Android package identifier in `app.json`. Following explicit owner approval, the Android package and existing Expo project have now been linked locally. The iOS identifier is still unset. No successful installed build has been verified.

### Android build preparation update

- The owner clarified that no test APK is available and requested creating one.
- The previous Expo build failed during dependency installation: its pnpm 8 could not read lockfile version 9. The preview profile now selects pnpm 10.26.1, Node 22.23.3, and the latest Android build image.
- Build profile remains `preview`, internal APK, test billing, with no store submission profile. The Expo GitHub build base directory must be `artifacts/macro-tracker`.
- Approved Android package: `com.macros.nutritiontracker`. Approved existing Expo project ID: `77f6f801-ef58-4cdb-b8e7-54673d74d9c8`.
- GitHub access is confirmed through the secure Git provider proxy. The general integration connection helper did not expose this source-control connection; that was not evidence of a disconnected account. The approved `app.json` and updated `eas.json` have been pushed to the separate branch `android-apk-preview-20261028`. GitHub main was not modified.
- The owner's Expo screenshots confirm the three client environment variables were saved in `preview`. The supplied development backend returned HTTP 200 with `status: ok` at `/api/healthz`. This proves reachability at the time of the check, not authenticated app access or a durable production backend. Never copy server secrets into the mobile bundle.
- The owner started Android and iOS builds from the corrected branch on 2026-10-28 and explicitly requested leaving both running. Android build `f7b36ac9-16c0-44b1-8528-bdba36ca1c14` finished successfully, producing an APK (version 1.0.0, version code 1). Its job metadata reports `development`, but build output explicitly confirms all three client variables were loaded from the `preview` environment. No installed-device behavior has been verified yet.
- iOS build `0cfb1313-8520-464d-956d-a047d247d60c` failed because `ios.bundleIdentifier` is required for GitHub-triggered builds. No iOS artifact was produced. Do not invent an iOS identifier or change signing configuration without approval.
- Android push also requires matching Firebase client configuration and FCM delivery credentials. These have not been verified; linking an Expo project ID alone does not enable delivery.

Still required:

1. Confirm that the connected RevenueCat project and store accounts belong to the intended owner; confirm the intended Expo project and unchanged app identifiers.
2. Supply an existing configured installed test build and test device access. Verify denied permission, granted permission, registration, actual receipt in foreground/background, and opt-out preventing further delivery. Use an isolated recipient, not a broadcast to real users.
3. In Test Store, verify displayed prices, monthly/annual purchases, cancellation, restoration, expiration, server entitlement activation, and account switching. No purchase was executed during this audit.
4. Before store release, repeat purchases/restores with the target store's sandbox and correctly linked products. Test Store configuration alone is insufficient for store readiness.

## Local checks

### Downloaded APK inspection

Following the owner's request, the current Expo simulator documentation was read and the official `eas-simulator` skill was installed from the Expo skills repository under `.local`. The standard skills installer required a newer Node runtime, so the official repository was cloned and the skill linked locally instead.

The requested `npx --yes eas-cli@latest simulator:availability --json` was executed from the mobile app directory. It failed with project authorization denied, rather than returning an availability result. `whoami` confirmed the CLI uses Replit's managed identity, not the owner's Expo account. That session was left unchanged. The earlier account-connected Expo simulator call separately reported the feature unavailable. No simulator was started and no screenshots or recording were captured.

The successful Android artifact was downloaded and inspected directly (not run).
SHA-256: `3a273ac86476758bd3cc4d3f1c2d78df88f07d967e5c790632fb9f14d6f953dc`.

- ZIP integrity passed; Android manifest and bundled JavaScript are present.
- Native libraries include arm64-v8a, armeabi-v7a, x86, and x86_64.
- Compiled resources contain neither `google_app_id` nor `gcm_defaultSenderId` nor Firebase `project_id`. Combined with the absent Firebase client configuration in the source, this is a push-readiness blocker requiring Firebase/FCM configuration and a rebuilt APK. It is not a measured delivery test.
- The owner authorized a maximum 20-minute Android simulator test. Expo rejected session creation because EAS Simulator is not yet available on this account. A subsequent session listing was empty. No device session was started and no runtime tests were executed.
- Startup, authentication, notification permission/delivery, purchases, restore, and expiry remain unverified on an installed device. Browser testing cannot substitute for these native checks.

The existing subscription-presentation tests were located but did not run: installed Node 20 does not support `--experimental-strip-types`, and `tsx` is not available in the API workspace. Neither invocation constitutes a passing test. No dependencies were changed for this audit.
