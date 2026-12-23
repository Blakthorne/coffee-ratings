// A cup ordered at a café: a place and a drink, the same rating and tasting as a home
// cup, and no recipe numbers. It never appears in a coffee's dial-in history.
import { type Context, Hono } from 'hono';
import { sql } from 'kysely';
import { z } from 'zod';
import { DRINK_LABELS, MILK_LABELS } from '../../domain/labels.ts';
import { ratingFromParts, ratingParts } from '../../domain/rating.ts';
import { showMoneyInput } from '../../domain/units.ts';
import type { AppEnv } from '../../env.ts';
import { photosOf, syncPhotos } from '../../photos/store.ts';
import { localTime, nowString } from '../../time/time.ts';
import {
  Chips,
  ErrorSummary,
  emptyForm,
  type FormState,
  many,
  OtherField,
  PhotoInput,
  PickerField,
  RatingInput,
  SelectField,
  Switch,
  TextArea,
  TextField,
  Tiles,
  type Values,
} from '../../ui/fields.tsx';
import {
  check,
  checkbox,
  list,
  localDate,
  money,
  oneOf,
  otherName,
  readForm,
  text,
  localTime as timeRule,
  wholeNumber,
  withoutStrayOthers,
} from '../../ui/form.ts';
import { queryId } from '../../ui/http.ts';
import { Group, Header } from '../../ui/kit.tsx';
import { renderPage } from '../../ui/layout.tsx';
import { goTo } from '../../ui/requests.ts';
import { withToast } from '../../ui/toasts.ts';
import { flavorIds } from '../catalog/queries.ts';
import { offerToTell } from '../friends/routes.tsx';
import { safeBack } from './form.tsx';
import { type CupDetail, cupById, cupFlavorNames, flavorChoices } from './queries.ts';

type PlaceOption = { id: number; name: string };

async function placeOptions(c: Context<AppEnv>): Promise<PlaceOption[]> {
  const r = await sql<PlaceOption>`
    select p.id, p.name from places p
    order by (select max(u.drank_on) from cups u where u.place_id = p.id) desc nulls last, p.name collate nocase`.execute(
    c.var.db,
  );
  return r.rows;
}

async function lastCafeCup(c: Context<AppEnv>, placeId: number | null) {
  const r = await sql<{
    placeId: number;
    drink: string | null;
    drinkOther: string | null;
    milk: string | null;
    milkOther: string | null;
    isIced: number;
  }>`
    select u.place_id, u.drink, u.drink_other, u.milk, u.milk_other, u.is_iced from cups u
    where u.kind = 'cafe' and (${placeId} is null or u.place_id = ${placeId})
    order by u.drank_on desc, u.drank_time desc nulls last, u.id desc limit 1`.execute(c.var.db);
  return r.rows[0] ?? null;
}

async function coffeeNames(c: Context<AppEnv>): Promise<string[]> {
  const rows = await c.var.db.selectFrom('coffees').select('name').orderBy('name').execute();
  return [...new Set(rows.map((r) => r.name))];
}

type CafeContext = { cupId: number | null; places: PlaceOption[]; back: string; flavors: string[] };

async function cafePage(c: Context<AppEnv>, ctx: CafeContext, form: FormState, status = 200) {
  const editing = ctx.cupId !== null;
  const today = c.var.today;
  const coffees = await coffeeNames(c);
  const backLabel =
    ctx.back === '/' ? 'Back to Home' : ctx.back.startsWith('/places/') ? 'Back to the place' : 'Back';
  return renderPage(
    c,
    {
      title: editing ? 'Edit cup' : 'Log a café cup',
      bar: 'save',
      form: { action: editing ? `/cups/${ctx.cupId}` : '/cups/cafe', save: 'Save cup' },
    },
    <>
      <Header title={editing ? 'Edit cup' : 'Log a café cup'} back={{ href: ctx.back, label: backLabel }} />
      <main class="kx-page__body">
        <ErrorSummary form={form} what="this cup" />
        <input type="hidden" name="back" value={ctx.back} />
        {!editing && <input type="hidden" name="drank_on" value={String(form.values.drank_on ?? today)} />}
        {!editing && <input type="hidden" name="drank_time" value={String(form.values.drank_time ?? '')} />}
        <Group title="The order">
          <div class="kx-card kx-rows">
            {ctx.places.length > 0 && (
              <PickerField
                form={form}
                name="place"
                label="Place"
                options={ctx.places.map((p) => ({ value: String(p.id), label: p.name }))}
              />
            )}
            <TextField
              form={form}
              name="new_place"
              label={ctx.places.length > 0 ? 'Or a new place' : 'Place'}
              words
              placeholder="Corner Counter"
              maxlength={120}
            />
            <SelectField
              form={form}
              name="drink"
              label="Drink"
              options={Object.entries(DRINK_LABELS).map(([value, l]) => ({ value, label: l }))}
              blank={form.values.drink ? undefined : 'Choose one'}
              row
            />
            <OtherField form={form} list="drink" label="Which drink?" placeholder="Gibraltar, cortadito" />
            <SelectField
              form={form}
              name="milk"
              label="Milk"
              options={Object.entries(MILK_LABELS).map(([value, l]) => ({ value, label: l }))}
              blank="None"
              row
            />
            <OtherField form={form} list="milk" label="Which milk?" placeholder="Coconut, macadamia" />
            <Switch form={form} name="iced" label="Iced" />
            <TextField
              form={form}
              name="coffee"
              label="Coffee"
              words
              list="coffee-names"
              placeholder="If you know it"
              maxlength={160}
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
          </div>
          <datalist id="coffee-names">
            {coffees.map((n) => (
              <option value={n} />
            ))}
          </datalist>
        </Group>
        <Group title="How was it?">
          <div class="kx-card kx-card--pad">
            <div class="kx-stack kx-stack--lg">
              <RatingInput form={form} />
              <Tiles
                form={form}
                name="extraction"
                label="Extraction"
                options={[
                  { value: 'sour', label: 'Sour' },
                  { value: 'balanced', label: 'Balanced' },
                  { value: 'bitter', label: 'Bitter' },
                ]}
                clearable
              />
              <Tiles
                form={form}
                name="strength"
                label="Strength"
                options={[
                  { value: 'weak', label: 'Weak' },
                  { value: 'balanced', label: 'Balanced' },
                  { value: 'strong', label: 'Strong' },
                ]}
                clearable
              />
              <Chips
                form={form}
                name="flavor"
                label="Flavors"
                options={ctx.flavors.map((n) => ({ value: n, label: n }))}
              />
              <TextField
                form={form}
                name="flavors_more"
                label="More flavors"
                placeholder="panela, rose hip"
                maxlength={300}
              />
            </div>
          </div>
        </Group>
        <Group title="Notes">
          <TextArea
            form={form}
            name="notes"
            label="Notes"
            placeholder="What did it taste like?"
            maxlength={4000}
          />
        </Group>
        <Group title="Photos">
          <PhotoInput form={form} alt="Café cup" />
        </Group>
        {editing && (
          <Group title="When">
            <div class="kx-card kx-rows">
              <TextField form={form} name="drank_on" label="Day" type="date" row />
              <TextField form={form} name="drank_time" label="Time" type="time" row />
            </div>
          </Group>
        )}
      </main>
    </>,
    status,
  );
}

const DRINKS = Object.keys(DRINK_LABELS);
const MILKS = Object.keys(MILK_LABELS);

const schema = z.object({
  place: text({ max: 12 }),
  new_place: text({ max: 120 }),
  drink: oneOf(DRINKS, 'Pick what you ordered.'),
  drink_other: otherName(),
  milk: oneOf(MILKS),
  milk_other: otherName(),
  iced: checkbox(),
  coffee: text({ max: 160 }),
  price: money(),
  rating: wholeNumber({ min: 1, max: 10, message: 'Pick a number from 1 to 10.' }),
  rating_half: checkbox(),
  extraction: oneOf(['sour', 'balanced', 'bitter'] as const),
  strength: oneOf(['weak', 'balanced', 'strong'] as const),
  flavor: list(),
  flavors_more: text({ max: 300 }),
  notes: text({ max: 4000 }),
  drank_on: localDate({ needed: 'Pick the day you had it.' }),
  drank_time: timeRule(),
});

async function context(c: Context<AppEnv>, cup: CupDetail | null, back: string): Promise<CafeContext> {
  const tasted = cup ? await cupFlavorNames(c.var.db, cup.id) : [];
  const flavors = await flavorChoices(c.var.db, cup?.coffeeId ?? null, tasted);
  return { cupId: cup?.id ?? null, places: await placeOptions(c), back, flavors: flavors.names };
}

async function newCafeCup(c: Context<AppEnv>) {
  const fromId = queryId(c, 'from');
  const from = fromId ? await cupById(c.var.db, fromId) : undefined;
  const placeId = queryId(c, 'place') ?? (from?.kind === 'cafe' ? from.placeId : null);
  const last = from?.kind === 'cafe' ? from : await lastCafeCup(c, placeId);
  const fallbackPlace = placeId ?? (await lastCafeCup(c, null))?.placeId ?? null;
  const values: Values = {
    place: fallbackPlace ? String(fallbackPlace) : '',
    drink: last?.drink ?? '',
    drink_other: last?.drinkOther ?? '',
    milk: last?.milk ?? '',
    milk_other: last?.milkOther ?? '',
    iced: last?.isIced ? '1' : '',
    drank_on: c.var.today,
    drank_time: localTime(c.var.clock, c.var.settings.timeZone),
  };
  const back = safeBack(c.req.query('back') ?? (placeId ? `/places/${placeId}` : '/'));
  return cafePage(c, await context(c, null, back), emptyForm(values));
}

async function editCafeCup(c: Context<AppEnv>, cup: CupDetail) {
  const parts = cup.rating === null ? null : ratingParts(cup.rating);
  const values: Values = {
    place: cup.placeId ? String(cup.placeId) : '',
    drink: cup.drink ?? '',
    drink_other: cup.drinkOther ?? '',
    milk: cup.milk ?? '',
    milk_other: cup.milkOther ?? '',
    iced: cup.isIced ? '1' : '',
    coffee: cup.coffeeName ?? cup.coffeeText ?? '',
    price: cup.priceCents === null ? '' : showMoneyInput(cup.priceCents),
    rating: parts ? String(parts.whole) : '',
    rating_half: parts?.half ? '1' : '',
    extraction: cup.extraction ?? '',
    strength: cup.strength ?? '',
    notes: cup.notes ?? '',
    drank_on: cup.drankOn,
    drank_time: cup.drankTime ?? '',
    flavor: await cupFlavorNames(c.var.db, cup.id),
    photo: await photosOf(c.var.db, { cupId: cup.id }),
  };
  const back = safeBack(c.req.query('back') ?? `/cups/${cup.id}`);
  return cafePage(c, await context(c, cup, back), emptyForm(values));
}

async function saveCafeCup(c: Context<AppEnv>, cup: CupDetail | null) {
  const values = await readForm(c);
  const back = safeBack(String(values.back ?? (cup ? `/cups/${cup.id}` : '/')));
  const ctx = await context(c, cup, back);
  const parsed = check(schema, withoutStrayOthers(values, ['drink', 'milk']));
  const errors: Record<string, string> = parsed.ok ? {} : { ...(parsed.errors as Record<string, string>) };
  const d = parsed.ok ? parsed.data : null;
  const pickedId = d?.place && /^\d+$/.test(d.place) ? Number(d.place) : null;
  const picked = pickedId ? ctx.places.find((p) => p.id === pickedId) : undefined;
  if (d && !d.new_place && !picked) errors.place = 'Pick where you had it, or type a new place.';
  if (d && d.drink === null) errors.drink = 'Pick what you ordered.';
  if (d && d.rating === 10 && d.rating_half) errors.rating = '10 is the top of the scale, so it has no half.';
  if (!d || Object.keys(errors).length) {
    if (errors.place && ctx.places.length === 0) {
      errors.new_place = errors.place;
      delete errors.place;
    }
    return cafePage(c, ctx, { values, errors }, 422);
  }

  const { db, clock, settings } = c.var;
  const saved = await c.var.transaction(async (trx) => {
    let placeId = picked?.id ?? null;
    if (d.new_place) {
      const existing = await trx
        .selectFrom('places')
        .select('id')
        .where('name', '=', d.new_place)
        .executeTakeFirst();
      placeId =
        existing?.id ??
        (
          await trx
            .insertInto('places')
            .values({ name: d.new_place, kind: 'cafe' })
            .returning('id')
            .executeTakeFirstOrThrow()
        ).id;
    }
    const known = d.coffee
      ? await trx.selectFrom('coffees').select('id').where('name', '=', d.coffee).executeTakeFirst()
      : undefined;
    const row = {
      kind: 'cafe' as const,
      drankOn: d.drank_on as string,
      drankTime: d.drank_time,
      placeId,
      drink: d.drink,
      drinkOther: d.drink_other,
      milk: d.milk,
      milkOther: d.milk_other,
      isIced: d.iced ? 1 : 0,
      coffeeId: known?.id ?? null,
      coffeeText: known ? null : d.coffee,
      priceCents: d.price,
      priceCurrency: d.price === null ? null : settings.currency,
      rating: d.rating === null ? null : ratingFromParts(d.rating, d.rating_half),
      extraction: d.extraction,
      strength: d.strength,
      notes: d.notes,
    };
    if (cup) {
      await trx
        .updateTable('cups')
        .set({ ...row, updatedAt: nowString(clock) })
        .where('id', '=', cup.id)
        .execute();
      return { ...row, id: cup.id };
    }
    const added = await trx.insertInto('cups').values(row).returning('id').executeTakeFirstOrThrow();
    return { ...row, id: added.id };
  });
  const { id } = saved;
  const names = [...d.flavor, ...(d.flavors_more ?? '').split(/[,;·\n]/)]
    .map((s) => s.trim())
    .filter(Boolean);
  const ids = await flavorIds(db, names);
  await db.deleteFrom('cupFlavors').where('cupId', '=', id).execute();
  if (ids.length) {
    await db
      .insertInto('cupFlavors')
      .values([...new Set(ids)].map((flavorId) => ({ cupId: id, flavorId })))
      .execute();
  }
  await syncPhotos(db, c.var.photos, { cupId: id }, many(values, 'photo'));
  const next = withToast(back, cup ? 'cup-updated' : 'cup-saved', `/cups/${id}`);
  return goTo(c, saved.rating === null ? next : await offerToTell(c, next, { placeId: saved.placeId }));
}

export const cafeCups = { newCafeCup, editCafeCup, saveCafeCup };

export const cafeRoutes = new Hono<AppEnv>();
cafeRoutes.post('/cups/cafe', (c) => saveCafeCup(c, null));
