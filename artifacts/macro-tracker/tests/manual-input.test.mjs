import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseDecimalInput, parseDecimalInRange } from '../lib/number-input.ts';
import { compactDiaryEntries, compactDiaryFood, shouldSaveAsCustomFood } from '../lib/diary-food.ts';
import {
  buildProductSearchQueries,
  fieldsFromAnalysis,
  nutritionMetaForSave,
  createRequestGate,
  productPhotoAnalysisPayload,
  rankProductMatches,
} from '../lib/manual-food-analysis.ts';
import {
  authRequestErrorMessage,
  googleAuthDiagnosticCode,
  googleAuthDiagnosticMessage,
  googleAuthResultDiagnostic,
  passwordResetErrorMessage,
} from '../lib/auth-errors.ts';
import { stableQuickFoodId } from '../lib/quick-food-id.ts';

test('quick food IDs stay stable for identical nutrition and change when values change', () => {
  const food = { calories: 200, protein: 10, carbs: 20, fat: 5, basis: '100g' };
  assert.equal(stableQuickFoodId('وجبة', 'source-1', food), stableQuickFoodId('وجبة', 'source-1', food));
  assert.notEqual(stableQuickFoodId('وجبة', 'source-1', food), stableQuickFoodId('وجبة', 'source-1', { ...food, calories: 201 }));
  assert.notEqual(stableQuickFoodId('وجبة', 'source-1', food), stableQuickFoodId('وجبة أخرى', 'source-1', food));
});

test('parses western, Arabic-Indic and Persian digits', () => {
  assert.equal(parseDecimalInput('150'), 150);
  assert.equal(parseDecimalInput('١٥٠'), 150);
  assert.equal(parseDecimalInput('۷۵'), 75);
  assert.equal(parseDecimalInput(' ٧٥ '), 75);
});

test('parses decimal separators', () => {
  assert.equal(parseDecimalInput('69.8'), 69.8);
  assert.equal(parseDecimalInput('٦٩٫٨'), 69.8);
  assert.equal(parseDecimalInput('69,8'), 69.8);
  assert.equal(parseDecimalInput('٦٩،٨'), 69.8);
  assert.equal(parseDecimalInput('.5'), 0.5);
  assert.equal(parseDecimalInput('١٬٥٠٠'), 1500);
  assert.equal(parseDecimalInput('\u200F١٢'), 12);
});

test('rejects invalid, negative and unbounded input', () => {
  for (const bad of ['', ' ', 'abc', '-5', '1e3', 'Infinity', 'NaN', '1.2.3', '1,2,3', '1.2,3', '0x10', '9'.repeat(400)]) {
    assert.equal(parseDecimalInput(bad), null, bad);
  }
});

test('range check', () => {
  assert.equal(parseDecimalInRange('٧٥', 20, 500), 75);
  assert.equal(parseDecimalInRange('١٠', 20, 500), null);
  assert.equal(parseDecimalInRange('', 20, 500), null);
});

test('sign-in and sign-up errors never expose raw Clerk messages', () => {
  assert.match(authRequestErrorMessage({ code: 'form_identifier_exists', message: 'English raw details' }), /مسجل/);
  assert.match(authRequestErrorMessage({ code: 'form_password_incorrect', message: 'English raw details' }), /غير صحيحة/);
  assert.equal(authRequestErrorMessage({ code: 'form_code_incorrect', message: 'English raw details' }), 'الرمز غير صحيح. تحقق منه وحاول مجددًا.');
});

test('diary food snapshots retain nutrition provenance but omit product-only details', () => {
  const compact = compactDiaryFood({
    id: 'off-123', name: 'Food', brand: 'Brand', calories: 200, protein: 10, carbs: 20, fat: 5,
    image: 'https://example.test/image.jpg', serving: '1 pack', servingUnit: 'عبوة', packageQuantity: '250 g',
    catalog: 'global', marketCountries: ['Saudi Arabia'], nutritionBasis: 'serving',
    nutritionConfidence: 'low', nutritionConfidenceReason: 'راجع الملصق',
    nutritionComplete: true, source: 'Open Food Facts', sourceUrl: 'https://example.test/product',
    recipe: { ingredients: [], servings: 1, yieldGrams: 100, notes: '' },
  });
  assert.equal(compact.calories, 200);
  assert.equal(compact.nutritionConfidence, 'low');
  assert.equal(compact.sourceUrl, 'https://example.test/product');
  assert.equal('image' in compact, false);
  assert.equal('serving' in compact, false);
  assert.equal(compact.servingUnit, 'عبوة');
  assert.equal(compact.nutritionBasis, 'serving');
  assert.equal('packageQuantity' in compact, false);
  assert.equal('catalog' in compact, false);
  assert.equal('recipe' in compact, false);
});

test('legacy diary entries compact their product payload without changing logged totals', () => {
  const [entry] = compactDiaryEntries([{
    id: 'entry-1', date: '2026-12-19', meal: 'الغداء', grams: 220, calories: 440,
    protein: 24, carbs: 40, fat: 10,
    food: {
      id: 'off-123', name: 'Food', brand: 'Brand', calories: 200, protein: 10, carbs: 20, fat: 5,
      image: 'https://example.test/image.jpg', serving: '1 pack', source: 'Open Food Facts',
    },
  }]);
  assert.equal(entry.calories, 440);
  assert.equal(entry.grams, 220);
  assert.equal(entry.food.calories, 200);
  assert.equal('image' in entry.food, false);
});

test('quick AI meals are not persisted as reusable custom foods', () => {
  const quickFood = { id: 'quick-ai-1', name: 'Meal', brand: '', calories: 200, protein: 10, carbs: 20, fat: 5, source: 'manual' };
  assert.equal(shouldSaveAsCustomFood(quickFood, false), false);
  assert.equal(shouldSaveAsCustomFood(quickFood), true);
  assert.equal(shouldSaveAsCustomFood({ ...quickFood, source: 'Open Food Facts' }), false);
});

test('product photo payload lets the server identify a single photo automatically', () => {
  assert.deepEqual(productPhotoAnalysisPayload('product-or-label-photo'), {
    details: '',
    imageBase64: 'product-or-label-photo',
    imageMimeType: 'image/jpeg',
  });
  assert.deepEqual(productPhotoAnalysisPayload(''), {
    details: '',
    imageBase64: undefined,
    imageMimeType: undefined,
  });
});

const productA = { name: 'A', brand: 'BrandA', calories: '120', protein: '9', carbs: '14', fat: '3', basis: '100g' };
const base = { status: 'ready', basis: '100ml', confidence: 'high', sourceType: 'label', notes: 'n' };

test('partial analysis clears previous product macros', () => {
  const next = fieldsFromAnalysis({ ...base, status: 'needs_details', productName: 'B', brand: null, calories: 45, protein: null, carbs: 11, fat: null }, productA);
  assert.deepEqual(next, { name: 'B', brand: 'BrandA', calories: '45', protein: '', carbs: '11', fat: '', basis: '100ml' });
});

test('unreadable analysis clears all macros but keeps typed name and basis', () => {
  const next = fieldsFromAnalysis({ ...base, status: 'unreadable', productName: null, brand: null, calories: null, protein: null, carbs: null, fat: null }, productA);
  assert.deepEqual(next, { name: 'A', brand: 'BrandA', calories: '', protein: '', carbs: '', fat: '', basis: '100g' });
});

test('successive analyses never mix values', () => {
  const first = fieldsFromAnalysis({ ...base, productName: 'A', brand: 'x', calories: 100, protein: 10, carbs: 12, fat: 2 }, productA);
  const second = fieldsFromAnalysis({ ...base, status: 'needs_details', productName: 'B', brand: 'y', calories: null, protein: null, carbs: null, fat: 1 }, first);
  assert.deepEqual([second.calories, second.protein, second.carbs, second.fat], ['', '', '', '1']);
});

test('confidence dropped after manual edit or unreadable', () => {
  const ready = { ...base, productName: 'B', brand: null, calories: 1, protein: 1, carbs: 1, fat: 1 };
  assert.equal(nutritionMetaForSave(ready, false).nutritionConfidence, 'high');
  assert.deepEqual(nutritionMetaForSave(ready, true), {});
  assert.deepEqual(nutritionMetaForSave({ ...ready, status: 'unreadable' }, false), {});
  assert.equal(nutritionMetaForSave({ ...ready, status: 'needs_details' }, false).nutritionConfidence, 'low');
  assert.equal(nutritionMetaForSave({ ...ready, sourceType: 'estimate' }, false).nutritionIsApproximate, true);
  assert.deepEqual(nutritionMetaForSave(null, false), {});
});

test('web nutrition saves keep low confidence and source transparency', () => {
  const meta = nutritionMetaForSave({
    status: 'ready',
    basis: '100g',
    calories: 80,
    protein: 10,
    carbs: 5.33,
    fat: 1.33,
    confidence: 'low',
    sourceType: 'web',
    notes: 'راجع الرابط',
  }, false);
  assert.equal(meta.nutritionConfidence, 'low');
  assert.equal(meta.nutritionIsApproximate, undefined);
  assert.match(meta.nutritionConfidenceReason, /بحث ويب موثق/);
});

test('request gate drops superseded results', () => {
  const gate = createRequestGate();
  const a = gate.next();
  const b = gate.next();
  assert.equal(gate.isCurrent(a), false);
  assert.equal(gate.isCurrent(b), true);
  gate.invalidate();
  assert.equal(gate.isCurrent(b), false);
});

test('product photo lookup searches shorter brand and product phrases too', () => {
  const queries = buildProductSearchQueries(
    'Protein Flatbreads Plain Multiseed',
    'beFIT',
  );
  assert.deepEqual(queries, [
    'beFIT Protein Flatbreads Plain Multiseed',
    'Protein Flatbreads Plain Multiseed',
    'beFIT Protein Flatbreads',
    'Protein Flatbreads',
    'Flatbreads Multiseed',
  ]);
  assert.deepEqual(buildProductSearchQueries('BEEF-XP Protein', 'Applied Nutrition').slice(0, 3), [
    'Applied Nutrition BEEF-XP Protein',
    'BEEF-XP Protein',
    'BEEF-XP',
  ]);
});

test('product catalog matches hide unrelated names and brands', () => {
  const products = [
    { id: 'unrelated', name: 'Applied Nutrition Sweet Chili', brand: 'Applied Nutrition' },
    { id: 'flatbread', name: 'Protein Flatbread', brand: 'Deli Kitchen' },
    { id: 'beef-xp', name: 'Beef Xp', brand: 'Applied Nutrition' },
    { id: 'beef-xp-copy', barcode: 'beef-xp', name: 'Beef XP', brand: 'Applied nutrition' },
  ];
  const ranked = rankProductMatches(products, 'BEEF-XP Protein Flatbreads', 'Applied Nutrition');
  assert.deepEqual(ranked.map((product) => product.id), ['beef-xp']);
});

test('Arabic product matching ignores diacritics, hamza forms and ta marbuta', () => {
  const ranked = rankProductMatches([
    { id: 'match', name: 'زبادي المراعي اليوناني', brand: 'المراعي' },
    { id: 'wrong-brand', name: 'زبادي يوناني', brand: 'كويست' },
  ], 'زبادي المراعي اليوناني', 'المراعي');
  assert.deepEqual(ranked.map((product) => product.id), ['match']);
});

test('password reset errors are Arabic and specific', () => {
  assert.match(passwordResetErrorMessage({ errors: [{ code: 'verification_expired' }] }), /انتهت صلاحية/);
  assert.match(passwordResetErrorMessage({ errors: [{ code: 'form_code_incorrect' }] }), /غير صحيح/);
  assert.match(passwordResetErrorMessage(new TypeError('Failed to fetch')), /الاتصال/);
  assert.match(passwordResetErrorMessage({ code: 'form_identifier_not_found' }), /لا يوجد حساب/);
  assert.doesNotMatch(passwordResetErrorMessage({ message: 'Something odd' }), /odd/);
});

test('Google auth diagnostics expose only an error code or HTTP status', () => {
  assert.equal(
    googleAuthDiagnosticCode({ errors: [{ code: 'oauth_provider_not_enabled' }], message: 'private detail' }),
    'oauth_provider_not_enabled',
  );
  assert.equal(googleAuthDiagnosticCode({ status: 422 }), 'http_422');
  assert.equal(googleAuthDiagnosticCode({ response: { status: 400 } }), 'http_400');
  assert.equal(googleAuthDiagnosticCode(new TypeError('private URL')), 'network_error');
  assert.equal(googleAuthDiagnosticCode({ code: 'private detail with spaces', message: 'secret' }), 'unknown');
});

test('production Google auth messages hide technical diagnostics but explain common failures', () => {
  const redirectFailure = googleAuthDiagnosticMessage('oauth_flow', 'resource_missmatch', false);
  assert.match(redirectFailure, /إعدادات الربط/);
  assert.doesNotMatch(redirectFailure, /resource_missmatch|مرحلة|رمز التشخيص/);

  const networkFailure = googleAuthDiagnosticMessage('oauth_flow', 'network_error', false);
  assert.match(networkFailure, /تحقق من الإنترنت/);
  assert.doesNotMatch(networkFailure, /network_error|رمز التشخيص/);
});

test('Google auth diagnostics show the observed stage and a safe reason', () => {
  const responseFailure = googleAuthDiagnosticMessage('oauth_flow', 'http_403');
  assert.match(responseFailure, /في مرحلة/);
  assert.match(responseFailure, /HTTP 403/);
  assert.match(responseFailure, /http_403/);
  assert.doesNotMatch(responseFailure, /https?:|token|private/i);

  const sessionFailure = googleAuthDiagnosticMessage('session_activation', 'network_error');
  assert.match(sessionFailure, /تفعيل جلسة الدخول/);
  assert.match(sessionFailure, /الاتصال/);

  assert.deepEqual(googleAuthResultDiagnostic({ authSessionResult: { type: 'cancel' } }), {
    stage: 'oauth_flow',
    code: 'browser_cancelled',
  });
  assert.deepEqual(googleAuthResultDiagnostic({ signIn: { status: 'needs_second_factor' } }), {
    stage: 'account_requirements',
    code: 'needs_second_factor',
  });
  assert.deepEqual(googleAuthResultDiagnostic({ signUp: { status: 'missing_requirements' } }), {
    stage: 'account_requirements',
    code: 'missing_requirements',
  });
});
