import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { mealSchema, type MealMutation } from "./meal-sync";
import { profileSchema } from "./coach";
import type { MealEntry } from "./nutrition";

// Shared owner-scoped data access. `client` must be a user-scoped (RLS) client and
// `userId` must come from the validated session, never from caller input.
export type UserClient = SupabaseClient<Database>;
export class DataError extends Error {}

export async function listMeals(client: UserClient, userId: string) {
  const meals: MealEntry[] = [];
  for (let start = 0; ; start += 1000) {
    const { data, error } = await client
      .from("meal_logs")
      .select("data")
      .eq("user_id", userId)
      .order("id")
      .range(start, start + 999);
    if (error) throw new DataError("Couldn't load your saved meals.");
    for (const row of data ?? []) meals.push(mealSchema.parse(row.data));
    if (!data || data.length < 1000) break;
  }
  return meals;
}

export async function applyMealMutation(client: UserClient, userId: string, m: MealMutation) {
  const result = m.meal
    ? await client.from("meal_logs").upsert({ user_id: userId, id: m.id, data: m.meal })
    : await client.from("meal_logs").delete().eq("user_id", userId).eq("id", m.id);
  if (result.error)
    throw new DataError("Meal changes couldn't be synced. They remain saved on this device.");
  return { revision: m.revision };
}

export async function listCoachMessages(client: UserClient, userId: string) {
  const messages: { id: string; role: "user" | "assistant"; content: string }[] = [];
  for (let start = 0; ; start += 1000) {
    const { data, error } = await client
      .from("coach_messages")
      .select("id,role,content")
      .eq("user_id", userId)
      .order("created_at")
      .order("id")
      .range(start, start + 999);
    if (error) throw new DataError("Couldn't load your conversation.");
    for (const row of data ?? [])
      if (row.role === "user" || row.role === "assistant")
        messages.push({ id: row.id, role: row.role, content: row.content });
    if (!data || data.length < 1000) break;
  }
  return messages;
}

export async function readProfile(client: UserClient, userId: string) {
  const { data, error } = await client
    .from("profiles")
    .select("data")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw new DataError("Couldn't load your saved profile.");
  const parsed = profileSchema.safeParse(data?.data);
  return parsed.success ? parsed.data : null;
}

export async function writeProfile(client: UserClient, userId: string, profile: unknown) {
  const data = profileSchema.parse(profile);
  const { error } = await client.from("profiles").upsert({ id: userId, data });
  if (error) throw new DataError("Couldn't save your profile. Please try again.");
  return { saved: true as const };
}
