import { createFileRoute, Link } from "@tanstack/react-router";
import { Camera, Sparkles, GlassWater, Plus } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { BrandMark } from "@/components/BrandMark";
import { useStore, actions } from "@/lib/store";
import { dayTotals, mealTotals, estimatedCount, dailyCalorieGoal, todayKey, MEAL_TYPES } from "@/lib/nutrition";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [ { title: "Today — FoodRhythm" }, { name: "description", content: "Your calories, macros, water and meals for today." }, { property: "og:title", content: "Today — FoodRhythm" }, { property: "og:description", content: "Your calories, macros, water and meals for today." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" } ] }),
  component: Today,
});

function Today() {
  const { meals, profile, water } = useStore();
  const day = todayKey();
  const todays = meals.filter((m) => m.date === day);
  const t = dayTotals(todays);
  const goal = dailyCalorieGoal(profile);
  const left = Math.round(goal - t.kcal);
  const pct = Math.min(1, t.kcal / goal);
  const ml = water[day] ?? 0;
  return (
    <AppShell>
      <section className="bg-hero -mx-5 rounded-b-[2rem] px-5 pt-8 pb-6 text-primary-foreground">
        <BrandMark className="mb-3" />
        <p className="text-xs font-semibold uppercase tracking-widest opacity-80">{new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" })}</p>
        <h1 className="text-3xl font-semibold">{profile.name ? `Hi, ${profile.name}` : "Today"}</h1>
        <div className="mt-5 flex items-center gap-5">
          <div className="relative h-32 w-32 shrink-0">
            <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
              <circle cx="50" cy="50" r="42" fill="none" stroke="currentColor" strokeOpacity="0.2" strokeWidth="9" />
              <circle cx="50" cy="50" r="42" fill="none" stroke="var(--accent)" strokeWidth="9" strokeLinecap="round" strokeDasharray={`${pct * 264} 264`} />
            </svg>
            <div className="absolute inset-0 grid place-items-center text-center">
              <div><p className="font-display text-3xl font-semibold">{Math.abs(left)}</p><p className="text-[11px] opacity-80">{left >= 0 ? "kcal left" : "kcal over"}</p></div>
            </div>
          </div>
          <dl className="grid flex-1 grid-cols-1 gap-2 text-sm">
            <div className="flex justify-between"><dt className="opacity-80">Eaten</dt><dd className="font-bold">{Math.round(t.kcal)}</dd></div>
            <div className="flex justify-between"><dt className="opacity-80">Goal</dt><dd className="font-bold">{goal}</dd></div>
            <div className="flex justify-between"><dt className="opacity-80">Protein</dt><dd className="font-bold">{Math.round(t.protein)} g</dd></div>
            <div className="flex justify-between"><dt className="opacity-80">Carbs</dt><dd className="font-bold">{Math.round(t.carbs)} g</dd></div>
            <div className="flex justify-between"><dt className="opacity-80">Fat</dt><dd className="font-bold">{Math.round(t.fat)} g</dd></div>
          </dl>
        </div>
      </section>

      <Link to="/log" className="card-surface mt-5 flex items-center gap-4 p-4">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-accent text-accent-foreground"><Camera className="h-6 w-6" /></span>
        <div><p className="font-bold text-foreground">Snap your plate</p><p className="text-sm text-muted-foreground">AI fills in foods and portions — you confirm.</p></div>
      </Link>

      <div className="card-surface mt-3 flex items-center gap-3 p-4">
        <GlassWater className="h-5 w-5 text-chart-4" />
        <div className="flex-1"><p className="font-bold text-foreground">Water</p><p className="text-sm text-muted-foreground">{ml} / 2000 ml</p></div>
        <button type="button" onClick={() => actions.addWater(day, -250)} className="rounded-full bg-muted px-3 py-1.5 text-sm font-bold text-foreground">−</button>
        <button type="button" onClick={() => actions.addWater(day, 250)} className="rounded-full bg-primary px-3 py-1.5 text-sm font-bold text-primary-foreground">+250</button>
      </div>

      {MEAL_TYPES.map((mt) => {
        const list = todays.filter((m) => m.mealType === mt);
        return (
          <section key={mt} className="mt-6">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-xl font-semibold text-foreground">{mt}</h2>
              <Link to="/search" search={{ meal: mt }} aria-label={`Add to ${mt}`} className="grid h-8 w-8 place-items-center rounded-full bg-muted text-foreground"><Plus className="h-4 w-4" /></Link>
            </div>
            {list.length === 0 ? <p className="text-sm text-muted-foreground">Nothing logged yet.</p> : (
              <ul className="space-y-2">
                {list.map((m) => { const n = estimatedCount(m); return (
                  <li key={m.id}><Link to="/meal/$id" params={{ id: m.id }} className="card-surface flex items-center justify-between p-3">
                    <div className="min-w-0"><p className="truncate font-bold text-foreground">{m.title}</p>
                      <p className="truncate text-xs text-muted-foreground">{m.items.map((i) => `${i.name} ${i.grams}g`).join(" · ")}{m.oilTsp ? ` · oil ${m.oilTsp} tsp` : ""}</p>
                      {n > 0 && <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-estimate-foreground"><Sparkles className="h-3 w-3" />{n} amount{n > 1 ? "s" : ""} still estimated</p>}
                      {m.items.some((item) => item.nutritionEstimated) && <p className="text-[11px] font-bold text-estimate-foreground">AI-estimated nutrition</p>}
                    </div>
                    <p className="ml-3 shrink-0 font-display text-lg font-semibold text-foreground">{Math.round(mealTotals(m).kcal)}</p>
                  </Link></li>); })}
              </ul>
            )}
          </section>
        );
      })}
    </AppShell>
  );
}
