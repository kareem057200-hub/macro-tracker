---
name: Favorites conflict policy
description: Why favorites use deletion-aware sync rather than diary snapshot merging.
---

Favorites deletion must survive reconnects, migration from older devices, and retries. A deliberate re-add is allowed only after the device has observed the deletion. Do not replace this with union-only merging or client wall-clock comparisons.

**Why:** Cross-device restore must not resurrect removed favorites, and old diary clients replace entire snapshots. Device clocks and old local copies cannot establish a reliable ordering.

**How to apply:** Preserve deletion history and keep favorites independent of whole-diary snapshot writes. Migrate only the matching account's local favorites, never guest favorites. When merging independent devices, preserve their existing favorites rather than silently dropping entries to enforce the local addition limit.
