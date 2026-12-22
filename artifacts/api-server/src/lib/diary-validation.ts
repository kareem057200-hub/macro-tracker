type RecordValue = Record<string, any>;
const object = (x: unknown): x is RecordValue => !!x && typeof x === 'object' && !Array.isArray(x);
const text = (x: unknown) => typeof x === 'string' && x.length <= 5000;
const shortText = (x: unknown) => typeof x === 'string' && x.length <= 100;
const id = (x: unknown) => text(x) && (x as string).length > 0;
const number = (x: unknown) => typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= 1e8;
const date = (x: unknown) => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) &&
  new Date(`${x}T12:00:00Z`).toISOString().slice(0, 10) === x;
const nutrients = (x: RecordValue) => ['calories', 'protein', 'carbs', 'fat'].every(k => number(x[k]));
const food = (x: unknown): boolean => object(x) && id(x.id) && text(x.name) && text(x.brand) &&
  nutrients(x) && ['manual', 'Open Food Facts', 'USDA FoodData Central'].includes(x.source) &&
  (x.nutritionBasis === undefined || ['100g', '100ml', 'serving'].includes(x.nutritionBasis)) &&
  (x.serving === undefined || shortText(x.serving)) &&
  (x.servingUnit === undefined || shortText(x.servingUnit)) &&
  (x.packageQuantity === undefined || shortText(x.packageQuantity));
const array = (x: unknown, predicate: (value: any) => boolean): boolean =>
  Array.isArray(x) && x.length <= 50000 && x.every(predicate);
const measurements = (x: unknown) => object(x) && Object.keys(x).every(k =>
  ['waist', 'hips', 'chest', 'arm'].includes(k) && number(x[k]));
const exerciseMetadata = (x: RecordValue) =>
  (x.libraryId === undefined || text(x.libraryId)) &&
  (x.seatNote === undefined || text(x.seatNote));
const setTargets = (x: RecordValue) => x.setTargets === undefined ||
  (Array.isArray(x.setTargets) && x.setTargets.length === x.sets &&
    x.setTargets.every((s: unknown) => object(s) &&
      ['reps', 'weightKg', 'restSeconds'].every(k => number(s[k]))));
const exercise = (x: unknown): boolean => object(x) && id(x.id) && text(x.name) &&
  exerciseMetadata(x) && array(x.sets, s => object(s) && id(s.id) && number(s.reps) && number(s.weightKg) && number(s.restSeconds) && typeof s.completed === 'boolean');
const session = (x: unknown): boolean => object(x) && id(x.id) && id(x.planId) && text(x.planName) &&
  text(x.startedAt) && array(x.exercises, exercise);
export function validDiary(x: unknown): x is RecordValue {
  if (!object(x)) return false;
  try {
    return array(x.entries, e => object(e) && id(e.id) && date(e.date) && text(e.meal) &&
      food(e.food) && number(e.grams) && e.grams > 0 && nutrients(e)) &&
      array(x.customFoods, food) &&
      array(x.weightLogs, e => object(e) && id(e.id) && date(e.date) && number(e.kilograms)) &&
      array(x.bodyLogs, e => object(e) && id(e.id) && date(e.date) && measurements(e.measurements)) &&
      object(x.waterLogs) && Object.entries(x.waterLogs).every(([k, v]) => date(k) && number(v)) &&
      number(x.waterGoal) && x.waterGoal > 0 && number(x.mealCountGoal) &&
      x.mealCountGoal >= 1 && x.mealCountGoal <= 8 &&
      object(x.goals) && nutrients(x.goals) &&
      (x.personalProfile === null || (object(x.personalProfile) &&
        ['age', 'heightCm', 'currentWeightKg'].every(k => number(x.personalProfile[k])))) &&
      array(x.workoutPlans, p => object(p) && id(p.id) && text(p.name) && text(p.createdAt) &&
        array(p.exercises, e => object(e) && id(e.id) && text(e.name) &&
          exerciseMetadata(e) && setTargets(e) && ['sets', 'reps', 'weightKg', 'restSeconds'].every(k => number(e[k])))) &&
      array(x.workoutSessions, session) && (x.activeWorkout === null || session(x.activeWorkout));
  } catch { return false; }
}

const keyed: Record<string, string> = {
  entries: 'id', customFoods: 'id', weightLogs: 'date', bodyLogs: 'date',
  workoutPlans: 'id', workoutSessions: 'id',
};
export function retainDiaryDeletions(previous: RecordValue, incoming: RecordValue): RecordValue {
  // Server owns tombstones. Even a later stale upload cannot resurrect these ids.
  const next: RecordValue = { ...incoming };
  const deleted: Record<string, string[]> = {};
  for (const [key, field] of Object.entries(keyed)) {
    const present = new Set((incoming[key] ?? []).map((v: RecordValue) => v[field]));
    const removed = (previous[key] ?? []).filter((v: RecordValue) => !present.has(v[field])).map((v: RecordValue) => v[field]);
    deleted[key] = [...new Set<string>([...(previous._deleted?.[key] ?? []), ...removed])];
    next[key] = (incoming[key] ?? []).filter((v: RecordValue) => !deleted[key].includes(v[field]));
  }
  next._deleted = deleted;
  return next;
}
