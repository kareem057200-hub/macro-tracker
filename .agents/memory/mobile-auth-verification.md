---
name: Mobile auth verification
description: Limits of browser verification and safe logging for Expo Go Google sign-in.
---

Verify native OAuth return behavior separately from web rendering and static checks. Never describe a successful browser screenshot as proof that Google returns correctly to Expo Go.

**Why:** A user-recorded Android flow returned from Google without an active session and later showed Expo Go's error screen, while the web sign-in screen rendered normally. The precise native failure was not established by those screenshots.

**How to apply:** Distinguish browser cancellation, incomplete account requirements, and successful session activation. Log only result/status categories, never full OAuth results, return URLs, nonces, or session identifiers. Ask whether a failing QR is the development preview or a published Expo Go bundle before diagnosing environment-specific behavior.

Do not use a published Expo `.replit.app` QR handoff page as a web-login test. Entering that site URL into Expo Go's development-server field produces an Expo Go loading error, not evidence about Google OAuth.

**Why:** The published mobile artifact serves an Expo handoff page with a QR code rather than a browser sign-in screen.

**How to apply:** Test Google in the installed Android build for production behavior. Only test web auth on an artifact that actually renders the app in a browser.

Resolve the test-account identity in the same Clerk environment as the failing request before inspecting production records.

**Why:** Development and production can hold the same email under different IDs; a historical production row for the development ID can make a wrong-account lookup appear valid.

**How to apply:** Match the production request's account identity to the authorized test action, not merely an email lookup through the workspace's development Clerk client.

For production native OAuth, use one stable app-scheme redirect across sign-in and sign-up, and verify that exact redirect is allowed in the Production Clerk instance. Enabling a social provider alone does not establish the native redirect configuration.

**Why:** Clerk's production Expo guidance requires allowlisted mobile SSO redirect URLs; route-specific callback URLs can differ from the configured app scheme.

**How to apply:** Keep Expo's redirect URL and the Production Clerk allowlist in sync. Validate the actual published Android build; a web preview cannot confirm native callback behavior.
