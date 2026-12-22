import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { MOBILE_ATTEMPT_TTL_MS, MOBILE_RETURN_URL, randomCode, s256 } from "./mobile-auth";

type UrlEvent = { url: string };
type Listener = { remove(): Promise<void> };
type Plugins = {
  App: {
    getLaunchUrl(): Promise<UrlEvent | undefined>;
    addListener(
      event: "appUrlOpen",
      listener: (event: UrlEvent) => void,
    ): Listener | Promise<Listener>;
  };
  Browser: {
    open(options: { url: string }): Promise<void>;
    close(): Promise<void>;
  };
};

const attemptKey = "foodrhythm:mobile-google-attempt";
const opaque = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
const attemptSchema = z.object({ verifier: opaque, state: opaque, createdAt: z.number() });
const responseSchema = z.object({
  state: opaque,
  session: z.object({ access_token: z.string().min(1), refresh_token: z.string().min(1) }),
});

function nativePlugins(): Plugins | undefined {
  if (typeof window === "undefined") return;
  const capacitor = (
    window as Window & {
      Capacitor?: {
        isNativePlatform(): boolean;
        isPluginAvailable(name: string): boolean;
        Plugins: Plugins;
      };
    }
  ).Capacitor;
  if (
    capacitor?.isNativePlatform() &&
    capacitor.isPluginAvailable("App") &&
    capacitor.isPluginAvailable("Browser")
  ) {
    return capacitor.Plugins;
  }
  return undefined;
}

export function clearMobileGoogleAttempt() {
  if (nativePlugins()) {
    try {
      localStorage.removeItem(attemptKey);
    } catch {
      // Storage can be unavailable when the WebView is shutting down.
    }
  }
}

export async function openMobileGoogleSignIn(): Promise<boolean> {
  const plugins = nativePlugins();
  if (!plugins) return false;

  const verifier = randomCode();
  const state = randomCode();
  const entry = new URL("/auth/mobile", window.location.origin);
  entry.searchParams.set("code_challenge", await s256(verifier));
  entry.searchParams.set("code_challenge_method", "S256");
  entry.searchParams.set("state", state);
  localStorage.setItem(attemptKey, JSON.stringify({ verifier, state, createdAt: Date.now() }));
  try {
    await plugins.Browser.open({ url: entry.href });
    return true;
  } catch {
    clearMobileGoogleAttempt();
    throw new Error("Couldn't open Google sign-in. Please try again.");
  }
}

export function parseMobileGoogleCallback(raw: string) {
  try {
    const url = new URL(raw);
    if (`${url.protocol}//${url.host}${url.pathname}` !== MOBILE_RETURN_URL) return;
    if (url.username || url.password || url.hash) return;
    if (Array.from(url.searchParams.keys()).length !== 2) return;
    const code = opaque.safeParse(url.searchParams.get("code"));
    const state = opaque.safeParse(url.searchParams.get("state"));
    if (code.success && state.success) return { code: code.data, state: state.data };
  } catch {
    // Ignore unrelated or malformed deep links.
  }
  return undefined;
}

async function completeMobileGoogleSignIn(raw: string, browser: Plugins["Browser"]) {
  const callback = parseMobileGoogleCallback(raw);
  if (!callback) return false;

  const attempt = attemptSchema.safeParse(JSON.parse(localStorage.getItem(attemptKey) ?? "null"));
  if (!attempt.success || attempt.data.state !== callback.state) return false;
  clearMobileGoogleAttempt();
  if (Date.now() - attempt.data.createdAt >= MOBILE_ATTEMPT_TTL_MS) {
    throw new Error("Sign-in expired.");
  }

  const response = await fetch("/api/public/mobile-auth/v1/redeem", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "omit",
    redirect: "error",
    cache: "no-store",
    body: JSON.stringify({ code: callback.code, code_verifier: attempt.data.verifier }),
  });
  if (!response.ok) throw new Error("Sign-in could not be completed.");
  const result = responseSchema.parse(await response.json());
  if (result.state !== callback.state) throw new Error("Sign-in state did not match.");

  const { error } = await supabase.auth.setSession(result.session);
  if (error) throw error;
  const { data, error: userError } = await supabase.auth.getUser();
  if (userError || !data.user) {
    await supabase.auth.signOut({ scope: "local" });
    throw new Error("The app session could not be confirmed.");
  }
  await browser.close().catch(() => undefined);
  return true;
}

export function listenForMobileGoogleSignIn(onSuccess: () => void, onFailure: () => void) {
  const plugins = nativePlugins();
  if (!plugins) return undefined;

  let active = true;
  const receive = ({ url }: UrlEvent) => {
    if (!active) return;
    void completeMobileGoogleSignIn(url, plugins.Browser)
      .then((completed) => {
        if (active && completed) onSuccess();
      })
      .catch(() => {
        if (active) onFailure();
      });
  };
  const listener = Promise.resolve(plugins.App.addListener("appUrlOpen", receive));
  void listener
    .then(() => plugins.App.getLaunchUrl())
    .then((event) => {
      if (event) receive(event);
    })
    .catch(() => {
      if (active) onFailure();
    });

  return () => {
    active = false;
    void listener.then((subscription) => subscription.remove()).catch(() => undefined);
  };
}
