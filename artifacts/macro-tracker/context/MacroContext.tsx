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

export type MealName = 'الفطور' | 'الغداء' | 'العشاء' | 'وجبة خفيفة';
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

type MacroContextValue = {
  entries: DiaryEntry[];
  customFoods: FoodProduct[];
  goals: Goals;
  selectedFood: FoodProduct | null;
  ready: boolean;
  addFood: (food: FoodProduct, meal: MealName, grams: number) => void;
  removeEntry: (id: string) => void;
  updateGoals: (goals: Goals) => void;
  setSelectedFood: (food: FoodProduct | null) => void;
};

const STORAGE_KEY = 'macro-tracker-local-v1';
const DEFAULT_GOALS: Goals = { calories: 2000, protein: 130, carbs: 220, fat: 65 };
const MacroContext = createContext<MacroContextValue | null>(null);

function localDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function MacroProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<DiaryEntry[]>([]);
  const [customFoods, setCustomFoods] = useState<FoodProduct[]>([]);
  const [goals, setGoals] = useState<Goals>(DEFAULT_GOALS);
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
          goals?: Goals;
        };
        if (Array.isArray(data.entries)) setEntries(data.entries);
        if (Array.isArray(data.customFoods)) setCustomFoods(data.customFoods);
        if (data.goals) setGoals({ ...DEFAULT_GOALS, ...data.goals });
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
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ entries, customFoods, goals })).catch(() => {});
    }
  }, [entries, customFoods, goals, ready]);

  const addFood = useCallback((food: FoodProduct, meal: MealName, grams: number) => {
    const scale = grams / 100;
    const entry: DiaryEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      date: localDateKey(),
      meal,
      food,
      grams,
      calories: Math.round(food.calories * scale),
      protein: Math.round(food.protein * scale * 10) / 10,
      carbs: Math.round(food.carbs * scale * 10) / 10,
      fat: Math.round(food.fat * scale * 10) / 10,
    };
    setEntries((current) => [entry, ...current]);
    if (food.source === 'manual') {
      setCustomFoods((current) => [
        food,
        ...current.filter((item) => item.id !== food.id && item.barcode !== food.barcode),
      ]);
    }
  }, []);

  const removeEntry = useCallback((id: string) => {
    setEntries((current) => current.filter((entry) => entry.id !== id));
  }, []);
  const updateGoals = useCallback((nextGoals: Goals) => setGoals(nextGoals), []);

  const value = useMemo(
    () => ({
      entries,
      customFoods,
      goals,
      selectedFood,
      ready,
      addFood,
      removeEntry,
      updateGoals,
      setSelectedFood,
    }),
    [entries, customFoods, goals, selectedFood, ready, addFood, removeEntry, updateGoals],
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
