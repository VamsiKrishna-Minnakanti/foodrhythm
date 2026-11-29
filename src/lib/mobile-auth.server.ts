import { z } from "zod";
import { ApiError, readJson, supabaseAuthenticate } from "./mobile-api.server";
import {
  base64url,
  HANDOFF_TTL_SECONDS,
  issueHandoffSchema,
  mobileReturnUrl,
  randomCode,
  redeemHandoffSchema,
  s256,
} from "./mobile-auth";
import type { Database } from "@/integrations/supabase/types";

const sessionSchema = z.object({
  access_token: z.string().min(1).max(12000),
  refresh_token: z.string().min(1).max(2000),
  expires_at: z.number().int().positive(),
  token_type: z.literal("bearer"),
});
type Tokens = z.infer<typeof sessionSchema>;
const escrowSchema = sessionSchema.extend({
  user_id: z.string().uuid(),
  state: z.string(),
  issued_at: z.number(),
});
export interface HandoffDeps {
  secret: string;
  authenticate(token: string): Promise<string | null>;
  refresh(token: string): Promise<{ userId: string; session: Tokens } | null>;
  issue(
    accessToken: string,
    codeHash: string,
    challenge: string,
    ciphertext: string,
  ): Promise<void>;
  redeem(code: string, verifier: string): Promise<{ ciphertext: string; user_id: string } | null>;
  now(): number;
}
async function encryptionKey(secret: string) {
  if (secret.length < 64)
    throw new ApiError(503, "not_configured", "Mobile sign-in is not configured.");
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  return crypto.subtle.importKey("raw", bytes, "AES-GCM", false, ["encrypt", "decrypt"]);
}
export async function encryptEscrow(
  payload: unknown,
  secret: string,
  binding: string,
): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: new TextEncoder().encode(binding) },
    await encryptionKey(secret),
    new TextEncoder().encode(JSON.stringify(payload)),
  );
  const combined = new Uint8Array(iv.length + ciphertext.byteLength);
  combined.set(iv);
  combined.set(new Uint8Array(ciphertext), iv.length);
  return base64url(combined);
}
export async function decryptEscrow(
  ciphertext: string,
  secret: string,
  binding: string,
): Promise<unknown> {
  const bytes = Uint8Array.from(atob(ciphertext.replace(/-/g, "+").replace(/_/g, "/")), (c) =>
    c.charCodeAt(0),
  );
  const decoded = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: bytes.slice(0, 12), additionalData: new TextEncoder().encode(binding) },
    await encryptionKey(secret),
    bytes.slice(12),
  );
  return JSON.parse(new TextDecoder().decode(decoded));
}
const headers = {
  "Cache-Control": "no-store, max-age=0",
  Pragma: "no-cache",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
};
const badCode = () =>
  new ApiError(
    400,
    "invalid_handoff",
    "Handoff is invalid, expired, already used, or the verifier does not match. Start sign-in again.",
  );

export async function handleHandoff(
  request: Request,
  action: string,
  deps: HandoffDeps,
): Promise<Response> {
  const origin = request.headers.get("origin");
  const sameOrigin = new URL(request.url).origin;
  const allowed =
    origin === sameOrigin ||
    (action === "redeem" &&
      ["capacitor://localhost", "http://localhost", "https://localhost"].includes(origin ?? ""));
  const responseHeaders = new Headers(headers);
  if (origin && allowed) {
    responseHeaders.set("Access-Control-Allow-Origin", origin);
    responseHeaders.set("Vary", "Origin");
    responseHeaders.set("Access-Control-Allow-Methods", "POST, OPTIONS");
    responseHeaders.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
  }
  const reply = (body: unknown, status = 200) =>
    Response.json(body, { status, headers: responseHeaders });
  try {
    if (action !== "issue" && action !== "redeem")
      throw new ApiError(404, "not_found", "Unknown endpoint.");
    if ((origin && !allowed) || (action === "issue" && !origin))
      throw new ApiError(403, "origin_not_allowed", "Origin is not allowed.");
    if (request.method === "OPTIONS")
      return new Response(null, { status: 204, headers: responseHeaders });
    if (request.method !== "POST") throw new ApiError(405, "method_not_allowed", "Use POST.");
    if (!request.headers.get("content-type")?.startsWith("application/json"))
      throw new ApiError(415, "unsupported_media_type", "Use application/json.");
    if (action === "issue") {
      const token = request.headers.get("authorization")?.match(/^Bearer\s+(\S+)$/i)?.[1];
      if (!token || token.length > 12000) throw new ApiError(401, "unauthorized", "Sign in first.");
      const userId = await deps.authenticate(token);
      if (!userId) throw new ApiError(401, "unauthorized", "Sign in again.");
      const body = issueHandoffSchema.parse(await readJson(request, 16384));
      // Validate the refresh token independently; never escrow an arbitrary token
      // paired with another account's valid bearer. Refresh rotates credentials.
      const fresh = await deps.refresh(body.refresh_token);
      if (!fresh || fresh.userId !== userId)
        throw new ApiError(
          401,
          "session_mismatch",
          "The session could not be verified. Sign in again.",
        );
      const session = sessionSchema.parse(fresh.session);
      const code = randomCode();
      const codeHash = await s256(code);
      const ciphertext = await encryptEscrow(
        { ...session, user_id: userId, state: body.state, issued_at: deps.now() },
        deps.secret,
        `${codeHash}.${body.code_challenge}`,
      );
      await deps.issue(session.access_token, codeHash, body.code_challenge, ciphertext);
      return reply({
        callback_url: mobileReturnUrl(code, body.state),
        expires_in: HANDOFF_TTL_SECONDS,
        browser_session: session,
      });
    }
    const body = redeemHandoffSchema.parse(await readJson(request, 1024));
    const row = await deps.redeem(body.code, body.code_verifier);
    if (!row) throw badCode();
    const payload = escrowSchema.parse(
      await decryptEscrow(
        row.ciphertext,
        deps.secret,
        `${await s256(body.code)}.${await s256(body.code_verifier)}`,
      ),
    );
    if (
      payload.user_id !== row.user_id ||
      deps.now() >= payload.issued_at + HANDOFF_TTL_SECONDS * 1000 ||
      payload.issued_at > deps.now() ||
      payload.expires_at * 1000 <= deps.now()
    )
      throw badCode();
    const identity = await deps.authenticate(payload.access_token);
    if (identity !== row.user_id) throw badCode();
    return reply({ session: sessionSchema.parse(payload), state: payload.state });
  } catch (error) {
    // Never log request bodies, auth provider errors, tokens, or ciphertext.
    if (error instanceof ApiError)
      return reply({ error: { code: error.code, message: error.message } }, error.status);
    if (error instanceof z.ZodError)
      return reply(
        { error: { code: "validation_failed", message: "Invalid request fields." } },
        400,
      );
    return reply(
      {
        error: {
          code: "handoff_failed",
          message: "Mobile sign-in could not be completed. Start sign-in again.",
        },
      },
      500,
    );
  }
}

async function authClient(accessToken?: string) {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new ApiError(503, "not_configured", "Mobile sign-in is not configured.");
  const { createClient } = await import("@supabase/supabase-js");
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      ...(accessToken ? { headers: { Authorization: `Bearer ${accessToken}` } } : {}),
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}
export async function productionHandoff(request: Request, action: string): Promise<Response> {
  return handleHandoff(request, action, {
    secret: process.env["MOBILE_AUTH_HANDOFF_KEY"] ?? "",
    now: Date.now,
    authenticate: async (token) => (await supabaseAuthenticate(token))?.userId ?? null,
    refresh: async (refresh_token) => {
      const { data, error } = await (await authClient()).auth.refreshSession({ refresh_token });
      if (error || !data.session || !data.user) return null;
      return { userId: data.user.id, session: sessionSchema.parse(data.session) };
    },
    issue: async (token, hash, challenge, ciphertext) => {
      const { error } = await (
        await authClient(token)
      ).rpc("issue_mobile_auth_handoff", {
        p_code_hash: hash,
        p_challenge: challenge,
        p_ciphertext: ciphertext,
      });
      if (error?.message.includes("handoff_rate_limited"))
        throw new ApiError(
          429,
          "rate_limited",
          "Too many pending sign-ins. Wait two minutes and try again.",
        );
      if (error) throw new ApiError(500, "handoff_failed", "Could not prepare mobile sign-in.");
    },
    redeem: async (code, verifier) => {
      const { data, error } = await (
        await authClient()
      ).rpc("redeem_mobile_auth_handoff", { p_code: code, p_verifier: verifier });
      if (error) throw new ApiError(500, "handoff_failed", "Could not redeem mobile sign-in.");
      return data?.[0] ?? null;
    },
  });
}
