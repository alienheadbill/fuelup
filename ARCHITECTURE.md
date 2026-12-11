# Architecture

```
src/
  types.ts              Domain model (all records JSON-serialisable)
  data/                 Seed content: defaults (schedules, settings), foods, ingredients (nutrition table), recipes (79)
  lib/                  Pure logic, unit-tested
    db.ts               DataStore interface + IndexedDB implementation (idb)
    dates.ts            Local-date math, food-day boundary, formatting
    schedule.ts         14-day shift pattern, day overrides, block timing
    generator.ts        Deterministic seeded meal planner, alternatives, candidate filtering
    preferences.ts      Dislike/allergy/restriction matching, preference scoring
    nutrition.ts        Recipe nutrition, portions, quantity formatting
    grocery.ts          Plan → consolidated shopping list, pantry subtraction
    stats.ts            Progress series, trends, appetite correlations (descriptive)
    backup.ts           JSON export/import validation, share/download
    ics.ts, reminders.ts Calendar export and notification helpers
  state/
    store.tsx           StoreProvider: loads all collections into memory, writes through to the DataStore
    actions.ts          Higher-level operations (log food, leftovers, plan, generate)
    hooks.ts            Hash router, live clock / "today", theme
  components/           UI primitives (ui.tsx), sheets (log, low-appetite, picker, quick add, weight), charts, safety notice
  screens/              Today, Planner, Library (+RecipeDetail, RecipeForm, foods), Progress, Journal, Grocery, Settings, Schedule, Onboarding
```

## Key decisions
- **Local-first, in-memory + write-through.** Data is small (years of logs ≈ a few MB), so the store loads everything at start and every mutation updates React state and IndexedDB. A future sync adapter can implement `DataStore` (or wrap it) without UI changes.
- **Built-in recipes live in code, custom recipes in IndexedDB.** App updates can improve recipes without migrations; user recipes are separate.
- **Nutrition from an ingredient table** keeps estimates consistent and powers grocery quantities.
- **Deterministic generator** (seeded PRNG, preference scoring, variety penalties, hard exclusions with graceful relaxation). Locked and already-logged blocks are never overwritten.
- **Food day** (`dayStartHour`, default 3 AM) so late-shift snacks count toward the right day.
- **Hash routing** so the app works from any GitHub Pages sub-path and offline.
- **Reminders**: in-app only (no push server). Calendar (.ics) export is the reliable fallback, especially on iOS.
- **Schema version** in settings and backups; `migrateSettings` fills new fields on load/import.
