---
name: Product photo catalog search
description: Search strategy and confirmation rules for products identified from package-front photos.
---

Do not rely on one long query that concatenates the recognized brand and full product name. Search the brand-plus-name, product name, shorter distinguishing product phrases, and brand as separate catalog queries; rank the returned products by name and brand overlap.

**Why:** Open Food Facts full-text search can return zero results for an overconstrained phrase even when shorter queries find the product and its nutrition record.

**How to apply:** Use product-front image recognition only to identify catalog candidates. Keep the source data and package size visible, and require the user to choose the matching product before logging its nutrition.
