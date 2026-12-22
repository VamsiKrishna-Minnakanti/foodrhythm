import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { BrandMark } from "@/components/BrandMark";
import { Button } from "@/components/ui/button";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import { MOBILE_ATTEMPT_TTL_MS, mobileEntrySchema, MOBILE_RETURN_URL } from "@/lib/mobile-auth";
import { z } from "zod";

const storageKey = "foodrhythm.mobile-google.pending.v1";
const pendingSchema = mobileEntrySchema.extend({
  started_at: z.number(),
  google_started: z.boolean(),
});
type Pending = z.infer<typeof pendingSchema>;
export const Route = createFileRoute("/auth/mobile")({
  head: () => ({
    meta: [
      { title: "App sign-in — FoodRhythm" },
      { name: "description", content: "Securely sign in to the FoodRhythm mobile app." },
      { property: "og:title", content: "App sign-in — FoodRhythm" },
      { property: "og:description", content: "Securely sign in to the FoodRhythm mobile app." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
      { name: "referrer", content: "no-referrer" },
    ],
  }),
  component: MobileSignIn,
});
function MobileSignIn() {
  const [pending, setPending] = useState<Pending | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [callback, setCallback] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    async function restore() {
      try {
        const params = new URLSearchParams(window.location.search);
        let saved: Pending;
        if (params.has("code_challenge")) {
          const entry = mobileEntrySchema.parse(Object.fromEntries(params));
          saved = { ...entry, started_at: Date.now(), google_started: false };
          sessionStorage.setItem(storageKey, JSON.stringify(saved));
          // Only opaque challenge/state were in the URL, never credentials.
          window.history.replaceState(window.history.state, "", window.location.pathname);
        } else {
          saved = pendingSchema.parse(JSON.parse(sessionStorage.getItem(storageKey) ?? "null"));
        }
        if (Date.now() - saved.started_at >= MOBILE_ATTEMPT_TTL_MS || saved.started_at > Date.now())
          throw new Error("expired");
        if (active) setPending(saved);
        const { data, error } = await supabase.auth.getUser();
        if (active && !error && saved.google_started && data.user)
          setEmail(data.user.email ?? "your account");
      } catch {
        if (active)
          setMessage(
            "This sign-in request is missing or expired. Start again from the FoodRhythm app.",
          );
      }
    }
    void restore();
    return () => {
      active = false;
    };
  }, []);
  async function signIn() {
    if (!pending) return;
    setBusy(true);
    setMessage("");
    try {
      const next = { ...pending, google_started: true };
      sessionStorage.setItem(storageKey, JSON.stringify(next));
      setPending(next);
      const result = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: `${window.location.origin}/auth/mobile`,
        extraParams: { prompt: "select_account" },
      });
      if (result.error) throw new Error("sign_in_failed");
      if (result.redirected) return;
      const { data, error } = await supabase.auth.getUser();
      if (error || !data.user) throw new Error("no_session");
      setEmail(data.user.email ?? "your account");
    } catch {
      setMessage("Google sign-in could not finish. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  async function finish() {
    if (!pending || !email) return;
    setBusy(true);
    setMessage("");
    try {
      if (Date.now() - pending.started_at >= MOBILE_ATTEMPT_TTL_MS) throw new Error("expired");
      const { data } = await supabase.auth.getSession();
      if (!data.session) throw new Error("missing_session");
      const res = await fetch("/api/public/mobile-auth/v1/issue", {
        method: "POST",
        cache: "no-store",
        credentials: "omit",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${data.session.access_token}`,
        },
        body: JSON.stringify({
          code_challenge: pending.code_challenge,
          code_challenge_method: "S256",
          state: pending.state,
          refresh_token: data.session.refresh_token,
        }),
      });
      if (!res.ok) throw new Error("handoff_failed");
      const result = await res.json();
      const destination = new URL(result.callback_url);
      const expected = new URL(MOBILE_RETURN_URL);
      if (
        destination.protocol !== expected.protocol ||
        destination.host !== expected.host ||
        destination.searchParams.get("state") !== pending.state
      )
        throw new Error("invalid_callback");
      // Issuance validates/rotates the refresh token. Keep the browser session
      // current too; native redemption must install its session independently.
      const { error } = await supabase.auth.setSession(result.browser_session);
      if (error) throw new Error("session_failed");
      sessionStorage.removeItem(storageKey);
      setPending(null);
      setCallback(destination.toString());
      window.location.assign(destination.toString());
    } catch {
      setMessage("Could not return to the app. Start sign-in again from FoodRhythm.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 bg-background px-6 py-12 text-foreground">
      <BrandMark />
      <h1 className="text-3xl font-semibold">Sign in to FoodRhythm</h1>
      {message && (
        <p role="alert" className="text-sm text-destructive">
          {message}
        </p>
      )}
      {email && pending ? (
        <>
          <p className="break-words text-sm text-muted-foreground">
            Continue in the FoodRhythm app as {email}?
          </p>
          <Button disabled={busy} onClick={() => void finish()}>
            Return to FoodRhythm
          </Button>
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => {
              setEmail(null);
              void signIn();
            }}
          >
            Use another Google account
          </Button>
        </>
      ) : pending ? (
        <Button
          className="google-auth-button"
          variant="outline"
          disabled={busy}
          onClick={() => void signIn()}
        >
          <svg
            aria-hidden="true"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            className="h-[18px] w-[18px] shrink-0"
          >
            <path
              fill="#4285F4"
              d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
            />
            <path
              fill="#FBBC05"
              d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
            />
          </svg>
          Continue with Google
        </Button>
      ) : null}
      {callback && (
        <Button asChild>
          <a href={callback}>Open FoodRhythm</a>
        </Button>
      )}
    </main>
  );
}
