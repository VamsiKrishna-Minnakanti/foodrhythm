import { createFileRoute } from "@tanstack/react-router";

async function handle(request: Request, path: string) {
  const { handleMobileRequest, supabaseAuthenticate } = await import("@/lib/mobile-api.server");
  return handleMobileRequest(request, path, {
    authenticate: supabaseAuthenticate,
    data: await import("@/lib/account-data.server"),
    ai: await import("@/lib/ai-estimates.server"),
  });
}

export const Route = createFileRoute("/api/mobile/v1/$")({
  server: {
    handlers: {
      GET: ({ request, params }) => handle(request, params._splat ?? ""),
      POST: ({ request, params }) => handle(request, params._splat ?? ""),
      PUT: ({ request, params }) => handle(request, params._splat ?? ""),
      DELETE: ({ request, params }) => handle(request, params._splat ?? ""),
    },
  },
});
