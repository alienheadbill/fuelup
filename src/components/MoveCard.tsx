import { useMemo } from 'react';
import { useStore } from '../state/store';
import { navigate, useToday } from '../state/hooks';
import { movementPlan, sessionForSlot } from '../lib/movement';
import { resolveDay } from '../lib/schedule';
import { dayMinutes, formatTime, minutesIntoDay } from '../lib/dates';
import { ROUTINE_MAP, routineMinutes, SLOT_LABELS } from '../data/routines';
import { Button, Card, cx } from './ui';
import { Icon } from './Icon';

/** Today's next movement routine, with a row of today's slots. */
export function MoveCard() {
  const store = useStore();
  const { now, today } = useToday();
  const { plan, next } = useMemo(() => {
    const p = movementPlan(store.settings, resolveDay(store.settings, today, store.overrideMap[today])).map((x) => ({ ...x, done: sessionForSlot(store.data.movement, today, x.slot) }));
    const mins = minutesIntoDay(now, today);
    return { plan: p, next: p.find((x) => !x.done && dayMinutes(x.time, store.settings.dayStartHour) >= mins - 60) ?? null };
  }, [store.settings, store.overrideMap, store.data.movement, today, now]);

  if (!store.settings.movement.enabled || !plan.length) return null;
  const r = next ? ROUTINE_MAP[next.routineId] : null;
  return (
    <Card>
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent-ink"><Icon name="leaf" /></div>
        <div className="min-w-0 flex-1">
          <div className="text-[13px] font-semibold uppercase tracking-wide text-muted">Move gently{next ? ` · ${formatTime(next.time)}` : ''}</div>
          {r && next ? (
            <div className="truncate font-semibold">{r.name} <span className="font-normal text-muted">· {routineMinutes(r)} min</span></div>
          ) : (
            <div className="font-semibold">Nothing else scheduled today</div>
          )}
          {next && <div className="text-[13px] text-muted">{SLOT_LABELS[next.slot]}</div>}
        </div>
        {r && next ? (
          <Button size="sm" variant="primary" onClick={() => navigate(`move/play/${r.id}/${next.slot}`)} aria-label={`Start ${r.name}`}>Start</Button>
        ) : (
          <Button size="sm" variant="ghost" onClick={() => navigate('move')}>Routines</Button>
        )}
      </div>
      <button type="button" onClick={() => navigate('move')} className="mt-3 flex w-full items-center gap-1.5 text-left" aria-label="See today's movement routines">
        {plan.map((p) => (
          <span key={p.slot} className={cx('h-1.5 flex-1 rounded-full', p.done ? 'bg-accent' : 'bg-raised')} title={`${SLOT_LABELS[p.slot]}${p.done ? ' — done' : ''}`} />
        ))}
        <Icon name="right" size={16} className="ml-1 text-faint" />
      </button>
    </Card>
  );
}
