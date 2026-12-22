---
name: Mobile test runtime
description: Constraints for running TypeScript-backed tests in the Expo workspace with its current Node runtime.
---

Node 22's built-in TypeScript stripping cannot execute TypeScript parameter properties, and plain Node does not resolve extensionless TypeScript imports or the app's `@/` aliases. Esbuild can bundle these tests without adding a runner dependency, but moving tests to `/tmp` changes `import.meta.url`; asset-reading tests must use an explicit workspace root or preserve their original location.

**Why:** Direct `node --test` fails on some TypeScript syntax and extensionless imports. Bundled tests also lost relative data-file paths when their output moved outside the workspace.

**How to apply:** Prefer the artifact's existing test scripts. Bundle TypeScript-backed tests with an existing esbuild dependency when suitable; make workspace data paths explicit. For direct Node tests, isolate logic from React Native and use explicit `.ts` imports; do not alter package module settings just to make a test run.
