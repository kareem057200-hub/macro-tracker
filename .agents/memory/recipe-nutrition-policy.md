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
