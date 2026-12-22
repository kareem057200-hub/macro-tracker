---
name: Diary conflict and legacy ownership
description: Why legacy snapshots must not be automatically merged during versioned sync.
---
Diary sync must reject unversioned writers and preserve deletions server-side. Reconcile against the device's last observed server version; delete wins and a concurrently changed server record wins over an offline edit, with a visible notice.

**Why:** A union merge resurrects removed records, and a full snapshot overwrite loses concurrent updates.

**How to apply:** Do not bypass conditional writes or remove tombstones to fix a sync error. For old devices with no observed baseline, retain the old snapshot separately rather than automatically combining it with an existing account. Such a snapshot cannot distinguish an offline addition from a remote deletion. Any future recovery UI must review ownership and records explicitly. Unattributed sensitive data and formerly claimed guest data must not be assigned to the first new account or guest.

Explicit guest import copies missing records only; existing account records and settings win on collisions, including weight/body measurements for the same date and zero water values.

**Why:** Consent to copy guest data is not permission to silently overwrite existing account history. A normal sync would otherwise upload the guest values as intentional account edits.

**How to apply:** Keep import reconciliation separate from offline edit reconciliation. Test same-date collisions and repeated import; do not revive tombstoned IDs.

Fresh edits after a local load must survive an initial cloud fetch, while unchanged legacy records must not be resurrected. Use the loaded snapshot to distinguish newly made edits from unverified old content, retaining server deletion/conflict precedence.

**Why:** Local-first startup exposes editing before the first remote GET completes. Blind replacement then loses new writes; blindly merging all legacy records restores deleted data.

**How to apply:** Test a new entry during a delayed first GET separately from old-device recovery, and guard retries against superseded local reads.

Authenticated account snapshots must not be conditionally cached. A `304 Not Modified` has no JSON body, while the mobile sync client expects a snapshot and treats an empty response as a sync failure.

**Why:** Production requests repeatedly returned `304` for account-sync reads and no write requests followed.

**How to apply:** Mark account-sync responses `private, no-store`, ignore conditional validators on snapshot GETs, and test with `If-None-Match` so the route still returns a full `200` response.
