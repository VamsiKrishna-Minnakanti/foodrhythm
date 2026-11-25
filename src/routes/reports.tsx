import { createFileRoute } from "@tanstack/react-router";
import { Bar, BarChart, ResponsiveContainer, XAxis, ReferenceLine, Tooltip } from "recharts";
import { AppShell } from "@/components/AppShell";
import { useStore } from "@/lib/store";
import { dayTotals, dailyCalorieGoal, estimatedCount, todayKey } from "@/lib/nutrition";

export const Route = createFileRoute("/reports")({
  head: () => ({ meta: [ { title: "Reports — FoodRhythm" }, { name: "description", content: "Your last 7 days of calories and how much of your logging you've confirmed." }, { property: "og:title", content: "Reports — FoodRhythm" }, { property: "og:description", content: "Your last 7 days of calories and how much of your logging you've confirmed." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" } ] }),
  component: Reports,
});

function Reports() {
  const { meals, profile } = useStore();
  const goal = dailyCalorieGoal(profile);
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (6 - i)); const k = todayKey(d); const ms = meals.filter((m) => m.date === k);
    return { label: d.toLocaleDateString(undefined, { weekday: "short" }), kcal: Math.round(dayTotals(ms).kcal) }; });
  const logged = days.filter((d) => d.kcal > 0);
  const avg = logged.length ? Math.round(logged.reduce((a, d) => a + d.kcal, 0) / logged.length) : 0;
  const photo = meals.filter((m) => m.source === "photo");
  const unconfirmed = photo.filter((m) => estimatedCount(m) > 0).length;
  return (
    <AppShell title="Last 7 days" subtitle="Reports">
      <div className="grid grid-cols-2 gap-3">
        <div className="card-surface p-4"><p className="text-xs text-muted-foreground">Daily average</p><p className="font-display text-3xl font-semibold text-foreground">{avg}</p><p className="text-xs text-muted-foreground">goal {goal}</p></div>
        <div className="card-surface p-4"><p className="text-xs text-muted-foreground">Photo meals</p><p className="font-display text-3xl font-semibold text-foreground">{photo.length}</p><p className="text-xs text-estimate-foreground">{unconfirmed} with unconfirmed amounts</p></div>
      </div>
      <div className="card-surface mt-4 h-64 p-4">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={days}><XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} /><Tooltip cursor={{ fill: "var(--muted)" }} />
            <ReferenceLine y={goal} stroke="var(--accent)" strokeDasharray="4 4" />
            <Bar dataKey="kcal" fill="var(--primary)" radius={[8, 8, 0, 0]} /></BarChart>
        </ResponsiveContainer>
      </div>
    </AppShell>
  );
}
