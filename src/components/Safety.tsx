import { Icon } from './Icon';
import type { Profile } from '../types';

export function bmi(profile: Profile, weightLb: number | null): number | null {
  if (!profile.heightIn || !weightLb) return null;
  return (703 * weightLb) / (profile.heightIn * profile.heightIn);
}

/** Concise medical safety notice. Shown at onboarding and available from Settings. */
export function SafetyNotice({ profile, weightLb, compact }: { profile: Profile; weightLb: number | null; compact?: boolean }) {
  const b = bmi(profile, weightLb);
  return (
    <div className="rounded-2xl bg-amber-soft p-4 text-[14px] leading-relaxed text-ink">
      <div className="mb-1 flex items-center gap-2 font-semibold text-amber">
        <Icon name="info" size={18} />
        Medical safety
      </div>
      <p>
        FuelUp helps you organize meals. It is not medical care and does not diagnose anything.
        {b !== null && b < 18.5 && (
          <> Your current BMI is about <strong>{b.toFixed(1)}</strong>, which is in a range where a doctor should be involved.</>
        )}
      </p>
      {!compact && (
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>
            Increasing intake after a period of low eating can cause <strong>refeeding syndrome</strong>, a serious shift in body salts. Raise intake with a doctor or registered dietitian who can monitor you.
          </li>
          <li>Your calorie target stays blank until you enter one from your care team. FuelUp never raises it on its own.</li>
          <li>
            Get urgent care for chest pain, a racing or irregular heartbeat, fainting, confusion, severe weakness, or swelling in your legs.
          </li>
        </ul>
      )}
    </div>
  );
}
