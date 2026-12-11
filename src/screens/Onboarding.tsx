import { useState } from 'react';
import { useStore } from '../state/store';
import { useActions } from '../state/actions';
import { Button, Field, NumberInput, Segmented, TextInput, cx } from '../components/ui';
import { SafetyNotice } from '../components/Safety';
import { anchorFor, defaultCycle } from '../data/defaults';
import { foodDayKey } from '../lib/dates';
import type { ShiftType } from '../types';
import { Logo } from '../App';

/** Three short steps: welcome + safety, about you, work pattern. */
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
  const [workShift, setWorkShift] = useState<ShiftType>('morning');
  const [weekend, setWeekend] = useState<'yes' | 'no'>('no');
  const [busy, setBusy] = useState(false);

  const heightIn = feet !== null ? feet * 12 + (inches ?? 0) : null;
  const milestones = Array.from(new Set(milestoneText.split(/[,\s]+/).map(Number).filter((n) => n >= 50 && n <= 500))).sort((a, b) => a - b);
  const profile = { ...s.profile, name, age, heightIn, startWeightLb: weight, milestones };

  async function finish() {
    setBusy(true);
    const today = foodDayKey(new Date(), s.dayStartHour);
    await store.updateSettings((cur) => ({
      ...cur,
      onboarded: true,
      safetyAcknowledgedAt: new Date().toISOString(),
      profile,
      pattern: { anchorDate: anchorFor(today, weekend === 'yes'), cycle: defaultCycle(workShift) },
    }));
    if (weight) await actions.addWeight(today, weight, 'Starting weight');
    // Today's screen generates the first week's plan using the new settings.
  }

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
      <Field label="Weight milestones (optional)" hint="Separate with commas, e.g. the steps your care team suggested. No deadlines. Editable later in Settings.">
        <TextInput value={milestoneText} onChange={(e) => setMilestoneText(e.target.value)} inputMode="decimal" placeholder="e.g. 110, 115, 120" aria-label="Weight milestones" />
      </Field>
    </div>,
    <div key="2" className="space-y-5">
      <h2 className="text-2xl font-bold">Your work pattern</h2>
      <p className="text-muted">You work alternating weekends, with the Friday before and the Monday after off. You can fine-tune any day later.</p>
      <Field label="Usual shift on work days">
        <Segmented label="Usual shift" value={workShift} onChange={setWorkShift} options={[{ value: 'morning', label: 'Morning 6–2' }, { value: 'evening', label: 'Evening 11–7' }]} />
      </Field>
      <Field label="Are you working this weekend?">
        <Segmented label="Working this weekend" value={weekend} onChange={setWeekend} options={[{ value: 'no', label: 'No' }, { value: 'yes', label: 'Yes' }]} />
      </Field>
      <p className="text-sm text-muted">Your calorie target is left blank. When your doctor or dietitian gives you one, add it under Settings → Targets.</p>
    </div>,
  ];

  return (
    <div className="pt-safe mx-auto flex min-h-dvh max-w-lg flex-col px-5 pb-8">
      <div className="mt-6 flex gap-1.5" aria-label={`Step ${step + 1} of 3`}>
        {[0, 1, 2].map((i) => (
          <span key={i} className={cx('h-1.5 flex-1 rounded-full', i <= step ? 'bg-accent' : 'bg-line')} />
        ))}
      </div>
      <div className="flex-1 py-8">{steps[step]}</div>
      <div className="pb-safe flex gap-2">
        {step > 0 && <Button size="lg" onClick={() => setStep(step - 1)}>Back</Button>}
        {step < 2 ? (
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
