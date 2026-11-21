import { Check, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { itemTotals, type PlateItem } from "@/lib/nutrition";

export function AiFoodResult({ food, notes, onChange, onLog }: { food: PlateItem; notes: string; onChange: (food: PlateItem) => void; onLog: () => void }) {
  const totals = itemTotals(food);
  const fields = [["kcalPer100", "Calories"], ["proteinPer100", "Protein (g)"], ["carbsPer100", "Carbs (g)"], ["fatPer100", "Fat (g)"]] as const;
  return <section className="mt-4 space-y-4 border-y border-border py-5">
    <div className="flex items-center gap-2 text-sm font-semibold text-estimate-foreground"><Sparkles className="size-4" />AI food estimate</div>
    <h2 className="text-xl text-foreground">{food.name}</h2>
    <p className="text-sm text-muted-foreground">{notes}</p>
    <label className="flex items-center justify-between gap-2 font-semibold">Portion (g)<input aria-label="AI food grams" type="number" min="1" max="5000" value={food.grams} onChange={(e) => onChange({ ...food, grams: Math.max(1, Math.min(5000, Number(e.target.value) || 1)), gramsEstimated: false })} className="w-24 rounded-md border border-input bg-card p-2 text-right" /></label>
    <p className="text-xs text-estimate-foreground">{food.gramsEstimated ? "Portion estimated" : "Portion confirmed"} · {food.nutritionEstimated ? "Nutrition estimated" : "Nutrition confirmed"}</p>
    <fieldset><legend className="mb-2 text-sm font-semibold">Nutrition per 100 g</legend><div className="grid grid-cols-2 gap-3">{fields.map(([key, label]) => <label key={key} className="text-xs text-muted-foreground">{label}<input aria-label={`${label} per 100 g`} type="number" min="0" max={key === "kcalPer100" ? 1000 : 100} step="0.1" value={food[key]} onChange={(e) => onChange({ ...food, [key]: Math.min(key === "kcalPer100" ? 1000 : 100, Math.max(0, Number(e.target.value) || 0)), nutritionEstimated: true })} className="mt-1 w-full rounded-md border border-input bg-card p-2 text-base text-foreground" /></label>)}</div></fieldset>
    <Button variant="outline" className="w-full" onClick={() => onChange({ ...food, gramsEstimated: false, nutritionEstimated: false })}><Check />Confirm portion & nutrition</Button>
    <div className="flex items-baseline gap-2"><span className="font-display text-3xl">{Math.round(totals.kcal)}</span><span className="text-sm text-muted-foreground">kcal · P {Math.round(totals.protein)}g · C {Math.round(totals.carbs)}g · F {Math.round(totals.fat)}g</span></div>
    <Button className="w-full" onClick={onLog}>Log food</Button>
  </section>;
}