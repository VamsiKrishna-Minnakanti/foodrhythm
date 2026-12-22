import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { loadCloudProfile } from "@/lib/coach.functions";
import { actions, mealSync } from "@/lib/store";
import { MealSync } from "./MealSync";
import { clearMobileGoogleAttempt, listenForMobileGoogleSignIn } from "@/lib/mobile-google";
import { toast } from "sonner";

const AccountContext = createContext<{ user: User | null; ready: boolean }>({
  user: null,
  ready: false,
});
export const useAccount = () => useContext(AccountContext);
export function AccountProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const loadProfile = useServerFn(loadCloudProfile);
  const queryClient = useQueryClient();
  const router = useRouter();
  useEffect(() => {
    let active = true;
    void supabase.auth.getUser().then(({ data }) => {
      if (active) {
        mealSync.switchAccount(data.user?.id ?? null);
        setUser(data.user);
        setReady(true);
      }
    });
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (!["SIGNED_IN", "SIGNED_OUT", "USER_UPDATED", "PASSWORD_RECOVERY"].includes(event)) return;
      mealSync.switchAccount(session?.user.id ?? null);
      setUser(session?.user ?? null);
      setReady(true);
      if (event === "SIGNED_OUT") {
        clearMobileGoogleAttempt();
        queryClient.clear();
      } else void queryClient.invalidateQueries();
      void router.invalidate();
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, [queryClient, router]);
  useEffect(
    () =>
      listenForMobileGoogleSignIn(
        () => void router.navigate({ to: "/coach", replace: true }),
        () => toast.error("Couldn't finish Google sign-in. Please try again."),
      ),
    [router],
  );
  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    void loadProfile()
      .then((profile) => {
        if (active && profile) actions.setProfile(profile);
      })
      .catch(() => {
        if (active) toast.error("Your saved profile couldn't be loaded.");
      });
    return () => {
      active = false;
    };
  }, [user?.id, loadProfile]);
  return (
    <AccountContext.Provider value={{ user, ready }}>
      {user && <MealSync key={user.id} userId={user.id} />}
      {children}
    </AccountContext.Provider>
  );
}
