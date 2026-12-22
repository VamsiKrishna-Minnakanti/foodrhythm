import { createFileRoute } from "@tanstack/react-router";
async function handle(request: Request, action: string) {
  const { productionHandoff } = await import("@/lib/mobile-auth.server");
  return productionHandoff(request, action);
}
export const Route = createFileRoute("/api/public/mobile-auth/v1/$")({
  server: {
    handlers: {
      POST: ({ request, params }) => handle(request, params._splat ?? ""),
      OPTIONS: ({ request, params }) => handle(request, params._splat ?? ""),
      GET: ({ request, params }) => handle(request, params._splat ?? ""),
    },
  },
});
