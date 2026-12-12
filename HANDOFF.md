# Handoff — current state (2026-12-11)

**Status:** v0.6.0. Tracking mode default; package scanning and restaurant menus added. All 114 unit tests and all 34 e2e steps pass (iPhone 13 viewport, light + dark, desktop layout, offline, reload persistence, backup round-trip, date rollover).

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

## Schedule model notes
- Two work-shift slots (keys `morning`/`evening`, user-named) + `off`; `enabled` hides unused slots. Pattern presets built by `buildCycle` in src/data/defaults.ts; 1–4 week cycles.
- Overnight support relies on `dayStartHour` (food-day boundary) and `dayMinutes()`: compare block times with the clock only through that helper.

## Food logging notes
- Food list: src/data/foodDb.ts (~210 entries, per default unit, with unit and size factors). Parser: src/lib/foodParser.ts (split → amount → match → resolve), fully tested in tests/foodParser.test.ts.
- Online search: src/lib/onlineFoods.ts → search.openfoodfacts.org (CORS allows the Pages origin). Only on user tap.
- "My foods" are derived from past logs (foodId mine:/off:), no separate store.

## Modes
- `settings.mode`: 'track' (default; TrackToday, History, frequency stats, gap nudges) or 'schedule' (Today with blocks, Planner, Schedule). Settings v2 migration moves older saves to 'track' once; switching is lossless.
- Frequency helpers in src/lib/stats.ts (eatingOccasions, frequencySeries, goalProgress).
- E2E note: after typing in a sheet, Chromium phone emulation offsets the visual viewport and mis-aims pointer clicks; the e2e uses dispatchEvent('click') for that one button.

## Scanning & restaurants
- Scanner: src/lib/scanner.ts (zxing-wasm barcode → Open Food Facts product API; fallback tesseract.js OCR) + src/lib/labelParser.ts (tested). OCR assets are copied from node_modules to public/ocr by scripts/copy-ocr.mjs (pre-dev/pre-build, git-ignored), excluded from precache and runtime-cached.
- Restaurant menus: src/data/restaurants.ts (approximate published values; review periodically). Chain context in foodParser.detectChain/parseMeal.
- E2E renders a Nutrition Facts label and an EAN-13 barcode to PNG and runs the real OCR/decoder; the product API is stubbed with page.route.

## Known issues / limitations
- OCR accuracy depends on the photo (flat, well lit, label filling the frame). Values are always user-confirmed.
- Restaurant values are approximate and can drift as menus change.
- Food estimates assume typical portions; mixed homemade dishes may need manual adjustment.
- Logged entries can be deleted (with undo) but not edited in place yet.
- One food-day boundary applies to every day. A night worker whose day-off wake time is earlier than that boundary would see those early meals counted on the previous day.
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
