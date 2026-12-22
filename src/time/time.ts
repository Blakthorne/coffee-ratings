// The only place in the app that reads the clock or does date arithmetic. Everything
// else asks this module, so tests can fix the time and the guard script can forbid
// `new Date(` everywhere outside src/time/.
import { Temporal } from 'temporal-polyfill';

export type Clock = { now(): Temporal.Instant };

export const systemClock: Clock = { now: () => Temporal.Now.instant() };

/** A clock stuck at one moment, for tests. */
export function fixedClock(iso: string): Clock {
  const instant = Temporal.Instant.from(iso);
  return { now: () => instant };
}

/** An instant as stored in the database: 2026-12-06T20:15:00.000Z. */
export function instantString(instant: Temporal.Instant): string {
  return instant.toString({ fractionalSecondDigits: 3 });
}

export function nowString(clock: Clock): string {
  return instantString(clock.now());
}

export function instantPlusDays(clock: Clock, days: number): string {
  return instantString(clock.now().add({ hours: days * 24 }));
}

/** Minutes from now; a negative number is that long ago. */
export function instantPlusMinutes(clock: Clock, minutes: number): string {
  return instantString(clock.now().add({ minutes }));
}

export function isBefore(a: string, b: string): boolean {
  return Temporal.Instant.compare(Temporal.Instant.from(a), Temporal.Instant.from(b)) < 0;
}

export function hoursSince(clock: Clock, iso: string): number {
  return clock.now().since(Temporal.Instant.from(iso)).total('hours');
}

/** Whole minutes left until an instant, rounded up; 0 once it has passed. */
export function minutesUntil(clock: Clock, iso: string): number {
  return Math.max(0, Math.ceil(Temporal.Instant.from(iso).since(clock.now()).total('minutes')));
}

export function isTimeZone(tz: string): boolean {
  try {
    Temporal.Now.zonedDateTimeISO(tz);
    return true;
  } catch {
    return false;
  }
}

/** Today's date where the person is: 2026-12-06. */
export function localDate(clock: Clock, timeZone: string): string {
  return clock.now().toZonedDateTimeISO(timeZone).toPlainDate().toString();
}

/** The wall-clock time where the person is: 15:10. */
export function localTime(clock: Clock, timeZone: string): string {
  const t = clock.now().toZonedDateTimeISO(timeZone);
  return `${String(t.hour).padStart(2, '0')}:${String(t.minute).padStart(2, '0')}`;
}

export function isLocalDate(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  try {
    return Temporal.PlainDate.from(text, { overflow: 'reject' }).toString() === text;
  } catch {
    return false;
  }
}

export function isLocalTime(text: string): boolean {
  const m = /^(\d{2}):(\d{2})$/.exec(text);
  return !!m && Number(m[1]) < 24 && Number(m[2]) < 60;
}

export function addDays(date: string, days: number): string {
  return Temporal.PlainDate.from(date).add({ days }).toString();
}

export function daysBetween(from: string, to: string): number {
  return Temporal.PlainDate.from(from).until(Temporal.PlainDate.from(to), { largestUnit: 'days' }).days;
}

/** The date and hour in UTC of a moment given in milliseconds, as the hourly timer gives it. */
export function utcMoment(epochMs: number): { date: string; hour: number } {
  const t = Temporal.Instant.fromEpochMilliseconds(epochMs).toZonedDateTimeISO('UTC');
  return { date: t.toPlainDate().toString(), hour: t.hour };
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** Month first, with the year only when it is not this year: Dec 6, or Dec 6, 2025. */
export function formatDate(date: string, today: string): string {
  const d = Temporal.PlainDate.from(date);
  const label = `${MONTHS[d.month - 1]} ${d.day}`;
  return d.year === Temporal.PlainDate.from(today).year ? label : `${label}, ${d.year}`;
}

/**
 * A recent day by name: Today, Yesterday, then the weekday for the six days before,
 * then the date. `lower` is for the middle of a sentence ("Opened today").
 */
export function formatDay(date: string, today: string, opts: { lower?: boolean } = {}): string {
  const ago = daysBetween(date, today);
  let word: string | null = null;
  if (ago === 0) word = 'Today';
  else if (ago === 1) word = 'Yesterday';
  else if (ago > 1 && ago <= 6) word = WEEKDAYS[Temporal.PlainDate.from(date).dayOfWeek - 1] ?? null;
  if (word === null) return formatDate(date, today);
  return opts.lower && (ago === 0 || ago === 1) ? word.toLowerCase() : word;
}

/** The 12-hour clock: 15:10 becomes 3:10 PM. */
export function formatTime(time: string): string {
  const [h = 0, m = 0] = time.split(':').map(Number);
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

/** An instant as the date and wall-clock time where the person is. */
export function instantToLocal(iso: string, timeZone: string): { date: string; time: string } {
  const t = Temporal.Instant.from(iso).toZonedDateTimeISO(timeZone);
  return {
    date: t.toPlainDate().toString(),
    time: `${String(t.hour).padStart(2, '0')}:${String(t.minute).padStart(2, '0')}`,
  };
}

/** A filesystem-safe stamp for snapshot and export names: 20261206T201500Z. */
export function fileStamp(clock: Clock): string {
  return instantString(clock.now())
    .replace(/\.\d+Z$/, 'Z')
    .replace(/[-:]/g, '');
}
