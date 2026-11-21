import { Minus, Plus, Sparkles, Check, Trash2, Droplet } from "lucide-react";
import { itemTotals, mealTotals, estimatedCount, MEAL_TYPES, OIL_KCAL_PER_TSP, type MealEntry, type PlateItem } from "@/lib/nutrition";
import { cn } from "@/lib/utils";

export type Draft = Omit<MealEntry, "id" | "loggedAt">;

function Stepper({ value, onChange, step, unit, estimated, label }: { value: number; onChange: (v: number) => void; step: number; unit: string; estimated: boolean; label: string }) {
  return (
    <div className={cn("flex items-center gap-1 rounded-full p-1", estimated ? "estimated-field" : "border border-border bg-muted")}>
      <button type="button" aria-label={`Less ${label}`} onClick={() => onChange(Math.max(0, +(value - step).toFixed(1)))} className="grid h-8 w-8 place-items-center rounded-full bg-card text-foreground"><Minus className="h-4 w-4" /></button>
      <label className="flex items-baseline gap-0.5">
        <input aria-label={`${label} amount`} inputMode="decimal" value={value} onChange={(e) => { const n = parseFloat(e.target.value); onChange(isNaN(n) ? 0 : Math.max(0, n)); }} className="w-12 bg-transparent text-center text-base font-bold text-foreground outline-none" />
        <span className="text-xs text-muted-foreground">{unit}</span>
      </label>
      <button type="button" aria-label={`More ${label}`} onClick={() => onChange(+(value + step).toFixed(1))} className="grid h-8 w-8 place-items-center rounded-full bg-card text-foreground"><Plus className="h-4 w-4" /></button>
    </div>
  );
}

export function EstimateBadge({ estimated, onConfirm }: { estimated: boolean; onConfirm?: () => void }) {
  return estimated ? (
    <button type="button" onClick={onConfirm} className="inline-flex items-center gap-1 rounded-full bg-estimate-soft px-2 py-0.5 text-[11px] font-bold text-estimate-foreground">
      <Sparkles className="h-3 w-3" /> AI estimate · tap to confirm
    </button>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-[11px] font-bold text-confirmed"><Check className="h-3 w-3" /> Confirmed</span>
  );
}

export function MealEditor({ draft, onChange }: { draft: Draft; onChange: (d: Draft) => void }) {
  const totals = mealTotals(draft);
  const pending = estimatedCount(draft);
  const setItem = (idx: number, patch: Partial<PlateItem>) => onChange({ ...draft, items: draft.items.map((it, i) => (i === idx ? { ...it, ...patch } : it)) });

  return (
    <div className="space-y-4">
      <input aria-label="Meal name" value={draft.title} onChange={(e) => onChange({ ...draft, title: e.target.value })} className="w-full bg-transparent font-display text-2xl font-semibold text-foreground outline-none" />
      <div className="flex gap-2 overflow-x-auto">
        {MEAL_TYPES.map((t) => (
          <button key={t} type="button" onClick={() => onChange({ ...draft, mealType: t })} className={cn("rounded-full px-4 py-1.5 text-sm font-semibold", draft.mealType === t ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>{t}</button>
        ))}
      </div>

      <div className="card-surface flex items-center justify-between p-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Total</p>
          <p className="font-display text-4xl font-semibold text-foreground">{Math.round(totals.kcal)}<span className="ml-1 text-base text-muted-foreground">kcal</span></p>
          <p className="text-xs text-muted-foreground">P {Math.round(totals.protein)}g · C {Math.round(totals.carbs)}g · F {Math.round(totals.fat)}g</p>
        </div>
        {pending > 0 ? (
          <button type="button" onClick={() => onChange({ ...draft, oilEstimated: false, items: draft.items.map((i) => ({ ...i, gramsEstimated: false })) })} className="rounded-2xl bg-estimate-soft px-3 py-2 text-right text-xs font-bold text-estimate-foreground">
            {pending} estimated<br /><span className="underline">Confirm all</span>
          </button>
        ) : (
          <span className="rounded-2xl bg-secondary px-3 py-2 text-xs font-bold text-confirmed">All amounts<br />confirmed</span>
        )}
      </div>

      <ul className="space-y-3">
        {draft.items.map((it, idx) => {
          const t = itemTotals(it);
          return (
            <li key={idx} className="card-surface space-y-3 p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <input aria-label="Food name" value={it.name} onChange={(e) => setItem(idx, { name: e.target.value })} className="w-full bg-transparent text-base font-bold text-foreground outline-none" />
                  <p className="text-xs text-muted-foreground">{Math.round(t.kcal)} kcal · {it.kcalPer100} kcal per 100 g</p>
                  {it.nutritionEstimated && <p className="text-xs font-bold text-estimate-foreground">AI-estimated nutrition</p>}
                </div>
                <button type="button" aria-label={`Remove ${it.name}`} onClick={() => onChange({ ...draft, items: draft.items.filter((_, i) => i !== idx) })} className="text-muted-foreground"><Trash2 className="h-4 w-4" /></button>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Stepper label={it.name} value={it.grams} step={25} unit="g" estimated={it.gramsEstimated} onChange={(v) => setItem(idx, { grams: v, gramsEstimated: false })} />
                <EstimateBadge estimated={it.gramsEstimated} onConfirm={() => setItem(idx, { gramsEstimated: false })} />
              </div>
            </li>
          );
        })}
      </ul>

      <div className="card-surface space-y-3 p-4">
        <div className="flex items-center gap-2">
          <Droplet className="h-4 w-4 text-estimate" />
          <p className="font-bold text-foreground">Cooking oil / ghee</p>
          <span className="ml-auto text-xs text-muted-foreground">{Math.round(draft.oilTsp * OIL_KCAL_PER_TSP)} kcal</span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Stepper label="oil" value={draft.oilTsp} step={0.5} unit="tsp" estimated={draft.oilEstimated} onChange={(v) => onChange({ ...draft, oilTsp: v, oilEstimated: false })} />
          <EstimateBadge estimated={draft.oilEstimated} onConfirm={() => onChange({ ...draft, oilEstimated: false })} />
        </div>
        <p className="text-xs text-muted-foreground">1 tsp ≈ 40 kcal. Hidden oil is the biggest source of error in home-cooked meals.</p>
      </div>
    </div>
  );
}
