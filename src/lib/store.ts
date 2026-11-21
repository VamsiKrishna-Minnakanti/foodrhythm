import { useSyncExternalStore } from "react";
import type { MealEntry, Profile } from "./nutrition";

// Device-local storage, matching the original app's on-device database.
const KEY = "fittrack:v1";
interface State { meals: MealEntry[]; profile: Profile; water: Record<string, number> }
const DEFAULT: State = {
  meals: [],
  profile: { name: "", sex: "male", age: 30, weightKg: 70, heightCm: 172, activity: "moderate", goal: "maintain" },
  water: {},
};
let state: State = DEFAULT;
let loaded = false;
const subs = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try { const raw = localStorage.getItem(KEY); if (raw) state = { ...DEFAULT, ...JSON.parse(raw) }; } catch { /* ignore */ }
}
function set(next: State) {
  state = next;
  localStorage.setItem(KEY, JSON.stringify(state));
  subs.forEach((f) => f());
}

export function useStore() {
  return useSyncExternalStore(
    (f) => { load(); subs.add(f); f(); return () => subs.delete(f); },
    () => { load(); return state; },
    () => DEFAULT,
  );
}

export const actions = {
  addMeal(m: MealEntry) { set({ ...state, meals: [...state.meals, m] }); },
  updateMeal(m: MealEntry) { set({ ...state, meals: state.meals.map((x) => (x.id === m.id ? m : x)) }); },
  deleteMeal(id: string) { set({ ...state, meals: state.meals.filter((x) => x.id !== id) }); },
  setProfile(p: State["profile"]) { set({ ...state, profile: p }); },
  addWater(date: string, ml: number) { set({ ...state, water: { ...state.water, [date]: Math.max(0, (state.water[date] ?? 0) + ml) } }); },
};
