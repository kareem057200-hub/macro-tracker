---
name: Android release version codes
description: Keep Google Play version codes unique across EAS Android builds.
---
Use EAS remote app-version source with auto-increment for store builds, and seed `android.versionCode` at or above the latest version already uploaded to Google Play. Do not start the AAB and APK release builds simultaneously; both can read the same remote version and produce duplicate codes.

**Why:** Parallel store/distribution builds both finished with the same Android version code even though auto-increment was enabled. Google Play cannot accept a duplicate code.

**How to apply:** Check the latest Play-uploaded code before release, build the Play AAB first, then queue a separate APK only after the AAB's version has advanced.
