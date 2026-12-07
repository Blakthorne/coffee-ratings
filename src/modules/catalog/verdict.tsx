// A coffee's verdict: the rating set by hand for the whole coffee, usually when a bag is
// finished, with buy again and a note. Shown on the label; in a list it outranks the average.
import { type Context, Hono } from 'hono';
import { z } from 'zod';
import { goTo } from '../../auth/middleware.ts';
import { ratingFromParts, ratingParts, showAverage, showRating } from '../../domain/rating.ts';
import type { AppEnv } from '../../env.ts';
import { nowString } from '../../time/time.ts';
import { ErrorSummary, emptyForm, type FormState, RatingInput, TextArea, Tiles } from '../../ui/fields.tsx';
import { check, checkbox, oneOf, readForm, text, wholeNumber } from '../../ui/form.ts';
import { backTo, paramId } from '../../ui/http.ts';
import { Group, Header } from '../../ui/kit.tsx';
import { renderPage } from '../../ui/layout.tsx';
import { notFoundPage } from '../../ui/pages.tsx';
import { withToast } from '../../ui/toasts.ts';
import { coffeeById, coffeeFigures } from './queries.ts';
import { CompactLabel } from './views.tsx';

export const verdictRoutes = new Hono<AppEnv>();

const schema = z.object({
  rating: wholeNumber({ min: 1, max: 10, message: 'Pick a number from 1 to 10.' }),
  rating_half: checkbox(),
  buy_again: oneOf(['yes', 'maybe', 'no'] as const),
  verdict_notes: text({ max: 2000 }),
});

async function page(c: Context<AppEnv>, id: number, form: FormState, back: string, status = 200) {
  const coffee = await coffeeById(c.var.db, id);
  if (!coffee) return notFoundPage(c);
  const f = await coffeeFigures(c.var.db, id);
  const line = [
    f.bestRating === null ? null : `Best ${showRating(f.bestRating)}`,
    f.avgRating === null ? null : `Average ${showAverage(f.avgRating)}`,
  ]
    .filter(Boolean)
    .join(' · ');
  return renderPage(
    c,
    {
      title: 'Your verdict',
      bar: 'save',
      form: { action: `/coffees/${id}/verdict?back=${encodeURIComponent(back)}`, save: 'Save verdict' },
    },
    <>
      <Header title="Your verdict" back={{ href: back, label: `Back to ${coffee.name}` }} />
      <main class="kx-page__body">
        <ErrorSummary form={form} what="your verdict" />
        <CompactLabel roasterName={coffee.roasterName} name={coffee.name} line={line} />
        <Group title="All told" note="Your verdict is the figure this coffee shows in lists.">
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

verdictRoutes.get('/coffees/:id/verdict', async (c) => {
  const id = paramId(c);
  const coffee = id ? await coffeeById(c.var.db, id) : undefined;
  if (!coffee || !id) return notFoundPage(c);
  const parts = coffee.verdictRating === null ? null : ratingParts(coffee.verdictRating);
  return page(
    c,
    id,
    emptyForm({
      rating: parts ? String(parts.whole) : '',
      rating_half: parts?.half ? '1' : '',
      buy_again: coffee.buyAgain ?? '',
      verdict_notes: coffee.verdictNotes ?? '',
    }),
    backTo(c, `/coffees/${id}`),
  );
});

verdictRoutes.post('/coffees/:id/verdict', async (c) => {
  const id = paramId(c);
  if (!id || !(await coffeeById(c.var.db, id))) return notFoundPage(c);
  const back = backTo(c, `/coffees/${id}`);
  const values = await readForm(c);
  const parsed = check(schema, values);
  const errors = parsed.ok ? {} : { ...parsed.errors };
  if (parsed.ok && parsed.data.rating === 10 && parsed.data.rating_half) {
    errors.rating = '10 is the top of the scale, so it has no half.';
  }
  if (!parsed.ok || Object.keys(errors).length) return page(c, id, { values, errors }, back, 422);
  const d = parsed.data;
  await c.var.db
    .updateTable('coffees')
    .set({
      verdictRating: d.rating === null ? null : ratingFromParts(d.rating, d.rating_half),
      buyAgain: d.buy_again,
      verdictNotes: d.verdict_notes,
      // A coffee with a verdict has been tried.
      ...(d.rating !== null ? { wantToTry: 0 } : {}),
      updatedAt: nowString(c.var.clock),
    })
    .where('id', '=', id)
    .execute();
  return goTo(c, withToast(back, 'verdict-saved'));
});
