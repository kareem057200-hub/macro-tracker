---
name: Cross-platform validation feedback
description: Profile and numeric forms need visible validation messages on web as well as native.
---
Do not rely exclusively on native alert dialogs for invalid numeric form input; retain visible inline feedback in the relevant editor.

**Why:** Native alerts are not a reliable visible feedback mechanism in this project's React Native web preview. An invalid save can otherwise appear to do nothing, even though validation correctly rejected it.

**How to apply:** Keep the last valid saved values intact, display the error near the submitted form and clear it on a successful submission. Exercise Arabic digits and decimals when changing these editors.
