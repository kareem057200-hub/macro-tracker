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
import type { FoodProduct, FoodSearchProduct } from '@/lib/foods';
import { isPersonalProfile, type PersonalProfile } from '@/lib/nutrition-calculations';

export type MealName = string;
export type MealFoodInput = { food: FoodProduct; grams: number };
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
};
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
  sets: number;
  reps: number;
  weightKg: number;
  restSeconds: number;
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
type MacroSnapshot = {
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
  retrySync: () => void;
  addFood: (food: FoodProduct, meal: MealName, grams: number, date?: string) => void;
  addFoods: (items: MealFoodInput[], meal: MealName, date?: string) => void;
  removeEntry: (id: string) => void;
  addWeight: (kilograms: number) => void;
  addMeasurements: (measurements: BodyMeasurements) => void;
  addWater: (milliliters: number, date?: string) => void;
  setWaterGoal: (milliliters: number) => void;
  setMealCountGoal: (count: number) => void;
  savePersonalProfile: (profile: PersonalProfile, goals: Goals) => void;
  updateGoals: (goals: Goals) => void;
  saveWorkoutPlan: (plan: WorkoutPlan) => void;
  deleteWorkoutPlan: (planId: string) => void;
  startWorkout: (planId: string) => void;
  updateWorkoutSet: (exerciseId: string, setId: string, update: WorkoutSetUpdate) => void;
  addWorkoutSet: (exerciseId: string) => void;
  removeWorkoutSet: (exerciseId: string, setId: string) => void;
  finishWorkout: () => void;
  discardWorkout: () => void;
  setSelectedFood: (food: FoodProduct | null) => void;
  cacheProductResults: (foods: FoodSearchProduct[]) => void;
};

const STORAGE_KEY = 'macro-tracker-local-v1';
const GUEST_STORAGE_KEY = `${STORAGE_KEY}:guest`;
const GUEST_CLAIM_KEY = `${STORAGE_KEY}:guest-claim`;
const PRODUCT_LIBRARY_STORAGE_KEY = 'macro-tracker-product-library-v1';
const PRODUCT_LIBRARY_LIMIT = 2000;
const DEFAULT_GOALS: Goals = { calories: 2000, protein: 130, carbs: 220, fat: 65 };
const DEFAULT_WATER_GOAL = 2000;
const DEFAULT_MEAL_COUNT_GOAL = 4;
const MacroContext = createContext<MacroContextValue | null>(null);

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
    entries: Array.isArray(data.entries) ? data.entries : [],
    customFoods: Array.isArray(data.customFoods) ? data.customFoods : [],
    weightLogs: Array.isArray(data.weightLogs) ? data.weightLogs : [],
    bodyLogs: Array.isArray(data.bodyLogs) ? data.bodyLogs : [],
    waterLogs: data.waterLogs && typeof data.waterLogs === 'object' ? data.waterLogs : {},
    waterGoal: typeof data.waterGoal === 'number' && data.waterGoal > 0 ? data.waterGoal : DEFAULT_WATER_GOAL,
    mealCountGoal: typeof data.mealCountGoal === 'number' && data.mealCountGoal >= 1 && data.mealCountGoal <= 8
      ? Math.round(data.mealCountGoal)
      : DEFAULT_MEAL_COUNT_GOAL,
    personalProfile: isPersonalProfile(data.personalProfile) ? data.personalProfile : null,
    goals: data.goals ? { ...DEFAULT_GOALS, ...data.goals } : DEFAULT_GOALS,
    workoutPlans: Array.isArray(data.workoutPlans) ? data.workoutPlans : [],
    workoutSessions: Array.isArray(data.workoutSessions) ? data.workoutSessions : [],
    activeWorkout: data.activeWorkout && typeof data.activeWorkout === 'object' ? data.activeWorkout : null,
  };
}

function parseStoredSnapshot(raw: string | null): MacroSnapshot | null {
  if (!raw) return null;
  try {
    return normalizeSnapshot(JSON.parse(raw) as unknown);
  } catch {
    return null;
  }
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

export function MacroProvider({ children, userId }: { children: ReactNode; userId: string | null }) {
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
  const [syncStatus, setSyncStatus] = useState<AccountSyncStatus>(userId ? 'syncing' : 'local');
  const [syncAttempt, setSyncAttempt] = useState(0);
  const [cloudReady, setCloudReady] = useState(false);
  const localSnapshotRef = useRef<MacroSnapshot>(emptySnapshot());
  const activeStorageKeyRef = useRef<string | null>(null);
  const guestImportPendingRef = useRef(false);
  const lastUploadedSnapshotRef = useRef<string | null>(null);
  const syncQueueRef = useRef<Promise<void>>(Promise.resolve());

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

  useEffect(() => {
    let active = true;
    setReady(false);
    setCloudReady(false);
    setSyncStatus(userId ? 'syncing' : 'local');
    activeStorageKeyRef.current = userId ? `${STORAGE_KEY}:user:${userId}` : GUEST_STORAGE_KEY;
    guestImportPendingRef.current = false;
    lastUploadedSnapshotRef.current = null;

    Promise.all([
      AsyncStorage.getItem(STORAGE_KEY).catch(() => null),
      AsyncStorage.getItem(GUEST_STORAGE_KEY).catch(() => null),
      userId ? AsyncStorage.getItem(`${STORAGE_KEY}:user:${userId}`).catch(() => null) : Promise.resolve(null),
      AsyncStorage.getItem(GUEST_CLAIM_KEY).catch(() => null),
      AsyncStorage.getItem(PRODUCT_LIBRARY_STORAGE_KEY).catch(() => null),
    ])
      .then(async ([legacySaved, guestSaved, userSaved, guestClaimedBy, savedProducts]) => {
        if (!active) return;
        let savedGuest = guestSaved;
        if (!savedGuest && legacySaved) {
          savedGuest = legacySaved;
          await AsyncStorage.setItem(GUEST_STORAGE_KEY, legacySaved).catch(() => {});
        }

        let saved = userId ? userSaved : savedGuest;
        if (userId && savedGuest && guestClaimedBy === userId) {
          guestImportPendingRef.current = true;
        }
        if (userId && !userSaved && savedGuest && (!guestClaimedBy || guestClaimedBy === userId)) {
          saved = savedGuest;
          guestImportPendingRef.current = true;
          await AsyncStorage.setItem(GUEST_CLAIM_KEY, userId).catch(() => {});
        }
        if (!userId && guestClaimedBy) {
          saved = null;
          activeStorageKeyRef.current = null;
        }

        const localSnapshot = parseStoredSnapshot(saved) ?? emptySnapshot();
        localSnapshotRef.current = localSnapshot;
        applySnapshot(localSnapshot);

        if (savedProducts) {
          try {
            const products = JSON.parse(savedProducts) as unknown;
            if (Array.isArray(products)) setProductLibrary(products as FoodSearchProduct[]);
          } catch {
            // Ignore a corrupt local cache and continue with online search.
          }
        }
      })
      .finally(() => {
        if (active) {
          setReady(true);
          if (!userId) setSyncStatus('local');
        }
      });
    return () => {
      active = false;
    };
  }, [applySnapshot, userId]);

  const snapshot = useMemo<MacroSnapshot>(() => ({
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
  const snapshotJson = useMemo(() => JSON.stringify(snapshot), [snapshot]);
  localSnapshotRef.current = snapshot;

  useEffect(() => {
    if (ready && activeStorageKeyRef.current) {
      AsyncStorage.setItem(activeStorageKeyRef.current, snapshotJson).catch(() => {});
    }
  }, [ready, snapshotJson]);

  useEffect(() => {
    if (!ready || !userId) return;
    let active = true;
    setCloudReady(false);
    setSyncStatus('syncing');

    const reconcile = async () => {
      try {
        const response = await getAccountSync();
        const remoteSnapshot = response.snapshot ? normalizeSnapshot(response.snapshot) : null;
        const localSnapshot = localSnapshotRef.current;
        const nextSnapshot = remoteSnapshot
          ? hasUserData(localSnapshot)
            ? mergeSnapshots(remoteSnapshot, localSnapshot)
            : remoteSnapshot
          : localSnapshot;
        const nextJson = JSON.stringify(nextSnapshot);
        const remoteJson = remoteSnapshot ? JSON.stringify(remoteSnapshot) : null;

        if (!active) return;
        localSnapshotRef.current = nextSnapshot;
        applySnapshot(nextSnapshot);

        if (!remoteSnapshot || nextJson !== remoteJson) {
          await saveAccountSync({ snapshot: nextSnapshot as unknown as Record<string, unknown> });
        }
        if (!active) return;

        lastUploadedSnapshotRef.current = nextJson;
        if (guestImportPendingRef.current) {
          await AsyncStorage.multiRemove([GUEST_STORAGE_KEY, GUEST_CLAIM_KEY, STORAGE_KEY]).catch(() => {});
          guestImportPendingRef.current = false;
        }
        setCloudReady(true);
        setSyncStatus('synced');
      } catch {
        if (active) {
          setCloudReady(false);
          setSyncStatus('error');
        }
      }
    };

    void reconcile();
    return () => {
      active = false;
    };
  }, [applySnapshot, ready, syncAttempt, userId]);

  useEffect(() => {
    if (!ready || !userId || !cloudReady || snapshotJson === lastUploadedSnapshotRef.current) return;
    let active = true;
    const timer = setTimeout(() => {
      setSyncStatus('syncing');
      const snapshotAtSchedule = snapshot;
      syncQueueRef.current = syncQueueRef.current
        .catch(() => {})
        .then(async () => {
          if (!active) return;
          await saveAccountSync({
            snapshot: snapshotAtSchedule as unknown as Record<string, unknown>,
          });
          lastUploadedSnapshotRef.current = JSON.stringify(snapshotAtSchedule);
          if (active && JSON.stringify(localSnapshotRef.current) === lastUploadedSnapshotRef.current) {
            setSyncStatus('synced');
          }
        })
        .catch(() => {
          if (active) setSyncStatus('error');
        });
    }, 900);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [cloudReady, ready, snapshot, snapshotJson, userId]);

  useEffect(() => {
    if (ready) {
      AsyncStorage.setItem(PRODUCT_LIBRARY_STORAGE_KEY, JSON.stringify(productLibrary)).catch(() => {});
    }
  }, [productLibrary, ready]);

  const retrySync = useCallback(() => {
    if (userId) setSyncAttempt((attempt) => attempt + 1);
  }, [userId]);

  const cacheProductResults = useCallback((foods: FoodSearchProduct[]) => {
    const newProducts = foods.filter((food) => food.source === 'Open Food Facts');
    if (newProducts.length === 0) return;
    const incomingKeys = new Set(newProducts.map((food) => food.barcode || food.id));
    setProductLibrary((current) => [
      ...newProducts,
      ...current.filter((food) => !incomingKeys.has(food.barcode || food.id)),
    ].slice(0, PRODUCT_LIBRARY_LIMIT));
  }, []);

  const addFoods = useCallback((items: MealFoodInput[], meal: MealName, date = selectedDiaryDate) => {
    const newEntries = items.map(({ food, grams }): DiaryEntry => {
      const scale = grams / 100;
      return {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        date,
        meal,
        food,
        grams,
        calories: Math.round(food.calories * scale),
        protein: Math.round(food.protein * scale * 10) / 10,
        carbs: Math.round(food.carbs * scale * 10) / 10,
        fat: Math.round(food.fat * scale * 10) / 10,
      };
    });
    setEntries((current) => [...newEntries, ...current]);
    const manualFoods = items
      .map(({ food }) => food)
      .filter((food) => food.source === 'manual');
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
  }, [selectedDiaryDate]);
  const addFood = useCallback(
    (food: FoodProduct, meal: MealName, grams: number, date?: string) => addFoods([{ food, grams }], meal, date),
    [addFoods],
  );

  const removeEntry = useCallback((id: string) => {
    setEntries((current) => current.filter((entry) => entry.id !== id));
  }, []);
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
    setGoals(nextGoals);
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
  const updateGoals = useCallback((nextGoals: Goals) => setGoals(nextGoals), []);
  const saveWorkoutPlan = useCallback((plan: WorkoutPlan) => {
    setWorkoutPlans((current) => {
      if (!current.some((item) => item.id === plan.id)) return [plan, ...current];
      return current.map((item) => item.id === plan.id ? plan : item);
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
        sets: Array.from({ length: exercise.sets }, () => ({
          id: createLocalId(),
          reps: exercise.reps,
          weightKg: exercise.weightKg,
          restSeconds: exercise.restSeconds,
          completed: false,
        })),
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
      retrySync,
      addFood,
      addFoods,
      removeEntry,
      addWeight,
      addMeasurements,
      addWater,
      setWaterGoal,
      setMealCountGoal,
      savePersonalProfile,
      updateGoals,
      saveWorkoutPlan,
      deleteWorkoutPlan,
      startWorkout,
      updateWorkoutSet,
      addWorkoutSet,
      removeWorkoutSet,
      finishWorkout,
      discardWorkout,
      setSelectedFood,
      cacheProductResults,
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
      retrySync,
      addFood,
      addFoods,
      removeEntry,
      addWeight,
      addMeasurements,
      addWater,
      setWaterGoal,
      setMealCountGoal,
      savePersonalProfile,
      updateGoals,
      saveWorkoutPlan,
      deleteWorkoutPlan,
      startWorkout,
      updateWorkoutSet,
      addWorkoutSet,
      removeWorkoutSet,
      finishWorkout,
      discardWorkout,
      cacheProductResults,
    ],
  );

  return <MacroContext.Provider value={value}>{children}</MacroContext.Provider>;
}

export function useMacro() {
  const value = useContext(MacroContext);
  if (!value) throw new Error('useMacro must be used inside MacroProvider');
  return value;
}

export function todayKey() {
  return localDateKey();
}
