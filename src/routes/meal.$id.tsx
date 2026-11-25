import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { MealEditor, type Draft } from "@/components/MealEditor";
import { useStore, actions } from "@/lib/store";

export const Route = createFileRoute("/meal/$id")({
  head: () => ({ meta: [ { title: "Edit meal — FoodRhythm" }, { name: "description", content: "Correct portions and cooking oil for a logged meal." }, { property: "og:title", content: "Edit meal — FoodRhythm" }, { property: "og:description", content: "Correct portions and cooking oil for a logged meal." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" } ] }),
  component: EditMeal,
});

function EditMeal() {
  const { id } = Route.useParams();
  const { meals } = useStore();
  const meal = meals.find((m) => m.id === id);
  const navigate = useNavigate();
  const [draft, setDraft] = useState<Draft | null>(null);
  useEffect(() => { if (meal && !draft) setDraft(meal); }, [meal, draft]);
  if (!meal || !draft) return <AppShell title="Meal"><p className="text-muted-foreground">Meal not found. <Link to="/" className="font-bold text-primary">Back to today</Link></p></AppShell>;
  return (
    <AppShell title="Edit meal" subtitle={meal.source === "photo" ? "From photo" : "From search"}>
      <MealEditor draft={draft} onChange={setDraft} />
      <div className="mt-5 grid grid-cols-2 gap-3">
        <button type="button" onClick={() => { actions.deleteMeal(id); toast("Meal deleted"); navigate({ to: "/" }); }} className="rounded-2xl bg-muted py-3 font-bold text-destructive">Delete</button>
        <button type="button" onClick={() => { actions.updateMeal({ ...meal, ...draft }); toast.success("Saved"); navigate({ to: "/" }); }} className="rounded-2xl bg-primary py-3 font-bold text-primary-foreground">Save</button>
      </div>
    </AppShell>
  );
}
