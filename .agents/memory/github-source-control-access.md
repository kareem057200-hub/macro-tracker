---
name: GitHub source-control access
description: Distinguish source-control proxy access from general integration connections.
---

Do not ask the owner to reconnect GitHub solely because the general integration helper supplies no callable connection.

**Why:** In this workspace, that helper returned no connection while the configured Git remote and GitHub CLI both had working access through Replit's secure Git provider proxy. The owner correctly stated the account was already connected.

**How to apply:** Check the existing remote with a read-only `git ls-remote` and use the GitHub CLI for source-control operations. Never retrieve tokens or bypass the secure proxy. Diagnose repository permissions only if those operations actually fail.
