import { useEffect, useRef, useState } from 'react';
import type { BackupFile } from '../types';
import { useStore } from '../state/store';
import { goBack, navigate, useToday } from '../state/hooks';
import { backupFilename, makeBackup, parseBackup, shareOrDownload } from '../lib/backup';
import { buildIcs, type IcsEvent } from '../lib/ics';
import { enabledBlocks, resolveDay } from '../lib/schedule';
import { calendarDateFor, formatDate, rangeDays } from '../lib/dates';
import { planId } from '../lib/generator';
import { reminderSupport, requestNotificationPermission, showNotification, type ReminderSupport } from '../lib/reminders';
import { latestWeight } from '../lib/stats';
import { Button, Card, Chip, Field, NumberInput, ScreenHeader, SectionTitle, Segmented, TextInput, Toggle, inputClass, useToast } from '../components/ui';
import { Icon } from '../components/Icon';
import { ConfirmSheet } from '../components/sheets';
import { SafetyNotice } from '../components/Safety';
import { movementPlan } from '../lib/movement';
import { ROUTINE_MAP, routineMinutes } from '../data/routines';

export default function Settings() {
  const store = useStore();
  const toast = useToast();
  const { today } = useToday();
  const { settings, data } = store;
  const p = settings.profile;
  const setProfile = (patch: Partial<typeof p>) => store.updateSettings((s) => ({ ...s, profile: { ...s.profile, ...patch } }));

  // Targets are edited as a draft and saved explicitly, so every change is recorded.
  const [cal, setCal] = useState<number | null>(settings.calorieTarget);
  const [protein, setProtein] = useState<number | null>(settings.proteinTarget);
  const [note, setNote] = useState(settings.targetNote);
  const targetDirty = cal !== settings.calorieTarget || protein !== settings.proteinTarget || note !== settings.targetNote;
  const [milestone, setMilestone] = useState<number | null>(null);

  const [support, setSupport] = useState<ReminderSupport>(() => reminderSupport());
  const [icsDays, setIcsDays] = useState<'14' | '28'>('14');
  const [pending, setPending] = useState<{ backup: BackupFile; counts: Record<string, number> } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (window.location.hash.includes('#targets')) document.getElementById('targets')?.scrollIntoView();
  }, []);

  async function saveTargets() {
    await store.updateSettings((s) => ({
      ...s,
      calorieTarget: cal,
      proteinTarget: protein,
      targetNote: note,
      targetHistory: [...s.targetHistory, { date: today, calories: cal, protein, note }],
    }));
    toast(cal ? 'Target saved.' : 'Target cleared.');
  }

  async function exportData() {
    const backup = makeBackup(await store.exportAll());
    const r = await shareOrDownload(backupFilename(), JSON.stringify(backup, null, 2), 'application/json');
    if (r === 'downloaded') toast('Backup downloaded.');
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    const res = parseBackup(await file.text());
    if (fileRef.current) fileRef.current.value = '';
    if (!res.ok) {
      toast(res.error);
      return;
    }
    setPending({ backup: res.backup, counts: res.counts });
  }

  async function exportCalendar() {
    const events: IcsEvent[] = [];
    for (const d of rangeDays(today, Number(icsDays))) {
      const day = resolveDay(settings, d, store.overrideMap[d]);
      for (const b of enabledBlocks(day)) {
        const entry = data.plan.find((x) => x.id === planId(d, b.id));
        const recipe = entry?.recipeId ? store.recipeMap[entry.recipeId] : undefined;
        events.push({
          uid: `${d}-${b.id}@fuelup`,
          date: calendarDateFor(d, b.time, settings.dayStartHour),
          time: b.time,
          durationMin: 20,
          title: `${b.label}${recipe ? `: ${recipe.name}` : ''}`,
          description: 'From FuelUp. Any amount counts.',
          alarmMinutesBefore: settings.reminders.leadMinutes,
        });
      }
    }
    if (settings.movement.enabled && settings.movement.includeInCalendar) {
      for (const d of rangeDays(today, Number(icsDays))) {
        for (const m of movementPlan(settings, resolveDay(settings, d, store.overrideMap[d]))) {
          const r = ROUTINE_MAP[m.routineId];
          events.push({ uid: `${d}-mv-${m.slot}@fuelup`, date: calendarDateFor(d, m.time, settings.dayStartHour), time: m.time, durationMin: Math.max(5, routineMinutes(r)), title: `Move: ${r.name} (${routineMinutes(r)} min)`, description: 'Gentle routine from FuelUp. Skip it if you are not up to it.', alarmMinutesBefore: settings.reminders.leadMinutes });
        }
      }
    }
    const r = await shareOrDownload(`fuelup-schedule-${today}.ics`, buildIcs(events), 'text/calendar');
    if (r === 'downloaded') toast('Calendar file downloaded. Open it to add the events.');
  }

  async function toggleReminders(on: boolean) {
    if (on && support.notifications && support.permission === 'default') {
      await requestNotificationPermission();
      setSupport(reminderSupport());
    }
    await store.updateSettings((s) => ({ ...s, reminders: { ...s.reminders, enabled: on } }));
  }

  const latest = latestWeight(data.weights);
  const schedule = settings.mode === 'schedule';

  return (
    <div>
      <ScreenHeader title="Settings" onBack={() => goBack('today')} />

      <SectionTitle>How you use FuelUp</SectionTitle>
      <Card>
        <Segmented
          label="App mode"
          value={settings.mode}
          onChange={(v) => { void store.updateSettings({ mode: v }); toast(v === 'track' ? 'Switched to just tracking.' : 'Eating schedule turned on.'); }}
          options={[{ value: 'track', label: 'Just track' }, { value: 'schedule', label: 'Eating schedule' }]}
        />
        <p className="mt-2 text-sm text-muted">
          {schedule
            ? 'Planned eating times around your shifts, a weekly meal plan and grocery list built from it. Switch back to “Just track” anytime — nothing is lost.'
            : 'Log what you eat, see calories and how often you eat, and follow your weight toward your goal. Turn on the eating schedule if you want planned eating times and a meal plan.'}
        </p>
        {schedule && <Button size="sm" variant="ghost" icon="plan" className="mt-2" onClick={() => navigate('settings/schedule')}>Set up shifts and eating times</Button>}
      </Card>

      <SectionTitle>Profile</SectionTitle>
      <Card className="space-y-4">
        <Field label="Name"><TextInput value={p.name} onChange={(e) => setProfile({ name: e.target.value })} placeholder="Optional" /></Field>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Age"><NumberInput value={p.age} onChange={(v) => setProfile({ age: v })} min={10} max={100} ariaLabel="Age" /></Field>
          <Field label="Height"><NumberInput value={p.heightIn} onChange={(v) => setProfile({ heightIn: v })} min={36} max={96} suffix="in" ariaLabel="Height in inches" /></Field>
          <Field label="Start weight"><NumberInput value={p.startWeightLb} onChange={(v) => setProfile({ startWeightLb: v })} min={50} max={500} suffix="lb" ariaLabel="Starting weight" /></Field>
        </div>
        <Field label="Goal weight (optional, no deadline)" hint="Ideally the goal you and your care team agreed on.">
          <NumberInput value={p.goalWeightLb ?? null} onChange={(v) => setProfile({ goalWeightLb: v })} min={50} max={500} suffix="lb" placeholder="Not set" ariaLabel="Goal weight" />
        </Field>
        <div>
          <div className="mb-1 text-[13px] font-medium text-muted">Weight milestones (optional, no deadlines)</div>
          <div className="mb-2 flex flex-wrap gap-1.5">
            {[...p.milestones].sort((a, b) => a - b).map((m) => (
              <button key={m} type="button" onClick={() => setProfile({ milestones: p.milestones.filter((x) => x !== m) })} className="inline-flex min-h-9 items-center gap-1 rounded-full bg-accent-soft px-3 text-sm font-semibold text-accent-ink" aria-label={`Remove ${m} lb milestone`}>
                {m} lb <Icon name="x" size={14} />
              </button>
            ))}
            {!p.milestones.length && <span className="text-sm text-faint">None</span>}
          </div>
          <div className="flex gap-2">
            <div className="w-32"><NumberInput value={milestone} onChange={setMilestone} min={50} max={400} suffix="lb" ariaLabel="New milestone" /></div>
            <Button disabled={!milestone || p.milestones.includes(milestone)} onClick={() => { setProfile({ milestones: [...p.milestones, milestone!] }); setMilestone(null); }}>Add</Button>
          </div>
        </div>
      </Card>

      <SectionTitle id="targets">Targets from your care team</SectionTitle>
      <Card className="space-y-4" id="targets-card">
        <p className="text-sm text-muted">
          Enter the daily target your doctor or dietitian gave you. FuelUp never sets or raises this on its own — when your plan changes, update it here.
        </p>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Daily calories"><NumberInput value={cal} onChange={setCal} min={500} max={6000} suffix="kcal" placeholder="Not set" ariaLabel="Daily calorie target" /></Field>
          <Field label="Daily protein"><NumberInput value={protein} onChange={setProtein} min={0} max={400} suffix="g" placeholder="Not set" ariaLabel="Daily protein target" /></Field>
        </div>
        <Field label="Who set it / notes"><TextInput value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Dr. Lee, Dec 10 — recheck in 2 weeks" /></Field>
        <div className="flex gap-2">
          <Button variant="primary" disabled={!targetDirty} onClick={saveTargets}>Save target</Button>
          {(settings.calorieTarget || settings.proteinTarget) && <Button variant="ghost" onClick={() => { setCal(null); setProtein(null); }}>Clear</Button>}
        </div>
        {settings.targetHistory.length > 0 && (
          <div>
            <div className="mb-1 text-[13px] font-semibold uppercase tracking-wide text-muted">History</div>
            <ul className="tabular space-y-1 text-sm text-muted">
              {[...settings.targetHistory].reverse().slice(0, 8).map((h, i) => (
                <li key={i}>{formatDate(h.date, { year: true })}: {h.calories ? `${h.calories} kcal` : 'no calorie target'}{h.protein ? `, ${h.protein} g protein` : ''}{h.note ? ` — ${h.note}` : ''}</li>
              ))}
            </ul>
          </div>
        )}
      </Card>

      {schedule && <SectionTitle>Schedule</SectionTitle>}
      {schedule && <Card className="!py-1">
        <button type="button" className="flex min-h-14 w-full items-center gap-3 text-left" onClick={() => navigate('settings/schedule')}>
          <Icon name="plan" className="text-accent" />
          <span className="flex-1"><span className="block font-medium">Shifts, pattern and eating times</span><span className="block text-sm text-muted">Alternating weekends, day changes, block times</span></span>
          <Icon name="right" size={18} className="text-faint" />
        </button>
      </Card>}

      <SectionTitle>Reminders</SectionTitle>
      <Card>
        <Toggle checked={settings.reminders.enabled} onChange={toggleReminders} label={schedule ? 'Remind me at eating times' : 'Remind me when I go a while without eating'} description={schedule ? 'Gentle nudges at each block while FuelUp is open.' : 'A gentle nudge while FuelUp is open, during your waking hours.'} />
        {!schedule && (
          <div className="space-y-3">
            <Field label="Nudge me after">
              <select value={settings.reminders.gapHours} onChange={(e) => store.updateSettings((s) => ({ ...s, reminders: { ...s.reminders, gapHours: Number(e.target.value) } }))} className={inputClass} aria-label="Nudge me after">
                <option value={0}>Never (no nudges)</option>
                {[2, 2.5, 3, 4, 5].map((h) => <option key={h} value={h}>{h} hours without eating</option>)}
              </select>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="I usually wake up"><input type="time" value={settings.shifts.off.wake ?? ''} onChange={(e) => e.target.value && store.updateSettings((s) => ({ ...s, shifts: { ...s.shifts, off: { ...s.shifts.off, wake: e.target.value } } }))} className={inputClass} aria-label="Usual wake time" /></Field>
              <Field label="I usually go to bed"><input type="time" value={settings.shifts.off.bed ?? ''} onChange={(e) => e.target.value && store.updateSettings((s) => ({ ...s, shifts: { ...s.shifts, off: { ...s.shifts.off, bed: e.target.value } } }))} className={inputClass} aria-label="Usual bedtime" /></Field>
            </div>
            <p className="text-xs text-faint">The “it's been a while” card on Today also follows these settings, even with notifications off.</p>
          </div>
        )}
        {schedule && <Field label="Remind me">
          <select value={settings.reminders.leadMinutes} onChange={(e) => store.updateSettings((s) => ({ ...s, reminders: { ...s.reminders, leadMinutes: Number(e.target.value) } }))} className={inputClass}>
            <option value={0}>At the block time</option>
            <option value={5}>5 minutes before</option>
            <option value={10}>10 minutes before</option>
            <option value={15}>15 minutes before</option>
          </select>
        </Field>}
        <div className="mt-3 rounded-xl bg-raised px-3 py-3 text-sm">
          <div className="mb-1 flex flex-wrap items-center gap-2 font-semibold">
            Notifications on this device:
            <Chip tone={support.permission === 'granted' ? 'accent' : support.permission === 'denied' ? 'caution' : 'neutral'}>
              {support.permission === 'unsupported' ? 'not available' : support.permission === 'default' ? 'not asked yet' : support.permission}
            </Chip>
          </div>
          <ul className="list-disc space-y-1 pl-5 text-muted">
            <li>Without a server, web apps can only send reminders <strong>while the app is open</strong> (or briefly in the background). FuelUp also shows an in-app banner.</li>
            {support.ios && !support.standalone && <li><strong>iPhone:</strong> notifications only work after adding FuelUp to your Home Screen (Share → Add to Home Screen) on iOS 16.4 or later.</li>}
            {support.ios && schedule && <li>For reminders that arrive even when FuelUp is closed, use the <strong>calendar export</strong> below — the Calendar app handles the alerts.</li>}
            {support.permission === 'denied' && <li>Notifications are blocked. Turn them on in your device or browser settings for this site.</li>}
          </ul>
          <div className="mt-2 flex flex-wrap gap-2">
            {support.notifications && support.permission === 'default' && <Button size="sm" onClick={async () => { await requestNotificationPermission(); setSupport(reminderSupport()); }}>Allow notifications</Button>}
            {support.permission === 'granted' && <Button size="sm" onClick={async () => { const ok = await showNotification('FuelUp', 'Reminders are working.', 'test'); toast(ok ? 'Test notification sent.' : 'Could not show a notification.'); }}>Send a test</Button>}
          </div>
        </div>
        {schedule && <div className="mt-4">
          <div className="mb-1 font-semibold">Add eating times to your calendar</div>
          <p className="mb-2 text-sm text-muted">Creates one event per eating block with an alert, including planned meals{settings.movement.includeInCalendar ? ', plus movement routines' : ''}. Re-export after your schedule changes.</p>
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-56"><Segmented size="sm" label="Days to export" value={icsDays} onChange={setIcsDays} options={[{ value: '14', label: '2 weeks' }, { value: '28', label: '4 weeks' }]} /></div>
            <Button icon="download" onClick={exportCalendar}>Export calendar (.ics)</Button>
          </div>
        </div>}
      </Card>

      <SectionTitle>Appearance</SectionTitle>
      <Card>
        <Segmented label="Theme" value={settings.theme} onChange={(v) => store.updateSettings({ theme: v })} options={[{ value: 'system', label: 'Automatic' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} />
        <p className="mt-2 text-xs text-faint">Animations are reduced automatically when your device's Reduce Motion setting is on.</p>
      </Card>

      <SectionTitle>Your data</SectionTitle>
      <Card className="space-y-3">
        <p className="text-sm text-muted">Everything is stored only on this device, in this browser. Export a backup regularly — clearing browser data or deleting the app removes it.</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" icon="download" onClick={exportData}>Export backup</Button>
          <Button icon="upload" onClick={() => fileRef.current?.click()}>Import backup</Button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} data-testid="import-input" />
        </div>
        <div className="tabular text-xs text-faint">
          {data.logs.length} food logs · {data.weights.length} weights · {data.journal.length} check-ins · {data.recipes.length} custom recipes
        </div>
        <Button variant="danger" icon="trash" onClick={() => setConfirmReset(true)}>Erase all data…</Button>
      </Card>

      <SectionTitle>About</SectionTitle>
      <SafetyNotice profile={p} weightLb={latest?.weightLb ?? p.startWeightLb} />
      <p className="mt-3 px-1 text-xs text-faint">FuelUp {__APP_VERSION__}. Nutrition values are estimates based on typical ingredients. No account, no tracking, no ads.</p>

      <ConfirmSheet
        open={pending !== null}
        onClose={() => setPending(null)}
        title="Replace your data with this backup?"
        body={
          pending && (
            <>
              <p>Backup from {pending.backup.exportedAt ? new Date(pending.backup.exportedAt).toLocaleString() : 'an unknown date'} with {pending.counts.logs} food logs, {pending.counts.weights} weights, {pending.counts.journal} check-ins and {pending.counts.plan} planned meals.</p>
              <p className="mt-2">Everything currently in FuelUp on this device will be replaced. Consider exporting a backup first.</p>
            </>
          )
        }
        confirmLabel="Replace data"
        danger
        onConfirm={async () => { if (pending) { await store.replaceAll(pending.backup.data); toast('Backup restored.'); } }}
      />
      <ConfirmSheet
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="Erase all data?"
        body="This deletes every log, weight, check-in, plan and preference on this device and starts over. It cannot be undone unless you have a backup."
        confirmLabel="Erase everything"
        danger
        onConfirm={async () => { await store.resetAll(); navigate('today'); }}
      />
    </div>
  );
}
