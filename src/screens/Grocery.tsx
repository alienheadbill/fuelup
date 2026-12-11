import { useEffect, useMemo, useRef, useState } from 'react';
import type { Aisle, GroceryItem, PantryItem } from '../types';
import { useStore } from '../state/store';
import { navigate, useToday } from '../state/hooks';
import { addDays, formatDate, rangeDays, startOfWeek } from '../lib/dates';
import { buildGroceryList, groceryLine, groceryText, sortGrocery } from '../lib/grocery';
import { AISLE_LABELS, AISLE_ORDER, INGREDIENTS } from '../data/ingredients';
import { formatAmount } from '../lib/nutrition';
import { shareOrDownload } from '../lib/backup';
import { uid } from '../lib/id';
import { Button, Card, EmptyState, Field, IconButton, NumberInput, ScreenHeader, Segmented, Sheet, TextInput, Toggle, cx, inputClass, useToast } from '../components/ui';
import { Icon } from '../components/Icon';
import { ConfirmSheet } from '../components/sheets';

type Span = 'rest' | 'next7' | 'nextweek';
const INGREDIENT_LIST = Object.values(INGREDIENTS).sort((a, b) => a.name.localeCompare(b.name));

export default function Grocery({ sub }: { sub?: string }) {
  const tab = sub === 'pantry' ? 'pantry' : 'list';
  return (
    <div>
      <ScreenHeader title="Groceries" actions={<IconButton icon="sliders" label="Settings" onClick={() => navigate('settings')} />} />
      <div className="mb-4">
        <Segmented label="Grocery section" value={tab} onChange={(v) => navigate(v === 'pantry' ? 'grocery/pantry' : 'grocery')} options={[{ value: 'list', label: 'Shopping list' }, { value: 'pantry', label: 'Pantry' }]} />
      </div>
      {tab === 'list' ? <ShoppingList autoBuildWeek={sub?.startsWith('build-') ? sub.slice(6) : undefined} /> : <Pantry />}
    </div>
  );
}

function ShoppingList({ autoBuildWeek }: { autoBuildWeek?: string }) {
  const store = useStore();
  const toast = useToast();
  const { today } = useToday();
  const { data } = store;
  const [span, setSpan] = useState<Span>('rest');
  const [hideChecked, setHideChecked] = useState(false);
  const [adding, setAdding] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const dates = useMemo(() => {
    if (span === 'rest') return rangeDays(today, 7 - ((new Date(today + 'T12:00').getDay() + 6) % 7));
    if (span === 'next7') return rangeDays(today, 7);
    return rangeDays(addDays(startOfWeek(today), 7), 7);
  }, [span, today]);

  async function build(ds: string[]) {
    const entries = data.plan.filter((p) => ds.includes(p.date));
    if (!entries.length) {
      toast('No meals planned for those days yet. Plan the week first.');
      return;
    }
    const next = buildGroceryList(entries, store.recipeMap, data.pantry, data.grocery);
    await store.removeMany('grocery', data.grocery.map((g) => g.id));
    await store.putMany('grocery', next);
    toast(`List built: ${next.filter((g) => !g.manual).length} items from ${entries.length} planned blocks.`);
  }

  const built = useRef(false);
  useEffect(() => {
    if (!autoBuildWeek || built.current) return;
    built.current = true;
    const ds = rangeDays(autoBuildWeek, 7).filter((d) => d >= today);
    void build(ds.length ? ds : rangeDays(autoBuildWeek, 7)).then(() => navigate('grocery'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoBuildWeek]);

  const items = sortGrocery(data.grocery);
  const visible = hideChecked ? items.filter((g) => !g.checked) : items;
  const checkedCount = items.filter((g) => g.checked).length;

  async function toggle(g: GroceryItem) {
    await store.put('grocery', { ...g, checked: !g.checked });
  }

  async function haveIt(g: GroceryItem) {
    await store.put('pantry', { id: uid('p'), ingredientId: g.ingredientId, name: g.name, qty: null, unit: g.unit });
    await store.remove('grocery', g.id);
    toast(`${g.name} moved to your pantry.`, { label: 'Undo', run: async () => { await store.put('grocery', g); const p = store.data.pantry.find((x) => x.ingredientId === g.ingredientId && x.name === g.name); if (p) await store.remove('pantry', p.id); } });
  }

  async function copy() {
    const text = groceryText(items);
    try {
      await navigator.clipboard.writeText(text);
      toast('Copied to clipboard.');
    } catch {
      toast('Copy is not available here — try Export.');
    }
  }

  return (
    <>
      <Card className="mb-4">
        <div className="mb-2 text-sm font-medium text-muted">Build from your meal plan</div>
        <Segmented size="sm" label="Days to shop for" value={span} onChange={setSpan} options={[{ value: 'rest', label: 'Rest of week' }, { value: 'next7', label: 'Next 7 days' }, { value: 'nextweek', label: 'Next week' }]} />
        <div className="mt-2 text-[13px] text-faint">{formatDate(dates[0], { weekday: true })} – {formatDate(dates[dates.length - 1], { weekday: true })}. Pantry items are left off; your own additions are kept.</div>
        <Button variant="primary" icon="refresh" block className="mt-3" onClick={() => build(dates)}>
          {items.some((g) => !g.manual) ? 'Rebuild list' : 'Build list'}
        </Button>
      </Card>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Button size="sm" icon="plus" onClick={() => setAdding(true)}>Add item</Button>
        <Button size="sm" icon="copy" onClick={copy} disabled={!items.length}>Copy</Button>
        <Button size="sm" icon="share" onClick={async () => { const r = await shareOrDownload('fuelup-grocery-list.txt', groceryText(items), 'text/plain'); if (r === 'downloaded') toast('List downloaded.'); }} disabled={!items.length}>Export</Button>
        <div className="flex-1" />
        {items.length > 0 && <Button size="sm" variant="ghost" onClick={() => setConfirmClear(true)}>Clear…</Button>}
      </div>

      {items.length === 0 ? (
        <Card><EmptyState icon="cart" title="Your list is empty">Build it from your meal plan, or add items yourself.</EmptyState></Card>
      ) : (
        <>
          <Card className="mb-3 !py-1">
            <Toggle checked={hideChecked} onChange={setHideChecked} label="Hide items in the cart" description={`${checkedCount} of ${items.length} checked`} />
          </Card>
          {AISLE_ORDER.map((aisle) => {
            const group = visible.filter((g) => g.aisle === aisle);
            if (!group.length) return null;
            return (
              <section key={aisle} className="mb-3">
                <h2 className="mb-1.5 px-1 text-[13px] font-semibold uppercase tracking-wide text-muted">{AISLE_LABELS[aisle]}</h2>
                <Card className="!py-1">
                  <ul className="divide-y divide-line/60">
                    {group.map((g) => (
                      <li key={g.id} className="flex min-h-13 items-center gap-2">
                        <label className="flex min-h-12 flex-1 cursor-pointer items-center gap-3">
                          <input type="checkbox" checked={g.checked} onChange={() => toggle(g)} className="h-6 w-6 shrink-0 rounded accent-[var(--c-accent)]" />
                          <span className={cx('text-[15px]', g.checked && 'text-faint line-through')}>{groceryLine(g)}</span>
                        </label>
                        {g.ingredientId && !g.checked && (
                          <Button size="sm" variant="ghost" onClick={() => haveIt(g)} title={`I already have ${g.name}`}>Have it</Button>
                        )}
                        {g.manual && <IconButton icon="trash" size={17} label={`Remove ${g.name}`} onClick={() => store.remove('grocery', g.id)} />}
                      </li>
                    ))}
                  </ul>
                </Card>
              </section>
            );
          })}
          <p className="px-1 text-xs text-faint">Quantities are rounded up. Batch recipes count as one full batch.</p>
        </>
      )}

      {adding && <AddGrocerySheet onClose={() => setAdding(false)} />}
      <ConfirmSheet
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        title="Clear items"
        body={checkedCount ? `Remove the ${checkedCount} checked item${checkedCount > 1 ? 's' : ''}? (Use “Rebuild list” to start over from the plan.)` : 'Remove every item from the list?'}
        confirmLabel={checkedCount ? 'Remove checked' : 'Clear list'}
        danger
        onConfirm={() => store.removeMany('grocery', (checkedCount ? items.filter((g) => g.checked) : items).map((g) => g.id))}
      />
    </>
  );
}

function AddGrocerySheet({ onClose }: { onClose: () => void }) {
  const store = useStore();
  const [name, setName] = useState('');
  const [qty, setQty] = useState<number | null>(null);
  const [aisle, setAisle] = useState<Aisle>('other');
  return (
    <Sheet
      open
      onClose={onClose}
      title="Add to list"
      footer={
        <Button variant="primary" block disabled={!name.trim()} onClick={async () => { await store.put('grocery', { id: uid('g'), ingredientId: null, name: name.trim(), qty, unit: '', aisle, checked: false, manual: true }); onClose(); }}>
          Add
        </Button>
      }
    >
      <div className="space-y-3">
        <Field label="Item"><TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Paper towels, frozen pizza" autoFocus /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="How many (optional)"><NumberInput value={qty} onChange={setQty} min={0} ariaLabel="Quantity" /></Field>
          <Field label="Section">
            <select value={aisle} onChange={(e) => setAisle(e.target.value as Aisle)} className={inputClass}>
              {AISLE_ORDER.map((a) => <option key={a} value={a}>{AISLE_LABELS[a]}</option>)}
            </select>
          </Field>
        </div>
      </div>
    </Sheet>
  );
}

function Pantry() {
  const store = useStore();
  const toast = useToast();
  const [ingredientId, setIngredientId] = useState('');
  const [qty, setQty] = useState<number | null>(null);
  const [q, setQ] = useState('');
  const items = [...store.data.pantry].sort((a, b) => a.name.localeCompare(b.name));
  const chosen = INGREDIENTS[ingredientId];
  const filtered = items.filter((p) => !q || p.name.toLowerCase().includes(q.toLowerCase()));

  async function add() {
    if (!chosen) return;
    const existing = store.data.pantry.find((p) => p.ingredientId === chosen.id);
    const item: PantryItem = { id: existing?.id ?? uid('p'), ingredientId: chosen.id, name: chosen.name, qty, unit: chosen.unit };
    await store.put('pantry', item);
    toast(`${chosen.name} ${existing ? 'updated' : 'added'}.`);
    setIngredientId('');
    setQty(null);
  }

  return (
    <>
      <p className="mb-3 px-1 text-sm text-muted">
        What you already have at home. Grocery lists skip these, and the planner can favor recipes that use them up.
      </p>
      <Card className="mb-4">
        <div className="flex flex-wrap items-end gap-2">
          <label className="min-w-0 flex-[2]">
            <span className="mb-1 block text-[13px] font-medium text-muted">Ingredient</span>
            <select value={ingredientId} onChange={(e) => setIngredientId(e.target.value)} className={inputClass}>
              <option value="">Choose…</option>
              {INGREDIENT_LIST.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            </select>
          </label>
          <div className="w-28">
            <span className="mb-1 block text-[13px] font-medium text-muted">Amount</span>
            <NumberInput value={qty} onChange={setQty} min={0} placeholder="plenty" suffix={chosen?.unit || ''} ariaLabel="Amount on hand" />
          </div>
          <Button variant="primary" disabled={!chosen} onClick={add}>Add</Button>
        </div>
        <p className="mt-2 text-xs text-faint">Leave the amount blank for “I have plenty”. With an amount, the list only adds what you're short.</p>
      </Card>
      {items.length > 6 && (
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search pantry" className={cx(inputClass, 'mb-3')} aria-label="Search pantry" />
      )}
      <Card className="!py-1">
        {filtered.length ? (
          <ul className="divide-y divide-line/60">
            {filtered.map((p) => (
              <li key={p.id} className="flex min-h-12 items-center gap-2">
                <Icon name="box" size={18} className="text-accent" />
                <span className="flex-1">{p.qty === null ? p.name : formatAmount(p.qty, p.unit, p.name)}</span>
                {p.qty === null && <span className="text-sm text-faint">plenty</span>}
                <IconButton icon="trash" size={17} label={`Remove ${p.name}`} onClick={() => store.remove('pantry', p.id)} />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon="box" title="Pantry is empty">Add staples you usually have, like butter, milk or rice.</EmptyState>
        )}
      </Card>
    </>
  );
}
