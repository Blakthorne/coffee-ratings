// Numbers as Dialed stores them: whole integers only. Weights are tenths of a gram (_dg),
// temperatures tenths of a degree Celsius (_dc), durations seconds (_s), money cents.
// Parsing accepts what people type on a phone ("18,5" and "18.5"); nothing here uses
// floating-point arithmetic on a stored value.

/** "18.5" or "18,5" at `decimals` places, as a whole number of the smallest unit. */
export function parseDecimal(text: string, decimals: number): number | null {
  const m = /^\s*(\d*)(?:[.,](\d*))?\s*$/.exec(text);
  if (!m || (m[1] === '' && !m[2])) return null;
  const whole = m[1] ?? '';
  const frac = (m[2] ?? '').padEnd(decimals + 1, '0');
  const roundUp = Number(frac[decimals]) >= 5 ? 1 : 0;
  const n = Number(whole || '0') * 10 ** decimals + Number(frac.slice(0, decimals) || '0') + roundUp;
  return Number.isSafeInteger(n) ? n : null;
}

/** A whole number of the smallest unit, shown at `decimals` places: 185 → "18.5". */
export function showDecimal(n: number, decimals: number): string {
  if (decimals === 0) return String(n);
  const scale = 10 ** decimals;
  const sign = n < 0 ? '-' : '';
  const abs = Math.abs(n);
  return `${sign}${Math.floor(abs / scale)}.${String(abs % scale).padStart(decimals, '0')}`;
}

// ---------- grams ----------
export const parseGrams = (text: string): number | null => parseDecimal(text, 1);
/** A measured dose shows one decimal: 18.0. */
export const showDose = (dg: number): string => showDecimal(dg, 1);
/** Water shows whole grams: 290. */
export const showWater = (dg: number): string => String(Math.round(dg / 10));
/** Water typed in whole grams: "290" → 2900 dg. */
export function parseWater(text: string): number | null {
  const g = parseDecimal(text, 0);
  return g === null ? null : g * 10;
}

// ---------- durations ----------
const digitsOnly = (s: string) => /^\d+$/.test(s);

/**
 * "2:45", "1:02:30", or digits alone where the last two are seconds ("245" is 2:45,
 * "28" is 0:28), because a phone's number pad has no colon.
 */
export function parseDuration(text: string): number | null {
  const t = text.trim();
  if (t === '') return null;
  if (digitsOnly(t)) return t.length <= 2 ? Number(t) : Number(t.slice(0, -2)) * 60 + Number(t.slice(-2));
  const parts = t.split(/[:.,]/);
  if (parts.length < 2 || parts.length > 3 || !parts.every(digitsOnly)) return null;
  if (parts.slice(1).some((p) => Number(p) >= 60)) return null;
  return parts.reduce((total, part) => total * 60 + Number(part), 0);
}

export function showDuration(s: number): string {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}

// ---------- temperature ----------
export type TempUnit = 'C' | 'F';

/** Typed in the person's unit, stored in tenths of °C. Whole °F round-trips exactly. */
export function parseTemperature(text: string, unit: TempUnit): number | null {
  if (unit === 'C') return parseDecimal(text, 1);
  const f = parseDecimal(text, 0);
  if (f === null) return null;
  return Math.round(((f - 32) * 50) / 9);
}

export function showTemperature(dc: number, unit: TempUnit): string {
  if (unit === 'C') return dc % 10 === 0 ? String(dc / 10) : showDecimal(dc, 1);
  return String(Math.round((dc * 9) / 50 + 32));
}

export const tempSymbol = (unit: TempUnit): string => (unit === 'C' ? '°C' : '°F');

// ---------- money ----------
export const parseMoney = (text: string): number | null => parseDecimal(text.replace(/^\s*\$/, ''), 2);

export function showMoney(cents: number, currency: string): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(cents / 100);
}

/** A price in a form field: 2150 → "21.50". */
export const showMoneyInput = (cents: number): string => showDecimal(cents, 2);

// ---------- counts and sizes ----------
export const showCount = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

export function showMeters(m: number): string {
  return `${new Intl.NumberFormat('en-US').format(m)} m`;
}
