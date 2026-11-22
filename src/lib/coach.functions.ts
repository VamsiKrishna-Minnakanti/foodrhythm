import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { profileSchema } from "./coach";

export const loadCoachHistory = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const messages: { id: string; role: "user" | "assistant"; content: string }[] = [];
    for (let start = 0; ; start += 1000) {
      const { data, error } = await context.supabase
        .from("coach_messages")
        .select("id,role,content")
        .eq("user_id", context.userId)
        .order("created_at")
        .order("id")
        .range(start, start + 999);
      if (error) throw new Error("Couldn't load your conversation.");
      for (const row of data ?? []) {
        if (row.role === "user" || row.role === "assistant")
          messages.push({ id: row.id, role: row.role, content: row.content });
      }
      if (!data || data.length < 1000) break;
    }
    return messages;
  });
export const loadCloudProfile = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("profiles")
      .select("data")
      .eq("id", context.userId)
      .maybeSingle();
    if (error) throw new Error("Couldn't load your saved profile.");
    const parsed = profileSchema.safeParse(data?.data);
    return parsed.success ? parsed.data : null;
  });
export const saveCloudProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => profileSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("profiles").upsert({ id: context.userId, data });
    if (error) throw new Error("Couldn't save your profile. Please try again.");
    return { saved: true };
  });
