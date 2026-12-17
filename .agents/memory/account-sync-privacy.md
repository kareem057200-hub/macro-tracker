---
name: Account sync privacy
description: Which nutrition and fitness records are cloud-synced versus kept on-device.
---

Cloud account sync covers the user's core nutrition and fitness records. Body-progress photos and AI photo-analysis history stay on the device unless the user explicitly opts into backing them up.

**Why:** Progress photos are sensitive, and local image URIs are not portable across devices; silently uploading them would create privacy and reliability risks.

**How to apply:** When expanding account backup or adding cross-device photo features, ask for explicit consent and use a deliberate secure storage design rather than adding photos to the general sync snapshot.

Device-local storage is not by itself account isolation. Treat ownership of sensitive local history and permission to send it to AI as separate from cloud-backup permission.

**Why:** A shared device may be used by different accounts or a guest; keeping a photo off the server does not justify showing it to the next user or reusing the previous user's AI consent.

**How to apply:** For future privacy fixes, scope local sensitive history and consent to its owner, and avoid assigning unattributed legacy records to the first account automatically.

Keep an unsubmitted meal-photo analysis and its review draft on-device across temporary app backgrounding so users can check a label and return without repeating analysis. Clear it on save, discard, account change, or leaving the flow; do not add the photo to cloud sync.

**Why:** The user needs to switch apps to verify nutrition values before saving, and repeating photo analysis is costly and frustrating.

**How to apply:** Preserve the active photo/text analysis in the current local session while backgrounded, but keep ownership and AI consent checks intact and never persist the image to account sync.

Permission to record a meal locally is separate from consent to send its audio for AI processing.

**Why:** Requiring transmission consent before even starting the microphone made the recording action appear nonfunctional. Local capture can work without sending anything.

**How to apply:** Permit deliberate local recording first, hold audio only for the current session, and require explicit consent before any upload. Discard pending audio on account changes, consent withdrawal, leaving the flow, or backgrounding.
