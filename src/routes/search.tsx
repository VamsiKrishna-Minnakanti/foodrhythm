import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Search as SearchIcon, Plus, Loader2, ScanBarcode, Sparkles } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { AiFoodResult } from "@/components/AiFoodResult";
import { estimateFoodByName } from "@/lib/food-ai.functions";
import type { PlateItem } from "@/lib/nutrition";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { HOME_FOODS, searchOpenFoodFacts } from "@/lib/foods";
import { MEAL_TYPES, todayKey, type MealType } from "@/lib/nutrition";
import { actions } from "@/lib/store";
import { defaultMealType } from "@/lib/image";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/search")({
  validateSearch: (s: Record<string, unknown>): { meal?: MealType } => (MEAL_TYPES.includes(s["meal"] as MealType) ? { meal: s["meal"] as MealType } : {}),
  head: () => ({ meta: [ { title: "Search foods — FoodRhythm" }, { name: "description", content: "Search home dishes and millions of packaged foods to log calories." }, { property: "og:title", content: "Search foods — FoodRhythm" }, { property: "og:description", content: "Search home dishes and millions of packaged foods to log calories." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" } ] }),
  component: SearchPage,
});

function SearchPage() {
  const { meal } = Route.useSearch();
  const navigate = useNavigate();
  const [mealType, setMealType] = useState<MealType>(meal ?? (defaultMealType() as MealType));
  const [q, setQ] = useState("");
  const estimate = useServerFn(estimateFoodByName);
  const [aiFood, setAiFood] = useState<PlateItem | null>(null);
  const [aiNotes, setAiNotes] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState("");
  async function generateFood() {
    setAiBusy(true); setAiError(""); setAiFood(null);
    try { const result = await estimate({ data: { query: q.trim() } }); setAiFood(result.food); setAiNotes(result.notes); }
    catch (error) { setAiError(error instanceof Error ? error.message : "AI food search is unavailable."); }
    finally { setAiBusy(false); }
  }
  const [term, setTerm] = useState("");
  const [grams, setGrams] = useState<Record<string, number>>({});
  const off = useQuery({ queryKey: ["off", term], queryFn: () => searchOpenFoodFacts(term), enabled: term.length > 1, staleTime: 60_000 });
  const local = HOME_FOODS.filter((f) => !q || f.name.toLowerCase().includes(q.toLowerCase()));
  const results = [...local, ...(off.data ?? [])];

  return (
    <AppShell title="Add food" subtitle="Search">
      <form onSubmit={(e) => { e.preventDefault(); setTerm(q.trim()); }} className="flex items-center gap-2 rounded-2xl border border-input bg-card px-4 py-3">
        <SearchIcon className="h-5 w-5 text-muted-foreground" />
        <input aria-label="Search foods" maxLength={300} value={q} onChange={(e) => { setQ(e.target.value); setAiFood(null); setAiError(""); }} placeholder="Sambar, oats, Amul butter…" className="min-w-0 flex-1 bg-transparent text-foreground outline-none" disabled={aiBusy} />
        {off.isFetching && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
      </form>
      <Button variant="outline" disabled={q.trim().length < 2 || aiBusy} onClick={generateFood} className="mt-3 h-12 w-full border-primary/30 bg-secondary text-primary">{aiBusy ? <Loader2 className="animate-spin" /> : <Sparkles />}{aiBusy ? "Estimating food…" : "Generate this food with AI"}</Button>
      {aiError && <p role="alert" className="mt-3 text-sm text-destructive">{aiError}</p>}
      <Link to="/scan" className="mt-3 flex items-center justify-center gap-2 rounded-2xl bg-secondary py-3 font-semibold text-secondary-foreground"><ScanBarcode className="h-5 w-5" />Scan a barcode</Link>
      <div className="mt-3 flex gap-2 overflow-x-auto">
        {MEAL_TYPES.map((t) => <button key={t} type="button" onClick={() => setMealType(t)} className={cn("rounded-full px-4 py-1.5 text-sm font-semibold", mealType === t ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>{t}</button>)}
      </div>
      {aiFood && <AiFoodResult food={aiFood} notes={aiNotes} onChange={setAiFood} onLog={() => { actions.addMeal({ id: crypto.randomUUID(), loggedAt: Date.now(), date: todayKey(), mealType, title: aiFood.name, items: [aiFood], oilTsp: 0, oilEstimated: false, source: "search" }); toast.success(`Added to ${mealType}`); void navigate({ to: "/" }); }} />}
      <p className="mt-3 text-xs text-muted-foreground">Press enter to also search packaged foods (Open Food Facts).</p>
      {off.isError && <p className="mt-2 text-sm text-destructive">Packaged food search is unavailable right now.</p>}
      <ul className="mt-3 space-y-2">
        {results.map((f, i) => { const key = f.name + i; const g = grams[key] ?? f.grams; return (
          <li key={key} className="card-surface flex items-center gap-3 p-3">
            <div className="min-w-0 flex-1"><p className="truncate font-bold text-foreground">{f.name}</p><p className="text-xs text-muted-foreground">{Math.round((f.kcalPer100 * g) / 100)} kcal · {f.kcalPer100}/100 g</p></div>
            <label className="flex items-baseline gap-0.5 rounded-full bg-muted px-3 py-1"><input aria-label={`${f.name} grams`} inputMode="numeric" value={g} onChange={(e) => setGrams({ ...grams, [key]: Math.max(0, parseInt(e.target.value) || 0) })} className="w-10 bg-transparent text-right font-bold text-foreground outline-none" /><span className="text-xs text-muted-foreground">g</span></label>
            <button type="button" aria-label={`Add ${f.name}`} onClick={() => { actions.addMeal({ id: crypto.randomUUID(), loggedAt: Date.now(), date: todayKey(), mealType, title: f.name, items: [{ ...f, grams: g, gramsEstimated: false }], oilTsp: 0, oilEstimated: false, source: "search" }); toast.success(`Added to ${mealType}`); navigate({ to: "/" }); }} className="grid h-9 w-9 place-items-center rounded-full bg-primary text-primary-foreground"><Plus className="h-4 w-4" /></button>
          </li>); })}
      </ul>
    </AppShell>
  );
}
