// Read-only, synthetic probes against the current source. No network or database writes.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import ts from 'typescript';

function load(path, start, end, names) {
  let source = fs.readFileSync(path, 'utf8');
  if (start) source = source.slice(source.indexOf(start), source.indexOf(end));
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const context = { exports: {}, console };
  vm.runInNewContext(`${code}\nthis.audit = {${names.join(',')}}`, context);
  return context.audit;
}

const macroPath = 'artifacts/macro-tracker/context/MacroContext.tsx';
// The extracted function references module defaults; inject them in its evaluation.
const source = fs.readFileSync(macroPath, 'utf8');
const fragment = source.slice(source.indexOf('function mergeByKey'), source.indexOf('function localDateKey'));
const context = {
  DEFAULT_GOALS: { calories: 2000, protein: 130, carbs: 220, fat: 65 },
  DEFAULT_WATER_GOAL: 2000, DEFAULT_MEAL_COUNT_GOAL: 4,
};
vm.runInNewContext(ts.transpileModule(fragment, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText, context);
const empty = () => ({
  entries: [], customFoods: [], weightLogs: [], bodyLogs: [], waterLogs: {},
  waterGoal: 2000, mealCountGoal: 4, personalProfile: null,
  goals: { ...context.DEFAULT_GOALS }, workoutPlans: [], workoutSessions: [], activeWorkout: null,
});
const stale = empty();
stale.entries = [{ id: 'synthetic-deleted' }];
assert.equal(context.mergeSnapshots(empty(), stale).entries.length, 1);
console.log('CONFIRMED: union merge resurrects a deleted diary entry from stale local storage.');

const waterRemote = empty(), waterLocal = empty();
waterRemote.waterLogs = { '2026-10-27': 250 };
waterLocal.waterLogs = { '2026-10-27': 500 };
assert.equal(context.mergeSnapshots(waterRemote, waterLocal).waterLogs['2026-10-27'], 500);
console.log('RISK: independent water increments merge by maximum (500), not total (750).');

const meal = load('artifacts/macro-tracker/lib/meal-draft.ts', null, null,
  ['macrosFor', 'isValidDateKey', 'shiftDateKey']);
const macros = meal.macrosFor({ calories: 100, protein: 10, carbs: 12, fat: 2 }, 150);
assert.equal(JSON.stringify(macros), JSON.stringify({ calories: 150, protein: 15, carbs: 18, fat: 3 }));
assert.equal(meal.isValidDateKey('2026-02-30'), false);
assert.equal(meal.shiftDateKey('2024-02-28', 1), '2024-02-29');
console.log('PASS: quantity scaling, impossible date rejection, leap day.');

const nutrition = load('artifacts/macro-tracker/lib/nutrition-calculations.ts', null, null,
  ['calculateNutritionEstimate', 'calculateBmi']);
assert.equal(nutrition.calculateBmi(80, 200), 20);
assert.equal(nutrition.calculateNutritionEstimate({ age: 17 }), null);
const estimate = nutrition.calculateNutritionEstimate({
  age: 30, heightCm: 180, currentWeightKg: 80, sexForFormula: 'male',
  activityLevel: 'sedentary', goal: 'maintain',
});
assert.equal(estimate.bmr, 1780);
assert.equal(estimate.goals.calories, 2150);
console.log('PASS: synthetic BMI/BMR arithmetic and no automatic estimate for minors; not medical validation.');

assert.equal(Number.isNaN(Number('١٥٠')), true);
console.log('CONFIRMED: raw Number conversion rejects Arabic digits used by manual food/profile.');

const admin = fs.readFileSync('artifacts/api-server/src/routes/admin.ts', 'utf8');
const sendFragment = admin.slice(admin.indexOf('async function sendExpoPushMessages'), admin.indexOf('router.get("/admin/session"'));
const pushContext = { fetch: async () => ({ ok: true, json: async () => ({ data: [] }) }) };
vm.runInNewContext(ts.transpileModule(sendFragment, {
  compilerOptions: { target: ts.ScriptTarget.ES2022 },
}).outputText, pushContext);
const counts = await pushContext.sendExpoPushMessages(
  ['synthetic-a', 'synthetic-b'], 'synthetic', 'synthetic',
  { log: { warn() {}, error() {} } },
);
assert.equal(counts.failedCount, 4);
console.log('CONFIRMED: mocked empty Expo ticket list counts 4 failures for 2 recipients. No messages sent.');

const manual = fs.readFileSync('artifacts/macro-tracker/app/manual-food.tsx', 'utf8');
assert.match(manual, /if \(result\.protein !== null\) setProtein/);
assert.match(manual, /const \[basis, setBasis\].*100g/);
assert.equal((manual.match(/setBasis\(/g) || []).length, 2);
console.log('SOURCE: null AI nutrients retain previous fields; manual basis only changes via catalog/AI.');
