---
name: Expo OTA delivery
description: EAS workflow setup and runtime matching for this monorepo's production updates.
---

For custom EAS workflow jobs, add `eas/checkout` before running commands that reference repository paths; the job workspace can start without the repository source. Keep the workflow's Node and pnpm versions compatible with the monorepo lockfile.

A successful OTA publish does not prove current store users can receive it. Check the production build's `runtimeVersion` and publish an update for that exact runtime when native code is unchanged. Keep any runtime override synchronized with the active store build; update it after each native release. Do not override an older runtime if native modules or native configuration changed.

**Why:** A workflow ran without checked-out source, and a published update used a different runtime from the installed Play build even though the app change was JavaScript-only.

**How to apply:** Before each production OTA, check out the repository, inspect the current Android store build's runtime, and verify the final update group's runtime, platform, and production channel.

For Replit-triggered workflow runs, treat `workflowInfo.gitCommitHash` as authoritative rather than the immediate `workflowRun` response summary. Confirm the final workflow status and per-runtime publish steps before reporting rollout.

**Why:** A manual run's initial response showed the previous base commit, while workflow status and publish logs confirmed it ran the new commit.

**How to apply:** After dispatch, verify the workflow hash, then confirm that every intended runtime reached a successful publish step.
