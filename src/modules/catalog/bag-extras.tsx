// The part of a bag's page that milestone 2 fills in: the cups brewed from it.
import type { Context } from 'hono';
import type { Child } from 'hono/jsx';
import type { AppEnv } from '../../env.ts';
import type { BagRow } from './queries.ts';

export async function bagExtras(_c: Context<AppEnv>, _bag: BagRow): Promise<{ cups: Child | null }> {
  return { cups: null };
}
