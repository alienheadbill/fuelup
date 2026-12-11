import { useState } from 'react';
import type { BlockId, DateKey, ShiftDefinition, ShiftType } from '../types';
import { useStore } from '../state/store';
import { goBack, useToday } from '../state/hooks';
import { addDays, formatDate, formatTime, monthLabel, parseDateKey, startOfWeek, toDateKey } from '../lib/dates';
import { activeShiftTypes, patternShift, resolveDay, shiftHours, shiftShort, shiftTiny } from '../lib/schedule';
import { anchorFor, blocksFromTimes, cycleWeekIndex, suggestBlockTimes, suggestDayStartHour } from '../data/defaults';
import { Button, Card, Field, IconButton, ScreenHeader, SectionTitle, Segmented, Sheet, TextInput, Toggle, cx, inputClass, useToast } from '../components/ui';
import { PatternGrid, PatternSetup, SHIFT_STYLE, ShiftFields, ShiftLegend, type PatternChoice } from '../components/ScheduleEditors';
import { ConfirmSheet } from '../components/sheets';

const DOW = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const PRESET_NAMES: Record<string, string> = { fixed: 'Same days every week', weekends: 'Weekends on a rotation', varies: 'Changes week to week', none: 'Not working' };

export default function Schedule({ focusDate }: { focusDate?: string }) {
  const store = useStore();
  const toast = useToast();
  const { today } = useToday();
  const { settings, overrideMap } = store;
  const [month, setMonth] = useState(() => (focusDate ?? today).slice(0, 7) + '-01');
  const [dayOpen, setDayOpen] = useState<DateKey | null>(focusDate && /^\d{4}-\d{2}-\d{2}$/.test(focusDate) ? focusDate : null);
  const [templ, setTempl] = useState<ShiftType>('morning');
  const [patternOpen, setPatternOpen] = useState(false);
  const [suggestFor, setSuggestFor] = useState<ShiftType | null>(null);

  const first = startOfWeek(month);
  const cells = Array.from({ length: 42 }, (_, i) => addDays(first, i));
  const monthNum = parseDateKey(month).getMonth();
  const shiftMonth = (n: number) => {
    const d = parseDateKey(month);
    d.setMonth(d.getMonth() + n);
    setMonth(toDateKey(d).slice(0, 7) + '-01');
  };

  const weeks = Math.max(1, Math.round(settings.pattern.cycle.length / 7));
  const thisWeek = cycleWeekIndex(settings.pattern, today);
  const def = settings.shifts[templ];
  const working = settings.shifts.morning.enabled || settings.shifts.evening.enabled;
  const suggestedStart = suggestDayStartHour(settings.shifts);

  const setTemplate = (t: ShiftType, patch: Partial<ShiftDefinition>) => store.updateSettings((s) => ({ ...s, shifts: { ...s.shifts, [t]: { ...s.shifts[t], ...patch } } }));
  const setTemplateBlock = (id: BlockId, patch: { time?: string; enabled?: boolean }) => setTemplate(templ, { blocks: def.blocks.map((b) => (b.id === id ? { ...b, ...patch } : b)) });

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
                aria-label={`${formatDate(d, { weekday: true })}: ${shiftShort(settings, day.shift)}${changed ? ', changed' : ''}`}
                className={cx('relative flex min-h-12 flex-col items-center justify-center rounded-xl text-sm transition', SHIFT_STYLE[day.shift], !inMonth && 'opacity-40', d === today && 'ring-2 ring-accent')}
              >
                <span className="tabular font-semibold">{parseDateKey(d).getDate()}</span>
                <span className="text-[10px] font-semibold">{shiftTiny(settings, day.shift)}</span>
                {changed && <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
        <ShiftLegend settings={settings} />
        <p className="mt-2 text-xs text-faint">Tap any day to change its shift or eating times just for that day.</p>
      </Card>

      <SectionTitle action={<Button size="sm" variant="ghost" onClick={() => setPatternOpen(true)}>Change pattern</Button>}>Repeating pattern</SectionTitle>
      <Card>
        <div className="mb-2 text-sm text-muted">
          <strong className="text-ink">{PRESET_NAMES[settings.pattern.preset ?? 'weekends'] ?? 'Custom'}</strong>
          {weeks > 1 ? ` · repeats every ${weeks} weeks` : ' · repeats every week'}
        </div>
        {settings.pattern.preset === 'varies' || !working ? (
          <p className="text-sm text-muted">{working ? 'No repeating pattern — set your work days on the calendar above each week.' : 'You are not working shifts, so every day uses your day-off times.'}</p>
        ) : (
          <>
            <PatternGrid settings={settings} cycle={settings.pattern.cycle} currentWeek={weeks > 1 ? thisWeek : undefined} onChange={(cycle) => store.updateSettings((s) => ({ ...s, pattern: { ...s.pattern, cycle } }))} />
            {weeks > 1 && (
              <div className="mt-3">
                <div className="mb-1 text-sm font-medium text-muted">This week ({formatDate(startOfWeek(today))}) is</div>
                <Segmented
                  size="sm"
                  label="This week is"
                  value={String(thisWeek)}
                  onChange={(v) => { void store.updateSettings((s) => ({ ...s, pattern: { ...s.pattern, anchorDate: anchorFor(today, Number(v)) } })); toast('Pattern realigned.'); }}
                  options={Array.from({ length: weeks }, (_, i) => ({ value: String(i), label: `Week ${i + 1}` }))}
                />
              </div>
            )}
          </>
        )}
      </Card>

      <SectionTitle>Your shifts and eating times</SectionTitle>
      <Card>
        <Segmented
          label="Kind of day"
          value={templ}
          onChange={setTempl}
          options={(['morning', 'evening', 'off'] as ShiftType[]).map((t) => ({ value: t, label: t === 'off' ? 'Day off' : settings.shifts[t].enabled ? shiftShort(settings, t) : t === 'morning' ? 'Shift 1' : 'Shift 2' }))}
        />
        {templ !== 'off' && (
          <Toggle
            checked={def.enabled}
            onChange={(v) => {
              if (!v && activeShiftTypes(settings).length <= 2 && templ === 'morning' && !settings.shifts.evening.enabled) {
                // Turning off the only shift = not working.
                void store.updateSettings((s) => ({ ...s, shifts: { ...s.shifts, morning: { ...s.shifts.morning, enabled: false } }, pattern: { ...s.pattern, preset: 'none' } }));
                return;
              }
              void setTemplate(templ, { enabled: v });
            }}
            label="I work this shift"
            description={def.enabled ? 'Shown in your pattern and calendar.' : 'Off — days using it are treated as days off.'}
          />
        )}
        {(templ === 'off' || def.enabled) && (
          <>
            <div className="mt-2">
              <ShiftFields def={def} onChange={(p) => setTemplate(templ, p)} nameLabel="Shift name" />
            </div>
            <div className="mt-4 flex items-center justify-between gap-2">
              <div className="text-[13px] font-semibold uppercase tracking-wide text-muted">Eating times</div>
              <Button size="sm" variant="ghost" disabled={!def.wake || !def.bed} onClick={() => setSuggestFor(templ)}>Suggest from wake & bed</Button>
            </div>
            <ul className="divide-y divide-line/60">
              {def.blocks.map((b) => (
                <li key={b.id} className="flex min-h-14 items-center gap-3">
                  <input type="checkbox" checked={b.enabled} onChange={(e) => setTemplateBlock(b.id, { enabled: e.target.checked })} className="h-5 w-5 accent-[var(--c-accent)]" aria-label={`${b.label} enabled`} />
                  <span className={cx('flex-1 font-medium', !b.enabled && 'text-faint')}>{b.label}</span>
                  <input type="time" value={b.time} onChange={(e) => e.target.value && setTemplateBlock(b.id, { time: e.target.value })} className={cx(inputClass, 'w-36')} aria-label={`${b.label} time`} />
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-faint">Changes apply to every {templ === 'off' ? 'day off' : shiftShort(settings, templ).toLowerCase() + ' day'} without a day-specific change.</p>
          </>
        )}
      </Card>

      <SectionTitle>Late-night and overnight eating</SectionTitle>
      <Card>
        <Field label="Count food eaten before this time toward the previous day" hint="Keeps a late snack, or a whole night shift, together with the day it started. Midnight means no carry-over.">
          <select value={settings.dayStartHour} onChange={(e) => store.updateSettings({ dayStartHour: Number(e.target.value) })} className={inputClass}>
            {Array.from({ length: 12 }, (_, h) => h).map((h) => <option key={h} value={h}>{h === 0 ? 'Midnight' : `${h}:00 AM`}</option>)}
          </select>
        </Field>
        {suggestedStart > settings.dayStartHour && (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-amber-soft px-3 py-2 text-sm">
            <span className="flex-1">Your bedtime runs past {suggestedStart - 1}:00 AM on some days. Starting the day at {suggestedStart}:00 AM keeps those meals together.</span>
            <Button size="sm" variant="amber" onClick={() => store.updateSettings({ dayStartHour: suggestedStart })}>Use {suggestedStart}:00 AM</Button>
          </div>
        )}
      </Card>

      {dayOpen && <DaySheet date={dayOpen} onClose={() => setDayOpen(null)} />}
      {patternOpen && <PatternSheet onClose={() => setPatternOpen(false)} />}
      <ConfirmSheet
        open={suggestFor !== null}
        onClose={() => setSuggestFor(null)}
        title="Replace eating times?"
        body={suggestFor && settings.shifts[suggestFor].wake && settings.shifts[suggestFor].bed ? <>Spread six eating times between waking at {formatTime(settings.shifts[suggestFor].wake!)} and bed at {formatTime(settings.shifts[suggestFor].bed!)}: {suggestBlockTimes(settings.shifts[suggestFor].wake!, settings.shifts[suggestFor].bed!).map(formatTime).join(', ')}.</> : null}
        confirmLabel="Use these times"
        onConfirm={async () => {
          if (!suggestFor) return;
          const d = settings.shifts[suggestFor];
          await setTemplate(suggestFor, { blocks: blocksFromTimes(suggestBlockTimes(d.wake!, d.bed!), d.blocks) });
          toast('Eating times updated.');
        }}
      />
    </div>
  );
}

function PatternSheet({ onClose }: { onClose: () => void }) {
  const store = useStore();
  const toast = useToast();
  const { today } = useToday();
  const [choice, setChoice] = useState<PatternChoice | null>(null);
  const working = store.settings.shifts.morning.enabled || store.settings.shifts.evening.enabled;
  return (
    <Sheet
      open
      onClose={onClose}
      title="Change work pattern"
      wide
      footer={
        <Button variant="primary" block disabled={!choice} onClick={async () => {
          if (!choice) return;
          await store.updateSettings((s) => ({ ...s, pattern: { anchorDate: choice.anchorDate, cycle: choice.cycle, preset: choice.preset }, shifts: working ? s.shifts : { ...s.shifts, morning: { ...s.shifts.morning, enabled: true } } }));
          toast('Pattern saved. Regenerate the week in Plan for new meal suggestions.');
          onClose();
        }}>
          Save pattern
        </Button>
      }
    >
      <PatternSetup settings={working ? store.settings : { ...store.settings, shifts: { ...store.settings.shifts, morning: { ...store.settings.shifts.morning, enabled: true } } }} today={today} onChange={setChoice} />
      <p className="mt-3 text-xs text-faint">Day-specific changes on the calendar are kept.</p>
    </Sheet>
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
  const types = activeShiftTypes(settings);

  return (
    <Sheet open onClose={onClose} title={formatDate(date, { weekday: true, year: true })}>
      <Field label={`Shift (pattern says ${shiftShort(settings, base).toLowerCase()})`}>
        <Segmented
          label="Shift for this day"
          value={shiftValue}
          onChange={(v) => store.updateOverride(date, { shift: v === 'pattern' ? undefined : (v as ShiftType) })}
          options={[{ value: 'pattern', label: 'Pattern' }, ...types.map((t) => ({ value: t, label: shiftShort(settings, t) }))]}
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
      {day.workStart && <p className="mt-3 text-sm text-muted">Work {shiftHours(settings, day.shift)}. Blocks during work hours get portable suggestions.</p>}
      <p className="mt-2 text-xs text-faint">Changing the shift doesn't rewrite meals already planned; regenerate the week in Plan if you want new suggestions.</p>
    </Sheet>
  );
}
