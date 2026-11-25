import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Camera, ImagePlus, Loader2, Sparkles, Timer } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { MealEditor, type Draft } from "@/components/MealEditor";
import { estimateMealFromPhoto } from "@/lib/meal-ai.functions";
import { fileToDataUrl, defaultMealType } from "@/lib/image";
import { actions } from "@/lib/store";
import { todayKey } from "@/lib/nutrition";

export const Route = createFileRoute("/log")({
  head: () => ({ meta: [ { title: "Snap a meal — FoodRhythm" }, { name: "description", content: "Photograph your plate and let AI estimate foods, portions and cooking oil for you to confirm." }, { property: "og:title", content: "Snap a meal — FoodRhythm" }, { property: "og:description", content: "Photograph your plate and let AI estimate foods, portions and cooking oil for you to confirm." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" } ] }),
  component: LogPhoto,
});

function LogPhoto() {
  const estimate = useServerFn(estimateMealFromPhoto);
  const navigate = useNavigate();
  const camRef = useRef<HTMLInputElement>(null);
  const galRef = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [hint, setHint] = useState("");
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [notes, setNotes] = useState("");
  const [startedAt, setStartedAt] = useState<number | null>(null);

  async function onFile(f?: File) {
    if (!f) return;
    setStartedAt(Date.now()); setDraft(null);
    setPhoto(await fileToDataUrl(f));
  }
  async function analyze() {
    if (!photo) return;
    setBusy(true);
    try {
      const r = await estimate({ data: { image: photo, hint } });
      if (!r.items.length) { toast.error("No food found in this photo. Try a clearer shot from above."); return; }
      setNotes(r.notes);
      setDraft({ date: todayKey(), mealType: defaultMealType(), title: r.title, items: r.items, oilTsp: r.oilTsp, oilEstimated: true, source: "photo" });
    } catch (e) { toast.error(e instanceof Error ? e.message : "Something went wrong"); }
    finally { setBusy(false); }
  }
  function save() {
    if (!draft) return;
    actions.addMeal({ ...draft, id: crypto.randomUUID(), loggedAt: Date.now() });
    const secs = startedAt ? Math.round((Date.now() - startedAt) / 1000) : 0;
    toast.success(`Logged in ${secs}s`);
    navigate({ to: "/" });
  }

  return (
    <AppShell title={draft ? "Check the estimate" : "Snap your plate"} subtitle="Photo log">
      <input ref={camRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
      <input ref={galRef} type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />

      {photo ? (
        <img src={photo} alt="Your meal" className="mb-4 aspect-[4/3] w-full rounded-3xl object-cover shadow-card" />
      ) : (
        <div className="card-surface grid aspect-[4/3] place-items-center p-6 text-center">
          <div><Camera className="mx-auto h-10 w-10 text-primary" /><p className="mt-2 font-bold text-foreground">Shoot from above, whole plate in frame</p><p className="text-sm text-muted-foreground">Works with mixed home meals — rice, sambar, poriyal, curries.</p></div>
        </div>
      )}

      {!draft && (
        <div className="mt-4 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <button type="button" onClick={() => camRef.current?.click()} className="flex items-center justify-center gap-2 rounded-2xl bg-primary py-3 font-bold text-primary-foreground"><Camera className="h-5 w-5" />{photo ? "Retake" : "Camera"}</button>
            <button type="button" onClick={() => galRef.current?.click()} className="flex items-center justify-center gap-2 rounded-2xl bg-muted py-3 font-bold text-foreground"><ImagePlus className="h-5 w-5" />Gallery</button>
          </div>
          {photo && (<>
            <input value={hint} onChange={(e) => setHint(e.target.value)} placeholder="Optional note, e.g. 2 cups rice, cooked in ghee" className="w-full rounded-2xl border border-input bg-card px-4 py-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring" />
            <button type="button" disabled={busy} onClick={analyze} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-accent py-4 text-lg font-bold text-accent-foreground disabled:opacity-60">
              {busy ? <><Loader2 className="h-5 w-5 animate-spin" />Reading your plate…</> : <><Sparkles className="h-5 w-5" />Estimate meal</>}
            </button>
          </>)}
        </div>
      )}

      {draft && (
        <div className="space-y-4">
          {notes && <p className="rounded-2xl bg-estimate-soft p-3 text-sm text-estimate-foreground"><Sparkles className="mr-1 inline h-4 w-4" />{notes}</p>}
          <p className="text-sm text-muted-foreground">Dashed amounts were estimated by AI. Adjust or tap to confirm.</p>
          <MealEditor draft={draft} onChange={setDraft} />
          <button type="button" onClick={save} className="sticky bottom-24 flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-4 text-lg font-bold text-primary-foreground shadow-card"><Timer className="h-5 w-5" />Log meal</button>
        </div>
      )}
    </AppShell>
  );
}
