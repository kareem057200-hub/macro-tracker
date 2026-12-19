---
name: Native Clerk proxy
description: Replit-managed Clerk proxy configuration for Expo builds produced by EAS.
---
For native release builds, ensure Expo embeds the published app's `/api/__clerk` proxy URL. The Replit Expo web bundler's `scripts/build.js` does not run as part of EAS native builds, so forwarding the proxy URL there alone is insufficient.

**Why:** An installed Android build stalled before sign-in while the API health endpoint and production Clerk proxy were reachable; the EAS build logs did not include a proxy URL.

**How to apply:** Derive the proxy URL from the release `EXPO_PUBLIC_DOMAIN` during native build configuration, and read it from Expo's runtime config. Keep development previews pointed directly at Clerk; never include the Clerk secret in the mobile app.
