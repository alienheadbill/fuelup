import { useState } from 'react';
import type { PatternPreset, Settings, ShiftDefinition, ShiftType } from '../types';
import { anchorFor, buildCycle, weekIndexForNextWorkedWeekend } from '../data/defaults';
import { activeShiftTypes, shiftHours, shiftShort, shiftTiny } from '../lib/schedule';
import { parseTime } from '../lib/dates';
import { Field, Segmented, TextInput, Toggle, cx, inputClass } from './ui';

export const SHIFT_STYLE: Record<ShiftType, string> = {
  morning: 'bg-amber-soft text-amber',
  evening: 'bg-accent-soft text-accent-ink',
  off: 'bg-raised text-muted',
};

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const DOW = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

function TimeField({ label, value, onChange }: { label: string; value: string | null; onChange: (v: string) => void }) {
  return (
    <Field label={label}>
      <input type="time" value={value ?? ''} onChange={(e) => e.target.value && onChange(e.target.value)} className={inputClass} aria-label={label} />
    </Field>
  );
}

/** Name, hours and typical wake/bed times for one kind of day. */
export function ShiftFields({ def, onChange, nameLabel = 'Name' }: { def: ShiftDefinition; onChange: (patch: Partial<ShiftDefinition>) => void; nameLabel?: string }) {
  const overnight = def.start && def.end && parseTime(def.end) <= parseTime(def.start);
  return (
    <div className="space-y-3">
      {def.type !== 'off' && (
        <>
          <Field label={nameLabel}>
            <TextInput value={def.label} onChange={(e) => onChange({ label: e.target.value })} placeholder="e.g. Day shift, Nights, Doubles" aria-label={`${def.type === 'morning' ? 'First' : 'Second'} shift name`} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <TimeField label="Starts" value={def.start} onChange={(v) => onChange({ start: v })} />
            <TimeField label="Ends" value={def.end} onChange={(v) => onChange({ end: v })} />
          </div>
          {overnight && <p className="text-xs text-muted">Overnight shift — ends the next morning.</p>}
        </>
      )}
      <div className="grid grid-cols-2 gap-3">
        <TimeField label={def.type === 'off' ? 'Usually wake up' : 'Wake up on these days'} value={def.wake} onChange={(v) => onChange({ wake: v })} />
        <TimeField label="Usually go to bed" value={def.bed} onChange={(v) => onChange({ bed: v })} />
      </div>
    </div>
  );
}

/** Weeks × 7 grid of the repeating pattern. Tap a day to cycle through your shift types. */
export function PatternGrid({ settings, cycle, onChange, currentWeek }: { settings: Settings; cycle: ShiftType[]; onChange: (cycle: ShiftType[]) => void; currentWeek?: number }) {
  const types = activeShiftTypes(settings);
  const weeks = Math.max(1, Math.round(cycle.length / 7));
  const tap = (i: number) => {
    const next = [...cycle];
    const at = types.indexOf(next[i]);
    next[i] = types[(at + 1) % types.length];
    onChange(next);
  };
  return (
    <div>
      {Array.from({ length: weeks }, (_, w) => (
        <div key={w} className="mb-2">
          {weeks > 1 && (
            <div className="mb-1 text-xs font-semibold text-muted">
              Week {w + 1}
              {currentWeek === w && <span className="ml-1 font-normal text-accent-ink">· this week</span>}
            </div>
          )}
          <div className="grid grid-cols-7 gap-1">
            {cycle.slice(w * 7, w * 7 + 7).map((s, i) => (
              <button
                key={i}
                type="button"
                onClick={() => tap(w * 7 + i)}
                className={cx('min-h-12 rounded-xl text-xs font-semibold', SHIFT_STYLE[s])}
                aria-label={`${weeks > 1 ? `Week ${w + 1} ` : ''}${DAY_NAMES[i]}: ${shiftShort(settings, s)}. Tap to change`}
              >
                <div className="text-faint">{DOW[i]}</div>
                {shiftTiny(settings, s)}
              </button>
            ))}
          </div>
        </div>
      ))}
      <ShiftLegend settings={settings} />
    </div>
  );
}

export function ShiftLegend({ settings }: { settings: Settings }) {
  return (
    <div className="mt-2 flex flex-wrap gap-3 text-xs text-muted">
      {activeShiftTypes(settings).map((t) => (
        <span key={t} className="flex items-center gap-1.5">
          <span className={cx('h-3 w-3 rounded', SHIFT_STYLE[t])} />
          {t === 'off' ? 'Day off' : `${shiftShort(settings, t)} ${shiftHours(settings, t) ?? ''}`}
        </span>
      ))}
    </div>
  );
}

export interface PatternChoice {
  preset: PatternPreset;
  cycle: ShiftType[];
  anchorDate: string;
}

const PRESETS: { value: PatternPreset; label: string; help: string }[] = [
  { value: 'fixed', label: 'Same days every week', help: 'e.g. Monday to Friday' },
  { value: 'weekends', label: 'Weekends on a rotation', help: 'every weekend, every other weekend, 1 in 3, 1 in 4' },
  { value: 'varies', label: 'It changes week to week', help: 'set each week on the calendar' },
];

/**
 * Choose a repeating pattern from a preset, then fine-tune it on the grid.
 * Calls `onChange` with a complete pattern whenever anything changes.
 */
export function PatternSetup({ settings, today, onChange, initial }: { settings: Settings; today: string; onChange: (p: PatternChoice) => void; initial?: PatternChoice }) {
  const [preset, setPreset] = useState<PatternPreset>(initial?.preset && initial.preset !== 'none' ? initial.preset : 'weekends');
  const [workDays, setWorkDays] = useState<boolean[]>([true, true, true, true, true, false, false]);
  const [weeks, setWeeks] = useState(2);
  const [weeksAway, setWeeksAway] = useState(1);
  const [bridge, setBridge] = useState(true);
  const [weekendDays, setWeekendDays] = useState<'both' | 'sat' | 'sun'>('both');
  const [cycle, setCycle] = useState<ShiftType[]>(initial?.cycle ?? buildCycle('weekends', { weeks: 2 }));
  const [anchor, setAnchor] = useState(initial?.anchorDate ?? anchorFor(today, 0));

  function rebuild(next: { preset?: PatternPreset; workDays?: boolean[]; weeks?: number; weeksAway?: number; bridge?: boolean; weekendDays?: 'both' | 'sat' | 'sun' }) {
    const p = next.preset ?? preset;
    const wd = next.workDays ?? workDays;
    const wk = next.weeks ?? weeks;
    const away = Math.min(next.weeksAway ?? weeksAway, wk - 1);
    const br = next.bridge ?? bridge;
    const wkd = next.weekendDays ?? weekendDays;
    const c = buildCycle(p, { workDays: wd, weeks: wk, bridgeDaysOff: br, weekendDays: wkd });
    const a = p === 'weekends' ? anchorFor(today, weekIndexForNextWorkedWeekend(wk, away)) : anchorFor(today, 0);
    setPreset(p);
    setWorkDays(wd);
    setWeeks(wk);
    setWeeksAway(away);
    setBridge(br);
    setWeekendDays(wkd);
    setCycle(c);
    setAnchor(a);
    onChange({ preset: p, cycle: c, anchorDate: a });
  }

  const awayOptions = ['This weekend', 'Next weekend', 'In 2 weeks', 'In 3 weeks'].slice(0, weeks);

  return (
    <div className="space-y-4">
      <div role="radiogroup" aria-label="Work pattern" className="space-y-2">
        {PRESETS.map((p) => (
          <label key={p.value} className={cx('flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl px-4 py-2 ring-1 transition', preset === p.value ? 'bg-accent-soft ring-accent' : 'bg-surface ring-line/70')}>
            <input type="radio" name="pattern-preset" checked={preset === p.value} onChange={() => rebuild({ preset: p.value })} className="h-5 w-5 accent-[var(--c-accent)]" />
            <span>
              <span className="block font-medium">{p.label}</span>
              <span className="block text-[13px] text-muted">{p.help}</span>
            </span>
          </label>
        ))}
      </div>

      {preset === 'fixed' && (
        <div>
          <div className="mb-1 text-[13px] font-medium text-muted">Which days do you work?</div>
          <div className="grid grid-cols-7 gap-1" role="group" aria-label="Work days">
            {DOW.map((d, i) => (
              <button key={i} type="button" aria-pressed={workDays[i]} aria-label={DAY_NAMES[i]} onClick={() => rebuild({ workDays: workDays.map((x, j) => (j === i ? !x : x)) })} className={cx('min-h-11 rounded-xl text-sm font-semibold', workDays[i] ? 'bg-accent text-on-accent' : 'bg-raised text-muted')}>
                {d}
              </button>
            ))}
          </div>
        </div>
      )}

      {preset === 'weekends' && (
        <div className="space-y-3">
          <Field label="How often do you work a weekend?">
            <select value={weeks} onChange={(e) => rebuild({ weeks: Number(e.target.value) })} className={inputClass}>
              <option value={1}>Every weekend</option>
              <option value={2}>Every other weekend</option>
              <option value={3}>One weekend in three</option>
              <option value={4}>One weekend in four</option>
            </select>
          </Field>
          {weeks > 1 && (
            <Field label="Your next working weekend">
              <Segmented size="sm" label="Next working weekend" value={String(weeksAway)} onChange={(v) => rebuild({ weeksAway: Number(v) })} options={awayOptions.map((l, i) => ({ value: String(i), label: l }))} />
            </Field>
          )}
          <Field label="Which weekend days do you work?">
            <Segmented size="sm" label="Weekend days worked" value={weekendDays} onChange={(v) => rebuild({ weekendDays: v })} options={[{ value: 'both', label: 'Both' }, { value: 'sat', label: 'Saturday' }, { value: 'sun', label: 'Sunday' }]} />
          </Field>
          <Toggle
            checked={bridge}
            onChange={(v) => rebuild({ bridge: v })}
            label={weekendDays === 'sat' ? 'Friday before is off' : weekendDays === 'sun' ? 'Monday after is off' : 'Friday before and Monday after are off'}
            description="Common when working a weekend. Turn off if you work those days too."
          />
        </div>
      )}

      {preset === 'varies' ? (
        <p className="rounded-2xl bg-raised px-4 py-3 text-sm text-muted">
          Every day starts as a day off. Each week, tap your work days on the Schedule calendar (Settings → Schedule, or the shift button on Today).
        </p>
      ) : (
        <div>
          <div className="mb-1 text-[13px] font-medium text-muted">Your pattern — tap any day to change it</div>
          <PatternGrid
            settings={settings}
            cycle={cycle}
            onChange={(c) => {
              setCycle(c);
              onChange({ preset, cycle: c, anchorDate: anchor });
            }}
          />
        </div>
      )}
    </div>
  );
}
