import test from "node:test";
import assert from "node:assert/strict";
import {
  matchAiRecipePreference,
  aiRecipeFoodOptions,
  validateAiRecipe,
  validateAiRecipeImport,
  InvalidAiRecipeError,
} from "../src/lib/ai-recipe-generation";
import {
  extractRecipeText,
  fetchPublicRecipeText,
  isPublicRecipeIpv4,
  RecipeSourceError,
} from "../src/lib/recipe-source";

const remaining = { calories: 300, protein: 20, carbs: 12, fat: 20 };
const recipe = {
  title: "طماطم وبيض سريع",
  summary: "وجبة لشخص واحد مع بيض وطماطم.",
  ingredients: [
    { foodId: "171287", grams: 100, preparation: "مخفوق" },
    { foodId: "170457", grams: 100, preparation: "مقطع" },
    { foodId: "171413", grams: 5, preparation: "للطهي" },
  ],
  steps: ["سخّن الزيت في مقلاة صغيرة.", "أضف البيض والطماطم واطههما جيدًا."],
};

test("extracts recipe JSON-LD without returning scripts or unrelated page markup", () => {
  const html = `
    <html><body><nav>Navigation</nav><main>
      <script>window.privateData = "ignored";</script>
      <script type="application/ld+json">
        {"@type":"Recipe","name":"Oat bowl","description":"A simple breakfast.",
         "recipeIngredient":["50 g oats","150 ml milk"],
         "recipeInstructions":[{"@type":"HowToStep","text":"Mix the ingredients."}]}
      </script>
    </main></body></html>
  `;
  const text = extractRecipeText(html);
  assert.match(text, /Oat bowl/);
  assert.match(text, /50 g oats/);
  assert.match(text, /Mix the ingredients/);
  assert.doesNotMatch(text, /privateData|Navigation|<script/i);
});

test("rejects non-public IPv4 ranges used by URL import", () => {
  for (const address of [
    "0.0.0.0",
    "10.0.0.3",
    "100.64.0.1",
    "127.0.0.1",
    "169.254.0.2",
    "172.20.1.1",
    "192.168.1.1",
    "198.18.0.1",
    "203.0.113.4",
    "224.0.0.1",
    "255.255.255.255",
  ]) {
    assert.equal(isPublicRecipeIpv4(address), false, address);
  }
  assert.equal(isPublicRecipeIpv4("93.184.216.34"), true);
});

test("fetches only HTTPS page text and revalidates every redirect before another request", async () => {
  const calls: Array<{ url: string; address: string }> = [];
  const text = await fetchPublicRecipeText("https://recipes.example/one", {
    resolveAddresses: async () => [{ address: "93.184.216.34", family: 4 }],
    requestPage: async (url, address) => {
      calls.push({ url: url.toString(), address });
      return {
        statusCode: 200,
        headers: { "content-type": "text/html; charset=utf-8" },
        body: Buffer.from("<main><p>Mix 50 g oats with milk and serve.</p></main>"),
      };
    },
  });
  assert.match(text, /Mix 50 g oats/);
  assert.deepEqual(calls, [{ url: "https://recipes.example/one", address: "93.184.216.34" }]);

  let requests = 0;
  await assert.rejects(
    () => fetchPublicRecipeText("https://recipes.example/redirect", {
      resolveAddresses: async () => [{ address: "93.184.216.34", family: 4 }],
      requestPage: async () => {
        requests += 1;
        return {
          statusCode: 302,
          headers: { location: "http://127.0.0.1/admin" },
          body: null,
        };
      },
    }),
    (error: unknown) => error instanceof RecipeSourceError && error.code === "not_public",
  );
  assert.equal(requests, 1);
});

test("rejects unsupported schemes and direct IP links without making a request", async () => {
  await assert.rejects(
    () => fetchPublicRecipeText("http://recipes.example/"),
    (error: unknown) => error instanceof RecipeSourceError,
  );
  await assert.rejects(
    () => fetchPublicRecipeText("https://127.0.0.1/"),
    (error: unknown) => error instanceof RecipeSourceError,
  );
});

test("matches requested Arabic ingredients to exact USDA reference foods", () => {
  const matched = matchAiRecipePreference("بيض مع طماطم");
  assert.deepEqual(matched?.map((food) => food.id).sort(), ["170457", "171287"]);
  assert.deepEqual(matchAiRecipePreference("بيض وطماطم")?.map((food) => food.id).sort(), ["170457", "171287"]);
  assert.equal(matchAiRecipePreference("بيض مسلوق")?.[0]?.id, "173424");
  assert.equal(matchAiRecipePreference("بيضتين")?.[0]?.id, "171287");
  assert.equal(matchAiRecipePreference("مكوّن غير موجود"), null);
});

test("calculates generated recipe nutrition from USDA references, not model totals", () => {
  const required = matchAiRecipePreference("بيض مع طماطم");
  assert.ok(required);
  const result = validateAiRecipe(recipe, remaining, required, "ar");
  assert.deepEqual(result.recipe.totals, {
    calories: 205,
    protein: 13.5,
    carbs: 4.6,
    fat: 14.7,
  });
  assert.equal(result.recipe.ingredients[0].sourceId, "USDA-FDC-171287");
  assert.equal(result.recipe.servings, 1);
});

test("rejects recipes that omit a required ingredient, exceed targets, or invent a food ID", () => {
  const required = matchAiRecipePreference("بيض مع طماطم");
  assert.ok(required);
  assert.throws(
    () => validateAiRecipe({ ...recipe, ingredients: recipe.ingredients.slice(1) }, remaining, required, "ar"),
    InvalidAiRecipeError,
  );
  assert.throws(
    () => validateAiRecipe({
      ...recipe,
      ingredients: [{ foodId: "not-usda", grams: 100 }, ...recipe.ingredients.slice(1)],
    }, remaining, required, "ar"),
    InvalidAiRecipeError,
  );
  assert.throws(
    () => validateAiRecipe(recipe, { ...remaining, calories: 100 }, required, "ar"),
    InvalidAiRecipeError,
  );
});

test("imports and adapts a recipe using only USDA reference values", () => {
  const egg = matchAiRecipePreference("بيض")?.[0];
  const tomato = matchAiRecipePreference("طماطم")?.[0];
  assert.ok(egg);
  assert.ok(tomato);
  const result = validateAiRecipeImport({
    title: "بيض بالطماطم",
    summary: "تعديل مبسط للوصفة.",
    originalIngredients: [
      { foodId: egg.id, grams: 100 },
      { foodId: tomato.id, grams: 100 },
    ],
    ingredients: [
      { foodId: egg.id, grams: 80 },
      { foodId: tomato.id, grams: 100 },
    ],
    steps: ["اخلط المكونات.", "اطهها حتى تنضج."],
  }, 2, ["lighter"], [], "ar");
  assert.equal(result.recipe.servings, 2);
  assert.equal(result.recipe.ingredients[0].sourceId, `USDA-FDC-${egg.id}`);
  assert.ok(result.recipe.originalTotals.calories > result.recipe.totals.calories);
  assert.deepEqual(result.recipe.changes, [`تعديل كمية ${result.recipe.ingredients[0].name} من 100 إلى 80 غ`]);
  assert.match(result.recipe.safetyNote, /تقديرية/);
});

test("rejects an adapted recipe that matches a selected allergy", () => {
  const egg = matchAiRecipePreference("بيض")?.[0];
  const tomato = matchAiRecipePreference("طماطم")?.[0];
  const milk = aiRecipeFoodOptions("ar").find((food) => /حليب|لبن|جبن|زبادي|قشطة|كريمة|زبدة/.test(food.name));
  assert.ok(egg);
  assert.ok(tomato);
  assert.ok(milk);
  assert.throws(() => validateAiRecipeImport({
    title: "وصفة",
    summary: "وصفة اختبار.",
    originalIngredients: [
      { foodId: egg.id, grams: 100 },
      { foodId: tomato.id, grams: 100 },
    ],
    ingredients: [
      { foodId: egg.id, grams: 100 },
      { foodId: milk.id, grams: 100 },
    ],
    steps: ["خطوة أولى.", "خطوة ثانية."],
  }, 1, [], ["dairy"], "ar"), InvalidAiRecipeError);
});
