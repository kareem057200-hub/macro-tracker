# One coordinated Android release

Do not ask the owner to rebuild after each small change. Prepare and verify the complete release candidate, then provide one build handoff. Do not represent a successful build as proof of payments or notification delivery.

## Current integration boundaries

- Admin and mobile use the shared API server. The admin broadcast endpoint sends Expo push tickets to registered opted-in devices.
- An accepted Expo ticket is **not** proof of delivery. Push receipt validation and installed-device delivery remain required.
- Google Play real-time developer notifications (RevenueCat Pub/Sub) carry purchase events. They are **not** the Firebase/Expo push notification credentials.
- Prices come from store products through RevenueCat, not hardcoded admin values. Existing subscriber price changes follow Google Play consent/notification rules.
- The admin now supports one persistent in-app content card: draft, publish, edit, disable, and clear. It can display an existing Google Play promo code; it does not create store offers or implement a general remote-settings system.
- Store offers/codes must be configured in Google Play and tested against the purchasing user's eligibility. Never use client-only coupon discounts to grant paid entitlements.

## OTA behavior

Expo Updates is installed and configured for the linked project. The store candidate uses the `production` channel and fingerprint-based runtime compatibility.

On app launch, a compatible update is checked and downloaded without blocking startup; it normally becomes active on a later launch. This is not an immediate forced restart and does not publish changes simply because code or admin data was edited.

New native dependencies, permissions and incompatible runtime changes require a new store binary. A controlled release process must publish updates to the matching project/channel/runtime and preserve environment settings. Never ship an OTA test key to a live binary.

## Blocking checks before the combined build handoff

Use `play-production` for the public-release candidate. It inherits the store AAB,
production environment/channel, and remote auto-increment from `play-internal`,
but explicitly disables Play sandbox testing UI behavior and startup diagnostics.
Its pre-install validation enforces those flags plus the same Firebase, production
Clerk proxy and live billing requirements. This profile does not change backend
billing settings or grant access to any account. Do not label a build final solely
because this configuration validation passes.

Release blocker observed on 2026-10-30: the workspace's effective production
environment settings inherit `EXPO_PUBLIC_REVENUECAT_MODE=test` from shared.
This is a configuration inspection, not proof of the running deployment's
environment. The production paid-AI middleware explicitly rejects test mode.
Before the coordinated main-app release, scope development/test billing
separately and configure production billing as live using the environment
settings flow. Verify authenticated subscription status on the deployed service.
An Android build's live-mode setting alone cannot change this server setting.

Firebase Android client configuration is supplied through the EAS **file** variable `GOOGLE_SERVICES_JSON` in the build's environment. The pre-install hook validates its package and rejects service-account keys, copies it into the ephemeral build checkout, and updates that checkout's static app.json before native prebuild. Store builds fail explicitly if it is missing. The generated file is ignored by Git and Replit deployment. Native fingerprint-based OTA publication must use the same materialized Firebase configuration as the original binary; an unmatched fingerprint will not update that binary. The file is not the FCM v1 server credential, which is configured separately in Expo.

- Production backend reachable, correct authentication configuration and mobile API domain.
- Google Play public RevenueCat key configured for the build, production server entitlement environment aligned, and no test-key fallback.
- Google Play subscriptions/base plans created at owner-approved prices, offering and entitlement attached; verify purchase, cancel, restore, expiry and account switching.
- Correct Firebase Android configuration packaged, FCM v1 service credentials configured in Expo; opt-in, actual receipt/delivery and opt-out tested.
- Admin content is authorized, persisted, and version-checked. The mobile profile refreshes public content on focus/resume and every minute while visible; disabled/draft codes are omitted by the server. Browser verification of the signed-in editor and installed-device refresh still remains.
- OTA installed-binary compatibility and update/restart behavior verified.
- Production database changes and code merged through normal workflow; do not deploy from a task fork.

The initial AAB needed to unlock Google Play product setup may precede successful end-to-end purchase verification. Therefore "one upload only" cannot be guaranteed.

## Release build guard and remaining verification

RevenueCat read-only audit on 2026-10-29 confirmed that the Android Play Store app exists, but the project's product list contains only Test Store products. The `macro_pro` entitlement links only the Test Store `macro_monthly` and `macro_annual` products. The current `macro_pro` offering has monthly and annual packages. This does not establish a purchasable Google Play catalog; store products must be created/imported and attached before native purchase testing.

Before opening a purchase sheet the mobile client now fetches fresh server status and requires a configured backend with the same billing mode. Unavailable or mismatched backend status blocks purchase with a visible explanation. Restore remains available and still verifies access on the server. Unit tests cover both modes and failed status states; installed Google Play checkout is not verified by these tests.

The pre-install hook validates the `play-internal` build inputs before preparing Firebase: a production hostname (no protocol/path or Replit development host), a production Clerk public key, live billing mode, and a Google Play public SDK key. Errors name the setting, never print its supplied value. This checks configuration shape, not credential validity or backend availability.

The mobile build's billing mode does not configure the API server. The server independently reads `EXPO_PUBLIC_REVENUECAT_MODE`; verify its production setting before purchase testing. Its current entitlement filter intentionally excludes sandbox purchases from production access. A licensed Play tester's sandbox purchase therefore cannot by itself prove production paid-AI access; use an isolated test backend/environment for that check, not a blanket sandbox bypass in production.

Owner screenshots show production EAS variables and an uploaded FCM v1 credential, but their contents and installed-device behavior have not been independently verified. Store-side offer creation/redemption, durable push receipt tracking, store catalog readiness, and native end-to-end tests remain open. Do not describe this audit as a completed release.

## Verification of remote content

- Development schema applied with the existing Drizzle push workflow. The existing post-merge setup pushes schema changes; the production schema must also contain the new table before a binary uses this endpoint.
- Tests cover public draft/code redaction, input validation, HTTP create/edit/publish/disable/clear, and stale revision conflicts. HTTP CRUD tests use isolated storage and auth fixtures, not production accounts.
- Requests to the running development API confirm public read returns 200 and unauthenticated admin read/write return 401.
- A Play promo code is deliberately displayed only as a store-issued code. It cannot locally reduce a price or unlock paid access.

## Native Replit Clerk proxy

Replit-managed Clerk's native production SDK must use the published app's `/api/__clerk` proxy. The web bundler forwards this URL in `scripts/build.js`, but EAS builds do not run that bundler. Android release pre-install therefore adds the proxy URL to the temporary static Expo config from the production `EXPO_PUBLIC_DOMAIN`; `_layout.tsx` reads it as a fallback. Never put the Clerk secret in the mobile app.

A device recording from an installed internal build showed the startup identity gate timing out before the sign-in/app screen. The published API health endpoint responded successfully and the production Clerk proxy returned HTTP 200 in a safe unauthenticated environment probe. The previous AAB/APK build logs contained the public key/domain but no proxy URL variable. The build-config fallback addresses that mismatch; only a newly rebuilt and installed Android candidate can verify the fix. Browser preview cannot prove native Clerk session restoration.

## Android release version codes

Google Play requires a version code not previously uploaded. Keep EAS on the remote app-version source with auto-increment enabled for the Play profile, and seed `android.versionCode` at least to the latest code already uploaded. Build release candidates sequentially; overlapping EAS builds can resolve the same remote counter before either finishes.

## RevenueCat promotional write authorization

A consented ten-minute grant probe on the dedicated test account returned HTTP
403 `authorization_error` on 2026-10-30; no entitlement was created. Read calls
worked. The managed OAuth connection's requested scopes include customer read
but not `customer_information:customers:read_write`, required by the V2 grant
endpoint. Reconnecting with those same scopes does not add that permission.

After the owner supplied the scoped V2 credential, one consented ten-minute
provider grant returned 201. Read-back through the existing managed connection
confirmed active access, an exact expiry match, and visibility with the
`environment=production` filter. This verifies provider authorization, not the
published admin/coupon HTTP routes or the native paid-AI journey. No purchase
was performed. The diagnostic grant expires automatically; verify no remaining
active diagnostic access after expiry without deleting subscription history.

The scheduled read-back after the ten-minute expiry succeeded: both the
unfiltered active-entitlements query and the production-filtered query returned
zero items. Diagnostic access has ended; subscription history was retained.

## Handoff boundary

The owner approved preparing the code fixes for merge separately from live
verification. No server deployment was performed from the task workspace.
The published conditional-header GET, authenticated synthetic diary write/read
and cleanup remain unverified and must be completed after the normal main-app
release. Likewise, successful provider grant/expiry probes are not proof that
the published dashboard, coupon route or paid-AI flow works end to end.

The Android candidate uses `play-production` and automatic remote versioning.
Server-side changes and the server-only customer-write credential are not
delivered by an Android AAB; validate production configuration separately.

Customer creation and grants can use a separately scoped RevenueCat V2 secret
stored only on the API server as `REVENUECAT_CUSTOMER_WRITE_KEY`. Grant it
Customer Information / Customers Read & Write for the same RevenueCat project.
Never place it in mobile/EAS public variables or the browser. Reads continue
through the managed connector. Invalid secret responses are not retried with
another credential, to avoid duplicate grants after ambiguous failures.

Provision the secret using the secure settings flow for the environment being
tested; a development secret is not proof of production configuration. Run
`checkRevenueCatReadiness.ts` read-only first. Run the API server's standalone
`src/scripts/probe-temporary-entitlement.ts` via the scripts workspace's `tsx`
only with explicit consent for the supplied dedicated test-account ID and its
`--consented-ten-minutes` flag. It refuses existing access, attempts one grant,
and verifies the fixed expiry; it never purchases or charges.
