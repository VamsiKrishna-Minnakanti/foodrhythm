# FoodRhythm Mobile API v1 (draft)

Base URL: `https://<PUBLISHED_ORIGIN>/api/mobile/v1` — never the viewer-gated preview address.
Streaming coach chat stays at `POST https://<PUBLISHED_ORIGIN>/api/coach` (SSE, unchanged).

## Common rules
- **Auth:** every request needs `Authorization: Bearer <SUPABASE_ACCESS_TOKEN>`. The server validates it with Supabase Auth (`getUser`) and uses a client scoped to that user, so row-level security applies to every read/write. No service key is used or returned.
- **Identity:** the account always comes from the session. Request bodies containing `user_id`, `userId`, `owner` or `owner_id` are rejected with `400 owner_not_allowed`.
- **Body limits:** JSON bodies ≤ 64 KiB; photo estimate ≤ 6.5 MB (image data URL ≤ 6,000,000 chars). Larger → `413 payload_too_large`.
- **Headers:** all responses are `application/json` with `Cache-Control: no-store`.
- **Errors:** `{ "error": { "code": string, "message": string, "details"?: any } }`

| Status | code |
|---|---|
| 400 | `invalid_json`, `validation_failed` (details: `[{path, message}]`), `owner_not_allowed` |
| 401 | `unauthorized` (missing/invalid/expired bearer) |
| 402 | `ai_credits_exhausted` |
| 404 / 405 | `not_found` / `method_not_allowed` (details: `{allowed}`) |
| 413 | `payload_too_large` |
| 429 | `rate_limited` |
| 500 | `server_error` |

## Types
```ts
MealItem = { name: string≤300; grams: number≥0; gramsEstimated: boolean; nutritionEstimated?: boolean;
  kcalPer100, proteinPer100, carbsPer100, fatPer100: number≥0 }
Meal = { id: string 1..100; date: "YYYY-MM-DD"; mealType: "Breakfast"|"Lunch"|"Dinner"|"Snack";
  title: string≤300; items: MealItem[≤100]; oilTsp: number≥0; oilEstimated: boolean;
  source: "photo"|"search"; loggedAt: number (epoch ms) }
Profile = { name: string≤100; sex: "male"|"female"; age: 1..120; weightKg: 1..500; heightCm: 30..260;
  activity: "sedentary"|"light"|"moderate"|"very"|"extra";
  goal: "lose_fast"|"lose_slow"|"maintain"|"gain_slow"|"gain_fast" }
```
Estimated flags (`gramsEstimated`, `nutritionEstimated`, `oilEstimated`) must stay visible in clients until the user confirms.

## Endpoints
| Method & path | Request | Response 200 |
|---|---|---|
| `GET /meals` | — | `{ meals: Meal[] }` (all of the caller's meals) |
| `POST /meals/mutations` | `{ id, meal: Meal \| null, revision: string }` — `meal: null` deletes; `meal.id` must equal `id` | `{ revision }` — acknowledge your queued mutation only when the revision matches. Last successful save wins. |
| `GET /profile` | — | `{ profile: Profile \| null }` |
| `PUT /profile` | `Profile` | `{ saved: true }` |
| `GET /coach/messages` | — | `{ messages: [{ id, role: "user"\|"assistant", content }] }` oldest first |
| `POST /estimates/food` | `{ query: string 2..300 }` | `{ food: { name, grams, kcalPer100, proteinPer100, carbsPer100, fatPer100, gramsEstimated: true, nutritionEstimated: true }, notes }` (nutrition includes cooking oil) |
| `POST /estimates/photo` | `{ image: "data:image/...;base64,...", hint?: string (truncated to 300) }` | `{ title, items: MealItem[] (gramsEstimated: true), oilTsp (0..10, separate from items), notes }` |

### Streaming coach (existing)
`POST /api/coach` with bearer, body `{ text: string 1..2000, context: string ≤16000 }`; response `text/event-stream` of `data: {"type":"delta","text"}` / `{"type":"done"}` / `{"type":"error","message"}`. Errors before streaming are `{ error: string }` (legacy shape, kept for the web app).

## Native sign-in (Supabase Auth, existing providers)
Use the official Supabase SDKs (`supabase-kt`, `supabase-swift`) with `SUPABASE_URL=<SUPABASE_URL>` and `SUPABASE_PUBLISHABLE_KEY=<PUBLISHABLE_KEY>` (publishable key only). Send the resulting `access_token` as the bearer and let the SDK refresh it.

- **Email/password:** `signUp` (email confirmation is enabled — confirmation link lands on `https://<PUBLISHED_ORIGIN>`), `signInWithPassword`, `resetPasswordForEmail(redirectTo: "https://<PUBLISHED_ORIGIN>/reset-password")`.
- **Google:** recommended native flow is Google Sign-In (Android Credential Manager / GoogleSignIn-iOS) then `signInWithIdToken(provider: google, idToken, nonce)`. Still needed (not done in this draft): create Android and iOS OAuth client IDs `<GOOGLE_ANDROID_CLIENT_ID>`, `<GOOGLE_IOS_CLIENT_ID>` in Google Cloud and add them as authorized client IDs for the Google provider in the backend auth settings (the web flow uses the managed Lovable broker, which native apps cannot reuse). Step-by-step setup and code: `docs/native-google-sign-in.md`. Alternative: browser OAuth with a deep link `<APP_SCHEME>://auth-callback` added to the auth redirect allow-list.

## Not changed
Web server functions, `/api/coach`, routes, storage keys and database tables are unchanged; web and mobile share `src/lib/account-data.server.ts` and `src/lib/ai-estimates.server.ts`.
