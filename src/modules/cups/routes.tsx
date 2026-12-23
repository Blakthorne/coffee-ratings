// Logging, viewing, editing and deleting a cup brewed at home.
import { type Context, Hono } from 'hono';
import type { Family } from '../../domain/families.ts';
import {
  DRINK_LABELS,
  EXTRACTION_LABELS,
  label,
  labelOrOther,
  MILK_LABELS,
  STRENGTH_LABELS,
} from '../../domain/labels.ts';
import { showRating } from '../../domain/rating.ts';
import {
  showDose,
  showDuration,
  showMoney,
  showTemperature,
  showWater,
  tempSymbol,
} from '../../domain/units.ts';
import type { AppEnv } from '../../env.ts';
import { photosOf, syncPhotos } from '../../photos/store.ts';
import { formatDate, formatTime, nowString } from '../../time/time.ts';
import { emptyForm, type FormState, many } from '../../ui/fields.tsx';
import { readForm } from '../../ui/form.ts';
import { paramId, queryId } from '../../ui/http.ts';
import {
  BlankLabel,
  ButtonLink,
  DeleteSheet,
  Facts,
  Group,
  Header,
  HeaderButton,
  PhotoStrip,
  Sheet,
  SheetCancel,
  SheetRow,
} from '../../ui/kit.tsx';
import { renderPage } from '../../ui/layout.tsx';
import { notFoundPage } from '../../ui/pages.tsx';
import { goTo } from '../../ui/requests.ts';
import { withToast } from '../../ui/toasts.ts';
import { flavorIds } from '../catalog/queries.ts';
import { sentFrom } from '../friends/queries.ts';
import { offerToTell } from '../friends/routes.tsx';
import { SendButton, SentTo } from '../friends/views.tsx';
import { cupTitle } from './describe.ts';
import { cafeCupRoutes, chosenFromRecipe } from './extras.tsx';
import { type Chosen, type CupContext, cupFormPage, loadCupContext, parseCup, safeBack } from './form.tsx';
import { type CupDetail, cupById, cupFlavorNames } from './queries.ts';

export const cupRoutes = new Hono<AppEnv>();

function noBrewerPage(c: Context<AppEnv>, bagId: number) {
  return renderPage(
    c,
    { title: 'Log a cup', bar: 'tabs' },
    <>
      <Header title="Log a cup" back={{ href: '/', label: 'Back to Home' }} />
      <main class="kx-page__body">
        <BlankLabel
          caps="No brewer yet"
          line="Your brewer goes here"
          help="Add what you brew with, and the cup form will know which rows to show."
          action={
            <ButtonLink href={`/gear/brewers/new?then=cup&bag=${bagId}`} icon="add">
              Add a brewer
            </ButtonLink>
          }
        />
      </main>
    </>,
  );
}

/** Picks the bag for a cup started from a coffee: its most recently used open bag. */
async function openBagOf(c: Context<AppEnv>, coffeeId: number): Promise<number | null> {
  const row = await c.var.db
    .selectFrom('bags')
    .select('id')
    .where('coffeeId', '=', coffeeId)
    .where('finishedOn', 'is', null)
    .orderBy((eb) => eb.fn.coalesce('openedOn', 'purchasedOn', 'roastDate'), 'desc')
    .orderBy('id', 'desc')
    .executeTakeFirst();
  return row?.id ?? null;
}

const chosenFromCup = (cup: CupDetail): Chosen => ({
  block: cup,
  label: `your cup on ${cup.drankOn}`,
  brewerId: cup.brewerId,
  grinderId: cup.grinderId,
  grindText: cup.grindText,
  recipeId: cup.recipeId,
});

cupRoutes.get('/cups/new', async (c) => {
  if (c.req.query('at') === 'cafe') return cafeCupRoutes.newCafeCup(c);
  const today = c.var.today;
  let bagId = queryId(c, 'bag');
  const coffeeId = queryId(c, 'coffee');
  const fromId = queryId(c, 'from');
  const from = fromId ? await cupById(c.var.db, fromId) : undefined;
  if (!bagId && from?.bagId) bagId = from.bagId;
  if (!bagId && coffeeId) {
    bagId = await openBagOf(c, coffeeId);
    if (!bagId) return goTo(c, `/coffees/${coffeeId}/bags/new?then=cup`);
  }
  if (!bagId) return goTo(c, '/log');
  let chosen: Chosen | null = from && from.kind === 'home' ? chosenFromCup(from) : null;
  if (chosen && from) chosen.label = `your cup on ${formatDate(from.drankOn, today)}`;
  const recipe = await chosenFromRecipe(c, queryId(c, 'recipe'));
  if (recipe) chosen = recipe;
  const ctx = await loadCupContext(
    c,
    {
      bagId,
      brewerId: queryId(c, 'brewer') ?? recipe?.brewerId ?? null,
      grinderId: queryId(c, 'grinder'),
      back: c.req.query('back') ?? (coffeeId ? `/coffees/${coffeeId}` : '/'),
    },
    chosen,
    null,
  );
  if (ctx === 'no-bag') return notFoundPage(c);
  if (ctx === 'no-brewer') return noBrewerPage(c, bagId);
  return cupFormPage(c, ctx, emptyForm(ctx.values));
});

async function saveFlavors(c: Context<AppEnv>, cupId: number, names: string[]) {
  const ids = await flavorIds(c.var.db, names);
  await c.var.db.deleteFrom('cupFlavors').where('cupId', '=', cupId).execute();
  if (ids.length) {
    await c.var.db
      .insertInto('cupFlavors')
      .values([...new Set(ids)].map((flavorId) => ({ cupId, flavorId })))
      .execute();
  }
}

/** Reads the posted bag, brewer and grinder back into a form context. */
async function postedContext(c: Context<AppEnv>, values: FormState['values'], cup: CupDetail | null) {
  const num = (k: string) => {
    const v = values[k];
    const s = Array.isArray(v) ? v[0] : v;
    return s && /^\d+$/.test(s) ? Number(s) : null;
  };
  const bagId = cup?.bagId ?? num('bag');
  if (!bagId) return null;
  const ctx = await loadCupContext(
    c,
    { bagId, brewerId: num('brewer'), grinderId: num('grinder'), back: String(values.back ?? '') },
    null,
    cup,
  );
  return typeof ctx === 'string' ? null : ctx;
}

async function saveCup(c: Context<AppEnv>, cup: CupDetail | null) {
  const values = await readForm(c);
  const ctx = await postedContext(c, values, cup);
  if (!ctx) return notFoundPage(c);
  const parsed = parseCup(values, ctx, c.var.settings.temperatureUnit);
  if (!parsed.ok) return cupFormPage(c, ctx, { values, errors: parsed.errors }, 422);
  const { flavors, ...d } = parsed.data;
  const recipeRaw = values.recipe;
  const recipeId = typeof recipeRaw === 'string' && /^\d+$/.test(recipeRaw) ? Number(recipeRaw) : null;
  const row = {
    ...d,
    kind: 'home' as const,
    coffeeId: ctx.bag.coffeeId,
    bagId: ctx.bag.id,
    brewerId: ctx.brewer.id,
    family: ctx.family as Family,
    recipeId: cup ? cup.recipeId : recipeId,
  };
  let id: number;
  if (cup) {
    await c.var.db
      .updateTable('cups')
      .set({ ...row, updatedAt: nowString(c.var.clock) })
      .where('id', '=', cup.id)
      .execute();
    id = cup.id;
  } else {
    const created = await c.var.db.insertInto('cups').values(row).returning('id').executeTakeFirstOrThrow();
    id = created.id;
  }
  await saveFlavors(c, id, flavors);
  await syncPhotos(c.var.db, c.var.photos, { cupId: id }, many(values, 'photo'));
  // A bag that gets a cup is open, if nobody said so.
  if (!ctx.bag.openedOn) {
    await c.var.db.updateTable('bags').set({ openedOn: d.drankOn }).where('id', '=', ctx.bag.id).execute();
  }
  // The bag's verdict, when the form's row was moved. Left empty, the verdict stays as it was.
  if (parsed.bagVerdict !== undefined && parsed.bagVerdict !== ctx.bag.verdictRating) {
    await c.var.db
      .updateTable('bags')
      .set({ verdictRating: parsed.bagVerdict, updatedAt: nowString(c.var.clock) })
      .where('id', '=', ctx.bag.id)
      .execute();
  }
  const back = cup ? safeBack(String(values.back ?? `/cups/${id}`)) : ctx.back;
  const next = withToast(back, cup ? 'cup-updated' : 'cup-saved', `/cups/${id}`);
  return goTo(c, parsed.bagVerdict ? await offerToTell(c, next, { coffeeId: ctx.bag.coffeeId }) : next);
}

cupRoutes.post('/cups', (c) => saveCup(c, null));

// ---------- a cup's page ----------
export async function cupPage(c: Context<AppEnv>, cup: CupDetail) {
  const { today, settings } = c.var;
  const flavors = await cupFlavorNames(c.var.db, cup.id);
  const photos = await photosOf(c.var.db, { cupId: cup.id });
  const unit = settings.temperatureUnit;
  const title = cupTitle({
    kind: cup.kind,
    drink: cup.drink,
    drinkOther: cup.drinkOther,
    brewerName: cup.brewerName,
    doseDg: cup.doseDg,
    waterDg: cup.waterDg,
    yieldDg: cup.yieldDg,
    family: cup.family,
  });
  const back =
    cup.kind === 'cafe' && cup.placeId
      ? { href: `/places/${cup.placeId}`, label: `Back to ${cup.placeName}` }
      : cup.coffeeId
        ? { href: `/coffees/${cup.coffeeId}`, label: `Back to ${cup.coffeeName}` }
        : { href: '/', label: 'Back to Home' };
  const when = `${formatDate(cup.drankOn, today)}${cup.drankTime ? `, ${formatTime(cup.drankTime)}` : ''}`;
  const brewAgain =
    cup.kind === 'home' && cup.bagId
      ? `/cups/new?bag=${cup.bagId}&brewer=${cup.brewerId}&from=${cup.id}&back=${encodeURIComponent(`/cups/${cup.id}`)}`
      : cup.kind === 'cafe' && cup.placeId
        ? `/cups/new?at=cafe&place=${cup.placeId}&from=${cup.id}`
        : null;
  return renderPage(
    c,
    {
      title,
      bar: 'tabs',
      tab: cup.kind === 'cafe' ? 'places' : 'home',
      extra: (
        <>
          <Sheet id="cup-menu" label="This cup">
            <div class="kx-sheet__rows">
              {brewAgain && (
                <SheetRow
                  href={brewAgain}
                  title={cup.kind === 'cafe' ? 'Order again' : 'Brew again'}
                  icon="add"
                />
              )}
              <SheetRow href={`/cups/${cup.id}/edit`} title="Edit cup" icon="edit" />
              {cup.kind === 'home' && (
                <SheetRow href={`/recipes/new?from=${cup.id}`} title="Save as a recipe" icon="favorite" />
              )}
              <button class="kx-row kx-row--destructive" type="button" data-sheet-open="delete-cup">
                <span class="kx-row__main">
                  <span class="kx-row__title">Delete cup</span>
                </span>
                <span class="kx-row__end">
                  <span class="kx-icon kx-icon--delete" aria-hidden="true" />
                </span>
              </button>
            </div>
            <SheetCancel />
          </Sheet>
          <DeleteSheet
            id="delete-cup"
            title="Delete this cup?"
            text={`Your ${formatDate(cup.drankOn, today)} cup of ${cup.coffeeName ?? cup.coffeeText ?? title} will be gone for good.`}
            action={`/cups/${cup.id}/delete`}
            confirm="Delete cup"
            keep="Keep it"
          />
        </>
      ),
    },
    <>
      <Header title={title} back={back} action={<HeaderButton sheet="cup-menu" label="More" icon="more" />} />
      <main class="kx-page__body">
        <div class="kx-card kx-card--pad">
          <div class="kx-cluster kx-cluster--between">
            <span>{when}</span>
            {cup.rating === null ? (
              <a class="kx-btn kx-btn--secondary" href={`/cups/${cup.id}/edit`}>
                Rate it
              </a>
            ) : (
              <span class="kx-figure kx-figure--score">
                <span class="kx-vh">Rating </span>
                {showRating(cup.rating)}
              </span>
            )}
          </div>
        </div>
        <PhotoStrip shas={photos} alt={cup.coffeeName ?? cup.placeName ?? title} />
        {/* A cup made at home sends its coffee; one from a café sends the café as well. */}
        <SendButton href={cup.kind === 'cafe' ? `/cups/${cup.id}/send` : `/coffees/${cup.coffeeId}/send`} />
        <Group title={cup.kind === 'cafe' ? 'The order' : 'Recipe'}>
          <Facts
            rows={[
              ['Coffee', cup.coffeeName ?? cup.coffeeText],
              ['Place', cup.placeName],
              ['Recipe', cup.recipeName],
              ['Brewer', cup.brewerName],
              [
                'Grind',
                cup.grindText
                  ? `${cup.grindText}${cup.grinderName ? ` on the ${cup.grinderName}` : ''}`
                  : null,
              ],
              ['Dose', cup.doseDg === null ? null : `${showDose(cup.doseDg)} g`],
              [
                cup.family === 'capsule' ? 'Water or milk' : 'Water',
                cup.waterDg === null ? null : `${showWater(cup.waterDg)} g`,
              ],
              ['Yield', cup.yieldDg === null ? null : `${showDose(cup.yieldDg)} g`],
              ['Time', cup.timeS === null ? null : showDuration(cup.timeS)],
              [
                'Temperature',
                cup.tempDc === null ? null : `${showTemperature(cup.tempDc, unit)} ${tempSymbol(unit)}`,
              ],
              ['Technique', cup.technique],
              [
                'Drink',
                cup.drink && cup.drink !== 'filter'
                  ? labelOrOther(DRINK_LABELS, cup.drink, cup.drinkOther)
                  : null,
              ],
              ['Milk', labelOrOther(MILK_LABELS, cup.milk, cup.milkOther)],
              ['Iced', cup.isIced ? 'Yes' : null],
              [
                'Price',
                cup.priceCents !== null && cup.priceCurrency
                  ? showMoney(cup.priceCents, cup.priceCurrency)
                  : null,
              ],
            ]}
          />
        </Group>
        {(cup.extraction || cup.strength || flavors.length > 0) && (
          <Group title="How was it?">
            <Facts
              rows={[
                ['Extraction', label(EXTRACTION_LABELS, cup.extraction)],
                ['Strength', label(STRENGTH_LABELS, cup.strength)],
              ]}
            />
            {flavors.length > 0 && (
              <ul class="kx-tags" aria-label="Flavors">
                {flavors.map((f) => (
                  <li>
                    <span class="kx-tag">{f}</span>
                  </li>
                ))}
              </ul>
            )}
          </Group>
        )}
        {cup.notes && (
          <Group title="Notes">
            <div class="kx-card kx-card--pad">{cup.notes}</div>
          </Group>
        )}
        {cup.nextTime && (
          <Group title="Next time">
            <div class="kx-card kx-card--pad">{cup.nextTime}</div>
          </Group>
        )}
        <SentTo c={c} sent={await sentFrom(c.var.db, { cupId: cup.id })} />
      </main>
    </>,
  );
}

cupRoutes.get('/cups/:id', async (c) => {
  const id = paramId(c);
  const cup = id ? await cupById(c.var.db, id) : undefined;
  if (!cup) return notFoundPage(c);
  return cupPage(c, cup);
});

cupRoutes.get('/cups/:id/edit', async (c) => {
  const id = paramId(c);
  const cup = id ? await cupById(c.var.db, id) : undefined;
  if (!cup) return notFoundPage(c);
  if (cup.kind === 'cafe') return cafeCupRoutes.editCafeCup(c, cup);
  const ctx = await loadCupContext(
    c,
    {
      bagId: cup.bagId as number,
      brewerId: queryId(c, 'brewer'),
      grinderId: queryId(c, 'grinder'),
      back: c.req.query('back') ?? `/cups/${cup.id}`,
    },
    null,
    cup,
  );
  if (typeof ctx === 'string') return notFoundPage(c);
  return cupFormPage(c, ctx as CupContext, emptyForm(ctx.values));
});

cupRoutes.post('/cups/:id', async (c) => {
  const id = paramId(c);
  const cup = id ? await cupById(c.var.db, id) : undefined;
  if (!cup) return notFoundPage(c);
  if (cup.kind === 'cafe') return cafeCupRoutes.saveCafeCup(c, cup);
  return saveCup(c, cup);
});

cupRoutes.post('/cups/:id/delete', async (c) => {
  const id = paramId(c);
  const cup = id ? await cupById(c.var.db, id) : undefined;
  if (!cup) return notFoundPage(c);
  await c.var.db.deleteFrom('cups').where('id', '=', cup.id).execute();
  const back = cup.coffeeId ? `/coffees/${cup.coffeeId}` : cup.placeId ? `/places/${cup.placeId}` : '/';
  return goTo(c, withToast(back, 'cup-deleted'));
});
