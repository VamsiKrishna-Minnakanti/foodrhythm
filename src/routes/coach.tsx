import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { CoachChat } from "@/components/CoachChat";
import { CoachSignIn } from "@/components/CoachSignIn";
import { useAccount } from "@/components/AccountProvider";
import { Button } from "@/components/ui/button";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { LogOut, Leaf } from "lucide-react";
export const Route = createFileRoute("/coach")({
  head: () => ({
    meta: [
      { title: "SaviAI nutrition coach — FoodRhythm" },
      {
        name: "description",
        content: "Talk with SaviAI about your logged meals and practical nutrition goals.",
      },
      { property: "og:title", content: "SaviAI nutrition coach — FoodRhythm" },
      {
        property: "og:description",
        content: "Talk with SaviAI about your logged meals and practical nutrition goals.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Coach,
});
function Coach() {
  const { user, ready } = useAccount();
  const client = useQueryClient();
  return (
    <AppShell title="SaviAI" subtitle="Your nutrition coach">
      <div className="mb-4 flex items-center gap-3 border-b border-border pb-4">
        <span className="grid size-12 place-items-center rounded-full bg-primary text-primary-foreground">
          <Leaf className="size-6" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">A little balance, every day</p>
          <p className="truncate text-xs text-muted-foreground">
            {user ? user.email : "FoodRhythm nutrition coach"}
          </p>
        </div>
        {user && (
          <Button
            variant="ghost"
            size="icon"
            aria-label="Sign out"
            title="Sign out"
            onClick={async () => {
              await client.cancelQueries();
              client.clear();
              await supabase.auth.signOut();
            }}
          >
            <LogOut />
          </Button>
        )}
      </div>
      {!ready ? <p>Loading…</p> : user ? <CoachChat key={user.id} /> : <CoachSignIn />}
    </AppShell>
  );
}
