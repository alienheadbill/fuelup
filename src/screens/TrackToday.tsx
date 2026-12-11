import { useMemo, useState } from 'react';
import type { LogEntry, PortionKey } from '../types';
import { useStore } from '../state/store';
import { useActions } from '../state/actions';
import { navigate, useToday } from '../state/hooks';
import { formatDate, formatTime, parseTime, weekdayName, addDays } from '../lib/dates';
import { dayTotals, eatingOccasions, formatDuration, goalProgress, lastAteAt, latestWeight, weightTrendPerWeek } from '../lib/stats';
import { formatKcal, formatQty } from '../lib/nutrition';
import { Button, Card, EmptyState, IconButton, ScreenHeader, SectionTitle, useToast } from '../components/ui';
import { Icon } from '../components/Icon';
import { EditLogSheet, LogSheet, LowAppetiteSheet, WeightSheet, type LoggableItem } from '../components/sheets';
import { QuickAddSheet } from '../components/FoodLogSheet';
import { MoveCard } from '../components/MoveCard';

type SheetState = { type: 'none' } | { type: 'quick' } | { type: 'low' } | { type: 'weight' } | { type: 'edit'; entry: LogEntry } | { type: 'log'; item: LoggableItem; portion: PortionKey };

function greeting(now: Date) {
  const h = now.getHours();
  if (h < 5) return 'Late night';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

/** Tracking mode: log what you eat, see today's total, how often you've eaten, and weight toward a goal. */
export default function TrackToday() {
  const store = useStore();
  const actions = useActions();
  const toast = useToast();
  const { now, today } = useToday();
  const { settings, data } = store;
  const [sheet, setSheet] = useState<SheetState>({ type: 'none' });
  const close = () => setSheet({ type: 'none' });

  const logsToday = useMemo(() => data.logs.filter((l) => l.date === today), [data.logs, today]);
  const occasions = useMemo(() => eatingOccasions(logsToday), [logsToday]);
  const totals = dayTotals(logsToday);
  const last = lastAteAt(data.logs);
  const sinceMin = last ? (now.getTime() - last.getTime()) / 60_000 : null;
  const target = settings.calorieTarget;
  const pct = target ? Math.min(100, Math.round((totals.calories / target) * 100)) : 0;

  // Gentle nudge after a long gap, only during waking hours (day-off wake/bed times).
  const wake = parseTime(settings.shifts.off.wake ?? '08:00');
  const bed = parseTime(settings.shifts.off.bed ?? '22:00');
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const awake = bed > wake ? nowMin >= wake && nowMin < bed - 30 : nowMin >= wake || nowMin < bed - 30;
  const gap = settings.reminders.gapHours;
  const nudge = gap > 0 && awake && (sinceMin === null || sinceMin >= gap * 60) && (logsToday.length > 0 || nowMin >= wake + 60);

  const weight = latestWeight(data.weights);
  const start = settings.profile.startWeightLb ?? data.weights[0]?.weightLb ?? null;
  const current = weight?.weightLb ?? start;
  const goal = settings.profile.goalWeightLb ?? null;
  const progress = goalProgress(start, current, goal);
  const trend = weightTrendPerWeek(data.weights.filter((w) => w.date >= addDays(today, -27)));
  const leftovers = actions.availableLeftovers(today);
  const journalToday = data.journal.find((j) => j.date === today);

  return (
    <div>
      <ScreenHeader
        title={greeting(now)}
        subtitle={`${weekdayName(today)}, ${formatDate(today)}`}
        actions={<IconButton icon="sliders" label="Settings" onClick={() => navigate('settings')} />}
      />

      <Card className="!bg-accent-soft !ring-accent/20">
        <div className="text-[13px] font-semibold uppercase tracking-wide text-accent-ink">Today</div>
        <div className="mt-1 flex items-baseline gap-2">
          <span className="tabular text-[40px] font-bold leading-none" data-testid="kcal-today">{formatKcal(totals.calories)}</span>
          <span className="text-muted">kcal{target ? ` of ${formatKcal(target)}` : ''}</span>
        </div>
        <div className="tabular mt-1 text-sm text-muted">
          {Math.round(totals.protein)} g protein{settings.proteinTarget ? ` of ${settings.proteinTarget} g` : ''}{occasions.length > 0 ? ` · eaten ${occasions.length} ${occasions.length === 1 ? 'time' : 'times'}` : ''}
        </div>
        {target ? (
          <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-surface" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Calories toward today's target">
            <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${pct}%` }} />
          </div>
        ) : (
          <button type="button" onClick={() => navigate('settings#targets')} className="mt-2 text-left text-[13px] text-muted underline-offset-2 hover:underline">
            No daily calorie target yet — add the one from your doctor or dietitian.
          </button>
        )}
        <div className="mt-3 flex items-center gap-2 text-sm">
          <Icon name="clock" size={16} className="text-accent-ink" />
          <span data-testid="last-ate">{last ? <>Last ate <strong>{sinceMin! < 1 ? 'just now' : `${formatDuration(sinceMin!)} ago`}</strong> ({formatTime(`${String(last.getHours()).padStart(2, '0')}:${String(last.getMinutes()).padStart(2, '0')}`)})</> : 'Nothing logged yet'}</span>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="primary" size="lg" icon="plus" onClick={() => setSheet({ type: 'quick' })}>Log food</Button>
          <Button variant="ghost" icon="pause" onClick={() => setSheet({ type: 'low' })}>Low appetite ideas</Button>
        </div>
      </Card>

      {nudge && (
        <Card className="mt-3 !bg-amber-soft !ring-amber/20">
          <div className="flex items-start gap-3">
            <Icon name="clock" className="mt-0.5 text-amber" />
            <div className="flex-1">
              <div className="font-semibold">{last && sinceMin !== null && last.toDateString() === now.toDateString() ? `It's been ${formatDuration(sinceMin)} since you last ate.` : 'Nothing logged yet today.'}</div>
              <div className="text-sm text-muted">Something small counts — a drink, a snack, a few bites.</div>
              <div className="mt-2 flex gap-2">
                <Button size="sm" variant="amber" onClick={() => setSheet({ type: 'low' })}>Easy ideas</Button>
                <Button size="sm" onClick={() => setSheet({ type: 'quick' })}>Log something</Button>
              </div>
            </div>
          </div>
        </Card>
      )}

      <SectionTitle action={<Button size="sm" variant="ghost" onClick={() => navigate('history')}>History</Button>}>What you've eaten today</SectionTitle>
      <Card className="!py-1">
        {occasions.length === 0 ? (
          <EmptyState icon="fork" title="Nothing logged yet today">Tap “Log food” and type what you had, like “a turkey sandwich and chocolate milk”.</EmptyState>
        ) : (
          <ol className="divide-y divide-line/60">
            {occasions.map((o) => (
              <li key={o.start.toISOString()} className="py-2">
                <div className="tabular flex items-baseline justify-between text-[13px] font-semibold text-muted">
                  <span>{o.start.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span>
                  <span>~{formatKcal(o.calories)} kcal</span>
                </div>
                <ul>
                  {o.logs.map((l) => (
                    <li key={l.id}>
                      <button type="button" className="flex min-h-11 w-full items-center gap-2 text-left" onClick={() => setSheet({ type: 'edit', entry: l })} aria-label={`Edit ${l.name}`}>
                        <span className="min-w-0 flex-1 truncate text-[15px]">{l.name}{l.fraction < 1 ? <span className="text-muted"> · {Math.round(l.fraction * 100)}%</span> : null}</span>
                        <span className="tabular text-sm text-muted">{formatKcal(l.nutrition.calories)}</span>
                        <Icon name="edit" size={15} className="text-faint" />
                      </button>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        )}
      </Card>

      {leftovers.length > 0 && (
        <>
          <SectionTitle>Saved for later</SectionTitle>
          <Card className="!py-1">
            <ul className="divide-y divide-line/60">
              {leftovers.map((l) => (
                <li key={l.id} className="flex min-h-14 flex-wrap items-center gap-2 py-2">
                  <div className="min-w-0 flex-1">
                    <div className="font-medium">{l.name}</div>
                    <div className="text-[13px] text-muted">{formatQty(l.servings)} serving{l.servings > 1 ? 's' : ''} · ~{formatKcal(l.nutrition.calories)} kcal · use by {formatDate(l.useBy, { weekday: true })}</div>
                  </div>
                  <Button size="sm" variant="primary" onClick={() => setSheet({ type: 'log', item: { name: l.name, recipeId: l.recipeId, perServing: { calories: l.nutrition.calories / l.servings, protein: l.nutrition.protein / l.servings, carbs: l.nutrition.carbs / l.servings, fat: l.nutrition.fat / l.servings }, servings: l.servings, leftoverId: l.id }, portion: 'full' })}>Eat now</Button>
                  <Button size="sm" variant="ghost" onClick={() => actions.setLeftoverStatus(l.id, 'discarded')}>Remove</Button>
                </li>
              ))}
            </ul>
          </Card>
        </>
      )}

      <SectionTitle>Weight</SectionTitle>
      <Card>
        <button type="button" className="block w-full text-left" onClick={() => setSheet({ type: 'weight' })} aria-label="Log weight">
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-2">
              <span className="tabular text-3xl font-bold">{current ?? '—'}</span>
              <span className="text-muted">lb</span>
            </div>
            <span className="flex items-center gap-1 text-sm font-semibold text-accent-ink"><Icon name="plus" size={16} />Log weight</span>
          </div>
          <div className="mt-0.5 text-sm text-muted">
            {weight ? `Last logged ${formatDate(weight.date)}` : 'Tap to log your weight'}
            {trend !== null && ` · ${trend >= 0 ? '+' : '−'}${Math.abs(trend).toFixed(1)} lb/week lately`}
          </div>
          {goal && current !== null ? (
            <div className="mt-3">
              <div className="mb-1 flex justify-between text-sm">
                <span>Goal <strong>{goal} lb</strong></span>
                <span className="tabular text-muted">{current >= goal ? 'Reached' : `${(goal - current).toFixed(1)} lb to go`}</span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-raised" role="progressbar" aria-label="Progress toward goal weight" aria-valuenow={Math.round((progress ?? 0) * 100)} aria-valuemin={0} aria-valuemax={100}>
                <div className="h-full rounded-full bg-accent" style={{ width: `${Math.round((progress ?? 0) * 100)}%` }} />
              </div>
              <div className="mt-1 text-xs text-faint">From {start} lb at the start · no deadline</div>
            </div>
          ) : null}
        </button>
        {!(goal && current !== null) && (
          <button type="button" className="mt-2 text-left text-[13px] text-muted underline-offset-2 hover:underline" onClick={() => navigate('settings')}>
            Set a goal weight in Settings to see progress.
          </button>
        )}
      </Card>

      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <MoveCard />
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
      </div>

      <QuickAddSheet open={sheet.type === 'quick'} onClose={close} date={today} blocks={[]} defaultBlock={null} onPickRecipe={(item) => setTimeout(() => setSheet({ type: 'log', item, portion: 'full' }), 0)} />
      <LogSheet open={sheet.type === 'log'} onClose={close} date={today} blockId={null} item={sheet.type === 'log' ? sheet.item : null} initialPortion={sheet.type === 'log' ? sheet.portion : 'full'} />
      <LowAppetiteSheet
        open={sheet.type === 'low'}
        onClose={close}
        date={today}
        blockId={null}
        planned={null}
        working={false}
        duringWork={false}
        onLog={(item, portion) => setSheet({ type: 'log', item, portion })}
        onSwap={() => toast('Swapping applies to a meal plan.')}
      />
      <WeightSheet open={sheet.type === 'weight'} onClose={close} today={today} />
      {sheet.type === 'edit' && <EditLogSheet entry={sheet.entry} onClose={close} />}
    </div>
  );
}
