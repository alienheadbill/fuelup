import { useEffect, useState } from 'react';
import type { JournalEntry } from '../types';
import { useStore } from '../state/store';
import { emptyJournal, useActions } from '../state/actions';
import { goBack, navigate, useToday } from '../state/hooks';
import { addDays, formatDate } from '../lib/dates';
import { Button, Card, Field, IconButton, NumberInput, ScreenHeader, SectionTitle, cx, inputClass, useToast } from '../components/ui';

const SCALES: { key: 'hunger' | 'interest' | 'energy' | 'stiffness'; label: string; low: string; high: string }[] = [
  { key: 'stiffness', label: 'Stiffness when you woke up', low: 'Loose', high: 'Very stiff' },
  { key: 'hunger', label: 'Hunger', low: 'None', high: 'Very hungry' },
  { key: 'interest', label: 'Interest in food', low: 'None', high: 'A lot' },
  { key: 'energy', label: 'Energy', low: 'Drained', high: 'Great' },
];

const YESNO: { key: 'cannabis' | 'coldExtremities' | 'nausea' | 'earlyFullness'; label: string }[] = [
  { key: 'earlyFullness', label: 'Got full quickly' },
  { key: 'nausea', label: 'Nausea' },
  { key: 'coldExtremities', label: 'Cold hands or feet' },
  { key: 'cannabis', label: 'Cannabis use' },
];

/** Optional appetite check-in. Every field can be left blank. */
export default function Journal({ date: dateParam }: { date?: string }) {
  const store = useStore();
  const actions = useActions();
  const toast = useToast();
  const { today } = useToday();
  const date = dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : today;
  const saved = store.data.journal.find((j) => j.date === date);
  const [e, setE] = useState<JournalEntry>(saved ?? emptyJournal(date));
  useEffect(() => setE(saved ?? emptyJournal(date)), [date, saved]);
  const set = (patch: Partial<JournalEntry>) => setE((x) => ({ ...x, ...patch }));
  const recent = [...store.data.journal].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10);

  async function save() {
    await actions.saveJournal(e);
    toast('Check-in saved.');
  }

  return (
    <div>
      <ScreenHeader
        title="Appetite check-in"
        subtitle={formatDate(date, { weekday: true, year: true })}
        onBack={() => goBack('progress')}
        actions={
          <>
            <IconButton icon="left" label="Previous day" onClick={() => navigate(`journal/${addDays(date, -1)}`)} />
            <IconButton icon="right" label="Next day" disabled={date >= today} onClick={() => navigate(`journal/${addDays(date, 1)}`)} />
          </>
        }
      />
      <p className="mb-4 text-sm text-muted">Everything here is optional — fill in what you want, skip the rest. It stays on this device.</p>
      <Card className="space-y-5">
        {SCALES.map((s) => (
          <div key={s.key}>
            <div className="mb-1.5 flex items-baseline justify-between">
              <span className="font-medium">{s.label}</span>
              {e[s.key] != null && <button type="button" className="text-xs text-faint underline" onClick={() => set({ [s.key]: null })}>clear</button>}
            </div>
            <div role="radiogroup" aria-label={s.label} className="grid grid-cols-5 gap-1.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" role="radio" aria-checked={e[s.key] === n} onClick={() => set({ [s.key]: n })} className={cx('min-h-11 rounded-xl text-[15px] font-semibold transition', e[s.key] === n ? 'bg-accent text-on-accent' : 'bg-raised text-ink')}>
                  {n}
                </button>
              ))}
            </div>
            <div className="mt-1 flex justify-between text-xs text-faint"><span>{s.low}</span><span>{s.high}</span></div>
          </div>
        ))}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Sleep last night"><NumberInput value={e.sleepHours} onChange={(v) => set({ sleepHours: v })} min={0} max={24} step={0.5} suffix="hours" ariaLabel="Sleep hours" /></Field>
          <Field label="Caffeine"><NumberInput value={e.caffeine} onChange={(v) => set({ caffeine: v })} min={0} max={20} suffix="drinks" ariaLabel="Caffeinated drinks" /></Field>
        </div>
      </Card>

      <SectionTitle>Today I noticed</SectionTitle>
      <Card className="divide-y divide-line/60 !py-1">
        {YESNO.map((q) => (
          <div key={q.key} className="flex min-h-14 items-center gap-3 py-2">
            <span className="flex-1 font-medium">{q.label}</span>
            <div role="radiogroup" aria-label={q.label} className="flex rounded-full bg-raised p-1">
              {([[true, 'Yes'], [false, 'No'], [null, '—']] as [boolean | null, string][]).map(([v, l]) => (
                <button key={l} type="button" role="radio" aria-checked={e[q.key] === v} aria-label={v === null ? 'Skip' : l} onClick={() => set({ [q.key]: v })} className={cx('min-h-9 min-w-11 rounded-full px-3 text-sm font-semibold', e[q.key] === v ? 'bg-surface text-ink shadow-sm' : 'text-muted')}>
                  {l}
                </button>
              ))}
            </div>
          </div>
        ))}
      </Card>

      <SectionTitle>Notes about food</SectionTitle>
      <Card>
        <textarea value={e.notes} onChange={(ev) => set({ notes: ev.target.value })} rows={3} placeholder="e.g. smell of the kitchen put me off lunch; milkshake went down easily" className={cx(inputClass, 'py-2')} aria-label="Notes" />
      </Card>

      <Button variant="primary" size="lg" block className="mt-4" onClick={save}>Save check-in</Button>

      {recent.length > 0 && (
        <>
          <SectionTitle>Recent check-ins</SectionTitle>
          <Card className="!py-1">
            <ul className="divide-y divide-line/60">
              {recent.map((j) => (
                <li key={j.date}>
                  <button type="button" onClick={() => navigate(`journal/${j.date}`)} className="flex min-h-12 w-full items-center gap-3 text-left">
                    <span className="flex-1 font-medium">{formatDate(j.date, { weekday: true })}</span>
                    <span className="tabular text-sm text-muted">
                      {[j.hunger !== null && `hunger ${j.hunger}`, j.interest !== null && `interest ${j.interest}`, j.sleepHours !== null && `${j.sleepHours} h sleep`].filter(Boolean).join(' · ') || 'notes only'}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        </>
      )}
    </div>
  );
}
