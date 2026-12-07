// Small helpers shared by route handlers.
import type { Context } from 'hono';

/** A positive whole-number id from the path, or null. */
export function paramId(c: Context, name = 'id'): number | null {
  const raw = c.req.param(name) ?? '';
  return /^\d{1,12}$/.test(raw) ? Number(raw) : null;
}

/** A positive whole-number id from the query string, or null. */
export function queryId(c: Context, name: string): number | null {
  const raw = c.req.query(name) ?? '';
  return /^\d{1,12}$/.test(raw) ? Number(raw) : null;
}

/**
 * True only for a path on this site. Browsers drop tabs and newlines from a URL and treat
 * a backslash as a slash, so "/\t/evil.example" would leave the site: any control
 * character or backslash is refused, as is "//".
 */
export function isLocalPath(value: string): boolean {
  // biome-ignore lint/suspicious/noControlCharactersInRegex: refusing control characters is the point
  return /^\/[^\\\x00-\x1f\x7f]*$/.test(value) && !value.startsWith('//');
}

/** Where a form should return to: a path on this site given as ?back=, or the fallback. */
export function backTo(c: Context, fallback: string): string {
  const raw = c.req.query('back') ?? '';
  return isLocalPath(raw) ? raw : fallback;
}

/** True when a database error came from a UNIQUE constraint. */
export function isUniqueError(err: unknown): boolean {
  return err instanceof Error && /UNIQUE constraint failed/.test(err.message);
}

export function isTriggerError(err: unknown, name: string): boolean {
  return err instanceof Error && err.message.includes(name);
}
