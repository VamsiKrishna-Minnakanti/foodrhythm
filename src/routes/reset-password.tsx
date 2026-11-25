import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Reset password — FoodRhythm" },
      { name: "description", content: "Securely reset your FoodRhythm account password." },
      { property: "og:title", content: "Reset password — FoodRhythm" },
      { property: "og:description", content: "Securely reset your FoodRhythm account password." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPassword,
});
function ResetPassword() {
  const [recovery, setRecovery] = useState(false);
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setRecovery(new URLSearchParams(window.location.hash.slice(1)).get("type") === "recovery");
  }, []);
  return (
    <AppShell title="Reset password">
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          const { error } = await supabase.auth.updateUser({ password });
          setMessage(error ? error.message : "Password updated.");
          setBusy(false);
        }}
      >
        <Input
          aria-label="New password"
          type="password"
          minLength={8}
          autoComplete="new-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <Button disabled={!recovery || busy}>Save new password</Button>
        <p role="status">
          {message || (!recovery ? "Open the password reset link from your email." : "")}
        </p>
        <Button asChild variant="link">
          <Link to="/coach">Back to SaviAI</Link>
        </Button>
      </form>
    </AppShell>
  );
}
