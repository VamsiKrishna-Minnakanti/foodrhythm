# FoodRhythm

FoodRhythm is a full-stack nutrition tracking, meal logging, and AI coaching web application and mobile API backend. It powers the live web app at [foodrhythm.lovable.app](https://foodrhythm.lovable.app) and serves as the web/API layer for the [FoodRhythm Mobile](https://github.com/VamsiKrishna-Minnakanti/foodrhythm-mobile) Android and iOS apps.

## Architecture & Companion Repositories

- **Web & API (`foodrhythm` — this repo):** TanStack Start, React 19, TypeScript, Tailwind CSS v4, Vite 8, and Supabase/PostgreSQL (with Drizzle).
- **Mobile Shell ([`foodrhythm-mobile`](https://github.com/VamsiKrishna-Minnakanti/foodrhythm-mobile)):** Cross-platform Android (Kotlin) and iOS (Swift) Capacitor 8 wrapper with a native Android `VeriSyncPlugin`.
- **Sync & Provenance SDK ([`verisync-kt`](https://github.com/VamsiKrishna-Minnakanti/verisync-kt)):** Pure-Kotlin offline-first sync and epistemic provenance SDK consumed by the Android host.

## Key Capabilities

- **Meal Logging, Food Search & Barcode Scanning:** Meal entry and editing (`src/routes/log.tsx`, `src/routes/meal.$id.tsx`), food search (`src/routes/search.tsx`), camera barcode scanning via ZXing (`@zxing/browser`, `src/routes/scan.tsx`), and nutrition reports with Recharts (`src/routes/reports.tsx`).
- **AI Meal Estimation & SaviAI Coach:** AI-assisted food/meal estimation (`src/lib/food-ai.functions.ts`, `src/lib/meal-ai.functions.ts`) and conversational nutrition coaching (`src/routes/coach.tsx`, `src/routes/api/coach.ts`).
- **Versioned Mobile API & Auth Contracts:** Dedicated `/api/mobile/v1/*` and `/api/public/mobile-auth/v1/*` routes with contract docs in [`docs/mobile-api-v1.md`](docs/mobile-api-v1.md) and [`docs/native-google-sign-in.md`](docs/native-google-sign-in.md).
- **VeriSync Native Bridge (`src/lib/verisync-bridge.ts`):** Serializes `MealEntry` records to the `MealRecord` schema expected by Android's `VeriSyncPlugin`, exposing `evaluateMealExport` (`ALLOW_VERIFIED` / `ALLOW_WITH_TAG` / `QUARANTINE`), `recordAiCorrection`, and `getTelemetrySnapshot`.
- **Account & Privacy Controls:** Profile settings, privacy policy, password reset, and self-service account deletion (`src/routes/delete-account.tsx`).

## Local Development

Requires Node.js 22+.

```sh
git clone https://github.com/VamsiKrishna-Minnakanti/foodrhythm.git
cd foodrhythm
npm install
npm run dev
```

### Scripts

- `npm run dev` — start local Vite dev server
- `npm run build` — production build
- `npm run test` — run Vitest unit test suite (`meal-sync`, `verisync-bridge`, `mobile-api`, `mobile-auth`, `nutrition`, `coach`, `foods`, `account-deletion`, routing)
- `npm run lint` — run ESLint
- `npm run format` — format with Prettier

## Status

Active development. Web app and versioned mobile APIs are live at [foodrhythm.lovable.app](https://foodrhythm.lovable.app); native Android VeriSync integration is wired via `src/lib/verisync-bridge.ts`, with mobile store distribution and real-device Google sign-in validation still in progress.
