---
name: Locale-safe nutrition responses
description: How language selection affects nutrition text and caches without altering trusted values.
---

Translate authored presentation text per request language, but keep user-entered or catalog food names, reference identifiers, source links, and all sourced nutrition numbers unchanged. Any cache that includes localized prose or labels must be partitioned by language, or rebuild its presentation from language-neutral data.

**Why:** The same meal description can receive requests in either language. Reusing one cached response can return Arabic notes in English mode or English notes in Arabic mode, while altering numeric or source values would undermine nutrition consistency.

**How to apply:** Use this rule for food-reference replies, deterministic meal estimates, and other locale-sensitive API responses. Translate only known authored strings; do not translate names or IDs supplied by the user or reference catalog.
