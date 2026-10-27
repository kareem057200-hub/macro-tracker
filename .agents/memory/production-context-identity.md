---
name: Production context identity
description: Why a working development preview does not prove the admin production bundle works.
---
Shared workspace libraries can resolve a different pnpm peer instance of a React context library from the consuming web app. Treat context libraries as singletons across provider and hooks.

**Why:** Admin production rendering crashed with “No QueryClient set” despite an existing provider and working development preview. HTTP 200 responses for HTML and assets did not reveal the runtime failure.

**How to apply:** For provider/context bugs, check resolved package identities and verify the actual production build in a browser. Do not infer successful rendering from HTTP status or a development screenshot alone. Only deduplicate packages resolvable from the web app's dependency root.
