---
name: Subscription pricing
description: User-approved pricing and payment direction for ماكروز.
---
The owner wants administrators to increase or reduce access days for **all** subscriptions, including paid store subscribers.

**Why:** The owner explicitly chose all subscriptions after being told that reducing in-app access does not cancel Google Play renewal or refund payments.

**How to apply:** Treat these as administrative application-access decisions, not changes to store billing or duplicate purchase records. Show the billing warning and reduction confirmation. Keep the adjusted expiry authoritative, even through renewal or expiry, until an explicit reset returns to RevenueCat truth.

The current Play Store prices are SAR 16.99 monthly and SAR 114.99 annually; these supersede the earlier approved figures of SAR 14.80 and SAR 99.80.

**Why:** On 2026-10-30, the owner explicitly chose to keep the prices shown in Google Play Console after being told they differed from the earlier approved figures.

**How to apply:** Use these as the current target when configuring subscription products, verify localized store pricing, and never hardcode prices into UI.

The owner agreed to collecting subscription proceeds into their account and paying Replit AI usage separately.

**Why:** User explicitly accepted this model after clarification that subscription receipts do not automatically fund Replit credits.

**How to apply:** Do not claim that customer payments go directly to Replit or that usage is cost-free; test purchases without real charges before production activation.

Public Google Play releases must be final, without experimental-version messaging, and AI must be available to accounts with a verified active subscription.

**Why:** The owner explicitly requested a final Google Play version and subscriber-only AI.

**How to apply:** Use the production release profile with sandbox purchase UI and startup diagnostics disabled. Keep server-side subscription verification enabled and align the published server billing mode with live store billing; rebuilding the phone app does not update the published server.

The owner requested preparing real payments for final testing and delivering future basic changes, including subscription prices, without requiring a new app installation wherever supported.

**Why:** The owner explicitly requested real billing rather than temporarily disabling subscriptions, and wants remote updates for routine changes.

**How to apply:** Preserve the approved prices. Confirm platform store readiness before enabling billing. Read prices from the store and distinguish remote configuration and compatible over-the-air changes from native changes requiring a store build. Never promise silent price changes for existing subscribers or that every change can ship over the air.

RevenueCat Test Store keys must not initialize the native SDK in release builds, including internally distributed APKs.

**Why:** An installed APK displayed RevenueCat's “Wrong API Key” dialog and deliberately exited. Internal distribution does not make a release binary a debug build.

**How to apply:** Use platform-specific store keys for release builds and store sandbox testers for purchase testing. Fail visibly without initializing the SDK if the platform key is missing or wrong; never fall back to a Test Store key.

The owner repeatedly requested a complete, coordinated candidate before another build, with admin-to-app integration as the priority, rather than rebuilding after individual fixes.

**Why:** The owner wants to avoid repeated uploads and installations.

**How to apply:** Gather external prerequisites together, complete independent implementation before handing off a build, and clearly separate verified readiness from blockers. Explain any unavoidable initial store upload or native rebuild rather than promising one upload will always suffice.

The owner wants the public-release experience as an ordinary downloading user, with AI remaining subscription-gated and no special access for their account.

**Why:** The owner explicitly rejected a specially activated testing experience and requested a complete public-release candidate.

**How to apply:** Do not grant account-specific access or bypass subscription checks to make a demo succeed. Keep public-release settings distinct from sandbox-specific behavior, and disclose any unresolved release verification.
