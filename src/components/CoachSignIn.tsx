import { useState } from "react";
import logo from "@/assets/foodrhythm-logo.png.asset.json";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { openMobileGoogleSignIn } from "@/lib/mobile-google";
import { lovable } from "@/integrations/lovable";

export function CoachSignIn({
  heading,
  redirectPath = "/coach",
}: {
  heading?: string;
  redirectPath?: "/coach" | "/delete-account";
}) {
  const [mode, setMode] = useState<"login" | "signup" | "forgot">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function submit() {
    setBusy(true);
    setMessage("");
    try {
      if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setMessage("Check your email for a password reset link.");
      } else if (mode === "signup") {
        const { error, data } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${window.location.origin}${redirectPath}` },
        });
        if (error) throw error;
        if (!data.session) setMessage("Check your email to confirm your account, then sign in.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Couldn't sign in.");
    } finally {
      setBusy(false);
    }
  }
  async function social(provider: "google") {
    setBusy(true);
    setMessage("");
    try {
      if (await openMobileGoogleSignIn()) return;
      const result = await lovable.auth.signInWithOAuth(provider, {
        redirect_uri: `${window.location.origin}${redirectPath}`,
      });
      if (result.error) throw result.error;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Couldn't sign in.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="space-y-4 py-6">
      <img
        src={logo.url}
        alt="FoodRhythm logo"
        width={48}
        height={48}
        className="mb-3 h-12 w-12 rounded-xl"
      />
      <h2 className="text-2xl">
        {mode === "signup"
          ? "Create your account"
          : mode === "forgot"
            ? "Reset your password"
            : (heading ?? "Sign in to talk with SaviAI")}
      </h2>
      <p className="text-sm text-muted-foreground">
        Your meals, conversation and saved profile stay private to your account across devices.
      </p>
      {mode !== "forgot" && (
        <div className="grid gap-2">
          <Button variant="outline" disabled={busy} onClick={() => social("google")}>
            <svg aria-hidden="true" viewBox="0 0 24 24">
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
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
        className="space-y-3"
      >
        <Input
          aria-label="Email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email"
        />
        {mode !== "forgot" && (
          <Input
            aria-label="Password"
            type="password"
            autoComplete={mode === "signup" ? "new-password" : "current-password"}
            minLength={8}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
          />
        )}
        <Button disabled={busy} className="w-full">
          {busy
            ? "Please wait…"
            : mode === "signup"
              ? "Create account"
              : mode === "forgot"
                ? "Send reset link"
                : "Sign in"}
        </Button>
      </form>
      {message && (
        <p role="status" className="text-sm text-foreground">
          {message}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          variant="link"
          onClick={() => {
            setMode(mode === "signup" ? "login" : "signup");
            setMessage("");
          }}
        >
          {mode === "signup" ? "Already have an account?" : "Create an account"}
        </Button>
        <Button
          variant="link"
          onClick={() => {
            setMode(mode === "forgot" ? "login" : "forgot");
            setMessage("");
          }}
        >
          {mode === "forgot" ? "Back to sign in" : "Forgot password?"}
        </Button>
      </div>
    </section>
  );
}
