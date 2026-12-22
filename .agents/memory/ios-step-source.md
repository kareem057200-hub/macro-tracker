---
name: iPhone step source
description: The user's approved iPhone step-tracking source and privacy boundary.
---

Use the iPhone's Core Motion pedometer for on-device step counts. This is not a connection to Apple Health or HealthKit, and step counts must not be described as HealthKit-synced or uploaded to the Macros account. Keep this feature iOS-only unless a real Android Health Connect integration is implemented.

**Why:** The user approved Core Motion after being told it differs from Apple Health and HealthKit.

**How to apply:** Keep UI and release notes explicit about the sensor source and local-only handling; do not imply access to Apple Watch or other Apple Health records.
