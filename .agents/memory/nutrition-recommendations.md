---
name: Nutrition recommendations
description: Product confidence and data-source rules for meal suggestions.
---

Build meal comparisons and recommendations only from recorded meals or sourced product nutrition; do not invent nutritional values. Keep data confidence visible and do not use low-confidence entries as automated recommendations.

**Why:** The user prioritized distinguishing confirmed product nutrition from uncertain values, and recommendations need to follow the same trust standard.

**How to apply:** For food search or recommendation features, use the existing catalog and logged data, label source confidence, and explain when reliable recommendations are unavailable.

Keep unknown optional AI metadata separate from invalid nutrition: normalize missing descriptive metadata at the provider boundary rather than making the public nutrition contract more permissive.

**Why:** Existing mobile clients expect stable response types, while AI can legitimately omit a brand for unbranded food. That must not excuse missing or invalid required nutrient fields.

**How to apply:** Preserve confidence labels and review-before-save when adjusting AI response handling; never fill missing nutrient values with invented defaults.

For typed foods, resolve a verified reference and scale its per-100-unit values deterministically. If there is no exact safe match, ask the user to choose a catalog record or provide a label rather than generate fresh numerical estimates repeatedly.

**Why:** The user demonstrated different macros for the identical peach description and explicitly requested stable, correct values.

**How to apply:** Expand reference coverage only with checked source data; keep USDA CC0 reference records separate from the Open Food Facts product catalog, preserve raw/cooked/peeled distinctions, and snapshot accepted nutrition into the diary.
