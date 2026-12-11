import { useMemo, useState } from 'react';
import { useStore } from '../state/store';
import { navigate, useToday } from '../state/hooks';
import { addDays, formatDate, rangeDays, startOfWeek, weekdayName } from '../lib/dates';
import { appetiteInsights, average, formatDuration, frequencySeries, blockAverages, dailySeries, journalAverages, latestWeight, logsByDate, MIN_DAYS_FOR_INSIGHTS, monthlySummaries, weeklySummaries, weekStartsBack, weightTrendPerWeek } from '../lib/stats';
import { enabledBlocks, resolveDay } from '../lib/schedule';
import { blockLabel, BLOCK_ORDER } from '../data/defaults';
import { formatKcal } from '../lib/nutrition';
import { Button, Card, IconButton, ScreenHeader, SectionTitle, Segmented, cx } from '../components/ui';
import { Icon } from '../components/Icon';
import { BarChart, LineChart } from '../components/charts';
import { WeightSheet } from '../components/sheets';

type Range = '14' | '28' | '90';
const SHORT_BLOCK: Record<string, string> = { breakfast: 'Bkfst', am_snack: 'AM snk', lunch: 'Lunch', pm_snack: 'PM snk', dinner: 'Dinner', evening_snack: 'Eve snk' };

export default function Progress() {
  const store = useStore();
  const { today } = useToday();
  const { data, settings } = store;
  const [range, setRange] = useState<Range>('28');
  const [weightOpen, setWeightOpen] = useState(false);
  const [table, setTable] = useState<'weekly' | 'monthly'>('weekly');
  const days = Number(range);
  const start = addDays(today, -(days - 1));

  const weights = useMemo(() => data.weights.map((w, i) => ({ w, i })).sort((a, b) => a.w.date.localeCompare(b.w.date) || a.i - b.i).map((x) => x.w), [data.weights]);
  const perDay = useMemo(() => {
    const m = new Map<string, number>();
    for (const w of weights) m.set(w.date, w.weightLb);
    return [...m.entries()].map(([date, value]) => ({ date, value }));
  }, [weights]);
  const inRange = perDay.filter((p) => p.date >= start);
  const latest = latestWeight(data.weights);
  const startW = settings.profile.startWeightLb ?? weights[0]?.weightLb ?? null;
  const trend = weightTrendPerWeek(data.weights.filter((w) => w.date >= addDays(today, -27)));
  const series = dailySeries(data.logs, start, days);
  const loggedDays = series.filter((s) => s.hasLogs);
  const avgKcal = average(loggedDays.map((s) => s.calories));
  const avgProtein = average(loggedDays.map((s) => s.protein));
  const blockAvg = blockAverages(data.logs, start);
  const insights = useMemo(() => appetiteInsights(data.journal, data.logs), [data.journal, data.logs]);
  const jAvg = journalAverages(data.journal, start);

  // Consistency grid: last 14 days × blocks
  const gridDays = rangeDays(addDays(today, -13), 14);
  const byDate = logsByDate(data.logs);
  const withFood = gridDays.map((d) => new Set((byDate.get(d) ?? []).filter((l) => l.blockId).map((l) => l.blockId)).size);
  const avgBlocks = average(withFood.filter((_, i) => gridDays[i] <= today));

  const milestones = [...settings.profile.milestones].sort((a, b) => a - b);
  const goal = settings.profile.goalWeightLb ?? null;
  const targets = Array.from(new Set([...milestones, ...(goal ? [goal] : [])])).sort((a, b) => a - b);
  const freq = frequencySeries(data.logs, start, days);
  const freqLogged = freq.filter((f) => f.times > 0);
  const avgTimes = average(freqLogged.map((f) => f.times));
  const avgGap = average(freqLogged.map((f) => f.longestGap).filter((g): g is number => g !== null));
  const firstReached = (m: number) => weights.find((w) => w.weightLb >= m)?.date;

  return (
    <div>
      <ScreenHeader
        title="Progress"
        actions={<IconButton icon="sliders" label="Settings" onClick={() => navigate('settings')} />}
      />
      <div className="mb-4">
        <Segmented label="Time range" value={range} onChange={setRange} options={[{ value: '14', label: '2 weeks' }, { value: '28', label: '4 weeks' }, { value: '90', label: '3 months' }]} />
      </div>

      {/* Weight */}
      <Card>
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[13px] font-semibold uppercase tracking-wide text-muted">Weight</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="tabular text-3xl font-bold">{latest?.weightLb ?? startW ?? '—'}</span>
              <span className="text-muted">lb</span>
            </div>
            <div className="tabular text-sm text-muted">
              {latest && startW !== null && <>{signed(latest.weightLb - startW)} lb since start</>}
              {trend !== null && <> · {signed(trend, 1)} lb/week over 4 weeks</>}
            </div>
          </div>
          <Button size="sm" variant="primary" icon="plus" onClick={() => setWeightOpen(true)}>Log</Button>
        </div>
        {inRange.length >= 2 ? (
          <div className="mt-2">
            <LineChart points={inRange} unit="lb" refs={[...milestones.filter((m) => m !== goal).map((m) => ({ value: m, label: `${m} lb` })), ...(goal ? [{ value: goal, label: `goal ${goal} lb` }] : [])]} label={`Weight over the last ${days} days`} />
          </div>
        ) : (
          <p className="mt-3 text-sm text-muted">Log your weight a couple of times to see a trend line. Once or twice a week is plenty.</p>
        )}
      </Card>

      <SectionTitle>{goal ? 'Goal and milestones' : 'Milestones'}</SectionTitle>
      <Card className="!py-1">
        {targets.length === 0 && (
          <button type="button" className="block min-h-12 w-full py-3 text-left text-sm text-muted underline-offset-2 hover:underline" onClick={() => navigate('settings')}>
            No goal weight set yet. Add one (and optional milestones) in Settings.
          </button>
        )}
        <ul className="divide-y divide-line/60">
          {targets.map((m) => {
            const when = firstReached(m);
            return (
              <li key={m} className="flex min-h-12 items-center gap-3">
                <span className={cx('flex h-8 w-8 items-center justify-center rounded-full', when ? 'bg-accent text-on-accent' : 'bg-raised text-faint')}>
                  <Icon name={when ? 'check' : 'flag'} size={16} />
                </span>
                <span className="flex-1 font-medium">{m} lb{m === goal ? <span className="ml-1 text-sm font-normal text-accent-ink">· goal</span> : null}</span>
                <span className="text-sm text-muted">{when ? `Reached ${formatDate(when, { year: true })}` : latest && latest.weightLb < m ? `${(m - latest.weightLb).toFixed(1)} lb away` : 'Ahead'}</span>
              </li>
            );
          })}
        </ul>
        <p className="pb-2 text-xs text-faint">No deadlines. Progress at whatever pace your care team recommends.</p>
      </Card>

      {/* Nutrition */}
      <SectionTitle>Nutrition</SectionTitle>
      <Card>
        <div className="grid grid-cols-3 gap-2">
          <Stat label="Avg kcal / logged day" value={avgKcal !== null ? formatKcal(avgKcal) : '—'} />
          <Stat label="Avg protein" value={avgProtein !== null ? `${Math.round(avgProtein)} g` : '—'} />
          <Stat label="Days logged" value={`${loggedDays.length} of ${days}`} />
        </div>
        <div className="mt-3">
          <BarChart points={series.map((s) => ({ date: s.date, value: s.calories }))} target={settings.calorieTarget} unit="kcal" label={`Calories logged per day over the last ${days} days`} />
        </div>
        <p className="text-xs text-faint">Estimated values. Averages only count days with something logged.</p>
      </Card>

      {/* How often (tracking mode) or eating-block consistency (schedule mode) */}
      {settings.mode === 'schedule' ? (
        <>
      <SectionTitle>Eating blocks · last 14 days</SectionTitle>
      <Card>
        <div className="mb-3 text-sm text-muted">
          {avgBlocks !== null ? <>On average, <strong className="text-ink">{avgBlocks.toFixed(1)}</strong> eating blocks had something logged per day.</> : 'Nothing logged yet.'}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full table-fixed border-separate border-spacing-[3px] text-center text-xs" aria-label="Eating blocks logged per day">
            <thead>
              <tr>
                <th className="w-[4.25rem] text-left font-medium text-faint" scope="col"><span className="sr-only">Block</span></th>
                {gridDays.map((d) => (
                  <th key={d} scope="col" className={cx('font-medium', d === today ? 'text-accent-ink' : 'text-faint')}>
                    <span aria-hidden="true">{weekdayName(d).slice(0, 1)}</span>
                    <span className="sr-only">{formatDate(d, { weekday: true })}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {BLOCK_ORDER.map((b) => (
                <tr key={b}>
                  <th scope="row" className="truncate pr-1 text-left font-medium text-muted"><span aria-hidden="true">{SHORT_BLOCK[b]}</span><span className="sr-only">{blockLabel(b)}</span></th>
                  {gridDays.map((d) => {
                    const logs = (byDate.get(d) ?? []).filter((l) => l.blockId === b);
                    const total = logs.reduce((a, l) => a + l.fraction, 0);
                    const scheduled = enabledBlocks(resolveDay(settings, d, store.overrideMap[d])).some((x) => x.id === b);
                    const st = !logs.length ? 'none' : total >= 0.75 ? 'full' : 'some';
                    return (
                      <td key={d} title={`${blockLabel(b)}, ${formatDate(d)}: ${st === 'full' ? 'eaten' : st === 'some' ? 'had some' : scheduled ? 'not logged' : 'not scheduled'}`}>
                        <span className={cx('mx-auto block aspect-square w-full max-w-5 rounded-[5px]', st === 'full' && 'bg-accent', st === 'some' && 'bg-accent/40 ring-1 ring-accent', st === 'none' && (scheduled ? 'ring-1 ring-line' : 'bg-transparent'))} />
                        <span className="sr-only">{st === 'full' ? 'eaten' : st === 'some' ? 'had some' : 'none'}</span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-2 flex flex-wrap gap-4 text-xs text-muted">
          <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-accent" />Most or all</span>
          <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-accent/40 ring-1 ring-accent" />Some</span>
          <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded ring-1 ring-line" />Nothing logged</span>
        </div>
        {Object.keys(blockAvg).length > 0 && (
          <div className="mt-4">
            <div className="mb-1 text-sm font-semibold">How much of each block you usually finish</div>
            <ul className="space-y-1.5">
              {BLOCK_ORDER.filter((b) => blockAvg[b]).map((b) => (
                <li key={b} className="flex items-center gap-2 text-sm">
                  <span className="w-32 shrink-0 truncate text-muted">{blockLabel(b)}</span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-raised">
                    <span className="block h-full rounded-full bg-accent" style={{ width: `${Math.round(blockAvg[b]!.avgFraction * 100)}%` }} />
                  </span>
                  <span className="tabular w-20 text-right text-muted">{Math.round(blockAvg[b]!.avgFraction * 100)}% · {blockAvg[b]!.count}×</span>
                </li>
              ))}
            </ul>
            <p className="mt-1 text-xs text-faint">Useful for spotting which times of day are easier. Smaller portions at harder times are a fine strategy.</p>
          </div>
        )}
        <p className="mt-2 text-xs text-faint">Blank squares are simply days without an entry — no streaks to keep.</p>
      </Card>

        </>
      ) : (
        <>
          <SectionTitle>How often you eat</SectionTitle>
          <Card>
            <div className="grid grid-cols-3 gap-2">
              <Stat label="Times / day" value={avgTimes !== null ? avgTimes.toFixed(1) : '—'} />
              <Stat label="Longest gap" value={avgGap !== null ? formatDuration(avgGap) : '—'} />
              <Stat label="Days logged" value={`${freqLogged.length} of ${days}`} />
            </div>
            <div className="mt-3">
              <BarChart points={freq.map((f) => ({ date: f.date, value: f.times }))} unit="times" label={`Times eaten per day over the last ${days} days`} />
            </div>
            <p className="text-xs text-faint">Items logged within 30 minutes count as one time eating. “Longest gap” is the average of each day's longest stretch between eating. No streaks to keep.</p>
          </Card>
        </>
      )}
      {/* Appetite */}
      <SectionTitle action={<Button size="sm" variant="ghost" onClick={() => navigate(`journal/${today}`)}>Check in</Button>}>Appetite patterns</SectionTitle>
      <Card>
        {jAvg.days > 0 ? (
          <div className="grid grid-cols-4 gap-2">
            <Stat label="Hunger" value={fmt5(jAvg.hunger)} />
            <Stat label="Interest" value={fmt5(jAvg.interest)} />
            <Stat label="Energy" value={fmt5(jAvg.energy)} />
            <Stat label="Sleep" value={jAvg.sleep !== null ? `${jAvg.sleep.toFixed(1)} h` : '—'} />
          </div>
        ) : (
          <p className="text-sm text-muted">No check-ins in this range yet.</p>
        )}
        <div className="mt-4">
          {insights.days < MIN_DAYS_FOR_INSIGHTS ? (
            <p className="text-sm text-muted">
              Patterns appear after {MIN_DAYS_FOR_INSIGHTS} days that have both a check-in and logged food ({insights.days} so far).
            </p>
          ) : insights.insights.length ? (
            <ul className="space-y-2">
              {insights.insights.map((i) => (
                <li key={i.field} className="flex gap-2 text-[15px]"><Icon name="info" size={18} className="mt-0.5 text-accent" /><span>{i.text}</span></li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">No clear patterns yet across {insights.days} days.</p>
          )}
          <p className="mt-3 rounded-xl bg-raised px-3 py-2 text-xs text-muted">
            These are descriptions of your own logs, not causes. Many things change together day to day. Worth discussing with your care team rather than acting on alone.
          </p>
        </div>
      </Card>

      {/* Tables */}
      <SectionTitle>Trends table</SectionTitle>
      <Card>
        <Segmented size="sm" label="Table period" value={table} onChange={setTable} options={[{ value: 'weekly', label: 'Weekly' }, { value: 'monthly', label: 'Monthly' }]} />
        <table className="tabular mt-3 w-full text-sm">
          <thead>
            <tr className="text-left text-[12px] uppercase tracking-wide text-faint">
              <th className="py-1 font-semibold">{table === 'weekly' ? 'Week of' : 'Month'}</th>
              <th className="py-1 text-right font-semibold">Avg weight</th>
              <th className="py-1 text-right font-semibold">Avg kcal</th>
              <th className="py-1 text-right font-semibold">Days logged</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line/50">
            {(table === 'weekly'
              ? weeklySummaries(data.weights, data.logs, weekStartsBack(today, startOfWeek, 8)).map((w) => ({ key: w.start, label: formatDate(w.start), ...w }))
              : monthlySummaries(data.weights, data.logs, 6, today).map((m) => ({ key: m.start, ...m }))
            ).map((r) => (
              <tr key={r.key}>
                <td className="py-2">{r.label}</td>
                <td className="py-2 text-right">{r.avgWeight !== null ? `${r.avgWeight.toFixed(1)} lb` : '—'}</td>
                <td className="py-2 text-right">{r.avgCalories !== null ? formatKcal(r.avgCalories) : '—'}</td>
                <td className="py-2 text-right">{r.daysLogged}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <WeightSheet open={weightOpen} onClose={() => setWeightOpen(false)} today={today} />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-raised px-3 py-2">
      <div className="text-[11px] font-semibold uppercase tracking-wide text-muted">{label}</div>
      <div className="tabular text-lg font-bold">{value}</div>
    </div>
  );
}

function signed(n: number, digits = 1) {
  const v = Math.round(n * 10 ** digits) / 10 ** digits;
  return `${v > 0 ? '+' : v < 0 ? '−' : '±'}${Math.abs(v).toFixed(digits)}`;
}

function fmt5(v: number | null) {
  return v === null ? '—' : `${v.toFixed(1)}/5`;
}
