---
name: Mobile auth verification
description: Limits of browser verification and safe logging for Expo Go Google sign-in.
---

Verify native OAuth return behavior separately from web rendering and static checks. Never describe a successful browser screenshot as proof that Google returns correctly to Expo Go.

**Why:** A user-recorded Android flow returned from Google without an active session and later showed Expo Go's error screen, while the web sign-in screen rendered normally. The precise native failure was not established by those screenshots.

**How to apply:** Distinguish browser cancellation, incomplete account requirements, and successful session activation. Log only result/status categories, never full OAuth results, return URLs, nonces, or session identifiers. Ask whether a failing QR is the development preview or a published Expo Go bundle before diagnosing environment-specific behavior.
