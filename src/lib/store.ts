import { useSyncExternalStore } from "react";
import type { MealEntry, Profile } from "./nutrition";
import type { MealMutation } from "./meal-sync";

// Separate guest and account caches; mutations are retried only for their owner.
const KEY = "fittrack:v1";
interface State {
  meals: MealEntry[];
  profile: Profile;
  water: Record<string, number>;
  pending: Record<string, MealMutation>;
  syncStatus: "local" | "syncing" | "synced" | "error";
}
const DEFAULT: State = {
  meals: [],
  profile: {
    name: "",
    sex: "male",
    age: 30,
    weightKg: 70,
    heightCm: 172,
    activity: "moderate",
    goal: "maintain",
  },
  water: {},
  pending: {},
  syncStatus: "local",
};
let state: State = DEFAULT;
let loaded = false;
let accountId: string | null = null;
const storageKey = () => (accountId ? `${KEY}:account:${accountId}` : KEY);
const subs = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = localStorage.getItem(storageKey());
    if (raw) state = { ...DEFAULT, ...JSON.parse(raw) };
  } catch {
    /* ignore */
  }
}
function set(next: State) {
  state = next;
  localStorage.setItem(storageKey(), JSON.stringify(state));
  subs.forEach((f) => f());
}
function queue(meal: MealEntry | null, id: string) {
  if (!accountId) return state.pending;
  return { ...state.pending, [id]: { id, meal, revision: crypto.randomUUID() } };
}
export const mealSync = {
  subscribe(f: () => void) {
    subs.add(f);
    return () => {
      subs.delete(f);
    };
  },
  owner() {
    return accountId;
  },
  snapshot() {
    load();
    return state;
  },
  switchAccount(id: string | null) {
    if (accountId === id && loaded) return;
    accountId = id;
    state = { ...DEFAULT };
    loaded = false;
    load();
    state = { ...state, syncStatus: id ? "syncing" : "local" };
    subs.forEach((f) => f());
  },
  clearAccount(id: string) {
    try {
      localStorage.removeItem(`${KEY}:account:${id}`);
    } finally {
      if (accountId === id) {
        accountId = null;
        state = { ...DEFAULT };
        loaded = true;
        subs.forEach((f) => f());
      }
    }
  },
  status(status: State["syncStatus"]) {
    if (state.syncStatus !== status) set({ ...state, syncStatus: status });
  },
  acknowledge(id: string, revision: string) {
    if (state.pending[id]?.revision !== revision) return;
    const pending = { ...state.pending };
    delete pending[id];
    set({ ...state, pending });
  },
  merge(meals: MealEntry[]) {
    const byId = new Map(meals.map((meal) => [meal.id, meal]));
    for (const mutation of Object.values(state.pending)) {
      if (mutation.meal) byId.set(mutation.id, mutation.meal);
      else byId.delete(mutation.id);
    }
    set({ ...state, meals: [...byId.values()].sort((a, b) => a.loggedAt - b.loggedAt) });
  },
  guestMeals(): MealEntry[] {
    try {
      return JSON.parse(localStorage.getItem(KEY) ?? "{}").meals ?? [];
    } catch {
      return [];
    }
  },
  importGuest() {
    if (!accountId) return;
    const existing = new Set(state.meals.map((meal) => meal.id));
    for (const meal of this.guestMeals()) if (!existing.has(meal.id)) actions.addMeal(meal);
    // Remove only after ownership is explicitly chosen; queued copies are durable.
    try {
      const guest = JSON.parse(localStorage.getItem(KEY) ?? "{}");
      localStorage.setItem(KEY, JSON.stringify({ ...guest, meals: [] }));
    } catch {
      /* retained */
    }
  },
};

export function useStore() {
  return useSyncExternalStore(
    (f) => {
      load();
      subs.add(f);
      f();
      return () => subs.delete(f);
    },
    () => {
      load();
      return state;
    },
    () => DEFAULT,
  );
}

export const actions = {
  addMeal(m: MealEntry) {
    load();
    set({
      ...state,
      meals: [...state.meals.filter((x) => x.id !== m.id), m],
      pending: queue(m, m.id),
    });
  },
  updateMeal(m: MealEntry) {
    set({
      ...state,
      meals: state.meals.map((x) => (x.id === m.id ? m : x)),
      pending: queue(m, m.id),
    });
  },
  deleteMeal(id: string) {
    set({ ...state, meals: state.meals.filter((x) => x.id !== id), pending: queue(null, id) });
  },
  setProfile(p: State["profile"]) {
    set({ ...state, profile: p });
  },
  addWater(date: string, ml: number) {
    set({
      ...state,
      water: { ...state.water, [date]: Math.max(0, (state.water[date] ?? 0) + ml) },
    });
  },
};
