import { useMemo, useState } from 'react';
import type { DateKey, LogEntry } from '../types';
import { useStore } from '../state/store';
import { navigate, useToday } from '../state/hooks';
import { addDays, formatDate, relativeDayLabel } from '../lib/dates';
import { dayTotals, eatingOccasions, formatDuration, logsByDate, longestGapMinutes } from '../lib/stats';
import { formatKcal } from '../lib/nutrition';
import { Button, Card, EmptyState, IconButton, ScreenHeader, cx } from '../components/ui';
import { Icon } from '../components/Icon';
import { EditLogSheet, LogSheet, type LoggableItem } from '../components/sheets';
import { QuickAddSheet } from '../components/FoodLogSheet';

/** Every day you've logged, newest first. Tap an item to edit it; add food to any past day. */
export default function History() {
  const store = useStore();
  const { today } = useToday();
  const target = store.settings.calorieTarget;
  const [days, setDays] = useState(14);
  const [open, setOpen] = useState<DateKey | null>(today);
  const [edit, setEdit] = useState<LogEntry | null>(null);
  const [addTo, setAddTo] = useState<DateKey | null>(null);
  const [log, setLog] = useState<{ date: DateKey; item: LoggableItem } | null>(null);
  const by = useMemo(() => logsByDate(store.data.logs), [store.data.logs]);
  const oldest = store.data.logs.reduce<string | null>((m, l) => (!m || l.date < m ? l.date : m), null);
  // Don't list empty days from before the first entry.
  const dates = Array.from({ length: days }, (_, i) => addDays(today, -i)).filter((d) => !oldest || d >= oldest || d === today);

  return (
    <div>
      <ScreenHeader title="History" subtitle="Everything you've logged" actions={<IconButton icon="sliders" label="Settings" onClick={() => navigate('settings')} />} />
      {store.data.logs.length === 0 && (
        <Card><EmptyState icon="journal" title="Nothing logged yet">Food you log shows up here, day by day.</EmptyState></Card>
      )}
      <div className="space-y-2">
        {store.data.logs.length > 0 && dates.map((d) => {
          const logs = (by.get(d) ?? []).sort((a, b) => a.loggedAt.localeCompare(b.loggedAt));
          const t = dayTotals(logs);
          const occ = eatingOccasions(logs);
          const gap = longestGapMinutes(occ);
          const isOpen = open === d;
          return (
            <Card key={d} className="!p-0">
              <button type="button" className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left" onClick={() => setOpen(isOpen ? null : d)} aria-expanded={isOpen}>
                <div className="min-w-0 flex-1">
                  <div className={cx('font-semibold', d === today && 'text-accent-ink')}>{relativeDayLabel(d, today)}{d === today || d === addDays(today, -1) ? <span className="font-normal text-muted"> · {formatDate(d, { weekday: true })}</span> : null}</div>
                  <div className="tabular text-[13px] text-muted">
                    {logs.length ? <>Ate {occ.length} {occ.length === 1 ? 'time' : 'times'}{gap !== null ? ` · longest gap ${formatDuration(gap)}` : ''} · {Math.round(t.protein)} g protein</> : 'Nothing logged'}
                  </div>
                </div>
                <div className="text-right">
                  <div className="tabular font-bold">{logs.length ? formatKcal(t.calories) : '—'}</div>
                  <div className="text-[11px] text-faint">{target && logs.length ? `of ${formatKcal(target)}` : 'kcal'}</div>
                </div>
                <Icon name="down" size={18} className={cx('text-faint transition', isOpen && 'rotate-180')} />
              </button>
              {isOpen && (
                <div className="border-t border-line/60 px-4 pb-3">
                  {occ.map((o) => (
                    <div key={o.start.toISOString()} className="pt-2">
                      <div className="tabular text-[12px] font-semibold uppercase tracking-wide text-muted">{o.start.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</div>
                      {o.logs.map((l) => (
                        <button key={l.id} type="button" onClick={() => setEdit(l)} className="flex min-h-11 w-full items-center gap-2 text-left" aria-label={`Edit ${l.name}`}>
                          <span className="min-w-0 flex-1 truncate">{l.name}{l.fraction < 1 ? <span className="text-muted"> · {Math.round(l.fraction * 100)}%</span> : null}</span>
                          <span className="tabular text-sm text-muted">{formatKcal(l.nutrition.calories)}</span>
                          <Icon name="edit" size={15} className="text-faint" />
                        </button>
                      ))}
                    </div>
                  ))}
                  <Button size="sm" variant="ghost" icon="plus" className="mt-2" onClick={() => setAddTo(d)}>Add food to this day</Button>
                </div>
              )}
            </Card>
          );
        })}
      </div>
      {store.data.logs.length > 0 && oldest && addDays(today, -days) >= oldest && (
        <Button block className="mt-3" onClick={() => setDays(days + 14)}>Show earlier days</Button>
      )}
      {edit && <EditLogSheet entry={edit} onClose={() => setEdit(null)} />}
      <QuickAddSheet open={addTo !== null} onClose={() => setAddTo(null)} date={addTo ?? today} blocks={[]} defaultBlock={null} onPickRecipe={(item) => { const d = addTo ?? today; setTimeout(() => setLog({ date: d, item }), 0); }} />
      <LogSheet open={log !== null} onClose={() => setLog(null)} date={log?.date ?? today} blockId={null} item={log?.item ?? null} />
    </div>
  );
}
