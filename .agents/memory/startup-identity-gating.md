---
name: Startup identity gating
description: Keep font loading off authentication's critical path without exposing private cached data.
---
Load decorative resources independently of identity initialization. Unresolved authentication must never be treated as a guest or used to open a private cache unless a previously verified owner marker exists; that fallback may open only the matching device-local store and must disable network synchronization.

**Why:** A delayed font request previously delayed authentication, while removing the identity guard exposed private records or assigned writes to the wrong owner. The user also requires local diary access during cold starts without internet.

**How to apply:** Keep owner-keyed stores behind resolved identity, allow ordinary fonts while assets load, and distinguish development web measurements from installed-device startup. Persist an owner marker only after Clerk reports ready; after a network timeout, allow that owner’s local store without sync. If no trusted marker exists, remain gated.

Clerk's loaded flag alone does not mean successful identity initialization: it may be loaded in degraded mode after network failure. A provider remount may retain that degraded singleton.

**Why:** A blocked-auth test rendered the guest diary after the SDK became loaded, and a retry that only remounted the provider did not recover.

**How to apply:** Gate on ready status, never infer a guest from degraded auth, and use a supported application reload for retry while still gated. Native recovery must be verified on a device separately.

Decorative icon fonts must fail safely, not just ordinary text fonts.

**Why:** The icon library awaits its font in an async mount without catching rejection; a slow-font test produced an unhandled timeout after the main screen rendered.

**How to apply:** Catch font loading before mounting font-backed icons and retain a nonblocking fallback; keep critical actions text-labeled.
