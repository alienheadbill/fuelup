import type { Nutrition } from '../types';
import type { FoodEntry } from '../data/foodDb';
import { CHAINS, type Chain } from '../data/restaurants';
import { roundN, scaleN } from './nutrition';

// Turns free text like "2 slices of pepperoni pizza and a large coke" into estimated items.
// Fully offline and deterministic; every result is editable in the UI.

export interface ParsedItem {
  /** The words this item came from. */
  text: string;
  /** The food words left after removing amount/size/unit. */
  query: string;
  food: FoodEntry | null;
  alternatives: FoodEntry[];
  /** Amount in `unitKey` units. */
  amount: number;
  /** A key of food.units, or 'oz' / 'g' for weight. */
  unitKey: string;
  sizeKey: string | null;
  nutrition: Nutrition;
  /** Shown when we had to assume something about the amount. */
  note?: string;
  /** True when the food match is a weak, word-overlap guess. */
  lowConfidence?: boolean;
}

const NUMBER_WORDS: Record<string, number> = {
  a: 1, an: 1, one: 1, single: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  couple: 2, few: 3, several: 3, some: 1, dozen: 12, half: 0.5, quarter: 0.25, bite: 0.1, bites: 0.2,
};

const SIZE_WORDS: Record<string, string> = {
  mini: 'mini', small: 'small', little: 'small', kids: 'small', medium: 'medium', regular: 'medium', normal: 'medium',
  large: 'large', big: 'large', jumbo: 'large', huge: 'large', 'extra large': 'large', xl: 'large', family: 'family',
  tall: 'tall', grande: 'grande', venti: 'venti',
};
const GENERIC_SIZE: Record<string, number> = { mini: 0.4, small: 0.75, medium: 1, large: 1.35, family: 3, tall: 0.75, grande: 1, venti: 1.25 };

const WEIGHT_UNITS: Record<string, number> = { oz: 28.35, ounce: 28.35, g: 1, gram: 1, lb: 453.6, pound: 453.6 };

/** Words that are units in general (used before we know the food). */
const UNIT_WORDS = new Set([
  'slice', 'piece', 'pc', 'cup', 'bowl', 'plate', 'glass', 'can', 'bottle', 'box', 'bag', 'bar', 'pack', 'packet', 'pouch', 'handful', 'scoop',
  'tbsp', 'tablespoon', 'tsp', 'teaspoon', 'spoon', 'spoonful', 'oz', 'ounce', 'g', 'gram', 'lb', 'pound', 'serving', 'portion', 'order', 'side',
  'container', 'sleeve', 'pint', 'liter', 'stack', 'strip', 'link', 'stick', 'wedge', 'footlong', 'shot', 'drink', 'carton', 'jar', 'sandwich',
]);
const UNIT_ALIASES: Record<string, string> = { tablespoon: 'tbsp', teaspoon: 'tsp', ounce: 'oz', gram: 'g', pound: 'lb', pc: 'piece', pcs: 'piece', portion: 'serving', spoonful: 'tbsp', spoon: 'tbsp' };

const FILLER = /^(?:i\s+(?:had|ate|drank|got)|had|ate|drank|about|around|like|maybe|roughly|approx(?:imately)?|probably|just)\s+/;
const TRAILING = /\s+(?:for\s+(?:breakfast|lunch|dinner|a\s+snack|snack)|at\s+work|today|earlier|this\s+(?:morning|afternoon|evening))$/;

export function singular(w: string): string {
  if (w.length <= 3) return w;
  if (/ies$/.test(w)) return w.slice(0, -3) + 'y';
  if (/(ch|sh|x|ss|o)es$/.test(w)) return w.slice(0, -2);
  if (/s$/.test(w) && !/ss$/.test(w)) return w.slice(0, -1);
  return w;
}

const stem = (w: string) => singular(w).replace(/e$/, '');

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/½/g, ' 1/2').replace(/¼/g, ' 1/4').replace(/¾/g, ' 3/4').replace(/⅓/g, ' 1/3').replace(/⅔/g, ' 2/3')
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9&+.,;/%\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Split a description into item phrases, keeping known names like "mac and cheese" together. */
export function splitItems(text: string, foods: FoodEntry[]): string[] {
  let s = normalize(text).replace(/\n/g, ',');
  const protectedAliases = Array.from(new Set(foods.flatMap((f) => f.aliases).filter((a) => /\band\b|&|\bwith\b|\+/.test(a)))).sort((a, b) => b.length - a.length);
  for (const a of protectedAliases) {
    const re = new RegExp(`\\b${a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'g');
    s = s.replace(re, a.replace(/ and /g, ' _and_ ').replace(/&/g, '_amp_').replace(/ with /g, ' _with_ ').replace(/\+/g, '_plus_'));
  }
  return s
    .split(/\s*(?:,|;|\+|&|\band\b|\bwith\b|\bplus\b|\balso\b|\bthen\b)\s*/)
    .map((p) => p.replace(/_and_/g, 'and').replace(/_amp_/g, '&').replace(/_with_/g, 'with').replace(/_plus_/g, '+').trim())
    .map((p) => p.replace(FILLER, '').replace(TRAILING, '').trim())
    .filter((p) => p.length > 0 && !/^(?:a|an|the|some)$/.test(p));
}

function parseNumber(tok: string): number | null {
  if (/^\d+(\.\d+)?$/.test(tok)) return Number(tok);
  const frac = tok.match(/^(\d+)\/(\d+)$/);
  if (frac && Number(frac[2]) > 0) return Number(frac[1]) / Number(frac[2]);
  return null;
}

interface Amount {
  qty: number | null;
  size: string | null;
  /** The size word as typed ("big"), in case it is really part of a name ("big mac"). */
  sizeWord?: string;
  unit: string | null;
  rest: string;
}

/** Pull amount, size and unit words off the front of a phrase. */
export function parseAmount(phrase: string): Amount {
  let toks = phrase.split(' ').filter(Boolean);
  let qty: number | null = null;
  let size: string | null = null;
  let sizeWord: string | undefined;
  let unit: string | null = null;

  // "a few bites of", "a couple of", "half a", "half of a", "1 1/2", "2x"
  const takeQty = () => {
    const t0 = toks[0];
    if (!t0) return;
    const n0 = parseNumber(t0.replace(/x$/, ''));
    if (n0 !== null) {
      toks = toks.slice(1);
      const n1 = toks[0] ? parseNumber(toks[0]) : null;
      qty = n1 !== null && n1 < 1 ? n0 + n1 : n0;
      if (n1 !== null && n1 < 1) toks = toks.slice(1);
      return;
    }
    if (t0 === 'a' || t0 === 'an') {
      if (NUMBER_WORDS[toks[1]] !== undefined && toks[1] !== 'a') {
        // "a couple", "a few", "a dozen", "a half", "a bite", "a few bites"
        if (toks[1] === 'few' && (toks[2] === 'bites' || toks[2] === 'bite')) {
          qty = 0.2;
          toks = toks.slice(3);
        } else {
          qty = NUMBER_WORDS[toks[1]];
          toks = toks.slice(2);
        }
      } else {
        qty = 1;
        toks = toks.slice(1);
      }
    } else if (NUMBER_WORDS[t0] !== undefined) {
      qty = NUMBER_WORDS[t0];
      toks = toks.slice(1);
      if ((t0 === 'few' || t0 === 'couple') && (toks[0] === 'bites' || toks[0] === 'bite')) {
        qty = 0.2;
        toks = toks.slice(1);
      }
    }
    if (toks[0] === 'of') toks = toks.slice(1);
    // "half a sandwich", "half of a pizza" → 0.5 × 1
    if (qty !== null && (toks[0] === 'a' || toks[0] === 'an')) toks = toks.slice(1);
  };
  takeQty();
  if (qty !== null && qty < 1 && toks.length && parseNumber(toks[0]) === null) {
    // "half 2 sandwiches" is not a thing; leave as is
  }

  // size
  if (toks[0] === 'extra' && toks[1] === 'large') {
    size = 'large';
    toks = toks.slice(2);
  } else if (SIZE_WORDS[toks[0]]) {
    size = SIZE_WORDS[toks[0]];
    sizeWord = toks[0];
    toks = toks.slice(1);
    if (toks[0] === 'size' || toks[0] === 'sized') toks = toks.slice(1);
  }

  // unit: "<unit> of …" always; a general unit word followed by more words
  if (toks.length > 1) {
    const u = singular(toks[0]);
    if (toks[1] === 'of' || UNIT_WORDS.has(u)) {
      unit = UNIT_ALIASES[u] ?? u;
      toks = toks.slice(toks[1] === 'of' ? 2 : 1);
      // "slices of a large pizza"
      if (toks[0] === 'a' || toks[0] === 'an' || toks[0] === 'the') toks = toks.slice(1);
      if (!size && SIZE_WORDS[toks[0]]) {
        size = SIZE_WORDS[toks[0]];
        toks = toks.slice(1);
      }
    }
  }
  // "8oz steak" / "200g rice"
  const glued = toks[0]?.match(/^(\d+(?:\.\d+)?)(oz|g|lb)$/);
  if (glued && qty === null) {
    qty = Number(glued[1]);
    unit = glued[2];
    toks = toks.slice(1);
  }
  return { qty, size, sizeWord, unit, rest: toks.join(' ').replace(/^of\s+/, '').trim() };
}

/** How well a food matches the query words (0 = not at all). */
export function matchScore(query: string, food: FoodEntry): number {
  const q = query.trim();
  if (!q) return 0;
  const qTokens = q.split(' ').map(stem);
  let best = 0;
  for (const a of [...food.aliases, food.name.toLowerCase()]) {
    if (q === a) return 200 + a.length;
    const aTokens = a.split(' ').map(stem);
    const qJoined = ` ${qTokens.join(' ')} `;
    const aJoined = ` ${aTokens.join(' ')} `;
    if (qJoined.includes(aJoined)) best = Math.max(best, 80 + a.length * 2);
    else if (aJoined.includes(qJoined) && q.length >= 3) best = Math.max(best, 50 + q.length);
    else {
      const shared = qTokens.filter((t) => t.length > 2 && aTokens.includes(t)).length;
      if (shared) best = Math.max(best, (shared / Math.max(qTokens.length, aTokens.length)) * 40);
    }
  }
  return best;
}

/** Below this a match is not offered at all; below CONFIDENT it is shown as a best guess. */
export const MIN_SCORE = 20;
export const CONFIDENT = 60;

/**
 * Find a restaurant mentioned in a phrase ("a big mac from mcdonalds", "wendys frosty").
 * Returns the chain and the phrase with the restaurant words removed.
 */
export function detectChain(phrase: string): { chain: Chain | null; rest: string } {
  const all = CHAINS.flatMap((c) => c.aliases.map((a) => ({ c, a: a.replace(/[’']/g, '') }))).sort((x, y) => y.a.length - x.a.length);
  for (const { c, a } of all) {
    const re = new RegExp(`(?:\\b(?:from|at|of|a|an)\\s+)?\\b${a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}s?\\b`);
    if (re.test(phrase)) {
      return { chain: c, rest: phrase.replace(re, ' ').replace(/\s+/g, ' ').trim() };
    }
  }
  return { chain: null, rest: phrase };
}

export function rankFoods(query: string, foods: FoodEntry[], limit = 8, chain: string | null = null): { food: FoodEntry; score: number }[] {
  return foods
    .filter((food) => !chain || !food.restaurant || food.restaurant === chain)
    .map((food) => {
      let score = matchScore(query, food) + (food.source === 'mine' ? 5 : 0);
      // In a restaurant's context its own menu wins; otherwise generic foods are preferred
      // unless the words are brand-specific ("big mac").
      if (food.restaurant) score += chain === food.restaurant ? (score > 0 ? 60 : 0) : -40;
      return { food, score };
    })
    .filter((x) => x.score >= MIN_SCORE)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export function unitOptions(food: FoodEntry): string[] {
  const keys = Object.keys(food.units);
  if (food.grams) for (const w of ['oz', 'g']) if (!keys.includes(w)) keys.push(w);
  return keys;
}

/** Number of default units for an amount in some unit and size. */
export function multiplier(food: FoodEntry, amount: number, unitKey: string, sizeKey: string | null): number {
  let units: number;
  if (food.units[unitKey] !== undefined) units = amount * food.units[unitKey];
  else if (WEIGHT_UNITS[unitKey] && food.grams) units = (amount * WEIGHT_UNITS[unitKey]) / food.grams;
  else units = amount;
  if (sizeKey) units *= food.sizes?.[sizeKey] ?? GENERIC_SIZE[sizeKey] ?? 1;
  return units;
}

export function itemNutrition(food: FoodEntry, amount: number, unitKey: string, sizeKey: string | null): Nutrition {
  return roundN(scaleN(food.per, multiplier(food, amount, unitKey, sizeKey)));
}

/** Build a fully resolved item for a food (used for parsing and when the user picks another match). */
export function resolveItem(text: string, query: string, food: FoodEntry, amt: Pick<Amount, 'qty' | 'unit' | 'size'>, alternatives: FoodEntry[] = []): ParsedItem {
  let amount = amt.qty ?? 1;
  let unitKey = food.unit;
  let note: string | undefined;
  if (amt.unit) {
    const u = amt.unit;
    if (food.units[u] !== undefined || (WEIGHT_UNITS[u] && food.grams)) unitKey = UNIT_ALIASES[u] ?? u;
    else note = `Counted as ${amount === 1 ? 'one' : amount} × ${food.label}`;
  }
  // Size words are kept only when they mean something for this food (or generally).
  const sizeKey = amt.size && (food.sizes?.[amt.size] !== undefined || GENERIC_SIZE[amt.size] !== undefined) ? amt.size : null;
  if (!Number.isFinite(amount) || amount <= 0) amount = 1;
  return { text, query, food, alternatives, amount, unitKey, sizeKey, nutrition: itemNutrition(food, amount, unitKey, sizeKey), note };
}

export function parseMeal(text: string, foods: FoodEntry[]): ParsedItem[] {
  let chain: Chain | null = null;
  const out: ParsedItem[] = [];
  for (const raw of splitItems(text, foods)) {
    // A restaurant mentioned in a phrase applies to it and to the phrases after it.
    const found = detectChain(raw);
    if (found.chain) chain = found.chain;
    const phrase = found.rest;
    if (!phrase || /^(?:a|an|the|some|food|meal)$/.test(phrase)) continue;
    out.push(parseOne(phrase, foods, chain?.id ?? null));
  }
  return out;
}

function parseOne(phrase: string, foods: FoodEntry[], chain: string | null): ParsedItem {
  {
    const amt = parseAmount(phrase);
    let query = amt.rest || phrase;
    let ranked = rankFoods(query, foods, 8, chain);
    // A "size" word may be part of the name: "big mac", "little cheeseburger".
    if (amt.sizeWord) {
      const named = rankFoods(`${amt.sizeWord} ${query}`, foods, 1, chain)[0];
      if (named && named.score >= 150 && (!ranked.length || named.score > ranked[0].score)) {
        ranked = [named, ...ranked.filter((r) => r.food.id !== named.food.id)];
        query = `${amt.sizeWord} ${query}`;
        amt.size = null;
      }
    }
    // The unit may be part of a known name: "a bowl of cereal" is the cereal-with-milk entry.
    if (amt.unit) {
      const whole = rankFoods(`${amt.unit} of ${query}`, foods, 1, chain)[0];
      if (whole && whole.score >= 200) {
        ranked = [whole, ...ranked.filter((r) => r.food.id !== whole.food.id)];
        query = `${amt.unit} of ${query}`;
        amt.unit = null;
      }
    }
    // A unit word we didn't recognise may actually be part of the food name ("bar" in "granola bar").
    if (amt.unit && (!ranked.length || ranked[0].score < 80)) {
      const alt = `${amt.unit} ${query}`.trim();
      const r2 = rankFoods(alt, foods, 8, chain);
      if (r2.length && (!ranked.length || r2[0].score > ranked[0].score)) {
        ranked = r2;
        query = alt;
        amt.unit = null;
      }
    }
    // "footlong sub": a leading word that is one of the matched food's own units.
    if (ranked.length && !amt.unit) {
      const first = singular(query.split(' ')[0]);
      if (ranked[0].food.units[first] !== undefined && first !== ranked[0].food.unit && query.split(' ').length > 1) amt.unit = first;
    }
    if (!ranked.length) {
      return { text: phrase, query, food: null, alternatives: [], amount: amt.qty ?? 1, unitKey: amt.unit ?? 'serving', sizeKey: amt.size, nutrition: { calories: 0, protein: 0, carbs: 0, fat: 0 } };
    }
    const item = resolveItem(phrase, query, ranked[0].food, amt, ranked.slice(1).map((r) => r.food));
    return ranked[0].score < CONFIDENT ? { ...item, lowConfidence: true } : item;
  }
}

/** "2 slices", "1 medium serving", "8 oz". */
export function amountLabel(item: Pick<ParsedItem, 'amount' | 'unitKey' | 'sizeKey'>): string {
  const n = Math.round(item.amount * 100) / 100;
  const unit = n === 1 ? item.unitKey : pluralUnit(item.unitKey);
  return `${n}${item.sizeKey ? ` ${item.sizeKey}` : ''} ${unit}`;
}

function pluralUnit(u: string): string {
  if (['oz', 'g', 'tbsp', 'tsp', 'lb'].includes(u)) return u;
  if (/(ch|sh|x|s)$/.test(u)) return u + 'es';
  if (/[^aeiou]y$/.test(u)) return u.slice(0, -1) + 'ies';
  if (u === 'potato') return 'potatoes';
  return u + 's';
}
