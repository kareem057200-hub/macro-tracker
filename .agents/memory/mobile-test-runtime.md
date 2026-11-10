---
name: Mobile test runtime
description: Constraints for running TypeScript-backed tests in the Expo workspace with its current Node runtime.
---

Node 22's built-in TypeScript stripping cannot execute TypeScript parameter properties, and plain Node does not resolve extensionless TypeScript imports or the app's `@/` aliases. Direct Node tests work for isolated TypeScript modules when imports are explicit and dependencies are dependency-free; tests that need Metro aliases or parameter-property modules require a supported TypeScript test runner.

**Why:** A direct `node --test` attempt failed on a TypeScript constructor parameter property, and the workspace had no installed `tsx` executable.

**How to apply:** Prefer the artifact's existing test scripts. For new direct Node tests, isolate logic from React Native and use explicit `.ts` imports; do not alter package module settings just to make a test run.
