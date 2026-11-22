import { z } from "zod";
import {
  dayTotals,
  estimatedCount,
  dailyCalorieGoal,
  type MealEntry,
  type Profile,
} from "./nutrition";

export const profileSchema = z.object({
  name: z.string().max(100),
  sex: z.enum(["male", "female"]),
  age: z.number().min(1).max(120),
  weightKg: z.number().min(1).max(500),
  heightCm: z.number().min(30).max(260),
  activity: z.enum(["sedentary", "light", "moderate", "very", "extra"]),
  goal: z.enum(["lose_fast", "lose_slow", "maintain", "gain_slow", "gain_fast"]),
});
export function coachContext(meals: MealEntry[], profile: Profile, date: string, waterMl: number) {
  const today = meals.filter((meal) => meal.date === date);
  return {
    date,
    totals: dayTotals(today),
    calorieGoal: dailyCalorieGoal(profile),
    goal: profile.goal,
    waterMl,
    mealCount: today.length,
    estimatedAmounts: today.reduce((n, meal) => n + estimatedCount(meal), 0),
    estimatedNutrition: today.some((meal) => meal.items.some((item) => item.nutritionEstimated)),
    foods: today.flatMap((meal) =>
      meal.items.map((item) => ({ name: item.name, grams: item.grams })),
    ),
  };
}
export const coachEventSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("delta"), text: z.string() }),
  z.object({ type: z.literal("done") }),
  z.object({ type: z.literal("error"), message: z.string() }),
]);
