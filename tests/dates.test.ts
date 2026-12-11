import { describe, expect, it } from 'vitest';
import { addDays, daysBetween, foodDayKey, formatTime, startOfWeek, weekdayIndex, minutesIntoDay } from '../src/lib/dates';

describe('dates', () => {
  it('adds days across month/year boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
  });
  it('is stable across DST transitions', () => {
    // US spring-forward 2027-03-14, fall-back 2027-11-07
    expect(addDays('2027-03-13', 1)).toBe('2027-03-14');
    expect(addDays('2027-03-14', 1)).toBe('2027-03-15');
    expect(addDays('2027-11-06', 2)).toBe('2027-11-08');
    expect(daysBetween('2027-03-10', '2027-03-20')).toBe(10);
    expect(daysBetween('2027-11-01', '2027-11-10')).toBe(9);
  });
  it('computes weekday and start of week (Monday)', () => {
    expect(weekdayIndex('2026-12-14')).toBe(0); // Monday
    expect(weekdayIndex('2026-12-13')).toBe(6); // Sunday
    expect(startOfWeek('2026-12-13')).toBe('2026-12-07');
    expect(startOfWeek('2026-12-14')).toBe('2026-12-14');
  });
  it('counts late-night food toward the previous day', () => {
    expect(foodDayKey(new Date(2026, 11, 12, 1, 30), 3)).toBe('2026-12-11');
    expect(foodDayKey(new Date(2026, 11, 12, 3, 0), 3)).toBe('2026-12-12');
    expect(foodDayKey(new Date(2026, 11, 12, 1, 30), 0)).toBe('2026-12-12');
    expect(foodDayKey(new Date(2027, 0, 1, 0, 30), 3)).toBe('2026-12-31');
  });
  it('minutes into a food day continue past midnight', () => {
    expect(minutesIntoDay(new Date(2026, 11, 12, 1, 0), '2026-12-11')).toBe(1440 + 60);
  });
  it('formats 12-hour times', () => {
    expect(formatTime('05:30')).toBe('5:30 AM');
    expect(formatTime('12:00')).toBe('12:00 PM');
    expect(formatTime('00:15')).toBe('12:15 AM');
    expect(formatTime('21:30')).toBe('9:30 PM');
  });
});
