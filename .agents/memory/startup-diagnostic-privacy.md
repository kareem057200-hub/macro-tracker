---
name: Startup diagnostic privacy
description: Safe diagnostics for installed preview builds without USB access.
---
Use an explicitly enabled diagnostic build for on-device startup errors. Show only allowlisted error categories and a fingerprint; do not display or transmit raw exception messages or stacks.

**Why:** The owner cannot connect the Android device over USB and shares screenshots to diagnose failures. Raw SDK exceptions may embed keys, URLs or account data.

**How to apply:** Keep diagnostics opt-in and independent of providers that may have failed. Unknown categories require further targeted investigation; a fingerprint alone is not a root-cause diagnosis.
