// Reads nutrition numbers out of OCR text from a Nutrition Facts panel (US format, plus the
// common European "per 100 g" table). OCR is imperfect, so every value is shown to the user
// for confirmation before anything is logged.

export interface LabelValues {
  calories: number | null;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
  servingSize: string | null;
  servingsPerContainer: number | null;
  /** Values are per 100 g (European tables) rather than per serving. */
  per100g: boolean;
  /** How many of calories/protein/carbs/fat were found. */
  found: number;
}

/** Fix common OCR confusions inside a number: O→0, l/I/|→1, S→5, B→8, comma decimals. */
export function ocrNumber(raw: string): number | null {
  const fixed = raw
    .replace(/[Oo]/g, '0')
    .replace(/[lI|]/g, '1')
    .replace(/S/g, '5')
    .replace(/B/g, '8')
    .replace(/,(\d{1,2})$/, '.$1')
    .replace(/,/g, '');
  if (!/^\d+(\.\d+)?$/.test(fixed)) return null;
  const n = Number(fixed);
  return Number.isFinite(n) ? n : null;
}

const NUM = '([0-9OoIlSB|][0-9OoIlSB|.,]*)';

function first(text: string, patterns: RegExp[], max: number): number | null {
  for (const re of patterns) {
    const m = text.match(re);
    if (m) {
      const n = ocrNumber(m[m.length - 1]);
      if (n !== null && n <= max) return n;
    }
  }
  return null;
}

export function parseNutritionLabel(raw: string): LabelValues {
  // Normalise whitespace but keep line breaks, which separate rows of the panel.
  const text = raw.replace(/\r/g, '').replace(/[ \t]+/g, ' ');
  const lower = text.toLowerCase();

  const per100g = /per\s*100\s*(g|ml)\b/i.test(text) && !/serving\s*size/i.test(text);

  let calories = first(
    text,
    [
      new RegExp(`calories(?!\\s*from)[^0-9A-Za-z]{0,8}${NUM}`, 'i'),
      new RegExp(`calories\\s*\\n\\s*${NUM}`, 'i'),
      new RegExp(`(?:energy|energie)[^\\n]*?${NUM}\\s*kcal`, 'i'),
      new RegExp(`${NUM}\\s*kcal`, 'i'),
    ],
    3000,
  );
  // "Calories 230" sometimes reads as "Calories 2300" when % signs bleed in; keep plausible values.
  if (calories !== null && calories > 2000 && !per100g) calories = Math.round(calories / 10);

  const protein = first(text, [new RegExp(`prot[eo1i]{1,2}n?s?[^0-9A-Za-z]{0,6}${NUM}\\s*[g9q]?`, 'i')], 200);
  const carbs = first(
    text,
    [
      new RegExp(`total\\s*carb[a-z.]*[^0-9A-Za-z]{0,6}${NUM}\\s*[g9q]`, 'i'),
      new RegExp(`carbohydrates?[^0-9A-Za-z]{0,6}${NUM}\\s*[g9q]`, 'i'),
      new RegExp(`carbs?[^0-9A-Za-z]{0,6}${NUM}\\s*[g9q]`, 'i'),
    ],
    500,
  );
  const fat = first(
    text,
    [
      new RegExp(`total\\s*fat[^0-9A-Za-z]{0,6}${NUM}\\s*[g9q]`, 'i'),
      new RegExp(`(?:^|\\n)\\s*fat[^0-9A-Za-z]{0,6}${NUM}\\s*[g9q]`, 'i'),
    ],
    300,
  );

  const sizeMatch = text.match(/serving\s*size\s*:?\s*([^\n%]{1,40})/i);
  // OCR often reads the "g" in "(55g)" as a 9: "(559)" → "(55g)".
  const servingSize = sizeMatch ? sizeMatch[1].replace(/\s+/g, ' ').trim().replace(/\((\d+?)\s?9\)/, '($1g)') : null;

  let servingsPerContainer: number | null = null;
  const spc1 = lower.match(/(?:about\s*)?([0-9.]+)\s*servings?\s*per\s*(?:container|package|pack|bag|box)/);
  const spc2 = lower.match(/servings?\s*per\s*(?:container|package|pack|bag|box)\s*:?\s*(?:about\s*)?([0-9.]+)/);
  const spc = spc1 ?? spc2;
  if (spc) {
    const n = ocrNumber(spc[1]);
    if (n !== null && n > 0 && n < 200) servingsPerContainer = n;
  }

  const found = [calories, protein, carbs, fat].filter((v) => v !== null).length;
  return { calories, protein, carbs, fat, servingSize, servingsPerContainer, per100g, found };
}

/** Grams in a serving-size string like "2/3 cup (55g)" or "1 bar (40 g)". */
export function servingGrams(servingSize: string | null): number | null {
  if (!servingSize) return null;
  const m = servingSize.match(/\(?\s*([0-9.]+)\s*g\b/i);
  return m ? Number(m[1]) : null;
}
