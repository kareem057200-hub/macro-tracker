# Android startup diagnostic build

This build is for diagnosing the startup failure shown in the owner's device recording. It does not fix or verify that failure by itself.

## Expo Build from GitHub

- Git ref: `android-diagnostic-20261028`
- Project base directory (unchanged): `artifacts/macro-tracker`
- Platform: **Android only**
- EAS build profile: `diagnostic`
- Environment: `Preview`
- Automatically submit to stores: **off**

The diagnostic profile inherits the APK preview settings and adds only the explicit startup diagnostics flag. RevenueCat remains in test mode. Existing Preview environment variables are still needed.

No package identifier, price, or signing identity changes are needed. Install the APK over the existing app using the same signing credentials. If Android refuses the update, stop and investigate signing/version compatibility rather than uninstalling or clearing private local data.

If startup fails, the error boundary shows Arabic instructions, an allowlisted failure category and an opaque fingerprint (`DIAG-1`). It does not render raw error messages, stack traces, URLs, keys or account identifiers, and sends no diagnostic data to a server. Send a screenshot of this diagnostic screen.

The diagnostic UI intentionally needs no theme hook, safe-area context, auth context, font load or icon font, so failures in those dependencies cannot prevent this screen rendering. Native process crashes that happen before React mounts cannot be captured by this boundary.

## Verification

- `pnpm --filter @workspace/macro-tracker run typecheck`
- `pnpm --filter @workspace/macro-tracker exec node --test tests/startup-diagnostic.test.mjs`

Physical-device startup, notification delivery and subscription purchase/restore tests remain outstanding. A successful source check or browser preview is not proof of APK startup.
