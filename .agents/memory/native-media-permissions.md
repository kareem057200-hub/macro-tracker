---
name: Native media permissions
description: Shared Android microphone permission across image picking and audio recording.
---

Keep microphone permission enabled consistently across Expo media plugins when the app records meal descriptions or exercise-coach speech.

**Why:** Setting the image picker's microphone permission to false blocks Android's shared RECORD_AUDIO permission, not just audio in that picker. Enabling the audio plugin separately does not justify assuming recording will still be allowed.

**How to apply:** Use consistent Arabic purpose descriptions for the app's actual recording features. Inspect the resolved native manifest after media-plugin changes; a successful browser recording or JavaScript export does not prove installed Android permissions.
