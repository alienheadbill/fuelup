import { useEffect, useRef, useState } from 'react';
import type { MovementSession, MovementSlot } from '../types';
import { useStore } from '../state/store';
import { goBack, navigate, useToday } from '../state/hooks';
import { EXERCISES, ROUTINES, ROUTINE_MAP, routineMinutes, SLOT_LABELS, type Routine } from '../data/routines';
import { movementPlan, sessionForSlot, stiffnessComparison } from '../lib/movement';
import { resolveDay } from '../lib/schedule';
import { addDays, dayMinutes, formatTime, minutesIntoDay, startOfWeek } from '../lib/dates';
import { uid } from '../lib/id';
import { Button, Card, Chip, Field, IconButton, ScreenHeader, SectionTitle, Toggle, cx, inputClass, useToast } from '../components/ui';
import { Icon } from '../components/Icon';

export default function Move({ sub }: { sub: string[] }) {
  if (sub[0] === 'play' && sub[1] && ROUTINE_MAP[sub[1]]) return <Player routine={ROUTINE_MAP[sub[1]]} slot={(sub[2] as MovementSlot) || null} />;
  return <MoveHome />;
}

export function MoveSafety({ compact }: { compact?: boolean }) {
  return (
    <div className="rounded-2xl bg-amber-soft px-4 py-3 text-sm leading-relaxed">
      <div className="mb-0.5 flex items-center gap-2 font-semibold text-amber"><Icon name="info" size={17} />Gentle on purpose</div>
      <p>
        These routines are for stiffness, comfort and staying alert — not for burning calories.
        {!compact && ' While you are restoring weight, ask your care team how active you should be.'} Stop if you feel dizzy, faint, short of breath, or your heart races or skips. Stand up slowly.
      </p>
    </div>
  );
}

function MoveHome() {
  const store = useStore();
  const { now, today } = useToday();
  const { settings, data } = store;
  const day = resolveDay(settings, today, store.overrideMap[today]);
  const plan = movementPlan(settings, day);
  const mins = minutesIntoDay(now, today);
  const weekStart = startOfWeek(today);
  const thisWeek = data.movement.filter((s) => s.date >= weekStart && s.date <= addDays(weekStart, 6) && s.stepsDone > 0).length;
  const comparison = stiffnessComparison(data.journal, data.movement);
  const setMv = (patch: Partial<typeof settings.movement>) => store.updateSettings((s) => ({ ...s, movement: { ...s.movement, ...patch } }));

  const play = (routineId: string, slot: MovementSlot | null) => navigate(`move/play/${routineId}${slot ? `/${slot}` : ''}`);

  return (
    <div>
      <ScreenHeader title="Move" subtitle="Small routines to loosen up and wake up" actions={<IconButton icon="sliders" label="Settings" onClick={() => navigate('settings')} />} />
      <MoveSafety />

      {settings.movement.enabled ? (
        <>
          <SectionTitle>Today</SectionTitle>
          <Card className="!py-1">
            <ul className="divide-y divide-line/60">
              {plan.map((p) => {
                const r = ROUTINE_MAP[p.routineId];
                const done = sessionForSlot(data.movement, today, p.slot);
                const full = done && done.stepsDone >= done.stepsTotal;
                const upcoming = !done && dayMinutes(p.time, settings.dayStartHour) >= mins - 60;
                return (
                  <li key={p.slot} className="py-3">
                    <div className="flex items-start gap-3">
                      <div className="tabular w-[4.4rem] shrink-0 pt-0.5 text-sm font-semibold text-muted">{formatTime(p.time)}</div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[13px] font-semibold uppercase tracking-wide text-muted">{SLOT_LABELS[p.slot]}</span>
                          {full && <Chip tone="accent"><Icon name="check" size={12} strokeWidth={2.6} />Done</Chip>}
                          {done && !full && <Chip tone="accent">Did some</Chip>}
                        </div>
                        <div className="font-medium">{r.name} <span className="font-normal text-muted">· {routineMinutes(r)} min</span></div>
                        {p.alternatives.length > 0 && (
                          <div className="mt-0.5 text-[13px] text-muted">
                            or{' '}
                            {p.alternatives.map((a, i) => (
                              <span key={a}>
                                {i > 0 && ', '}
                                <button type="button" className="text-left font-medium text-accent-ink underline-offset-2 hover:underline" onClick={() => play(a, p.slot)}>
                                  {ROUTINE_MAP[a].name.toLowerCase()} ({routineMinutes(ROUTINE_MAP[a])} min)
                                </button>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      <Button size="sm" variant={upcoming ? 'primary' : 'secondary'} onClick={() => play(p.routineId, p.slot)} aria-label={`Start ${r.name}`}>
                        {done ? 'Again' : 'Start'}
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Card>
          <p className="mt-2 px-1 text-xs text-faint">Times follow your shift and eating schedule. Skip any of them — there's nothing to keep up.</p>
        </>
      ) : (
        <Card className="mt-4">
          <p className="text-sm text-muted">Movement suggestions are turned off. You can still start any routine below.</p>
        </Card>
      )}

      <SectionTitle>How it's going</SectionTitle>
      <Card>
        <div className="text-[15px]">
          <strong className="tabular">{thisWeek}</strong> routine{thisWeek === 1 ? '' : 's'} this week.
        </div>
        {comparison ? (
          <p className="mt-2 text-[15px]">
            On mornings after a day with a routine, you rated stiffness <strong>{comparison.withAvg.toFixed(1)}/5</strong> on average ({comparison.nWith} mornings), versus <strong>{comparison.withoutAvg.toFixed(1)}/5</strong> after days without ({comparison.nWithout} mornings).
            <span className="mt-1 block text-xs text-faint">A description of your own check-ins, not proof of cause.</span>
          </p>
        ) : (
          <p className="mt-2 text-sm text-muted">
            Rate “stiffness when you woke up” in your{' '}
            <button type="button" className="font-medium text-accent-ink underline" onClick={() => navigate(`journal/${today}`)}>appetite check-in</button>
            . After a few mornings, this shows whether the routines seem to help.
          </p>
        )}
      </Card>

      <SectionTitle>All routines</SectionTitle>
      <div className="grid gap-3 md:grid-cols-2">
        {ROUTINES.filter((r) => !r.optional || settings.movement.suggestStrength).map((r) => (
          <RoutineCard key={r.id} routine={r} onStart={() => play(r.id, null)} />
        ))}
      </div>

      <SectionTitle>Settings</SectionTitle>
      <Card className="!py-1">
        <Toggle checked={settings.movement.enabled} onChange={(v) => setMv({ enabled: v })} label="Suggest routines through the day" description="Shows the next routine on Today." />
        <Toggle checked={settings.movement.includeInCalendar} onChange={(v) => setMv({ includeInCalendar: v })} label="Include in reminders and calendar export" description="Uses the same reminder settings as meals." />
        <Toggle checked={settings.movement.suggestStrength} onChange={(v) => setMv({ suggestStrength: v })} label="Offer gentle strength on days off" description="Light bodyweight moves. Check with your care team first." />
        <div className="py-2">
          <Field label="Wake-up routine timing">
            <select value={settings.movement.wakeLeadMinutes} onChange={(e) => setMv({ wakeLeadMinutes: Number(e.target.value) })} className={inputClass}>
              {[10, 15, 20, 30].map((m) => <option key={m} value={m}>{m} minutes before breakfast</option>)}
            </select>
          </Field>
        </div>
      </Card>
    </div>
  );
}

function RoutineCard({ routine, onStart }: { routine: Routine; onStart: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <Card>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="font-semibold">{routine.name}</div>
          <div className="text-[13px] text-muted">{routineMinutes(routine)} min · {routine.where}</div>
          <p className="mt-1 text-sm text-muted">{routine.purpose}</p>
          {routine.caution && <p className="mt-1 text-xs font-medium text-caution">{routine.caution}</p>}
        </div>
        <Button size="sm" variant="primary" onClick={onStart} aria-label={`Start ${routine.name}`}>Start</Button>
      </div>
      <button type="button" className="mt-2 flex items-center gap-1 text-[13px] font-medium text-accent-ink" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? 'Hide' : 'Show'} the {routine.steps.length} moves <Icon name="down" size={15} className={cx('transition', open && 'rotate-180')} />
      </button>
      {open && (
        <ol className="mt-2 list-decimal space-y-0.5 pl-5 text-sm text-muted">
          {routine.steps.map((s, i) => (
            <li key={i}>
              {EXERCISES[s.exerciseId].name} — {s.reps ?? `${s.seconds} sec`}
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}

// ───────────── Guided player ─────────────

function Player({ routine, slot }: { routine: Routine; slot: MovementSlot | null }) {
  const store = useStore();
  const toast = useToast();
  const { today } = useToday();
  const [idx, setIdx] = useState(0);
  const [furthest, setFurthest] = useState(0); // steps completed
  const [paused, setPaused] = useState(false);
  const [finished, setFinished] = useState(false);
  const step = routine.steps[idx];
  const exercise = EXERCISES[step.exerciseId];
  const timed = !step.reps && Boolean(step.seconds);
  const [remaining, setRemaining] = useState(step.seconds ?? 0);
  const endAt = useRef<number | null>(null);
  const saved = useRef(false);

  // Keep the screen awake while a routine is running (supported on iOS 16.4+, Android, desktop).
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } };
    nav.wakeLock?.request('screen').then((l) => (lock = l)).catch(() => {});
    return () => void lock?.release().catch(() => {});
  }, []);

  // Reset the timer whenever the step changes.
  useEffect(() => {
    setRemaining(step.seconds ?? 0);
    endAt.current = timed ? Date.now() + (step.seconds ?? 0) * 1000 : null;
  }, [idx, step.seconds, timed]);

  // Wall-clock countdown, robust to the app being briefly backgrounded.
  useEffect(() => {
    if (!timed || paused || finished) return;
    if (endAt.current === null) endAt.current = Date.now() + remaining * 1000;
    const id = setInterval(() => {
      const left = Math.max(0, Math.ceil((endAt.current! - Date.now()) / 1000));
      setRemaining(left);
      if (left === 0) next();
    }, 250);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timed, paused, finished, idx]);

  function next() {
    endAt.current = null;
    setFurthest((f) => Math.max(f, idx + 1));
    if (idx + 1 >= routine.steps.length) {
      setFinished(true);
      void save(routine.steps.length);
    } else {
      setIdx(idx + 1);
      setPaused(false);
    }
  }

  async function save(stepsDone: number) {
    if (saved.current || stepsDone <= 0) return;
    saved.current = true;
    const s: MovementSession = { id: uid('mv'), date: today, routineId: routine.id, slot, completedAt: new Date().toISOString(), stepsDone, stepsTotal: routine.steps.length };
    await store.put('movement', s);
  }

  async function end() {
    if (furthest > 0) {
      await save(furthest);
      toast('Saved. A few moves still count.');
    }
    goBack('move');
  }

  function togglePause() {
    if (!paused) {
      endAt.current = null; // remaining is kept; resumes from it
    }
    setPaused(!paused);
  }

  if (finished) {
    return (
      <div className="pt-safe flex min-h-[70dvh] flex-col items-center justify-center px-4 text-center">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-accent text-on-accent"><Icon name="check" size={32} strokeWidth={2.4} /></div>
        <h1 className="text-2xl font-bold">Done — nice.</h1>
        <p className="mt-2 max-w-sm text-muted">{routine.name} finished. If you haven't eaten in a while, now is a good moment for a snack or a drink.</p>
        <div className="mt-6 flex gap-2">
          <Button variant="primary" onClick={() => navigate('today')}>Back to Today</Button>
          <Button onClick={() => navigate('move')}>More routines</Button>
        </div>
      </div>
    );
  }

  const pct = ((idx + (timed && step.seconds ? 1 - remaining / step.seconds : 0)) / routine.steps.length) * 100;
  const halfway = exercise.sides && timed && step.seconds ? remaining <= Math.floor(step.seconds / 2) : false;

  return (
    <div className="pt-safe">
      <div className="flex min-h-14 items-center gap-2 pt-2">
        <IconButton icon="x" label="End routine" onClick={end} className="-ml-3" />
        <div className="min-w-0 flex-1">
          <div className="truncate font-semibold">{routine.name}</div>
          <div className="text-[13px] text-muted">Move {idx + 1} of {routine.steps.length}</div>
        </div>
      </div>
      <div className="mb-6 h-1.5 overflow-hidden rounded-full bg-raised" role="progressbar" aria-label="Routine progress" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full bg-accent transition-[width] duration-300" style={{ width: `${pct}%` }} />
      </div>

      <Card className="text-center">
        <div className="text-[13px] font-semibold uppercase tracking-wide text-muted">{exercise.position === 'lying' ? 'Lying down' : exercise.position === 'floor' ? 'On the floor or bed' : exercise.position === 'wall' ? 'At a wall' : exercise.position === 'seated' ? 'Sitting' : 'Standing'}</div>
        <h1 className="mt-1 text-[28px] font-bold leading-tight" aria-live="polite">{exercise.name}</h1>
        {exercise.sides && <div className="mt-1"><Chip tone="amber">{halfway ? 'Switch sides' : 'Each side'}</Chip></div>}
        <div className="my-5">
          {timed ? (
            <div className="tabular text-6xl font-bold" aria-label={`${remaining} seconds left`}>{remaining}<span className="ml-1 text-xl font-semibold text-muted">sec</span></div>
          ) : (
            <div className="text-3xl font-bold">{step.reps}</div>
          )}
        </div>
        <ul className="mx-auto max-w-md space-y-1.5 text-left text-[16px] leading-relaxed">
          {exercise.how.map((h, i) => <li key={i} className="flex gap-2"><span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />{h}</li>)}
        </ul>
        <p className="mx-auto mt-3 max-w-md rounded-xl bg-raised px-3 py-2 text-left text-sm text-muted"><strong className="text-ink">Easier:</strong> {exercise.easier}</p>
      </Card>

      <div className="mt-5 flex items-center justify-center gap-3">
        <IconButton icon="left" label="Previous move" disabled={idx === 0} onClick={() => { endAt.current = null; setIdx(idx - 1); setPaused(false); }} className="h-14 w-14 bg-raised" />
        {timed ? (
          <Button size="lg" variant="secondary" className="min-w-32" onClick={togglePause}>{paused ? 'Resume' : 'Pause'}</Button>
        ) : (
          <Button size="lg" variant="primary" className="min-w-32" onClick={next}>{idx + 1 === routine.steps.length ? 'Finish' : 'Done'}</Button>
        )}
        <IconButton icon="right" label={idx + 1 === routine.steps.length ? 'Finish routine' : 'Skip to next move'} onClick={next} className="h-14 w-14 bg-raised" />
      </div>
      <p className="mt-4 text-center text-xs text-faint">Gentle range only — no pain, no bouncing. Stop if you feel dizzy.</p>
    </div>
  );
}
