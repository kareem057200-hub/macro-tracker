# Subscription entry and personal targets

## Implemented
- Home circular subscription shortcut beside the brand and a nonblocking subscription card; both open the existing subscription route.
- Verified active/inactive states only from configured successful server responses. Unknown/loading/offline/error/unavailable and signed-out states remain distinct.
- Test-mode notice uses the configured mode while signed out/checking, with a successful server mode taking precedence. No live prices, payment changes or automatic purchases.
- Both native iOS and classic tab definitions name the existing profile route «ملفك الشخصي».
- Six profile summary tiles show daily targets, not consumption: weight, calories, protein, carbs, fat and water in ml. Each navigates within the existing scroll view to its original editor.
- Existing save commands retained; weight does not recalculate manual nutrition goals. Visible inline numeric errors added, including on web.

## Verified
- `pnpm --filter @workspace/macro-tracker run typecheck` passed.
- `node --experimental-transform-types --test artifacts/macro-tracker/tests/diary-store.test.mjs artifacts/macro-tracker/tests/subscription-presentation.test.mjs artifacts/macro-tracker/tests/manual-input.test.mjs`:25 passed.
- `node scripts/src/checkProfileTargets.mjs`: passed a focused Chromium 402×874 check with synthetic, disposable guest data:
  - Home entry and test warning render; circle navigates to subscription.
  - Daily-target shortcut actually scrolls its field into the viewport.
  - Invalid empty/non-numeric/zero values show inline errors.
  - Arabic numbers and decimals save; weight76.5kg, calories2100, protein135.5g, carbs230g, fat68g and water2750ml persist on reload.
  - Weight change does not overwrite the manually entered calorie target.
  - Simulated local-storage write failure shows the existing failure banner. Restoring writes and pressing retry persists the pending changes.
  - No browser page errors, purchases, billable AI or real account data.
- Store regression covers goal/weight/water persistence, unchanged historical meal nutrition and separate guest/owner data.
- Pure state tests cover configured/unconfigured active responses, every pending/error/signed-out state and test/live notice precedence.
- Reviewed screenshots of home and profile from that synthetic browser check. Public preview capture also confirmed the identity-wait screen remains in place before account resolution.

## Limits / remaining existing work
- Signed-in cloud save/account switching was not exercised in a live browser session in this change; the owner-keyed store/subscription mechanisms are unchanged and owner isolation is covered by tests.
- Native-device scrolling, native tabs and VoiceOver/TalkBack were not device-tested. Both tab definitions and scroll ref types compile; installed-device checks remain in the existing native distribution task.
- Live purchases, restore and store setup remain in the existing subscription verification/native release tasks. This UI change does not activate live billing.
- No new startup network calls or provider gates were introduced. No deployment was performed.
