import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Loader2, ScanBarcode, Search } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { lookupBarcode, type BarcodeProduct } from "@/lib/foods";
import { MEAL_TYPES, todayKey, type MealType } from "@/lib/nutrition";
import { actions } from "@/lib/store";
import { defaultMealType } from "@/lib/image";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/scan")({
  head: () => ({ meta: [ { title: "Scan barcode — FoodRhythm" }, { name: "description", content: "Scan a packaged food's barcode to log its calories in seconds." }, { property: "og:title", content: "Scan barcode — FoodRhythm" }, { property: "og:description", content: "Scan a packaged food's barcode to log its calories in seconds." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" } ] }),
  component: ScanPage,
});

type State = { kind: "scanning" } | { kind: "loading"; code: string } | { kind: "found"; code: string; p: BarcodeProduct } | { kind: "notfound"; code: string } | { kind: "error"; code: string };

function ScanPage() {
  const navigate = useNavigate();
  const video = useRef<HTMLVideoElement>(null);
  const [st, setSt] = useState<State>({ kind: "scanning" });
  const [camErr, setCamErr] = useState<string | null>(null);
  const [manual, setManual] = useState("");
  const [grams, setGrams] = useState(100);
  const [mealType, setMealType] = useState<MealType>("Snack");
  useEffect(() => setMealType(defaultMealType() as MealType), []);

  async function lookup(code: string) {
    setSt({ kind: "loading", code });
    try {
      const p = await lookupBarcode(code);
      if (p) { setGrams(p.food.grams); setSt({ kind: "found", code, p }); } else setSt({ kind: "notfound", code });
    } catch { setSt({ kind: "error", code }); }
  }

  const scanning = st.kind === "scanning";
  useEffect(() => {
    if (!scanning || !video.current) return;
    let stop: (() => void) | undefined; let done = false;
    (async () => {
      try {
        const { BrowserMultiFormatReader } = await import("@zxing/browser");
        const reader = new BrowserMultiFormatReader();
        const ctrl = await reader.decodeFromConstraints({ video: { facingMode: "environment" } }, video.current!, (res) => {
          if (res && !done) { done = true; navigator.vibrate?.(80); ctrl.stop(); void lookup(res.getText()); }
        });
        stop = () => ctrl.stop();
        if (done) ctrl.stop();
        setCamErr(null);
      } catch { setCamErr("Camera unavailable. Allow camera access or type the barcode below."); }
    })();
    return () => { done = true; stop?.(); };
  }, [scanning]);

  function log() {
    if (st.kind !== "found") return;
    actions.addMeal({ id: crypto.randomUUID(), loggedAt: Date.now(), date: todayKey(), mealType, title: st.p.food.name, items: [{ ...st.p.food, grams, gramsEstimated: false }], oilTsp: 0, oilEstimated: false, source: "search" });
    toast.success(`Added to ${mealType}`); navigate({ to: "/" });
  }

  return (
    <AppShell title="Scan barcode" subtitle="Packaged food">
      {scanning && (
        <div className="relative aspect-[3/4] overflow-hidden rounded-2xl bg-muted">
          <video ref={video} muted playsInline className="h-full w-full object-cover" />
          <div className="pointer-events-none absolute inset-x-8 top-1/2 h-28 -translate-y-1/2 rounded-xl border-2 border-primary" />
          {camErr && <p className="absolute inset-x-4 bottom-4 rounded-xl bg-card p-3 text-sm text-foreground">{camErr}</p>}
        </div>
      )}
      {st.kind === "loading" && <div className="card-surface flex items-center gap-3 p-5"><Loader2 className="h-5 w-5 animate-spin text-primary" /><p className="text-foreground">Looking up {st.code}…</p></div>}
      {st.kind === "found" && (
        <div className="card-surface space-y-4 p-5">
          <div><p className="text-xs text-muted-foreground">Barcode {st.code}</p><h2 className="text-xl font-bold text-foreground">{st.p.food.name}</h2><p className="text-sm text-muted-foreground">{st.p.food.kcalPer100} kcal per 100 g{st.p.servingGrams ? ` · pack serving ${st.p.servingGrams} g` : ""}</p></div>
          <label className="flex items-center justify-between rounded-xl bg-muted px-4 py-3"><span className="font-semibold text-foreground">Amount</span><span className="flex items-baseline gap-1"><input aria-label="Grams" inputMode="numeric" value={grams} onChange={(e) => setGrams(Math.max(0, parseInt(e.target.value) || 0))} className="w-16 bg-transparent text-right text-lg font-bold text-foreground outline-none" /><span className="text-sm text-muted-foreground">g</span></span></label>
          <div className="grid grid-cols-4 gap-2 text-center text-sm">
            {([["kcal", st.p.food.kcalPer100], ["Protein", st.p.food.proteinPer100], ["Carbs", st.p.food.carbsPer100], ["Fat", st.p.food.fatPer100]] as const).map(([l, v]) => <div key={l} className="rounded-xl bg-muted p-2"><p className="font-bold text-foreground">{Math.round((v * grams) / 100)}{l === "kcal" ? "" : "g"}</p><p className="text-xs text-muted-foreground">{l}</p></div>)}
          </div>
          <div className="flex gap-2 overflow-x-auto">{MEAL_TYPES.map((t) => <button key={t} type="button" onClick={() => setMealType(t)} className={cn("rounded-full px-4 py-1.5 text-sm font-semibold", mealType === t ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>{t}</button>)}</div>
          <div className="flex gap-2"><button type="button" onClick={() => setSt({ kind: "scanning" })} className="flex-1 rounded-full bg-muted py-3 font-semibold text-foreground">Scan again</button><button type="button" onClick={log} className="flex-1 rounded-full bg-primary py-3 font-semibold text-primary-foreground">Log to {mealType}</button></div>
        </div>
      )}
      {(st.kind === "notfound" || st.kind === "error") && (
        <div className="card-surface space-y-3 p-5">
          <p className="font-bold text-foreground">{st.kind === "notfound" ? `No product found for ${st.code}` : "Couldn't reach the product database. Check your connection."}</p>
          <div className="flex gap-2"><button type="button" onClick={() => setSt({ kind: "scanning" })} className="flex-1 rounded-full bg-muted py-3 font-semibold text-foreground">Scan again</button><Link to="/search" className="flex flex-1 items-center justify-center gap-2 rounded-full bg-primary py-3 font-semibold text-primary-foreground"><Search className="h-4 w-4" />Search by name</Link></div>
        </div>
      )}
      {scanning && (
        <form onSubmit={(e) => { e.preventDefault(); const c = manual.replace(/\D/g, ""); if (c.length >= 8) void lookup(c); }} className="mt-4 flex items-center gap-2 rounded-2xl border border-input bg-card px-4 py-3">
          <ScanBarcode className="h-5 w-5 text-muted-foreground" />
          <input aria-label="Barcode number" inputMode="numeric" value={manual} onChange={(e) => setManual(e.target.value)} placeholder="Or type the barcode number" className="flex-1 bg-transparent text-foreground outline-none" />
          <button type="submit" className="rounded-full bg-primary px-4 py-1.5 text-sm font-semibold text-primary-foreground">Look up</button>
        </form>
      )}
    </AppShell>
  );
}
