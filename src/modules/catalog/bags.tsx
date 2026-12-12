// Bags: one purchase of a coffee. A bag is open until it has a finished date.
import { type Context, Hono } from 'hono';
import { z } from 'zod';
import { goTo } from '../../auth/middleware.ts';
import { showAverage, showRating } from '../../domain/rating.ts';
import { showCount, showMoney, showMoneyInput } from '../../domain/units.ts';
import type { AppEnv } from '../../env.ts';
import { formatDate, formatDay, nowString } from '../../time/time.ts';
import { ErrorSummary, emptyForm, type FormState, TextArea, TextField } from '../../ui/fields.tsx';
import { check, localDate, money, readForm, text, wholeNumber } from '../../ui/form.ts';
import { paramId } from '../../ui/http.ts';
import {
  ButtonLink,
  DeleteSheet,
  Facts,
  Figure,
  Group,
  Header,
  HeaderButton,
  Row,
  RowEndIcon,
  Rows,
  Sheet,
  SheetCancel,
  SheetRow,
} from '../../ui/kit.tsx';
import { renderPage } from '../../ui/layout.tsx';
import { notFoundPage } from '../../ui/pages.tsx';
import { withToast } from '../../ui/toasts.ts';
import { bagExtras } from './bag-extras.tsx';
import { type BagRow, bagById, coffeeById } from './queries.ts';

type BagLike = Pick<
  BagRow,
  | 'roastDate'
  | 'bestBy'
  | 'purchasedOn'
  | 'openedOn'
  | 'finishedOn'
  | 'sizeG'
  | 'unitCount'
  | 'priceCents'
  | 'priceCurrency'
>;

/** "Roasted Nov 24", or "Bought Dec 1" when the roast date is not known. */
export function bagTitle(b: BagLike, today: string): string {
  if (b.roastDate) return `Roasted ${formatDate(b.roastDate, today)}`;
  if (b.bestBy) return `Best by ${formatDate(b.bestBy, today)}`;
  if (b.purchasedOn) return `Bought ${formatDate(b.purchasedOn, today)}`;
  return 'A bag';
}

export function bagSize(b: Pick<BagLike, 'sizeG' | 'unitCount'>): string | null {
  if (b.sizeG) return `${b.sizeG} g`;
  if (b.unitCount) return showCount(b.unitCount, 'capsule', 'capsules');
  return null;
}

/** "Opened Dec 1 · 250 g · $21.50", or "Finished Oct 30 · 250 g". */
export function bagSub(b: BagLike, today: string): string {
  const when = b.finishedOn
    ? `Finished ${formatDay(b.finishedOn, today, { lower: true })}`
    : b.openedOn
      ? `Opened ${formatDay(b.openedOn, today, { lower: true })}`
      : 'Not opened yet';
  const price =
    b.priceCents !== null && b.priceCurrency && !b.finishedOn
      ? showMoney(b.priceCents, b.priceCurrency)
      : null;
  return [when, bagSize(b), price].filter(Boolean).join(' · ');
}

/**
 * A bag's second line in its coffee's list. Once it has cups, what they add up to matters
 * more than what it cost: "Opened Dec 1 · 3 cups · average 8.2".
 */
export function bagCupsSub(b: BagLike & Pick<BagRow, 'cups' | 'avgRating'>, today: string): string {
  if (b.cups === 0) return bagSub(b, today);
  const when = b.finishedOn
    ? `Finished ${formatDay(b.finishedOn, today, { lower: true })}`
    : b.openedOn
      ? `Opened ${formatDay(b.openedOn, today, { lower: true })}`
      : 'Not opened yet';
  const average = b.avgRating === null ? null : `average ${showAverage(b.avgRating)}`;
  return [when, showCount(b.cups, 'cup', 'cups'), average].filter(Boolean).join(' · ');
}

/** A bag's verdict as the figure a row ends in; a dash until it has one. */
export function BagVerdict(props: { bag: Pick<BagRow, 'verdictRating'> }) {
  const r = props.bag.verdictRating;
  return <Figure value={r === null ? null : showRating(r)} label="Verdict" empty="No verdict yet" />;
}

export const bagRoutes = new Hono<AppEnv>();

const bagSchema = z
  .object({
    roast_date: localDate(),
    best_by: localDate(),
    purchased_on: localDate(),
    opened_on: localDate(),
    finished_on: localDate(),
    size: wholeNumber({ min: 1, max: 100000, message: 'Try a whole number, like 250.' }),
    price: money(),
    bought_from: text({ max: 120 }),
    notes: text({ max: 2000 }),
  })
  .refine((d) => !d.finished_on || !d.opened_on || d.finished_on >= d.opened_on, {
    path: ['finished_on'],
    message: 'It was finished before it was opened. Check the two dates.',
  });

async function bagPage(
  c: Context<AppEnv>,
  form: FormState,
  coffee: { id: number; name: string; form: string },
  bagId: number | null,
  canDelete: boolean,
  status = 200,
) {
  const capsules = coffee.form === 'capsule';
  return renderPage(
    c,
    {
      title: bagId ? 'Edit bag' : 'Add a bag',
      bar: 'save',
      form: {
        action: bagId
          ? `/bags/${bagId}`
          : `/coffees/${coffee.id}/bags${c.req.query('then') === 'cup' ? '?then=cup' : ''}`,
        save: c.req.query('then') === 'cup' ? 'Save and log a cup' : 'Save bag',
      },
      extra:
        bagId && canDelete ? (
          <DeleteSheet
            id="delete-bag"
            title="Delete this bag?"
            text={`This bag of ${coffee.name} will be gone for good.`}
            action={`/bags/${bagId}/delete`}
            confirm="Delete bag"
            keep="Keep it"
          />
        ) : undefined,
    },
    <>
      <Header
        title={bagId ? 'Edit bag' : 'Add a bag'}
        back={
          bagId
            ? { href: `/bags/${bagId}`, label: 'Back to the bag' }
            : { href: `/coffees/${coffee.id}`, label: 'Back to the coffee' }
        }
      />
      <main class="kx-page__body">
        <ErrorSummary form={form} what="this bag" />
        <Group title={coffee.name}>
          <div class="kx-card kx-rows">
            <TextField form={form} name="roast_date" label="Roasted" type="date" row />
            <TextField form={form} name="best_by" label="Best by" type="date" row />
            <TextField form={form} name="purchased_on" label="Bought" type="date" row />
            <TextField form={form} name="opened_on" label="Opened" type="date" row />
            {bagId && <TextField form={form} name="finished_on" label="Finished" type="date" row />}
            <TextField
              form={form}
              name="size"
              label="Size"
              small={capsules ? 'Capsules' : 'Grams'}
              inputmode="numeric"
              size={6}
              row
            />
            <TextField
              form={form}
              name="price"
              label="Price"
              small={c.var.settings.currency}
              inputmode="decimal"
              size={6}
              row
            />
            <TextField form={form} name="bought_from" label="Bought from" words maxlength={120} />
          </div>
        </Group>
        <TextArea form={form} name="notes" label="Notes" rows={2} />
        {bagId && canDelete && (
          <div class="kx-card kx-rows">
            <button class="kx-row kx-row--destructive" type="button" data-sheet-open="delete-bag">
              <span class="kx-row__main">
                <span class="kx-row__title">Delete this bag</span>
              </span>
              <span class="kx-row__end">
                <span class="kx-icon kx-icon--delete" aria-hidden="true" />
              </span>
            </button>
          </div>
        )}
      </main>
    </>,
    status,
  );
}

const valuesOf = (b: BagRow) => {
  const s = (v: string | number | null) => (v === null ? '' : String(v));
  return {
    roast_date: s(b.roastDate),
    best_by: s(b.bestBy),
    purchased_on: s(b.purchasedOn),
    opened_on: s(b.openedOn),
    finished_on: s(b.finishedOn),
    size: s(b.sizeG ?? b.unitCount),
    price: b.priceCents === null ? '' : showMoneyInput(b.priceCents),
    bought_from: s(b.boughtFrom),
    notes: s(b.notes),
  };
};

bagRoutes.get('/coffees/:id/bags/new', async (c) => {
  const id = paramId(c);
  const coffee = id ? await coffeeById(c.var.db, id) : undefined;
  if (!coffee) return notFoundPage(c);
  return bagPage(c, emptyForm({ purchased_on: c.var.today, opened_on: c.var.today }), coffee, null, false);
});

async function saveBag(
  c: Context<AppEnv>,
  coffee: { id: number; name: string; form: string },
  bagId: number | null,
) {
  const values = await readForm(c);
  const canDelete = bagId ? !(await bagHasCups(c, bagId)) : false;
  const parsed = check(bagSchema, values);
  if (!parsed.ok) return bagPage(c, { values, errors: parsed.errors }, coffee, bagId, canDelete, 422);
  const d = parsed.data;
  const capsules = coffee.form === 'capsule';
  const row = {
    roastDate: d.roast_date,
    bestBy: d.best_by,
    purchasedOn: d.purchased_on,
    openedOn: d.opened_on,
    finishedOn: bagId ? d.finished_on : null,
    sizeG: capsules ? null : d.size,
    unitCount: capsules ? d.size : null,
    priceCents: d.price,
    priceCurrency: d.price === null ? null : c.var.settings.currency,
    boughtFrom: d.bought_from,
    notes: d.notes,
  };
  if (bagId) {
    await c.var.db
      .updateTable('bags')
      .set({ ...row, updatedAt: nowString(c.var.clock) })
      .where('id', '=', bagId)
      .execute();
    return goTo(c, withToast(`/bags/${bagId}`, 'bag-updated'));
  }
  const created = await c.var.db
    .insertInto('bags')
    .values({ ...row, coffeeId: coffee.id })
    .returning('id')
    .executeTakeFirstOrThrow();
  if (c.req.query('then') === 'cup') return goTo(c, `/cups/new?bag=${created.id}`);
  return goTo(c, withToast(`/bags/${created.id}`, 'bag-added'));
}

const bagHasCups = async (c: Context<AppEnv>, id: number) =>
  !!(await c.var.db.selectFrom('cups').select('id').where('bagId', '=', id).limit(1).executeTakeFirst());

bagRoutes.post('/coffees/:id/bags', async (c) => {
  const id = paramId(c);
  const coffee = id ? await coffeeById(c.var.db, id) : undefined;
  if (!coffee) return notFoundPage(c);
  return saveBag(c, coffee, null);
});

async function loadBag(c: Context<AppEnv>) {
  const id = paramId(c);
  const bag = id ? await bagById(c.var.db, id) : undefined;
  const coffee = bag ? await coffeeById(c.var.db, bag.coffeeId) : undefined;
  return bag && coffee ? { bag, coffee } : null;
}

bagRoutes.get('/bags/:id', async (c) => {
  const found = await loadBag(c);
  if (!found) return notFoundPage(c);
  const { bag, coffee } = found;
  const today = c.var.today;
  const extras = await bagExtras(c, bag);
  const hasVerdict = bag.verdictRating !== null || !!bag.verdictNotes;
  return renderPage(
    c,
    {
      title: bagTitle(bag, today),
      bar: 'tabs',
      tab: 'coffees',
      logHref: bag.finishedOn ? undefined : `/cups/new?bag=${bag.id}&back=/bags/${bag.id}`,
      extra: (
        <Sheet id="bag-menu" label="This bag">
          <div class="kx-sheet__rows">
            {!bag.finishedOn && (
              <SheetRow href={`/cups/new?bag=${bag.id}`} title="Log a cup of this" icon="add" />
            )}
            <SheetRow href={`/bags/${bag.id}/edit`} title="Edit bag" icon="edit" />
          </div>
          <SheetCancel />
        </Sheet>
      ),
    },
    <>
      <Header
        title={bagTitle(bag, today)}
        back={{ href: `/coffees/${coffee.id}`, label: `Back to ${coffee.name}` }}
        action={<HeaderButton sheet="bag-menu" label="More" icon="more" />}
      />
      <main class="kx-page__body">
        <Group title={coffee.name}>
          <Facts
            rows={[
              ['Roasted', bag.roastDate ? formatDate(bag.roastDate, today) : null],
              ['Best by', bag.bestBy ? formatDate(bag.bestBy, today) : null],
              ['Bought', bag.purchasedOn ? formatDate(bag.purchasedOn, today) : null],
              ['Opened', bag.openedOn ? formatDate(bag.openedOn, today) : null],
              ['Finished', bag.finishedOn ? formatDate(bag.finishedOn, today) : null],
              ['Size', bagSize(bag)],
              [
                'Price',
                bag.priceCents !== null && bag.priceCurrency
                  ? showMoney(bag.priceCents, bag.priceCurrency)
                  : null,
              ],
              ['From', bag.boughtFrom],
              ['Cups', bag.cups ? String(bag.cups) : null],
              ['Average', bag.avgRating === null ? null : showAverage(bag.avgRating)],
              ['Best', bag.bestRating === null ? null : showRating(bag.bestRating)],
              ['Notes', bag.notes],
            ]}
          />
        </Group>
        <Group title="Verdict" note={hasVerdict ? 'Tap to change it.' : undefined}>
          <Rows>
            {hasVerdict ? (
              <Row
                href={`/bags/${bag.id}/verdict`}
                title={bag.verdictNotes ? firstLine(bag.verdictNotes) : 'Your verdict'}
                sub={coffee.buyAgain ? `Would buy again: ${coffee.buyAgain}` : undefined}
                end={<BagVerdict bag={bag} />}
              />
            ) : (
              <Row
                href={`/bags/${bag.id}/verdict`}
                title="Give this bag a verdict"
                sub="Your rating for the whole bag, and whether to buy it again"
                end={<RowEndIcon icon="next" />}
              />
            )}
          </Rows>
        </Group>
        {!bag.finishedOn && (
          <div class="kx-stack kx-stack--sm">
            <ButtonLink href={`/cups/new?bag=${bag.id}&back=/bags/${bag.id}`} variant="primary" icon="add">
              Log a cup
            </ButtonLink>
            <form method="post" action={`/bags/${bag.id}/finish`}>
              <button class="kx-btn kx-btn--secondary kx-btn--block" type="submit">
                Finish this bag
              </button>
            </form>
          </div>
        )}
        {extras.cups}
      </main>
    </>,
  );
});

bagRoutes.get('/bags/:id/edit', async (c) => {
  const found = await loadBag(c);
  if (!found) return notFoundPage(c);
  return bagPage(c, emptyForm(valuesOf(found.bag)), found.coffee, found.bag.id, found.bag.cups === 0);
});

bagRoutes.post('/bags/:id', async (c) => {
  const found = await loadBag(c);
  if (!found) return notFoundPage(c);
  return saveBag(c, found.coffee, found.bag.id);
});

bagRoutes.post('/bags/:id/finish', async (c) => {
  const found = await loadBag(c);
  if (!found) return notFoundPage(c);
  const { bag } = found;
  if (!bag.finishedOn) {
    await c.var.db
      .updateTable('bags')
      .set({
        finishedOn: c.var.today,
        openedOn: bag.openedOn ?? c.var.today,
        updatedAt: nowString(c.var.clock),
      })
      .where('id', '=', bag.id)
      .execute();
  }
  return goTo(c, await afterFinish(c, found.coffee.id, bag.id));
});

/** Finishing a bag is the moment for its verdict. */
async function afterFinish(_c: Context<AppEnv>, coffeeId: number, bagId: number): Promise<string> {
  return withToast(
    `/bags/${bagId}/verdict?back=${encodeURIComponent(`/coffees/${coffeeId}`)}`,
    'bag-finished',
  );
}

/** The first line of a note, for a row's title. The whole note is on the verdict's own form. */
function firstLine(note: string): string {
  return note.split('\n')[0]?.trim() || 'Your verdict';
}

bagRoutes.post('/bags/:id/delete', async (c) => {
  const found = await loadBag(c);
  if (!found) return notFoundPage(c);
  if (found.bag.cups > 0) return goTo(c, `/bags/${found.bag.id}`);
  await c.var.db.deleteFrom('bags').where('id', '=', found.bag.id).execute();
  return goTo(c, withToast(`/coffees/${found.coffee.id}`, 'bag-deleted'));
});
