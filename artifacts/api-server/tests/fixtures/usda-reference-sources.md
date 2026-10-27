# USDA reference provenance

Verified 2026-10-27 against the public USDA FoodData Central portal JSON,
`https://fdc.nal.usda.gov/portal-data/external/{fdcId}`.
License statement: https://fdc.nal.usda.gov/ — public domain, CC0 1.0.
These records are a separate reference set, not an extension of the Open Food
Facts ODbL product database; product search is unchanged.

All records are SR Legacy. Units: per 100 g edible portion; kcal for energy,
grams for protein, carbohydrate and fat. Values below are the portal's `value`
for nutrient IDs 1008, 1003, 1005 and 1004 respectively, without recalculation
from macro energy factors or filling from AI estimates.

| FDC ID | USDA description | kcal | protein | carbs | fat |
|---|---|---:|---:|---:|---:|
|169928|Peaches, yellow, raw|39|0.91|9.54|0.25|
|171688|Apples, raw, with skin (Includes foods for USDA's Food Distribution Program)|52|0.26|13.8|0.17|
|173944|Bananas, raw|89|1.09|22.8|0.33|
|169097|Oranges, raw, all commercial varieties|47|0.94|11.8|0.12|
|169910|Mangos, raw|60|0.82|15|0.38|
|170393|Carrots, raw|41|0.93|9.58|0.24|
|168462|Spinach, raw|23|2.86|3.63|0.39|
|170026|Potatoes, flesh and skin, raw|77|2.05|17.5|0.09|
|169756|Rice, white, long-grain, regular, raw, unenriched|365|7.13|80|0.66|
|168878|Rice, white, long-grain, regular, enriched, cooked|130|2.69|28.2|0.28|
|171077|Chicken, broiler or fryers, breast, skinless, boneless, meat only, raw|120|22.5|0|2.62|
|171477|Chicken, broilers or fryers, breast, meat only, cooked, roasted|165|31|0|3.57|
|173424|Egg, whole, cooked, hard-boiled|155|12.6|1.12|10.6|

Bare fruit names retain the existing raw-food convention, explicitly disclosed
in the returned name/notes. Staples and animal proteins require preparation
in the alias; rice also requires the grain/enrichment distinction. Unsupported
preparations, added ingredients, brands and dishes deliberately return no match.
Weights must be edible weights in the stated preparation (never shell/bone/
peel-inclusive weights). No piece-to-gram conversions are inferred.
