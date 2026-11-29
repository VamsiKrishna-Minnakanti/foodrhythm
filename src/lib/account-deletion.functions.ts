import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const deleteCloudAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    // The RPC derives the account from the validated bearer token. No account ID
    // is accepted from the caller, and the database deletes all owned data atomically.
    const { error } = await context.supabase.rpc("delete_own_account");
    if (error) {
      console.error("Account deletion failed", error.code);
      throw new Error(
        "We couldn't delete your account. Your local data was not cleared; please try again.",
      );
    }
    return { deleted: true as const };
  });
