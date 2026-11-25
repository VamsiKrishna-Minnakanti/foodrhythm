import { describe, expect, it } from "vitest";
import { coachContext } from "./coach";
import type { MealEntry, Profile } from "./nutrition";
const profile: Profile = {
  name: "",
  sex: "male",
  age: 30,
  weightKg: 70,
  heightCm: 172,
  activity: "moderate",
  goal: "maintain",
};
const meal: MealEntry = {
  id: "one",
  date: "2026-11-21",
  mealType: "Lunch",
  title: "Rice",
  items: [
    {
      name: "Rice",
      grams: 200,
      gramsEstimated: true,
      nutritionEstimated: true,
      kcalPer100: 130,
      proteinPer100: 2.7,
      carbsPer100: 28,
      fatPer100: 0.3,
    },
  ],
  oilTsp: 1,
  oilEstimated: true,
  source: "photo",
  loggedAt: 0,
};
describe("nutrition coach context", () => {
  it("uses today's logged meals, not another day's food", () => {
    const context = coachContext(
      [meal, { ...meal, date: "2026-11-20" }],
      profile,
      "2026-11-21",
      500,
    );
    expect(context.totals.kcal).toBe(300);
    expect(context.mealCount).toBe(1);
  });
  it("keeps estimated portions and nutrition visible to the coach", () => {
    const context = coachContext([meal], profile, "2026-11-21", 500);
    expect(context.estimatedAmounts).toBe(2);
    expect(context.estimatedNutrition).toBe(true);
  });
});
