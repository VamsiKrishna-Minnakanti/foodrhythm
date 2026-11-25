import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { profileSchema } from "./coach";

export const loadCoachHistory = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { listCoachMessages } = await import("./account-data.server");
    return listCoachMessages(context.supabase, context.userId);
  });
export const loadCloudProfile = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { readProfile } = await import("./account-data.server");
    return readProfile(context.supabase, context.userId);
  });
export const saveCloudProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => profileSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { writeProfile } = await import("./account-data.server");
    return writeProfile(context.supabase, context.userId, data);
  });
