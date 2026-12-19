---
name: Android Health Connect boundary
description: Expo Pedometer limits on Android and how to represent health-sync status accurately.
---

Expo Sensors can subscribe to live Android pedometer updates, but its historical `getStepCountAsync` query is iOS-only. Live steps observed while the app is open are not a reliable replacement for Android Health Connect history.

**Why:** The user expects daily device-health steps, not an incomplete counter that misses steps when the app is closed.

**How to apply:** Before promising Android Health Connect, verify that the required native integration is allowed by the app's Expo compatibility/build constraints. Keep the UI disconnected until actual permission and Health Connect data reads work; never label live sensor counts as a Health Connect sync.
