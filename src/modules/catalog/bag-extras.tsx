// The cups brewed from a bag, on the bag's page.
import type { Context } from 'hono';
import type { Child } from 'hono/jsx';
import type { AppEnv } from '../../env.ts';
import { Figure, Group, Row, Rows } from '../../ui/kit.tsx';
import { cupRating, cupSub, cupTitle } from '../cups/describe.ts';
import { cupsOfBag } from '../cups/queries.ts';
import type { BagRow } from './queries.ts';

export async function bagExtras(c: Context<AppEnv>, bag: BagRow): Promise<{ cups: Child | null }> {
  const cups = await cupsOfBag(c.var.db, bag.id);
  if (cups.length === 0) return { cups: null };
  return {
    cups: (
      <Group title="Cups">
        <Rows>
          {cups.map((u) => (
            <Row
              href={`/cups/${u.id}`}
              title={cupTitle(u)}
              sub={cupSub({ ...u, coffeeName: null, coffeeText: null }, c.var.today)}
              end={<Figure value={cupRating(u.rating)} />}
            />
          ))}
        </Rows>
      </Group>
    ),
  };
}
