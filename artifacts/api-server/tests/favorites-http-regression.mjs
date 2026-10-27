/**
 * Run from an authenticated test session against the actual API.
 * request(body) must POST JSON to /api/account/favorites and return its parsed
 * response (throw on non-2xx). Use two isolated sessions of the SAME synthetic
 * account for writeRequest and restoreRequest. No credentials are stored here.
 */
export async function runFavoritesHttpRegression(writeRequest, restoreRequest, namespace) {
  const entries = Array.from({ length: 300 }, (_, index) => {
    const id = `${namespace}-${index}`;
    return { key: id, revision: 0, food: {
      id, name: `منتج غذائي لاختبار استرجاع المفضلة ${index}`,
      brand: 'علامة تجارية تجريبية', source: 'Open Food Facts',
      calories: 100, protein: 5, carbs: 10, fat: 2,
      serving: '100 g', catalog: 'saudi', nutritionComplete: true,
      image: `https://images.openfoodfacts.org/images/products/629/000/000/${index}/front_ar.4.400.jpg`,
      marketCountries: ['Saudi Arabia', 'United Arab Emirates'],
      originCountries: ['Saudi Arabia'], nutritionConfidence: 'high',
      nutritionBasis: '100g',
      nutritionConfidenceReason: 'القيم الغذائية مدونة على عبوة المنتج ومكتملة لكل 100 غرام.',
    } };
  });
  const bytes = new TextEncoder().encode(JSON.stringify({ entries })).length;
  if (bytes <= 100 * 1024) throw new Error('Fixture must exceed the default JSON parser limit');
  const keys = new Set(entries.map((entry) => entry.key));
  try {
    await writeRequest({ entries });
    const restored = await restoreRequest({ entries: [] });
    const actual = restored.entries.filter((entry) => keys.has(entry.key) && entry.food);
    if (actual.length !== 300) throw new Error(`Restored ${actual.length}/300 favorites`);
    for (const entry of actual) {
      const expected = entries.find((item) => item.key === entry.key);
      if (entry.food.name !== expected.food.name || entry.food.nutritionConfidenceReason !== expected.food.nutritionConfidenceReason) {
        throw new Error('Product metadata was not preserved');
      }
    }
    return { bytes, restored: actual.length };
  } finally {
    // Clean up only this synthetic fixture; keep deletion tombstones.
    const snapshot = await writeRequest({ entries: [] });
    const removals = snapshot.entries.filter((entry) => keys.has(entry.key))
      .map((entry) => ({ key: entry.key, revision: entry.revision, food: null }));
    if (removals.length) await writeRequest({ entries: removals });
  }
}
