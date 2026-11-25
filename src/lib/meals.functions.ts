import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { mutationSchema } from "./meal-sync";
export const loadCloudMeals = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { listMeals } = await import("./account-data.server");
    return listMeals(context.supabase, context.userId);
  });
export const saveMealMutation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => mutationSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { applyMealMutation } = await import("./account-data.server");
    return applyMealMutation(context.supabase, context.userId, data);
  });
