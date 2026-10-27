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
