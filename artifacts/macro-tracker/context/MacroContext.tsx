import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { FoodProduct } from '@/lib/foods';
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

type MacroContextValue = {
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
  selectedFood: FoodProduct | null;
  ready: boolean;
  addFood: (food: FoodProduct, meal: MealName, grams: number) => void;
  addFoods: (items: MealFoodInput[], meal: MealName) => void;
  removeEntry: (id: string) => void;
  addWeight: (kilograms: number) => void;
  addMeasurements: (measurements: BodyMeasurements) => void;
  addWater: (milliliters: number) => void;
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
};

const STORAGE_KEY = 'macro-tracker-local-v1';
const DEFAULT_GOALS: Goals = { calories: 2000, protein: 130, carbs: 220, fat: 65 };
const DEFAULT_WATER_GOAL = 2000;
const DEFAULT_MEAL_COUNT_GOAL = 4;
const MacroContext = createContext<MacroContextValue | null>(null);

function localDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function createLocalId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function MacroProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<DiaryEntry[]>([]);
  const [customFoods, setCustomFoods] = useState<FoodProduct[]>([]);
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
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((saved) => {
        if (!saved || !active) return;
        const data = JSON.parse(saved) as {
          entries?: DiaryEntry[];
          customFoods?: FoodProduct[];
          weightLogs?: WeightEntry[];
          bodyLogs?: BodyEntry[];
          waterLogs?: Record<string, number>;
          waterGoal?: number;
          mealCountGoal?: number;
          personalProfile?: unknown;
          goals?: Goals;
          workoutPlans?: WorkoutPlan[];
          workoutSessions?: WorkoutSession[];
          activeWorkout?: WorkoutSession | null;
        };
        if (Array.isArray(data.entries)) setEntries(data.entries);
        if (Array.isArray(data.customFoods)) setCustomFoods(data.customFoods);
        if (Array.isArray(data.weightLogs)) setWeightLogs(data.weightLogs);
        if (Array.isArray(data.bodyLogs)) setBodyLogs(data.bodyLogs);
        if (data.waterLogs && typeof data.waterLogs === 'object') setWaterLogs(data.waterLogs);
        if (typeof data.waterGoal === 'number' && data.waterGoal > 0) setWaterGoalState(data.waterGoal);
        if (typeof data.mealCountGoal === 'number' && data.mealCountGoal >= 1 && data.mealCountGoal <= 8) {
          setMealCountGoalState(Math.round(data.mealCountGoal));
        }
        if (isPersonalProfile(data.personalProfile)) setPersonalProfile(data.personalProfile);
        if (data.goals) setGoals({ ...DEFAULT_GOALS, ...data.goals });
        if (Array.isArray(data.workoutPlans)) setWorkoutPlans(data.workoutPlans);
        if (Array.isArray(data.workoutSessions)) setWorkoutSessions(data.workoutSessions);
        if (data.activeWorkout && typeof data.activeWorkout === 'object') setActiveWorkout(data.activeWorkout);
      })
      .catch(() => {
        // A fresh local store is a valid first-run state.
      })
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (ready) {
      AsyncStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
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
        }),
      ).catch(() => {});
    }
  }, [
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
    ready,
  ]);

  const addFoods = useCallback((items: MealFoodInput[], meal: MealName) => {
    const date = localDateKey();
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
            ...next.filter((item) => item.id !== food.id && item.barcode !== food.barcode),
          ];
        }
        return next;
      });
    }
  }, []);
  const addFood = useCallback(
    (food: FoodProduct, meal: MealName, grams: number) => addFoods([{ food, grams }], meal),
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
  const addWater = useCallback((milliliters: number) => {
    const date = localDateKey();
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
      ready,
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
    }),
    [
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
      selectedFood,
      ready,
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
