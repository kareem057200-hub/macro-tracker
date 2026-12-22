---
name: Production OAuth providers
description: Replit-managed Clerk SSO settings are separate for Development and Production.
---

Check the Google provider in the Production environment before diagnosing a published native sign-in failure or rebuilding the app. The Replit Auth tool exposes this under Configure → SSO providers → Production. A server-side provider toggle does not require a new Android build.

**Why:** A published Android app uses Production settings, and a disabled provider can reject the initial Clerk sign-in request before Google opens.

**How to apply:** For a pre-browser OAuth failure, confirm the Production toggle first; if it is already enabled, capture only a safe Clerk error code or HTTP status in a diagnostic build.
