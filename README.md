# FuelUp

A calm, personal food tracker for **medically supervised** weight gain and restoration: log what you eat in plain words, see calories and how often you eat, and follow your weight toward a goal. An optional eating schedule and meal planner is there if you want more structure. It is not a weight-loss app.

- Six eating blocks a day, timed around your own shifts (any hours, including overnight) and work pattern: same days every week, rotating weekends, or changing week to week.
- Suggests foods you already like, from 79 recipes built around your preferences.
- Log what you ate in plain words ("a turkey sandwich and chocolate milk") and get an instant estimate, from a built-in list of everyday foods or an optional online search. A few bites counts, and there's a low-appetite mode with easier options.
- Short, gentle movement routines for morning stiffness, long shifts on your feet, and staying alert — not calorie burning.
- Scan a package's barcode or Nutrition Facts label with the camera, or log restaurant meals from built-in menus of 18 popular chains.
- Works offline, installs to the iPhone Home Screen, and keeps all data on your device. No account needed.

> **Medical safety.** FuelUp organizes meals; it isn't medical care. At a low BMI, increasing intake should be supervised because of the risk of refeeding syndrome. The calorie target stays blank until you enter one from your care team, and the app never raises it on its own.

## Using it on an iPhone
1. Open the FuelUp link in **Safari**.
2. Tap **Share** → **Add to Home Screen** → **Add**.
3. Open FuelUp from the Home Screen icon. After the first load it works without internet.

**Reminders:** iPhone only allows web-app notifications when FuelUp is installed to the Home Screen (iOS 16.4+), and without a server they only arrive while the app is open. For reminders that always arrive, use **Settings → Reminders → Export calendar (.ics)** and add the events to the Calendar app. Re-export after changing your schedule.

**Backups:** your data lives only in this browser on this phone. Use **Settings → Your data → Export backup** now and then (save it to Files or iCloud Drive). **Import backup** restores it.

## Screens
| Screen | What it's for |
|---|---|
| Today | Calories today, times eaten, time since you last ate, a "Log food" button, today's food, weight and goal progress (schedule mode: shift, next eating block, plan) |
| History | Every logged day; edit entries or add food to past days |
| Plan | 7-day plan: generate, regenerate (keeps locked and logged meals), swap, lock, scale portions, options |
| Recipes | 79 recipes plus your own; filters; scaling; favorites; "available at work"; your food preferences, dislikes, allergies and restrictions |
| Progress | Weight trend and milestones, intake history, eating-block consistency, appetite patterns, weekly/monthly tables |
| Grocery | Shopping list built from the plan (consolidated, minus pantry), checkboxes, copy/export, pantry |
| Move | Gentle 1–7 minute routines timed around your day (wake-up, mid-shift, after work, afternoon, bedtime) with a guided timer. Opened from the Today card |
| Settings | Profile, clinician targets, schedule, reminders, theme, backup/restore |

## Development
Requires Node 22+.
```bash
npm install
npm run dev          # http://localhost:5173
npm test             # unit tests (Vitest)
npm run build        # type-check + production build to dist/
npm run e2e          # end-to-end test of dist/ in an iPhone viewport (needs Playwright + Chromium installed)
```
See ARCHITECTURE.md for structure and decisions, ROADMAP.md for status, and HANDOFF.md for current state.

## Deploying to GitHub Pages
1. Create a GitHub repository and push this folder to its `main` branch.
2. In the repository, open **Settings → Pages** and set **Source** to **GitHub Actions**.
3. The included workflow (`.github/workflows/deploy.yml`) tests, builds and publishes on every push to `main`. The site appears at `https://<user>.github.io/<repo>/`.

The app uses relative paths and hash routing, so it works from any sub-path. A public Pages site is visible to anyone with the link, but it contains only the app: personal data stays on each device.

## Privacy
No accounts, analytics, ads or network calls with your data. Two optional exceptions, both to Open Food Facts (a free public food database): tapping "Search online" sends only the words you typed, and scanning a package sends only the barcode number. Photos are processed on the phone and never uploaded. The architecture leaves room for optional, opt-in cloud sync and AI features later.
