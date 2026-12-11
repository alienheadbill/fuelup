import { useMemo, useState } from 'react';
import type { FoodCategory, FoodItem, Preference, Recipe, SlotKind } from '../types';
import { useStore } from '../state/store';
import { navigate } from '../state/hooks';
import { Button, Card, Chip, EmptyState, Field, IconButton, ScreenHeader, Segmented, Sheet, TextInput, cx, inputClass, useToast } from '../components/ui';
import { Icon } from '../components/Icon';
import { RecipeRow, ConfirmSheet } from '../components/sheets';
import { defaultKeywords } from '../lib/preferences';
import { uid } from '../lib/id';
import RecipeDetail from './RecipeDetail';
import RecipeForm from './RecipeForm';

export default function Library({ sub }: { sub: string[] }) {
  if (sub[0] === 'recipe' && sub[1]) return <RecipeDetail id={sub[1]} />;
  if (sub[0] === 'new') return <RecipeForm />;
  if (sub[0] === 'edit' && sub[1]) return <RecipeForm id={sub[1]} />;
  return <LibraryHome tab={sub[0] === 'foods' ? 'foods' : 'recipes'} />;
}

function LibraryHome({ tab }: { tab: 'recipes' | 'foods' }) {
  return (
    <div>
      <ScreenHeader
        title="Library"
        actions={
          <>
            {tab === 'recipes' && <IconButton icon="plus" label="Add your own recipe" onClick={() => navigate('library/new')} />}
            <IconButton icon="sliders" label="Settings" onClick={() => navigate('settings')} />
          </>
        }
      />
      <div className="mb-4">
        <Segmented label="Library section" value={tab} onChange={(v) => navigate(v === 'foods' ? 'library/foods' : 'library')} options={[{ value: 'recipes', label: 'Recipes' }, { value: 'foods', label: 'My foods' }]} />
      </div>
      {tab === 'recipes' ? <RecipeList /> : <FoodList />}
    </div>
  );
}

type KindFilter = 'all' | SlotKind;
type Extra = 'none' | 'favorites' | 'portable' | 'work' | 'make-ahead' | 'hidden';

function RecipeList() {
  const store = useStore();
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<KindFilter>('all');
  const [prep, setPrep] = useState<number | null>(null);
  const [extra, setExtra] = useState<Extra>('none');

  const list = useMemo(() => {
    const query = q.trim().toLowerCase();
    return store.recipes
      .filter((r) => (extra === 'hidden' ? store.metaMap[r.id]?.hidden : !store.metaMap[r.id]?.hidden))
      .filter((r) => kind === 'all' || r.kinds.includes(kind))
      .filter((r) => !prep || r.prepMinutes <= prep)
      .filter((r) => {
        const m = store.metaMap[r.id];
        if (extra === 'favorites') return m?.favorite;
        if (extra === 'portable') return r.tags.includes('portable');
        if (extra === 'work') return m?.availableAtWork || r.tags.includes('work-friendly');
        if (extra === 'make-ahead') return r.tags.includes('make-ahead');
        return true;
      })
      .filter((r) => !query || r.name.toLowerCase().includes(query) || r.description.toLowerCase().includes(query) || r.foodIds.some((f) => f.replace(/-/g, ' ').includes(query)))
      .sort((a, b) => Number(Boolean(store.metaMap[b.id]?.favorite)) - Number(Boolean(store.metaMap[a.id]?.favorite)) || a.name.localeCompare(b.name));
  }, [store.recipes, store.metaMap, q, kind, prep, extra]);

  const chip = (active: boolean) => cx('min-h-9 shrink-0 rounded-full px-3.5 text-[13px] font-semibold transition', active ? 'bg-accent text-on-accent' : 'bg-surface text-muted ring-1 ring-line/70 hover:text-ink');

  return (
    <>
      <div className="relative mb-3">
        <Icon name="search" size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${store.recipes.length} recipes`} className={cx(inputClass, '!bg-surface pl-9 ring-1 !ring-line/70')} aria-label="Search recipes" />
      </div>
      <div className="-mx-4 mb-2 flex gap-2 overflow-x-auto px-4 pb-1" role="group" aria-label="Meal type">
        {(['all', 'breakfast', 'meal', 'snack', 'drink'] as KindFilter[]).map((k) => (
          <button key={k} type="button" aria-pressed={kind === k} className={chip(kind === k)} onClick={() => setKind(k)}>
            {k === 'all' ? 'All' : k === 'meal' ? 'Meals' : k === 'breakfast' ? 'Breakfast' : k === 'snack' ? 'Snacks' : 'Drinks'}
          </button>
        ))}
        <span className="w-px shrink-0 bg-line" aria-hidden="true" />
        {[10, 20, 30].map((m) => (
          <button key={m} type="button" aria-pressed={prep === m} className={chip(prep === m)} onClick={() => setPrep(prep === m ? null : m)}>
            ≤ {m} min
          </button>
        ))}
      </div>
      <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1" role="group" aria-label="More filters">
        {([['favorites', 'Favorites'], ['portable', 'Portable'], ['work', 'At work'], ['make-ahead', 'Make ahead'], ['hidden', 'Hidden']] as [Extra, string][]).map(([k, label]) => (
          <button key={k} type="button" aria-pressed={extra === k} className={chip(extra === k)} onClick={() => setExtra(extra === k ? 'none' : k)}>
            {label}
          </button>
        ))}
      </div>
      <Card className="!py-1">
        {list.length ? (
          <ul className="divide-y divide-line/60">
            {list.map((r) => (
              <li key={r.id}>
                <RecipeRow recipe={r} onClick={() => navigate(`library/recipe/${r.id}`)} />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon="search" title="No recipes match">Try fewer filters.</EmptyState>
        )}
      </Card>
      <p className="mt-3 px-1 text-xs text-faint">Nutrition is estimated from typical ingredient values and is not laboratory-verified.</p>
    </>
  );
}

// ───────────── Food preferences ─────────────
const PREF_GROUPS: { pref: Preference; title: string; help: string }[] = [
  { pref: 'preferred', title: 'Foods I like', help: 'Suggested most often.' },
  { pref: 'tolerated', title: 'Okay sometimes', help: 'Used occasionally.' },
  { pref: 'disliked', title: 'Dislikes', help: 'Left out of suggestions. Not a medical issue.' },
  { pref: 'allergy', title: 'Allergies', help: 'Always excluded. Recipes that contain them are flagged.' },
  { pref: 'restriction', title: 'Dietary restrictions', help: 'Always excluded (religious, ethical or medical).' },
];

export const CATEGORY_LABELS: Record<FoodCategory, string> = {
  breakfast: 'Breakfast',
  protein: 'Protein',
  carb: 'Carbohydrate',
  fruit: 'Fruit',
  vegetable: 'Vegetable',
  snack_drink: 'Snack or drink',
  other: 'Other',
};

function FoodList() {
  const store = useStore();
  const [editing, setEditing] = useState<FoodItem | null>(null);
  const [isNew, setIsNew] = useState(false);
  return (
    <>
      <p className="mb-3 px-1 text-sm text-muted">
        Your tastes drive the meal suggestions. Dislikes are about taste. Allergies and restrictions are safety exclusions and are always kept out.
      </p>
      <Button variant="primary" icon="plus" className="mb-4" onClick={() => { setIsNew(true); setEditing({ id: uid('food'), name: '', category: 'other', preference: 'preferred', keywords: [], preparations: [], notes: '', custom: true }); }}>
        Add a food
      </Button>
      {PREF_GROUPS.map((g) => {
        const foods = store.data.foods.filter((f) => f.preference === g.pref).sort((a, b) => a.name.localeCompare(b.name));
        if (!foods.length && (g.pref === 'allergy' || g.pref === 'restriction')) {
          return (
            <div key={g.pref} className="mb-4">
              <h2 className="mb-1 px-1 text-[13px] font-semibold uppercase tracking-wide text-muted">{g.title}</h2>
              <p className="px-1 text-sm text-faint">None added. {g.help}</p>
            </div>
          );
        }
        if (!foods.length) return null;
        return (
          <div key={g.pref} className="mb-5">
            <h2 className="px-1 text-[13px] font-semibold uppercase tracking-wide text-muted">{g.title} <span className="font-normal normal-case tracking-normal text-faint">· {g.help}</span></h2>
            <Card className="mt-2 !py-1">
              <ul className="divide-y divide-line/60">
                {foods.map((f) => (
                  <li key={f.id}>
                    <button type="button" className="flex min-h-12 w-full items-center gap-3 py-2 text-left" onClick={() => { setIsNew(false); setEditing(f); }}>
                      <div className="min-w-0 flex-1">
                        <div className="font-medium">{f.name}</div>
                        <div className="truncate text-[13px] text-muted">
                          {CATEGORY_LABELS[f.category]}
                          {f.preparations.length > 0 && ` · ${f.preparations.join(', ')}`}
                          {f.notes && ` · ${f.notes}`}
                        </div>
                      </div>
                      {(f.preference === 'allergy' || f.preference === 'restriction') && <Chip tone="caution">{f.preference === 'allergy' ? 'Allergy' : 'Restriction'}</Chip>}
                      <Icon name="right" size={18} className="text-faint" />
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        );
      })}
      {editing && <FoodSheet food={editing} isNew={isNew} onClose={() => setEditing(null)} />}
    </>
  );
}

function FoodSheet({ food, isNew, onClose }: { food: FoodItem; isNew: boolean; onClose: () => void }) {
  const store = useStore();
  const toast = useToast();
  const [f, setF] = useState<FoodItem>(food);
  const [prepText, setPrepText] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const set = (patch: Partial<FoodItem>) => setF((x) => ({ ...x, ...patch }));
  const excluding = f.preference === 'disliked' || f.preference === 'allergy' || f.preference === 'restriction';

  async function save() {
    const name = f.name.trim();
    if (!name) return;
    const keywords = excluding && f.keywords.length === 0 && (f.custom || isNew) ? defaultKeywords(name) : f.keywords;
    await store.put('foods', { ...f, name, keywords });
    toast(isNew ? `${name} added.` : 'Saved.');
    onClose();
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={isNew ? 'Add a food' : 'Edit food'}
      footer={
        <div className="flex gap-2">
          {!isNew && <Button variant="danger" icon="trash" onClick={() => setConfirmDelete(true)}>Delete</Button>}
          <Button variant="primary" block disabled={!f.name.trim()} onClick={save}>Save</Button>
        </div>
      }
    >
      <div className="space-y-4">
        <Field label="Name">
          <TextInput value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. Chicken nuggets" autoFocus={isNew} />
        </Field>
        <Field label="How do you feel about it?">
          <select value={f.preference} onChange={(e) => set({ preference: e.target.value as Preference })} className={inputClass}>
            <option value="preferred">I like it</option>
            <option value="tolerated">Okay sometimes</option>
            <option value="disliked">I dislike it (taste)</option>
            <option value="allergy">Allergy</option>
            <option value="restriction">Dietary restriction</option>
          </select>
        </Field>
        <Field label="Category">
          <select value={f.category} onChange={(e) => set({ category: e.target.value as FoodCategory })} className={inputClass}>
            {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </Field>
        <div>
          <div className="mb-1 text-[13px] font-medium text-muted">Preferred ways to have it</div>
          <div className="mb-2 flex flex-wrap gap-1.5">
            {f.preparations.map((p) => (
              <button key={p} type="button" className="inline-flex min-h-8 items-center gap-1 rounded-full bg-accent-soft px-3 text-sm font-medium text-accent-ink" onClick={() => set({ preparations: f.preparations.filter((x) => x !== p) })} aria-label={`Remove ${p}`}>
                {p} <Icon name="x" size={14} />
              </button>
            ))}
            {!f.preparations.length && <span className="text-sm text-faint">None yet</span>}
          </div>
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const t = prepText.trim(); if (t && !f.preparations.includes(t)) set({ preparations: [...f.preparations, t] }); setPrepText(''); }}>
            <TextInput value={prepText} onChange={(e) => setPrepText(e.target.value)} placeholder="e.g. Crispy, with ketchup" aria-label="Add a preparation" />
            <Button type="submit" disabled={!prepText.trim()}>Add</Button>
          </form>
        </div>
        {excluding && (
          <Field label="Match words" hint="Recipes whose name or ingredients contain any of these words are kept out of suggestions. Separate with commas.">
            <TextInput value={f.keywords.join(', ')} onChange={(e) => set({ keywords: e.target.value.split(',').map((k) => k.trim().toLowerCase()).filter(Boolean) })} placeholder={f.name ? defaultKeywords(f.name).join(', ') : 'e.g. peanut'} />
          </Field>
        )}
        <Field label="Notes">
          <TextInput value={f.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="Anything worth remembering" />
        </Field>
      </div>
      <ConfirmSheet open={confirmDelete} onClose={() => setConfirmDelete(false)} title={`Delete ${f.name}?`} body="It will no longer affect suggestions." confirmLabel="Delete" danger onConfirm={async () => { await store.remove('foods', f.id); toast('Food removed.'); onClose(); }} />
    </Sheet>
  );
}

export type { Recipe };
