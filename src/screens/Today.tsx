import { useEffect, useMemo, useRef, useState } from 'react';
import type { BlockId, PortionKey } from '../types';
import { useStore } from '../state/store';
import { describeEntry, useActions } from '../state/actions';
import { navigate, useToday } from '../state/hooks';
import { blockTiming, enabledBlocks, resolveDay, type ResolvedBlock } from '../lib/schedule';
import { dayMinutes, formatDate, formatTime, minutesIntoDay, rangeDays, weekdayIndex, weekdayName } from '../lib/dates';
import { planId } from '../lib/generator';
import { blockState, dayTotals, latestWeight } from '../lib/stats';
import { formatKcal, formatQty, portionLabel } from '../lib/nutrition';
import { Button, Card, Chip, IconButton, ScreenHeader, SectionTitle, Sheet, Stepper, Toggle, cx, inputClass, useToast } from '../components/ui';
import { Icon } from '../components/Icon';
import { MoveCard } from '../components/MoveCard';
import { LogSheet, LowAppetiteSheet, NutritionLine, RecipePickerSheet, WeightSheet, type LoggableItem } from '../components/sheets';
import { QuickAddSheet } from '../components/FoodLogSheet';

type SheetState =
  | { type: 'none' }
  | { type: 'block'; blockId: BlockId }
  | { type: 'log'; blockId: BlockId | null; item: LoggableItem; portion: PortionKey }
  | { type: 'swap'; blockId: BlockId }
  | { type: 'low'; blockId: BlockId | null }
  | { type: 'quick'; blockId: BlockId | null }
  | { type: 'weight' };

function greeting(now: Date) {
  const h = now.getHours();
  if (h < 5) return 'Late night';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function relMinutes(mins: number): string {
  if (mins <= 0) return 'now';
  if (mins < 60) return `in ${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `in ${h} hr${m ? ` ${m} min` : ''}`;
}

export default function Today() {
  const store = useStore();
  const actions = useActions();
  const toast = useToast();
  const { now, today } = useToday();
  const { settings, data, overrideMap } = store;
  const [sheet, setSheet] = useState<SheetState>({ type: 'none' });
  const close = () => setSheet({ type: 'none' });

  const day = resolveDay(settings, today, overrideMap[today]);
  const blocks = enabledBlocks(day);
  const removed = day.blocks.filter((b) => !b.enabled);
  const logsToday = useMemo(() => data.logs.filter((l) => l.date === today), [data.logs, today]);
  const totals = dayTotals(logsToday);
  const ds = settings.dayStartHour;
  const timing = blockTiming(day, now, ds);
  const planMap = useMemo(() => Object.fromEntries(data.plan.map((p) => [p.id, p])), [data.plan]);
  const leftovers = actions.availableLeftovers(today);
  const savedFrom = new Set(data.leftovers.filter((l) => l.fromPlanId).map((l) => l.fromPlanId));
  const weight = latestWeight(data.weights);
  const currentWeight = weight?.weightLb ?? settings.profile.startWeightLb;
  const nextMilestone = settings.profile.milestones.filter((m) => currentWeight !== null && m > currentWeight).sort((a, b) => a - b)[0];
  const journalToday = data.journal.find((j) => j.date === today);

  // Make sure today (through Sunday) has suggestions.
  const generating = useRef(false);
  useEffect(() => {
    if (generating.current) return;
    if (data.plan.some((p) => p.date === today)) return;
    generating.current = true;
    const dates = rangeDays(today, 7 - weekdayIndex(today));
    void actions.generate(dates).finally(() => (generating.current = false));
  }, [today, data.plan, actions]);

  const itemFor = (blockId: BlockId): LoggableItem | null => {
    const entry = planMap[planId(today, blockId)];
    const d = describeEntry(store, entry);
    if (!d || !d.perServing) return null;
    return { name: d.name, recipeId: d.recipe?.id ?? null, perServing: d.perServing, servings: entry!.servings, leftoverId: d.leftover?.id };
  };

  const stateOf = (b: ResolvedBlock) => blockState(logsToday, b.id);
  const mins = minutesIntoDay(now, today);
  const hero: ResolvedBlock | null =
    (timing.current && stateOf(timing.current) === 'none' && !savedFrom.has(planId(today, timing.current.id)) ? timing.current : null) ??
    blocks.find((b) => dayMinutes(b.time, ds) > mins && stateOf(b) === 'none') ??
    null;
  const heroItem = hero ? itemFor(hero.id) : null;
  const working = day.shift !== 'off';

  const sheetBlock = 'blockId' in sheet && sheet.blockId ? day.blocks.find((b) => b.id === sheet.blockId) ?? null : null;
  const defaultBlock = (timing.current ?? timing.next ?? blocks[blocks.length - 1])?.id ?? null;

  const target = settings.calorieTarget;
  const pct = target ? Math.min(100, Math.round((totals.calories / target) * 100)) : 0;

  return (
    <div>
      <ScreenHeader
        title={greeting(now)}
        subtitle={`${weekdayName(today)}, ${formatDate(today)}`}
        actions={
          <>
            <IconButton icon="plus" label="Quick add food" onClick={() => setSheet({ type: 'quick', blockId: defaultBlock })} />
            <IconButton icon="sliders" label="Settings" onClick={() => navigate('settings')} />
          </>
        }
      />

      <button
        type="button"
        onClick={() => navigate(`settings/schedule/${today}`)}
        className="mb-4 inline-flex min-h-9 items-center gap-2 rounded-full bg-surface px-3.5 text-sm font-medium ring-1 ring-line/60 transition hover:bg-raised"
      >
        <Icon name={day.shift === 'off' ? 'leaf' : 'briefcase'} size={16} className="text-accent" />
        {settings.shifts[day.shift].label}
        {day.workStart && day.workEnd && <span className="text-muted">· {formatTime(day.workStart)}–{formatTime(day.workEnd)}</span>}
        {day.shiftOverridden && <Chip>changed</Chip>}
        <Icon name="right" size={15} className="text-faint" />
      </button>

      <div className="grid gap-3 md:grid-cols-2">
        {/* Next up */}
        <Card className="md:col-span-2 !bg-amber-soft !ring-amber/20">
          {hero ? (
            <>
              <div className="flex items-baseline justify-between gap-2">
                <div className="text-[13px] font-semibold uppercase tracking-wide text-amber">
                  {timing.current?.id === hero.id ? 'Now' : 'Up next'} · {hero.label}
                </div>
                <div className="tabular text-sm font-semibold text-amber">
                  {formatTime(hero.time)} {timing.current?.id !== hero.id && <span className="font-normal">({relMinutes(dayMinutes(hero.time, ds) - mins)})</span>}
                </div>
              </div>
              <div className="mt-1.5 text-[22px] font-bold leading-snug">{heroItem?.name ?? 'Nothing planned yet'}</div>
              {heroItem && <NutritionLine n={{ ...heroItem.perServing, calories: heroItem.perServing.calories * heroItem.servings, protein: heroItem.perServing.protein * heroItem.servings }} />}
              {hero.duringWork && working && <div className="mt-1 flex items-center gap-1.5 text-sm text-muted"><Icon name="briefcase" size={15} /> During your shift</div>}
              <div className="mt-4 flex flex-wrap gap-2">
                {heroItem ? (
                  <Button variant="primary" icon="check" onClick={() => setSheet({ type: 'log', blockId: hero.id, item: heroItem, portion: 'full' })}>
                    Log it
                  </Button>
                ) : (
                  <Button variant="primary" icon="plus" onClick={() => setSheet({ type: 'swap', blockId: hero.id })}>
                    Choose something
                  </Button>
                )}
                <Button icon="swap" onClick={() => setSheet({ type: 'swap', blockId: hero.id })}>
                  Swap meal
                </Button>
                <Button variant="ghost" icon="pause" onClick={() => setSheet({ type: 'low', blockId: hero.id })}>
                  Low appetite
                </Button>
              </div>
            </>
          ) : (
            <div>
              <div className="text-[13px] font-semibold uppercase tracking-wide text-amber">Rest of today</div>
              <div className="mt-1.5 text-xl font-bold">No more blocks scheduled today.</div>
              <p className="mt-1 text-sm text-muted">If you get hungry later, quick-add anything — late snacks count toward today until {settings.dayStartHour}:00 AM.</p>
              <div className="mt-3 flex gap-2">
                <Button icon="plus" onClick={() => setSheet({ type: 'quick', blockId: null })}>Quick add</Button>
                <Button variant="ghost" icon="pause" onClick={() => setSheet({ type: 'low', blockId: null })}>Low appetite ideas</Button>
              </div>
            </div>
          )}
        </Card>

        {/* Totals */}
        <Card>
          <div className="text-[13px] font-semibold uppercase tracking-wide text-muted">Today so far</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="tabular text-[34px] font-bold leading-none" data-testid="kcal-today">{formatKcal(totals.calories)}</span>
            <span className="text-muted">kcal{target ? ` of ${formatKcal(target)}` : ''}</span>
          </div>
          <div className="tabular mt-1 text-sm text-muted">
            {Math.round(totals.protein)} g protein{settings.proteinTarget ? ` of ${settings.proteinTarget} g` : ''} · {logsToday.length} {logsToday.length === 1 ? 'item' : 'items'}
          </div>
          {target ? (
            <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-raised" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Calories toward today's target">
              <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${pct}%` }} />
            </div>
          ) : (
            <button type="button" onClick={() => navigate('settings#targets')} className="mt-3 text-left text-[13px] text-muted underline-offset-2 hover:underline">
              No calorie target set. Add one from your care team in Settings.
            </button>
          )}
          <div className="mt-2 text-xs text-faint">Estimates, not exact values.</div>
        </Card>

        {/* Weight */}
        <Card>
          <button type="button" className="block w-full text-left" onClick={() => setSheet({ type: 'weight' })}>
            <div className="flex items-center justify-between">
              <div className="text-[13px] font-semibold uppercase tracking-wide text-muted">Weight</div>
              <Icon name="plus" size={18} className="text-accent" />
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="tabular text-[34px] font-bold leading-none">{currentWeight ?? '—'}</span>
              <span className="text-muted">lb</span>
            </div>
            <div className="mt-1 text-sm text-muted">
              {weight ? `Last logged ${formatDate(weight.date)}` : 'Starting weight · tap to log'}
            </div>
            {nextMilestone && currentWeight !== null && (
              <div className="mt-3 flex items-center gap-2 text-sm">
                <Icon name="flag" size={16} className="text-accent" />
                <span>
                  Next milestone <strong>{nextMilestone} lb</strong> · {formatQty(Math.round((nextMilestone - currentWeight) * 10) / 10)} lb to go
                </span>
              </div>
            )}
          </button>
        </Card>
      </div>

      {leftovers.length > 0 && (
        <>
          <SectionTitle>Saved for later</SectionTitle>
          <Card className="!py-1">
            <ul className="divide-y divide-line/60">
              {leftovers.map((l) => (
                <li key={l.id} className="flex min-h-14 flex-wrap items-center gap-2 py-2">
                  <div className="min-w-0 flex-1">
                    <div className="font-medium">{l.name}</div>
                    <div className="text-[13px] text-muted">
                      {formatQty(l.servings)} serving{l.servings > 1 ? 's' : ''} · ~{formatKcal(l.nutrition.calories)} kcal · use by {formatDate(l.useBy, { weekday: true })}
                    </div>
                  </div>
                  <Button size="sm" variant="primary" onClick={() => setSheet({ type: 'log', blockId: defaultBlock, item: { name: l.name, recipeId: l.recipeId, perServing: { calories: l.nutrition.calories / l.servings, protein: l.nutrition.protein / l.servings, carbs: l.nutrition.carbs / l.servings, fat: l.nutrition.fat / l.servings }, servings: l.servings, leftoverId: l.id }, portion: 'full' })}>
                    Eat now
                  </Button>
                  <Button size="sm" variant="ghost" onClick={async () => { await actions.setLeftoverStatus(l.id, 'discarded'); toast('Removed from leftovers.', { label: 'Undo', run: () => actions.setLeftoverStatus(l.id, 'available') }); }}>
                    Remove
                  </Button>
                </li>
              ))}
            </ul>
          </Card>
        </>
      )}

      <SectionTitle action={<Button size="sm" variant="ghost" onClick={() => navigate('plan')}>Week</Button>}>Today's schedule</SectionTitle>
      <Card className="!px-2 !py-1">
        <ol>
          {blocks.map((b, i) => {
            const st = stateOf(b);
            const item = itemFor(b.id);
            const logs = logsToday.filter((l) => l.blockId === b.id);
            const isCurrent = timing.current?.id === b.id;
            const isNext = !isCurrent && timing.next?.id === b.id && (!timing.current || stateOf(timing.current) !== 'none');
            const past = dayMinutes(b.time, ds) < mins && !isCurrent;
            const saved = savedFrom.has(planId(today, b.id)) && st === 'none';
            return (
              <li key={b.id} className={cx(i > 0 && 'border-t border-line/60')}>
                <button type="button" onClick={() => setSheet({ type: 'block', blockId: b.id })} className="flex min-h-16 w-full items-start gap-3 rounded-2xl px-2 py-3 text-left transition hover:bg-raised/50" aria-label={`${b.label} at ${formatTime(b.time)}${item ? `, ${item.name}` : ''}`}>
                  <div className="tabular w-[4.4rem] shrink-0 pt-0.5 text-sm font-semibold text-muted">{formatTime(b.time)}</div>
                  <StatusDot state={st} highlight={(isCurrent || isNext) && st === 'none'} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[13px] font-semibold uppercase tracking-wide text-muted">{b.label}</span>
                      {st === 'eaten' && <Chip tone="accent"><Icon name="check" size={12} strokeWidth={2.6} />Eaten</Chip>}
                      {st === 'some' && <Chip tone="accent">Had some</Chip>}
                      {saved && <Chip tone="amber">Saved for later</Chip>}
                      {st === 'none' && !saved && isCurrent && <Chip tone="amber">Now</Chip>}
                      {st === 'none' && !saved && isNext && <Chip tone="amber">Up next</Chip>}
                      {st === 'none' && !saved && past && <span className="text-xs text-faint">Not logged</span>}
                      {b.duringWork && working && <Icon name="briefcase" size={14} className="text-faint" label="During your shift" />}
                      {b.overridden && <Icon name="edit" size={13} className="text-faint" label="Time changed for today" />}
                    </div>
                    <div className={cx('truncate font-medium', !item && 'text-faint')}>{item?.name ?? 'Nothing planned'}</div>
                    {logs.map((l) => (
                      <div key={l.id} className="tabular truncate text-[13px] text-accent-ink">
                        ✓ {l.name !== item?.name ? `${l.name} · ` : ''}{portionLabel(l)} · ~{formatKcal(l.nutrition.calories)} kcal
                      </div>
                    ))}
                  </div>
                  <Icon name="right" size={18} className="mt-1 text-faint" />
                </button>
              </li>
            );
          })}
        </ol>
        {(() => {
          const extras = logsToday.filter((l) => !l.blockId);
          if (!extras.length) return null;
          return (
            <div className="border-t border-line/60 px-2 py-3">
              <div className="text-[13px] font-semibold uppercase tracking-wide text-muted">Extras</div>
              {extras.map((l) => (
                <div key={l.id} className="flex items-center gap-2 text-sm">
                  <span className="flex-1 truncate">{l.name} · {portionLabel(l)}</span>
                  <span className="tabular text-muted">~{formatKcal(l.nutrition.calories)} kcal</span>
                  <IconButton icon="trash" label={`Delete ${l.name}`} size={17} onClick={async () => { const prev = await actions.deleteLog(l.id); toast('Entry removed.', prev && { label: 'Undo', run: () => actions.restoreLog(prev) }); }} />
                </div>
              ))}
            </div>
          );
        })()}
        {removed.length > 0 && (
          <div className="border-t border-line/60 px-2 py-3 text-sm text-muted">
            Not scheduled today: {removed.map((b, i) => (
              <span key={b.id}>
                {i > 0 && ', '}
                <button type="button" className="font-medium text-accent-ink underline-offset-2 hover:underline" onClick={() => store.updateOverride(today, { blocks: { [b.id]: { enabled: true } } })}>
                  {b.label} (restore)
                </button>
              </span>
            ))}
          </div>
        )}
      </Card>

      <div className="mt-3">
        <MoveCard />
      </div>

      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <Card>
          <button type="button" className="flex w-full items-center gap-3 text-left" onClick={() => navigate(`journal/${today}`)}>
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-accent-soft text-accent-ink"><Icon name="journal" /></div>
            <div className="flex-1">
              <div className="font-semibold">Appetite check-in</div>
              <div className="text-sm text-muted">{journalToday ? 'Logged today · tap to edit' : 'Optional — 30 seconds. Helps spot patterns.'}</div>
            </div>
            <Icon name="right" size={18} className="text-faint" />
          </button>
        </Card>
        <Card>
          <button type="button" className="flex w-full items-center gap-3 text-left" onClick={() => setSheet({ type: 'low', blockId: hero?.id ?? null })}>
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-amber-soft text-amber"><Icon name="pause" /></div>
            <div className="flex-1">
              <div className="font-semibold">Low appetite?</div>
              <div className="text-sm text-muted">Smaller portions, easy snacks and drinks.</div>
            </div>
            <Icon name="right" size={18} className="text-faint" />
          </button>
        </Card>
      </div>

      {/* ───── Sheets ───── */}
      {sheet.type === 'block' && sheetBlock && (
        <BlockSheet
          today={today}
          block={sheetBlock}
          item={itemFor(sheetBlock.id)}
          onClose={close}
          onLog={(item) => setSheet({ type: 'log', blockId: sheetBlock.id, item, portion: 'full' })}
          onSwap={() => setSheet({ type: 'swap', blockId: sheetBlock.id })}
          onLow={() => setSheet({ type: 'low', blockId: sheetBlock.id })}
          onQuick={() => setSheet({ type: 'quick', blockId: sheetBlock.id })}
        />
      )}
      <LogSheet open={sheet.type === 'log'} onClose={close} date={today} blockId={sheet.type === 'log' ? sheet.blockId : null} item={sheet.type === 'log' ? sheet.item : null} initialPortion={sheet.type === 'log' ? sheet.portion : 'full'} />
      {sheet.type === 'swap' && sheetBlock && (
        <RecipePickerSheet
          open
          onClose={close}
          title={`Swap ${sheetBlock.label.toLowerCase()}`}
          kinds={sheetBlock.kinds}
          date={today}
          duringWork={sheetBlock.duringWork}
          working={working}
          currentId={planMap[planId(today, sheetBlock.id)]?.recipeId}
          onPick={async (r) => {
            await actions.setPlan(today, sheetBlock.id, { recipeId: r.id, source: 'manual', servings: 1 });
            toast(`${sheetBlock.label}: ${r.name}`);
          }}
        />
      )}
      <LowAppetiteSheet
        open={sheet.type === 'low'}
        onClose={close}
        date={today}
        blockId={sheet.type === 'low' ? sheet.blockId : null}
        planned={sheet.type === 'low' && sheet.blockId ? itemFor(sheet.blockId) : null}
        working={working}
        duringWork={Boolean(sheetBlock?.duringWork)}
        onLog={(item, portion) => setSheet({ type: 'log', blockId: sheet.type === 'low' ? sheet.blockId : null, item, portion })}
        onSwap={async (r) => {
          if (sheet.type === 'low' && sheet.blockId) {
            await actions.setPlan(today, sheet.blockId, { recipeId: r.id, source: 'manual', servings: 1 });
            toast(`Swapped in ${r.name}.`);
          }
        }}
      />
      <QuickAddSheet
        open={sheet.type === 'quick'}
        onClose={close}
        date={today}
        blocks={blocks.map((b) => ({ id: b.id, label: `${b.label} · ${formatTime(b.time)}` }))}
        defaultBlock={sheet.type === 'quick' ? sheet.blockId : null}
        onPickRecipe={(item, blockId) => setTimeout(() => setSheet({ type: 'log', blockId, item, portion: 'full' }), 0)}
      />
      <WeightSheet open={sheet.type === 'weight'} onClose={close} today={today} />
    </div>
  );
}

function StatusDot({ state, highlight }: { state: 'eaten' | 'some' | 'none'; highlight: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cx(
        'mt-1.5 flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full',
        state === 'eaten' && 'bg-accent',
        state === 'some' && 'bg-accent/45 ring-2 ring-accent/60',
        state === 'none' && (highlight ? 'ring-2 ring-amber' : 'ring-2 ring-line'),
      )}
    />
  );
}

function BlockSheet({ today, block, item, onClose, onLog, onSwap, onLow, onQuick }: { today: string; block: ResolvedBlock; item: LoggableItem | null; onClose: () => void; onLog: (i: LoggableItem) => void; onSwap: () => void; onLow: () => void; onQuick: () => void }) {
  const store = useStore();
  const actions = useActions();
  const toast = useToast();
  const entry = store.data.plan.find((p) => p.id === planId(today, block.id));
  const logs = store.data.logs.filter((l) => l.date === today && l.blockId === block.id);
  const [time, setTime] = useState(block.time);
  return (
    <Sheet open onClose={onClose} title={`${block.label} · ${formatTime(block.time)}`}>
      {item ? (
        <div className="mb-4">
          <div className="text-lg font-semibold">{item.name}</div>
          <NutritionLine n={{ ...item.perServing, calories: item.perServing.calories * item.servings, protein: item.perServing.protein * item.servings }} />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <Stepper value={entry?.servings ?? 1} min={0.25} max={6} step={0.25} label="servings" format={(v) => `${formatQty(v)} serving${v > 1 ? 's' : ''}`} onChange={(v) => actions.setPlan(today, block.id, { servings: v })} />
            {entry?.recipeId && (
              <Button size="sm" variant="ghost" icon="book" onClick={() => { onClose(); navigate(`library/recipe/${entry.recipeId}`); }}>
                Recipe
              </Button>
            )}
          </div>
        </div>
      ) : (
        <p className="mb-4 text-muted">Nothing planned for this block yet.</p>
      )}

      <div className="grid grid-cols-2 gap-2">
        {item && <Button variant="primary" icon="check" onClick={() => onLog(item)}>Log planned</Button>}
        <Button icon="plus" onClick={onQuick}>Log something else</Button>
        <Button icon="swap" onClick={onSwap}>{item ? 'Swap meal' : 'Choose meal'}</Button>
        <Button variant="amber" icon="pause" onClick={onLow}>Low appetite</Button>
      </div>

      {logs.length > 0 && (
        <div className="mt-5">
          <div className="mb-1 text-[13px] font-semibold uppercase tracking-wide text-muted">Logged</div>
          <ul className="divide-y divide-line/60">
            {logs.map((l) => (
              <li key={l.id} className="flex min-h-12 items-center gap-2">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[15px] font-medium">{l.name}</div>
                  <div className="tabular text-[13px] text-muted">{portionLabel(l)} · ~{formatKcal(l.nutrition.calories)} kcal · {l.nutrition.protein} g protein{l.note ? ` · ${l.note}` : ''}</div>
                </div>
                <IconButton icon="trash" label={`Delete ${l.name}`} size={18} onClick={async () => { const prev = await actions.deleteLog(l.id); toast('Entry removed.', prev && { label: 'Undo', run: () => actions.restoreLog(prev) }); }} />
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-5 border-t border-line/60 pt-3">
        <div className="mb-1 text-[13px] font-semibold uppercase tracking-wide text-muted">Just for today</div>
        {entry && <Toggle checked={entry.locked} onChange={(v) => actions.setPlan(today, block.id, { locked: v })} label="Keep this meal" description="Locked meals stay when the week is regenerated." />}
        <div className="flex items-end gap-2 py-2">
          <label className="flex-1">
            <span className="mb-1 block text-[13px] font-medium text-muted">Time</span>
            <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={inputClass} />
          </label>
          <Button disabled={!time || time === block.time} onClick={async () => { await store.updateOverride(today, { blocks: { [block.id]: { time } } }); toast(`${block.label} moved to ${formatTime(time)} today.`); onClose(); }}>
            Move
          </Button>
        </div>
        <Button variant="ghost" block onClick={async () => { await store.updateOverride(today, { blocks: { [block.id]: { enabled: false } } }); toast(`${block.label} removed from today.`); onClose(); }}>
          Remove from today's schedule
        </Button>
      </div>
    </Sheet>
  );
}

