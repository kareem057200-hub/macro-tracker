---
name: Product identity matching
description: Rules for safely reusing stored food nutrition across barcodes, names, brands, and package sizes.
---

For stored product autofill, use an exact barcode when the package size does not conflict; otherwise require an exact product name and brand plus a matching known package size. If either side lacks package size, autofill only when all eligible candidates agree on nutrition and basis, and show a package-size warning. If eligible candidates disagree on any known nutrient value or basis, do not fill.

**Why:** The owner specified this rule to avoid reusing nutrition from a different package or variant.

**How to apply:** Use the same policy in server product lookup and mobile catalog autofill. Keep values review-only until the user explicitly saves; do not persist a size-uncertain match to the shared product library.
