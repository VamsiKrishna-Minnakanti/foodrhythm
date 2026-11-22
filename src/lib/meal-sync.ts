import { z } from "zod";
export const mealSchema = z.object({
  id: z.string().min(1).max(100),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  mealType: z.enum(["Breakfast", "Lunch", "Dinner", "Snack"]),
  title: z.string().max(300),
  items: z
    .array(
      z
        .object({
          name: z.string().max(300),
          grams: z.number().nonnegative(),
          gramsEstimated: z.boolean(),
          nutritionEstimated: z.boolean().optional(),
          kcalPer100: z.number().nonnegative(),
          proteinPer100: z.number().nonnegative(),
          carbsPer100: z.number().nonnegative(),
          fatPer100: z.number().nonnegative(),
        })
        .transform(({ nutritionEstimated, ...item }) =>
          nutritionEstimated === undefined ? item : { ...item, nutritionEstimated },
        ),
    )
    .max(100),
  oilTsp: z.number().nonnegative(),
  oilEstimated: z.boolean(),
  source: z.enum(["photo", "search"]),
  loggedAt: z.number().nonnegative(),
});
export const mutationSchema = z
  .object({ id: z.string().min(1).max(100), meal: mealSchema.nullable(), revision: z.string() })
  .refine((value) => !value.meal || value.id === value.meal.id, "Meal ID mismatch");
export type MealMutation = z.infer<typeof mutationSchema>;
