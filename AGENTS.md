<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## FoodRhythm decisions
- Signed-in meals use owner-scoped server functions with RLS, per-account local caches and durable mutation queues; realtime and focus refresh remote changes. Guest meals import only through explicit ownership confirmation to avoid account leakage. Last successful save wins for concurrent edits to the same meal.
- Signed-in profiles sync explicitly through owner-scoped server functions and hydrate the local profile at sign-in.
- Nutrition is stored per 100 g with grams + a `gramsEstimated` flag per amount, so corrections recompute instantly and AI guesses stay visible until confirmed.
- Photo meal estimation runs in a server function (src/lib/meal-ai.functions.ts) through the AI gateway; never call the model from the browser.
- Text food estimates use a server function and validated per-100 g nutrition including oil; retain a separate nutrition-estimated flag so confirming grams cannot imply verified nutrition.
- Native Android/iOS shells live in mobile/ as an independent Capacitor package loading a configured published HTTPS origin; TanStack server code stays hosted. Keep app features web-standard and never use the viewer-gated preview address for distribution.
- The coach uses one account-owned conversation, authenticated streaming HTTP, AI Elements message parts, and saves completed responses only; full saved history is loaded with pagination.
- Native clients use versioned JSON routes under /api/mobile/v1 (one splat route → src/lib/mobile-api.server.ts) sharing server-only helpers with web server functions; identity only from a validated bearer with a user-scoped RLS client (never supabaseAdmin or caller user IDs), bounded bodies, structured errors, no-store. Contract in docs/mobile-api-v1.md; /api/coach stays the streaming route.
- Managed Google mobile sign-in uses a same-origin browser entry at /auth/mobile and encrypted 120-second S256-bound escrow under /api/public/mobile-auth/v1; narrow database RPCs enforce authenticated issuance and atomic single-use redemption without service-role clients, because browser cookies do not establish a Capacitor WebView session. Keep callbacks fixed, tokens out of URLs/logs, and document native bridge wiring separately.
- Account deletion calls an authenticated, parameterless database RPC that atomically removes the caller's auth identity and all owned records; the client then clears only that account's local cache, query state, and local session. Never accept an account ID from the deletion caller.
