---
name: RevenueCat promotional write authorization
description: Managed connector customer-read permission does not prove grant permission.
---
Check requested OAuth scopes before suggesting reconnection for a RevenueCat grant failure. Read success does not establish customer-write permission.

**Why:** The managed connection successfully read customer subscriptions but returned 403 authorization_error for grants. Its reconnect scope list omitted customer_information:customers:read_write, so reconnecting unchanged could not fix it.

**How to apply:** Keep managed reads intact; authorize promotional mutations with an explicitly scoped server-only V2 credential when the managed connection lacks customer-write scope. Never put that secret in the mobile SDK or public environment variables, and never retry an ambiguous grant with another credential.
