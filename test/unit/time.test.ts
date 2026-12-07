import { describe, expect, it } from 'vitest';
import {
  fixedClock,
  formatDate,
  formatDay,
  formatTime,
  isLocalDate,
  isLocalTime,
  localDate,
  localTime,
} from '../../src/time/time.ts';

describe('dates as Dialed says them', () => {
  const today = '2026-12-06';

  it('names recent days, then gives the date', () => {
    expect(formatDay('2026-12-06', today)).toBe('Today');
    expect(formatDay('2026-12-05', today)).toBe('Yesterday');
    expect(formatDay('2026-12-04', today)).toBe('Friday');
    expect(formatDay('2026-11-30', today)).toBe('Monday');
    expect(formatDay('2026-11-29', today)).toBe('Nov 29');
    expect(formatDay('2025-12-06', today)).toBe('Dec 6, 2025');
    expect(formatDay('2026-12-06', today, { lower: true })).toBe('today');
  });

  it('writes month first, with the year only when it differs', () => {
    expect(formatDate('2026-12-06', today)).toBe('Dec 6');
    expect(formatDate('2025-01-02', today)).toBe('Jan 2, 2025');
  });

  it('uses the 12-hour clock', () => {
    expect(formatTime('15:10')).toBe('3:10 PM');
    expect(formatTime('00:05')).toBe('12:05 AM');
    expect(formatTime('12:00')).toBe('12:00 PM');
  });

  it('reads the date and time where the person is', () => {
    const clock = fixedClock('2026-12-07T02:30:00Z');
    expect(localDate(clock, 'America/New_York')).toBe('2026-12-06');
    expect(localTime(clock, 'America/New_York')).toBe('21:30');
    expect(localDate(clock, 'UTC')).toBe('2026-12-07');
  });

  it('checks dates and times strictly', () => {
    expect(isLocalDate('2026-02-30')).toBe(false);
    expect(isLocalDate('2026-02-28')).toBe(true);
    expect(isLocalTime('24:00')).toBe(false);
    expect(isLocalTime('07:30')).toBe(true);
  });
});
