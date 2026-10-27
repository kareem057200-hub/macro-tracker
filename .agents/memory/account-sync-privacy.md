---
name: Account sync privacy
description: Which nutrition and fitness records are cloud-synced versus kept on-device.
---

Cloud account sync covers the user's core nutrition and fitness records. Body-progress photos and AI photo-analysis history stay on the device unless the user explicitly opts into backing them up.

**Why:** Progress photos are sensitive, and local image URIs are not portable across devices; silently uploading them would create privacy and reliability risks.

**How to apply:** When expanding account backup or adding cross-device photo features, ask for explicit consent and use a deliberate secure storage design rather than adding photos to the general sync snapshot.
