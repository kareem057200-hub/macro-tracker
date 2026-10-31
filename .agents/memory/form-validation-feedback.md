---
name: Cross-platform feedback and confirmations
description: Numeric errors and critical confirmations must work in both Expo web and native clients.
---
Do not rely exclusively on native alert dialogs for invalid numeric form input; retain visible inline feedback in the relevant editor.

**Why:** Native alerts are not a reliable visible feedback mechanism in this project's React Native web preview. An invalid save can otherwise appear to do nothing, even though validation correctly rejected it.

**How to apply:** Keep the last valid saved values intact, display the error near the submitted form and clear it on a successful submission. Exercise Arabic digits and decimals when changing these editors.

Critical actions must not depend solely on an `Alert.alert` callback.

**Why:** Expo web's native alert API is inert: putting save, finish or delete logic inside its confirmation callback can leave a valid action silently unexecutable.

**How to apply:** Use an inline confirmation or cross-platform modal, retain cancellation, and guard rapid repeated confirmation so a completed workout is not saved twice.
