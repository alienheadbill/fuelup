# Changelog

## 0.6.0 — 2026-12-12
Scan packages and log restaurant food.
- "Scan a label": take or choose a photo. FuelUp first reads the barcode and looks the product up in Open Food Facts; if there's no barcode or it isn't listed, it reads the Nutrition Facts panel on the phone (Tesseract OCR, served from this app, cached for offline use after first use). Numbers are always shown for checking before adding. Handles common OCR mistakes and European per-100 g tables. Scanned foods are remembered.
- Restaurant menus: ~150 popular items from 18 chains (McDonald's, Burger King, Wendy's, Taco Bell, Chick-fil-A, Subway, KFC, Popeyes, Chipotle, Domino's, Pizza Hut, Starbucks, Dunkin', Panda Express, Five Guys, Dairy Queen, Arby's, Whataburger) using published nutrition values, with a link to each chain's official nutrition page.
- Typing a restaurant name applies its menu to the items that follow ("McDonald's Big Mac, large fries and a Coke"); brand-only items like "Big Mac" work without the name. "Eating out?" lets you browse a chain's menu.
- Starbucks sizes (tall/grande/venti) understood.

## 0.5.1 — 2026-12-11
- "When did you eat it?" when logging: defaults to now, quick Now / 30 min / 1 hr / 2 hr ago buttons, or any time. Times after midnight stay with the right day.
- Editing an entry's time re-sorts the day and updates "last ate" and times-eaten counts.

## 0.5.0 — 2026-12-11
Simpler by default: just track what you eat.
- New default "Just track" mode: Today shows calories (and the target if set), how many times you've eaten, time since you last ate, a big "Log food" button, today's food by time, weight and goal progress. No shifts, eating blocks or meal plan.
- Goal weight (optional, no deadline) with a progress bar from your starting weight and your recent weekly trend.
- "How often" tracking: items within 30 minutes count as one time eating; Progress shows times per day and the longest gap between eating.
- Optional nudge after a set number of hours without eating, only during your waking hours (on Today, and as a reminder while the app is open).
- New History tab: every logged day, newest first; edit any entry (name, calories, protein, day, time) and add food to past days.
- New More tab: recipes, grocery list, movement routines, check-in, settings.
- The eating schedule, meal plan and shift setup still exist as an option (Settings → How you use FuelUp → Eating schedule). Setup asks which you prefer; existing data is kept.
- Sheet footers keep a minimum bottom padding so buttons are never flush with the screen edge.

## 0.4.0 — 2026-12-11
Log anything you ate, in plain words.
- "Describe it" logging: type e.g. "2 slices of pepperoni pizza and a large coke"; FuelUp splits it into items, reads amounts ("half a", "2 cups", "8 oz", "a couple"), sizes ("large") and units, and estimates calories, protein, carbs and fat for each.
- Built-in food list of ~210 everyday foods (fast food, takeout, snacks, drinks, staples) with typical portions; works offline.
- Every estimate is editable before logging (amount, size, unit, or pick another match); weak matches are labelled "Best guess"; unknown foods are never guessed silently.
- Optional online search for packaged and branded foods via Open Food Facts (free, no account), only when tapped; only the typed words are sent.
- Foods you enter yourself (or find online) are remembered and recognised next time.
- "How much did you eat?" portion buttons apply to the whole meal.
- Weekend rotations can be Saturday-only or Sunday-only; the day off next to it follows the day worked.

## 0.3.0 — 2026-12-11
Schedules now work for any job, not just the original one.
- Setup asks for your own shift name and hours (any times, including overnight), wake and bed times, an optional second shift type, or "not working right now".
- Eating times are spread across your waking day from your wake/bed times (original hand-tuned times kept when the defaults are left unchanged). "Suggest from wake & bed" in Schedule recomputes them anytime.
- Work-pattern presets: same days every week (pick the days), weekends on a rotation (every weekend, every other, 1 in 3, 1 in 4; choose your next working weekend; optional Friday/Monday off around it), changes week to week, not working. Every preset fills an editable 1–4 week grid.
- Overnight shifts: work hours and eating times are ordered across midnight, blocks during work are detected correctly, the "day starts at" boundary (now up to 11 AM) is set automatically when bedtimes run past midnight, calendar exports put after-midnight events on the right date, and movement routines follow along.
- Shift names come from your settings everywhere (calendar, plan, day editor); unused shift slots are hidden.
- Older saved settings are upgraded in place.

## 0.2.1 — 2026-12-11
- Personal profile details are no longer built into the code; they are entered during onboarding (all optional), including weight milestones.

## 0.2.0 — 2026-12-11
Added gentle movement routines.
- 7 routines (wake-up unstiffen, one-minute loosen-up, kitchen reset, after-shift legs and back, afternoon wake-up, wind-down, optional gentle strength) built from 30 low-intensity moves, each with an easier option.
- Routines are timed around each day's shift and eating blocks (follow day overrides): before breakfast, mid-shift and after work on work days, afternoon on days off, and before bed.
- Guided player: wall-clock countdown with pause, auto-advance on timed moves, "Done" for rep moves, side-switch cue, screen kept awake. Ending early saves partial credit.
- Today "Move gently" card, Move screen (today's routines, weekly count, settings), desktop nav item.
- Optional "stiffness when you woke up" journal rating; descriptive comparison of next-morning stiffness after days with vs without a routine.
- Optional inclusion in in-app reminders and the calendar export.
- No calorie-burn figures anywhere; safety note to check activity with the care team; strength routine off by default.
- Database v2 (new `movement` store, existing data preserved); backups include movement sessions and older backups still import.

## 0.1.0 — 2026-12-11
Initial complete version.
- Local-first data layer (IndexedDB) with JSON backup/restore and full erase.
- Onboarding with medical safety notice; profile (age, height, weight, optional milestones with no deadlines) entered on the device.
- Shift scheduling: morning/evening/off templates, alternating-weekend 14-day pattern, per-day overrides (shift, block times, enable/disable), month calendar, "day starts at" for late snacks.
- Today: current shift, next block hero, schedule with eaten / had-some states, totals, optional clinician target, weight + next milestone, leftovers, quick add, swap, low-appetite.
- Low-appetite mode: smaller portion, other liked foods, portable snacks, milk drinks, save for later.
- Portion logging (few bites, ¼, ½, ¾, full, custom %), nutrition from amount eaten, optional "save the rest".
- 79 recipes with ingredients, steps, storage, substitutions, scalable portions, estimated nutrition; custom recipes.
- Food preferences with distinct dislike / allergy / restriction handling.
- Deterministic weekly planner: regenerate, lock, swap, scale, prep-time filter, work-friendly meals during shifts, dinner→lunch leftovers, pantry/leftover preference.
- Grocery list from plan with consolidation, rounding, pantry subtraction, checkboxes, manual items, copy/export.
- Progress: weight chart with milestones, trends, calorie bars with target, 14-day block consistency grid, per-block finish rates, weekly/monthly tables.
- Appetite journal (all optional) with descriptive correlations after 7 paired days.
- PWA: installable, offline, update prompt; in-app reminders; ICS calendar export.
- Light/dark/system themes, reduced motion, large touch targets, responsive desktop layout.
- Tests: 52 unit tests (Vitest), 25-step Playwright e2e on iPhone viewport.

### Fixed during testing
- Sheet content could overlap its footer button and date fields could widen sheets past the screen.
- Progress consistency table overflowed phone width.
- Same-day weight entries could show the older value as latest.
- Toasts could cover sheet buttons (moved to top).
