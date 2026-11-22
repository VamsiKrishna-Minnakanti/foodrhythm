import { beforeEach, describe, expect, it, vi } from "vitest";
import { mealSchema } from "./meal-sync";
const meal = {
  id: "meal-one",
  date: "2026-11-22",
  mealType: "Lunch" as const,
  title: "Rice and sambar",
  items: [
    {
      name: "Rice",
      grams: 200,
      gramsEstimated: true,
      nutritionEstimated: true,
      kcalPer100: 130,
      proteinPer100: 2,
      carbsPer100: 28,
      fatPer100: 1,
    },
  ],
  oilTsp: 2,
  oilEstimated: true,
  source: "photo" as const,
  loggedAt: 1,
};
beforeEach(() => {
  localStorage.clear();
  vi.resetModules();
});
describe("private meal sync", () => {
  it("preserves portions, oil and estimate markers", () => {
    expect(mealSchema.parse(meal)).toEqual(meal);
  });
  it("never exposes account meals to another account or signed-out view", async () => {
    const { mealSync, actions } = await import("./store");
    mealSync.switchAccount("owner-a");
    actions.addMeal(meal);
    mealSync.switchAccount("owner-b");
    expect(mealSync.snapshot().meals).toEqual([]);
    expect(mealSync.snapshot().pending).toEqual({});
    mealSync.switchAccount(null);
    expect(mealSync.snapshot().meals).toEqual([]);
    mealSync.switchAccount("owner-a");
    expect(mealSync.snapshot().meals).toEqual([meal]);
  });
  it("retains edits and deletions for sync without stale acknowledgements losing edits", async () => {
    const { mealSync, actions } = await import("./store");
    mealSync.switchAccount("owner-a");
    actions.addMeal(meal);
    const first = mealSync.snapshot().pending[meal.id];
    if (!first) throw new Error("Missing queued meal");
    actions.updateMeal({ ...meal, oilTsp: 3 });
    mealSync.acknowledge(meal.id, first.revision);
    expect(mealSync.snapshot().pending[meal.id]?.meal?.oilTsp).toBe(3);
    actions.deleteMeal(meal.id);
    mealSync.merge([meal]);
    expect(mealSync.snapshot().meals).toEqual([]);
    expect(mealSync.snapshot().pending[meal.id]?.meal).toBeNull();
  });
  it("imports guest meals only after explicit ownership choice", async () => {
    const { mealSync, actions } = await import("./store");
    actions.addMeal(meal);
    mealSync.switchAccount("owner-a");
    expect(mealSync.snapshot().meals).toEqual([]);
    mealSync.importGuest();
    expect(mealSync.snapshot().meals).toEqual([meal]);
    mealSync.switchAccount("owner-b");
    expect(mealSync.guestMeals()).toEqual([]);
  });
});
