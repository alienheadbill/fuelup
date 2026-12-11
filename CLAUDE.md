# FuelUp — project instructions

Personal, local-first nutrition & eating-schedule PWA for weight restoration (React + TS + Vite + Tailwind 4 + IndexedDB).
Read HANDOFF.md first for current state, then ROADMAP.md.

## Non-negotiable product rules
- Calorie target is clinician-entered only: never set, suggest, or auto-increase it in code.
- No shame language, streaks, "missed"/"failed" wording. Partial portions are always valid.
- Never recommend fasting, restriction or compensatory eating. Don't diagnose.
- Nutrition is always labelled as an estimate.
- Health data stays on-device by default (IndexedDB). No network calls with user data.

## Commands
- `npm run dev` — dev server
- `npm test` — Vitest unit tests (tests/)
- `npm run build && npm run e2e` — Playwright end-to-end run against the built app (port 4173 must be free). `SHOTS=dir` saves screenshots.
- `node scripts/make-icons.mjs` — regenerate PWA icons

## Conventions
- Domain logic lives in `src/lib/*` as pure functions with tests; screens stay thin.
- All persistence goes through `useStore()` (src/state/store.tsx) → `DataStore` interface (src/lib/db.ts).
- Dates are local `YYYY-MM-DD` keys; use helpers in lib/dates.ts (DST-safe). "Today" = food day (`dayStartHour`).
- Recipe nutrition is computed from `src/data/ingredients.ts`; add ingredients there, never hard-code recipe calories.
