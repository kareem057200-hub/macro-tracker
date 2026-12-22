import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import type { Server } from "node:http";
import express from "express";
import { AnalyzeFoodNutritionResponse } from "@workspace/api-zod";
import router from "../src/routes/food-nutrition";
import { setResponse, setResponses, callCount, lastRequest } from "./fixtures/food-nutrition-ai";
import {
  buildProductWebQueries,
  normalizeProductWebSources,
  nutritionFromWebEvidence,
  searchProductWithGemini,
  setProductSearchFetcherForTests,
} from "../src/lib/product-web-search";
import {
  makeVerifiedProductKey,
  normalizeProductBarcode,
  type VerifiedFoodProductConfirmation,
} from "../src/lib/verified-food-products";
import {
  createFoodConfirmationToken,
  verifyFoodConfirmationToken,
} from "../src/lib/verified-food-confirmation-token";
import {
  matchStoredFoodProduct,
  packageSizeForIdentity,
  resolveStoredFoodProduct,
  type StoredFoodCandidate,
} from "../src/lib/stored-food-match";

type GeminiNutrition = {
  productMatch: 'exact' | 'uncertain' | 'no_match';
  productName: string;
  brand: string;
  packageSize: string;
  barcode: string;
  sourceUrl: string;
  basisAmount: number | null;
  basisUnit: 'g' | 'ml';
  calories: number | null;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
  fiber: number | null;
  sugar: number | null;
  sodium: number | null;
  potassium: number | null;
};

let productSearchCalls: Array<{ url: string; headers: HeadersInit; body: Record<string, unknown> }> = [];

function setGeminiProductResponse(
  nutrition: GeminiNutrition,
  title = nutrition.productName || 'Product source',
  url = nutrition.sourceUrl || 'https://foods.example.test/product',
) {
  productSearchCalls = [];
  setProductSearchFetcherForTests(async (input, init) => {
    let body: Record<string, unknown> = {};
    try {
      body = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
    } catch {}
    productSearchCalls.push({
      url: String(input),
      headers: init?.headers as HeadersInit,
      body,
    });
    return new Response(JSON.stringify({
      candidates: [{
        content: { parts: [{ text: JSON.stringify(nutrition) }] },
        groundingMetadata: {
          groundingChunks: url ? [{ web: { title, uri: url } }] : [],
        },
      }],
      usageMetadata: { promptTokenCount: 25, candidatesTokenCount: 36 },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  });
}

const noMatchNutrition: GeminiNutrition = {
  productMatch: 'uncertain',
  productName: '',
  brand: '',
  packageSize: '',
  barcode: '',
  sourceUrl: '',
  basisAmount: null,
  basisUnit: 'g',
  calories: null,
  protein: null,
  carbs: null,
  fat: null,
  fiber: null,
  sugar: null,
  sodium: null,
  potassium: null,
};

function exactNutrition(input: Partial<GeminiNutrition> & Pick<GeminiNutrition, 'productName' | 'brand' | 'packageSize' | 'sourceUrl' | 'basisAmount' | 'basisUnit' | 'calories' | 'protein' | 'carbs' | 'fat'>): GeminiNutrition {
  return {
    ...noMatchNutrition,
    ...input,
    productMatch: 'exact',
    barcode: input.barcode ?? '',
    fiber: input.fiber ?? null,
    sugar: input.sugar ?? null,
    sodium: input.sodium ?? null,
    potassium: input.potassium ?? null,
  };
}

const valid = {
  status: "ready",
  productName: "تفاحة",
  brand: "",
  calories: 52,
  protein: 0.3,
  carbs: 14,
  fat: 0.2,
  basis: "100g",
  confidence: "low",
  sourceType: "estimate",
  notes: "تقدير تقريبي؛ راجع القيم قبل الحفظ.",
  missingDetails: [],
};

const storedFood = (overrides: Partial<StoredFoodCandidate> = {}): StoredFoodCandidate => ({
  barcode: null,
  productName: 'U Pro Protein Milk',
  brand: 'U Pro',
  packageSize: '425 ml',
  basis: '100ml',
  calories: 87,
  protein: 9.5,
  carbs: 10,
  fat: 0.05,
  fiber: null,
  sugar: 0,
  sodium: null,
  potassium: null,
  sourceType: 'label',
  ...overrides,
});

test('stored product matching prioritizes an exact barcode', () => {
  const product = storedFood({ barcode: '5060811380604' });
  const match = matchStoredFoodProduct([product], {
    barcode: '5060811380604',
    productName: 'A different OCR name',
    brand: 'Different brand',
    packageSize: '425 ml',
  });
  assert.deepEqual(match, { product, needsPackageReview: false });
});

test('a matching barcode does not override two known, different package sizes', () => {
  assert.equal(matchStoredFoodProduct([
    storedFood({ barcode: '5060811380604' }),
  ], {
    barcode: '5060811380604',
    productName: 'OCR product',
    brand: '',
    packageSize: '320 ml',
  }), null);
});

test('an exact barcode and requested package select the matching size among conflicting variants', () => {
  const matching = storedFood({ barcode: '5060811380604', packageSize: '425 ml' });
  const otherVariant = storedFood({ barcode: '5060811380604', packageSize: '320 ml', carbs: 8 });
  assert.deepEqual(matchStoredFoodProduct([matching, otherVariant], {
    barcode: '5060811380604',
    productName: 'U Pro Protein Milk',
    brand: 'U Pro',
    packageSize: '425 ml',
  }), { product: matching, needsPackageReview: false });
});

test('stored product matching rejects a known package-size mismatch', () => {
  assert.equal(matchStoredFoodProduct([storedFood()], {
    productName: 'U Pro Protein Milk 320 ml',
    brand: 'U Pro',
  }), null);
});

test('stored product matching fills an exact name, brand, and equivalent package size', () => {
  const product = storedFood({ packageSize: '1 kg' });
  const match = matchStoredFoodProduct([product], {
    productName: 'U Pro Protein Milk 1000 g',
    brand: 'U Pro',
    packageSize: '1000g',
  });
  assert.deepEqual(match, { product, needsPackageReview: false });
});

test('stored product matching marks unknown package size for review', () => {
  const product = storedFood();
  const match = matchStoredFoodProduct([product], {
    productName: 'U Pro Protein Milk',
    brand: 'U Pro',
  });
  assert.deepEqual(match, { product, needsPackageReview: true });
});

test('package-size inference does not treat a protein claim as the package amount', () => {
  assert.equal(
    packageSizeForIdentity(undefined, 'U Pro Milk 40g protein 425 ml'),
    '425 ml',
  );
});

test('stored product matching refuses unknown-size variants with conflicting macros', () => {
  const candidates = [
    storedFood({ packageSize: '320 ml' }),
    storedFood({ packageSize: '425 ml', carbs: 12 }),
  ];
  const identity = {
    productName: 'U Pro Protein Milk',
    brand: 'U Pro',
  };
  assert.equal(matchStoredFoodProduct(candidates, identity), null);
  assert.deepEqual(resolveStoredFoodProduct(candidates, identity), { status: 'conflict' });
});
let server: Server;
let url: string;
let requestId = 0;

before(async () => {
  process.env.GEMINI_API_KEY = 'test-gemini-key';
  process.env.SESSION_SECRET = 'test-only-food-confirmation-secret';
  const app = express();
  // Test-only proxy setting gives each case its own rate-limit bucket.
  app.set("trust proxy", true);
  app.use(express.json());
  app.use((req, _res, next) => {
    req.log = { error() {}, warn() {} } as typeof req.log;
    next();
  });
  app.use(router);
  await new Promise<void>((resolve) => {
    server = app.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  assert(address && typeof address === "object");
  url = `http://127.0.0.1:${address.port}/openai/food-nutrition`;
});

beforeEach(() => {
  setGeminiProductResponse(noMatchNutrition, '', '');
});
after(() => new Promise<void>((resolve, reject) => {
  server.close((error) => error ? reject(error) : resolve());
}));

async function analyze(output: unknown) {
  setResponse(output);
  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Forwarded-For": `192.0.2.${++requestId}` },
    // Exercise label analysis, not the deterministic text-reference branch.
    // Provider and entitlement middleware are replaced only in this test bundle.
    body: JSON.stringify({
      sessionConsent: true, details: "اقرأ جدول التغذية",
      nutritionLabelImageBase64: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aL1sAAAAASUVORK5CYII=",
      nutritionLabelImageMimeType: "image/png",
    }),
  });
}

async function analyzeAutoPhoto(output: unknown) {
  setResponse(output);
  return fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': `192.0.2.${++requestId}` },
    body: JSON.stringify({
      sessionConsent: true,
      details: '',
      imageBase64: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aL1sAAAAASUVORK5CYII=',
      imageMimeType: 'image/png',
    }),
  });
}

async function identifyProduct(output: unknown) {
  setResponse(output);
  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Forwarded-For": `192.0.2.${++requestId}` },
    body: JSON.stringify({
      sessionConsent: true,
      identificationOnly: true,
      details: "",
      imageBase64: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aL1sAAAAASUVORK5CYII=",
      imageMimeType: "image/png",
    }),
  });
}

async function searchProductByName(productName: string, brand: string) {
  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Forwarded-For": `192.0.2.${++requestId}` },
    body: JSON.stringify({
      sessionConsent: true,
      identificationOnly: true,
      productName,
      brand,
      details: "",
    }),
  });
}

async function meal(details: string, image = false) {
  return fetch(url, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sessionConsent: true, mealEstimate: true, details,
      ...(image ? {
        imageMimeType: 'image/png',
        imageBase64: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aL1sAAAAASUVORK5CYII=',
      } : {}),
    }),
  });
}

test("front-only product photos return identity but never AI-generated nutrition", async () => {
  const response = await identifyProduct({
    ...valid,
    productName: "زبادي يوناني",
    brand: "المراعي",
    calories: 260,
    protein: 20,
    carbs: 18,
    fat: 12,
    fiber: 3,
    sugar: 8,
    sodium: 100,
    potassium: 200,
  });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.status, "needs_details");
  assert.equal(body.productName, "زبادي يوناني");
  assert.equal(body.brand, "المراعي");
  assert.equal(body.sourceType, "unknown");
  assert.equal(body.confidence, "low");
  for (const key of ["calories", "protein", "carbs", "fat", "fiber", "sugar", "sodium", "potassium"]) {
    assert.equal(body[key], null, key);
  }
});

test('one automatic product photo never accepts AI-only macros before web verification', async () => {
  const response = await analyzeAutoPhoto({
    ...valid,
    productName: 'U Pro protein milk',
    brand: 'U Pro',
    calories: 210,
    protein: 30,
    carbs: 8,
    fat: 2,
  });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.status, 'needs_details');
  assert.equal(body.productName, 'U Pro protein milk');
  assert.equal(body.sourceType, 'unknown');
  for (const key of ['calories', 'protein', 'carbs', 'fat']) assert.equal(body[key], null);
  assert(productSearchCalls.length > 0);
  const request = lastRequest as { messages: Array<{ role: string; content: unknown }> };
  assert.match(String(request.messages[0]?.content), /اقرأ العلامة التجارية حرفيًا من الشعار أو النص الظاهر/);
  assert.match(String(request.messages[0]?.content), /لا تستنتج الشركة من فئة المنتج/);
});

test('front and nutrition-label photos pass through together and label values take priority', async () => {
  const before = callCount;
  setResponse({
    ...valid,
    productName: 'زبادي يوناني',
    brand: 'المراعي',
    sourceType: 'label',
    confidence: 'medium',
    calories: 80,
    protein: 8,
    carbs: 5,
    fat: 3,
  });
  const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aL1sAAAAASUVORK5CYII=';
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': `192.0.2.${++requestId}` },
    body: JSON.stringify({
      sessionConsent: true,
      details: '',
      frontImageBase64: png,
      frontImageMimeType: 'image/png',
      nutritionLabelImageBase64: png,
      nutritionLabelImageMimeType: 'image/png',
    }),
  });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.status, 'ready');
  assert.equal(body.sourceType, 'label');
  assert.equal(body.calories, 80);
  assert.equal(callCount, before + 1);
  const content = (lastRequest as { messages: Array<{ content: Array<{ type: string; text?: string }> }> }).messages[1].content;
  assert.equal(content.filter((part) => part.type === 'image_url').length, 2);
  assert.match(content.map((part) => part.text).join(' '), /واجهة العبوة/);
  assert.match(content.map((part) => part.text).join(' '), /ملصق التغذية/);
});

test('product web facts require exact matching source and verbatim evidence', () => {
  const snippet = 'Serving size: 1 tub (150 g). Calories 120 kcal. Protein 15 g. Total Carbohydrate 8 g. Total Fat 2 g.';
  const sources = [{
    title: 'Frost Vanilla Yogurt Nutrition',
    url: 'https://foods.example.test/frost-vanilla-yogurt',
    snippet,
  }];
  const result = nutritionFromWebEvidence({
    productMatch: 'exact',
    sourceUrl: sources[0].url,
    basisAmount: 150,
    basisUnit: 'g',
    calories: 120,
    protein: 15,
    carbs: 8,
    fat: 2,
    fiber: null,
    sugar: null,
    sodium: null,
    potassium: null,
    evidence: {
      basis: 'Serving size: 1 tub (150 g)',
      calories: 'Calories 120 kcal',
      protein: 'Protein 15 g',
      carbs: 'Total Carbohydrate 8 g',
      fat: 'Total Fat 2 g',
    },
  }, sources, 'Frost Vanilla Yogurt', 'Frost');
  assert.deepEqual(
    { calories: result?.calories, protein: result?.protein, carbs: result?.carbs, fat: result?.fat, basis: result?.basis },
    { calories: 80, protein: 10, carbs: 5.33, fat: 1.33, basis: '100g' },
  );
  assert.equal(
    nutritionFromWebEvidence({
      productMatch: 'exact',
      sourceUrl: sources[0].url,
      basisAmount: 150,
      basisUnit: 'g',
      calories: 999,
      evidence: { basis: 'Serving size: 1 tub (150 g)', calories: 'Calories 120 kcal' },
    }, sources, 'Frost Vanilla Yogurt', 'Frost'),
    null,
  );
  assert.equal(
    nutritionFromWebEvidence({
      productMatch: 'exact',
      sourceUrl: sources[0].url,
      basisAmount: 150,
      basisUnit: 'g',
      calories: 120,
      evidence: { basis: 'Serving size: 1 tub (150 g)', calories: 'Calories 120 kcal' },
    }, sources, 'Frost Chocolate Yogurt', 'Frost'),
    null,
  );
  assert.deepEqual(normalizeProductWebSources({
    grounding: { generic: [
      { title: 'Valid page', url: 'https://example.test/item', snippets: ['Calories: 10 kcal'] },
      { title: 'Unsafe URL', url: 'http://example.test/item', snippets: ['Calories: 10 kcal'] },
      { title: 'Duplicate', url: 'https://example.test/item', snippets: ['Calories: 20 kcal'] },
    ] },
  }), [{ title: 'Valid page', url: 'https://example.test/item', snippet: 'Calories: 10 kcal' }]);
});

test('product web search uses independent queries and the package language', async () => {
  setGeminiProductResponse(noMatchNutrition);
  const queries = buildProductWebQueries('Protein Flatbreads Plain Multiseed', 'beFIT', 'ar');
  assert.equal(queries.length, 3);
  assert.equal(queries[0].searchLanguage, 'en');
  assert.match(queries[0].query, /beFIT.*Protein Flatbreads Plain Multiseed/);
  assert.doesNotMatch(queries[1].query, /beFIT/i);
  assert.equal(queries[2].searchLanguage, 'ar');
  assert.match(queries[2].query, /القيم الغذائية/);

  const result = await searchProductWithGemini('Protein Flatbreads Plain Multiseed', 'beFIT', 'ar');
  assert.equal(result.nutrition, null);
  assert.equal(productSearchCalls.length, 1);
  assert.match(productSearchCalls[0].url, /gemini-4-hydrogen:generateContent/);
  assert.deepEqual(productSearchCalls[0].body.tools, [{ google_search: {} }]);
  const generationConfig = productSearchCalls[0].body.generationConfig as {
    responseJsonSchema?: { type?: string; properties?: Record<string, { type?: unknown }> };
  };
  assert.equal(generationConfig.responseJsonSchema?.type, 'object');
  assert.deepEqual(generationConfig.responseJsonSchema?.properties?.calories?.type, ['number', 'null']);
  assert.match(JSON.stringify(productSearchCalls[0].body.systemInstruction), /repeat productName, brand and packageSize exactly/);
  const headers = new Headers(productSearchCalls[0].headers);
  assert.equal(headers.get('x-goog-api-key'), 'test-gemini-key');
  assert.match(JSON.stringify(productSearchCalls[0].body), /القيم الغذائية/);
});

test('web evidence matches singular product terms but rejects a different flavor', () => {
  const url = 'https://foods.example.test/befit/plain-multiseed';
  const source = {
    title: 'beFIT Protein Flatbread Plain Multiseed',
    url,
    snippet: 'Serving size 1 flatbread (60 g). Calories 120 kcal. Protein 17 g. Total Carbohydrate 18 g. Total Fat 3 g.',
  };
  const evidence = {
    productMatch: 'exact',
    sourceUrl: url,
    basisAmount: 60,
    basisUnit: 'g',
    calories: 120,
    protein: 17,
    carbs: 18,
    fat: 3,
    evidence: {
      basis: 'Serving size 1 flatbread (60 g)',
      calories: 'Calories 120 kcal',
      protein: 'Protein 17 g',
      carbs: 'Total Carbohydrate 18 g',
      fat: 'Total Fat 3 g',
    },
  };
  assert.equal(
    nutritionFromWebEvidence(evidence, [source], 'Protein Flatbreads Plain Multiseed', 'beFIT')?.protein,
    28.33,
  );
  assert.equal(
    nutritionFromWebEvidence(evidence, [source], 'Protein Flatbreads Chocolate Multiseed', 'beFIT'),
    null,
  );
});

test('grounded nutrition requires the exact package, cited page, and requested barcode', async () => {
  const productName = 'NorthStar Clear Protein Cocoa Drink';
  const brand = 'NorthStar';
  const sourceUrl = 'https://foods.example.test/northstar-clear-cocoa';
  const response = exactNutrition({
    productName,
    brand,
    packageSize: '250 ml',
    barcode: '12345678',
    sourceUrl,
    basisAmount: 250,
    basisUnit: 'ml',
    calories: 120,
    protein: 20,
    carbs: 5,
    fat: 2,
  });
  setGeminiProductResponse(response, productName, sourceUrl);
  const exactMatch = await searchProductWithGemini(productName, brand, 'en', {
    packageSize: '250ml',
    barcode: '12345678',
  });
  assert.equal(exactMatch.nutrition?.calories, 48);
  assert.equal(exactMatch.nutrition?.sourceUrl, sourceUrl);
  assert.equal(exactMatch.nutrition?.packageSize, '250 ml');

  setGeminiProductResponse(response, productName, sourceUrl);
  const wrongPackage = await searchProductWithGemini(productName, brand, 'en', {
    packageSize: '330 ml',
    barcode: '12345678',
  });
  assert.equal(wrongPackage.nutrition, null);

  setGeminiProductResponse(response, productName, sourceUrl);
  const wrongBarcode = await searchProductWithGemini(productName, brand, 'en', {
    packageSize: '250 ml',
    barcode: '87654321',
  });
  assert.equal(wrongBarcode.nutrition, null);
});

test('verified product keys use barcodes or exact name, brand, and package size', () => {
  assert.equal(normalizeProductBarcode('12-345678'), '12345678');
  assert.equal(normalizeProductBarcode('12345'), undefined);
  assert.equal(
    makeVerifiedProductKey({ productName: 'NorthStar Cocoa', brand: 'NorthStar', packageSize: '250 ml' }),
    makeVerifiedProductKey({ productName: 'northstar cocoa', brand: 'northstar', packageSize: '250ml' }),
  );
  assert.equal(makeVerifiedProductKey({ productName: 'NorthStar Cocoa', brand: 'NorthStar' }), null);
  assert.equal(
    makeVerifiedProductKey({ productName: 'Anything', brand: '', barcode: '12345678' }),
    'barcode:12345678',
  );
});

test('the server confirmation token prevents changing nutrition before shared-cache save', () => {
  const confirmed: VerifiedFoodProductConfirmation = {
    productName: 'NorthStar Clear Protein Cocoa Drink',
    brand: 'NorthStar',
    barcode: '12345678',
    packageSize: '250 ml',
    basis: '100ml',
    calories: 48,
    protein: 8,
    carbs: 2,
    fat: 0.8,
    sourceType: 'web',
    sourceId: 'NorthStar Nutrition',
    sourceUrl: 'https://foods.example.test/northstar-clear-cocoa',
  };
  const token = createFoodConfirmationToken(confirmed);
  assert.ok(token);
  assert.equal(verifyFoodConfirmationToken(token, confirmed), true);
  assert.equal(verifyFoodConfirmationToken(token, { ...confirmed, calories: 49 }), false);
  assert.equal(verifyFoodConfirmationToken(`${token}tampered`, confirmed), false);
});

test('corrected product names can run a web search without sending the photos again', async () => {
  const productName = 'NorthStar Clear Protein Cocoa Drink';
  const brand = 'NorthStar';
  const sourceUrl = 'https://foods.example.test/northstar-clear-cocoa';
  setGeminiProductResponse(exactNutrition({
    productName,
    brand,
    packageSize: '250 ml',
    sourceUrl,
    basisAmount: 250,
    basisUnit: 'ml',
    calories: 120,
    protein: 20,
    carbs: 5,
    fat: 2,
  }), productName, sourceUrl);
  const before = callCount;
  const response = await searchProductByName(productName, brand);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.status, 'ready');
  assert.equal(body.productName, productName);
  assert.equal(body.brand, brand);
  assert.equal(body.sourceType, 'web');
  assert.equal(body.basis, '100ml');
  assert.equal(body.calories, 48);
  assert.equal(body.protein, 8);
  assert.equal(callCount, before);
  assert.equal(productSearchCalls.length, 1);
});

test('matched web source can supply complete values with the cited link', async () => {
  const name = 'Arctic Plain Greek Yogurt';
  const brand = 'Arctic';
  const sourceUrl = 'https://foods.example.test/arctic-plain-greek-yogurt';
  setGeminiProductResponse(exactNutrition({
    productName: name,
    brand,
    packageSize: '150 g',
    sourceUrl,
    basisAmount: 150,
    basisUnit: 'g',
    calories: 120,
    protein: 15,
    carbs: 8,
    fat: 2,
  }), name, sourceUrl);
  setResponse({
    ...valid,
    status: 'needs_details',
    productName: name,
    brand,
    sourceType: 'unknown',
    calories: null,
    protein: null,
    carbs: null,
    fat: null,
  });
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': `192.0.2.${++requestId}` },
    body: JSON.stringify({
      sessionConsent: true,
      details: '',
      identificationOnly: true,
      frontImageBase64: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aL1sAAAAASUVORK5CYII=',
      frontImageMimeType: 'image/png',
    }),
  });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.status, 'ready');
  assert.equal(body.sourceType, 'web');
  assert.equal(body.sourceUrl, sourceUrl);
  assert.equal(body.calories, 80);
  assert.equal(body.protein, 10);
  assert.equal(body.carbs, 5.33);
  assert.equal(body.fat, 1.33);
  assert.equal(body.webSources[0].url, sourceUrl);
  assert.equal(productSearchCalls.length, 1);
});

test('quick meal supplies a reference portion without AI or manual calories', async () => {
  const before = callCount;
  const response = await meal('حبه بيض مسلوقة');
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.status, 'ready');
  assert.equal(result.portionGrams, 50);
  assert.equal(result.calories, 155);
  assert.equal(result.calories * result.portionGrams / 100, 77.5);
  assert.equal(result.protein, 12.6);
  assert.equal(callCount, before);
  assert.equal(result.sourceId, 'USDA-FDC-173424');
  assert.deepEqual(await (await meal('حبة بيض مسلوقة')).json(), result);
});

test('cocoa powder resolves by USDA reference without an AI request', async () => {
  const before = callCount;
  const response = await meal('10 جرام كاكاو باودر');
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.status, 'ready');
  assert.equal(body.sourceId, 'USDA-FDC-169593');
  assert.equal(body.portionGrams, 10);
  assert.equal(body.calories, 228);
  assert.equal(callCount, before);
});

test('protein scoop macros supplied by the user are calculated transparently', async () => {
  const before = callCount;
  const response = await meal('سكوب بروتين 27 جرام بروتين زيرو كارب زيرو دهون');
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.status, 'ready');
  assert.equal(body.sourceId, 'USDA-FDC-173180');
  assert.equal(body.portionGrams, 32);
  assert.equal(body.protein * 0.32, 27);
  assert.equal(body.calories * 0.32, 108);
  assert.equal(body.carbs, 0);
  assert.equal(body.fat, 0);
  assert.equal(callCount, before);
});

test('photo alone counts five eggs but never accepts AI-generated nutrients', async () => {
  setResponse({ items: [{ id: '173424', quantity: 5, unit: 'portion' }], calories: 9999 });
  const response = await meal('', true);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.portionGrams, 250);
  assert.equal(body.calories, 155);
  assert.equal(body.protein, 12.6);
  assert.match(body.notes, /بصري/);
  assert.equal(body.sourceType, 'estimate');
});

test('photo nutrition labels preserve printed macros and serving weight', async () => {
  setResponse({
    nutritionLabel: {
      productName: 'وجبة دجاج',
      basisAmount: 220,
      basisUnit: 'g',
      portionAmount: 220,
      portionSource: 'label',
      portionDescription: 'حصة 220 غ',
      calories: 214,
      protein: 34.5,
      carbs: 9.4,
      fat: 3.2,
      fiber: null,
      sugar: null,
      sodium: null,
      potassium: null,
    },
    items: [{ id: '171477', quantity: 150, unit: 'g' }],
  });
  const body = await (await meal('', true)).json();
  assert.equal(body.status, 'ready');
  assert.equal(body.sourceType, 'label');
  assert.equal(body.confidence, 'medium');
  assert.equal(body.portionGrams, 220);
  assert.equal(body.portionDescription, 'حصة 220 غ');
  assert(Math.abs(body.calories * 2.2 - 214) < 0.01);
  assert(Math.abs(body.protein * 2.2 - 34.5) < 0.01);
  assert(Math.abs(body.carbs * 2.2 - 9.4) < 0.01);
  assert(Math.abs(body.fat * 2.2 - 3.2) < 0.01);
  assert.match(body.notes, /ملصق التغذية/);
  assert.equal(AnalyzeFoodNutritionResponse.safeParse(body).success, true);
});

test('photo with separate meals returns each one and sums their complete nutrition once', async () => {
  setResponse({
    meals: [
      {
        name: 'وجبة البيض',
        position: 'اليسار',
        items: [{ id: '173424', quantity: 2, unit: 'portion' }],
        identifiedFoods: ['بيض مسلوق'],
        omittedComponents: [],
      },
      {
        name: 'وجبة الأرز والدجاج',
        position: 'اليمين',
        items: [
          { id: '168878', quantity: 100, unit: 'g' },
          { id: '171477', quantity: 150, unit: 'g' },
        ],
        identifiedFoods: ['أرز أبيض مطبوخ', 'صدر دجاج مشوي'],
        omittedComponents: [],
      },
    ],
  });
  const body = await (await meal('', true)).json();
  assert.equal(body.status, 'ready');
  assert.equal(AnalyzeFoodNutritionResponse.safeParse(body).success, true);
  assert.equal(body.meals.length, 2);
  assert.equal(body.components.length, 3);
  assert(body.components.some((component: { productName: string }) => /أرز/.test(component.productName)));
  assert(body.components.some((component: { productName: string }) => /دجاج/.test(component.productName)));
  assert.deepEqual(body.meals.map((item: { productName: string }) => item.productName), ['وجبة البيض', 'وجبة الأرز والدجاج']);
  assert(body.meals.every((item: { status: string }) => item.status === 'ready'));
  assert.match(body.meals[0].sourceId, /USDA-FDC-173424/);
  assert.match(body.meals[0].sourceUrl, /^https:\/\/fdc\.nal\.usda\.gov\//);
  const mealCalories = body.meals.reduce(
    (sum: number, item: { calories: number; portionGrams: number }) => sum + item.calories * item.portionGrams / 100,
    0,
  );
  assert.equal(body.portionGrams, 350);
  assert(Math.abs(body.calories * body.portionGrams / 100 - mealCalories) < 0.1);
  assert.match(body.notes, /بشكل منفصل/);
});

test('unknown meal stays separate and is excluded from the combined total', async () => {
  setResponses([
    {
      meals: [
        {
          name: 'بيض مسلوق',
          items: [{ id: '173424', quantity: 1, unit: 'portion' }],
          identifiedFoods: ['بيض مسلوق'],
          omittedComponents: [],
        },
        {
          name: 'وجبة غير واضحة',
          items: [],
          identifiedFoods: ['طبق غير معروف'],
          omittedComponents: ['طبق غير معروف'],
        },
      ],
    },
    { estimates: [] },
    { estimates: [] },
  ]);
  const body = await (await meal('', true)).json();
  assert.equal(body.status, 'needs_details');
  assert.equal(body.meals.length, 2);
  assert.equal(body.meals[0].status, 'ready');
  assert.equal(body.meals[1].status, 'needs_details');
  assert.equal(body.meals[1].calories, null);
  assert.equal(body.components.length, 2);
  assert(body.components.some((component: { status: string; calories: number | null }) =>
    component.status === 'needs_details' && component.calories === null));
  assert.equal(body.portionGrams, 50);
  assert.match(body.notes, /لم تُحسب وجبة واحدة/);
});

test('mixed photo estimates preserve matched foods and disclose excluded ingredients', async () => {
  setResponse({
    items: [
      { id: '169249', quantity: 70, unit: 'g' },
      { id: '170457', quantity: 60, unit: 'g' },
      { id: '168409', quantity: 50, unit: 'g' },
      { id: '171413', quantity: 5, unit: 'g' },
    ],
    omittedComponents: ['صوص غير معروف', 'مكسرات غير محددة'],
  });
  const response = await meal('سلطة مشكلة', true);
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.status, 'needs_details');
  assert.equal(body.sourceType, 'estimate');
  assert.equal(body.confidence, 'low');
  assert.match(body.notes, /تقدير بصري/);
  assert.match(body.notes, /صوص غير معروف/);
  assert.match(body.notes, /مكسرات غير محددة/);
  assert.equal(body.calories, 39.4595);
  assert.deepEqual(body.missingDetails, ['صوص غير معروف', 'مكسرات غير محددة']);
});

test('written weight overrides the photo and mixed meals are aggregated once', async () => {
  setResponse({ items: [{ id: '171688', quantity: 150, unit: 'g' }] });
  const apple = await (await meal('هذه 100 غرام تفاح', true)).json();
  assert.equal(apple.portionGrams, 100);
  assert.equal(apple.calories, 52);
  const mixed = await (await meal('100 غرام رز مع 150 غرام صدر دجاج')).json();
  assert.equal(mixed.status, 'ready');
  assert.equal(mixed.portionGrams, 250);
  assert.equal(mixed.calories * mixed.portionGrams / 100, 377.5);
});

test('mixed text names each food instead of the generic composite-meal label', async () => {
  const body = await (await meal('بيض مع توست وتونة')).json();
  assert.equal(body.status, 'ready');
  assert.equal(body.identifiedFoods.length, 3);
  assert.match(body.identifiedFoods.join(' '), /بيض/);
  assert.match(body.identifiedFoods.join(' '), /خبز/);
  assert.match(body.identifiedFoods.join(' '), /تونة/);
  assert.match(body.productName, /بيض/);
  assert.match(body.productName, /خبز/);
  assert.match(body.productName, /تونة/);
  assert.doesNotMatch(body.productName, /وجبة متعددة المكونات/);
});

test('mixed photo names the recognized ingredients in the diary entry', async () => {
  setResponse({
    items: [
      { id: '173424', quantity: 1, unit: 'portion' },
      { id: '172686', quantity: 1, unit: 'portion' },
      { id: '173709', quantity: 1, unit: 'portion' },
    ],
  });
  const body = await (await meal('بيض مع توست وتونة', true)).json();
  assert.equal(body.status, 'ready');
  assert.equal(AnalyzeFoodNutritionResponse.safeParse(body).success, true);
  assert.match(body.productName, /بيض/);
  assert.match(body.productName, /خبز/);
  assert.match(body.productName, /تونة/);
  assert.doesNotMatch(body.productName, /وجبة متعددة المكونات/);
  assert.equal(body.components.length, 3);
  assert(body.components.every((component: { status: string; sourceType: string; portionGrams: number }) =>
    component.status === 'ready' && component.sourceType === 'estimate' && component.portionGrams > 0));
  assert(body.components.some((component: { productName: string }) => /بيض/.test(component.productName)));
  assert(body.components.some((component: { productName: string }) => /خبز/.test(component.productName)));
  assert(body.components.some((component: { productName: string }) => /تونة/.test(component.productName)));
});

test('does not substitute 90/10 ground beef for explicitly requested 5% veal', async () => {
  setResponse({
    items: [
      { id: '169291', quantity: 400, unit: 'g' },
      { id: '174030', quantity: 200, unit: 'g' },
    ],
    identifiedFoods: ['كوسة نيئة بالقشر', 'لحم بقري مفروم نيء 90% قليل الدهن'],
  });
  const body = await (await meal('400 جرام كوسة نية بالقشر، 200 جرام لحم عجل قليل الدهن 5%')).json();
  assert.equal(body.status, 'needs_details');
  assert.equal(body.portionGrams, 400);
  assert.equal(body.calories, 17);
  assert.deepEqual(body.identifiedFoods, ['كوسة نيئة بالقشر', 'لحم عجل قليل الدهن 5%']);
  assert.match(body.notes, /لم تدخل في التقدير/);
  assert.match(body.notes, /لحم عجل قليل الدهن 5%/);
  assert.doesNotMatch(body.productName, /بقري مفروم/);
});

test('unsupported specific meat estimate asks for details instead of returning substitute macros', async () => {
  setResponse({
    items: [{ id: '174030', quantity: 200, unit: 'g' }],
    identifiedFoods: ['لحم بقري مفروم نيء 90% قليل الدهن'],
  });
  const body = await (await meal('200 جرام لحم عجل قليل الدهن 5%')).json();
  assert.equal(body.status, 'needs_details');
  assert.equal(body.calories, null);
  assert.equal(body.protein, null);
  assert.deepEqual(body.identifiedFoods, ['لحم عجل قليل الدهن 5%']);
  assert.doesNotMatch(body.productName, /بقري مفروم/);
});

test('does not use 90/10 beef for the reported 500g raw 5% veal description', async () => {
  const requestedFood = 'لحم عجل 500 جرام قبل الطبخ 5 بالمية دهون';
  setResponses([
    {
      items: [{ id: '174030', quantity: 500, unit: 'g' }],
      identifiedFoods: ['لحم بقري مفروم نيء 90% قليل الدهن'],
    },
    { estimates: [{ name: requestedFood, grams: 500, calories: 137, protein: 21, carbs: 0, fat: 5 }] },
    { estimates: [{ name: requestedFood, grams: 500, calories: 250, protein: 20, carbs: 0, fat: 15 }] },
  ]);
  const body = await (await meal(requestedFood)).json();
  assert.equal(body.status, 'needs_details');
  assert.equal(body.calories, null);
  assert.deepEqual(body.identifiedFoods, [requestedFood]);
  assert.match(body.notes, /لم يتقارب التقديران المستقلان/);
  assert.doesNotMatch(body.productName, /بقري مفروم/);
});

test('adds an unsupported food only when two independent estimates agree', async () => {
  setResponses([
    {
      items: [
        { id: '169291', quantity: 400, unit: 'g' },
        { id: '174030', quantity: 200, unit: 'g' },
      ],
      identifiedFoods: ['كوسة نيئة بالقشر', 'لحم بقري مفروم نيء 90% قليل الدهن'],
    },
    { estimates: [{ name: 'لحم عجل قليل الدهن 5%', grams: 180, calories: 137, protein: 21, carbs: 0, fat: 5 }] },
    { estimates: [{ name: 'لحم عجل قليل الدهن 5%', grams: 225, calories: 136, protein: 20.5, carbs: 0, fat: 5.2 }] },
  ]);
  const before = callCount;
  const body = await (await meal('400 جرام كوسة نية بالقشر، 200 جرام لحم عجل قليل الدهن 5%')).json();
  assert.equal(callCount - before, 3, JSON.stringify(body));
  assert.equal(body.status, 'ready');
  assert.equal(body.sourceType, 'estimate');
  assert.equal(body.confidence, 'low');
  assert.equal(body.portionGrams, 600, JSON.stringify(body));
  assert.equal(body.calories, 56.8333);
  assert.match(body.notes, /تقديرين مستقلين متقاربين/);
  assert.match(body.notes, /ليس مرجعًا غذائيًا رسميًا/);
  assert.equal(callCount - before, 3);
});

test('an identified unmatched component gets a verified estimate even when omittedComponents is missing', async () => {
  setResponses([
    {
      items: [{ id: '171477', quantity: 100, unit: 'g' }],
      identifiedFoods: ['صدر دجاج مشوي', 'شاورما دجاج'],
    },
    { estimates: [{ name: 'شاورما دجاج', grams: 100, calories: 190, protein: 20, carbs: 5, fat: 10 }] },
    { estimates: [{ name: 'شاورما دجاج', grams: 110, calories: 195, protein: 19, carbs: 4, fat: 10 }] },
  ]);
  const body = await (await meal('طبق دجاج مع شاورما')).json();
  assert.equal(body.status, 'ready');
  assert.equal(body.sourceType, 'estimate');
  assert.equal(body.portionGrams, 205);
  assert(body.identifiedFoods.includes('شاورما دجاج'));
  assert.match(body.notes, /تقديرين مستقلين متقاربين/);
});

test('keeps unmatched nutrition uncounted when independent AI estimates disagree', async () => {
  setResponses([
    {
      items: [{ id: '174030', quantity: 200, unit: 'g' }],
      identifiedFoods: ['لحم بقري مفروم نيء 90% قليل الدهن'],
    },
    { estimates: [{ name: 'لحم عجل قليل الدهن 5%', grams: 200, calories: 220, protein: 22, carbs: 0, fat: 12 }] },
    { estimates: [{ name: 'لحم عجل قليل الدهن 5%', grams: 200, calories: 110, protein: 20, carbs: 0, fat: 4 }] },
  ]);
  const body = await (await meal('200 جرام لحم عجل قليل الدهن 5%')).json();
  assert.equal(body.status, 'needs_details');
  assert.equal(body.calories, null);
  assert.equal(body.protein, null);
  assert.match(body.notes, /لم يتقارب التقديران المستقلان/);
  assert.deepEqual(body.identifiedFoods, ['لحم عجل قليل الدهن 5%']);
});

test('falls back to two estimates for an identified food when no reference ID matched', async () => {
  setResponses([
    { items: [], identifiedFoods: ['شاورما دجاج'] },
    { estimates: [{ name: 'شاورما دجاج', grams: 200, calories: 200, protein: 20, carbs: 10, fat: 8 }] },
    { estimates: [{ name: 'شاورما دجاج', grams: 240, calories: 195, protein: 19.5, carbs: 10, fat: 8 }] },
  ]);
  const body = await (await meal('200 جرام شاورما دجاج')).json();
  assert.equal(body.status, 'ready');
  assert.equal(body.sourceType, 'estimate');
  assert.equal(body.confidence, 'low');
  assert.equal(body.portionGrams, 200);
  assert.equal(body.calories, 197.5);
  assert.equal(body.sourceId, undefined);
  assert.match(body.notes, /تقديرين مستقلين متقاربين/);
});

test('text without a weight uses one typical serving after independent estimates agree', async () => {
  setResponses([
    { items: [], identifiedFoods: ['شاورما دجاج'] },
    { estimates: [{ name: 'شاورما دجاج', grams: 150, calories: 190, protein: 20, carbs: 5, fat: 10 }] },
    { estimates: [{ name: 'شاورما دجاج', grams: 160, calories: 190, protein: 20, carbs: 5, fat: 10 }] },
  ]);
  const body = await (await meal('شاورما دجاج')).json();
  assert.equal(body.status, 'ready');
  assert.equal(body.portionGrams, 155);
  assert.match(body.portionDescription, /حصة معتادة/);
  assert.match(body.notes, /حصة معتادة واحدة/);
});

test('photo lists identified foods even when some do not have a nutrition reference', async () => {
  setResponse({
    items: [
      { id: '171477', quantity: 90, unit: 'g' },
      { id: '168878', quantity: 120, unit: 'g' },
    ],
    identifiedFoods: ['دجاج مشوي', 'أرز أبيض', 'صلصة ثوم'],
    omittedComponents: ['صلصة ثوم'],
  });
  const body = await (await meal('', true)).json();
  assert.equal(body.status, 'needs_details');
  assert.equal(body.calories, 145);
  assert.deepEqual(body.identifiedFoods, ['صدر دجاج محمص بالفرن دون جلد أو عظم', 'أرز أبيض طويل الحبة مطبوخ مدعم', 'صلصة ثوم']);
  assert.match(body.productName, /صلصة ثوم/);
  assert.match(body.notes, /صلصة ثوم/);
  assert.deepEqual(body.missingDetails, ['صلصة ثوم']);
});

test('unmatched foods are still listed without making up nutrition values', async () => {
  setResponse({
    items: [],
    identifiedFoods: ['ساندويتش شاورما دجاج', 'خبز عربي', 'صوص ثوم'],
  });
  const body = await (await meal('ساندويتش شاورما دجاج مع خبز عربي وصوص ثوم')).json();
  assert.equal(body.status, 'needs_details');
  assert.equal(body.calories, null);
  assert.equal(body.protein, null);
  assert.deepEqual(body.identifiedFoods, ['ساندويتش شاورما دجاج', 'خبز عربي', 'صوص ثوم']);
  assert.match(body.productName, /شاورما/);
  assert.match(body.notes, /لم نضف قيمًا غذائية/);
});

test('unrecognized dishes ask for identity, not invented calories; unsafe IDs fail', async () => {
  setResponse({ items: [] });
  const unknown = await (await meal('طعام غير معروف Q_unknown')).json();
  assert.equal(unknown.status, 'needs_details');
  assert.equal(unknown.calories, null);
  setResponse({ items: [{ id: 'untrusted-food', quantity: 1, unit: 'portion' }] });
  assert.equal((await meal('', true)).status, 503);
});

test('a described variety of a matched raw fruit is not estimated or counted twice', async () => {
  setResponse({
    items: [{ id: '171688', quantity: 1, unit: 'portion' }],
    identifiedFoods: ['تفاح أخضر'],
    omittedComponents: [],
  });
  const before = callCount;
  const body = await (await meal('تفاحة خضراء 163 جرام')).json();
  assert.equal(callCount - before, 1, 'the matched apple must not trigger a second AI estimate');
  assert.equal(body.status, 'ready');
  assert.equal(body.portionGrams, 163);
  assert.equal(body.portionDescription.split('+').length, 1);
  assert.match(body.identifiedFoods.join(' '), /تفاح أخضر/);
  assert.equal(AnalyzeFoodNutritionResponse.safeParse(body).success, true);
});

test('a distinct food sharing a word with a matched reference remains separate', async () => {
  setResponses([
    {
      items: [{ id: '171688', quantity: 1, unit: 'portion' }],
      identifiedFoods: ['تفاح', 'عصير تفاح'],
      omittedComponents: [],
    },
    { estimates: [{ name: 'عصير تفاح', grams: 100, calories: 46, protein: 0.1, carbs: 11.3, fat: 0.13 }] },
    { estimates: [{ name: 'عصير تفاح', grams: 110, calories: 46, protein: 0.1, carbs: 11.3, fat: 0.13 }] },
  ]);
  const body = await (await meal('تفاحة مع عصير تفاح')).json();
  assert.equal(body.status, 'ready');
  assert.match(JSON.stringify(body.notes) + JSON.stringify(body.missingDetails) + JSON.stringify(body.identifiedFoods), /عصير تفاح/);
});

for (const brand of [null, undefined, "", "علامة معروفة"]) {
  test(`accepts brand ${String(brand)} without changing nutrition or confidence`, async () => {
    const response = await analyze({ ...valid, brand });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.deepEqual(body, { ...valid, brand: brand ?? "" });
    assert.equal(AnalyzeFoodNutritionResponse.safeParse(body).success, true);
  });
}

for (const status of ["needs_details", "unreadable"]) {
  test(`unknown brand works for ${status} without inventing nutrition`, async () => {
    const expected = {
      ...valid, status, brand: "", sourceType: "unknown",
      calories: null, protein: null, carbs: null, fat: null,
      missingDetails: ["صورة واضحة للملصق"],
    };
    const response = await analyze({ ...expected, brand: null });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), expected);
  });
}

test("ready with null nutrient requests details instead of inventing a value", async () => {
  const response = await analyze({ ...valid, brand: null, protein: null });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.status, "needs_details");
  assert.equal(body.protein, null);
  assert.equal(body.brand, "");
  assert.equal(body.confidence, "low");
  assert(body.missingDetails.length > 0);
  assert.equal(AnalyzeFoodNutritionResponse.safeParse(body).success, true);
});

for (const [field, value] of [
  ["calories", undefined], ["protein", undefined], ["carbs", undefined], ["fat", undefined],
  ["calories", "52"], ["protein", "0.3"], ["carbs", -1], ["fat", 101],
  ["calories", 1201], ["protein", {}], ["brand", 123], ["brand", {}],
  ["brand", "x".repeat(121)], ["confidence", "high"],
] as const) {
  test(`rejects invalid ${field}: ${JSON.stringify(value)}`, async () => {
    const response = await analyze({ ...valid, brand: null, [field]: value });
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), {
      error: "تعذر تجهيز تحليل موثوق الآن. حاول مرة أخرى.",
    });
  });
}

for (const invalid of [null, [], "not an object"]) {
  test(`rejects non-object output ${JSON.stringify(invalid)}`, async () => {
    const response = await analyze(invalid);
    assert.equal(response.status, 503);
  });
}
