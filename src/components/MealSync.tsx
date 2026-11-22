import { useEffect } from "react";
import { useServerFn } from "@tanstack/react-start";
import { loadCloudMeals, saveMealMutation } from "@/lib/meals.functions";
import { mealSync } from "@/lib/store";
import { supabase } from "@/integrations/supabase/client";
export function MealSync({ userId }: { userId: string }) {
  const load = useServerFn(loadCloudMeals);
  const save = useServerFn(saveMealMutation);
  useEffect(() => {
    let active = true;
    let running = false;
    let again = false;
    async function sync() {
      if (!active || mealSync.owner() !== userId) return;
      if (running) {
        again = true;
        return;
      }
      running = true;
      try {
        mealSync.status("syncing");
        do {
          again = false;
          for (const change of Object.values(mealSync.snapshot().pending)) {
            if (!active || mealSync.owner() !== userId) return;
            await save({ data: change });
            if (!active || mealSync.owner() !== userId) return;
            mealSync.acknowledge(change.id, change.revision);
          }
          const meals = await load();
          if (!active || mealSync.owner() !== userId) return;
          mealSync.merge(meals);
        } while (again || Object.keys(mealSync.snapshot().pending).length);
        mealSync.status("synced");
      } catch {
        if (active && mealSync.owner() === userId) mealSync.status("error");
      } finally {
        running = false;
      }
    }
    const unsubscribe = mealSync.subscribe(() => {
      if (Object.keys(mealSync.snapshot().pending).length && !running) void sync();
    });
    const wake = () => {
      void sync();
    };
    window.addEventListener("online", wake);
    window.addEventListener("focus", wake);
    window.addEventListener("fittrack-sync", wake);
    const channel = supabase
      .channel(`meals-${userId}-${crypto.randomUUID()}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "meal_logs" }, wake)
      .subscribe();
    void sync();
    return () => {
      active = false;
      unsubscribe();
      window.removeEventListener("online", wake);
      window.removeEventListener("focus", wake);
      window.removeEventListener("fittrack-sync", wake);
      void supabase.removeChannel(channel);
    };
  }, [userId, load, save]);
  return null;
}
