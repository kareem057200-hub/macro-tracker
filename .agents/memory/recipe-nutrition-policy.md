---
name: Recipe nutrition policy
description: Prepared recipe weights, ingredient units, and historical nutrition.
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
