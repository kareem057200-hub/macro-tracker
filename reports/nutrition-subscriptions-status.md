# Nutrition and subscription implementation status

## Implemented
- Verified USDA CC0 references: raw yellow peach FDC169928 (39 kcal, .91g protein, 9.54g carbohydrate, .25g fat per100g); raw apple with skin FDC171688 (52 kcal, .26g protein, 13.8g carbohydrate, .17g fat).
- Text fallback requests a catalog selection or label instead of generating changing numbers. This is a conservative two-food starting reference set, not universal natural-food recognition. Existing Open Food Facts search remains available separately.
- Quick entry Arabic digit parsing, stale-request invalidation, per100-unit versus portion labels, single-save guard, manual-edit provenance downgrade.
- RevenueCat test offering macro_pro with SAR14.80 monthly and SAR99.80 annual; checked prices through the provider. UI prices and titles come from the selected offering; no fallback to scaffold products.
- Server reads current subscription state from RevenueCat, filters entitlement/environment/access/expiry, and rejects unauthenticated paid AI. No webhook-derived local state to get out of order. Test purchases can exercise owner-funded AI in development, never unlock production AI.
- Old per-IP AI request-count limits removed from AI routes; authenticated subscriber requests are serialized per process. Test mode intentionally keeps production billable AI unavailable until live payments are configured, while reference lookup remains free. Do not publish this subscription rollout as live-ready.

## Verified
- Typechecks for API, mobile and scripts.
- Reference and entitlement tests; existing manual-input tests.
- Browser: five identical peach requests, apple, changing to300g, Arabic digits, unspecified salad, stale-response mock, signed-out subscription page, real unauthenticated coach rejection.

## Not verified or not enabled
- Provider-backed test purchase/restore and subscriber-active API response: the browser tester could not attach its synthetic Clerk session to the Expo origin.
- Diary reload end-to-end: tester stopped at profile setup; direct-route back-navigation warning corrected separately.
- Store-native purchase, renew/refund/expiry flows on a device.
- Live Apple/Google apps, merchant setup and credentials, live products, live purchasing and publishing. Only a RevenueCat test store is configured.
- Distributed concurrency protection across autoscaled processes. Current in-flight guard is per process; do not call this financially unlimited or abuse-proof.
- Photo-label recognition still requires review; the AI reader cannot guarantee exact numbers or reproducibility across different images.

No real purchases, notifications, or live AI requests were made in the browser test. No real user data was changed.
