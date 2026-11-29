import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { useStore, actions, mealSync } from "@/lib/store";
import {
  ACTIVITY,
  GOALS,
  dailyCalorieGoal,
  type Activity,
  type Goal,
  type Profile,
} from "@/lib/nutrition";
import { useAccount } from "@/components/AccountProvider";
import { useServerFn } from "@tanstack/react-start";
import { saveCloudProfile } from "@/lib/coach.functions";
import { Button } from "@/components/ui/button";
import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { DeleteAccount } from "@/components/DeleteAccount";

export const Route = createFileRoute("/profile")({
  head: () => ({
    meta: [
      { title: "Profile — FoodRhythm" },
      {
        name: "description",
        content: "Set your body stats and goal to get a personal daily calorie target.",
      },
      { property: "og:title", content: "Profile — FoodRhythm" },
      {
        property: "og:description",
        content: "Set your body stats and goal to get a personal daily calorie target.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ProfilePage,
});

const field =
  "w-full rounded-2xl border border-input bg-card px-4 py-3 text-foreground outline-none focus:ring-2 focus:ring-ring";
function ProfilePage() {
  const { profile, syncStatus } = useStore();
  const { user } = useAccount();
  const saveProfile = useServerFn(saveCloudProfile);
  const [saving, setSaving] = useState(false);
  const [guestCount, setGuestCount] = useState(0);
  useEffect(() => {
    setGuestCount(mealSync.guestMeals().length);
  }, [user?.id]);
  const set = (p: Partial<Profile>) => actions.setProfile({ ...profile, ...p });
  const num = (k: "age" | "weightKg" | "heightCm", label: string) => (
    <label className="block">
      <span className="text-sm font-semibold text-muted-foreground">{label}</span>
      <input
        inputMode="decimal"
        value={profile[k]}
        onChange={(e) => set({ [k]: parseFloat(e.target.value) || 0 })}
        className={field}
      />
    </label>
  );
  return (
    <AppShell title="Your profile" subtitle="Goals">
      {user && (
        <section className="mb-5 space-y-2 border-b border-border pb-4">
          <h2 className="font-semibold">Private meal sync</h2>
          <p role="status" className="text-sm text-muted-foreground">
            {syncStatus === "synced"
              ? "Meals synced to your account"
              : syncStatus === "error"
                ? "Sync paused. Your changes are saved on this device."
                : "Syncing your meals…"}
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.dispatchEvent(new Event("fittrack-sync"))}
          >
            Sync now
          </Button>
          {guestCount > 0 && (
            <Button
              variant="outline"
              className="w-full"
              onClick={() => {
                mealSync.importGuest();
                setGuestCount(0);
                toast.success("Device meals added to your account");
              }}
            >
              Add existing device meals to my account
            </Button>
          )}
        </section>
      )}
      <div className="bg-hero mb-5 rounded-3xl p-5 text-primary-foreground">
        <p className="text-sm opacity-80">Daily calorie goal</p>
        <p className="font-display text-4xl font-semibold">{dailyCalorieGoal(profile)} kcal</p>
      </div>
      <div className="space-y-3">
        <label className="block">
          <span className="text-sm font-semibold text-muted-foreground">Name</span>
          <input
            value={profile.name}
            onChange={(e) => set({ name: e.target.value })}
            className={field}
          />
        </label>
        <label className="block">
          <span className="text-sm font-semibold text-muted-foreground">Sex</span>
          <select
            value={profile.sex}
            onChange={(e) => set({ sex: e.target.value as Profile["sex"] })}
            className={field}
          >
            <option value="male">Male</option>
            <option value="female">Female</option>
          </select>
        </label>
        <div className="grid grid-cols-3 gap-2">
          {num("age", "Age")}
          {num("weightKg", "Weight kg")}
          {num("heightCm", "Height cm")}
        </div>
        <label className="block">
          <span className="text-sm font-semibold text-muted-foreground">Activity</span>
          <select
            value={profile.activity}
            onChange={(e) => set({ activity: e.target.value as Activity })}
            className={field}
          >
            {Object.entries(ACTIVITY).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="text-sm font-semibold text-muted-foreground">Goal</span>
          <select
            value={profile.goal}
            onChange={(e) => set({ goal: e.target.value as Goal })}
            className={field}
          >
            {Object.entries(GOALS).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {user ? (
        <Button
          className="mt-4 w-full"
          disabled={saving}
          onClick={async () => {
            setSaving(true);
            try {
              await saveProfile({ data: profile });
              toast.success("Profile saved across devices");
            } catch (error) {
              toast.error(error instanceof Error ? error.message : "Couldn't save profile");
            } finally {
              setSaving(false);
            }
          }}
        >
          {saving ? "Saving…" : "Save profile across devices"}
        </Button>
      ) : (
        <Button asChild variant="outline" className="mt-4 w-full">
          <Link to="/coach">Sign in to sync your profile</Link>
        </Button>
      )}
      <section className="mt-8 space-y-3 border-t border-border pt-6">
        <h2 className="font-semibold">Privacy & Account</h2>
        <p className="text-sm text-muted-foreground">
          Learn how FoodRhythm handles your information or permanently delete your account.
        </p>
        <Button asChild variant="outline" className="w-full justify-start">
          <Link to="/privacy">Privacy Policy</Link>
        </Button>
        {user && <DeleteAccount />}
      </section>
    </AppShell>
  );
}
