// The parts of a coffee's page that later milestones fill in: its photos, its verdict
// and its cup history.
import type { Context } from 'hono';
import type { Child } from 'hono/jsx';
import type { AppEnv } from '../../env.ts';
import { photosOf } from '../../photos/store.ts';
import { Group, PhotoStrip, Row, RowEndIcon, Rows } from '../../ui/kit.tsx';
import { CupHistories } from '../cups/history.tsx';
import { homeCupsOfCoffee } from '../cups/queries.ts';

export type CoffeeExtras = { photos: Child | null; verdict: Child | null; history: Child | null };

export async function coffeeExtras(
  c: Context<AppEnv>,
  coffeeId: number,
  cupCount: number,
): Promise<CoffeeExtras> {
  const cups = await homeCupsOfCoffee(c.var.db, coffeeId);
  const coffee = await c.var.db
    .selectFrom('coffees')
    .select(['name', 'verdictRating', 'verdictNotes', 'buyAgain'])
    .where('id', '=', coffeeId)
    .executeTakeFirstOrThrow();
  const hasVerdict = coffee.verdictRating !== null || coffee.buyAgain !== null || !!coffee.verdictNotes;
  const verdict =
    hasVerdict || cupCount > 0 ? (
      <Group title="Verdict">
        {coffee.verdictNotes && <div class="kx-card kx-card--pad">{coffee.verdictNotes}</div>}
        <Rows>
          <Row
            href={`/coffees/${coffeeId}/verdict`}
            title={hasVerdict ? 'Change your verdict' : 'Give it a verdict'}
            sub={hasVerdict ? undefined : 'Your rating for the whole coffee, and whether to buy it again'}
            end={<RowEndIcon icon="next" />}
          />
        </Rows>
      </Group>
    ) : null;
  return {
    photos: <PhotoStrip shas={await photosOf(c.var.db, { coffeeId })} alt={coffee.name} />,
    verdict,
    history: cups.length ? <CupHistories cups={cups} today={c.var.today} /> : null,
  };
}
