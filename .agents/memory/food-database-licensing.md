---
name: Food database licensing
description: Licensing constraint when expanding the macro tracker beyond Open Food Facts.
---

Before combining another food catalog with Open Food Facts records, confirm that both sources' reuse terms allow the combination. Open Food Facts data is under ODbL and its reuse terms warn against mixing in other product databases. Do not assume a public government dataset is automatically compatible or that it has an unauthenticated API.

**Why:** The Saudi Food and Drug Authority publishes open data and offers a registered-food API, but that API requires bearer authentication; the public landing page alone does not establish the nutrition catalog's API access and combination terms.

**How to apply:** Prefer Open Food Facts' Saudi-localized catalog context for local-market coverage. Before adding an external feed, verify its specific license, API access requirements, and whether combining it with ODbL data is permitted.

For global full-text product search, use Open Food Facts' dedicated Search-a-licious service alongside its Saudi-localized catalog. Keep the results paginated and retain Open Food Facts attribution; do not bundle a full export into the mobile app by default.

**Why:** Open Food Facts documents its legacy keyword-search endpoint as not recommended for new integrations, while its newer structured API does not support full-text search.

**How to apply:** Keep global discovery within the same Open Food Facts source. Treat local caching as a convenience for products already viewed, not as a substitute for the live paginated catalog.
