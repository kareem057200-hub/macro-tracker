---
name: GitHub source-control access
description: Distinguish source-control proxy access from general integration connections.
---

Do not assume a push failed remotely when the shell reports a blocked local
tracking-reference write.

**Why:** The secure Git transport can create the remote branch before workspace
Git protection rejects the local tracking-ref update.

**How to apply:** Verify the remote branch and exact source revision with
read-only `git ls-remote` before retrying or reporting a source-upload failure.
A verified remote revision can be used by EAS without bypassing local protection
just to update tracking metadata.

Do not ask the owner to reconnect GitHub solely because the general integration helper supplies no callable connection.

**Why:** In this workspace, that helper returned no connection while the configured Git remote and GitHub CLI both had working access through Replit's secure Git provider proxy. The owner correctly stated the account was already connected.

**How to apply:** Check the existing remote with a read-only `git ls-remote` and use the GitHub CLI for source-control operations. Never retrieve tokens or bypass the secure proxy. Diagnose repository permissions only if those operations actually fail.

For an explicitly requested Expo test build, an isolated remote candidate branch can make the current source available to EAS without merging main or deploying anything.

**Why:** EAS resolves refs in its connected GitHub repository, not the task's local Git history. Rebuilding an older reachable commit does not include local fixes.

**How to apply:** Push only a separate candidate branch when a test build is authorized, pin the build to its exact commit, and disable automatic store submission. Verify the returned source commit. This is not production release approval or proof that account synchronization works.

Replit's Git safety guard can block local worktree or branch-ref creation until `DANGEROUSLY_ALLOW_GIT=1` is set.

**Why:** Local Git metadata changes are guarded because they can interfere with Replit's source-control state.

**How to apply:** Use the flag only on the exact branch operation needed for an explicitly approved test build; never use it to force-update `main` or skip remote verification.
