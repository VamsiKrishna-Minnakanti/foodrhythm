export type MealType = "Breakfast" | "Lunch" | "Dinner" | "Snack";
export const MEAL_TYPES: MealType[] = ["Breakfast", "Lunch", "Dinner", "Snack"];

/** One food on a plate. Nutrition is per 100 g so portion edits recompute instantly. */
export interface PlateItem {
  name: string;
  grams: number;
  gramsEstimated: boolean; // true = AI guessed the amount, user hasn't confirmed
  nutritionEstimated?: boolean; // AI-generated nutrition remains marked after portion confirmation
  kcalPer100: number;
  proteinPer100: number;
  carbsPer100: number;
  fatPer100: number;
}

export interface MealEntry {
  id: string;
  date: string; // YYYY-MM-DD
  mealType: MealType;
  title: string;
  items: PlateItem[];
  oilTsp: number;
  oilEstimated: boolean;
  source: "photo" | "search";
  loggedAt: number;
}

/** 1 tsp cooking oil ≈ 4.5 g fat ≈ 40 kcal. */
export const OIL_KCAL_PER_TSP = 40;
export const OIL_FAT_PER_TSP = 4.5;

export function itemTotals(i: PlateItem) {
  const f = i.grams / 100;
  return {
    kcal: i.kcalPer100 * f,
    protein: i.proteinPer100 * f,
    carbs: i.carbsPer100 * f,
    fat: i.fatPer100 * f,
  };
}

export function mealTotals(m: Pick<MealEntry, "items" | "oilTsp">) {
  const t = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  for (const i of m.items) {
    const x = itemTotals(i);
    t.kcal += x.kcal;
    t.protein += x.protein;
    t.carbs += x.carbs;
    t.fat += x.fat;
  }
  t.kcal += m.oilTsp * OIL_KCAL_PER_TSP;
  t.fat += m.oilTsp * OIL_FAT_PER_TSP;
  return t;
}

export function dayTotals(meals: MealEntry[]) {
  return meals.reduce(
    (a, m) => {
      const t = mealTotals(m);
      return {
        kcal: a.kcal + t.kcal,
        protein: a.protein + t.protein,
        carbs: a.carbs + t.carbs,
        fat: a.fat + t.fat,
      };
    },
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  );
}

/** Number of amounts on a meal still marked as AI-estimated. */
export function estimatedCount(m: Pick<MealEntry, "items" | "oilEstimated">) {
  return m.items.filter((i) => i.gramsEstimated).length + (m.oilEstimated ? 1 : 0);
}

export type Activity = "sedentary" | "light" | "moderate" | "very" | "extra";
export const ACTIVITY: Record<Activity, { label: string; mult: number }> = {
  sedentary: { label: "Sedentary", mult: 1.2 },
  light: { label: "Lightly active", mult: 1.375 },
  moderate: { label: "Moderately active", mult: 1.55 },
  very: { label: "Very active", mult: 1.725 },
  extra: { label: "Extra active", mult: 1.9 },
};
export type Goal = "lose_fast" | "lose_slow" | "maintain" | "gain_slow" | "gain_fast";
export const GOALS: Record<Goal, { label: string; adj: number }> = {
  lose_fast: { label: "Lose weight fast", adj: -500 },
  lose_slow: { label: "Lose weight slowly", adj: -250 },
  maintain: { label: "Maintain weight", adj: 0 },
  gain_slow: { label: "Gain muscle slowly", adj: 250 },
  gain_fast: { label: "Gain muscle fast", adj: 500 },
};

export interface Profile {
  name: string;
  sex: "male" | "female";
  age: number;
  weightKg: number;
  heightCm: number;
  activity: Activity;
  goal: Goal;
}

/** Mifflin–St Jeor BMR × activity + goal adjustment, rounded. */
export function dailyCalorieGoal(p: Profile) {
  const bmr = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + (p.sex === "male" ? 5 : -161);
  return Math.round(bmr * ACTIVITY[p.activity].mult + GOALS[p.goal].adj);
}

export function todayKey(d = new Date()) {
  const z = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}
