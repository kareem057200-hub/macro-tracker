---
name: Recipe nutrition policy
description: Recipe units, safe URL imports, and historical nutrition.
---
Keep each recipe ingredient in its own nutrition unit (grams or millilitres). Use an explicitly supplied final prepared weight for gram-based logging; never infer this weight by adding mixed ingredient quantities.

**Why:** The requested homemade recipes include milk and flour, and cooking changes weight. Adding millilitres and grams silently assumes density and ignores evaporation.

**How to apply:** Calculate recipe totals from ingredient references and amounts, divide by the declared number of portions for serving totals, and use the final cooked weight for per-100-gram values. Explain the weight requirement rather than silently guessing a density.

Recipe edits affect future logging, not nutrition already accepted into the diary.

**Why:** Historical meals must retain what the user recorded even if a saved recipe or an ingredient reference changes later.

**How to apply:** Retain ingredient nutrition with the saved recipe and retain recipe nutrition in each diary entry. Deleting a recipe must not delete its historical diary entries.

Manual nutrient entry must accept an explicitly chosen reference quantity, not force users to convert a label to 100 grams themselves.

**Why:** The user explicitly requested entering examples such as “30 grams contains 100 calories” everywhere food nutrition is edited, including recipe ingredients and diary food entry.

**How to apply:** Keep reference quantity separate from consumed quantity. Normalize source values once for storage, then scale by the consumed amount. Preserve grams versus millilitres; daily macro goals are not per-food label fields.

Recipe-code sharing is an explicit public snapshot, not automatic publication of private recipe edits.

**Why:** Anyone can look up a short code such as K1; a code is a public identifier, not a password or proof of ownership.

**How to apply:** Require authenticated ownership and explicit disclosure/consent for publication, keep public output limited to recipe data, allow revocation, and require deliberate republishing after private edits.

AI-generated recipes may accept broad preference words such as “egg,” but only resolve ingredients against fixed USDA references and calculate nutrition from those references. Keep broad preference aliases scoped to recipe generation; ordinary food logging must continue requiring preparation-specific matches when cooking state changes nutrition.

**Why:** A generic “egg” preference is useful for generating a recipe, but treating bare “egg” as a logging reference would silently select raw egg values for boiled or cooked food.

**How to apply:** Add permissive aliases in the recipe-preference matcher only. Do not add them to the shared food-reference matcher unless the nutrition is invariant across preparations.

Recipe import may fetch user-consented public HTTPS pages through an SSRF-resistant fetcher. If extraction fails, ask the user to paste the recipe. Treat fetched page text as untrusted input, validate every original and adapted ingredient against fixed USDA references, calculate nutrition only from those references, and label inferred quantities as estimates. Allergy name filters are not safety guarantees; keep cross-contamination and label warnings visible, and require review before saving or replacing a meal.

**Why:** Recipe URLs can target private services, redirect, or contain hostile instructions, and a model can misread quantities or miss ingredients. Reference-based calculations prevent invented nutrient totals, but cannot make uncertain source text or allergy filtering definitive.

**How to apply:** Require per-session consent; restrict fetches to public HTTPS destinations, revalidate redirects, and bound the response. Use extracted text only as untrusted source material, keep imports non-destructive until the user approves the preview, and offer paste fallback. Never infer a cooked yield from raw ingredient weights; ask for the final prepared weight where the recipe editor needs it.
