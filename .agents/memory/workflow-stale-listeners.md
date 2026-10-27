---
name: Stale workflow listeners
description: Handling port collisions after a Replit artifact workflow reports a failed restart.
---

When an artifact workflow fails with `EADDRINUSE`, check the listening process and its parent process group before changing code or retrying. A process may remain alive even while the workflow is marked failed; a reported restart can also leave the previous Expo process running, making the new instance prompt to switch ports.

**Why:** Restart attempts can leave an earlier project server listening, causing the next instance to fail on the same port or wait at an interactive alternate-port prompt.

**How to apply:** Verify the exact command and process group belong to the affected artifact, stop only that project's stale group, confirm the port is free, then restart the managed workflow once.
