---
name: Nutrition recommendations
description: Product confidence and data-source rules for meal suggestions.
---

Build meal comparisons and recommendations only from recorded meals or sourced product nutrition; do not invent nutritional values. Keep data confidence visible and do not use low-confidence entries as automated recommendations.

For the user's food logging flow, when no exact reference matches a food, the user allows an AI-only estimate only after two independent ChatGPT estimates agree within defined tolerances. Keep it labeled low-confidence and approximate, never call it a sourced or official value, and leave it uncounted when the estimates disagree or cannot be produced.

**Why:** The owner requested broader food recognition but required ChatGPT or Gemini to be asked twice before using unreferenced nutrition.

**How to apply:** Only run the fallback after confirming that an exact reference is unavailable; compare both outputs server-side, preserve explicit user weights, disclose the extra AI usage, and keep review-before-save.

**Why:** The user prioritized distinguishing confirmed product nutrition from uncertain values, and recommendations need to follow the same trust standard.

**How to apply:** For food search or recommendation features, use the existing catalog and logged data, label source confidence, and explain when reliable recommendations are unavailable.

Keep unknown optional AI metadata separate from invalid nutrition: normalize missing descriptive metadata at the provider boundary rather than making the public nutrition contract more permissive.

**Why:** Existing mobile clients expect stable response types, while AI can legitimately omit a brand for unbranded food. That must not excuse missing or invalid required nutrient fields.

**How to apply:** Preserve confidence labels and review-before-save when adjusting AI response handling; never fill missing nutrient values with invented defaults.

For typed foods and meal estimates, resolve ingredients against checked references and scale their per-100-unit values deterministically. Known household portions may use fixed, disclosed approximate weights. AI may identify ingredients and estimate portions, but must not invent nutrient values or claim an unsupported food matches a reference.

**Why:** The user demonstrated different macros for the identical peach description and requested stable sources. They subsequently explicitly requested text, photo with optional caption, and voice estimates without requiring grams or manually entered macros.

**How to apply:** Expand reference coverage only with checked source data; keep USDA CC0 reference records separate from the Open Food Facts product catalog, preserve raw/cooked/peeled distinctions, and snapshot accepted nutrition into the diary. Explicit user weights override visual estimates. For a clearly identified unweighted food, an agreed typical single serving may be estimated without asking for grams; disclose the assumed portion, source and uncertainty before saving. Unknown identity or preparation may need clarification, not invented calories. A weighed portion improves calculation but is not a guarantee of 100% nutritional accuracy.

When a meal photo clearly shows a nutrition label, copy its readable core values and basis amount, normalize to the displayed 100 g/100 ml reference, and prefill the serving amount when readable. Keep the result reviewable and do not infer missing label values.

**Why:** The user expects to log food without supplying grams and showed package-label values that should take precedence over a generic visual estimate.

**How to apply:** Treat visible label values as sourced from the user's image, not as generated nutrition; mark visually estimated serving amounts as low confidence and keep review-before-save.


For packaged and restaurant food data, preserve the source's serving basis: per portion, entire package, or whole meal. Convert to per-100 g/ml only when the exact serving weight or package volume is known; restaurant macros must describe the entire listed meal, not an assumed 100 g.

**Why:** The owner clarified that some packaged-food values describe one serving while others describe the full package, and restaurant entries should represent the complete meal.

**How to apply:** Verify each label's basis and serving quantity before storing or scaling values. Never infer missing macros or treat a package total as a per-100 value; leave the entry incomplete or omit it until the source is verified.

For Saudi restaurant catalogs, prefer the Saudi restaurant's own menu or nutrition data. Include secondary or non-Saudi market sources only when the app visibly marks them as secondary and the serving basis is preserved.

**Why:** The owner approved broader restaurant coverage from secondary sources with an explicit warning, but asked to prioritize official local information and avoid passing off foreign-market values as Saudi facts.

**How to apply:** Keep source links, market context, confidence, and whole-meal serving descriptions together; leave unavailable macros unknown and do not carry values across conflicting portions or sizes.
