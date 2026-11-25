import { describe, expect, it } from "vitest";
import { parseFoodEstimate } from "./food-estimate";
import { itemTotals } from "./nutrition";

const input = {
  name: "Sambar",
  grams: 150,
  kcalPer100: 60,
  proteinPer100: 3,
  carbsPer100: 8,
  fatPer100: 1.2,
  notes: "Recipe varies.",
};
describe("AI food estimates", () => {
  it("marks both the guessed portion and nutrition until confirmed", () => {
    const { food } = parseFoodEstimate(input);
    expect(food.gramsEstimated).toBe(true);
    expect(food.nutritionEstimated).toBe(true);
  });
  it("recalculates calories when an estimated portion is corrected", () => {
    const { food } = parseFoodEstimate(input);
    expect(itemTotals({ ...food, grams: 200 }).kcal).toBe(120);
  });
  it("rejects invalid nutrition rather than silently storing it", () => {
    expect(() => parseFoodEstimate({ ...input, kcalPer100: -20 })).toThrow();
  });
});
