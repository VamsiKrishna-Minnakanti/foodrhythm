// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import {
  handleHandoff,
  encryptEscrow,
  decryptEscrow,
  type HandoffDeps,
} from "./mobile-auth.server";
import {
  HANDOFF_TTL_SECONDS,
  MOBILE_RETURN_URL,
  mobileEntrySchema,
  randomCode,
  s256,
} from "./mobile-auth";

const owner = "00000000-0000-4000-8000-000000000001";
const other = "00000000-0000-4000-8000-000000000002";
const session = {
  access_token: "test-access",
  refresh_token: "test-refresh",
  token_type: "bearer" as const,
  expires_at: 2000000000,
};
const verifier = "a".repeat(43);
const state = "s".repeat(43);
function setup() {
  let now = 1000000000000;
  const rows = new Map<
    string,
    { ciphertext: string; user_id: string; challenge: string; expiry: number }
  >();
  const deps: HandoffDeps = {
    secret: "test-only-key-".repeat(6),
    now: () => now,
    authenticate: vi.fn(async (token) => (["good", "test-access"].includes(token) ? owner : null)),
    refresh: vi.fn(async (token) => (token === "test-refresh" ? { userId: owner, session } : null)),
    issue: vi.fn(async (_token, hash, challenge, ciphertext) => {
      rows.set(hash, { ciphertext, user_id: owner, challenge, expiry: now + 120000 });
    }),
    redeem: vi.fn(async (code, v) => {
      const hash = await s256(code),
        challenge = await s256(v),
        row = rows.get(hash);
      if (!row || row.challenge !== challenge || row.expiry <= now) return null;
      rows.delete(hash);
      return row;
    }),
  };
  return {
    deps,
    rows,
    advance: (ms: number) => {
      now += ms;
    },
  };
}
function request(
  action: string,
  body: unknown,
  token?: string,
  origin = "https://foodrhythm.lovable.app",
) {
  return new Request(`https://foodrhythm.lovable.app/api/public/mobile-auth/v1/${action}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: origin,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
}
async function issue(deps: HandoffDeps) {
  const res = await handleHandoff(
    request(
      "issue",
      {
        code_challenge: await s256(verifier),
        code_challenge_method: "S256",
        state,
        refresh_token: "test-refresh",
      },
      "good",
    ),
    "issue",
    deps,
  );
  expect(res.status).toBe(200);
  const result = await res.json();
  const url = new URL(result.callback_url);
  const code = url.searchParams.get("code");
  if (!code) throw new Error("No code");
  return { code, result, res, url };
}
describe("mobile managed Google handoff", () => {
  it("uses the exact foodrhythm callback with only code and state, never tokens", async () => {
    const { url, result, res } = await issue(setup().deps);
    expect(MOBILE_RETURN_URL).toBe("foodrhythm://auth-callback");
    expect(url.protocol).toBe("foodrhythm:");
    expect(url.host).toBe("auth-callback");
    expect([...url.searchParams.keys()]).toEqual(["code", "state"]);
    expect(url.searchParams.get("state")).toBe(state);
    expect(url.toString()).not.toContain(session.access_token);
    expect(url.toString()).not.toContain(session.refresh_token);
    expect(result.expires_in).toBe(120);
    expect(HANDOFF_TTL_SECONDS).toBe(120);
    expect(res.headers.get("cache-control")).toContain("no-store");
  });
  it("requires a valid bearer before issuing", async () => {
    const { deps } = setup();
    for (const token of [undefined, "bad"]) {
      const res = await handleHandoff(request("issue", {}, token), "issue", deps);
      expect(res.status).toBe(401);
    }
    expect(deps.issue).not.toHaveBeenCalled();
  });
  it("rejects refresh tokens from another account", async () => {
    const { deps } = setup();
    deps.refresh = async () => ({ userId: other, session });
    const res = await handleHandoff(
      request(
        "issue",
        {
          code_challenge: await s256(verifier),
          code_challenge_method: "S256",
          state,
          refresh_token: "test-refresh",
        },
        "good",
      ),
      "issue",
      deps,
    );
    expect(res.status).toBe(401);
    expect(deps.issue).not.toHaveBeenCalled();
  });
  it("requires the matching verifier and does not consume on mismatch", async () => {
    const { deps } = setup();
    const { code } = await issue(deps);
    const wrong = await handleHandoff(
      request("redeem", { code, code_verifier: "b".repeat(43) }),
      "redeem",
      deps,
    );
    expect(wrong.status).toBe(400);
    const right = await handleHandoff(
      request("redeem", { code, code_verifier: verifier }),
      "redeem",
      deps,
    );
    expect(right.status).toBe(200);
    expect((await right.json()).session).toEqual(session);
  });
  it("allows only one redemption including simultaneous attempts", async () => {
    const { deps } = setup();
    const { code } = await issue(deps);
    const results = await Promise.all(
      [1, 2].map(() =>
        handleHandoff(request("redeem", { code, code_verifier: verifier }), "redeem", deps),
      ),
    );
    expect(results.map((r) => r.status).sort()).toEqual([200, 400]);
  });
  it("expires at exactly 120 seconds", async () => {
    const { deps, advance } = setup();
    const { code } = await issue(deps);
    advance(120000);
    const res = await handleHandoff(
      request("redeem", { code, code_verifier: verifier }),
      "redeem",
      deps,
    );
    expect(res.status).toBe(400);
  });
  it("rejects owner fields and invalid verifier lengths", async () => {
    const { deps } = setup();
    const res = await handleHandoff(
      request(
        "issue",
        {
          code_challenge: await s256(verifier),
          code_challenge_method: "S256",
          state,
          refresh_token: "test-refresh",
          user_id: other,
        },
        "good",
      ),
      "issue",
      deps,
    );
    expect(res.status).toBe(400);
    expect(
      (
        await handleHandoff(
          request("redeem", { code: randomCode(), code_verifier: "short" }),
          "redeem",
          deps,
        )
      ).status,
    ).toBe(400);
    expect(
      mobileEntrySchema.safeParse({
        code_challenge: await s256(verifier),
        code_challenge_method: "plain",
        state,
      }).success,
    ).toBe(false);
  });
  it("bounds request bodies and forbids untrusted origins", async () => {
    const { deps } = setup();
    expect(
      (await handleHandoff(request("redeem", { data: "x".repeat(1025) }), "redeem", deps)).status,
    ).toBe(413);
    expect(
      (await handleHandoff(request("issue", {}, "good", "https://evil.example"), "issue", deps))
        .status,
    ).toBe(403);
    expect(
      (
        await handleHandoff(
          request("redeem", {}, undefined, "https://evil.example"),
          "redeem",
          deps,
        )
      ).status,
    ).toBe(403);
  });
  it("encrypts credentials and authenticates the code/verifier binding", async () => {
    const { deps, rows } = setup();
    await issue(deps);
    const row = [...rows.values()][0];
    if (!row) throw new Error("No escrow");
    expect(row.ciphertext).not.toContain(session.access_token);
    expect(row.ciphertext).not.toContain(session.refresh_token);
    const cipher = await encryptEscrow(session, deps.secret, "binding");
    expect(await decryptEscrow(cipher, deps.secret, "binding")).toEqual(session);
    await expect(decryptEscrow(cipher, deps.secret, "different")).rejects.toThrow();
  });
  it("checks that redeemed tokens still belong to the escrow owner", async () => {
    const { deps } = setup();
    const { code } = await issue(deps);
    deps.authenticate = async () => other;
    expect(
      (await handleHandoff(request("redeem", { code, code_verifier: verifier }), "redeem", deps))
        .status,
    ).toBe(400);
  });
  it("never reflects or logs provider errors containing credentials", async () => {
    const { deps } = setup();
    const log = vi.spyOn(console, "error");
    deps.redeem = async () => {
      throw new Error("private-token-test-value");
    };
    const res = await handleHandoff(
      request("redeem", { code: randomCode(), code_verifier: verifier }),
      "redeem",
      deps,
    );
    expect(res.status).toBe(500);
    expect(await res.text()).not.toContain("private-token-test-value");
    expect(log).not.toHaveBeenCalled();
    log.mockRestore();
  });
});
