---
name: Node nutrition test bundles
description: Running API reference-nutrition tests on Node when shared mobile imports enter the bundle.
---

When bundling API nutrition unit tests for Node, keep the React Native package entry out of the test bundle.

**Why:** React Native's root package entry contains Flow-only syntax, and shared Expo localization can bring it into otherwise server-focused tests.

**How to apply:** If a focused nutrition test bundle fails with `Unexpected "typeof"` from React Native, isolate the unit-test files and alias React Native to a test-only stub. Do not change production bundling or app dependencies to accommodate the Node test harness.
