# Handoff — current state (2026-12-11)

**Status:** v0.2.0. Phases 1–8 complete (Phase 8 = gentle movement routines). All 62 unit tests and all 28 e2e steps pass (iPhone 13 viewport, light + dark, desktop layout, offline, reload persistence, backup round-trip, date rollover).

## Verified
- Unit (Vitest): dates/DST, shift pattern & overrides, block timing, recipe integrity (79 recipes, plausible nutrition, no seeded dislikes), portion math, generator (determinism, locks, exclusions incl. allergies, work-friendly blocks, prep filter, leftovers), grocery (batches, consolidation, pantry), backup validation, stats/correlations, ICS.
- E2E (`npm run e2e`): every main screen and flow listed in scripts/e2e.mjs; no console errors; no horizontal overflow at 390 px on any route.

## Not yet verified (needs the user / a real device)
- Install to an actual iPhone Home Screen, iOS notifications, and Safari IndexedDB persistence.
- Screen-reader pass with VoiceOver (semantic roles/labels were added, not tested with AT).
- GitHub Pages deploy (no remote repository exists yet).

## Movement feature notes
- Content in src/data/routines.ts; scheduling in src/lib/movement.ts; screens in src/screens/Move.tsx and components/MoveCard.tsx.
- Deliberately low-intensity and framed around stiffness/alertness, never calories (a unit test enforces no calorie/burn wording). Strength routine is opt-in with a care-team caution.
- Mobile reaches Move from the Today card (bottom bar kept at 5 tabs per iOS convention); desktop has a nav item.

## Known issues / limitations
- Reminders fire only while the app is open (no push server by design). ICS export is the fallback; it does not auto-update when the schedule changes.
- Nutrition values are estimates from a typical-ingredient table.
- Custom recipes must use ingredients from the built-in ingredient table (or manual nutrition).
- Changing a day's shift does not re-plan that day's meals automatically. Regenerate in Plan.
- Correlations need ≥ 7 days with both a check-in and logged food; they are descriptive only.
- `npm run e2e` relies on the globally installed Playwright (not a package dependency) and needs port 4173 free.

## Next actionable tasks
1. User: push to GitHub and enable Pages (README → Deploying); install on iPhone and try a day of logging.
2. Collect feedback on recipe suggestions and wording; adjust seed preferences/recipes.
3. Roadmap items in ROADMAP.md → Next.
