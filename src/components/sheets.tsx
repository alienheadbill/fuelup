import { useEffect, useMemo, useState } from 'react';
import type { BlockId, DateKey, Nutrition, PortionKey, Recipe, SlotKind } from '../types';
import { Button, Chip, Field, NumberInput, Segmented, Sheet, Stepper, TextInput, Toggle, cx, inputClass, useToast } from './ui';
import { Icon } from './Icon';
import { useStore } from '../state/store';
import { useActions, planContext } from '../state/actions';
import { PORTIONS, consumedNutrition, formatQty, formatKcal, portionFraction, recipeNutrition } from '../lib/nutrition';
import { alternatives, candidates, hashString } from '../lib/generator';
import { blockLabel } from '../data/defaults';
import { formatDate } from '../lib/dates';
import { recipeConflicts } from '../lib/preferences';

const ENCOURAGE = ['Logged. Any amount counts.', 'Logged — nice.', 'Got it. Every bit helps.', 'Logged. Thanks for checking in.'];
export function encouragement(seed: string) {
  return ENCOURAGE[hashString(seed) % ENCOURAGE.length];
}

export interface LoggableItem {
  name: string;
  recipeId: string | null;
  perServing: Nutrition;
  servings: number;
  leftoverId?: string;
}

export function NutritionLine({ n, className }: { n: Nutrition; className?: string }) {
  return (
    <span className={cx('tabular text-sm text-muted', className)}>
      ~{formatKcal(n.calories)} kcal · {Math.round(n.protein)} g protein
    </span>
  );
}

// ───────────── Portion logger ─────────────
export function LogSheet({ open, onClose, date, blockId, item, initialPortion = 'full', onLogged }: { open: boolean; onClose: () => void; date: DateKey; blockId: BlockId | null; item: LoggableItem | null; initialPortion?: PortionKey; onLogged?: () => void }) {
  const actions = useActions();
  const toast = useToast();
  const [portion, setPortion] = useState<PortionKey>(initialPortion);
  const [customPct, setCustomPct] = useState<number | null>(60);
  const [servings, setServings] = useState(1);
  const [saveRest, setSaveRest] = useState(false);
  const [note, setNote] = useState('');

  useEffect(() => {
    if (open && item) {
      setPortion(initialPortion);
      setServings(item.servings || 1);
      setSaveRest(false);
      setNote('');
      setCustomPct(60);
    }
  }, [open, item, initialPortion]);

  if (!item) return null;
  const fraction = portionFraction(portion, (customPct ?? 0) / 100);
  const eaten = consumedNutrition(item.perServing, servings, fraction);
  const canSaveRest = fraction < 1 && !item.leftoverId;

  async function submit() {
    if (!item) return;
    await actions.logFood({ date, blockId, recipeId: item.recipeId, name: item.name, perServing: item.perServing, servings, portion, fraction, note, saveRest: canSaveRest && saveRest, leftoverId: item.leftoverId });
    toast(canSaveRest && saveRest ? 'Logged, and the rest is saved for later.' : encouragement(item.name + date + portion));
    onLogged?.();
    onClose();
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="How much did you have?"
      footer={
        <Button variant="primary" block size="lg" onClick={submit} disabled={fraction <= 0}>
          Log {portion === 'full' ? 'it' : 'this amount'}
        </Button>
      }
    >
      <div className="mb-4">
        <div className="text-lg font-semibold leading-snug">{item.name}</div>
        <div className="text-sm text-muted">
          {blockId ? blockLabel(blockId) : 'Extra'} · {formatDate(date, { weekday: true })}
        </div>
      </div>

      <div className="mb-4 flex items-center justify-between">
        <span className="text-sm font-medium text-muted">Served</span>
        <Stepper value={servings} onChange={setServings} min={0.25} max={6} step={0.25} label="servings" format={(v) => `${formatQty(v)} serving${v > 1 ? 's' : ''}`} />
      </div>

      <div role="radiogroup" aria-label="Portion eaten" className="grid grid-cols-3 gap-2">
        {[...PORTIONS, { key: 'custom' as const, label: 'Custom', fraction: 0 }].map((p) => (
          <button
            key={p.key}
            type="button"
            role="radio"
            aria-checked={portion === p.key}
            onClick={() => setPortion(p.key)}
            className={cx(
              'min-h-14 rounded-2xl px-2 text-[15px] font-semibold transition',
              portion === p.key ? 'bg-accent text-on-accent' : 'bg-raised text-ink hover:brightness-[0.98]',
            )}
          >
            {p.key === 'few_bites' || p.key === 'full' || p.key === 'custom' ? p.label : `${p.label} portion`}
          </button>
        ))}
      </div>

      {portion === 'custom' && (
        <div className="mt-4">
          <Field label="Percent of what was served" hint="Over 100% if you went back for more.">
            <div className="flex items-center gap-3">
              <input type="range" min={5} max={200} step={5} value={customPct ?? 0} onChange={(e) => setCustomPct(Number(e.target.value))} className="flex-1 accent-[var(--c-accent)]" aria-label="Percent eaten" />
              <div className="w-24">
                <NumberInput value={customPct} onChange={setCustomPct} min={1} max={300} suffix="%" ariaLabel="Percent eaten" />
              </div>
            </div>
          </Field>
        </div>
      )}

      <div className="mt-4 rounded-2xl bg-accent-soft px-4 py-3">
        <div className="text-xs font-semibold uppercase tracking-wide text-accent-ink">You'll log</div>
        <div className="tabular text-xl font-bold">~{formatKcal(eaten.calories)} kcal</div>
        <div className="tabular text-sm text-muted">
          {eaten.protein} g protein · {eaten.carbs} g carbs · {eaten.fat} g fat
        </div>
      </div>

      {canSaveRest && <Toggle checked={saveRest} onChange={setSaveRest} label="Save the rest for later" description="Adds it to your leftovers so it can come back as a snack." />}

      <div className="mt-3">
        <Field label="Note (optional)">
          <TextInput value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. lost interest halfway, ate at work" />
        </Field>
      </div>
      <p className="mt-3 text-xs text-faint">Nutrition values are estimates.</p>
    </Sheet>
  );
}

// ───────────── Recipe picker (swap / choose) ─────────────
type PickFilter = 'suggested' | 'quick' | 'portable' | 'all';

export function RecipePickerSheet({ open, onClose, title, kinds, date, duringWork, working, currentId, onPick }: { open: boolean; onClose: () => void; title: string; kinds: SlotKind[]; date: DateKey; duringWork?: boolean; working?: boolean; currentId?: string | null; onPick: (r: Recipe) => void }) {
  const store = useStore();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<PickFilter>('suggested');
  const [round, setRound] = useState(0);
  useEffect(() => {
    if (open) {
      setQ('');
      setFilter('suggested');
    }
  }, [open]);

  const list = useMemo(() => {
    if (!open) return [];
    const ctx = planContext(store);
    const query = q.trim().toLowerCase();
    let pool: Recipe[];
    if (filter === 'suggested' && !query) {
      pool = alternatives(ctx, { kinds, date, duringWork, working, exclude: [currentId ?? null], seed: hashString(date + kinds.join() + round), limit: 8 });
    } else {
      const allKinds: SlotKind[] = query || filter === 'all' ? ['breakfast', 'meal', 'snack', 'drink'] : kinds;
      pool = candidates(ctx, { kinds: allKinds }).filter((r) => r.id !== currentId);
      if (filter === 'quick') pool = pool.filter((r) => r.prepMinutes <= 15);
      if (filter === 'portable') pool = pool.filter((r) => r.tags.includes('portable') || store.metaMap[r.id]?.availableAtWork);
      if (query) pool = pool.filter((r) => r.name.toLowerCase().includes(query) || r.description.toLowerCase().includes(query));
      pool.sort((a, b) => Number(Boolean(store.metaMap[b.id]?.favorite)) - Number(Boolean(store.metaMap[a.id]?.favorite)) || a.name.localeCompare(b.name));
    }
    return pool;
  }, [open, store, q, filter, kinds, date, duringWork, working, currentId, round]);

  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <div className="relative mb-3">
        <Icon name="search" size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search all recipes" className={cx(inputClass, 'pl-9')} aria-label="Search recipes" />
      </div>
      <Segmented
        size="sm"
        label="Filter"
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'suggested', label: 'Suggested' },
          { value: 'quick', label: '≤ 15 min' },
          { value: 'portable', label: 'Portable' },
          { value: 'all', label: 'All' },
        ]}
      />
      <ul className="mt-3 divide-y divide-line/60">
        {list.map((r) => (
          <li key={r.id}>
            <RecipeRow recipe={r} onClick={() => { onPick(r); onClose(); }} />
          </li>
        ))}
      </ul>
      {list.length === 0 && <p className="py-6 text-center text-sm text-muted">Nothing matches. Try another search.</p>}
      {filter === 'suggested' && !q && (
        <Button variant="ghost" icon="refresh" className="mt-2" onClick={() => setRound((n) => n + 1)}>
          Different suggestions
        </Button>
      )}
    </Sheet>
  );
}

export function RecipeRow({ recipe, onClick, right }: { recipe: Recipe; onClick?: () => void; right?: React.ReactNode }) {
  const store = useStore();
  const n = recipeNutrition(recipe);
  const fav = store.metaMap[recipe.id]?.favorite;
  const conflicts = recipeConflicts(recipe, store.data.foods);
  const body = (
    <>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 font-medium">
          <span className="truncate">{recipe.name}</span>
          {fav && <Icon name="heart" size={15} className="text-accent" label="Favorite" />}
        </div>
        <div className="tabular truncate text-[13px] text-muted">
          {recipe.prepMinutes} min · ~{formatKcal(n.calories)} kcal · {Math.round(n.protein)} g protein
        </div>
        {conflicts.length > 0 && (
          <div className="mt-0.5 text-xs font-medium text-caution">
            {conflicts.some((c) => c.level !== 'disliked') ? 'Contains' : 'Has'} {conflicts.map((c) => c.food.name.toLowerCase()).join(', ')}
          </div>
        )}
      </div>
      {right ?? (onClick && <Icon name="right" size={18} className="text-faint" />)}
    </>
  );
  return onClick ? (
    <button type="button" onClick={onClick} className="flex min-h-14 w-full items-center gap-3 py-2.5 text-left transition hover:opacity-80">
      {body}
    </button>
  ) : (
    <div className="flex min-h-14 items-center gap-3 py-2.5">{body}</div>
  );
}

// ───────────── Low-appetite mode ─────────────
export function LowAppetiteSheet({ open, onClose, date, blockId, planned, working, duringWork, onLog, onSwap }: {
  open: boolean;
  onClose: () => void;
  date: DateKey;
  blockId: BlockId | null;
  planned: LoggableItem | null;
  working: boolean;
  duringWork: boolean;
  onLog: (item: LoggableItem, portion: PortionKey) => void;
  onSwap: (recipe: Recipe) => void;
}) {
  const store = useStore();
  const actions = useActions();
  const toast = useToast();
  const [seed, setSeed] = useState(0);
  const ctx = planContext(store);
  const exclude = [planned?.recipeId ?? null];
  const groups = useMemo(() => {
    if (!open) return null;
    const s = hashString(date + (blockId ?? '') + seed);
    const pick = (kinds: SlotKind[], tagsAny: string[] | undefined, maxPrep: number | null, n: number, extraExclude: string[] = []) =>
      alternatives(ctx, { kinds, date, working, duringWork, exclude: [...exclude, ...extraExclude], seed: s + kinds.length + (tagsAny?.length ?? 0), limit: n, tagsAny, maxPrep });
    const other = pick(['meal', 'breakfast', 'snack'], ['low-appetite'], 15, 3);
    const portable = pick(['snack'], ['portable'], 10, 3, other.map((r) => r.id));
    const drinks = pick(['drink'], ['milk-based'], 10, 3);
    return { other, portable, drinks };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, seed, date, blockId, planned?.recipeId, store.data.foods, store.metaMap]);

  const toItem = (r: Recipe): LoggableItem => ({ name: r.name, recipeId: r.id, perServing: recipeNutrition(r), servings: 1 });

  async function saveForLater() {
    if (!planned) return;
    await actions.saveLeftover({
      recipeId: planned.recipeId,
      name: planned.name,
      servings: planned.servings,
      nutrition: consumedNutrition(planned.perServing, planned.servings, 1),
      fromPlanId: blockId ? `${date}|${blockId}` : undefined,
      date,
    });
    toast('Saved for later. It will show up in your leftovers.');
    onClose();
  }

  const Option = ({ r }: { r: Recipe }) => (
    <li className="flex items-center gap-2">
      <div className="min-w-0 flex-1">
        <RecipeRow recipe={r} />
      </div>
      <Button size="sm" variant="primary" onClick={() => onLog(toItem(r), 'full')}>
        Have this
      </Button>
      {blockId && (
        <Button size="sm" variant="secondary" onClick={() => { onSwap(r); onClose(); }} aria-label={`Swap ${r.name} into the plan`}>
          Swap
        </Button>
      )}
    </li>
  );

  return (
    <Sheet open={open} onClose={onClose} title="Not feeling it?" wide>
      <p className="mb-4 text-[15px] text-muted">That's okay. Pick whatever feels easiest right now — a few bites or a glass of milk still counts.</p>

      {planned && (
        <section className="mb-5">
          <h3 className="mb-2 text-sm font-semibold">A smaller amount of {planned.name}</h3>
          <div className="grid grid-cols-3 gap-2">
            {(['few_bites', 'quarter', 'half'] as PortionKey[]).map((p) => (
              <Button key={p} variant="secondary" onClick={() => onLog(planned, p)}>
                {p === 'few_bites' ? 'A few bites' : p === 'quarter' ? '¼ portion' : '½ portion'}
              </Button>
            ))}
          </div>
        </section>
      )}

      {groups && (
        <>
          <section className="mb-5">
            <h3 className="mb-1 flex items-center gap-2 text-sm font-semibold"><Icon name="heart" size={17} className="text-accent" />Something else you like</h3>
            <ul className="divide-y divide-line/60">{groups.other.map((r) => <Option key={r.id} r={r} />)}</ul>
          </section>
          <section className="mb-5">
            <h3 className="mb-1 flex items-center gap-2 text-sm font-semibold"><Icon name="box" size={17} className="text-accent" />A portable snack</h3>
            <ul className="divide-y divide-line/60">{groups.portable.map((r) => <Option key={r.id} r={r} />)}</ul>
          </section>
          <section className="mb-5">
            <h3 className="mb-1 flex items-center gap-2 text-sm font-semibold"><Icon name="cup" size={17} className="text-accent" />A milk drink or smoothie</h3>
            <ul className="divide-y divide-line/60">{groups.drinks.map((r) => <Option key={r.id} r={r} />)}</ul>
          </section>
        </>
      )}

      <div className="flex flex-wrap gap-2">
        {planned && (
          <Button variant="amber" icon="clock" onClick={saveForLater}>
            Save {planned.name.length > 28 ? 'the meal' : planned.name} for later
          </Button>
        )}
        <Button variant="ghost" icon="refresh" onClick={() => setSeed((s) => s + 1)}>
          Other ideas
        </Button>
      </div>
    </Sheet>
  );
}

// ───────────── Quick add ─────────────
export function QuickAddSheet({ open, onClose, date, blocks, defaultBlock, onPickRecipe }: { open: boolean; onClose: () => void; date: DateKey; blocks: { id: BlockId; label: string }[]; defaultBlock: BlockId | null; onPickRecipe: (item: LoggableItem, blockId: BlockId | null) => void }) {
  const store = useStore();
  const actions = useActions();
  const toast = useToast();
  const [mode, setMode] = useState<'search' | 'custom'>('search');
  const [q, setQ] = useState('');
  const [block, setBlock] = useState<BlockId | ''>(defaultBlock ?? '');
  const [name, setName] = useState('');
  const [kcal, setKcal] = useState<number | null>(null);
  const [protein, setProtein] = useState<number | null>(null);

  useEffect(() => {
    if (open) {
      setMode('search');
      setQ('');
      setBlock(defaultBlock ?? '');
      setName('');
      setKcal(null);
      setProtein(null);
    }
  }, [open, defaultBlock]);

  const recent = useMemo(() => {
    const seen = new Set<string>();
    const out: { name: string; recipeId: string | null; per: Nutrition }[] = [];
    for (const l of [...store.data.logs].sort((a, b) => b.loggedAt.localeCompare(a.loggedAt))) {
      const key = l.recipeId ?? 'c:' + l.name;
      if (seen.has(key)) continue;
      seen.add(key);
      const per = l.recipeId && store.recipeMap[l.recipeId] ? recipeNutrition(store.recipeMap[l.recipeId]) : { calories: l.nutrition.calories / Math.max(l.fraction * l.servings, 0.01), protein: l.nutrition.protein / Math.max(l.fraction * l.servings, 0.01), carbs: l.nutrition.carbs / Math.max(l.fraction * l.servings, 0.01), fat: l.nutrition.fat / Math.max(l.fraction * l.servings, 0.01) };
      out.push({ name: l.name, recipeId: l.recipeId, per });
      if (out.length >= 6) break;
    }
    return out;
  }, [store.data.logs, store.recipeMap]);

  const results = useMemo(() => {
    const query = q.trim().toLowerCase();
    if (!query) return [];
    return store.recipes.filter((r) => !store.metaMap[r.id]?.hidden && (r.name.toLowerCase().includes(query) || r.foodIds.some((f) => f.includes(query)))).slice(0, 20);
  }, [q, store.recipes, store.metaMap]);

  const blockId = block === '' ? null : block;

  async function addCustom() {
    if (!name.trim() || kcal === null) return;
    await actions.logFood({ date, blockId, recipeId: null, name: name.trim(), perServing: { calories: kcal, protein: protein ?? 0, carbs: 0, fat: 0 }, servings: 1, portion: 'full', fraction: 1 });
    toast(encouragement(name + date));
    onClose();
  }

  return (
    <Sheet open={open} onClose={onClose} title="Quick add">
      <Field label="Eating block">
        <select value={block} onChange={(e) => setBlock(e.target.value as BlockId | '')} className={inputClass}>
          {blocks.map((b) => (
            <option key={b.id} value={b.id}>{b.label}</option>
          ))}
          <option value="">Extra (no block)</option>
        </select>
      </Field>
      <div className="my-3">
        <Segmented label="Add from" value={mode} onChange={setMode} options={[{ value: 'search', label: 'Recipes & recent' }, { value: 'custom', label: 'Something else' }]} />
      </div>
      {mode === 'search' ? (
        <>
          <div className="relative">
            <Icon name="search" size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search e.g. pancakes, milkshake" className={cx(inputClass, 'pl-9')} aria-label="Search recipes" autoFocus />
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
              <button type="button" className="font-semibold text-accent-ink underline" onClick={() => { setName(q); setMode('custom'); }}>
                Add “{q}” as a custom item
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="space-y-3">
          <Field label="What did you have?">
            <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Staff meal: chicken sandwich" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Calories (estimate)">
              <NumberInput value={kcal} onChange={setKcal} min={0} max={5000} suffix="kcal" ariaLabel="Calories" />
            </Field>
            <Field label="Protein (optional)">
              <NumberInput value={protein} onChange={setProtein} min={0} max={300} suffix="g" ariaLabel="Protein" />
            </Field>
          </div>
          <p className="text-xs text-faint">A rough guess is fine — label values or a best estimate both work.</p>
          <Button variant="primary" block size="lg" onClick={addCustom} disabled={!name.trim() || kcal === null}>
            Log it
          </Button>
        </div>
      )}
    </Sheet>
  );
}

// ───────────── Weight entry ─────────────
export function WeightSheet({ open, onClose, today }: { open: boolean; onClose: () => void; today: DateKey }) {
  const store = useStore();
  const actions = useActions();
  const toast = useToast();
  const last = [...store.data.weights].sort((a, b) => b.date.localeCompare(a.date))[0];
  const [w, setW] = useState<number | null>(null);
  const [date, setDate] = useState(today);
  const [note, setNote] = useState('');
  useEffect(() => {
    if (open) {
      setW(last?.weightLb ?? store.settings.profile.startWeightLb ?? null);
      setDate(today);
      setNote('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const recent = [...store.data.weights].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Log weight"
      footer={
        <Button variant="primary" block size="lg" disabled={!w || w < 50 || w > 500} onClick={async () => { await actions.addWeight(date, w!, note); toast('Weight saved.'); onClose(); }}>
          Save
        </Button>
      }
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Weight">
          <NumberInput value={w} onChange={setW} min={50} max={500} step={0.1} suffix="lb" ariaLabel="Weight in pounds" />
        </Field>
        <Field label="Date">
          <input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value || today)} className={inputClass} />
        </Field>
      </div>
      <div className="mt-3">
        <Field label="Note (optional)">
          <TextInput value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. morning, after breakfast" />
        </Field>
      </div>
      <p className="mt-3 text-xs text-faint">Weighing at a similar time of day, on the same scale, makes trends easier to read. Day-to-day changes are normal.</p>
      {recent.length > 0 && (
        <div className="mt-4">
          <div className="mb-1 text-[13px] font-semibold uppercase tracking-wide text-muted">Recent entries</div>
          <ul className="divide-y divide-line/60">
            {recent.map((e) => (
              <li key={e.id} className="flex min-h-11 items-center gap-2">
                <span className="flex-1 text-sm">{formatDate(e.date, { weekday: true })}</span>
                <span className="tabular font-semibold">{e.weightLb} lb</span>
                <button type="button" className="ml-2 p-2 text-faint hover:text-caution" aria-label={`Delete entry for ${formatDate(e.date)}`} onClick={() => store.remove('weights', e.id)}>
                  <Icon name="trash" size={17} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Sheet>
  );
}

export function ConfirmSheet({ open, onClose, title, body, confirmLabel, danger, onConfirm }: { open: boolean; onClose: () => void; title: string; body: React.ReactNode; confirmLabel: string; danger?: boolean; onConfirm: () => void | Promise<void> }) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <div className="flex gap-2">
          <Button block onClick={onClose}>Cancel</Button>
          <Button block variant={danger ? 'danger' : 'primary'} onClick={async () => { await onConfirm(); onClose(); }}>
            {confirmLabel}
          </Button>
        </div>
      }
    >
      <div className="text-[15px] text-muted">{body}</div>
    </Sheet>
  );
}

export { Chip };
