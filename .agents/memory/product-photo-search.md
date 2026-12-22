---
name: Product photo catalog search
description: Search strategy and confirmation rules for products identified from package-front photos.
---

Do not rely on one long query that concatenates the recognized brand and full product name. Search the brand-plus-name, product name, shorter distinguishing product phrases, and brand as separate catalog queries; rank the returned products by name and brand overlap.

For packaged products, one photo should be enough to start: automatically classify whether it shows the product front or nutrition label, without asking the user to choose. Use the front only for identity and the label for printed values; a complete photographed label takes priority over web results. If the label is missing or incomplete, search the catalog and connected web sources. Never infer packaged-product macros from model memory: web-derived values need an exact product/brand/variant match, a source URL, and verbatim numeric evidence from that same source. Keep web values low-confidence and reviewable before saving. If sources list different package sizes, ask the user to confirm the package or serving.

**Why:** Open Food Facts full-text search can return zero results for an overconstrained phrase even when shorter queries find the product and its nutrition record. The user requested a simpler photo flow; automatic classification reduces confusion, while exact citations reduce false matches between brands, flavors, and package sizes.

**How to apply:** Treat the single photo as either identity or label evidence, never both by assumption. Search Open Food Facts with short query variants and use web search only as a cited fallback. Preserve the source URL, package size, confidence, and user review step; do not silently substitute web values for a readable label.
