---
name: Expo push testing prerequisites
description: What must be configured before validating real push notifications for the mobile app.
---

The Expo Go and web previews can render notification controls without proving that remote push works. Expo push registration needs a configured project ID and an installed build supported for the target platform. An Expo API acceptance response is not confirmation that a phone displayed the notification.

**Why:** The Replit preview is not a real installed recipient, and Expo Go does not validate the push path for this SDK.

**How to apply:** Before claiming broadcasts work end to end, confirm the supported installed build has a project ID, grant permission, register its token, receive a test notification, and verify opt-out removes the token. Use the Replit-supported publishing flow rather than direct EAS CLI commands.

The owner explicitly approved using `com.macros.nutritiontracker` and the existing Expo project now linked in app configuration for the Android test build.

**Why:** These identities were confirmed by the owner, rather than chosen from an imported configuration without consent.

**How to apply:** Preserve these identities for subsequent builds. This approval is not permission to activate live billing or submit the app to stores.
