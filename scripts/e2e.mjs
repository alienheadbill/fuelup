// End-to-end check of the built app in a phone viewport.
// Usage: npm run build && npm run e2e   (serves dist/ on :4173 via `vite preview`)
// Optional: SHOTS=dir to save screenshots.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
const { chromium, devices } = createRequire(import.meta.url)('playwright');

const PORT = 4173;
const URL = `http://localhost:${PORT}/`;
const SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

let failures = 0;
let currentPage = null;
const results = [];
async function step(name, fn) {
  try {
    await fn();
    results.push(`  ✓ ${name}`);
  } catch (e) {
    failures++;
    if (SHOTS && currentPage) await currentPage.screenshot({ path: `${SHOTS}/fail-${failures}.png` }).catch(() => {});
    results.push(`  ✗ ${name}\n      ${String(e.message ?? e).split('\n').slice(0, 30).join('\n      ')}`);
  }
}
function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}
const shot = async (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png` });

async function waitForServer() {
  for (let i = 0; i < 50; i++) {
    try {
      const r = await fetch(URL);
      if (r.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('preview server did not start');
}


// ── Test images: a Nutrition Facts label and an EAN-13 barcode, rendered in a page ──
async function renderToPng(browser, html, out, selector) {
  const p = await browser.newPage({ deviceScaleFactor: 2 });
  await p.setContent(`<html><body style="margin:0;background:#fff">${html}</body></html>`);
  await p.locator(selector).screenshot({ path: out });
  await p.close();
  return out;
}
const LABEL_HTML = `<div id="lab" style="width:330px;padding:12px 14px;border:2px solid #000;font-family:Helvetica,Arial,sans-serif;color:#000">
  <div style="font-size:34px;font-weight:900">Nutrition Facts</div>
  <div style="font-size:16px">8 servings per container</div>
  <div style="font-size:16px;font-weight:700;border-bottom:8px solid #000;padding-bottom:4px">Serving size 2/3 cup (55g)</div>
  <div style="font-size:13px;font-weight:700">Amount per serving</div>
  <div style="font-size:30px;font-weight:900;border-bottom:4px solid #000">Calories 230</div>
  <div style="font-size:16px;border-bottom:1px solid #000"><b>Total Fat</b> 8g</div>
  <div style="font-size:16px;border-bottom:1px solid #000">Sodium 160mg</div>
  <div style="font-size:16px;border-bottom:1px solid #000"><b>Total Carbohydrate</b> 37g</div>
  <div style="font-size:16px;border-bottom:1px solid #000">Total Sugars 12g</div>
  <div style="font-size:16px"><b>Protein</b> 3g</div>
</div>`;
function ean13Svg(code) {
  const L = ['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'];
  const G = ['0100111','0110011','0011011','0100001','0011101','0111001','0000101','0010001','0001001','0010111'];
  const R = L.map((c) => c.replace(/./g, (b) => (b === '0' ? '1' : '0')));
  const parity = ['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL'][Number(code[0])];
  let bits = '101';
  for (let i = 1; i <= 6; i++) bits += (parity[i - 1] === 'L' ? L : G)[Number(code[i])];
  bits += '01010';
  for (let i = 7; i <= 12; i++) bits += R[Number(code[i])];
  bits += '101';
  const m = 4, q = 40;
  const rects = [...bits].map((b, i) => (b === '1' ? `<rect x="${q + i * m}" y="20" width="${m}" height="170" fill="#000"/>` : '')).join('');
  return `<svg id="bc" xmlns="http://www.w3.org/2000/svg" width="${bits.length * m + 2 * q}" height="230" style="background:#fff">${rects}<text x="50%" y="220" font-size="22" text-anchor="middle" font-family="monospace">${code}</text></svg>`;
}

const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' });
let serverExited = false;
server.on('exit', () => (serverExited = true));
try {
  await new Promise((r) => setTimeout(r, 1500));
  if (serverExited) throw new Error(`Could not start vite preview on port ${PORT} — is another preview server already running?`);
  await waitForServer();
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2, acceptDownloads: true, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  page.setDefaultTimeout(6000);
  currentPage = page;
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  // Friday 2026-12-11, 10:20 AM — week A, morning shift.
  await page.clock.install({ time: new Date('2026-12-11T10:20:00') });
  await page.goto(URL);

  const kcal = async () => Number((await page.getByTestId('kcal-today').innerText()).replace(/,/g, ''));
  const goto = async (hash) => { await page.evaluate((h) => (location.hash = h), hash); await page.waitForTimeout(250); };

  await step('onboarding shows safety notice and requires acknowledgement', async () => {
    await page.getByText('refeeding syndrome').waitFor();
    assert(await page.getByRole('button', { name: 'Continue' }).isDisabled(), 'continue should be disabled');
    await shot(page, '01-onboarding');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Continue' }).click();
    assert((await page.getByLabel('Current weight').inputValue()) === '', 'no personal details built in');
    await page.getByLabel('Age').fill('30');
    await page.getByLabel('Height feet').fill('5');
    await page.getByLabel('Height inches').fill('6');
    await page.getByLabel('Current weight').fill('120');
    await page.getByLabel('Weight milestones').fill('125, 130, 135');
    await page.getByRole('button', { name: 'Continue' }).click();
    // Mode step: this user plans around their shifts.
    await page.getByRole('radio', { name: /Plan around my schedule/ }).check();
    await page.getByRole('button', { name: 'Continue' }).click();
    // Shifts step: keep the default first shift (6 AM–2 PM), no second shift.
    await page.getByText('Your shifts').waitFor();
    await shot(page, '01b-shifts');
    await page.getByRole('button', { name: 'Continue' }).click();
    // Pattern step: default is every other weekend, next one worked = next weekend.
    await page.getByText('Your work pattern').waitFor();
    await page.getByText('Your pattern — tap any day to change it').waitFor();
    await shot(page, '01c-pattern');
    await page.getByRole('button', { name: 'Start using FuelUp' }).click();
    await page.getByText("Today's schedule").waitFor();
  });

  await step('today shows the morning-shift schedule with a plan and no target', async () => {
    await page.getByText('Morning shift').first().waitFor();
    for (const t of ['5:30 AM', '9:00 AM', '11:30 AM', '2:30 PM', '5:30 PM', '8:30 PM']) await page.getByText(t, { exact: true }).first().waitFor();
    await page.getByText('No calorie target set').waitFor();
    assert((await kcal()) === 0, 'starts at 0 kcal');
    assert((await page.getByText('Nothing planned', { exact: true }).count()) === 0, 'all blocks planned');
    await shot(page, '02-today');
  });

  let afterHalf = 0;
  await step('log the next meal at half portion', async () => {
    await page.getByRole('button', { name: 'Log it' }).click();
    await page.getByRole('radio', { name: '½ portion' }).click();
    const preview = Number((await page.getByText(/^~[\d,]+ kcal$/).last().innerText()).replace(/[~, kcal]/g, ''));
    await shot(page, '03-log-sheet');
    await page.getByRole('button', { name: 'Log this amount' }).click();
    await page.waitForTimeout(200);
    afterHalf = await kcal();
    assert(afterHalf === preview && afterHalf > 0, `expected ${preview}, got ${afterHalf}`);
    await page.getByText('Had some').first().waitFor();
  });

  await step('low-appetite mode: a few bites of the planned meal', async () => {
    await page.getByRole('button', { name: 'Low appetite' }).first().click();
    await page.getByText('Something else you like').waitFor();
    await page.getByText('A portable snack').waitFor();
    await page.getByText('A milk drink or smoothie').waitFor();
    await shot(page, '04-low-appetite');
    await page.getByRole('button', { name: 'A few bites' }).click();
    await page.getByRole('button', { name: 'Log this amount' }).click();
    await page.waitForTimeout(200);
    assert((await kcal()) > afterHalf, 'few bites added calories');
  });

  await step('low-appetite mode: save the meal for later', async () => {
    await page.getByRole('button', { name: 'Low appetite' }).first().click();
    await page.getByRole('button', { name: /^Save .* for later$/ }).click();
    await page.getByText('Saved for later', { exact: true }).first().waitFor();
  });

  await step('describe a meal in plain words and log the estimate', async () => {
    const before = await kcal();
    await page.getByRole('button', { name: 'Quick add food' }).click();
    await page.getByLabel('What did you have?').fill('2 slices of pepperoni pizza and a large coke');
    await page.getByText('Pepperoni pizza', { exact: true }).waitFor();
    await page.getByText('Soda', { exact: true }).waitFor();
    const total = async () => Number((await page.getByTestId('describe-total').innerText()).replace(/[~, kcal]/g, ''));
    assert((await total()) === 995, `estimate 620 + 375, got ${await total()}`);
    // Edit an amount: 3 slices instead of 2
    await page.getByLabel('Amount of Pepperoni pizza').fill('3');
    await page.waitForTimeout(100);
    assert((await total()) === 1305, `after edit ${await total()}`);
    // Ate half of it
    await page.getByRole('radio', { name: '½' }).click();
    assert((await total()) === 653, `half ${await total()}`);
    await shot(page, '03b-describe');
    await page.getByRole('button', { name: /^Log 2 items/ }).click();
    await page.waitForTimeout(250);
    const after = await kcal();
    assert(after - before >= 652 && after - before <= 654, `logged ${after - before}`);
  });

  await step('unknown food: enter it once, recognised next time', async () => {
    const before = await kcal();
    await page.getByRole('button', { name: 'Quick add food' }).click();
    await page.getByLabel('What did you have?').fill('staff meal special');
    await page.getByText(/Not sure what/).waitFor();
    await page.getByRole('button', { name: 'Enter it myself' }).click();
    await page.getByLabel(/^Calories for/).fill('250');
    await page.getByLabel(/^Protein for/).fill('15');
    await page.getByRole('button', { name: /^Log 1 item/ }).click();
    await page.waitForTimeout(250);
    assert((await kcal()) === before + 250, 'custom food adds 250');
    await page.getByRole('button', { name: 'Quick add food' }).click();
    await page.getByLabel('What did you have?').fill('a staff meal special');
    await page.getByText(/your earlier entry/).waitFor();
    await page.getByRole('button', { name: 'Close' }).click();
  });

  await step('scan a nutrition label photo (on-device OCR)', async () => {
    const before = await kcal();
    const img = await renderToPng(browser, LABEL_HTML, `${process.env.SHOTS || '/tmp'}/label-fixture.png`, '#lab');
    await page.getByRole('button', { name: 'Quick add food' }).click();
    await page.getByRole('button', { name: 'Scan a label' }).click();
    await page.getByTestId('scan-input').setInputFiles(img);
    await page.getByText('Read from the label — check these').waitFor({ timeout: 90_000 });
    assert((await page.getByLabel('Label calories').inputValue()) === '230', `calories read ${await page.getByLabel('Label calories').inputValue()}`);
    assert((await page.getByLabel('Label protein grams').inputValue()) === '3', 'protein read');
    assert((await page.getByLabel('Label carbs grams').inputValue()) === '37', 'carbs read');
    assert((await page.getByLabel('Serving size (from the label)').inputValue()).includes('2/3 cup'), 'serving size read');
    await page.getByLabel('What is it?').fill('Test granola');
    await page.getByLabel('Servings you had').fill('2');
    await shot(page, '19-scan-label');
    await page.getByRole('button', { name: 'Add to meal' }).click();
    await page.getByText('Test granola', { exact: true }).waitFor();
    await page.getByRole('button', { name: /^Log 1 item/ }).dispatchEvent('click');
    await page.waitForTimeout(250);
    assert((await kcal()) === before + 460, `2 servings × 230, got ${(await kcal()) - before}`);
  });

  await step('scan a barcode photo and look the product up', async () => {
    const before = await kcal();
    // Deterministic stand-in for the Open Food Facts product API.
    await page.route('**/api/v2/product/**', (route) => route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ status: 1, product: { code: '3017624010701', product_name: 'Hazelnut spread', brands: 'TestBrand', serving_quantity: 15, serving_size: '1 tbsp (15 g)', nutriments: { 'energy-kcal_100g': 539, proteins_100g: 6.3, carbohydrates_100g: 57.5, fat_100g: 30.9 } } }),
    }));
    const img = await renderToPng(browser, ean13Svg('3017624010701'), `${process.env.SHOTS || '/tmp'}/barcode-fixture.png`, '#bc');
    await page.getByRole('button', { name: 'Quick add food' }).click();
    await page.getByRole('button', { name: 'Scan a label' }).click();
    await page.getByTestId('scan-input').setInputFiles(img);
    await page.getByText('Hazelnut spread (TestBrand)').waitFor({ timeout: 60_000 });
    await page.getByRole('button', { name: 'Add to meal' }).click();
    await page.getByRole('button', { name: /^Log 1 item/ }).dispatchEvent('click');
    await page.waitForTimeout(250);
    assert((await kcal()) === before + 81, `15 g of 539 kcal/100 g ≈ 81, got ${(await kcal()) - before}`);
    await page.unroute('**/api/v2/product/**');
  });

  await step('restaurant food: typed with the chain name, and picked from a menu', async () => {
    await page.getByRole('button', { name: 'Quick add food' }).click();
    await page.getByLabel('What did you have?').fill("McDonald's Big Mac and large fries");
    await page.getByText("Big Mac (McDonald's)", { exact: true }).waitFor();
    await page.getByText("McDonald's fries", { exact: true }).waitFor();
    const total = Number((await page.getByTestId('describe-total').innerText()).replace(/[~, kcal]/g, ''));
    assert(total === 1070, `590 + 480, got ${total}`);
    await page.getByRole('button', { name: 'Eating out?' }).click();
    await page.getByRole('button', { name: "Wendy's", exact: true }).click();
    await page.getByRole('link', { name: /Official nutrition info/ }).waitFor();
    await page.getByRole('button', { name: /^Chocolate Frosty/ }).click();
    await page.getByText("Chocolate Frosty (Wendy's)", { exact: true }).waitFor();
    await shot(page, '20-eat-out');
    const total2 = Number((await page.getByTestId('describe-total').innerText()).replace(/[~, kcal]/g, ''));
    assert(total2 === 1540, `+ frosty 470, got ${total2}`);
    await page.getByRole('button', { name: 'Close', exact: true }).click();
  });

  await step('swap the next meal', async () => {
    const heroName = async () => page.locator('section').first().locator('div.text-\\[22px\\]').innerText();
    const before = await heroName();
    await page.getByRole('button', { name: 'Swap meal' }).first().click();
    const first = page.getByRole('dialog').locator('ul li button').first();
    const pick = (await first.innerText()).split('\n')[0];
    await first.click();
    await page.waitForTimeout(200);
    const after = await heroName();
    assert(after === pick && after !== before, `hero ${before} → ${after}, picked ${pick}`);
  });

  await step('log weight', async () => {
    await page.getByRole('button', { name: /Weight/ }).first().click();
    await page.getByLabel('Weight in pounds').fill('120.6');
    await page.getByRole('button', { name: 'Save' }).click();
    await page.getByText('120.6', { exact: true }).first().waitFor();
  });

  await step('planner: week view, lock a meal, regenerate keeps it', async () => {
    await goto('#/plan');
    await page.getByText('Meal plan').first().waitFor();
    const lockBtn = page.getByRole('button', { name: /^Lock Dinner on Dec 12/ });
    await lockBtn.click();
    const locked = page.getByRole('button', { name: /^Unlock Dinner on Dec 12/ });
    await locked.waitFor();
    const row = locked.locator('xpath=..');
    const nameBefore = await row.innerText();
    await shot(page, '05-planner');
    await page.getByRole('button', { name: 'Regenerate' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Regenerate' }).click();
    await page.waitForTimeout(300);
    const nameAfter = await page.getByRole('button', { name: /^Unlock Dinner on Dec 12/ }).locator('xpath=..').innerText();
    assert(nameBefore === nameAfter, 'locked meal unchanged');
  });

  await step('planner options: prep-time filter applies', async () => {
    await page.getByRole('button', { name: 'Planner options' }).click();
    await page.getByRole('radio', { name: '15 min' }).click();
    await page.getByRole('button', { name: 'Apply and regenerate' }).click();
    await page.getByText('≤ 15 min prep').waitFor();
  });

  await step('library: search, open recipe, scale, favorite', async () => {
    await goto('#/library');
    await page.getByLabel('Search recipes').fill('milkshake');
    await page.getByText('Chocolate milkshake').click();
    await page.getByText('Ingredients').waitFor();
    await page.getByText(/1½ cups vanilla ice cream/).waitFor();
    await page.getByRole('button', { name: 'Increase servings to make' }).click();
    await page.getByText(/2¼ cups vanilla ice cream/).waitFor();
    await page.getByRole('button', { name: 'Add to favorites' }).click();
    await page.getByRole('button', { name: 'Remove from favorites' }).waitFor();
    await shot(page, '06-recipe');
  });

  await step('foods: add an allergy and it flags recipes', async () => {
    await goto('#/library/foods');
    await page.getByText('Peanut butter as a spread').waitFor();
    await page.getByRole('button', { name: 'Add a food' }).click();
    await page.getByPlaceholder('e.g. Chicken nuggets').fill('Peanuts');
    await page.getByRole('dialog').locator('select').first().selectOption('allergy');
    await page.getByRole('button', { name: 'Save' }).click();
    await page.getByRole('dialog').waitFor({ state: 'detached' });
    await page.getByText('Allergy', { exact: true }).waitFor();
    await goto('#/library/recipe/pb-oat-cookies');
    await page.getByText(/contains peanuts \(allergy\)/).waitFor();
  });

  await step('grocery: build list, check item, move one to pantry', async () => {
    await goto('#/grocery');
    await page.getByRole('button', { name: 'Build list' }).click();
    await page.waitForTimeout(300);
    const boxes = page.getByRole('checkbox');
    const n = await boxes.count();
    assert(n > 5, `expected items, got ${n}`);
    await boxes.first().check();
    await page.getByText(/1 of \d+ checked/).waitFor();
    await page.getByRole('button', { name: 'Have it' }).first().click();
    await shot(page, '07-grocery');
    await goto('#/grocery/pantry');
    await page.getByText('plenty').first().waitFor();
  });

  await step('journal check-in saves', async () => {
    await goto('#/journal/2026-12-11');
    await page.getByRole('radiogroup', { name: 'Hunger' }).getByRole('radio', { name: '2' }).click();
    await page.getByRole('radiogroup', { name: 'Cannabis use' }).getByRole('radio', { name: 'Yes' }).click();
    await page.getByLabel('Sleep hours').fill('6.5');
    await page.getByRole('button', { name: 'Save check-in' }).click();
    await page.getByText('hunger 2 · 6.5 h sleep').waitFor();
  });

  await step('move: Today suggests the mid-shift routine; guided timer runs to completion', async () => {
    await goto('#/today');
    await page.getByText(/Move gently · 10:00 AM/).waitFor();
    await page.getByRole('button', { name: 'Start Kitchen reset' }).click();
    await page.getByText('Move 1 of 6').waitFor();
    await page.getByText(/Gentle range only/).waitFor();
    const t0 = Number((await page.getByLabel(/seconds left/).getAttribute('aria-label')).split(' ')[0]);
    await page.clock.runFor(5_000);
    const t1 = Number((await page.getByLabel(/seconds left/).getAttribute('aria-label')).split(' ')[0]);
    assert(t1 <= t0 - 4, `timer counts down (${t0} → ${t1})`);
    await page.getByRole('button', { name: 'Pause' }).click();
    await page.clock.runFor(3_000);
    const t2 = Number((await page.getByLabel(/seconds left/).getAttribute('aria-label')).split(' ')[0]);
    assert(t2 === t1, 'paused timer holds');
    await page.getByRole('button', { name: 'Resume' }).click();
    await page.clock.runFor((t2 + 1) * 1000); // first move ends by itself
    await page.getByText('Move 2 of 6').waitFor();
    await shot(page, '12-move-player');
    for (let i = 0; i < 5; i++) await page.getByRole('button', { name: /Skip to next move|Finish routine/ }).click({ timeout: 3000 });
    await page.getByText('Done — nice.').waitFor();
    await goto('#/move');
    await page.getByText('Gentle on purpose').waitFor();
    await page.getByText(/1\s*routine this week/).waitFor();
    await shot(page, '13-move');
  });

  await step('move: rep-based moves wait for Done; ending early saves partial credit', async () => {
    await page.getByRole('button', { name: 'Start Wake-up unstiffen' }).first().click();
    await page.getByText('Move 1 of 11').waitFor();
    await page.getByRole('button', { name: 'Skip to next move' }).click();
    await page.getByRole('button', { name: 'Skip to next move' }).click();
    await page.getByText('1 each side, 3 breaths').waitFor(); // rep step
    await page.clock.runFor(60_000);
    await page.getByText('Move 3 of 11').waitFor(); // did not auto-advance
    await page.getByRole('button', { name: 'Done', exact: true }).click();
    await page.getByText('Move 4 of 11').waitFor();
    await page.getByRole('button', { name: 'End routine' }).click();
    await page.getByText('Did some').waitFor();
    await page.getByText(/2\s*routines this week/).waitFor();
  });

  await step('journal has the optional morning stiffness rating', async () => {
    await goto('#/journal/2026-12-11');
    await page.getByRole('radiogroup', { name: 'Stiffness when you woke up' }).getByRole('radio', { name: '4' }).click();
    await page.getByRole('button', { name: 'Save check-in' }).click();
  });

  await step('progress renders weight, nutrition, consistency and patterns', async () => {
    await goto('#/progress');
    await page.getByText('Milestones').waitFor();
    await page.getByText(/Log your weight a couple of times/).waitFor();
    await page.getByRole('button', { name: 'Log', exact: true }).click();
    await page.getByLabel('Weight in pounds').fill('119.8');
    await page.locator('input[type=date]').fill('2026-12-04');
    await page.getByRole('button', { name: 'Save' }).click();
    await page.getByRole('img', { name: /Calories logged per day/ }).waitFor();
    await page.getByRole('img', { name: /Weight over/ }).waitFor();
    await page.getByText(/Patterns appear after 7 days/).waitFor();
    await shot(page, '08-progress');
  });

  await step('settings: clinician target shows on Today', async () => {
    await goto('#/settings');
    await page.getByLabel('Daily calorie target').fill('2000');
    await page.getByRole('button', { name: 'Save target' }).click();
    await goto('#/today');
    await page.getByText('kcal of 2,000').waitFor();
    await page.getByRole('progressbar').waitFor();
  });

  let backupPath;
  await step('export backup downloads valid JSON', async () => {
    await goto('#/settings');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export backup' }).click()]);
    backupPath = await dl.path();
    const json = JSON.parse(readFileSync(backupPath, 'utf8'));
    assert(json.app === 'fuelup' && json.data.logs.length >= 3, 'backup contents');
  });

  await step('schedule override: today becomes a day off', async () => {
    await goto('#/settings/schedule/2026-12-11');
    await page.getByRole('dialog').getByRole('radio', { name: 'Off' }).click();
    await page.keyboard.press('Escape');
    await shot(page, '09-schedule');
    await goto('#/today');
    await page.getByText('Day off').first().waitFor();
    await page.getByText('3:30 PM', { exact: true }).waitFor();
  });

  await step('erase all, then import restores data', async () => {
    await goto('#/settings');
    await page.getByRole('button', { name: 'Erase all data…' }).click();
    await page.getByRole('button', { name: 'Erase everything' }).click();
    await page.getByText('refeeding syndrome').waitFor(); // back to onboarding
    // Re-onboard quickly, then import.
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByRole('button', { name: 'Start using FuelUp' }).click();
    await goto('#/settings');
    await page.getByTestId('import-input').setInputFiles(backupPath);
    await page.getByRole('button', { name: 'Replace data' }).click();
    await goto('#/today');
    await page.getByText('kcal of 2,000').waitFor();
    assert((await kcal()) > 250, 'logs restored');
  });

  await step('data persists across reload', async () => {
    const before = await kcal();
    await page.reload();
    await page.getByTestId('kcal-today').waitFor();
    assert((await kcal()) === before, 'same total after reload');
  });

  await step('date transition: 12:30 AM still counts as yesterday, 3:05 AM is a new day', async () => {
    await page.clock.setSystemTime(new Date('2026-12-12T00:30:00'));
    await page.clock.runFor(31_000);
    assert((await kcal()) > 0, 'still Friday totals after midnight');
    await page.getByText(/Friday/).first().waitFor();
    await page.clock.setSystemTime(new Date('2026-12-12T03:05:00'));
    await page.clock.runFor(31_000);
    await page.getByText(/Saturday/).first().waitFor();
    assert((await kcal()) === 0, 'new day starts at 0');
  });

  await step('works offline after first load', async () => {
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.reload(); // let the SW control the page
    await page.getByTestId('kcal-today').waitFor();
    await ctx.setOffline(true);
    await page.reload();
    await page.getByTestId('kcal-today').waitFor();
    await goto('#/library');
    await page.getByText('Library').first().waitFor();
    await ctx.setOffline(false);
  });

  await step('dark mode renders', async () => {
    await goto('#/settings');
    await page.getByRole('radio', { name: 'Dark' }).click();
    await goto('#/today');
    const theme = await page.evaluate(() => document.documentElement.dataset.theme);
    assert(theme === 'dark', 'dark theme applied');
    await shot(page, '10-today-dark');
  });

  await step('desktop layout shows side navigation', async () => {
    await page.setViewportSize({ width: 1280, height: 860 });
    await goto('#/plan');
    await page.locator('nav[aria-label="Main"]').first().getByText('Settings').waitFor();
    await shot(page, '11-desktop-plan');
  });

  await step('another user: just tracking (the default)', async () => {
    const ctx3 = await browser.newContext({ ...devices['iPhone 13'], reducedMotion: 'reduce' });
    const p3 = await ctx3.newPage();
    p3.setDefaultTimeout(6000);
    currentPage = p3;
    p3.on('pageerror', (e) => errors.push('[user3] ' + String(e)));
    await p3.clock.install({ time: new Date('2026-12-11T12:00:00') });
    await p3.goto(URL);
    await p3.getByRole('checkbox').check();
    await p3.getByRole('button', { name: 'Continue' }).click();
    await p3.getByLabel('Current weight').fill('120');
    await p3.getByLabel('Goal weight').fill('135');
    await p3.getByRole('button', { name: 'Continue' }).click();
    await p3.getByText('How do you want to use FuelUp?').waitFor();
    assert(await p3.getByRole('radio', { name: /Just track what I eat/ }).isChecked(), 'tracking is the default');
    await p3.getByRole('button', { name: 'Start using FuelUp' }).click();
    // Tracking Today: no schedule, big log button, goal progress.
    await p3.getByText("What you've eaten today").waitFor();
    assert((await p3.getByText("Today's schedule").count()) === 0, 'no schedule in tracking mode');
    await p3.getByText('Nothing logged yet today').first().waitFor();
    await p3.getByText('15.0 lb to go').waitFor();
    await p3.getByRole('navigation').last().getByText('History').waitFor();
    await shot(p3, '16-track-today-empty');
    // Log in plain words
    await p3.getByRole('button', { name: 'Log food' }).click();
    assert((await p3.getByText('Eating block').count()) === 0, 'no block picker in tracking mode');
    await p3.getByLabel('What did you have?').fill('a turkey sandwich and chocolate milk');
    await p3.getByText('Turkey sandwich', { exact: true }).waitFor();
    // Say when it was eaten: 11:15 (45 min before "now" = 12:00)
    await p3.getByText('When did you eat it?').waitFor();
    await p3.getByLabel('Time eaten').fill('11:15');
    // After typing, Chromium's phone emulation offsets the visual viewport (like an on-screen
    // keyboard) and mis-aims pointer clicks by that offset; activate the button directly.
    await p3.getByRole('button', { name: /^Log 2 items/ }).dispatchEvent('click');
    await p3.waitForTimeout(250);
    const kcal3 = async () => Number((await p3.getByTestId('kcal-today').innerText()).replace(/,/g, ''));
    assert((await kcal3()) === 558, `350 + 208, got ${await kcal3()}`);
    await p3.getByText(/eaten 1 time/).waitFor();
    await p3.getByText(/Last ate 45 min ago/).waitFor();
    await p3.getByText('11:15 AM', { exact: true }).waitFor();
    // Four hours later: gentle nudge
    await p3.clock.runFor(4 * 60 * 60 * 1000);
    await p3.getByText(/It's been 4 hr 45 min since you last ate/).waitFor();
    await shot(p3, '17-track-today-nudge');
    // Edit an entry
    await p3.getByRole('button', { name: /^Edit Turkey sandwich/ }).click();
    await p3.getByLabel('Calories').fill('400');
    await p3.getByLabel('Time eaten').fill('13:30'); // actually had it at 1:30 PM
    await p3.getByRole('button', { name: 'Save' }).dispatchEvent('click');
    await p3.waitForTimeout(200);
    assert((await kcal3()) === 608, `after edit ${await kcal3()}`);
    await p3.getByText('1:30 PM', { exact: true }).waitFor();
    // Two separate times now: the sandwich at 1:30 PM and the milk at 11:15 AM
    await p3.getByText(/eaten 2 times/).waitFor();
    await p3.getByText(/Last ate 2 hr 30 min ago/).waitFor();
    // History
    await p3.getByRole('navigation').last().getByText('History').click();
    await p3.getByText(/Ate 2 times/).waitFor();
    await p3.getByRole('button', { name: 'Add food to this day' }).waitFor();
    await shot(p3, '18-history');
    // Progress shows how often, not eating blocks
    await p3.getByRole('navigation').last().getByText('Progress').click();
    await p3.getByText('How often you eat').waitFor();
    assert((await p3.getByText(/Eating blocks/).count()) === 0, 'no block grid in tracking mode');
    await p3.getByText('135 lb').first().waitFor();
    // More → Settings: switch to schedule mode and back
    await p3.getByRole('navigation').last().getByText('More').click();
    await p3.getByText('Grocery list').waitFor();
    await p3.getByRole('button', { name: /^Settings Targets/ }).click();
    await p3.getByRole('radio', { name: 'Eating schedule' }).click();
    await p3.evaluate(() => (location.hash = '#/today'));
    await p3.getByText("Today's schedule").waitFor();
    await p3.evaluate(() => (location.hash = '#/settings'));
    await p3.getByRole('radio', { name: 'Just track' }).click();
    await p3.evaluate(() => (location.hash = '#/today'));
    await p3.getByText("What you've eaten today").waitFor();
    currentPage = page;
    await ctx3.close();
  });

  await step('another user: night shift, same days every week', async () => {
    const ctx2 = await browser.newContext({ ...devices['iPhone 13'], reducedMotion: 'reduce' });
    const p2 = await ctx2.newPage();
    p2.setDefaultTimeout(6000);
    currentPage = p2;
    p2.on('pageerror', (e) => errors.push('[user2] ' + String(e)));
    await p2.clock.install({ time: new Date('2026-12-11T10:20:00') }); // Friday
    await p2.goto(URL);
    await p2.getByRole('checkbox').check();
    await p2.getByRole('button', { name: 'Continue' }).click();
    await p2.getByRole('button', { name: 'Continue' }).click();
    await p2.getByRole('radio', { name: /Plan around my schedule/ }).check();
    await p2.getByRole('button', { name: 'Continue' }).click();
    await p2.getByLabel('First shift name').fill('Night shift');
    await p2.getByLabel('Starts').fill('22:00');
    await p2.getByLabel('Ends').fill('06:00');
    await p2.getByText('Overnight shift — ends the next morning.').waitFor();
    await p2.getByLabel('Wake up on these days').fill('14:00');
    await p2.getByLabel('Usually go to bed').first().fill('07:00');
    await p2.getByRole('button', { name: 'Continue' }).click();
    await p2.getByRole('radio', { name: /Same days every week/ }).check();
    await p2.getByRole('button', { name: 'Saturday', exact: true }).click(); // also works Saturdays
    await p2.getByRole('button', { name: /^Saturday: Night/ }).waitFor();
    await p2.getByRole('button', { name: 'Start using FuelUp' }).click();
    await p2.getByText("Today's schedule").waitFor();
    const pill = await p2.getByRole('button', { name: /Night shift/ }).first().innerText();
    assert(/Night shift/.test(pill) && pill.includes('10:00 PM–6:00 AM'), `shift pill: ${pill}`);
    // Eating times come from wake 2 PM / bed 7 AM, and run past midnight in order.
    for (const t of ['2:30 PM', '6:00 AM']) await p2.getByText(t, { exact: true }).first().waitFor();
    const times = await p2.locator('ol li .tabular').allInnerTexts();
    assert(times[0].includes('2:30 PM') && times[times.length - 1].includes('6:00 AM'), `order: ${times.join(', ')}`);
    await shot(p2, '14-night-today');
    // Late-night: 2 AM Saturday is still Friday's food day.
    await p2.clock.setSystemTime(new Date('2026-12-12T02:00:00'));
    await p2.clock.runFor(31_000);
    await p2.getByText(/Friday/).first().waitFor();
    // Schedule shows the pattern and suggests nothing extra (day start already set).
    await p2.evaluate(() => (location.hash = '#/settings/schedule'));
    await p2.getByText('Same days every week').waitFor();
    assert((await p2.getByText(/Starting the day at/).count()) === 0, 'day start already adjusted');
    assert((await p2.locator('select').last().inputValue()) === '8', 'day starts at 8 AM');
    await shot(p2, '15-night-schedule');
    currentPage = page;
    await ctx2.close();
  });

  await step('no console errors', async () => {
    const real = errors.filter((e) => !/Failed to load resource|ERR_INTERNET_DISCONNECTED/.test(e));
    assert(real.length === 0, real.join('\n'));
  });

  await browser.close();
} finally {
  server.kill();
}
console.log(results.join('\n'));
console.log(failures ? `\n${failures} step(s) failed` : '\nAll e2e steps passed');
process.exit(failures ? 1 : 0);
