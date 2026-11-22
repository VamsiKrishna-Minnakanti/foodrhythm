import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { mealSchema, mutationSchema } from "./meal-sync";
import type { MealEntry } from "./nutrition";
export const loadCloudMeals = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const meals: MealEntry[] = [];
    for (let start = 0; ; start += 1000) {
      const { data, error } = await context.supabase
        .from("meal_logs")
        .select("data")
        .eq("user_id", context.userId)
        .order("id")
        .range(start, start + 999);
      if (error) throw new Error("Couldn't load your saved meals.");
      for (const row of data ?? []) meals.push(mealSchema.parse(row.data));
      if (!data || data.length < 1000) break;
    }
    return meals;
  });
export const saveMealMutation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => mutationSchema.parse(input))
  .handler(async ({ data, context }) => {
    const result = data.meal
      ? await context.supabase
          .from("meal_logs")
          .upsert({ user_id: context.userId, id: data.id, data: data.meal })
      : await context.supabase
          .from("meal_logs")
          .delete()
          .eq("user_id", context.userId)
          .eq("id", data.id);
    if (result.error)
      throw new Error("Meal changes couldn't be synced. They remain saved on this device.");
    return { revision: data.revision };
  });
