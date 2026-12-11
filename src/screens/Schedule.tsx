import { useState } from 'react';
import type { BlockId, DateKey, ShiftType } from '../types';
import { useStore } from '../state/store';
import { goBack, useToday } from '../state/hooks';
import { addDays, formatDate, formatTime, monthLabel, parseDateKey, startOfWeek, toDateKey } from '../lib/dates';
import { patternShift, resolveDay, SHIFT_SHORT } from '../lib/schedule';
import { anchorFor } from '../data/defaults';
import { Button, Card, Field, IconButton, ScreenHeader, SectionTitle, Segmented, Sheet, TextInput, Toggle, cx, inputClass, useToast } from '../components/ui';

const SHIFT_STYLE: Record<ShiftType, string> = {
  morning: 'bg-amber-soft text-amber',
  evening: 'bg-accent-soft text-accent-ink',
  off: 'bg-raised text-muted',
};
const NEXT: Record<ShiftType, ShiftType> = { morning: 'evening', evening: 'off', off: 'morning' };
const DOW = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export default function Schedule({ focusDate }: { focusDate?: string }) {
  const store = useStore();
  const toast = useToast();
  const { today } = useToday();
  const { settings, overrideMap } = store;
  const [month, setMonth] = useState(() => (focusDate ?? today).slice(0, 7) + '-01');
  const [dayOpen, setDayOpen] = useState<DateKey | null>(focusDate && /^\d{4}-\d{2}-\d{2}$/.test(focusDate) ? focusDate : null);
  const [templ, setTempl] = useState<ShiftType>('morning');

  const first = startOfWeek(month);
  const cells = Array.from({ length: 42 }, (_, i) => addDays(first, i));
  const monthNum = parseDateKey(month).getMonth();
  const shiftMonth = (n: number) => {
    const d = parseDateKey(month);
    d.setMonth(d.getMonth() + n);
    setMonth(toDateKey(d).slice(0, 7) + '-01');
  };

  const thisWeekIsB = (() => {
    const idx = (((Math.round((parseDateKey(startOfWeek(today)).getTime() - parseDateKey(settings.pattern.anchorDate).getTime()) / 86400000) % 14) + 14) % 14);
    return idx >= 7;
  })();

  const setCycle = (i: number) => {
    const cycle = [...settings.pattern.cycle];
    cycle[i] = NEXT[cycle[i]];
    void store.updateSettings((s) => ({ ...s, pattern: { ...s.pattern, cycle } }));
  };

  const def = settings.shifts[templ];
  const setTemplate = (patch: Partial<typeof def>) => store.updateSettings((s) => ({ ...s, shifts: { ...s.shifts, [templ]: { ...s.shifts[templ], ...patch } } }));
  const setTemplateBlock = (id: BlockId, patch: { time?: string; enabled?: boolean }) => setTemplate({ blocks: def.blocks.map((b) => (b.id === id ? { ...b, ...patch } : b)) });

  return (
    <div>
      <ScreenHeader title="Schedule" subtitle="Shifts and eating times" onBack={() => goBack('today')} />

      <Card>
        <div className="mb-2 flex items-center">
          <IconButton icon="left" label="Previous month" onClick={() => shiftMonth(-1)} />
          <div className="flex-1 text-center font-semibold">{monthLabel(month)}</div>
          <IconButton icon="right" label="Next month" onClick={() => shiftMonth(1)} />
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-faint" aria-hidden="true">
          {DOW.map((d, i) => <div key={i}>{d}</div>)}
        </div>
        <div className="mt-1 grid grid-cols-7 gap-1">
          {cells.map((d) => {
            const day = resolveDay(settings, d, overrideMap[d]);
            const inMonth = parseDateKey(d).getMonth() === monthNum;
            const changed = Boolean(overrideMap[d]);
            return (
              <button
                key={d}
                type="button"
                onClick={() => setDayOpen(d)}
                aria-label={`${formatDate(d, { weekday: true })}: ${SHIFT_SHORT[day.shift]}${changed ? ', changed' : ''}`}
                className={cx('relative flex min-h-12 flex-col items-center justify-center rounded-xl text-sm transition', SHIFT_STYLE[day.shift], !inMonth && 'opacity-40', d === today && 'ring-2 ring-accent')}
              >
                <span className="tabular font-semibold">{parseDateKey(d).getDate()}</span>
                <span className="text-[10px] font-semibold">{day.shift === 'morning' ? 'AM' : day.shift === 'evening' ? 'PM' : 'off'}</span>
                {changed && <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex flex-wrap gap-3 text-xs text-muted">
          <span className="flex items-center gap-1.5"><span className={cx('h-3 w-3 rounded', SHIFT_STYLE.morning)} />Morning 6–2</span>
          <span className="flex items-center gap-1.5"><span className={cx('h-3 w-3 rounded', SHIFT_STYLE.evening)} />Evening 11–7</span>
          <span className="flex items-center gap-1.5"><span className={cx('h-3 w-3 rounded', SHIFT_STYLE.off)} />Day off</span>
          <span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-muted" />Changed</span>
        </div>
      </Card>

      <SectionTitle>Repeating two-week pattern</SectionTitle>
      <Card>
        <p className="mb-3 text-sm text-muted">Tap a day to cycle Morning → Evening → Off. Week B is the working weekend (Friday before and Monday after are off).</p>
        {[0, 1].map((w) => (
          <div key={w} className="mb-2">
            <div className="mb-1 text-xs font-semibold text-muted">Week {w === 0 ? 'A' : 'B'}</div>
            <div className="grid grid-cols-7 gap-1">
              {settings.pattern.cycle.slice(w * 7, w * 7 + 7).map((s, i) => (
                <button key={i} type="button" onClick={() => setCycle(w * 7 + i)} className={cx('min-h-12 rounded-xl text-xs font-semibold', SHIFT_STYLE[s])} aria-label={`Week ${w === 0 ? 'A' : 'B'} ${['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][i]}: ${SHIFT_SHORT[s]}. Tap to change`}>
                  <div className="text-faint">{DOW[i]}</div>
                  {s === 'morning' ? 'AM' : s === 'evening' ? 'PM' : 'Off'}
                </button>
              ))}
            </div>
          </div>
        ))}
        <div className="mt-3">
          <div className="mb-1 text-sm font-medium text-muted">This week ({formatDate(startOfWeek(today))}) is</div>
          <Segmented label="This week is" value={thisWeekIsB ? 'B' : 'A'} onChange={(v) => { void store.updateSettings((s) => ({ ...s, pattern: { ...s.pattern, anchorDate: anchorFor(today, v === 'B') } })); toast('Pattern realigned.'); }} options={[{ value: 'A', label: 'Week A (weekend off)' }, { value: 'B', label: 'Week B (working weekend)' }]} />
        </div>
      </Card>

      <SectionTitle>Eating times by shift</SectionTitle>
      <Card>
        <Segmented label="Shift type" value={templ} onChange={setTempl} options={[{ value: 'morning', label: 'Morning' }, { value: 'evening', label: 'Evening' }, { value: 'off', label: 'Day off' }]} />
        {def.start !== null && (
          <div className="mt-3 grid grid-cols-2 gap-3">
            <Field label="Shift starts"><input type="time" value={def.start ?? ''} onChange={(e) => e.target.value && setTemplate({ start: e.target.value })} className={inputClass} /></Field>
            <Field label="Shift ends"><input type="time" value={def.end ?? ''} onChange={(e) => e.target.value && setTemplate({ end: e.target.value })} className={inputClass} /></Field>
          </div>
        )}
        <ul className="mt-3 divide-y divide-line/60">
          {def.blocks.map((b) => (
            <li key={b.id} className="flex min-h-14 items-center gap-3">
              <input type="checkbox" checked={b.enabled} onChange={(e) => setTemplateBlock(b.id, { enabled: e.target.checked })} className="h-5 w-5 accent-[var(--c-accent)]" aria-label={`${b.label} enabled`} />
              <span className={cx('flex-1 font-medium', !b.enabled && 'text-faint')}>{b.label}</span>
              <input type="time" value={b.time} onChange={(e) => e.target.value && setTemplateBlock(b.id, { time: e.target.value })} className={cx(inputClass, 'w-36')} aria-label={`${b.label} time`} />
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-faint">Changes apply to every {def.label.toLowerCase()} without a day-specific change.</p>
      </Card>

      <SectionTitle>Late-night eating</SectionTitle>
      <Card>
        <Field label="Count food eaten before this time toward the previous day" hint="Helpful after late shifts. Midnight means no carry-over.">
          <select value={settings.dayStartHour} onChange={(e) => store.updateSettings({ dayStartHour: Number(e.target.value) })} className={inputClass}>
            {[0, 1, 2, 3, 4, 5].map((h) => <option key={h} value={h}>{h === 0 ? 'Midnight' : `${h}:00 AM`}</option>)}
          </select>
        </Field>
      </Card>

      {dayOpen && <DaySheet date={dayOpen} onClose={() => setDayOpen(null)} />}
    </div>
  );
}

function DaySheet({ date, onClose }: { date: DateKey; onClose: () => void }) {
  const store = useStore();
  const toast = useToast();
  const { settings, overrideMap } = store;
  const o = overrideMap[date];
  const base = patternShift(settings, date);
  const day = resolveDay(settings, date, o);
  const [note, setNote] = useState(o?.note ?? '');
  const shiftValue = o?.shift ?? 'pattern';

  return (
    <Sheet open onClose={onClose} title={formatDate(date, { weekday: true, year: true })}>
      <Field label={`Shift (pattern says ${SHIFT_SHORT[base].toLowerCase()})`}>
        <Segmented
          label="Shift for this day"
          value={shiftValue}
          onChange={(v) => store.updateOverride(date, { shift: v === 'pattern' ? undefined : (v as ShiftType) })}
          options={[{ value: 'pattern', label: 'Pattern' }, { value: 'morning', label: 'Morning' }, { value: 'evening', label: 'Evening' }, { value: 'off', label: 'Off' }]}
        />
      </Field>
      <div className="mt-4 text-[13px] font-semibold uppercase tracking-wide text-muted">Eating blocks this day</div>
      <ul className="divide-y divide-line/60">
        {day.blocks.map((b) => (
          <li key={b.id} className="flex min-h-14 items-center gap-3">
            <Toggle checked={b.enabled} onChange={(v) => store.updateOverride(date, { blocks: { [b.id]: { ...o?.blocks?.[b.id], enabled: v } } })} label={<span className={cx(!b.enabled && 'text-faint')}>{b.label}</span>} description={b.overridden ? 'Changed for this day' : undefined} />
            <input type="time" value={b.time} disabled={!b.enabled} onChange={(e) => e.target.value && store.updateOverride(date, { blocks: { [b.id]: { ...o?.blocks?.[b.id], time: e.target.value } } })} className={cx(inputClass, 'w-32')} aria-label={`${b.label} time`} />
          </li>
        ))}
      </ul>
      <div className="mt-3 flex items-end gap-2">
        <div className="flex-1"><Field label="Note"><TextInput value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. covering a double" /></Field></div>
        <Button disabled={note === (o?.note ?? '')} onClick={() => store.updateOverride(date, { note })}>Save</Button>
      </div>
      {o && (
        <Button variant="ghost" block className="mt-3" icon="refresh" onClick={async () => { await store.remove('overrides', date); toast('Day reset to the usual pattern.'); onClose(); }}>
          Reset this day to the pattern
        </Button>
      )}
      {day.workStart && <p className="mt-3 text-sm text-muted">Work {formatTime(day.workStart)}–{formatTime(day.workEnd!)}. Blocks during work hours get portable suggestions.</p>}
      <p className="mt-2 text-xs text-faint">Changing the shift doesn't rewrite meals already planned; regenerate the week in Plan if you want new suggestions.</p>
    </Sheet>
  );
}
