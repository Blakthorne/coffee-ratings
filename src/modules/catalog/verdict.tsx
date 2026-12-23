// A verdict: the rating set by hand for a whole bag of a coffee, with a note, and whether
// the coffee is worth buying again. Each bag has its own, so a coffee bought twice keeps
// the two apart. The coffee shows the newest of them on its label and in lists; the
// database copies it there (the bag_verdicts migration). A coffee with no bags, one only
// ever had at a café, keeps a single verdict of its own.
import { type Context, Hono } from 'hono';
import { z } from 'zod';
import { ratingFromParts, ratingParts, showAverage, showRating } from '../../domain/rating.ts';
import type { AppEnv } from '../../env.ts';
import { nowString } from '../../time/time.ts';
import { ErrorSummary, emptyForm, type FormState, RatingInput, TextArea, Tiles } from '../../ui/fields.tsx';
import { check, checkbox, oneOf, readForm, text, wholeNumber } from '../../ui/form.ts';
import { backTo, paramId } from '../../ui/http.ts';
import { Group, Header } from '../../ui/kit.tsx';
import { renderPage } from '../../ui/layout.tsx';
import { notFoundPage } from '../../ui/pages.tsx';
import { goTo } from '../../ui/requests.ts';
import { withToast } from '../../ui/toasts.ts';
import { offerToTell } from '../friends/routes.tsx';
import { bagTitle } from './bags.tsx';
import { type BagRow, bagById, bagsOfCoffee, coffeeById, coffeeFigures } from './queries.ts';
import { CompactLabel } from './views.tsx';

export const verdictRoutes = new Hono<AppEnv>();

const schema = z.object({
  rating: wholeNumber({ min: 1, max: 10, message: 'Pick a number from 1 to 10.' }),
  rating_half: checkbox(),
  buy_again: oneOf(['yes', 'maybe', 'no'] as const),
  verdict_notes: text({ max: 2000 }),
});

type Coffee = NonNullable<Awaited<ReturnType<typeof coffeeById>>>;
/** What the verdict is on: one bag of a coffee, or a coffee that has no bags. */
type Subject = { coffee: Coffee; bag: BagRow | null };

const figuresLine = (best: number | null, avg: number | null) => [
  best === null ? null : `Best ${showRating(best)}`,
  avg === null ? null : `Average ${showAverage(avg)}`,
];

async function page(c: Context<AppEnv>, on: Subject, form: FormState, back: string, status = 200) {
  const { coffee, bag } = on;
  const coffeeWide = bag ? null : await coffeeFigures(c.var.db, coffee.id);
  const line = (
    bag
      ? [bagTitle(bag, c.var.today), ...figuresLine(bag.bestRating, bag.avgRating)]
      : figuresLine(coffeeWide?.bestRating ?? null, coffeeWide?.avgRating ?? null)
  )
    .filter(Boolean)
    .join(' · ');
  const action = bag ? `/bags/${bag.id}/verdict` : `/coffees/${coffee.id}/verdict`;
  const backLabel =
    back === '/' ? 'Back to Home' : back.startsWith('/bags/') ? 'Back to the bag' : `Back to ${coffee.name}`;
  return renderPage(
    c,
    {
      title: 'Your verdict',
      bar: 'save',
      form: { action: `${action}?back=${encodeURIComponent(back)}`, save: 'Save verdict' },
    },
    <>
      <Header title="Your verdict" back={{ href: back, label: backLabel }} />
      <main class="kx-page__body">
        <ErrorSummary form={form} what="your verdict" />
        <CompactLabel roasterName={coffee.roasterName} name={coffee.name} line={line} />
        <Group
          title="All told"
          note={
            bag
              ? "This is your verdict on this bag. The coffee shows its newest bag's verdict in lists."
              : 'Your verdict is the figure this coffee shows in lists.'
          }
        >
          <div class="kx-card kx-card--pad">
            <div class="kx-stack kx-stack--lg">
              <RatingInput form={form} label="Verdict" />
              <Tiles
                form={form}
                name="buy_again"
                label="Would you buy it again?"
                options={[
                  { value: 'yes', label: 'Yes' },
                  { value: 'maybe', label: 'Maybe' },
                  { value: 'no', label: 'No' },
                ]}
                clearable
              />
            </div>
          </div>
        </Group>
        <TextArea
          form={form}
          name="verdict_notes"
          label="Notes"
          placeholder="What will you remember about it?"
        />
      </main>
    </>,
    status,
  );
}

const formOf = (rating: number | null, notes: string | null, buyAgain: string | null) => {
  const parts = rating === null ? null : ratingParts(rating);
  return emptyForm({
    rating: parts ? String(parts.whole) : '',
    rating_half: parts?.half ? '1' : '',
    buy_again: buyAgain ?? '',
    verdict_notes: notes ?? '',
  });
};

/** Reads and checks a posted verdict. Returns the page to show again when it has a problem. */
async function posted(c: Context<AppEnv>, on: Subject, back: string) {
  const values = await readForm(c);
  const parsed = check(schema, values);
  const errors = parsed.ok ? {} : { ...parsed.errors };
  if (parsed.ok && parsed.data.rating === 10 && parsed.data.rating_half) {
    errors.rating = '10 is the top of the scale, so it has no half.';
  }
  if (!parsed.ok || Object.keys(errors).length) {
    return { problem: await page(c, on, { values, errors }, back, 422) } as const;
  }
  const d = parsed.data;
  return {
    rating: d.rating === null ? null : ratingFromParts(d.rating, d.rating_half),
    buyAgain: d.buy_again,
    notes: d.verdict_notes,
  } as const;
}

/** Back to where the verdict was asked for, with an offer to tell a friend who sent this coffee. */
async function saved(c: Context<AppEnv>, back: string, rating: number | null, coffeeId: number) {
  const next = withToast(back, 'verdict-saved');
  return goTo(c, rating === null ? next : await offerToTell(c, next, { coffeeId }));
}

async function loadBag(c: Context<AppEnv>): Promise<(Subject & { bag: BagRow }) | null> {
  const id = paramId(c);
  const bag = id ? await bagById(c.var.db, id) : undefined;
  const coffee = bag ? await coffeeById(c.var.db, bag.coffeeId) : undefined;
  return bag && coffee ? { bag, coffee } : null;
}

// ---------- a bag's verdict ----------
verdictRoutes.get('/bags/:id/verdict', async (c) => {
  const on = await loadBag(c);
  if (!on) return notFoundPage(c);
  return page(
    c,
    on,
    formOf(on.bag.verdictRating, on.bag.verdictNotes, on.coffee.buyAgain),
    backTo(c, `/bags/${on.bag.id}`),
  );
});

verdictRoutes.post('/bags/:id/verdict', async (c) => {
  const on = await loadBag(c);
  if (!on) return notFoundPage(c);
  const back = backTo(c, `/bags/${on.bag.id}`);
  const d = await posted(c, on, back);
  if ('problem' in d) return d.problem;
  const now = nowString(c.var.clock);
  await c.var.transaction(async (trx) => {
    // The database copies the newest bag's verdict to the coffee (see the migration).
    await trx
      .updateTable('bags')
      .set({ verdictRating: d.rating, verdictNotes: d.notes, updatedAt: now })
      .where('id', '=', on.bag.id)
      .execute();
    await trx
      .updateTable('coffees')
      .set({
        buyAgain: d.buyAgain,
        // A coffee with a verdict has been tried.
        ...(d.rating !== null ? { wantToTry: 0 } : {}),
        updatedAt: now,
      })
      .where('id', '=', on.coffee.id)
      .execute();
  });
  return saved(c, back, d.rating, on.coffee.id);
});

// ---------- a coffee's verdict ----------
// A coffee with bags is judged bag by bag: this address leads to the bag in hand (the
// open one, or else the newest). Only a coffee with no bags is judged here.
async function loadCoffee(c: Context<AppEnv>) {
  const id = paramId(c);
  const coffee = id ? await coffeeById(c.var.db, id) : undefined;
  if (!coffee) return null;
  const [bag] = await bagsOfCoffee(c.var.db, coffee.id);
  return { coffee, bag: bag ?? null };
}

verdictRoutes.get('/coffees/:id/verdict', async (c) => {
  const found = await loadCoffee(c);
  if (!found) return notFoundPage(c);
  const back = backTo(c, `/coffees/${found.coffee.id}`);
  if (found.bag) return goTo(c, `/bags/${found.bag.id}/verdict?back=${encodeURIComponent(back)}`);
  const { coffee } = found;
  return page(
    c,
    { coffee, bag: null },
    formOf(coffee.verdictRating, coffee.verdictNotes, coffee.buyAgain),
    back,
  );
});

verdictRoutes.post('/coffees/:id/verdict', async (c) => {
  const found = await loadCoffee(c);
  if (!found) return notFoundPage(c);
  const back = backTo(c, `/coffees/${found.coffee.id}`);
  // A bag was added since the form was opened: the verdict belongs on it, so ask again there.
  if (found.bag) return goTo(c, `/bags/${found.bag.id}/verdict?back=${encodeURIComponent(back)}`);
  const on = { coffee: found.coffee, bag: null };
  const d = await posted(c, on, back);
  if ('problem' in d) return d.problem;
  await c.var.db
    .updateTable('coffees')
    .set({
      verdictRating: d.rating,
      buyAgain: d.buyAgain,
      verdictNotes: d.notes,
      ...(d.rating !== null ? { wantToTry: 0 } : {}),
      updatedAt: nowString(c.var.clock),
    })
    .where('id', '=', found.coffee.id)
    .execute();
  return saved(c, back, d.rating, found.coffee.id);
});
