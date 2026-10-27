# Mobile startup measurement

## Scope and method
Measured Expo development **web**, Chromium 402×874, same machine and proxy, route `/profile-setup`. This is NOT an APK/iOS measurement or production bundle benchmark. Script: `scripts/src/measureMobileStartup.mjs`; run with `node scripts/src/measureMobileStartup.mjs` in this workspace.

Three navigations per condition before/after. “Cold” clears browser HTTP cache before each navigation but retains the context cookies. “Warm” reuses HTTP cache/context, including a first fresh navigation; therefore it is a repeated-navigation cohort, not three already-warm launches. “Slow fonts” clears HTTP cache and delays every TTF request by3000ms, in parallel. The first navigation can include Metro compilation and initial Clerk setup, so ranges matter and normal-network results should not be advertised as a stable speedup.

First useful UI = first matching loading/app/profile text in a DOM mutation. After the fix this includes the explicit waiting screen; it is NOT interactive application readiness. Interactive proxy = profile age field rendered. It does not prove a native frame deadline or completion of a purchase/authenticated account sync. The first-use intro can overlay the profile; this script measures underlying route readiness, not completion of onboarding. The separate browser pass checks onboarding.

## Measurements, milliseconds

| Condition | Metric | Before samples | After samples | Median before → after |
|---|---|---|---|---|
| Cache-cleared | Useful UI |3412,1892,1807|1817,971,1265|1892 →1265|
| Cache-cleared | Profile field |3669,1943,1861|3098,1695,2009|1943 →2009|
| Repeated navigation | Useful UI |2708,2079,1965|1421,973,1122|2079 →1122|
| Repeated navigation | Profile field |2935,2130,2011|2897,1697,1873|2130 →1873|
| TTF delayed3s | Useful UI |5760,5091,5076|1621,1068,1402|5091 →1402|
| TTF delayed3s | Profile field |5991,5143,5145|2909,1824,2174|5145 →2174|

These after samples were collected after the auth-degraded/font-failure fixes below. The controlled font-delay condition improved route readiness by2971ms (~58%). Normal-network cache-cleared interactive median did **not** improve (1943→2009ms); repeated-navigation median improved (2130→1873ms). With small noisy samples, no general percentage speedup is claimed. Each three-value row also exposes its observed min/max dispersion.

## Confirmed sequence and changes
- Before: root returned null while fonts loaded. Resource timing showed Clerk beginning after fonts completed; one slow-font run put fonts at1225–4359ms and first auth resource at4369ms.
- After: fonts and Clerk initialize independently. A visible, system-font loading panel is available while identity resolves; after12s it offers retry. The gate requires Clerk status `ready`, not merely isLoaded (which also becomes true when degraded). Retry uses Expo's reloadAppAsync: a Provider remount alone leaves the singleton degraded. Unresolved auth never mounts account/guest stores or grants subscription access.
- Font-backed icons now await a caught font load before mounting the library icon; an unavailable glyph reserves space rather than causing an unhandled async mount rejection. No font is required to enter data or use the text-labeled retry control.
- Clerk readiness still intentionally gates private local data. Auth failure is not silently converted to a guest. Owner-keyed providers remain in place.
- Diary load was already local-first with cloud sync in the background; we did not make network sync a new prerequisite. Slow local load now exposes retry after10s, and stale load attempts cannot overwrite a newer retry.
- Preserved only new edits made since this mount's local snapshot when the initial remote snapshot arrives; old unversioned records still are not unioned into the account. Server conflicts/deletions retain precedence and a notice.
- Subscription authority/identity/offerings behavior unchanged; it did not gate rendering, so it was not reworked speculatively.
- `macro:shell`, `macro:fonts`, `macro:identity`, `macro:diary`, `macro:interactive` are one-shot in-memory performance marks. They contain no account ids, URLs, tokens or health records. React effects can record the diary mark just after a child commit, so adjacent mark ordering is not a storage trace.

## Verification and limits
- Mobile TypeScript check passed.
- Diary store tests (11) passed, including fresh writes during initial GET, stale read errors after retry, old-snapshot preservation, conflict/deletion rules and owner separation.
- Existing manual-input tests (10) passed.
- Native installed cold/warm runs, OAuth handoff and native offline startup require installed builds/devices and belong to the already-planned native distribution work. A browser check is not proof of these.
- The single focused browser pass verified first-run intro skip, synthetic profile (30/175/75), home targets and reload retaining the profile without repeating intro. It found degraded-auth guest fallback and an icon font timeout; both were fixed and confirmed with the narrower executable browser check `node scripts/src/checkStartupFailures.mjs`: blocked Clerk stays gated after12s, restored-network retry opens profile, and a16s delayed/aborted font cannot crash the screen or discard typed input. No second end-to-end pass was run.
- That pass also found an unrelated Open Food Facts browser CORS failure, so catalog-driven diary entry/reload could not be exercised. This task does not claim to repair that external search problem. Synthetic signed-in account switching was unavailable to the browser tester, so those UI flows remain unverified; store tests cover owner separation and preserved writes. No purchases, paid AI or real user data were used.
