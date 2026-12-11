import { useState } from 'react';
import { useStore } from '../state/store';
import { useActions } from '../state/actions';
import { Button, Card, Field, NumberInput, Segmented, TextInput, Toggle, cx } from '../components/ui';
import { SafetyNotice } from '../components/Safety';
import { PatternSetup, ShiftFields, type PatternChoice } from '../components/ScheduleEditors';
import { anchorFor, blocksFromTimes, buildCycle, defaultShifts, suggestBlockTimes, suggestDayStartHour } from '../data/defaults';
import { foodDayKey } from '../lib/dates';
import type { Settings, ShiftDefinition, ShiftType } from '../types';
import { Logo } from '../App';

/**
 * Eating times for a shift: keep the hand-tuned defaults when the user kept the default hours,
 * otherwise spread six blocks across their waking day.
 */
export function withEatingTimes(def: ShiftDefinition): ShiftDefinition {
  const d = defaultShifts()[def.type];
  const unchanged = def.start === d.start && def.end === d.end && def.wake === d.wake && def.bed === d.bed;
  if (unchanged || !def.wake || !def.bed) return def;
  return { ...def, blocks: blocksFromTimes(suggestBlockTimes(def.wake, def.bed), def.blocks) };
}

/** Four short steps: welcome + safety, about you, your shifts, your pattern. */
export default function Onboarding() {
  const store = useStore();
  const actions = useActions();
  const s = store.settings;
  const [step, setStep] = useState(0);
  const [name, setName] = useState(s.profile.name);
  const [age, setAge] = useState<number | null>(s.profile.age);
  const [feet, setFeet] = useState<number | null>(s.profile.heightIn ? Math.floor(s.profile.heightIn / 12) : null);
  const [inches, setInches] = useState<number | null>(s.profile.heightIn ? s.profile.heightIn % 12 : null);
  const [weight, setWeight] = useState<number | null>(s.profile.startWeightLb);
  const [ack, setAck] = useState(false);
  const [milestoneText, setMilestoneText] = useState(s.profile.milestones.join(', '));
  const [works, setWorks] = useState<'yes' | 'no'>('yes');
  // The second shift slot starts switched off; one tap turns it on.
  const [shifts, setShifts] = useState<Record<ShiftType, ShiftDefinition>>({ ...s.shifts, evening: { ...s.shifts.evening, enabled: false } });
  const [pattern, setPattern] = useState<PatternChoice>({ preset: s.pattern.preset ?? 'weekends', cycle: s.pattern.cycle, anchorDate: s.pattern.anchorDate });
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<'track' | 'schedule'>('track');
  const [goal, setGoal] = useState<number | null>(s.profile.goalWeightLb ?? null);
  const setShift = (t: ShiftType, patch: Partial<ShiftDefinition>) => setShifts((x) => ({ ...x, [t]: { ...x[t], ...patch } }));
  // Draft settings so the pattern grid shows the names and hours entered on the previous step.
  const draft: Settings = { ...s, shifts };
  const today0 = foodDayKey(new Date(), s.dayStartHour);

  const heightIn = feet !== null ? feet * 12 + (inches ?? 0) : null;
  const milestones = Array.from(new Set(milestoneText.split(/[,\s]+/).map(Number).filter((n) => n >= 50 && n <= 500))).sort((a, b) => a - b);
  const profile = { ...s.profile, name, age, heightIn, startWeightLb: weight, milestones, goalWeightLb: goal };

  async function finish() {
    setBusy(true);
    const working = mode === 'schedule' && works === 'yes';
    const finalShifts: Record<ShiftType, ShiftDefinition> = {
      morning: withEatingTimes({ ...shifts.morning, enabled: working, label: shifts.morning.label.trim() || 'Shift 1' }),
      evening: withEatingTimes({ ...shifts.evening, enabled: working && shifts.evening.enabled, label: shifts.evening.label.trim() || 'Shift 2' }),
      off: withEatingTimes({ ...shifts.off, enabled: true }),
    };
    const dayStartHour = suggestDayStartHour(finalShifts);
    const today = foodDayKey(new Date(), dayStartHour);
    const finalPattern = working ? pattern : { preset: 'none' as const, cycle: buildCycle('none'), anchorDate: anchorFor(today, 0) };
    // A cycle may still mention the second shift after it was switched off.
    const cycle = finalPattern.cycle.map((t) => (finalShifts[t].enabled ? t : t === 'off' ? 'off' : 'morning'));
    await store.updateSettings((cur) => ({
      ...cur,
      onboarded: true,
      safetyAcknowledgedAt: new Date().toISOString(),
      profile,
      mode,
      shifts: mode === 'schedule' ? finalShifts : { ...cur.shifts, off: { ...cur.shifts.off, wake: shifts.off.wake, bed: shifts.off.bed } },
      dayStartHour,
      pattern: mode === 'schedule' ? { anchorDate: finalPattern.anchorDate, cycle, preset: finalPattern.preset } : cur.pattern,
    }));
    if (weight) await actions.addWeight(today, weight, 'Starting weight');
    // Today's screen generates the first week's plan using the new settings.
  }

  // Not working → no pattern step.
  // Tracking: welcome, about you, how to use. Schedule adds shifts (+ pattern when working).
  const lastStep = mode === 'track' ? 2 : works === 'yes' ? 4 : 3;
  const steps = [
    <div key="0">
      <div className="mb-6 flex items-center gap-3">
        <Logo size={44} />
        <h1 className="font-display text-3xl font-bold tracking-tight">FuelUp</h1>
      </div>
      <p className="mb-2 text-lg font-medium">A calm, personal eating schedule.</p>
      <p className="mb-5 text-muted">
        FuelUp plans six small eating times around your shifts, suggests foods you already like, and makes it easy to log whatever you actually eat — even a few bites. No streaks, no scolding.
      </p>
      <SafetyNotice profile={profile} weightLb={weight} />
      <label className="mt-4 flex min-h-12 cursor-pointer items-start gap-3">
        <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} className="mt-1 h-5 w-5 accent-[var(--c-accent)]" />
        <span className="text-[15px]">I understand FuelUp is not medical advice, and I'll check calorie targets with my care team.</span>
      </label>
    </div>,
    <div key="1" className="space-y-4">
      <h2 className="text-2xl font-bold">About you</h2>
      <p className="text-muted">Everything you enter stays on this device. All fields are optional.</p>
      <Field label="Name (optional)">
        <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="What should FuelUp call you?" autoComplete="given-name" />
      </Field>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Age"><NumberInput value={age} onChange={setAge} min={10} max={100} ariaLabel="Age" /></Field>
        <Field label="Height"><NumberInput value={feet} onChange={setFeet} min={3} max={8} suffix="ft" ariaLabel="Height feet" /></Field>
        <Field label={'\u00a0'}><NumberInput value={inches} onChange={setInches} min={0} max={11} suffix="in" ariaLabel="Height inches" /></Field>
      </div>
      <Field label="Current weight" hint="Saved as your first weight entry.">
        <NumberInput value={weight} onChange={setWeight} min={50} max={500} step={0.1} suffix="lb" ariaLabel="Current weight" />
      </Field>
      <Field label="Goal weight (optional)" hint="Ideally one you've agreed on with your care team. No deadline.">
        <NumberInput value={goal} onChange={setGoal} min={50} max={500} step={0.5} suffix="lb" placeholder="Not set" ariaLabel="Goal weight" />
      </Field>
      <Field label="Weight milestones (optional)" hint="Separate with commas, e.g. the steps your care team suggested. No deadlines. Editable later in Settings.">
        <TextInput value={milestoneText} onChange={(e) => setMilestoneText(e.target.value)} inputMode="decimal" placeholder="e.g. 110, 115, 120" aria-label="Weight milestones" />
      </Field>
    </div>,
    <div key="mode" className="space-y-4">
      <h2 className="text-2xl font-bold">How do you want to use FuelUp?</h2>
      <div role="radiogroup" aria-label="How to use FuelUp" className="space-y-2">
        {([
          ['track', 'Just track what I eat', 'Log food in plain words, see calories and how often you eat, and follow your weight toward your goal. Recommended.'],
          ['schedule', 'Plan around my schedule', 'Planned eating times around your shifts, a weekly meal plan and a grocery list.'],
        ] as const).map(([v, label, help]) => (
          <label key={v} className={cx('flex cursor-pointer items-start gap-3 rounded-2xl px-4 py-3 ring-1 transition', mode === v ? 'bg-accent-soft ring-accent' : 'bg-surface ring-line/70')}>
            <input type="radio" name="mode" checked={mode === v} onChange={() => setMode(v)} className="mt-1 h-5 w-5 accent-[var(--c-accent)]" />
            <span>
              <span className="block font-semibold">{label}</span>
              <span className="block text-sm text-muted">{help}</span>
            </span>
          </label>
        ))}
      </div>
      {mode === 'track' && (
        <Card>
          <div className="mb-1 font-semibold">Your usual day (optional)</div>
          <p className="mb-3 text-sm text-muted">Used only for gentle “it's been a while” nudges, never during your sleep.</p>
          <ShiftFields def={shifts.off} onChange={(p) => setShift('off', p)} />
        </Card>
      )}
      <p className="text-sm text-muted">You can switch anytime in Settings. Your daily calorie target stays blank until your doctor or dietitian gives you one — add it under Settings → Targets.</p>
    </div>,
    <div key="2" className="space-y-4">
      <h2 className="text-2xl font-bold">Your shifts</h2>
      <p className="text-muted">Eating times are worked out from your hours. You can fine-tune any of it later in Schedule.</p>
      <Field label="Do you work shifts or a job right now?">
        <Segmented label="Working" value={works} onChange={setWorks} options={[{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'Not right now' }]} />
      </Field>
      {works === 'yes' && (
        <>
          <Card>
            <ShiftFields def={shifts.morning} onChange={(p) => setShift('morning', p)} nameLabel="Your usual shift" />
          </Card>
          <Card className="!py-1">
            <Toggle checked={shifts.evening.enabled} onChange={(v) => setShift('evening', { enabled: v })} label="I also work a second kind of shift" description="e.g. mornings some days and evenings or nights on others." />
            {shifts.evening.enabled && (
              <div className="pb-3">
                <ShiftFields def={shifts.evening} onChange={(p) => setShift('evening', p)} nameLabel="Second shift" />
              </div>
            )}
          </Card>
        </>
      )}
      <Card>
        <div className="mb-2 font-semibold">{works === 'yes' ? 'Days off' : 'A typical day'}</div>
        <ShiftFields def={shifts.off} onChange={(p) => setShift('off', p)} />
      </Card>
    </div>,
    <div key="3" className="space-y-4">
      <h2 className="text-2xl font-bold">Your work pattern</h2>
      <p className="text-muted">Pick the closest match, then tap any day to adjust it. One-off changes can be made on the calendar later.</p>
      <PatternSetup settings={draft} today={today0} initial={pattern} onChange={setPattern} />
      <p className="text-sm text-muted">Your calorie target is left blank. When your doctor or dietitian gives you one, add it under Settings → Targets.</p>
    </div>,
  ];

  return (
    <div className="pt-safe mx-auto flex min-h-dvh max-w-lg flex-col px-5 pb-8">
      <div className="mt-6 flex gap-1.5" aria-label={`Step ${step + 1} of ${lastStep + 1}`}>
        {Array.from({ length: lastStep + 1 }, (_, i) => i).map((i) => (
          <span key={i} className={cx('h-1.5 flex-1 rounded-full', i <= step ? 'bg-accent' : 'bg-line')} />
        ))}
      </div>
      <div className="flex-1 py-8">{steps[step]}</div>
      <div className="pb-safe flex gap-2">
        {step > 0 && <Button size="lg" onClick={() => setStep(step - 1)}>Back</Button>}
        {step < lastStep ? (
          <Button size="lg" variant="primary" block disabled={step === 0 && !ack} onClick={() => setStep(step + 1)}>
            Continue
          </Button>
        ) : (
          <Button size="lg" variant="primary" block disabled={busy} onClick={finish}>
            Start using FuelUp
          </Button>
        )}
      </div>
    </div>
  );
}
