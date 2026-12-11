import { useEffect } from 'react';
import { useStore } from '../state/store';
import { useToday } from '../state/hooks';
import { enabledBlocks, resolveDay } from '../lib/schedule';
import { dayMinutes, minutesIntoDay, parseTime } from '../lib/dates';
import { formatDuration, lastAteAt } from '../lib/stats';
import { markFired, showNotification, wasFired } from '../lib/reminders';
import { planId } from '../lib/generator';
import { useToast } from './ui';
import { movementPlan, sessionForSlot } from '../lib/movement';
import { ROUTINE_MAP, routineMinutes } from '../data/routines';

/**
 * While the app is open, fires a gentle reminder at each eating block (minus the lead time).
 * Uses a system notification when permitted, and an in-app toast otherwise.
 */
export function ReminderRunner() {
  const store = useStore();
  const toast = useToast();
  const { now, today } = useToday();
  const { settings, overrideMap, data, recipeMap } = store;

  useEffect(() => {
    if (!settings.reminders.enabled) return;
    if (settings.mode !== 'schedule') {
      // Tracking mode: one gentle nudge after a long gap, during waking hours only.
      const gap = settings.reminders.gapHours;
      if (!gap) return;
      const last = lastAteAt(data.logs);
      const wake = parseTime(settings.shifts.off.wake ?? '08:00');
      const bed = parseTime(settings.shifts.off.bed ?? '22:00');
      const nowMin = now.getHours() * 60 + now.getMinutes();
      const awake = bed > wake ? nowMin >= wake + 60 && nowMin < bed - 30 : nowMin >= wake + 60 || nowMin < bed - 30;
      const since = last ? (now.getTime() - last.getTime()) / 60_000 : Infinity;
      if (!awake || since < gap * 60) return;
      const id = `${today}|gap-${last ? last.toISOString() : 'none'}`;
      if (wasFired(id)) return;
      markFired(id);
      const body = last ? `It's been ${formatDuration(since)} since you last ate. Something small counts.` : 'Nothing logged yet today. A drink or a snack counts.';
      void showNotification('FuelUp', body, id).then((shown) => {
        if (!shown || document.visibilityState === 'visible') toast(body);
      });
      return;
    }
    const day = resolveDay(settings, today, overrideMap[today]);
    const mins = minutesIntoDay(now, today);
    for (const b of enabledBlocks(day)) {
      const due = dayMinutes(b.time, settings.dayStartHour) - settings.reminders.leadMinutes;
      const id = `${today}|${b.id}`;
      // Fire if due within the last 10 minutes and not yet fired or already logged.
      if (mins >= due && mins - due <= 10 && !wasFired(id)) {
        markFired(id);
        if (data.logs.some((l) => l.date === today && l.blockId === b.id)) continue;
        const entry = data.plan.find((p) => p.id === planId(today, b.id));
        const name = entry?.recipeId ? recipeMap[entry.recipeId]?.name : null;
        const body = name ? `${name} — or anything that sounds okay.` : 'Time for something small.';
        void showNotification(`${b.label}`, body, id).then((shown) => {
          if (!shown || document.visibilityState === 'visible') toast(`${b.label}: ${body}`);
        });
      }
    }
    if (settings.movement.enabled && settings.movement.includeInCalendar) {
      for (const m of movementPlan(settings, day)) {
        const due = dayMinutes(m.time, settings.dayStartHour) - settings.reminders.leadMinutes;
        const id = `${today}|mv-${m.slot}`;
        if (mins >= due && mins - due <= 10 && !wasFired(id)) {
          markFired(id);
          if (sessionForSlot(data.movement, today, m.slot)) continue;
          const r = ROUTINE_MAP[m.routineId];
          const body = `${r.name}, about ${routineMinutes(r)} min. Skip it if you're not up to it.`;
          void showNotification('Time to move gently', body, id).then((shown) => {
            if (!shown || document.visibilityState === 'visible') toast(body);
          });
        }
      }
    }
  }, [now, today, settings, overrideMap, data.logs, data.plan, data.movement, recipeMap, toast]);

  return null;
}
