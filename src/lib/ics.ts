import type { DateKey } from '../types';
import { parseTime } from './dates';

export interface IcsEvent {
  uid: string;
  date: DateKey;
  time: string; // HH:MM local
  durationMin: number;
  title: string;
  description?: string;
  alarmMinutesBefore: number | null;
}

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\;');

/** Fold lines to 75 octets as RFC 5545 requires (approximated by characters). */
function fold(line: string): string {
  if (line.length <= 75) return line;
  const parts: string[] = [];
  for (let i = 0; i < line.length; i += i === 0 ? 75 : 74) parts.push(line.slice(i, i + (i === 0 ? 75 : 74)));
  return parts.join('\r\n ');
}

function stamp(date: DateKey, minutes: number): string {
  const [y, m, d] = date.split('-');
  const h = String(Math.floor(minutes / 60)).padStart(2, '0');
  const mi = String(minutes % 60).padStart(2, '0');
  return `${y}${m}${d}T${h}${mi}00`;
}

/**
 * Calendar file with one event per eating block. Times are "floating" (no time zone), so
 * they appear at the same clock time wherever the phone is.
 */
export function buildIcs(events: IcsEvent[], now = new Date()): string {
  const dtstamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//FuelUp//Eating schedule//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:FuelUp eating schedule'];
  for (const e of events) {
    const start = parseTime(e.time);
    const end = Math.min(start + e.durationMin, 23 * 60 + 59);
    lines.push('BEGIN:VEVENT', `UID:${e.uid}`, `DTSTAMP:${dtstamp}`, `DTSTART:${stamp(e.date, start)}`, `DTEND:${stamp(e.date, end)}`, `SUMMARY:${esc(e.title)}`);
    if (e.description) lines.push(`DESCRIPTION:${esc(e.description)}`);
    if (e.alarmMinutesBefore !== null) {
      lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(e.title)}`, `TRIGGER:-PT${Math.max(0, Math.round(e.alarmMinutesBefore))}M`, 'END:VALARM');
    }
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}
