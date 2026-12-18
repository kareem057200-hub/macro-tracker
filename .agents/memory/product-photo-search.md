---
name: Product photo catalog search
description: Search strategy and confirmation rules for products identified from package-front photos.
---

Do not rely on one long query that concatenates the recognized brand and full product name. Search the brand-plus-name, product name, shorter distinguishing product phrases, and brand as separate catalog queries; rank the returned products by name and brand overlap.

For packaged products, accept a front photo and a nutrition-label photo together. Use the front only for identity and the label for printed values; a complete photographed label takes priority over web results. If the label is missing or incomplete, search the catalog and connected web sources. Never infer packaged-product macros from model memory: web-derived values need an exact product/brand/variant match, a source URL, and verbatim numeric evidence from that same source. Keep web values low-confidence and reviewable before saving. If sources list different package sizes, ask the user to confirm the package or serving.

**Why:** Open Food Facts full-text search can return zero results for an overconstrained phrase even when shorter queries find the product and its nutrition record. The user also requested front-and-back product photos and web discovery; exact citations reduce false matches between flavors and package sizes.

**How to apply:** Use front-photo recognition only to identify the product. Search Open Food Facts with short query variants and use web search only as a cited fallback. Preserve the source URL, package size, confidence, and user review step; do not silently substitute web values for a readable label.
