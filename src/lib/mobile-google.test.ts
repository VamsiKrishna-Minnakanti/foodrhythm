import { afterEach, describe, expect, it, vi } from "vitest";
import { mobileReturnUrl } from "./mobile-auth";
import { listenForMobileGoogleSignIn, parseMobileGoogleCallback } from "./mobile-google";

const auth = vi.hoisted(() => ({
  setSession: vi.fn(),
  getUser: vi.fn(),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth } }));


const code = "c".repeat(43);
const state = "s".repeat(43);
const callback = mobileReturnUrl(code, state);

describe("Capacitor Google callback", () => {
  it("accepts the provider's handoff URL", () => {
    expect(parseMobileGoogleCallback(callback)).toEqual({ code, state });
  });

  it.each([
    callback.replace("foodrhythm:", "https:"),
    callback.replace("auth-callback", "other"),
    callback.replace("auth-callback", "auth-callback/path"),
    callback.replace("auth-callback", "user@auth-callback"),
    callback + "#unexpected",
    callback + "&state=" + state,
    callback + "&access_token=unexpected",
    callback.replace(code, "short"),
    "not a URL",
  ])("ignores an invalid callback %s", (url) => {
    expect(parseMobileGoogleCallback(url)).toBeUndefined();
  });
});

describe("Capacitor Google session handoff", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("completes a cold-start callback once with its original verifier", async () => {
    const verifier = "v".repeat(43);
    const values = new Map([
      [
        "foodrhythm:mobile-google-attempt",
        JSON.stringify({ verifier, state, createdAt: Date.now() }),
      ],
    ]);
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => values.get(key),
      removeItem: (key: string) => values.delete(key),
    });

    let warmCallback: ((event: { url: string }) => void) | undefined;
    const close = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("window", {
      Capacitor: {
        isNativePlatform: () => true,
        isPluginAvailable: () => true,
        Plugins: {
          App: {
            addListener: vi.fn(async (_event, receive: typeof warmCallback) => {
              warmCallback = receive;
              return { remove: vi.fn().mockResolvedValue(undefined) };
            }),
            getLaunchUrl: vi.fn().mockResolvedValue({ url: callback }),
          },
          Browser: { close },
        },
      },
    });
    const session = { access_token: "access", refresh_token: "refresh" };
    const redeem = vi.fn().mockResolvedValue(Response.json({ session, state }));
    vi.stubGlobal("fetch", redeem);
    auth.setSession.mockResolvedValue({ error: null });
    auth.getUser.mockResolvedValue({ data: { user: { id: "account" } }, error: null });
    const success = vi.fn();
    const failure = vi.fn();

    const unsubscribe = listenForMobileGoogleSignIn(success, failure);
    await vi.waitFor(() => expect(success).toHaveBeenCalledOnce());
    warmCallback?.({ url: callback });

    expect(redeem).toHaveBeenCalledExactlyOnceWith(
      "/api/public/mobile-auth/v1/redeem",
      expect.objectContaining({
        body: JSON.stringify({ code, code_verifier: verifier }),
        redirect: "error",
      }),
    );
    expect(auth.setSession).toHaveBeenCalledWith(session);
    expect(close).toHaveBeenCalledOnce();
    expect(failure).not.toHaveBeenCalled();
    unsubscribe?.();
  });
});
