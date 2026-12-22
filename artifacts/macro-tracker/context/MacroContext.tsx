'use no memo';
import { tx, useUiLanguage , logicalStyle} from '@/lib/i18n';
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { getAccountSync, saveAccountSync } from '@workspace/api-client-react';
import { useSession, useUser } from '@clerk/expo';
import { ActivityIndicator, AppState, Platform, View, Text, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DiaryStore, importGuestDiary, type SyncFailureStage } from '@/lib/diary-store';
import { useColors } from '@/hooks/useColors';
import { startupMark } from '@/lib/startup-metrics';
import { buildWorkoutSets, MAX_SETS } from '@/lib/workout-set-targets';
import { foodAmountScale, type FoodProduct, type FoodSearchProduct } from '@/lib/foods';
import { compactDiaryEntries, compactDiaryFood, shouldSaveAsCustomFood } from '@/lib/diary-food';
import { MAX_DIARY_AMOUNT } from '@/lib/nutrition-label';
import { macrosFor } from '@/lib/meal-draft';
import { isRecipeFood, makeRecipeFood, type RecipeFood } from '@/lib/recipes';
import { calculateMacroCalories, isStoredPersonalProfile, type PersonalProfile } from '@/lib/nutrition-calculations';
import { normalizeFoodDisplayName, saveFoodNameAlias, withSavedFoodName } from '@/lib/food-name-alias';
import {
  mergeOnboardingProfile,
  matchesOnboardingProfileEmail,
  ONBOARDING_PROFILE_DRAFT_KEY,
  parseOnboardingProfileDraft,
} from '@/lib/onboarding-profile-transfer';

export type MealName = string;
export type MealFoodInput = { food: FoodProduct; grams: number };
export type AddFoodOptions = { saveAsCustom?: boolean };
export type Goals = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
};
export type DiaryEntry = {
  id: string;
  date: string;
  meal: MealName;
  food: FoodProduct;
  grams: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber?: number | null;
  sugar?: number | null;
  sodium?: number | null;
  potassium?: number | null;
  iron?: number | null;
  vitaminB12?: number | null;
  calcium?: number | null;
  vitaminD?: number | null;
};
export type DiaryNutritionValues = Pick<DiaryEntry, 'calories' | 'protein' | 'carbs' | 'fat'>;
export type MicronutrientKey = 'fiber' | 'sugar' | 'sodium' | 'potassium' | 'iron' | 'vitaminB12' | 'calcium' | 'vitaminD';
export type MicronutrientTotal = {
  value: number | null;
  knownEntries: number;
  totalEntries: number;
  complete: boolean;
};
export type MicronutrientSummary = Record<MicronutrientKey, MicronutrientTotal>;

export function sumMicronutrients(entries: Pick<DiaryEntry, MicronutrientKey>[]): MicronutrientSummary {
  const sum = (key: MicronutrientKey): MicronutrientTotal => {
    let value = 0;
    let knownEntries = 0;
    for (const entry of entries) {
      const nutrient = entry[key];
      if (typeof nutrient === 'number' && Number.isFinite(nutrient) && nutrient >= 0) {
        value += nutrient;
        knownEntries += 1;
      }
    }
    return {
      value: entries.length === 0 || knownEntries > 0 ? Math.round(value * 10) / 10 : null,
      knownEntries,
      totalEntries: entries.length,
      complete: knownEntries === entries.length,
    };
  };
  return {
    fiber: sum('fiber'),
    sugar: sum('sugar'),
    sodium: sum('sodium'),
    potassium: sum('potassium'),
    iron: sum('iron'),
    vitaminB12: sum('vitaminB12'),
    calcium: sum('calcium'),
    vitaminD: sum('vitaminD'),
  };
}
export type WeightEntry = { id: string; date: string; kilograms: number };
export type BodyMeasurements = {
  waist?: number;
  hips?: number;
  chest?: number;
  arm?: number;
};
export type BodyEntry = {
  id: string;
  date: string;
  measurements: BodyMeasurements;
};
export type WorkoutSet = {
  id: string;
  reps: number;
  weightKg: number;
  restSeconds: number;
  completed: boolean;
};
export type WorkoutExercisePlan = {
  id: string;
  name: string;
  libraryId?: string;
  seatNote?: string;
  sets: number;
  reps: number;
  weightKg: number;
  restSeconds: number;
  setTargets?: { reps: number; weightKg: number; restSeconds: number }[];
};
export type WorkoutPlan = {
  id: string;
  name: string;
  createdAt: string;
  exercises: WorkoutExercisePlan[];
};
export type WorkoutSessionExercise = {
  id: string;
  name: string;
  libraryId?: string;
  seatNote?: string;
  sets: WorkoutSet[];
};
export type WorkoutSession = {
  id: string;
  planId: string;
  planName: string;
  startedAt: string;
  completedAt?: string;
  exercises: WorkoutSessionExercise[];
};
export type WorkoutSetUpdate = Partial<Pick<WorkoutSet, 'reps' | 'weightKg' | 'restSeconds' | 'completed'>>;
export type AccountSyncStatus = 'local' | 'syncing' | 'synced' | 'error';

// Favorites use their own revisioned endpoint/store. Do not add them (or body
// images) to this whole-snapshot replacement contract: old clients overwrite it.
export type MacroSnapshot = {
  _deleted?: Record<string, string[]>;
  entries: DiaryEntry[];
  customFoods: FoodProduct[];
  weightLogs: WeightEntry[];
  bodyLogs: BodyEntry[];
  waterLogs: Record<string, number>;
  waterGoal: number;
  mealCountGoal: number;
  personalProfile: PersonalProfile | null;
  goals: Goals;
  workoutPlans: WorkoutPlan[];
  workoutSessions: WorkoutSession[];
  activeWorkout: WorkoutSession | null;
};

export type MacroBackupSummary = {
  entries: number;
  customFoods: number;
  weights: number;
  measurements: number;
  workoutPlans: number;
  workoutSessions: number;
};

type MacroContextValue = {
  entries: DiaryEntry[];
  customFoods: FoodProduct[];
  productLibrary: FoodSearchProduct[];
  weightLogs: WeightEntry[];
  bodyLogs: BodyEntry[];
  waterLogs: Record<string, number>;
  waterGoal: number;
  mealCountGoal: number;
  personalProfile: PersonalProfile | null;
  goals: Goals;
  workoutPlans: WorkoutPlan[];
  workoutSessions: WorkoutSession[];
  activeWorkout: WorkoutSession | null;
  selectedFood: FoodProduct | null;
  selectedDiaryDate: string;
  setSelectedDiaryDate: (date: string) => void;
  ready: boolean;
  syncStatus: AccountSyncStatus;
  syncFailureStage: SyncFailureStage | null;
  retrySync: () => void;
  addFood: (food: FoodProduct, meal: MealName, grams: number, date?: string, options?: AddFoodOptions) => void;
  addFoods: (items: MealFoodInput[], meal: MealName, date?: string, options?: AddFoodOptions) => string[];
  saveRecipe: (food: RecipeFood) => void;
  deleteRecipe: (id: string) => void;
  removeEntry: (id: string) => void;
  updateEntryAmount: (id: string, amount: number, nutrition?: DiaryNutritionValues, foodName?: string) => void;
  addWeight: (kilograms: number) => void;
  addMeasurements: (measurements: BodyMeasurements) => void;
  addWater: (milliliters: number, date?: string) => void;
  setWaterGoal: (milliliters: number) => void;
  setMealCountGoal: (count: number) => void;
  savePersonalProfile: (profile: PersonalProfile, goals: Goals) => void;
  updatePersonalProfile: (profile: PersonalProfile) => void;
  updateGoals: (goals: Goals) => void;
  saveWorkoutPlan: (plan: WorkoutPlan) => void;
  saveWorkoutPlans: (plans: WorkoutPlan[]) => void;
  deleteWorkoutPlan: (planId: string) => void;
  startWorkout: (planId: string) => void;
  updateWorkoutSet: (exerciseId: string, setId: string, update: WorkoutSetUpdate) => void;
  addWorkoutSet: (exerciseId: string) => void;
  removeWorkoutSet: (exerciseId: string, setId: string) => void;
  finishWorkout: () => void;
  discardWorkout: () => void;
  setSelectedFood: (food: FoodProduct | null) => void;
  cacheProductResults: (foods: FoodSearchProduct[]) => void;
  createBackup: () => MacroSnapshot;
  previewBackup: (raw: unknown) => MacroBackupSummary;
  restoreBackup: (raw: unknown) => MacroBackupSummary;
};

const STORAGE_KEY = 'macro-tracker-local-v1';
const GUEST_STORAGE_KEY = `${STORAGE_KEY}:guest:v2`;
const LEGACY_GUEST_STORAGE_KEY = `${STORAGE_KEY}:guest`;
const GUEST_CLAIM_KEY = `${STORAGE_KEY}:guest-claim`;
const PRODUCT_LIBRARY_STORAGE_KEY = 'macro-tracker-product-library-v1';
const PRODUCT_LIBRARY_LIMIT = 2000;
const DEFAULT_GOALS: Goals = { calories: 2000, protein: 130, carbs: 220, fat: 65 };
const DEFAULT_WATER_GOAL = 2000;
const DEFAULT_MEAL_COUNT_GOAL = 4;
const MacroContext = createContext<MacroContextValue | null>(null);

async function readGuestSnapshot() {
  const current = await AsyncStorage.getItem(GUEST_STORAGE_KEY);
  if (current) return current;
  // Old auto-import left claimed guest snapshots on some offline devices.
  // Preserve those files, but never expose them to a new guest/account.
  if (await AsyncStorage.getItem(GUEST_CLAIM_KEY)) return null;
  return AsyncStorage.getItem(LEGACY_GUEST_STORAGE_KEY);
}

function emptySnapshot(): MacroSnapshot {
  return {
    entries: [],
    customFoods: [],
    weightLogs: [],
    bodyLogs: [],
    waterLogs: {},
    waterGoal: DEFAULT_WATER_GOAL,
    mealCountGoal: DEFAULT_MEAL_COUNT_GOAL,
    personalProfile: null,
    goals: DEFAULT_GOALS,
    workoutPlans: [],
    workoutSessions: [],
    activeWorkout: null,
  };
}

function normalizeSnapshot(input: unknown): MacroSnapshot {
  const data = input && typeof input === 'object' ? input as Partial<MacroSnapshot> : {};
  return {
    _deleted: data._deleted,
    entries: Array.isArray(data.entries) ? compactDiaryEntries(data.entries.map((entry) => {
      if (!entry || typeof entry !== 'object' || !entry.food || typeof entry.food !== 'object') return entry;
      const source = entry.food.source;
      if (!['manual', 'Open Food Facts', 'USDA FoodData Central'].includes(source)) return entry;
      return { ...entry, food: compactDiaryFood(entry.food as FoodProduct) };
    })) : [],
    customFoods: Array.isArray(data.customFoods) ? data.customFoods : [],
    weightLogs: Array.isArray(data.weightLogs) ? data.weightLogs : [],
    bodyLogs: Array.isArray(data.bodyLogs) ? data.bodyLogs : [],
    waterLogs: data.waterLogs && typeof data.waterLogs === 'object' ? data.waterLogs : {},
    waterGoal: typeof data.waterGoal === 'number' && data.waterGoal > 0 ? data.waterGoal : DEFAULT_WATER_GOAL,
    mealCountGoal: typeof data.mealCountGoal === 'number' && data.mealCountGoal >= 1 && data.mealCountGoal <= 8
      ? Math.round(data.mealCountGoal)
      : DEFAULT_MEAL_COUNT_GOAL,
    personalProfile: isStoredPersonalProfile(data.personalProfile) ? data.personalProfile : null,
    goals: data.goals ? { ...DEFAULT_GOALS, ...data.goals } : DEFAULT_GOALS,
    workoutPlans: Array.isArray(data.workoutPlans) ? data.workoutPlans : [],
    workoutSessions: Array.isArray(data.workoutSessions) ? data.workoutSessions : [],
    activeWorkout: data.activeWorkout && typeof data.activeWorkout === 'object' ? data.activeWorkout : null,
  };
}

function parseStoredSnapshot(raw: string | null): MacroSnapshot | null {
  if (!raw) return null;
  return validateSnapshot(JSON.parse(raw));
}

function validateSnapshot(raw: unknown): MacroSnapshot {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Invalid diary');
  const data = raw as Record<string, any>;
  if (!Array.isArray(data.entries) || !data.goals || typeof data.goals !== 'object') throw new Error('Incomplete diary');
  if (data.personalProfile != null && !isStoredPersonalProfile(data.personalProfile)) throw new Error('Invalid profile');
  if (data._deleted !== undefined && (!data._deleted || typeof data._deleted !== 'object' ||
    !Object.values(data._deleted).every(v => Array.isArray(v) && v.every(id => typeof id === 'string')))) throw new Error('Invalid deletion history');
  const finite = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n >= 0;
  const dated = (v: any) => {
    if (!v || typeof v.id !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v.date)) return false;
    const instant = new Date(`${v.date}T12:00:00Z`);
    return Number.isFinite(instant.getTime()) && instant.toISOString().slice(0, 10) === v.date;
  };
  const food = (v: any) => v && typeof v.id === 'string' && typeof v.name === 'string' &&
    ['calories', 'protein', 'carbs', 'fat'].every(k => finite(v[k])) &&
    ['fiber', 'sugar', 'sodium', 'potassium', 'iron', 'vitaminB12', 'calcium', 'vitaminD'].every(k => v[k] === undefined || v[k] === null || finite(v[k]));
  const checks: Record<string, (v: any) => boolean> = {
    entries: v => dated(v) && typeof v.meal === 'string' && food(v.food) &&
      ['grams', 'calories', 'protein', 'carbs', 'fat'].every(k => finite(v[k])) &&
      ['fiber', 'sugar', 'sodium', 'potassium', 'iron', 'vitaminB12', 'calcium', 'vitaminD'].every(k => v[k] === undefined || v[k] === null || finite(v[k])),
    customFoods: food,
    weightLogs: v => dated(v) && finite(v.kilograms),
    bodyLogs: v => dated(v) && v.measurements && Object.values(v.measurements).every(finite),
    workoutPlans: v => v && typeof v.id === 'string' && typeof v.name === 'string' &&
      Array.isArray(v.exercises) && v.exercises.every((e: any) => e && typeof e.id === 'string' &&
        typeof e.name === 'string' && validExerciseMetadata(e) && ['sets', 'reps', 'weightKg', 'restSeconds'].every(k => finite(e[k]))),
    workoutSessions: validSession,
  };
  for (const [key, check] of Object.entries(checks)) {
    if (data[key] !== undefined && (!Array.isArray(data[key]) || !data[key].every(check))) throw new Error('Invalid diary records');
  }
  if (data.activeWorkout && !validSession(data.activeWorkout)) throw new Error('Invalid workout');
  if (data.goals && !Object.values(data.goals).every(finite)) throw new Error('Invalid goals');
  if (data.waterLogs && !Object.values(data.waterLogs).every(finite)) throw new Error('Invalid water');
  return normalizeSnapshot(data);
}

function validExerciseMetadata(e: any): boolean {
  return (e.libraryId === undefined || typeof e.libraryId === 'string') &&
    (e.seatNote === undefined || typeof e.seatNote === 'string');
}

function validSession(v: any): boolean {
  return v && typeof v.id === 'string' && typeof v.planName === 'string' &&
    Array.isArray(v.exercises) && v.exercises.every((e: any) => e && typeof e.id === 'string' &&
      typeof e.name === 'string' && validExerciseMetadata(e) && Array.isArray(e.sets) && e.sets.every((s: any) => s &&
        typeof s.id === 'string' && typeof s.completed === 'boolean' &&
        ['reps', 'weightKg', 'restSeconds'].every(k => typeof s[k] === 'number' && Number.isFinite(s[k]) && s[k] >= 0)));
}

function hasUserData(snapshot: MacroSnapshot): boolean {
  const goalsChanged = Object.keys(DEFAULT_GOALS).some(
    (key) => snapshot.goals[key as keyof Goals] !== DEFAULT_GOALS[key as keyof Goals],
  );
  return Boolean(
    snapshot.entries.length ||
    snapshot.customFoods.length ||
    snapshot.weightLogs.length ||
    snapshot.bodyLogs.length ||
    Object.keys(snapshot.waterLogs).length ||
    snapshot.waterGoal !== DEFAULT_WATER_GOAL ||
    snapshot.mealCountGoal !== DEFAULT_MEAL_COUNT_GOAL ||
    goalsChanged ||
    snapshot.personalProfile ||
    snapshot.workoutPlans.length ||
    snapshot.workoutSessions.length ||
    snapshot.activeWorkout,
  );
}

function mergeByKey<T>(remote: T[], local: T[], getKey: (item: T) => string): T[] {
  const merged = new Map<string, T>();
  for (const item of remote) merged.set(getKey(item), item);
  for (const item of local) merged.set(getKey(item), item);
  return [...merged.values()];
}

function mergeSnapshots(remote: MacroSnapshot, local: MacroSnapshot): MacroSnapshot {
  const customGoalsChanged = Object.keys(DEFAULT_GOALS).some(
    (key) => local.goals[key as keyof Goals] !== DEFAULT_GOALS[key as keyof Goals],
  );
  const waterDates = new Set([...Object.keys(remote.waterLogs), ...Object.keys(local.waterLogs)]);
  return {
    entries: mergeByKey(remote.entries, local.entries, (item) => item.id),
    customFoods: mergeByKey(remote.customFoods, local.customFoods, (item) => item.id),
    weightLogs: mergeByKey(remote.weightLogs, local.weightLogs, (item) => item.date),
    bodyLogs: mergeByKey(remote.bodyLogs, local.bodyLogs, (item) => item.date),
    waterLogs: Object.fromEntries(
      [...waterDates].map((date) => [
        date,
        Math.max(remote.waterLogs[date] ?? 0, local.waterLogs[date] ?? 0),
      ]),
    ),
    waterGoal: local.waterGoal !== DEFAULT_WATER_GOAL ? local.waterGoal : remote.waterGoal,
    mealCountGoal: local.mealCountGoal !== DEFAULT_MEAL_COUNT_GOAL
      ? local.mealCountGoal
      : remote.mealCountGoal,
    personalProfile: local.personalProfile ?? remote.personalProfile,
    goals: customGoalsChanged ? local.goals : remote.goals,
    workoutPlans: mergeByKey(remote.workoutPlans, local.workoutPlans, (item) => item.id),
    workoutSessions: mergeByKey(remote.workoutSessions, local.workoutSessions, (item) => item.id),
    activeWorkout: local.activeWorkout ?? remote.activeWorkout,
  };
}

function localDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function createLocalId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function MacroProvider({ children, userId, offlineMode = false }: { children: ReactNode; userId: string | null; offlineMode?: boolean }) {
  useUiLanguage();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { session } = useSession();
  const { isLoaded: clerkUserLoaded, user: clerkUser } = useUser();
  const accountEmail = clerkUser?.primaryEmailAddress?.emailAddress?.trim().toLowerCase() ?? null;
  const sessionRef = useRef(session);
  sessionRef.current = session;
  const [, rerender] = useState(0);
  const [guestAvailable, setGuestAvailable] = useState(false);
  const [importBusy, setImportBusy] = useState(false);
  const [profileTransferPending, setProfileTransferPending] = useState(Boolean(userId && !offlineMode));
  const [profileTransferAttempt, setProfileTransferAttempt] = useState(0);
  const profileTransferInFlight = useRef(false);
  const profileTransferAppliedByThisMount = useRef(false);
  const storeChanged = useRef<() => void>(() => {});
  const [store] = useState(() => {
    const headers = async () => {
      const owner = sessionRef.current;
      if (!owner || owner.user.id !== userId) throw new Error('Account changed');
      const token = await owner.getToken();
      if (!token || sessionRef.current?.id !== owner.id) throw new Error('Account changed');
      return { Authorization: `Bearer ${token}` };
    };
    const diaryStorage = {
      getItem: async (key: string) => {
        if (key === GUEST_STORAGE_KEY) return readGuestSnapshot();
        return AsyncStorage.getItem(key);
      },
      setItem: (key: string, value: string) => AsyncStorage.setItem(key, value),
    };
    return new DiaryStore(userId ? `${STORAGE_KEY}:user:${userId}` : GUEST_STORAGE_KEY,
      diaryStorage, emptySnapshot(), validateSnapshot, userId && !offlineMode ? {
        get: async () => getAccountSync({ headers: await headers() }),
        put: async (snapshot, version) => saveAccountSync({
          protocol: 2, expectedUpdatedAt: version, snapshot,
        }, { headers: await headers() }),
      } : null, () => storeChanged.current());
  });
  const [entries, setEntries] = useState<DiaryEntry[]>([]);
  const [customFoods, setCustomFoods] = useState<FoodProduct[]>([]);
  const [productLibrary, setProductLibrary] = useState<FoodSearchProduct[]>([]);
  const [weightLogs, setWeightLogs] = useState<WeightEntry[]>([]);
  const [bodyLogs, setBodyLogs] = useState<BodyEntry[]>([]);
  const [waterLogs, setWaterLogs] = useState<Record<string, number>>({});
  const [waterGoal, setWaterGoalState] = useState(DEFAULT_WATER_GOAL);
  const [mealCountGoal, setMealCountGoalState] = useState(DEFAULT_MEAL_COUNT_GOAL);
  const [personalProfile, setPersonalProfile] = useState<PersonalProfile | null>(null);
  const [goals, setGoals] = useState<Goals>(DEFAULT_GOALS);
  const [workoutPlans, setWorkoutPlans] = useState<WorkoutPlan[]>([]);
  const [workoutSessions, setWorkoutSessions] = useState<WorkoutSession[]>([]);
  const [activeWorkout, setActiveWorkout] = useState<WorkoutSession | null>(null);
  const [selectedFood, setSelectedFood] = useState<FoodProduct | null>(null);
  const [selectedDiaryDate, setSelectedDiaryDate] = useState(() => localDateKey());
  const [ready, setReady] = useState(false);
  const [loadSlow, setLoadSlow] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [syncFailureStage, setSyncFailureStage] = useState<SyncFailureStage | null>(null);
  const [syncStatus, setSyncStatus] = useState<AccountSyncStatus>(userId && !offlineMode ? 'syncing' : 'local');
  useEffect(() => {
    let active = true;
    if (!userId || offlineMode) {
      setProfileTransferPending(false);
      return () => { active = false; };
    }
    setProfileTransferPending(true);
    if (!clerkUserLoaded) return () => { active = false; };
    if (!accountEmail) {
      setProfileTransferPending(false);
      return () => { active = false; };
    }
    AsyncStorage.getItem(ONBOARDING_PROFILE_DRAFT_KEY)
      .then((raw) => {
        if (!active) return;
        const draft = parseOnboardingProfileDraft(raw);
        setProfileTransferPending(Boolean(draft && matchesOnboardingProfileEmail(draft, accountEmail)));
      })
      .catch(() => {
        if (active) setProfileTransferPending(false);
      });
    return () => { active = false; };
  }, [userId, clerkUserLoaded, accountEmail, offlineMode]);

  useEffect(() => {
    if (
      offlineMode ||
      !userId ||
      !accountEmail ||
      !profileTransferPending ||
      !ready ||
      syncStatus !== 'synced' ||
      profileTransferInFlight.current
    ) return;

    profileTransferInFlight.current = true;
    void (async () => {
      try {
        const raw = await AsyncStorage.getItem(ONBOARDING_PROFILE_DRAFT_KEY);
        const draft = parseOnboardingProfileDraft(raw);
        if (!draft || !matchesOnboardingProfileEmail(draft, accountEmail)) {
          setProfileTransferPending(false);
          return;
        }
        if (store.current.personalProfile) {
          if (profileTransferAppliedByThisMount.current) {
            if (!await store.persist()) throw new Error('Could not persist the profile handoff');
            setProfileTransferPending(false);
            await store.sync();
            if (store.syncStatus === 'synced') {
              await AsyncStorage.removeItem(ONBOARDING_PROFILE_DRAFT_KEY);
            }
            return;
          }
          await AsyncStorage.removeItem(ONBOARDING_PROFILE_DRAFT_KEY);
          setProfileTransferPending(false);
          return;
        }

        store.update(mergeOnboardingProfile(store.current, draft));
        profileTransferAppliedByThisMount.current = true;
        if (!await store.persist()) throw new Error('Could not persist the profile handoff');

        store.notice = tx('تم ربط ملفك الصحي وأهدافك التي أدخلتها قبل التسجيل بحسابك.');
        rerender((n) => n + 1);
        setProfileTransferPending(false);
        await store.sync();
        if (store.syncStatus === 'synced') {
          await AsyncStorage.removeItem(ONBOARDING_PROFILE_DRAFT_KEY);
        }
      } catch {
        store.notice = tx('تعذر حفظ بياناتك السابقة على الحساب. تحقق من الاتصال ثم أعد المحاولة.');
        rerender((n) => n + 1);
      } finally {
        profileTransferInFlight.current = false;
      }
    })();
  }, [
    userId,
    accountEmail,
    profileTransferPending,
    ready,
    syncStatus,
    profileTransferAttempt,
    store,
    offlineMode,
  ]);

  useEffect(() => {
    if (offlineMode || !userId || !accountEmail || !ready || syncStatus !== 'synced' || !personalProfile) return;
    void AsyncStorage.getItem(ONBOARDING_PROFILE_DRAFT_KEY).then((raw) => {
      const draft = parseOnboardingProfileDraft(raw);
      if (draft && matchesOnboardingProfileEmail(draft, accountEmail)) {
        return AsyncStorage.removeItem(ONBOARDING_PROFILE_DRAFT_KEY);
      }
      return undefined;
    }).catch(() => {});
  }, [userId, accountEmail, ready, syncStatus, personalProfile, offlineMode]);

  useEffect(() => {
    if (ready) { startupMark('diary'); setLoadSlow(false); return; }
    const timer = setTimeout(() => setLoadSlow(true), 10000);
    return () => clearTimeout(timer);
  }, [ready, loadAttempt]);
  const [slowSave, setSlowSave] = useState(false);
  // Automatic sync persists metadata every 15 seconds. Do not insert/remove a
  // layout row for these short saves: that moves the entire screen and keyboard.
  const saving = store.status === 'saving';
  useEffect(() => {
    if (!saving) { setSlowSave(false); return; }
    const timer = setTimeout(() => setSlowSave(true), 700);
    return () => clearTimeout(timer);
  }, [saving]);

  const applySnapshot = useCallback((snapshot: MacroSnapshot) => {
    setEntries(snapshot.entries);
    setCustomFoods(snapshot.customFoods);
    setWeightLogs(snapshot.weightLogs);
    setBodyLogs(snapshot.bodyLogs);
    setWaterLogs(snapshot.waterLogs);
    setWaterGoalState(snapshot.waterGoal);
    setMealCountGoalState(snapshot.mealCountGoal);
    setPersonalProfile(snapshot.personalProfile);
    setGoals(snapshot.goals);
    setWorkoutPlans(snapshot.workoutPlans);
    setWorkoutSessions(snapshot.workoutSessions);
    setActiveWorkout(snapshot.activeWorkout);
  }, []);

  const saveRecipe = useCallback((food: RecipeFood) => {
    if (!store.ready) throw new Error(tx('انتظر حتى يفتح سجلك قبل حفظ الوصفة.'));
    const validated = makeRecipeFood(food.id, food.name, food.recipe);
    setCustomFoods(current => [validated, ...current.filter(item => item.id !== validated.id)]);
  }, [store]);

  const deleteRecipe = useCallback((id: string) => {
    if (!store.ready) throw new Error(tx('انتظر حتى يفتح سجلك قبل حذف الوصفة.'));
    setCustomFoods(current => current.filter(item => item.id !== id || !isRecipeFood(item)));
  }, [store]);

  const appliedRef = useRef('');
  const backupSummary = (backup: MacroSnapshot): MacroBackupSummary => ({
    entries: backup.entries.length,
    customFoods: backup.customFoods.length,
    weights: backup.weightLogs.length,
    measurements: backup.bodyLogs.length,
    workoutPlans: backup.workoutPlans.length,
    workoutSessions: backup.workoutSessions.length,
  });
  const previewBackup = useCallback(
    (raw: unknown) => backupSummary(validateSnapshot(raw)),
    [],
  );
  const restoreBackup = useCallback((raw: unknown) => {
    if (!store.ready) throw new Error(tx('انتظر حتى يكتمل تحميل سجلك قبل الاستعادة.'));
    const backup = validateSnapshot(raw);
    store.update(backup);
    appliedRef.current = JSON.stringify(backup);
    applySnapshot(backup);
    return backupSummary(backup);
  }, [applySnapshot, store]);
  storeChanged.current = () => {
    const json = JSON.stringify(store.current);
    if (store.ready && json !== appliedRef.current) {
      appliedRef.current = json;
      applySnapshot(store.current as MacroSnapshot);
    }
    setReady(store.ready); setSyncStatus(store.syncStatus); setSyncFailureStage(store.syncFailureStage);
    rerender(n => n + 1);
  };
  useEffect(() => {
    store.start();
    void store.load().then(() => offlineMode ? undefined : store.sync());
    const timer = setInterval(() => { void store.sync(); }, 15000);
    const sub = AppState.addEventListener('change', state => { if (state === 'active') void store.sync(); });
    let active = true;
    void AsyncStorage.getItem(STORAGE_KEY).then(raw => {
      if (active && raw) {
        store.notice = tx('توجد نسخة قديمة غير منسوبة لمالك على الجهاز. احتُفظ بها دون نقلها تلقائيًا إلى هذا الحساب أو الزائر.');
        rerender(n => n + 1);
      }
    }).catch(() => {});
    void AsyncStorage.getItem(PRODUCT_LIBRARY_STORAGE_KEY).then(raw => {
      if (active && raw) { const products = JSON.parse(raw); if (Array.isArray(products)) setProductLibrary(products); }
    }).catch(() => {}); // Public search cache only; never user data.
    if (userId && !offlineMode) {
      void Promise.all([readGuestSnapshot(), AsyncStorage.getItem(`${store.key}:guest-choice`)]).then(([raw, choice]) => {
        if (active && raw && !choice) setGuestAvailable(true);
      }).catch(() => {});
    }
    return () => { active = false; store.stop(); clearInterval(timer); sub.remove(); };
  }, [store, userId, offlineMode]);

  const snapshot = useMemo<MacroSnapshot>(() => ({
    _deleted: store.current._deleted,
    entries,
    customFoods,
    weightLogs,
    bodyLogs,
    waterLogs,
    waterGoal,
    mealCountGoal,
    personalProfile,
    goals,
    workoutPlans,
    workoutSessions,
    activeWorkout,
  }), [
    entries,
    customFoods,
    weightLogs,
    bodyLogs,
    waterLogs,
    waterGoal,
    mealCountGoal,
    personalProfile,
    goals,
    workoutPlans,
    workoutSessions,
    activeWorkout,
  ]);
  const createBackup = useCallback(
    () => JSON.parse(JSON.stringify(snapshot)) as MacroSnapshot,
    [snapshot],
  );
  const snapshotJson = useMemo(() => JSON.stringify(snapshot), [snapshot]);
  useEffect(() => {
    if (!ready || snapshotJson === appliedRef.current) return;
    appliedRef.current = snapshotJson;
    store.update(snapshot);
    const timer = setTimeout(() => { void store.sync(); }, 900);
    return () => clearTimeout(timer);
  }, [ready, snapshotJson, store]);

  useEffect(() => {
    if (ready) {
      AsyncStorage.setItem(PRODUCT_LIBRARY_STORAGE_KEY, JSON.stringify(productLibrary)).catch(() => {});
    }
  }, [productLibrary, ready]);

  const retrySync = useCallback(() => {
    setLoadSlow(false);
    setLoadAttempt(value => value + 1);
    if (!store.ready) void store.load().then(() => store.sync());
    else void store.persist().then(ok => { if (ok) void store.sync(); });
  }, [store]);

  const cacheProductResults = useCallback((foods: FoodSearchProduct[]) => {
    const newProducts = foods.filter((food) => food.source === 'Open Food Facts');
    if (newProducts.length === 0) return;
    const incomingKeys = new Set(newProducts.map((food) => food.barcode || food.id));
    setProductLibrary((current) => [
      ...newProducts,
      ...current.filter((food) => !incomingKeys.has(food.barcode || food.id)),
    ].slice(0, PRODUCT_LIBRARY_LIMIT));
  }, []);

  const addFoods = useCallback((
    items: MealFoodInput[],
    meal: MealName,
    date = selectedDiaryDate,
    options: AddFoodOptions = {},
  ) => {
    const namedItems = items.map(({ food, grams }) => ({
      food: withSavedFoodName(food, customFoods),
      grams,
    }));
    const newEntries = namedItems.map(({ food, grams }): DiaryEntry => {
      const scale = foodAmountScale(food, grams);
      return {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        date,
        meal,
        food: compactDiaryFood(food),
        grams,
        calories: Math.round(food.calories * scale),
        protein: Math.round(food.protein * scale * 10) / 10,
        carbs: Math.round(food.carbs * scale * 10) / 10,
        fat: Math.round(food.fat * scale * 10) / 10,
        fiber: typeof food.fiber === 'number' && Number.isFinite(food.fiber) && food.fiber >= 0 ? Math.round(food.fiber * scale * 10) / 10 : null,
        sugar: typeof food.sugar === 'number' && Number.isFinite(food.sugar) && food.sugar >= 0 ? Math.round(food.sugar * scale * 10) / 10 : null,
        sodium: typeof food.sodium === 'number' && Number.isFinite(food.sodium) && food.sodium >= 0 ? Math.round(food.sodium * scale * 10) / 10 : null,
        potassium: typeof food.potassium === 'number' && Number.isFinite(food.potassium) && food.potassium >= 0 ? Math.round(food.potassium * scale * 10) / 10 : null,
        iron: typeof food.iron === 'number' && Number.isFinite(food.iron) && food.iron >= 0 ? Math.round(food.iron * scale * 10) / 10 : null,
        vitaminB12: typeof food.vitaminB12 === 'number' && Number.isFinite(food.vitaminB12) && food.vitaminB12 >= 0 ? Math.round(food.vitaminB12 * scale * 10) / 10 : null,
        calcium: typeof food.calcium === 'number' && Number.isFinite(food.calcium) && food.calcium >= 0 ? Math.round(food.calcium * scale * 10) / 10 : null,
        vitaminD: typeof food.vitaminD === 'number' && Number.isFinite(food.vitaminD) && food.vitaminD >= 0 ? Math.round(food.vitaminD * scale * 10) / 10 : null,
      };
    });
    setEntries((current) => [...newEntries, ...current]);
    const manualFoods = namedItems
      .map(({ food }) => food)
      .filter((food) => shouldSaveAsCustomFood(food, options.saveAsCustom !== false));
    if (manualFoods.length > 0) {
      setCustomFoods((current) => {
        let next = current;
        for (const food of manualFoods) {
          next = [
            food,
            ...next.filter((item) => item.id !== food.id && (!food.barcode || item.barcode !== food.barcode)),
          ];
        }
        return next;
      });
    }
    return newEntries.map((entry) => entry.id);
  }, [selectedDiaryDate, customFoods]);
  const addFood = useCallback(
    (food: FoodProduct, meal: MealName, grams: number, date?: string, options?: AddFoodOptions) =>
      addFoods([{ food, grams }], meal, date, options),
    [addFoods],
  );

  const removeEntry = useCallback((id: string) => {
    setEntries((current) => current.filter((entry) => entry.id !== id));
  }, []);
  const updateEntryAmount = useCallback((id: string, amount: number, nutrition?: DiaryNutritionValues, foodName?: string) => {
    if (!Number.isFinite(amount) || amount <= 0 || amount > MAX_DIARY_AMOUNT) return;
    if (
      nutrition &&
      Object.values(nutrition).some((value) => !Number.isFinite(value) || value < 0 || value > 100000)
    ) return;

    const normalizedNutrition = nutrition ? {
      calories: Math.round(nutrition.calories),
      protein: Math.round(nutrition.protein * 10) / 10,
      carbs: Math.round(nutrition.carbs * 10) / 10,
      fat: Math.round(nutrition.fat * 10) / 10,
    } : null;
    const entry = entries.find((value) => value.id === id);
    if (!entry) return;
    const normalizedName = foodName === undefined ? undefined : normalizeFoodDisplayName(foodName);
    if (normalizedName === null) return;
    const renamed = normalizedName !== undefined && normalizedName !== entry.food.name;
    if (renamed && normalizedName !== undefined) {
      const aliases = saveFoodNameAlias(entry.food, normalizedName, customFoods, productLibrary);
      setCustomFoods(aliases.customFoods);
      setProductLibrary(aliases.productLibrary);
    }

    setEntries((current) => current.map((entry) => {
      if (entry.id !== id) return entry;
      const scale = foodAmountScale(entry.food, amount);
      const micronutrient = (value: number | undefined) =>
        value === undefined ? null : Math.round(value * scale * 10) / 10;
      const food = {
        ...entry.food,
        ...(normalizedNutrition ? {
          calories: normalizedNutrition.calories * (entry.food.nutritionBasis === 'serving' ? 1 : 100) / amount,
          protein: normalizedNutrition.protein * (entry.food.nutritionBasis === 'serving' ? 1 : 100) / amount,
          carbs: normalizedNutrition.carbs * (entry.food.nutritionBasis === 'serving' ? 1 : 100) / amount,
          fat: normalizedNutrition.fat * (entry.food.nutritionBasis === 'serving' ? 1 : 100) / amount,
        } : {}),
        ...(renamed && normalizedName !== undefined ? { name: normalizedName } : {}),
      };
      return {
        ...entry,
        food,
        grams: amount,
        ...(normalizedNutrition ?? macrosFor(food, amount)),
        fiber: micronutrient(entry.food.fiber),
        sugar: micronutrient(entry.food.sugar),
        sodium: micronutrient(entry.food.sodium),
        potassium: micronutrient(entry.food.potassium),
        iron: micronutrient(entry.food.iron),
        vitaminB12: micronutrient(entry.food.vitaminB12),
        calcium: micronutrient(entry.food.calcium),
        vitaminD: micronutrient(entry.food.vitaminD),
      };
    }));
  }, [entries, customFoods, productLibrary]);
  const addWeight = useCallback((kilograms: number) => {
    const date = localDateKey();
    setPersonalProfile((current) => current ? { ...current, currentWeightKg: kilograms } : current);
    setWeightLogs((current) => [
      { id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, date, kilograms },
      ...current.filter((entry) => entry.date !== date),
    ].slice(0, 365));
  }, []);
  const addMeasurements = useCallback((measurements: BodyMeasurements) => {
    const date = localDateKey();
    setBodyLogs((current) => {
      const today = current.find((entry) => entry.date === date);
      return [
        {
          id: today?.id ?? `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          date,
          measurements: { ...today?.measurements, ...measurements },
        },
        ...current.filter((entry) => entry.date !== date),
      ].slice(0, 365);
    });
  }, []);
  const addWater = useCallback((milliliters: number, targetDate?: string) => {
    const date = targetDate && /^\d{4}-\d{2}-\d{2}$/.test(targetDate) ? targetDate : localDateKey();
    setWaterLogs((current) => ({ ...current, [date]: Math.max(0, (current[date] ?? 0) + milliliters) }));
  }, []);
  const setWaterGoal = useCallback((milliliters: number) => setWaterGoalState(milliliters), []);
  const setMealCountGoal = useCallback(
    (count: number) => setMealCountGoalState(Math.max(1, Math.min(8, Math.round(count)))),
    [],
  );
  const savePersonalProfile = useCallback((profile: PersonalProfile, nextGoals: Goals) => {
    const date = localDateKey();
    setPersonalProfile(profile);
    setGoals({ ...nextGoals, calories: calculateMacroCalories(nextGoals) });
    setWeightLogs((current) => {
      const todayEntry = current.find((entry) => entry.date === date);
      return [
        {
          id: todayEntry?.id ?? createLocalId(),
          date,
          kilograms: profile.currentWeightKg,
        },
        ...current.filter((entry) => entry.date !== date),
      ].slice(0, 365);
    });
  }, []);
  const updatePersonalProfile = useCallback((profile: PersonalProfile) => {
    setPersonalProfile(profile);
  }, []);
  const updateGoals = useCallback((nextGoals: Goals) => {
    setGoals({
      ...nextGoals,
      calories: Number.isFinite(nextGoals.calories) ? Math.round(nextGoals.calories) : calculateMacroCalories(nextGoals),
    });
  }, []);
  const saveWorkoutPlan = useCallback((plan: WorkoutPlan) => {
    setWorkoutPlans((current) => {
      if (!current.some((item) => item.id === plan.id)) return [plan, ...current];
      return current.map((item) => item.id === plan.id ? plan : item);
    });
  }, []);
  const saveWorkoutPlans = useCallback((plans: WorkoutPlan[]) => {
    // One state write prevents a weekly proposal losing days through stale
    // snapshots. Existing plans and historical sessions are never deleted.
    setWorkoutPlans(current => {
      const ids = new Set(plans.map(plan => plan.id));
      return [...plans, ...current.filter(plan => !ids.has(plan.id))];
    });
  }, []);
  const deleteWorkoutPlan = useCallback((planId: string) => {
    setWorkoutPlans((current) => current.filter((plan) => plan.id !== planId));
  }, []);
  const startWorkout = useCallback((planId: string) => {
    const plan = workoutPlans.find((item) => item.id === planId);
    if (!plan || activeWorkout) return;
    setActiveWorkout({
      id: createLocalId(),
      planId: plan.id,
      planName: plan.name,
      startedAt: new Date().toISOString(),
      exercises: plan.exercises.map((exercise) => ({
        id: createLocalId(),
        name: exercise.name,
        libraryId: exercise.libraryId,
        seatNote: exercise.seatNote,
        sets: buildWorkoutSets(exercise, createLocalId),
      })),
    });
  }, [workoutPlans, activeWorkout]);
  const updateWorkoutSet = useCallback((exerciseId: string, setId: string, update: WorkoutSetUpdate) => {
    setActiveWorkout((current) => {
      if (!current) return current;
      return {
        ...current,
        exercises: current.exercises.map((exercise) =>
          exercise.id !== exerciseId
            ? exercise
            : {
                ...exercise,
                sets: exercise.sets.map((set) => set.id === setId ? { ...set, ...update } : set),
              },
        ),
      };
    });
  }, []);
  const addWorkoutSet = useCallback((exerciseId: string) => {
    setActiveWorkout((current) => {
      if (!current) return current;
      return {
        ...current,
        exercises: current.exercises.map((exercise) => {
          if (exercise.id !== exerciseId) return exercise;
          if (exercise.sets.length >= MAX_SETS) return exercise;
          const previous = exercise.sets[exercise.sets.length - 1];
          return {
            ...exercise,
            sets: [
              ...exercise.sets,
              {
                id: createLocalId(),
                reps: previous?.reps ?? 10,
                weightKg: previous?.weightKg ?? 0,
                restSeconds: previous?.restSeconds ?? 120,
                completed: false,
              },
            ],
          };
        }),
      };
    });
  }, []);
  const removeWorkoutSet = useCallback((exerciseId: string, setId: string) => {
    setActiveWorkout((current) => {
      if (!current) return current;
      return {
        ...current,
        exercises: current.exercises.map((exercise) =>
          exercise.id !== exerciseId || exercise.sets.length <= 1
            ? exercise
            : { ...exercise, sets: exercise.sets.filter((set) => set.id !== setId) },
        ),
      };
    });
  }, []);
  const finishWorkout = useCallback(() => {
    if (!activeWorkout) return;
    setWorkoutSessions((current) => [
      { ...activeWorkout, completedAt: new Date().toISOString() },
      ...current,
    ].slice(0, 100));
    setActiveWorkout(null);
  }, [activeWorkout]);
  const discardWorkout = useCallback(() => setActiveWorkout(null), []);

  const value = useMemo(
    () => ({
      entries,
      customFoods,
      productLibrary,
      weightLogs,
      bodyLogs,
      waterLogs,
      waterGoal,
      mealCountGoal,
      personalProfile,
      goals,
      workoutPlans,
      workoutSessions,
      activeWorkout,
      selectedFood,
      selectedDiaryDate,
      setSelectedDiaryDate,
      ready,
      syncStatus,
      syncFailureStage,
      retrySync,
      addFood,
      addFoods,
      saveRecipe,
      deleteRecipe,
      removeEntry,
      updateEntryAmount,
      addWeight,
      addMeasurements,
      addWater,
      setWaterGoal,
      setMealCountGoal,
      savePersonalProfile,
      updatePersonalProfile,
      updateGoals,
      saveWorkoutPlan,
      saveWorkoutPlans,
      deleteWorkoutPlan,
      startWorkout,
      updateWorkoutSet,
      addWorkoutSet,
      removeWorkoutSet,
      finishWorkout,
      discardWorkout,
      setSelectedFood,
      cacheProductResults,
      createBackup,
      previewBackup,
      restoreBackup,
    }),
    [
      entries,
      customFoods,
      productLibrary,
      weightLogs,
      bodyLogs,
      waterLogs,
      waterGoal,
      mealCountGoal,
      personalProfile,
      goals,
      workoutPlans,
      workoutSessions,
      activeWorkout,
      selectedFood,
      selectedDiaryDate,
      setSelectedDiaryDate,
      ready,
      syncStatus,
      syncFailureStage,
      retrySync,
      addFood,
      addFoods,
      saveRecipe,
      deleteRecipe,
      removeEntry,
      updateEntryAmount,
      addWeight,
      addMeasurements,
      addWater,
      setWaterGoal,
      setMealCountGoal,
      savePersonalProfile,
      updatePersonalProfile,
      updateGoals,
      saveWorkoutPlan,
      saveWorkoutPlans,
      deleteWorkoutPlan,
      startWorkout,
      updateWorkoutSet,
      addWorkoutSet,
      removeWorkoutSet,
      finishWorkout,
      discardWorkout,
      cacheProductResults,
      createBackup,
      previewBackup,
      restoreBackup,
    ],
  );

  const guestChoice = async (importData: boolean) => {
    setImportBusy(true);
    try {
      if (importData) {
        const raw = await readGuestSnapshot();
        if (raw) {
          const parsed = JSON.parse(raw);
          const guest = validateSnapshot(parsed.format === 2 ? parsed.current : parsed);
          store.update(importGuestDiary(store.current, guest));
          if (!await store.persist()) throw new Error('Save failed');
        }
      }
      await AsyncStorage.setItem(`${store.key}:guest-choice`, importData ? 'imported' : 'declined');
      setGuestAvailable(false);
      void store.sync();
    } catch { store.notice = tx('تعذر حفظ اختيار الاستيراد. لم نحذف بيانات الزائر. أعد المحاولة.'); }
    finally { setImportBusy(false); }
  };
  return <MacroContext.Provider value={value}>
    <View style={logicalStyle({ flex: 1 })}>
      {Boolean(ready && (store.status === 'error' || slowSave || store.notice)) && <View
        testID="diary-save-status"
        style={logicalStyle({ position: 'absolute', top: (Platform.OS === 'web' ? 67 : insets.top) + 8,
          left: 16, right: 16, zIndex: 100, elevation: 8, padding: 12,
          borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.secondary })}>
        <Text style={logicalStyle({ textAlign: 'right', color: colors.secondaryForeground })}>{store.status === 'error'
          ? tx('تعذر قراءة أو حفظ بيانات الجهاز. لم نعتبر التغييرات محفوظة؛ أعد المحاولة قبل إغلاق التطبيق.')
          : !ready ? tx('جارٍ فتح سجلك…') : store.status === 'saving' ? tx('جارٍ حفظ التغييرات على الجهاز…') : store.notice}</Text>
        {(store.status === 'error' || (!ready && loadSlow)) && <Pressable onPress={retrySync}><Text>{tx('إعادة المحاولة')}</Text></Pressable>}
        {Boolean(store.notice) && <Pressable onPress={() => { store.notice = ''; rerender(n => n + 1); }}><Text>{tx('فهمت')}</Text></Pressable>}
      </View>}
      {ready && guestAvailable && <View style={logicalStyle({ padding: 12, backgroundColor: colors.secondary })}>
        <Text>{tx('توجد يوميات زائر على هذا الجهاز. هل تخصك وتريد نسخ السجلات غير الموجودة إلى حسابك؟ سنُبقي بيانات الحساب عند تطابق التاريخ أو السجل، ولن نغيّر أهدافك أو ملفك.')}</Text>
        <Pressable disabled={importBusy || syncStatus !== 'synced'} onPress={() => void guestChoice(true)}><Text>{tx('نعم، استورد يومياتي')}</Text></Pressable>
        <Pressable disabled={importBusy} onPress={() => void guestChoice(false)}><Text>{tx('لا، أبقها منفصلة')}</Text></Pressable>
      </View>}
      {profileTransferPending ? (
        <View
          testID="profile-transfer-gate"
          style={logicalStyle({ flex: 1, padding: 24, alignItems: 'center', justifyContent: 'center', gap: 14 })}
        >
          <Text style={logicalStyle({ textAlign: 'center', color: colors.foreground, fontWeight: '700', lineHeight: 22 })}>
            {tx('جارٍ استعادة ملفك الصحي وأهدافك التي أدخلتها قبل إنشاء الحساب. لن تحتاج إلى إدخالها مرة أخرى.')}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setProfileTransferAttempt((attempt) => attempt + 1);
              retrySync();
            }}
            style={logicalStyle({ paddingVertical: 10, paddingHorizontal: 16 })}
            testID="retry-profile-transfer"
          >
            <Text style={logicalStyle({ color: colors.primary, fontWeight: '800' })}>{tx('إعادة المحاولة')}</Text>
          </Pressable>
        </View>
      ) : ready ? children : (
        <View
          testID="diary-load-recovery"
          style={logicalStyle({ flex: 1, padding: 28, alignItems: 'center', justifyContent: 'center', gap: 16, backgroundColor: colors.background })}
        >
          {store.status !== 'error' && <ActivityIndicator color={colors.primary} />}
          <Text style={logicalStyle({ color: colors.foreground, textAlign: 'center', fontWeight: '800', fontSize: 20 })}>
            {store.status === 'error' ? tx('تعذر فتح بيانات يومياتك') : tx('جارٍ فتح سجلك…')}
          </Text>
          <Text style={logicalStyle({ color: colors.mutedForeground, textAlign: 'center', lineHeight: 22 })}>
            {store.status === 'error'
              ? tx('لم نحذف بياناتك أو نستبدلها بسجل فارغ. أعد المحاولة؛ لا تتابع من جهاز آخر حتى يظهر سجلّك.')
              : tx('ننتظر قراءة نسخة الجهاز قبل عرض اليوميات أو مزامنتها.')}
          </Text>
          {(store.status === 'error' || loadSlow) && (
            <Pressable
              accessibilityRole="button"
              onPress={retrySync}
              style={logicalStyle({ paddingVertical: 12, paddingHorizontal: 20, borderRadius: 14, backgroundColor: colors.primary })}
              testID="diary-load-retry"
            >
              <Text style={logicalStyle({ color: colors.primaryForeground, fontWeight: '800' })}>{tx('إعادة المحاولة')}</Text>
            </Pressable>
          )}
        </View>
      )}
    </View>
  </MacroContext.Provider>;
}

export function useMacro() {
  useUiLanguage();
  const value = useContext(MacroContext);
  if (!value) throw new Error('useMacro must be used inside MacroProvider');
  return value;
}

export function todayKey() {
  return localDateKey();
}
