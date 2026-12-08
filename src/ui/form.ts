// Reading and checking a form. A request body becomes Values (repeated names become a
// list, so chip groups arrive whole); a Zod schema built from the field rules below turns
// Values into typed data or into one friendly sentence per field.
import type { Context } from 'hono';
import { z } from 'zod';
import {
  parseDecimal,
  parseDuration,
  parseGrams,
  parseMoney,
  parseTemperature,
  parseWater,
  type TempUnit,
} from '../domain/units.ts';
import { isLocalDate, isLocalTime } from '../time/time.ts';
import type { Errors, Values } from './fields.tsx';

export async function readForm(c: Context): Promise<Values> {
  const body = await c.req.parseBody({ all: true });
  const values: Values = {};
  for (const [key, raw] of Object.entries(body)) {
    const list = (Array.isArray(raw) ? raw : [raw]).filter((v): v is string => typeof v === 'string');
    values[key] = list.length > 1 ? list : (list[0] ?? '');
  }
  return values;
}

export type Parsed<T> = { ok: true; data: T } | { ok: false; errors: Errors };

export function check<S extends z.ZodType>(schema: S, values: Values): Parsed<z.output<S>> {
  const result = schema.safeParse(values);
  if (result.success) return { ok: true, data: result.data };
  const errors: Errors = {};
  for (const issue of result.error.issues) {
    const key = String(issue.path[0] ?? '_form');
    if (!errors[key]) errors[key] = issue.message;
  }
  return { ok: false, errors };
}

// ---------- field rules ----------
// Each rule takes the raw form value (a string, a list or nothing) and produces the
// stored value. Empty optional fields become null. Messages follow voice.md: say what
// is needed, never "invalid" or "required".

const raw = z.union([z.string(), z.array(z.string())]).optional();
const first = (v: string | string[] | undefined): string =>
  (Array.isArray(v) ? (v[0] ?? '') : (v ?? '')).trim();

type Ctx = z.RefinementCtx;
const fail = (ctx: Ctx, message: string) => {
  ctx.addIssue({ code: 'custom', message });
  return z.NEVER;
};

export function text(opts: { max: number; needed?: string; tooLong?: string }) {
  return raw.transform((v, ctx): string | null => {
    const s = first(v);
    if (s === '') return opts.needed ? fail(ctx, opts.needed) : null;
    if (s.length > opts.max)
      return fail(ctx, opts.tooLong ?? `That's a little long. Keep it under ${opts.max} characters.`);
    return s;
  });
}

export function requiredText(opts: { max: number; needed: string; tooLong?: string }) {
  return raw.transform((v, ctx): string => {
    const s = first(v);
    if (s === '') return fail(ctx, opts.needed);
    if (s.length > opts.max)
      return fail(ctx, opts.tooLong ?? `That's a little long. Keep it under ${opts.max} characters.`);
    return s;
  });
}

/** The name typed when a list (a process, a drink, a milk) is on Other. */
export function otherName() {
  return text({ max: 80 });
}

/**
 * The values to check, with each `<list>_other` emptied while its list is not on Other.
 * The field only hides when the list moves off Other, so what was typed there is neither
 * checked nor saved.
 */
export function withoutStrayOthers(values: Values, lists: readonly string[]): Values {
  const out: Values = { ...values };
  for (const list of lists) if (first(values[list]) !== 'other') out[`${list}_other`] = '';
  return out;
}

export function url() {
  return raw.transform((v, ctx): string | null => {
    const s = first(v);
    if (s === '') return null;
    const withScheme = /^https?:\/\//i.test(s) ? s : `https://${s}`;
    try {
      const u = new URL(withScheme);
      if (!u.hostname.includes('.')) throw new Error('no dot');
      return u.toString();
    } catch {
      return fail(ctx, "That doesn't look like a web address. Try something like example.com.");
    }
  });
}

export function checkbox() {
  return raw.transform((v): boolean => {
    const s = first(v);
    return s === '1' || s === 'on' || s === 'true';
  });
}

export function oneOf<T extends string>(choices: readonly T[], message = "That isn't one of the choices.") {
  return raw.transform((v, ctx): T | null => {
    const s = first(v);
    if (s === '') return null;
    return (choices as readonly string[]).includes(s) ? (s as T) : fail(ctx, message);
  });
}

export function list() {
  return raw.transform((v): string[] => {
    const items = Array.isArray(v) ? v : v === undefined || v === '' ? [] : [v];
    return [...new Set(items.map((s) => s.trim()).filter(Boolean))];
  });
}

export function id(message = 'Choose one from the list.') {
  return raw.transform((v, ctx): number | null => {
    const s = first(v);
    if (s === '') return null;
    return /^\d{1,12}$/.test(s) ? Number(s) : fail(ctx, message);
  });
}

export function localDate(opts: { needed?: string } = {}) {
  return raw.transform((v, ctx): string | null => {
    const s = first(v);
    if (s === '') return opts.needed ? fail(ctx, opts.needed) : null;
    return isLocalDate(s) ? s : fail(ctx, "That doesn't look like a date. Try picking it from the calendar.");
  });
}

export function localTime() {
  return raw.transform((v, ctx): string | null => {
    const s = first(v);
    if (s === '') return null;
    const padded = /^\d:\d{2}$/.test(s) ? `0${s}` : s;
    return isLocalTime(padded)
      ? padded
      : fail(ctx, "That doesn't look like a time. Try something like 7:30 AM.");
  });
}

/** Tenths of a gram, typed in grams with one decimal. */
export function grams(opts: { min: number; max: number; what: string; example: string }) {
  return raw.transform((v, ctx): number | null => {
    const s = first(v);
    if (s === '') return null;
    const n = parseGrams(s);
    if (n === null) return fail(ctx, `That doesn't look like a weight. Try something like ${opts.example}.`);
    if (n < opts.min)
      return fail(ctx, `That's very little ${opts.what}. Try something like ${opts.example}.`);
    if (n > opts.max) return fail(ctx, `That's a lot of ${opts.what}. Did you mean ${opts.example}?`);
    return n;
  });
}

/** Tenths of a gram, typed in whole grams. */
export function waterGrams(opts: { max: number; what?: string; example: string }) {
  return raw.transform((v, ctx): number | null => {
    const s = first(v);
    if (s === '') return null;
    const n = parseWater(s) ?? (parseGrams(s) === null ? null : parseGrams(s));
    if (n === null) return fail(ctx, `That doesn't look like a weight. Try something like ${opts.example}.`);
    if (n < 10)
      return fail(ctx, `That's very little ${opts.what ?? 'water'}. Try something like ${opts.example}.`);
    if (n > opts.max)
      return fail(ctx, `That's a lot of ${opts.what ?? 'water'}. Did you mean ${opts.example}?`);
    return n;
  });
}

export function duration(opts: { max: number; example: string }) {
  return raw.transform((v, ctx): number | null => {
    const s = first(v);
    if (s === '') return null;
    const n = parseDuration(s);
    if (n === null || n < 1)
      return fail(ctx, `That doesn't look like a time. Try minutes and seconds, like ${opts.example}.`);
    if (n > opts.max) return fail(ctx, `That's a long time. Did you mean ${opts.example}?`);
    return n;
  });
}

export function temperature(unit: TempUnit) {
  const example = unit === 'C' ? '94' : '201';
  return raw.transform((v, ctx): number | null => {
    const s = first(v);
    if (s === '') return null;
    const n = parseTemperature(s, unit);
    if (n === null) return fail(ctx, `That doesn't look like a temperature. Try something like ${example}.`);
    if (n < 0 || n > 1000)
      return fail(ctx, `That's outside what water can do. Try something like ${example}.`);
    return n;
  });
}

export function money() {
  return raw.transform((v, ctx): number | null => {
    const s = first(v);
    if (s === '') return null;
    const n = parseMoney(s);
    if (n === null) return fail(ctx, "That doesn't look like a price. Try something like 21.50.");
    if (n > 10_000_00) return fail(ctx, "That's a pricey bag. Check the number and try again.");
    return n;
  });
}

export function wholeNumber(opts: { min: number; max: number; message: string }) {
  return raw.transform((v, ctx): number | null => {
    const s = first(v);
    if (s === '') return null;
    const n = parseDecimal(s, 0);
    if (n === null || !/^\s*\d+\s*$/.test(s) || n < opts.min || n > opts.max) return fail(ctx, opts.message);
    return n;
  });
}
