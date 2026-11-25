import { z } from "zod";
import { mutationSchema } from "./meal-sync";
import { profileSchema } from "./coach";
import type { UserClient } from "./account-data.server";

// Versioned JSON API for native clients (/api/mobile/v1). Identity comes only from a
// validated Supabase bearer session; all private I/O uses that user's RLS client.
export const LIMITS = { json: 64 * 1024, photo: 6_500_000 } as const;

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

const baseHeaders = {
  "Cache-Control": "no-store",
  "Content-Type": "application/json; charset=utf-8",
};
export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: baseHeaders });
export const errorResponse = (e: ApiError) =>
  json(
    {
      error: {
        code: e.code,
        message: e.message,
        ...(e.details === undefined ? {} : { details: e.details }),
      },
    },
    e.status,
  );

export interface Session {
  userId: string;
  client: UserClient;
}
export interface Deps {
  authenticate: (token: string) => Promise<Session | null>;
  data: typeof import("./account-data.server");
  ai: Pick<typeof import("./ai-estimates.server"), "estimateFood" | "estimatePhoto">;
}

export async function readJson(request: Request, limit: number): Promise<unknown> {
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > limit)
    throw new ApiError(413, "payload_too_large", `Request body exceeds ${limit} bytes.`);
  if (!request.body) throw new ApiError(400, "invalid_json", "Request body must be JSON.");
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      throw new ApiError(413, "payload_too_large", `Request body exceeds ${limit} bytes.`);
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const c of chunks) {
    bytes.set(c, offset);
    offset += c.byteLength;
  }
  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new ApiError(400, "invalid_json", "Request body must be valid JSON.");
  }
}

const OWNER_KEYS = ["user_id", "userId", "owner", "owner_id"];
function rejectOwnerFields(body: unknown) {
  if (body && typeof body === "object" && OWNER_KEYS.some((k) => k in body))
    throw new ApiError(
      400,
      "owner_not_allowed",
      "Account is taken from the session; do not send a user ID.",
    );
}
function validate<S extends z.ZodType>(schema: S, body: unknown): z.output<S> {
  rejectOwnerFields(body);
  const parsed = schema.safeParse(body);
  if (!parsed.success)
    throw new ApiError(
      400,
      "validation_failed",
      "Request body is invalid.",
      parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    );
  return parsed.data;
}

const foodQuerySchema = z.object({ query: z.string().trim().min(2).max(300) });
const photoSchema = z.object({
  image: z.string().startsWith("data:image/").max(6_000_000),
  hint: z
    .string()
    .optional()
    .transform((h) => (h ?? "").slice(0, 300)),
});

type Handler = (ctx: { request: Request; session: Session; deps: Deps }) => Promise<unknown>;
const routes: Record<string, Partial<Record<string, Handler>>> = {
  meals: {
    GET: async ({ session, deps }) => ({
      meals: await deps.data.listMeals(session.client, session.userId),
    }),
  },
  "meals/mutations": {
    POST: async ({ request, session, deps }) =>
      deps.data.applyMealMutation(
        session.client,
        session.userId,
        validate(mutationSchema, await readJson(request, LIMITS.json)),
      ),
  },
  profile: {
    GET: async ({ session, deps }) => ({
      profile: await deps.data.readProfile(session.client, session.userId),
    }),
    PUT: async ({ request, session, deps }) =>
      deps.data.writeProfile(
        session.client,
        session.userId,
        validate(profileSchema, await readJson(request, LIMITS.json)),
      ),
  },
  "coach/messages": {
    GET: async ({ session, deps }) => ({
      messages: await deps.data.listCoachMessages(session.client, session.userId),
    }),
  },
  "estimates/food": {
    POST: async ({ request, deps }) =>
      deps.ai.estimateFood(validate(foodQuerySchema, await readJson(request, LIMITS.json))),
  },
  "estimates/photo": {
    POST: async ({ request, deps }) =>
      deps.ai.estimatePhoto(validate(photoSchema, await readJson(request, LIMITS.photo))),
  },
};

export async function handleMobileRequest(
  request: Request,
  path: string,
  deps: Deps,
): Promise<Response> {
  try {
    const route = routes[path.replace(/^\/+|\/+$/g, "")];
    if (!route) throw new ApiError(404, "not_found", "Unknown endpoint.");
    const handler = route[request.method];
    if (!handler)
      throw new ApiError(405, "method_not_allowed", "Method not allowed.", {
        allowed: Object.keys(route),
      });
    const token = request.headers.get("authorization")?.match(/^Bearer\s+(\S+)$/i)?.[1];
    if (!token) throw new ApiError(401, "unauthorized", "Missing bearer token.");
    const session = await deps.authenticate(token);
    if (!session) throw new ApiError(401, "unauthorized", "Session is invalid or expired.");
    return json(await handler({ request, session, deps }));
  } catch (e) {
    if (e instanceof ApiError) return errorResponse(e);
    if (e instanceof z.ZodError)
      return errorResponse(new ApiError(400, "validation_failed", "Request body is invalid."));
    const message = e instanceof Error ? e.message : "Unexpected error.";
    const status = /credits/i.test(message) ? 402 : /busy|too many/i.test(message) ? 429 : 500;
    if (status === 500) console.error("mobile api error", e);
    return errorResponse(
      new ApiError(
        status,
        status === 500 ? "server_error" : status === 402 ? "ai_credits_exhausted" : "rate_limited",
        message,
      ),
    );
  }
}

export async function supabaseAuthenticate(token: string): Promise<Session | null> {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("Server is not configured.");
  const { createClient } = await import("@supabase/supabase-js");
  const client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      headers: { Authorization: `Bearer ${token}` },
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  }) as unknown as UserClient;
  const { data, error } = await client.auth.getUser(token);
  return error || !data.user ? null : { userId: data.user.id, client };
}
