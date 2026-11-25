import { describe, it, expect } from "vitest";
import { mealTotals, estimatedCount, dailyCalorieGoal, type PlateItem } from "./nutrition";

const rice: PlateItem = {
  name: "Rice",
  grams: 200,
  gramsEstimated: true,
  kcalPer100: 130,
  proteinPer100: 2.7,
  carbsPer100: 28,
  fatPer100: 0.3,
};

describe("nutrition", () => {
  it("each teaspoon of cooking oil adds 40 kcal", () => {
    expect(mealTotals({ items: [rice], oilTsp: 0 }).kcal).toBe(260);
    expect(mealTotals({ items: [rice], oilTsp: 2 }).kcal).toBe(340);
  });
  it("correcting a portion recomputes calories from per-100g values", () => {
    expect(mealTotals({ items: [{ ...rice, grams: 150 }], oilTsp: 0 }).kcal).toBe(195);
  });
  it("counts amounts still marked as estimated, including oil", () => {
    expect(
      estimatedCount({ items: [rice, { ...rice, gramsEstimated: false }], oilEstimated: true }),
    ).toBe(2);
  });
  it("calorie goal uses Mifflin-St Jeor with activity and goal", () => {
    // 10*70 + 6.25*175 - 5*30 + 5 = 1648.75; *1.55 = 2555.56; -250 = 2306
    expect(
      dailyCalorieGoal({
        name: "",
        sex: "male",
        age: 30,
        weightKg: 70,
        heightCm: 175,
        activity: "moderate",
        goal: "lose_slow",
      }),
    ).toBe(2306);
  });
});
