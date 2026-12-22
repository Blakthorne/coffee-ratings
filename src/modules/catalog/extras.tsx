// The parts of a coffee's page that later milestones fill in: its photos, its verdict
// and its cup history. A coffee with bags carries its verdicts on them (each bag's row
// ends in its own), so the Verdict group here is only for a coffee that has no bags.
import type { Context } from 'hono';
import type { Child } from 'hono/jsx';
import { showRating } from '../../domain/rating.ts';
import type { AppEnv } from '../../env.ts';
import { photosOf } from '../../photos/store.ts';
import { Group, PhotoStrip, Row, RowEndIcon, Rows } from '../../ui/kit.tsx';
import { type BagMark, CupHistories } from '../cups/history.tsx';
import { homeCupsOfCoffee } from '../cups/queries.ts';
import { bagTitle } from './bags.tsx';
import type { BagRow } from './queries.ts';

export type CoffeeExtras = { photos: Child | null; verdict: Child | null; history: Child | null };

export async function coffeeExtras(
  c: Context<AppEnv>,
  coffeeId: number,
  cupCount: number,
  bags: BagRow[],
): Promise<CoffeeExtras> {
  const cups = await homeCupsOfCoffee(c.var.db, coffeeId);
  const coffee = await c.var.db
    .selectFrom('coffees')
    .select(['name', 'verdictRating', 'verdictNotes', 'buyAgain'])
    .where('id', '=', coffeeId)
    .executeTakeFirstOrThrow();
  const hasVerdict = coffee.verdictRating !== null || coffee.buyAgain !== null || !!coffee.verdictNotes;
  const marks = new Map<number, BagMark>(
    bags.map((b) => [
      b.id,
      {
        title: bagTitle(b, c.var.today),
        verdict: b.verdictRating === null ? null : showRating(b.verdictRating),
      },
    ]),
  );
  // With bags, each bag's row carries its own verdict and leads to where it is changed.
  // The page still says what was thought of the coffee: the newest verdict's note.
  const newestNote =
    bags.length > 0 && coffee.verdictNotes ? (
      <Group title="Verdict">
        <div class="kx-card kx-card--pad">{coffee.verdictNotes}</div>
      </Group>
    ) : null;
  const verdict =
    newestNote ??
    (bags.length === 0 && (hasVerdict || cupCount > 0) ? (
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
    ) : null);
  return {
    photos: <PhotoStrip shas={await photosOf(c.var.db, { coffeeId })} alt={coffee.name} />,
    verdict,
    history: cups.length ? (
      <CupHistories cups={cups} today={c.var.today} bags={marks} numbers={c.var.settings.weightsAndTimes} />
    ) : null,
  };
}
