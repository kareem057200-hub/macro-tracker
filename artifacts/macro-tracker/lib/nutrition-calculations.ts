import type { Goals } from '@/context/MacroContext';
// Dependency-free bridge (keeps this module runnable in node tests); lib/i18n.tsx installs the translator.
const tx = (source: string, ...values: unknown[]): string => {
  const t = (globalThis as { __macrosTx?: (s: string, ...v: unknown[]) => string }).__macrosTx;
  return t ? t(source, ...values) : source.replace(/\{(\d+)\}/g, (m, i) => (Number(i) < values.length ? String(values[Number(i)]) : m));
};

export type PersonalProfile = {
  age: number;
  heightCm: number;
  currentWeightKg: number;
  targetWeightKg?: number;
  sexForFormula: 'male' | 'female' | 'manual';
  activityLevel: 'sedentary' | 'light' | 'moderate' | 'high';
  goal: 'lose' | 'maintain' | 'gain';
  flexibleCalories?: { days: number[]; extraCalories: 100 | 200 | 300 };
  showVitaminsAndMinerals?: boolean;
  allergies?: Array<'gluten' | 'wheat' | 'dairy' | 'nuts'>;
};

export type NutritionEstimate = {
  bmi: number;
  bmr: number;
  maintenanceCalories: number;
  goals: Goals;
};

export function calculateMacroCalories(macros: Pick<Goals, 'protein' | 'carbs' | 'fat'>): number {
  const { protein, carbs, fat } = macros;
  if (![protein, carbs, fat].every((value) => Number.isFinite(value) && value >= 0)) return 0;
  return Math.round(protein * 4 + carbs * 4 + fat * 9);
}

const ACTIVITY_MULTIPLIERS: Record<PersonalProfile['activityLevel'], number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  high: 1.725,
};

// Historical data must remain readable even when it is outside the supported
// recommendation range. Do not erase a saved profile or block the whole diary.
export function isStoredPersonalProfile(value: unknown): value is PersonalProfile {
  if (!value || typeof value !== 'object') return false;
  const profile = value as Partial<PersonalProfile>;
  const flexible = profile.flexibleCalories;
  const validFlexibleCalories = flexible === undefined || (
    !!flexible &&
    Array.isArray(flexible.days) &&
    flexible.days.length <= 3 &&
    new Set(flexible.days).size === flexible.days.length &&
    flexible.days.every((day) => Number.isInteger(day) && day >= 0 && day <= 6) &&
    (flexible.extraCalories === 100 || flexible.extraCalories === 200 || flexible.extraCalories === 300)
  );
  const allergies = profile.allergies;
  const validAllergies = allergies === undefined || (
    Array.isArray(allergies) &&
    allergies.length <= 4 &&
    new Set(allergies).size === allergies.length &&
    allergies.every((allergy) => ['gluten', 'wheat', 'dairy', 'nuts'].includes(allergy))
  );
  return (
    Number.isFinite(profile.age) &&
    Number(profile.age) >= 0 &&
    Number.isFinite(profile.heightCm) &&
    Number(profile.heightCm) >= 0 &&
    Number.isFinite(profile.currentWeightKg) &&
    Number(profile.currentWeightKg) >= 0 &&
    (profile.targetWeightKg === undefined || Number.isFinite(profile.targetWeightKg)) &&
    (profile.sexForFormula === 'male' || profile.sexForFormula === 'female' || profile.sexForFormula === 'manual') &&
    (profile.activityLevel === 'sedentary' || profile.activityLevel === 'light' ||
      profile.activityLevel === 'moderate' || profile.activityLevel === 'high') &&
    (profile.goal === 'lose' || profile.goal === 'maintain' || profile.goal === 'gain') &&
    validFlexibleCalories &&
    (profile.showVitaminsAndMinerals === undefined || typeof profile.showVitaminsAndMinerals === 'boolean') &&
    validAllergies
  );
}

export function isPersonalProfile(value: unknown): value is PersonalProfile {
  return isStoredPersonalProfile(value) &&
    value.age >= 13 && value.age <= 100 &&
    value.heightCm >= 100 && value.heightCm <= 240 &&
    value.currentWeightKg >= 25 && value.currentWeightKg <= 350;
}

export function calculateBmi(weightKg: number, heightCm: number): number {
  const heightM = heightCm / 100;
  if (weightKg <= 0 || heightM <= 0) return 0;
  return weightKg / (heightM * heightM);
}

export function bmiCategory(bmi: number, age: number): string {
  // Adult BMI cutoffs are not a valid category for people under 18.
  // Keep the display stable and informative without implying a diagnosis.
  if (age < 18) return tx('مؤشر متابعة عام');
  if (bmi < 18.5) return tx('أقل من النطاق المعتاد');
  if (bmi < 25) return tx('ضمن النطاق المعتاد');
  if (bmi < 30) return tx('أعلى من النطاق المعتاد');
  return tx('مرتفع');
}

export function bmiExplanation(bmi: number, age: number): string {
  if (age < 18) {
    return tx('لمن هم دون 18 سنة، يتغير تفسير BMI مع العمر والنمو؛ لا تنطبق عليهم حدود البالغين.');
  }
  if (bmi < 18.5) {
    return tx('للبالغين، BMI أقل من 18.5 دون النطاق المعتاد. هذا مؤشر عام وليس تشخيصًا.');
  }
  if (bmi < 25) {
    return tx('للبالغين، BMI {0} ضمن النطاق المعتاد (18.5 إلى أقل من 25)، وليس ضمن فئة زيادة الوزن. المؤشر لا يشخّص ولا يميّز العضلات عن الدهون.', bmi.toFixed(1));
  }
  if (bmi < 30) {
    return tx('للبالغين، BMI من 25 إلى أقل من 30 ضمن فئة زيادة الوزن. هذا تصنيف فحص وليس تشخيصًا.');
  }
  return tx('للبالغين، BMI 30 أو أكثر ضمن فئة السمنة حسب التصنيف العام. هذا فحص لا تشخيص، ولا يميّز العضلات عن الدهون.');
}

/** Adults only: a loss goal while the current or target weight is below the healthy BMI range. */
export function isUnhealthyLossGoal(profile: PersonalProfile): boolean {
  if (profile.goal !== 'lose' || profile.age < 18) return false;
  return [profile.currentWeightKg, profile.targetWeightKg].some(
    (weight) => weight !== undefined && weight > 0 && calculateBmi(weight, profile.heightCm) < 18.5,
  );
}

export function calculateNutritionEstimate(profile: PersonalProfile): NutritionEstimate | null {
  if (!isPersonalProfile(profile) || profile.age < 18 || profile.sexForFormula === 'manual') return null;

  const bmi = calculateBmi(profile.currentWeightKg, profile.heightCm);
  const sexAdjustment = profile.sexForFormula === 'male' ? 5 : -161;
  const bmr =
    10 * profile.currentWeightKg +
    6.25 * profile.heightCm -
    5 * profile.age +
    sexAdjustment;
  const maintenanceCalories = bmr * ACTIVITY_MULTIPLIERS[profile.activityLevel];
  const goalFactor = profile.goal === 'lose' ? (isUnhealthyLossGoal(profile) ? 1 : 0.85) : profile.goal === 'gain' ? 1.08 : 1;
  const calorieTarget = Math.round((maintenanceCalories * goalFactor) / 50) * 50;
  const protein = Math.min(
    Math.round(profile.currentWeightKg * 1.6),
    Math.floor((calorieTarget * 0.35) / 4),
  );
  const fat = Math.round((calorieTarget * 0.25) / 9);
  const carbs = Math.max(0, Math.round((calorieTarget - protein * 4 - fat * 9) / 4));
  const calories = calculateMacroCalories({ protein, carbs, fat });

  return {
    bmi,
    bmr,
    maintenanceCalories,
    goals: { calories, protein, carbs, fat },
  };
}
