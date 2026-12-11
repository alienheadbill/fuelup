import { useMemo, useState } from 'react';
import type { Nutrition, Recipe, RecipeIngredient, RecipeTag, SlotKind } from '../types';
import { useStore } from '../state/store';
import { goBack, navigate } from '../state/hooks';
import { INGREDIENTS } from '../data/ingredients';
import { formatKcal, recipeNutrition } from '../lib/nutrition';
import { uid } from '../lib/id';
import { Button, Card, Field, IconButton, NumberInput, ScreenHeader, SectionTitle, TextInput, Toggle, cx, inputClass, useToast } from '../components/ui';

const KIND_OPTIONS: { value: SlotKind; label: string }[] = [
  { value: 'breakfast', label: 'Breakfast' },
  { value: 'meal', label: 'Lunch / dinner' },
  { value: 'snack', label: 'Snack' },
  { value: 'drink', label: 'Drink' },
];
const TAG_OPTIONS: { value: RecipeTag; label: string }[] = [
  { value: 'portable', label: 'Portable' },
  { value: 'no-cook', label: 'No cooking' },
  { value: 'make-ahead', label: 'Make ahead' },
  { value: 'leftover-friendly', label: 'Good leftovers' },
  { value: 'low-appetite', label: 'Low-appetite friendly' },
  { value: 'milk-based', label: 'Milk-based' },
  { value: 'freezer', label: 'Freezes well' },
];

const INGREDIENT_LIST = Object.values(INGREDIENTS).sort((a, b) => a.name.localeCompare(b.name));

/** Create or edit a user recipe. Nutrition is computed from ingredients unless entered manually. */
export default function RecipeForm({ id }: { id?: string }) {
  const store = useStore();
  const toast = useToast();
  const existing = id ? store.data.recipes.find((r) => r.id === id) : undefined;
  const [name, setName] = useState(existing?.name ?? '');
  const [description, setDescription] = useState(existing?.description ?? '');
  const [kinds, setKinds] = useState<SlotKind[]>(existing?.kinds ?? ['meal']);
  const [tags, setTags] = useState<RecipeTag[]>(existing?.tags ?? []);
  const [prep, setPrep] = useState<number | null>(existing?.prepMinutes ?? 15);
  const [yieldN, setYieldN] = useState<number | null>(existing?.yield ?? 1);
  const [servingSize, setServingSize] = useState(existing?.servingSize ?? '1 serving');
  const [ingredients, setIngredients] = useState<RecipeIngredient[]>(existing?.ingredients ?? []);
  const [steps, setSteps] = useState((existing?.steps ?? []).join('\n'));
  const [storage, setStorage] = useState(existing?.storage ?? '');
  const [subs, setSubs] = useState((existing?.substitutions ?? []).join('\n'));
  const [manual, setManual] = useState(Boolean(existing?.nutritionOverride));
  const [n, setN] = useState<Nutrition>(existing?.nutritionOverride ?? { calories: 0, protein: 0, carbs: 0, fat: 0 });
  const [addIng, setAddIng] = useState('');
  const [addQty, setAddQty] = useState<number | null>(1);

  const draft: Recipe = useMemo(
    () => ({
      id: existing?.id ?? `custom-${uid()}`,
      name: name.trim(),
      description: description.trim(),
      kinds: kinds.length ? kinds : ['meal'],
      prepMinutes: prep ?? 0,
      yield: Math.max(yieldN ?? 1, 0.25),
      servingSize: servingSize.trim() || '1 serving',
      ingredients,
      steps: steps.split('\n').map((s) => s.trim()).filter(Boolean),
      storage: storage.trim(),
      substitutions: subs.split('\n').map((s) => s.trim()).filter(Boolean),
      tags,
      foodIds: [],
      custom: true,
      ...(manual ? { nutritionOverride: n } : {}),
    }),
    [existing?.id, name, description, kinds, prep, yieldN, servingSize, ingredients, steps, storage, subs, tags, manual, n],
  );
  const computed = recipeNutrition({ ...draft, nutritionOverride: undefined });
  const valid = draft.name.length > 0 && (manual ? n.calories > 0 : ingredients.length > 0);

  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  async function save() {
    if (!valid) return;
    await store.put('recipes', draft);
    toast(existing ? 'Recipe saved.' : 'Recipe added to your library.');
    navigate(`library/recipe/${draft.id}`);
  }

  return (
    <div>
      <ScreenHeader title={existing ? 'Edit recipe' : 'New recipe'} onBack={() => goBack('library')} />
      <div className="space-y-4">
        <Card className="space-y-4">
          <Field label="Name"><TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Grandma's chicken and rice" /></Field>
          <Field label="Short description"><TextInput value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional" /></Field>
          <div>
            <div className="mb-1 text-[13px] font-medium text-muted">Good for</div>
            <div className="flex flex-wrap gap-2">
              {KIND_OPTIONS.map((k) => (
                <button key={k.value} type="button" aria-pressed={kinds.includes(k.value)} onClick={() => setKinds(toggle(kinds, k.value))} className={cx('min-h-10 rounded-full px-4 text-sm font-semibold', kinds.includes(k.value) ? 'bg-accent text-on-accent' : 'bg-raised text-muted')}>
                  {k.label}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Prep time"><NumberInput value={prep} onChange={setPrep} min={1} max={600} suffix="min" ariaLabel="Prep time minutes" /></Field>
            <Field label="Makes"><NumberInput value={yieldN} onChange={setYieldN} min={0.25} max={48} suffix="serv." ariaLabel="Servings made" /></Field>
            <Field label="Serving size"><TextInput value={servingSize} onChange={(e) => setServingSize(e.target.value)} /></Field>
          </div>
          <div>
            <div className="mb-1 text-[13px] font-medium text-muted">Tags</div>
            <div className="flex flex-wrap gap-2">
              {TAG_OPTIONS.map((t) => (
                <button key={t.value} type="button" aria-pressed={tags.includes(t.value)} onClick={() => setTags(toggle(tags, t.value))} className={cx('min-h-9 rounded-full px-3 text-[13px] font-semibold', tags.includes(t.value) ? 'bg-accent-soft text-accent-ink ring-1 ring-accent/40' : 'bg-raised text-muted')}>
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        </Card>

        <SectionTitle>Ingredients</SectionTitle>
        <Card>
          <ul className="divide-y divide-line/50">
            {ingredients.map((i, idx) => {
              const ing = INGREDIENTS[i.ingredientId];
              return (
                <li key={idx} className="flex min-h-12 items-center gap-2 py-1.5">
                  <div className="w-24">
                    <NumberInput value={i.qty} onChange={(v) => setIngredients(ingredients.map((x, j) => (j === idx ? { ...x, qty: v ?? 0 } : x)))} min={0} ariaLabel={`Quantity of ${ing?.name}`} />
                  </div>
                  <span className="flex-1 text-[15px]">{ing?.unit ? `${ing.unit} ` : '× '}{ing?.name}</span>
                  <IconButton icon="trash" label={`Remove ${ing?.name}`} size={18} onClick={() => setIngredients(ingredients.filter((_, j) => j !== idx))} />
                </li>
              );
            })}
          </ul>
          <div className="mt-2 flex flex-wrap items-end gap-2">
            <label className="min-w-0 flex-[2]">
              <span className="mb-1 block text-[13px] font-medium text-muted">Add ingredient</span>
              <select value={addIng} onChange={(e) => setAddIng(e.target.value)} className={inputClass}>
                <option value="">Choose…</option>
                {INGREDIENT_LIST.map((i) => <option key={i.id} value={i.id}>{i.name}{i.unit ? ` (${i.unit})` : ''}</option>)}
              </select>
            </label>
            <div className="w-24"><NumberInput value={addQty} onChange={setAddQty} min={0} ariaLabel="Quantity" /></div>
            <Button disabled={!addIng || !addQty} onClick={() => { setIngredients([...ingredients, { ingredientId: addIng, qty: addQty! }]); setAddIng(''); setAddQty(1); }}>Add</Button>
          </div>
          <p className="mt-2 text-xs text-faint">Ingredients come from FuelUp's ingredient table so nutrition and grocery lists work. Missing something? Use the closest match, or enter nutrition manually below.</p>
        </Card>

        <SectionTitle>Nutrition per serving</SectionTitle>
        <Card>
          <div className="tabular text-sm">
            Estimated from ingredients: <strong>~{formatKcal(computed.calories)} kcal</strong> · {Math.round(computed.protein)} g protein
          </div>
          <Toggle checked={manual} onChange={(v) => { setManual(v); if (v && !n.calories) setN({ calories: Math.round(computed.calories), protein: Math.round(computed.protein), carbs: Math.round(computed.carbs), fat: Math.round(computed.fat) }); }} label="Enter nutrition manually" description="E.g. from a package label." />
          {manual && (
            <div className="grid grid-cols-4 gap-2">
              {(['calories', 'protein', 'carbs', 'fat'] as const).map((k) => (
                <Field key={k} label={k === 'calories' ? 'kcal' : `${k} (g)`}>
                  <NumberInput value={n[k]} onChange={(v) => setN({ ...n, [k]: v ?? 0 })} min={0} ariaLabel={k} />
                </Field>
              ))}
            </div>
          )}
        </Card>

        <SectionTitle>Directions</SectionTitle>
        <Card className="space-y-4">
          <Field label="Steps (one per line)">
            <textarea value={steps} onChange={(e) => setSteps(e.target.value)} rows={5} className={cx(inputClass, 'py-2')} />
          </Field>
          <Field label="Storage"><TextInput value={storage} onChange={(e) => setStorage(e.target.value)} placeholder="e.g. Refrigerate up to 3 days" /></Field>
          <Field label="Substitutions (one per line)">
            <textarea value={subs} onChange={(e) => setSubs(e.target.value)} rows={3} className={cx(inputClass, 'py-2')} />
          </Field>
        </Card>

        <Button variant="primary" size="lg" block disabled={!valid} onClick={save}>
          {existing ? 'Save recipe' : 'Add recipe'}
        </Button>
        {!valid && <p className="text-center text-sm text-muted">Add a name and at least one ingredient (or manual nutrition).</p>}
      </div>
    </div>
  );
}
