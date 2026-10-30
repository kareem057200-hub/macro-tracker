---
name: Google Play sandbox billing
description: Keep Google Play license-test checkout and RevenueCat sandbox verification distinct from public billing.
---

For internal Google Play license testing, the mobile app still uses its Google Play RevenueCat key and Play Store products, while the API checks RevenueCat's sandbox transactions. Treat these as separate layers rather than requiring their mode labels to match.

**Why:** Requiring the client store mode and server transaction environment to be identical blocked checkout before Google Play opened, even though the correct Play products were available.

**How to apply:** Permit the live Play key with sandbox verification only in the internal Android testing build; keep sandbox purchases from unlocking production AI. Before any public rollout, switch the API to production verification and ensure the internal-only exception is not used as a substitute for that cutover.
