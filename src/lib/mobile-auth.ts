import { z } from "zod";

export const MOBILE_RETURN_URL = "foodrhythm://auth-callback";
export const HANDOFF_TTL_SECONDS = 120;
export const MOBILE_ATTEMPT_TTL_MS = 10 * 60 * 1000;
const opaque = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
export const mobileEntrySchema = z
  .object({
    code_challenge: opaque,
    code_challenge_method: z.literal("S256"),
    state: z.string().regex(/^[A-Za-z0-9_-]{32,128}$/),
  })
  .strict();
export const issueHandoffSchema = mobileEntrySchema
  .extend({
    refresh_token: z.string().min(1).max(2000),
  })
  .strict();
export const redeemHandoffSchema = z
  .object({
    code: opaque,
    code_verifier: z.string().regex(/^[A-Za-z0-9._~-]{43,128}$/),
  })
  .strict();
export function base64url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}
export async function s256(value: string): Promise<string> {
  return base64url(
    new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))),
  );
}
export function randomCode(): string {
  return base64url(crypto.getRandomValues(new Uint8Array(32)));
}
export function mobileReturnUrl(code: string, state: string): string {
  const url = new URL(MOBILE_RETURN_URL);
  url.searchParams.set("code", code);
  url.searchParams.set("state", state);
  return url.toString();
}
