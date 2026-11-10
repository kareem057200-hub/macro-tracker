import type { Goals, WeightEntry } from '@/context/MacroContext';
import type { PersonalProfile } from '@/lib/nutrition-calculations';

export const ONBOARDING_PROFILE_DRAFT_KEY = 'macro-tracker-account-profile-draft-v1';

export type OnboardingProfileDraft = {
  emailAddress: string;
  personalProfile: PersonalProfile;
  goals: Goals;
  startingWeight: WeightEntry | null;
};

function isGoals(value: unknown): value is Goals {
  if (!value || typeof value !== 'object') return false;
  const goals = value as Partial<Goals>;
  return [goals.calories, goals.protein, goals.carbs, goals.fat].every(
    (item) => typeof item === 'number' && Number.isFinite(item) && item >= 0 && item <= 10000,
  ) && Number(goals.calories) > 0;
}

function isProfile(value: unknown): value is PersonalProfile {
  if (!value || typeof value !== 'object') return false;
  const profile = value as Partial<PersonalProfile>;
  return Number.isFinite(profile.age)
    && Number(profile.age) >= 0
    && Number.isFinite(profile.heightCm)
    && Number(profile.heightCm) >= 0
    && Number.isFinite(profile.currentWeightKg)
    && Number(profile.currentWeightKg) >= 0
    && (profile.targetWeightKg === undefined || Number.isFinite(profile.targetWeightKg))
    && (profile.sexForFormula === 'male' || profile.sexForFormula === 'female' || profile.sexForFormula === 'manual')
    && (profile.activityLevel === 'sedentary' || profile.activityLevel === 'light' ||
      profile.activityLevel === 'moderate' || profile.activityLevel === 'high')
    && (profile.goal === 'lose' || profile.goal === 'maintain' || profile.goal === 'gain');
}

export function isOnboardingProfileDraft(value: unknown): value is OnboardingProfileDraft {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const draft = value as Partial<OnboardingProfileDraft>;
  const weight = draft.startingWeight;
  const validWeight = weight === null || Boolean(
    weight &&
    typeof weight.id === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(weight.date) &&
    Number.isFinite(weight.kilograms) &&
    weight.kilograms > 0,
  );
  return typeof draft.emailAddress === 'string'
    && draft.emailAddress.trim().length > 0
    && isProfile(draft.personalProfile)
    && isGoals(draft.goals)
    && validWeight;
}

export function parseOnboardingProfileDraft(raw: string | null): OnboardingProfileDraft | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return isOnboardingProfileDraft(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function matchesOnboardingProfileEmail(
  draft: OnboardingProfileDraft,
  emailAddress: string | null | undefined,
): boolean {
  const normalizedEmail = emailAddress?.trim().toLowerCase();
  return Boolean(normalizedEmail && draft.emailAddress.trim().toLowerCase() === normalizedEmail);
}

export function mergeOnboardingProfile<T extends Record<string, any>>(
  account: T,
  draft: OnboardingProfileDraft,
): T {
  // Existing account profile/targets are authoritative. This handoff copies
  // only the profile entered immediately before signup, never the guest diary.
  if (account.personalProfile) return account;

  const accountWeights: WeightEntry[] = Array.isArray(account.weightLogs) ? account.weightLogs : [];
  const deletedDates = new Set<string>(account._deleted?.weightLogs ?? []);
  const weight = draft.startingWeight;
  const weightLogs = weight && !deletedDates.has(weight.date) &&
    !accountWeights.some((entry) => entry.date === weight.date)
    ? [weight, ...accountWeights]
    : accountWeights;

  return {
    ...account,
    personalProfile: draft.personalProfile,
    goals: draft.goals,
    weightLogs,
  };
}
