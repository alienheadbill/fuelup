import { useMemo, useState } from 'react';
import type { BlockId, DateKey } from '../types';
import { useStore } from '../state/store';
import { describeEntry, useActions } from '../state/actions';
import { navigate, useToday } from '../state/hooks';
import { addDays, formatDate, formatTime, rangeDays, relativeDayLabel, startOfWeek } from '../lib/dates';
import { enabledBlocks, resolveDay, shiftShort, type ResolvedBlock } from '../lib/schedule';
import { planId } from '../lib/generator';
import { formatKcal, formatQty, scaleN, sumN } from '../lib/nutrition';
import { Button, Card, Chip, IconButton, ScreenHeader, Segmented, Sheet, Stepper, Toggle, cx, useToast } from '../components/ui';
import { Icon } from '../components/Icon';
import { NutritionLine, RecipePickerSheet } from '../components/sheets';
import { ConfirmSheet } from '../components/sheets';

type Prep = 'any' | '15' | '30' | '45';

export default function Planner() {
  const store = useStore();
  const actions = useActions();
  const toast = useToast();
  const { today } = useToday();
  const { settings, data, overrideMap } = store;
  const [weekStart, setWeekStart] = useState(() => startOfWeek(today));
  const [round, setRound] = useState(1);
  const [options, setOptions] = useState(false);
  const [confirmRegen, setConfirmRegen] = useState(false);
  const [editing, setEditing] = useState<{ date: DateKey; blockId: BlockId } | null>(null);
  const [picking, setPicking] = useState<{ date: DateKey; block: ResolvedBlock; working: boolean } | null>(null);

  const days = rangeDays(weekStart, 7);
  const futureDays = days.filter((d) => d >= today);
  const planMap = useMemo(() => Object.fromEntries(data.plan.map((p) => [p.id, p])), [data.plan]);
  const hasPlan = days.some((d) => data.plan.some((p) => p.date === d));
  const lockedCount = data.plan.filter((p) => days.includes(p.date) && p.locked).length;

  async function generate() {
    if (!futureDays.length) return;
    const n = await actions.generate(futureDays, round);
    setRound((r) => r + 1);
    toast(hasPlan ? `New suggestions for ${futureDays.length} day${futureDays.length > 1 ? 's' : ''}. Locked meals kept.` : `Planned ${n} eating blocks.`);
  }

  const prep: Prep = settings.planner.maxPrepMinutes ? (String(settings.planner.maxPrepMinutes) as Prep) : 'any';
  const setPlanner = (patch: Partial<typeof settings.planner>) => store.updateSettings((s) => ({ ...s, planner: { ...s.planner, ...patch } }));

  const editingEntry = editing ? planMap[planId(editing.date, editing.blockId)] : undefined;
  const editingDesc = describeEntry(store, editingEntry);
  const editingBlock = editing ? resolveDay(settings, editing.date, overrideMap[editing.date]).blocks.find((b) => b.id === editing.blockId) : undefined;

  return (
    <div>
      <ScreenHeader
        title="Meal plan"
        subtitle={`${formatDate(days[0])} – ${formatDate(days[6])}`}
        actions={
          <>
            <IconButton icon="filter" label="Planner options" onClick={() => setOptions(true)} />
            <IconButton icon="sliders" label="Settings" onClick={() => navigate('settings')} />
          </>
        }
      />

      <div className="mb-3 flex items-center gap-2">
        <IconButton icon="left" label="Previous week" onClick={() => setWeekStart(addDays(weekStart, -7))} />
        <Button size="sm" variant={weekStart === startOfWeek(today) ? 'secondary' : 'ghost'} onClick={() => setWeekStart(startOfWeek(today))}>
          This week
        </Button>
        <IconButton icon="right" label="Next week" onClick={() => setWeekStart(addDays(weekStart, 7))} />
        <div className="flex-1" />
        <Button size="sm" variant="primary" icon={hasPlan ? 'refresh' : 'plan'} disabled={!futureDays.length} onClick={() => (hasPlan ? setConfirmRegen(true) : generate())}>
          {hasPlan ? 'Regenerate' : 'Plan this week'}
        </Button>
      </div>

      <div className="mb-4 flex flex-wrap gap-2 text-[13px]">
        <Chip>{prep === 'any' ? 'Any prep time' : `≤ ${prep} min prep`}</Chip>
        {settings.planner.workBlocksUseWorkMeals && <Chip>Work-friendly at work</Chip>}
        {settings.planner.chainLeftovers && <Chip>Dinner → next-day lunch</Chip>}
        {settings.planner.preferPantry && <Chip>Uses pantry & leftovers</Chip>}
        {lockedCount > 0 && <Chip tone="accent"><Icon name="lock" size={12} />{lockedCount} locked</Chip>}
      </div>

      <div className="space-y-3">
        {days.map((date) => {
          const day = resolveDay(settings, date, overrideMap[date]);
          const blocks = enabledBlocks(day);
          const totals = sumN(
            blocks.map((b) => {
              const e = planMap[planId(date, b.id)];
              const d = describeEntry(store, e);
              return d?.perServing ? scaleN(d.perServing, e!.servings) : { calories: 0, protein: 0, carbs: 0, fat: 0 };
            }),
          );
          const past = date < today;
          return (
            <Card key={date} className={cx('!p-0', past && 'opacity-70')}>
              <div className="flex items-center gap-2 border-b border-line/60 px-4 py-3">
                <div className="flex-1">
                  <div className={cx('font-semibold', date === today && 'text-accent-ink')}>{relativeDayLabel(date, today)}{date === today || date === addDays(today, 1) ? <span className="font-normal text-muted"> · {formatDate(date, { weekday: true })}</span> : null}</div>
                  <div className="tabular text-[13px] text-muted">~{formatKcal(totals.calories)} kcal planned · {Math.round(totals.protein)} g protein</div>
                </div>
                <button type="button" onClick={() => navigate(`settings/schedule/${date}`)} className="rounded-full" aria-label={`Shift for ${formatDate(date)}: ${shiftShort(settings, day.shift)}. Change`}>
                  <Chip tone={day.shift === 'off' ? 'neutral' : 'amber'}>
                    <Icon name={day.shift === 'off' ? 'leaf' : 'briefcase'} size={12} />
                    {shiftShort(settings, day.shift)}
                  </Chip>
                </button>
              </div>
              <ul>
                {blocks.map((b, i) => {
                  const e = planMap[planId(date, b.id)];
                  const d = describeEntry(store, e);
                  const logged = data.logs.some((l) => l.date === date && l.blockId === b.id);
                  return (
                    <li key={b.id} className={cx('flex items-center', i > 0 && 'border-t border-line/40')}>
                      <button type="button" className="flex min-h-14 min-w-0 flex-1 items-center gap-3 px-4 py-2 text-left transition hover:bg-raised/50" onClick={() => (e ? setEditing({ date, blockId: b.id }) : setPicking({ date, block: b, working: day.shift !== 'off' }))}>
                        <span className="tabular w-16 shrink-0 text-[13px] text-muted">{formatTime(b.time)}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[12px] font-semibold uppercase tracking-wide text-faint">
                            {b.label}
                            {b.duringWork && day.shift !== 'off' && <Icon name="briefcase" size={12} className="ml-1 inline align-[-1px]" label="During shift" />}
                          </span>
                          <span className={cx('block truncate text-[15px] font-medium', !d && 'text-faint')}>{d?.name ?? 'Choose a meal'}</span>
                          <span className="flex flex-wrap gap-1">
                            {e && e.servings !== 1 && <Chip>{formatQty(e.servings)}× serving</Chip>}
                            {e?.source === 'leftover' && <Chip tone="amber">Leftovers</Chip>}
                            {logged && <Chip tone="accent">Logged</Chip>}
                          </span>
                        </span>
                      </button>
                      {e && (
                        <IconButton
                          icon={e.locked ? 'lock' : 'unlock'}
                          label={e.locked ? `Unlock ${b.label} on ${formatDate(date)}` : `Lock ${b.label} on ${formatDate(date)}`}
                          className={cx('mr-2', e.locked ? '!text-accent' : '!text-faint')}
                          size={19}
                          onClick={() => actions.setPlan(date, b.id, { locked: !e.locked })}
                        />
                      )}
                    </li>
                  );
                })}
              </ul>
            </Card>
          );
        })}
      </div>

      <Card className="mt-4 flex flex-wrap items-center gap-3">
        <Icon name="cart" className="text-accent" />
        <div className="min-w-0 flex-1">
          <div className="font-semibold">Shopping for this plan</div>
          <div className="text-sm text-muted">Build a grocery list from the remaining days, minus what's in your pantry.</div>
        </div>
        <Button variant="primary" onClick={() => navigate(`grocery/build-${weekStart}`)}>Build list</Button>
      </Card>

      {/* Entry editor */}
      {editing && editingEntry && (
        <Sheet open onClose={() => setEditing(null)} title={`${editingBlock?.label ?? ''} · ${formatDate(editing.date, { weekday: true })}`}>
          {editingDesc ? (
            <>
              <div className="text-lg font-semibold">{editingDesc.name}</div>
              {editingDesc.perServing && <NutritionLine n={scaleN(editingDesc.perServing, editingEntry.servings)} />}
              <div className="mt-4 flex items-center justify-between">
                <span className="text-sm font-medium text-muted">Portion size</span>
                <Stepper value={editingEntry.servings} min={0.25} max={6} step={0.25} label="servings" format={(v) => `${formatQty(v)} serving${v > 1 ? 's' : ''}`} onChange={(v) => actions.setPlan(editing.date, editing.blockId, { servings: v })} />
              </div>
            </>
          ) : (
            <p className="text-muted">Nothing planned.</p>
          )}
          <Toggle checked={editingEntry.locked} onChange={(v) => actions.setPlan(editing.date, editing.blockId, { locked: v })} label="Lock this meal" description="Kept when you regenerate the week." />
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button icon="swap" onClick={() => { const day = resolveDay(settings, editing.date, overrideMap[editing.date]); setPicking({ date: editing.date, block: editingBlock!, working: day.shift !== 'off' }); setEditing(null); }}>
              Swap
            </Button>
            {editingDesc?.recipe && (
              <Button icon="book" onClick={() => navigate(`library/recipe/${editingDesc.recipe!.id}`)}>
                View recipe
              </Button>
            )}
            <Button variant="ghost" icon="trash" onClick={async () => { await actions.clearPlan(editing.date, editing.blockId); setEditing(null); }}>
              Clear
            </Button>
          </div>
        </Sheet>
      )}

      {picking && (
        <RecipePickerSheet
          open
          onClose={() => setPicking(null)}
          title={`${picking.block.label} · ${formatDate(picking.date, { weekday: true })}`}
          kinds={picking.block.kinds}
          date={picking.date}
          duringWork={picking.block.duringWork}
          working={picking.working}
          currentId={planMap[planId(picking.date, picking.block.id)]?.recipeId}
          onPick={(r) => actions.setPlan(picking.date, picking.block.id, { recipeId: r.id, source: 'manual' })}
        />
      )}

      <Sheet open={options} onClose={() => setOptions(false)} title="Planner options">
        <div className="mb-1 text-sm font-medium text-muted">Maximum prep time</div>
        <Segmented<Prep>
          label="Maximum prep time"
          value={prep}
          onChange={(v) => setPlanner({ maxPrepMinutes: v === 'any' ? null : Number(v) })}
          options={[
            { value: 'any', label: 'Any' },
            { value: '15', label: '15 min' },
            { value: '30', label: '30 min' },
            { value: '45', label: '45 min' },
          ]}
        />
        <p className="mt-1 text-xs text-faint">If nothing fits, FuelUp relaxes this rather than leaving a block empty.</p>
        <div className="mt-3 divide-y divide-line/60">
          <Toggle checked={settings.planner.workBlocksUseWorkMeals} onChange={(v) => setPlanner({ workBlocksUseWorkMeals: v })} label="Work-friendly meals during shifts" description="Blocks during work hours use portable meals or ones you've marked “available at work”." />
          <Toggle checked={settings.planner.chainLeftovers} onChange={(v) => setPlanner({ chainLeftovers: v })} label="Turn dinner into next-day lunch" description="Batch dinners sometimes come back as lunch leftovers." />
          <Toggle checked={settings.planner.preferPantry} onChange={(v) => setPlanner({ preferPantry: v })} label="Use what I have first" description="Prefers recipes using pantry items, and schedules saved leftovers before they expire." />
        </div>
        <Button variant="primary" block className="mt-4" icon="refresh" disabled={!futureDays.length} onClick={async () => { setOptions(false); await generate(); }}>
          Apply and regenerate
        </Button>
      </Sheet>

      <ConfirmSheet
        open={confirmRegen}
        onClose={() => setConfirmRegen(false)}
        title="Regenerate this week?"
        body={<>New suggestions for {futureDays.length === 7 ? 'the whole week' : `the remaining ${futureDays.length} day${futureDays.length > 1 ? 's' : ''}`}. Locked meals ({lockedCount}) and blocks you've already logged stay as they are.</>}
        confirmLabel="Regenerate"
        onConfirm={generate}
      />
    </div>
  );
}
