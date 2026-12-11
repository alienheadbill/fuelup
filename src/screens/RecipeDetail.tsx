import { useState } from 'react';
import type { BlockId, RecipeMeta } from '../types';
import { defaultMeta, useStore } from '../state/store';
import { useActions } from '../state/actions';
import { goBack, navigate, useToday } from '../state/hooks';
import { INGREDIENTS } from '../data/ingredients';
import { formatAmount, formatKcal, formatQty, recipeNutrition, scaleN, roundN } from '../lib/nutrition';
import { recipeConflicts } from '../lib/preferences';
import { enabledBlocks, resolveDay } from '../lib/schedule';
import { addDays, formatDate, formatTime, rangeDays } from '../lib/dates';
import { Button, Card, Chip, EmptyState, Field, IconButton, ScreenHeader, SectionTitle, Sheet, Stepper, Toggle, inputClass, useToast } from '../components/ui';
import { Icon } from '../components/Icon';
import { ConfirmSheet, LogSheet } from '../components/sheets';

const TAG_LABELS: Record<string, string> = {
  portable: 'Portable',
  'no-cook': 'No cooking',
  'make-ahead': 'Make ahead',
  'leftover-friendly': 'Good leftovers',
  'calorie-dense': 'Energy-dense',
  'milk-based': 'Milk-based',
  'low-appetite': 'Easy on low-appetite days',
  'work-friendly': 'Work-friendly',
  freezer: 'Freezes well',
};

export default function RecipeDetail({ id }: { id: string }) {
  const store = useStore();
  const toast = useToast();
  const { today } = useToday();
  const recipe = store.recipeMap[id];
  const [makeServings, setMakeServings] = useState<number | null>(null);
  const [logOpen, setLogOpen] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!recipe) {
    return (
      <div>
        <ScreenHeader title="Recipe" onBack={() => goBack('library')} />
        <EmptyState icon="book" title="Recipe not found" action={<Button onClick={() => navigate('library')}>Back to library</Button>} />
      </div>
    );
  }

  const meta: RecipeMeta = store.metaMap[id] ?? defaultMeta(id);
  const setMeta = (patch: Partial<RecipeMeta>) => store.put('recipeMeta', { ...meta, ...patch });
  const per = recipeNutrition(recipe);
  const makes = makeServings ?? recipe.yield;
  const scale = makes / recipe.yield;
  const conflicts = recipeConflicts(recipe, store.data.foods);

  return (
    <div>
      <ScreenHeader
        title={recipe.name}
        onBack={() => goBack('library')}
        actions={
          <IconButton icon="heart" label={meta.favorite ? 'Remove from favorites' : 'Add to favorites'} className={meta.favorite ? '!text-accent' : ''} onClick={() => { void setMeta({ favorite: !meta.favorite }); toast(meta.favorite ? 'Removed from favorites.' : 'Added to favorites — suggested more often.'); }} />
        }
      />
      <p className="mb-3 text-[15px] text-muted">{recipe.description}</p>
      <div className="mb-4 flex flex-wrap gap-1.5">
        <Chip><Icon name="clock" size={12} />{recipe.prepMinutes} min</Chip>
        {recipe.tags.map((t) => <Chip key={t} tone="accent">{TAG_LABELS[t] ?? t}</Chip>)}
        {recipe.custom && <Chip tone="amber">Your recipe</Chip>}
      </div>

      {conflicts.length > 0 && (
        <div className="mb-4 rounded-2xl bg-caution-soft px-4 py-3 text-sm text-caution" role="note">
          <strong>Heads up:</strong> this recipe {conflicts.map((c) => `${c.level === 'disliked' ? 'includes' : 'contains'} ${c.food.name.toLowerCase()} (${c.level === 'disliked' ? 'dislike' : c.level})`).join('; ')}. It is not suggested in your plan.
        </div>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        <Card>
          <div className="text-[13px] font-semibold uppercase tracking-wide text-muted">Per serving · {recipe.servingSize}</div>
          <div className="mt-1 flex items-baseline gap-1">
            <span className="tabular text-3xl font-bold">~{formatKcal(per.calories)}</span>
            <span className="text-muted">kcal</span>
          </div>
          <div className="tabular mt-1 grid grid-cols-3 gap-2 text-sm">
            <div><div className="text-muted">Protein</div><div className="font-semibold">{Math.round(per.protein)} g</div></div>
            <div><div className="text-muted">Carbs</div><div className="font-semibold">{Math.round(per.carbs)} g</div></div>
            <div><div className="text-muted">Fat</div><div className="font-semibold">{Math.round(per.fat)} g</div></div>
          </div>
          <p className="mt-2 text-xs text-faint">{recipe.nutritionOverride ? 'Entered by you.' : 'Estimated from typical ingredient values; not laboratory-verified.'}</p>
        </Card>
        <Card className="flex flex-col gap-2">
          <Button variant="primary" icon="check" onClick={() => setLogOpen(true)}>Log this now</Button>
          <Button icon="plan" onClick={() => setPlanOpen(true)}>Add to meal plan</Button>
          {recipe.custom && (
            <div className="flex gap-2">
              <Button block icon="edit" onClick={() => navigate(`library/edit/${recipe.id}`)}>Edit</Button>
              <Button block variant="danger" icon="trash" onClick={() => setConfirmDelete(true)}>Delete</Button>
            </div>
          )}
        </Card>
      </div>

      <SectionTitle action={<Stepper value={makes} onChange={setMakeServings} min={0.5} max={Math.max(24, recipe.yield * 4)} step={recipe.yield >= 4 ? 1 : 0.5} label="servings to make" format={(v) => `${formatQty(v)} serving${v === 1 ? '' : 's'}`} />}>
        Ingredients
      </SectionTitle>
      <Card className="!py-2">
        <ul className="divide-y divide-line/50">
          {recipe.ingredients.map((i, idx) => {
            const ing = INGREDIENTS[i.ingredientId];
            return (
              <li key={idx} className="flex min-h-11 items-center gap-3 py-2">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
                <span className="flex-1">
                  {ing ? formatAmount(i.qty * scale, ing.unit, ing.name) : i.ingredientId}
                  {i.note && <span className="text-muted"> — {i.note}</span>}
                  {i.optional && <span className="text-faint"> (optional)</span>}
                </span>
              </li>
            );
          })}
        </ul>
        {scale !== 1 && <p className="pb-1 text-xs text-faint">Scaled from the original {formatQty(recipe.yield)} serving{recipe.yield === 1 ? '' : 's'}. Total ≈ {formatKcal(roundN(scaleN(per, makes)).calories)} kcal.</p>}
      </Card>

      <SectionTitle>Steps</SectionTitle>
      <Card>
        <ol className="space-y-3">
          {recipe.steps.map((s, i) => (
            <li key={i} className="flex gap-3">
              <span className="tabular flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent-soft text-sm font-bold text-accent-ink">{i + 1}</span>
              <span className="pt-0.5 text-[15px] leading-relaxed">{s}</span>
            </li>
          ))}
        </ol>
      </Card>

      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <Card>
          <div className="mb-1 flex items-center gap-2 font-semibold"><Icon name="box" size={18} className="text-accent" />Storage</div>
          <p className="text-[15px] text-muted">{recipe.storage || 'Best eaten fresh.'}</p>
        </Card>
        <Card>
          <div className="mb-1 flex items-center gap-2 font-semibold"><Icon name="swap" size={18} className="text-accent" />Substitutions</div>
          <ul className="list-disc space-y-1 pl-5 text-[15px] text-muted">
            {recipe.substitutions.map((s, i) => <li key={i}>{s}</li>)}
          </ul>
        </Card>
      </div>

      <SectionTitle>In your plan</SectionTitle>
      <Card className="!py-1">
        <Toggle checked={meta.availableAtWork} onChange={(v) => setMeta({ availableAtWork: v })} label="Available at work" description="Can be used for blocks during your shift (e.g. staff meal or something you keep there)." />
        <Toggle checked={meta.hidden} onChange={(v) => setMeta({ hidden: v })} label="Don't suggest this" description="Hidden from meal suggestions. You can still log it." />
      </Card>

      <LogSheet open={logOpen} onClose={() => setLogOpen(false)} date={today} blockId={null} item={{ name: recipe.name, recipeId: recipe.id, perServing: per, servings: 1 }} />
      {planOpen && <AddToPlanSheet recipeId={recipe.id} onClose={() => setPlanOpen(false)} today={today} />}
      <ConfirmSheet open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Delete this recipe?" body="Past food logs keep their nutrition. Planned meals using it will be cleared." confirmLabel="Delete" danger onConfirm={async () => {
        await store.removeMany('plan', store.data.plan.filter((p) => p.recipeId === recipe.id).map((p) => p.id));
        await store.remove('recipes', recipe.id);
        navigate('library');
        toast('Recipe deleted.');
      }} />
    </div>
  );
}

function AddToPlanSheet({ recipeId, onClose, today }: { recipeId: string; onClose: () => void; today: string }) {
  const store = useStore();
  const actions = useActions();
  const toast = useToast();
  const recipe = store.recipeMap[recipeId];
  const [date, setDate] = useState(today);
  const day = resolveDay(store.settings, date, store.overrideMap[date]);
  const blocks = enabledBlocks(day);
  const suggested = blocks.find((b) => recipe.kinds.some((k) => b.kinds.includes(k)))?.id ?? blocks[0]?.id;
  const [blockId, setBlockId] = useState<BlockId | undefined>(suggested);
  const chosen = blocks.some((b) => b.id === blockId) ? blockId : suggested;
  return (
    <Sheet
      open
      onClose={onClose}
      title="Add to meal plan"
      footer={
        <Button variant="primary" block disabled={!chosen} onClick={async () => { await actions.setPlan(date, chosen!, { recipeId, source: 'manual', servings: 1 }); toast(`Added to ${formatDate(date, { weekday: true })}.`); onClose(); }}>
          Add {recipe.name}
        </Button>
      }
    >
      <Field label="Day">
        <select value={date} onChange={(e) => setDate(e.target.value)} className={inputClass}>
          {rangeDays(today, 14).map((d) => <option key={d} value={d}>{d === today ? 'Today' : d === addDays(today, 1) ? 'Tomorrow' : formatDate(d, { weekday: true })}</option>)}
        </select>
      </Field>
      <div className="mt-3" role="radiogroup" aria-label="Eating block">
        {blocks.map((b) => (
          <label key={b.id} className="flex min-h-12 cursor-pointer items-center gap-3 border-b border-line/50 last:border-0">
            <input type="radio" name="block" checked={chosen === b.id} onChange={() => setBlockId(b.id)} className="h-5 w-5 accent-[var(--c-accent)]" />
            <span className="flex-1">{b.label}</span>
            <span className="tabular text-sm text-muted">{formatTime(b.time)}</span>
          </label>
        ))}
      </div>
      <p className="mt-2 text-xs text-faint">This replaces whatever was planned in that block.</p>
    </Sheet>
  );
}
