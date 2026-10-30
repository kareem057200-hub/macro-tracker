---
name: Historical health data and sync
description: Preserve structurally valid historical records independently of recommendation ranges.
---
Do not use the supported nutrition-recommendation ranges to reject an entire persisted diary. Preserve finite, structurally valid historical profile values during sync, and require correction before calculating recommendations.

**Why:** An out-of-range saved profile value blocked all account synchronization even though the server accepted the record. Silently replacing the profile with null would lose data.

**How to apply:** Keep storage/schema validation distinct from recommendation eligibility, show a correction action, and test that out-of-range historical values round-trip without producing nutrition estimates.
