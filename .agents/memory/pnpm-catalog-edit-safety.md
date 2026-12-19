---
name: pnpm catalog edit safety
description: Protect existing workspace catalog ranges and policy comments when adding dependencies.
---

After adding a dependency that already exists in the workspace catalog, inspect `pnpm-workspace.yaml` and the lockfile for unrelated changes. A package add rewrote the workspace YAML, removed explanatory security comments, and replaced the existing `tsx` catalog range with a fixed version even though the requested dependency could use the existing catalog entry.

**Why:** Workspace YAML contains supply-chain settings and intentional shared version ranges; incidental rewriting can obscure or alter those safeguards.

**How to apply:** Prefer the existing catalog reference, review the workspace YAML diff after package-manager commands, restore unrelated formatting or policy changes, and confirm with `pnpm install --frozen-lockfile`.
