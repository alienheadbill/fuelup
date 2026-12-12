import { useEffect, useMemo, useRef, useState } from 'react';
import type { BlockId, DateKey, Nutrition } from '../types';
import { FOOD_DB, type FoodEntry } from '../data/foodDb';
import { CHAINS, RESTAURANT_FOODS, type Chain } from '../data/restaurants';
import { scanFoodPhoto, type ScanResult, type ScanStage } from '../lib/scanner';
import { servingGrams } from '../lib/labelParser';
import { amountLabel, itemNutrition, multiplier, parseMeal, rankFoods, resolveItem, unitOptions, type ParsedItem } from '../lib/foodParser';
import { myFoodsFromLogs, searchOnlineFoods } from '../lib/onlineFoods';
import { PORTIONS, formatKcal, recipeNutrition, sumN } from '../lib/nutrition';
import { useStore } from '../state/store';
import { clockNow, useActions } from '../state/actions';
import { Button, Field, IconButton, NumberInput, Segmented, Sheet, cx, inputClass, useToast } from './ui';
import { Icon } from './Icon';
import { NutritionLine, RecipeRow, WhenField, encouragement, type LoggableItem } from './sheets';

interface Row extends ParsedItem {
  key: string;
  online?: { state: 'idle' | 'loading' | 'done' | 'error'; results: FoodEntry[]; message?: string };
  showAlternatives?: boolean;
  manual?: { name: string; kcal: number | null; protein: number | null };
  /** Added by scanning or from a restaurant menu: kept while the text box changes. */
  pinned?: boolean;
}

let rowSeq = 0;
const withKey = (i: ParsedItem): Row => ({ ...i, key: `r${++rowSeq}` });

/**
 * Log anything: describe it in plain words and FuelUp estimates each item, or pick a recipe /
 * recent item. Estimates are editable before logging.
 */
export function QuickAddSheet({ open, onClose, date, blocks, defaultBlock, onPickRecipe }: { open: boolean; onClose: () => void; date: DateKey; blocks: { id: BlockId; label: string }[]; defaultBlock: BlockId | null; onPickRecipe: (item: LoggableItem, blockId: BlockId | null) => void }) {
  const store = useStore();
  const actions = useActions();
  const toast = useToast();
  const [mode, setMode] = useState<'describe' | 'recipes'>('describe');
  const [block, setBlock] = useState<BlockId | ''>(defaultBlock ?? '');
  const [text, setText] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const [portion, setPortion] = useState<number>(1);
  const [time, setTime] = useState(clockNow());
  const [q, setQ] = useState('');
  const parsedFor = useRef('');

  const myFoods = useMemo(() => myFoodsFromLogs(store.data.logs), [store.data.logs]);
  const foods = useMemo(() => [...myFoods, ...FOOD_DB, ...RESTAURANT_FOODS], [myFoods]);
  const [panel, setPanel] = useState<'none' | 'scan' | 'eatout'>('none');
  const addFood = (food: FoodEntry, amount = 1, unitKey?: string) => {
    const item = resolveItem(food.name, food.name, food, { qty: amount, unit: unitKey ?? null, size: null });
    setRows((rs) => [...rs, { ...withKey(item), pinned: true }]);
  };

  useEffect(() => {
    if (open) {
      setMode('describe');
      setBlock(defaultBlock ?? '');
      setText('');
      setRows([]);
      setPortion(1);
      setPanel('none');
      setTime(clockNow());
      setQ('');
      parsedFor.current = '';
    }
  }, [open, defaultBlock]);

  // Re-parse as the user types (rows the user already edited are rebuilt; it's instant).
  useEffect(() => {
    if (!open || text === parsedFor.current) return;
    const t = setTimeout(() => {
      parsedFor.current = text;
      // Keep rows for phrases that haven't changed, so edits survive further typing.
      setRows((prev) => {
        const old = new Map(prev.map((r) => [r.text, r]));
        const typed = text.trim() ? parseMeal(text, foods).map((item) => old.get(item.text) ?? withKey(item)) : [];
        return [...typed.filter((r) => !r.pinned), ...prev.filter((r) => r.pinned)];
      });
    }, 250);
    return () => clearTimeout(t);
  }, [text, open, foods]);

  const blockId = block === '' ? null : block;
  const update = (key: string, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const recompute = (r: Row, patch: Partial<Pick<Row, 'amount' | 'unitKey' | 'sizeKey'>>): Partial<Row> => {
    const next = { ...r, ...patch };
    return { ...patch, nutrition: next.food ? itemNutrition(next.food, next.amount, next.unitKey, next.sizeKey) : r.nutrition, note: undefined };
  };
  const choose = (r: Row, food: FoodEntry) => {
    const resolved = resolveItem(r.text, r.query, food, { qty: r.amount, unit: food.units[r.unitKey] !== undefined ? r.unitKey : null, size: r.sizeKey }, r.alternatives.filter((a) => a.id !== food.id));
    update(r.key, { ...resolved, lowConfidence: false, showAlternatives: false, online: r.online, manual: undefined });
  };

  async function searchOnline(r: Row) {
    if (!navigator.onLine) {
      update(r.key, { online: { state: 'error', results: [], message: "You're offline. Try again with a connection, or enter it yourself." } });
      return;
    }
    update(r.key, { online: { state: 'loading', results: [] }, showAlternatives: true });
    try {
      const results = await searchOnlineFoods(r.query);
      update(r.key, { online: { state: 'done', results, message: results.length ? undefined : 'Nothing found online.' }, showAlternatives: true });
    } catch {
      update(r.key, { online: { state: 'error', results: [], message: 'Online search is unavailable right now.' } });
    }
  }

  const ready = rows.filter((r) => r.food || (r.manual && r.manual.name.trim() && r.manual.kcal !== null));
  const pending = rows.length - ready.length;
  const totals: Nutrition = sumN(ready.map((r) => (r.food ? r.nutrition : { calories: r.manual!.kcal ?? 0, protein: r.manual!.protein ?? 0, carbs: 0, fat: 0 })));
  const eatenTotal = Math.round(totals.calories * portion);

  async function logAll() {
    for (const r of ready) {
      if (r.food) {
        const units = multiplier(r.food, r.amount, r.unitKey, r.sizeKey);
        await actions.logFood({
          date, blockId, recipeId: null,
          name: `${r.food.name} (${amountLabel(r)})`,
          perServing: r.food.per,
          servings: Math.round(units * 1000) / 1000,
          portion: portion === 1 ? 'full' : 'custom',
          fraction: portion,
          foodId: r.food.id,
          foodName: r.food.name,
          foodLabel: r.food.source !== 'builtin' ? r.food.label : undefined,
          amount: r.amount,
          unit: r.sizeKey ? `${r.sizeKey} ${r.unitKey}` : r.unitKey,
          time,
        });
      } else if (r.manual) {
        const name = r.manual.name.trim();
        await actions.logFood({
          date, blockId, recipeId: null, name,
          perServing: { calories: r.manual.kcal ?? 0, protein: r.manual.protein ?? 0, carbs: 0, fat: 0 },
          servings: 1, portion: portion === 1 ? 'full' : 'custom', fraction: portion,
          foodId: `mine:${name.toLowerCase()}`, foodName: name,
          time,
        });
      }
    }
    toast(encouragement(text + date));
    onClose();
  }

  // ───── Recipes & recent tab (unchanged behaviour) ─────
  const recent = useMemo(() => {
    const seen = new Set<string>();
    const out: { name: string; recipeId: string | null; per: Nutrition }[] = [];
    for (const l of [...store.data.logs].sort((a, b) => b.loggedAt.localeCompare(a.loggedAt))) {
      const key = l.recipeId ?? 'c:' + l.name;
      if (seen.has(key)) continue;
      seen.add(key);
      const eaten = Math.max(l.fraction * l.servings, 0.01);
      const per = l.recipeId && store.recipeMap[l.recipeId] ? recipeNutrition(store.recipeMap[l.recipeId]) : { calories: l.nutrition.calories / eaten, protein: l.nutrition.protein / eaten, carbs: l.nutrition.carbs / eaten, fat: l.nutrition.fat / eaten };
      out.push({ name: l.name, recipeId: l.recipeId, per: l.recipeId ? per : { ...per } });
      if (out.length >= 8) break;
    }
    return out;
  }, [store.data.logs, store.recipeMap]);
  const results = useMemo(() => {
    const query = q.trim().toLowerCase();
    if (!query) return [];
    return store.recipes.filter((r) => !store.metaMap[r.id]?.hidden && (r.name.toLowerCase().includes(query) || r.foodIds.some((f) => f.includes(query)))).slice(0, 20);
  }, [q, store.recipes, store.metaMap]);

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Log food"
      wide
      footer={
        mode === 'describe' && rows.length > 0 ? (
          <div className="space-y-2">
            <div className="flex items-baseline justify-between">
              <span className="text-sm text-muted">{portion === 1 ? 'Estimated total' : `Estimated total, ${Math.round(portion * 100)}% eaten`}</span>
              <span className="tabular text-lg font-bold" data-testid="describe-total">~{formatKcal(eatenTotal)} kcal</span>
            </div>
            <Button variant="primary" block size="lg" disabled={!ready.length} onClick={logAll}>
              Log {ready.length} item{ready.length === 1 ? '' : 's'}{pending > 0 ? ` (${pending} need${pending === 1 ? 's' : ''} attention)` : ''}
            </Button>
          </div>
        ) : undefined
      }
    >
      {blocks.length > 0 && (
        <Field label="Eating block">
          <select value={block} onChange={(e) => setBlock(e.target.value as BlockId | '')} className={inputClass}>
            {blocks.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
            <option value="">Extra (no block)</option>
          </select>
        </Field>
      )}
      <div className={blocks.length > 0 ? 'my-3' : 'mb-3'}>
        <Segmented label="How to add" value={mode} onChange={setMode} options={[{ value: 'describe', label: 'Describe it' }, { value: 'recipes', label: 'Recipes & recent' }]} />
      </div>

      {mode === 'describe' ? (
        <>
          <div className="mb-3 grid grid-cols-2 gap-2">
            <Button icon="search" onClick={() => setPanel(panel === 'scan' ? 'none' : 'scan')} aria-expanded={panel === 'scan'}>Scan a label</Button>
            <Button icon="fork" onClick={() => setPanel(panel === 'eatout' ? 'none' : 'eatout')} aria-expanded={panel === 'eatout'}>Eating out?</Button>
          </div>
          {panel === 'scan' && <ScanPanel onAdd={(f, amount, unit) => { addFood(f, amount, unit); setPanel('none'); }} onClose={() => setPanel('none')} />}
          {panel === 'eatout' && <EatOutPanel onAdd={(f) => addFood(f)} onClose={() => setPanel('none')} />}
          <label className="block">
            <span className="mb-1 block text-[13px] font-medium text-muted">What did you have?</span>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={2}
              autoFocus
              placeholder="e.g. 2 slices of pepperoni pizza and a large coke"
              className={cx(inputClass, 'py-2')}
              aria-label="What did you have?"
            />
          </label>
          <p className="mt-1 text-xs text-faint">Separate items with commas or “and”. Amounts like “half a”, “2 cups”, “a large” are understood.</p>

          {rows.length > 0 && (
            <ul className="mt-3 space-y-2">
              {rows.map((r) => (
                <li key={r.key} className="rounded-2xl bg-raised/60 p-3">
                  {r.food ? (
                    <>
                      <div className="flex items-start gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold leading-snug">{r.food.name}</div>
                          <div className="text-xs text-muted">
                            “{r.text}” · {r.food.label.startsWith(`1 ${r.food.unit}`) ? r.food.label : `1 ${r.food.unit} = ${r.food.label}`}
                            {r.food.source === 'online' && ' · from Open Food Facts'}
                            {r.food.source === 'mine' && ' · your earlier entry'}
                          </div>
                        </div>
                        <IconButton icon="x" label={`Remove ${r.food.name}`} size={18} className="-mr-2 -mt-2" onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))} />
                      </div>
                      <div className={cx('mt-2 grid items-center gap-2', r.food.sizes ? 'grid-cols-[4.5rem_minmax(0,1fr)_minmax(0,1fr)]' : 'grid-cols-[4.5rem_minmax(0,1fr)]')}>
                        <NumberInput value={r.amount} onChange={(v) => v !== null && v > 0 && update(r.key, recompute(r, { amount: v }))} min={0.05} max={100} ariaLabel={`Amount of ${r.food.name}`} />
                        {r.food.sizes && (
                          <select value={r.sizeKey ?? ''} onChange={(e) => update(r.key, recompute(r, { sizeKey: e.target.value || null }))} className={inputClass} aria-label={`Size of ${r.food.name}`}>
                            <option value="">standard</option>
                            {Object.keys(r.food.sizes).map((s) => <option key={s} value={s}>{s}</option>)}
                          </select>
                        )}
                        <select value={r.unitKey} onChange={(e) => update(r.key, recompute(r, { unitKey: e.target.value }))} className={inputClass} aria-label={`Unit for ${r.food.name}`}>
                          {unitOptions(r.food).map((u) => <option key={u} value={u}>{u}</option>)}
                        </select>
                      </div>
                      <div className="mt-1.5 flex items-baseline justify-between gap-2">
                        <span className="tabular text-xs text-muted">{r.nutrition.protein} g protein · {r.nutrition.carbs} g carbs · {r.nutrition.fat} g fat</span>
                        <span className="tabular text-sm font-semibold">~{formatKcal(r.nutrition.calories)} kcal</span>
                      </div>
                      <div className="mt-1 flex justify-end">
                        <button type="button" className="text-xs font-semibold text-accent-ink underline-offset-2 hover:underline" onClick={() => update(r.key, { showAlternatives: !r.showAlternatives })} aria-expanded={Boolean(r.showAlternatives)}>
                          {r.showAlternatives ? 'Hide other matches' : 'Not right? Change'}
                        </button>
                      </div>
                      {r.lowConfidence && <div className="mt-1 text-xs font-medium text-amber">Best guess for “{r.query}” — tap “Not right? Change” if this isn't it.</div>}
                      {r.note && <div className="mt-1 text-xs text-amber">{r.note}. Adjust if needed.</div>}
                    </>
                  ) : r.manual ? (
                    <ManualEntry r={r} onChange={(m) => update(r.key, { manual: m })} onRemove={() => setRows((rs) => rs.filter((x) => x.key !== r.key))} />
                  ) : (
                    <div>
                      <div className="flex items-start gap-2">
                        <div className="flex-1 text-sm">
                          <span className="font-semibold">Not sure what “{r.query || r.text}” is.</span>
                          <span className="block text-muted">Search for it, or enter your best guess.</span>
                        </div>
                        <IconButton icon="x" label={`Remove ${r.text}`} size={18} className="-mr-2 -mt-2" onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))} />
                      </div>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <Button size="sm" icon="search" onClick={() => searchOnline(r)}>Search online</Button>
                        <Button size="sm" onClick={() => update(r.key, { manual: { name: r.text.replace(/^(?:a|an|some)\s+/, ''), kcal: null, protein: null } })}>Enter it myself</Button>
                        <Button size="sm" variant="ghost" onClick={() => update(r.key, { showAlternatives: true })}>Pick from the list</Button>
                      </div>
                    </div>
                  )}

                  {r.showAlternatives && !r.manual && <Alternatives r={r} foods={foods} onPick={(f) => choose(r, f)} onSearchOnline={() => searchOnline(r)} onManual={() => update(r.key, { manual: { name: r.food?.name ?? r.text, kcal: r.food ? r.nutrition.calories : null, protein: r.food ? r.nutrition.protein : null }, food: null })} />}
                  {r.online && r.online.state !== 'idle' && !r.showAlternatives && r.online.message && <p className="mt-2 text-xs text-muted">{r.online.message}</p>}
                </li>
              ))}
            </ul>
          )}

          {rows.length > 0 && (
            <div className="mt-4">
              <div className="mb-1 text-[13px] font-medium text-muted">How much of it did you eat?</div>
              <div role="radiogroup" aria-label="Portion eaten" className="grid grid-cols-5 gap-1.5">
                {[...PORTIONS].reverse().map((p) => (
                  <button key={p.key} type="button" role="radio" aria-checked={portion === p.fraction} onClick={() => setPortion(p.fraction)} className={cx('min-h-11 rounded-xl px-1 text-[13px] font-semibold', portion === p.fraction ? 'bg-accent text-on-accent' : 'bg-raised text-ink')}>
                    {p.key === 'full' ? 'All' : p.key === 'few_bites' ? 'Bites' : p.label}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs text-faint">Estimates from typical portions — adjust amounts if yours were bigger or smaller.</p>
              <div className="mt-4"><WhenField value={time} onChange={setTime} /></div>
            </div>
          )}
        </>
      ) : (
        <>
          <div className="relative">
            <Icon name="search" size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search recipes, e.g. pancakes" className={cx(inputClass, 'pl-9')} aria-label="Search recipes" />
          </div>
          {!q && recent.length > 0 && (
            <>
              <div className="mt-4 text-[13px] font-semibold uppercase tracking-wide text-muted">Recent</div>
              <ul className="divide-y divide-line/60">
                {recent.map((r) => (
                  <li key={(r.recipeId ?? '') + r.name}>
                    <button type="button" className="flex min-h-12 w-full items-center gap-3 py-2 text-left" onClick={() => { onPickRecipe({ name: r.name, recipeId: r.recipeId, perServing: r.per, servings: 1 }, blockId); onClose(); }}>
                      <span className="flex-1 font-medium">{r.name}</span>
                      <NutritionLine n={r.per} />
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
          <ul className="mt-2 divide-y divide-line/60">
            {results.map((r) => (
              <li key={r.id}>
                <RecipeRow recipe={r} onClick={() => { onPickRecipe({ name: r.name, recipeId: r.id, perServing: recipeNutrition(r), servings: 1 }, blockId); onClose(); }} />
              </li>
            ))}
          </ul>
          {q && results.length === 0 && (
            <div className="py-6 text-center text-sm text-muted">
              No recipe matches.{' '}
              <button type="button" className="font-semibold text-accent-ink underline" onClick={() => { setText(q); setMode('describe'); }}>
                Describe “{q}” instead
              </button>
            </div>
          )}
        </>
      )}
    </Sheet>
  );
}

function Alternatives({ r, foods, onPick, onSearchOnline, onManual }: { r: Row; foods: FoodEntry[]; onPick: (f: FoodEntry) => void; onSearchOnline: () => void; onManual: () => void }) {
  const [q, setQ] = useState(r.query);
  const local = useMemo(() => (q.trim() ? rankFoods(q, foods, 8).map((x) => x.food) : r.alternatives).filter((f) => f.id !== r.food?.id), [q, foods, r.alternatives, r.food?.id]);
  return (
    <div className="mt-3 border-t border-line/60 pt-3">
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search the food list" className={inputClass} aria-label="Search the food list" />
      <ul className="mt-2 divide-y divide-line/50">
        {local.map((f) => <FoodOption key={f.id} f={f} onPick={onPick} />)}
        {!local.length && <li className="py-2 text-sm text-muted">No matches in the built-in list.</li>}
      </ul>
      {r.online?.state === 'loading' && <p className="py-2 text-sm text-muted" role="status">Searching Open Food Facts…</p>}
      {r.online?.message && <p className="py-2 text-sm text-muted">{r.online.message}</p>}
      {r.online?.state === 'done' && r.online.results.length > 0 && (
        <>
          <div className="mt-2 text-[12px] font-semibold uppercase tracking-wide text-muted">From Open Food Facts</div>
          <ul className="divide-y divide-line/50">{r.online.results.map((f) => <FoodOption key={f.id} f={f} onPick={onPick} />)}</ul>
        </>
      )}
      <div className="mt-2 flex flex-wrap gap-2">
        {r.online?.state !== 'loading' && <Button size="sm" variant="ghost" icon="search" onClick={onSearchOnline}>Search online for “{r.query}”</Button>}
        <Button size="sm" variant="ghost" onClick={onManual}>Enter calories myself</Button>
      </div>
      <p className="mt-1 text-[11px] text-faint">Online search sends only the words you typed to Open Food Facts, a free public food database.</p>
    </div>
  );
}

function FoodOption({ f, onPick }: { f: FoodEntry; onPick: (f: FoodEntry) => void }) {
  return (
    <li>
      <button type="button" className="flex min-h-11 w-full items-center gap-2 py-1.5 text-left" onClick={() => onPick(f)}>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-medium">{f.name}</span>
          <span className="block truncate text-xs text-muted">{f.label}</span>
        </span>
        <span className="tabular text-sm text-muted">{formatKcal(f.per.calories)} kcal</span>
      </button>
    </li>
  );
}

function ManualEntry({ r, onChange, onRemove }: { r: Row; onChange: (m: NonNullable<Row['manual']>) => void; onRemove: () => void }) {
  const m = r.manual!;
  return (
    <div>
      <div className="flex items-center gap-2">
        <input value={m.name} onChange={(e) => onChange({ ...m, name: e.target.value })} className={cx(inputClass, 'flex-1 font-semibold')} aria-label="Food name" />
        <IconButton icon="x" label={`Remove ${m.name}`} size={18} onClick={onRemove} />
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <NumberInput value={m.kcal} onChange={(v) => onChange({ ...m, kcal: v })} min={0} max={5000} suffix="kcal" placeholder="Calories" ariaLabel={`Calories for ${m.name}`} />
        <NumberInput value={m.protein} onChange={(v) => onChange({ ...m, protein: v })} min={0} max={300} suffix="g" placeholder="Protein" ariaLabel={`Protein for ${m.name}`} />
      </div>
      <p className="mt-1 text-xs text-faint">A rough guess is fine. FuelUp remembers it, so next time just type the name.</p>
    </div>
  );
}

// ───────────── Scan a label or barcode ─────────────
function ScanPanel({ onAdd, onClose }: { onAdd: (f: FoodEntry, amount: number, unit?: string) => void; onClose: () => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [stage, setStage] = useState<ScanStage | 'idle' | 'error'>('idle');
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [error, setError] = useState('');

  async function onFile(file: File | undefined) {
    if (!file) return;
    setResult(null);
    setError('');
    try {
      const r = await scanFoodPhoto(file, (st, p) => { setStage(st); if (p !== undefined) setProgress(p); }, { online: navigator.onLine });
      setResult(r);
      setStage('idle');
    } catch (e) {
      setStage('error');
      setError(navigator.onLine ? "Couldn't read that photo. Try again, or enter the numbers yourself." : 'The label reader needs an internet connection the first time it is used.');
      console.warn(e);
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  const busy = stage !== 'idle' && stage !== 'error';
  const stageText: Record<string, string> = {
    preparing: 'Preparing the photo…',
    barcode: 'Looking for a barcode…',
    lookup: 'Barcode found — looking up the product…',
    ocr: `Reading the nutrition label… ${Math.round(progress * 100)}%`,
  };

  return (
    <div className="mb-3 rounded-2xl bg-raised/60 p-3">
      <div className="flex items-start gap-2">
        <div className="flex-1 text-sm">
          <div className="font-semibold">Scan the package</div>
          <div className="text-muted">Take a photo of the <strong>barcode</strong> or the <strong>Nutrition Facts</strong> panel. You'll check the numbers before adding.</div>
        </div>
        <IconButton icon="x" label="Close scanner" size={18} className="-mr-2 -mt-2" onClick={onClose} />
      </div>
      <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} data-testid="scan-input" />
      {!result && (
        <Button variant="primary" block className="mt-2" disabled={busy} onClick={() => fileRef.current?.click()}>
          {busy ? stageText[stage] : 'Take or choose a photo'}
        </Button>
      )}
      {busy && <p className="mt-2 text-xs text-muted" role="status">{stageText[stage]} The first label read downloads the reader (about 7 MB), then it works offline.</p>}
      {stage === 'error' && <p className="mt-2 text-sm text-caution">{error}</p>}
      {stage === 'error' && <LabelForm initial={null} barcode={null} onAdd={onAdd} />}
      {result?.kind === 'product' && <ProductResult food={result.food} onAdd={onAdd} onRetry={() => setResult(null)} />}
      {result?.kind === 'label' && (
        <>
          {result.barcode && <p className="mt-2 text-xs text-muted">Barcode {result.barcode} isn't in the food database, so the label was read instead.</p>}
          {result.values.found === 0 && <p className="mt-2 text-sm text-amber">Couldn't read the numbers. Try a closer, well-lit photo of the Nutrition Facts panel — or type them in below.</p>}
          <LabelForm initial={result} barcode={result.barcode} onAdd={onAdd} />
          <Button size="sm" variant="ghost" className="mt-1" onClick={() => { setResult(null); fileRef.current?.click(); }}>Try another photo</Button>
        </>
      )}
      <p className="mt-2 text-[11px] text-faint">The photo stays on your phone. Only a barcode number is looked up online (Open Food Facts).</p>
    </div>
  );
}

function ProductResult({ food, onAdd, onRetry }: { food: FoodEntry; onAdd: (f: FoodEntry, amount: number) => void; onRetry: () => void }) {
  const [amount, setAmount] = useState<number | null>(1);
  return (
    <div className="mt-2 rounded-xl bg-surface p-3">
      <div className="font-semibold">{food.name}</div>
      <div className="text-xs text-muted">{food.label} · {formatKcal(food.per.calories)} kcal · {food.per.protein} g protein</div>
      <div className="mt-2 flex items-center gap-2">
        <span className="text-sm text-muted">Servings you had</span>
        <div className="w-24"><NumberInput value={amount} onChange={setAmount} min={0.1} max={50} ariaLabel="Servings you had" /></div>
      </div>
      <div className="mt-3 flex gap-2">
        <Button variant="primary" disabled={!amount} onClick={() => onAdd(food, amount ?? 1)}>Add to meal</Button>
        <Button variant="ghost" onClick={onRetry}>Not it</Button>
      </div>
    </div>
  );
}

function LabelForm({ initial, barcode, onAdd }: { initial: Extract<ScanResult, { kind: 'label' }> | null; barcode: string | null; onAdd: (f: FoodEntry, amount: number, unit?: string) => void }) {
  const v = initial?.values;
  const per100 = Boolean(v?.per100g);
  const [name, setName] = useState('');
  const [kcal, setKcal] = useState<number | null>(v?.calories ?? null);
  const [protein, setProtein] = useState<number | null>(v?.protein ?? null);
  const [carbs, setCarbs] = useState<number | null>(v?.carbs ?? null);
  const [fat, setFat] = useState<number | null>(v?.fat ?? null);
  const [size, setSize] = useState(v?.servingSize ?? '');
  const [amount, setAmount] = useState<number | null>(per100 ? 100 : 1);
  const ok = name.trim().length > 0 && kcal !== null && amount !== null && amount > 0;

  function add() {
    if (!ok) return;
    const n = name.trim();
    const grams = per100 ? 100 : servingGrams(size);
    const food: FoodEntry = {
      id: barcode ? `off:${barcode}` : `mine:${n.toLowerCase()}`,
      name: n,
      aliases: [n.toLowerCase()],
      unit: per100 ? '100 g' : 'serving',
      label: per100 ? '100 g' : size ? `1 serving (${size})` : '1 serving',
      grams,
      per: { calories: kcal ?? 0, protein: protein ?? 0, carbs: carbs ?? 0, fat: fat ?? 0 },
      units: per100 ? { '100 g': 1 } : { serving: 1 },
      source: 'mine',
    };
    onAdd(food, amount ?? 1, per100 ? 'g' : undefined);
  }

  return (
    <div className="mt-2 space-y-2 rounded-xl bg-surface p-3">
      {initial && <div className="text-xs font-semibold uppercase tracking-wide text-muted">Read from the label — check these</div>}
      <TextField label="What is it?" value={name} onChange={setName} placeholder="e.g. Granola bar, oats & honey" />
      <div className="text-xs text-muted">{per100 ? 'Per 100 g' : 'Per serving'}{!per100 && v?.servingsPerContainer ? ` · ${v.servingsPerContainer} servings per package` : ''}</div>
      <div className="grid grid-cols-4 gap-2">
        <NumberInput value={kcal} onChange={setKcal} min={0} max={3000} placeholder="kcal" ariaLabel="Label calories" />
        <NumberInput value={protein} onChange={setProtein} min={0} max={200} placeholder="P g" ariaLabel="Label protein grams" />
        <NumberInput value={carbs} onChange={setCarbs} min={0} max={500} placeholder="C g" ariaLabel="Label carbs grams" />
        <NumberInput value={fat} onChange={setFat} min={0} max={300} placeholder="F g" ariaLabel="Label fat grams" />
      </div>
      <div className="grid grid-cols-4 gap-2 text-center text-[11px] text-faint"><span>calories</span><span>protein</span><span>carbs</span><span>fat</span></div>
      {!per100 && <TextField label="Serving size (from the label)" value={size} onChange={setSize} placeholder="e.g. 1 bar (40 g)" />}
      <div className="flex items-center gap-2">
        <span className="text-sm text-muted">{per100 ? 'Grams you had' : 'Servings you had'}</span>
        <div className="w-24"><NumberInput value={amount} onChange={setAmount} min={0.1} max={per100 ? 2000 : 50} ariaLabel={per100 ? 'Grams you had' : 'Servings you had'} /></div>
      </div>
      <Button variant="primary" disabled={!ok} onClick={add}>Add to meal</Button>
      {!name.trim() && <p className="text-xs text-faint">Give it a name so FuelUp can recognise it next time.</p>}
    </div>
  );
}

function TextField({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[13px] font-medium text-muted">{label}</span>
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={inputClass} aria-label={label} />
    </label>
  );
}

// ───────────── Eating out: restaurant menus ─────────────
function EatOutPanel({ onAdd, onClose }: { onAdd: (f: FoodEntry) => void; onClose: () => void }) {
  const [chain, setChain] = useState<Chain | null>(null);
  const [q, setQ] = useState('');
  const [added, setAdded] = useState<string[]>([]);
  const items = chain ? RESTAURANT_FOODS.filter((f) => f.restaurant === chain.id && (!q.trim() || f.name.toLowerCase().includes(q.toLowerCase()) || f.aliases.some((a) => a.includes(q.toLowerCase())))) : [];
  return (
    <div className="mb-3 rounded-2xl bg-raised/60 p-3">
      <div className="flex items-start gap-2">
        <div className="flex-1 text-sm">
          <div className="font-semibold">{chain ? chain.name : 'Where did you eat?'}</div>
          <div className="text-muted">{chain ? 'Tap what you had. Adjust sizes in the list below.' : 'Pick a restaurant — or just type it, like “Wendy’s Baconator and a Frosty”.'}</div>
        </div>
        <IconButton icon="x" label="Close restaurant menu" size={18} className="-mr-2 -mt-2" onClick={onClose} />
      </div>
      {!chain ? (
        <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
          {CHAINS.map((c) => (
            <button key={c.id} type="button" onClick={() => { setChain(c); setQ(''); }} className="min-h-11 rounded-xl bg-surface px-3 text-left text-sm font-semibold ring-1 ring-line/60 hover:ring-accent">
              {c.name}
            </button>
          ))}
        </div>
      ) : (
        <>
          <div className="mt-2 flex items-center gap-2">
            <Button size="sm" variant="ghost" icon="left" onClick={() => setChain(null)}>All restaurants</Button>
            <a href={chain.url} target="_blank" rel="noopener noreferrer" className="ml-auto text-xs font-semibold text-accent-ink underline">Official nutrition info ↗</a>
          </div>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${chain.name}`} className={cx(inputClass, 'mt-2')} aria-label={`Search ${chain.name} menu`} />
          <ul className="mt-2 max-h-72 divide-y divide-line/50 overflow-y-auto">
            {items.map((f) => (
              <li key={f.id}>
                <button type="button" className="flex min-h-11 w-full items-center gap-2 py-1.5 text-left" onClick={() => { onAdd(f); setAdded((a) => [...a, f.id]); }}>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-medium">{f.name.replace(` (${chain.name})`, '')}</span>
                    <span className="block truncate text-xs text-muted">{f.label}</span>
                  </span>
                  <span className="tabular text-sm text-muted">{formatKcal(f.per.calories)} kcal</span>
                  {added.includes(f.id) ? <Icon name="check" size={18} className="text-accent" label="Added" /> : <Icon name="plus" size={18} className="text-faint" />}
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[11px] text-faint">Approximate, from the restaurant's published nutrition info. Recipes change — check the official page for exact numbers.</p>
        </>
      )}
    </div>
  );
}
