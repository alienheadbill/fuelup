# Roadmap

| Phase | Scope | Status |
|---|---|---|
| 1 | Architecture, IndexedDB store, navigation shell | ✅ Done — unit + e2e tested |
| 2 | Profile, onboarding, shift pattern/overrides, Today dashboard | ✅ Done |
| 3 | Food preferences, 79-recipe library, custom recipes, deterministic generator, planner | ✅ Done |
| 4 | Portion logging, low-appetite mode, leftovers, quick add | ✅ Done |
| 5 | Progress charts, appetite journal + correlations, grocery list + pantry | ✅ Done |
| 6 | PWA (manifest, icons, offline service worker), reminders, ICS export, GitHub Pages workflow | ✅ Done — deploy needs a GitHub repo (see HANDOFF) |
| 7 | Testing, accessibility, polish | ✅ First pass done; real-device iPhone check pending |
| 8 | Gentle movement routines (wake-up, shift breaks, after work, bedtime), guided timer, stiffness check-in | ✅ Done — unit + e2e tested |

## Next (proposed, not started)
1. Real-device test on iPhone (install to Home Screen, notifications, offline) — needs the user.
2. Optional encrypted cloud sync (implement `DataStore`), behind an explicit opt-in.
3. Optional AI meal ideas via user-supplied key (generator already isolated in lib/generator.ts).
4. Barcode / label entry for packaged foods.
5. "Share with my clinician" summary export (PDF of weights, intake averages, notes).
