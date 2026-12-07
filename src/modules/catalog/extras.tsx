// The parts of a coffee's page that later milestones fill in: its photos, its verdict
// and its cup history. Each returns null until its milestone lands.
import type { Context } from 'hono';
import type { Child } from 'hono/jsx';
import type { AppEnv } from '../../env.ts';

export type CoffeeExtras = { photos: Child | null; verdict: Child | null; history: Child | null };

export async function coffeeExtras(
  _c: Context<AppEnv>,
  _coffeeId: number,
  _cupCount: number,
): Promise<CoffeeExtras> {
  return { photos: null, verdict: null, history: null };
}
