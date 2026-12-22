---
name: Android release version codes
description: Keep Google Play version codes unique across EAS Android builds.
---
Use EAS remote app-version source with auto-increment for store builds, and seed `android.versionCode` at or above the latest version already uploaded to Google Play. Do not start the AAB and APK release builds simultaneously; both can read the same remote version and produce duplicate codes.

**Why:** Parallel store/distribution builds both finished with the same Android version code even though auto-increment was enabled. Google Play cannot accept a duplicate code.

**How to apply:** Check the latest Play-uploaded code before release, build the Play AAB first, then queue a separate APK only after the AAB's version has advanced.

Before internal purchase testing, verify the current RevenueCat offering packages contain products for the Google Play app, not only Test Store products. The user prefers one complete candidate build after code and store setup are ready, rather than repeated uploads.

**Why:** The correct offering and entitlement can exist while Play billing still has no Play-linked products; the user explicitly asked to avoid frequent replacement builds.

**How to apply:** Inspect product `app_id` and package links before queuing the next Android build. Resolve catalog blockers first, then build one AAB and any later APK sequentially.
