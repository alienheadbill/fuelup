import { useEffect, useMemo, useRef, useState } from 'react';
import type { BlockId, DateKey, Nutrition } from '../types';
import { FOOD_DB, type FoodEntry } from '../data/foodDb';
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
  const foods = useMemo(() => [...myFoods, ...FOOD_DB], [myFoods]);

  useEffect(() => {
    if (open) {
      setMode('describe');
      setBlock(defaultBlock ?? '');
      setText('');
      setRows([]);
      setPortion(1);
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
        return text.trim() ? parseMeal(text, foods).map((item) => old.get(item.text) ?? withKey(item)) : [];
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
