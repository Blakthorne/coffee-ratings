// The parts of a coffee's page that later milestones fill in: its photos, its verdict
// and its cup history.
import type { Context } from 'hono';
import type { Child } from 'hono/jsx';
import type { AppEnv } from '../../env.ts';
import { CupHistories } from '../cups/history.tsx';
import { homeCupsOfCoffee } from '../cups/queries.ts';

export type CoffeeExtras = { photos: Child | null; verdict: Child | null; history: Child | null };

export async function coffeeExtras(
  c: Context<AppEnv>,
  coffeeId: number,
  _cupCount: number,
): Promise<CoffeeExtras> {
  const cups = await homeCupsOfCoffee(c.var.db, coffeeId);
  return {
    photos: null,
    verdict: null,
    history: cups.length ? <CupHistories cups={cups} today={c.var.today} /> : null,
  };
}
