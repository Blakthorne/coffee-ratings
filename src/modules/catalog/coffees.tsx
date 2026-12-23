// Coffees: the list, a coffee's page, adding one with its first bag in one form, and
// editing every detail.
import { type Context, Hono } from 'hono';
import { z } from 'zod';
import type { Db } from '../../db/client.ts';
import {
  CAFFEINE_LABELS,
  COUNTRIES,
  countryName,
  FORM_LABELS,
  isCountry,
  label,
  labelOrOther,
  PROCESS_LABELS,
  ROAST_FOR_LABELS,
  ROAST_LEVEL_LABELS,
} from '../../domain/labels.ts';
import { showAverage, showRating } from '../../domain/rating.ts';
import { showMeters } from '../../domain/units.ts';
import type { AppEnv } from '../../env.ts';
import { photosOf, syncPhotos } from '../../photos/store.ts';
import { nowString } from '../../time/time.ts';
import {
  ErrorSummary,
  emptyForm,
  type FormState,
  many,
  OtherField,
  PhotoInput,
  SelectField,
  Switch,
  TextField,
  Tiles,
} from '../../ui/fields.tsx';
import {
  check,
  checkbox,
  localDate,
  money,
  oneOf,
  otherName,
  readForm,
  requiredText,
  text,
  url,
  wholeNumber,
  withoutStrayOthers,
} from '../../ui/form.ts';
import { isUniqueError, paramId } from '../../ui/http.ts';
import {
  BlankLabel,
  ButtonLink,
  DeleteSheet,
  EmptyLine,
  Facts,
  Figure,
  Group,
  Header,
  HeaderLink,
  Row,
  RowEndIcon,
  Rows,
} from '../../ui/kit.tsx';
import { renderPage } from '../../ui/layout.tsx';
import { notFoundPage } from '../../ui/pages.tsx';
import { goTo } from '../../ui/requests.ts';
import { withToast } from '../../ui/toasts.ts';
import { sentFrom } from '../friends/queries.ts';
import { FromFriends, SendButton, SentTo } from '../friends/views.tsx';
import { BagVerdict, bagCupsSub, bagTitle } from './bags.tsx';
import { coffeeExtras } from './extras.tsx';
import {
  bagsOfCoffee,
  coffeeById,
  coffeeFigures,
  coffeeFlavorNames,
  coffeeVarietyNames,
  findOrCreateRoaster,
  flavorIds,
  knownCoffee,
  listCoffees,
  roasterNames,
  splitList,
  varietyIds,
  varietyNames,
} from './queries.ts';
import { CoffeeLabel } from './views.tsx';

export const coffeeRoutes = new Hono<AppEnv>();

const COUNTRY_OPTIONS = COUNTRIES.map((c) => ({ value: c.code, label: c.name }));
const PROCESS_CODES = Object.keys(PROCESS_LABELS);
const PROCESS_OPTIONS = PROCESS_CODES.map((p) => ({ value: p, label: PROCESS_LABELS[p] ?? p }));
const options = (map: Record<string, string>) =>
  Object.entries(map).map(([value, l]) => ({ value, label: l }));

/** The figure a list shows: the verdict, or the home-cup average until there is one. */
export function listFigure(c: { verdictRating: number | null; avgRating: number | null }): string | null {
  if (c.verdictRating !== null) return showRating(c.verdictRating);
  return c.avgRating === null ? null : showAverage(c.avgRating);
}

// ---------- the list ----------
const FILTERS = [
  { value: 'want', label: 'Want to try' },
  { value: 'again', label: 'Buy again' },
  { value: 'open', label: 'Open bags' },
  { value: 'top', label: '8 and up' },
] as const;

coffeeRoutes.get('/coffees', async (c) => {
  const q = (c.req.query('q') ?? '').trim().slice(0, 80);
  const chosen = new Set(c.req.queries('show') ?? []);
  const any = await c.var.db.selectFrom('coffees').select('id').limit(1).executeTakeFirst();
  const header = (
    <Header title="Coffees" action={<HeaderLink href="/coffees/new" label="Add a coffee" icon="add" />} />
  );
  if (!any) {
    return renderPage(
      c,
      { title: 'Coffees', bar: 'tabs', tab: 'coffees' },
      <>
        {header}
        <main class="kx-page__body">
          <BlankLabel
            caps="Nothing here yet"
            line="Your first bag goes here"
            help="Let's add the one you're drinking now."
            action={
              <ButtonLink href="/coffees/new" icon="add">
                Add a coffee
              </ButtonLink>
            }
          />
        </main>
      </>,
    );
  }
  const coffees = await listCoffees(c.var.db, {
    q: q || null,
    wantToTry: chosen.has('want'),
    buyAgain: chosen.has('again') ? 'yes' : null,
    open: chosen.has('open'),
    minRating: chosen.has('top') ? 16 : null,
  });
  return renderPage(
    c,
    { title: 'Coffees', bar: 'tabs', tab: 'coffees' },
    <>
      {header}
      <main class="kx-page__body">
        <search>
          <form
            method="get"
            action="/coffees"
            class="kx-stack kx-stack--sm"
            hx-get="/coffees"
            hx-trigger="input delay:300ms, search"
            hx-target="#coffee-results"
            hx-select="#coffee-results"
            hx-swap="outerHTML"
            hx-push-url="true"
          >
            <div class="kx-field">
              <label class="kx-vh" for="f-q">
                Search coffees
              </label>
              <input
                class="kx-input"
                id="f-q"
                name="q"
                type="search"
                value={q}
                placeholder="Roaster, coffee, country or process"
                autocomplete="off"
                enterkeyhint="search"
              />
            </div>
            {/* biome-ignore lint/a11y/useSemanticElements: the spec's chip group is a div with role group */}
            <div class="kx-chips" role="group" aria-label="Show only">
              {FILTERS.map((f) => (
                <label class="kx-chip">
                  <input type="checkbox" name="show" value={f.value} checked={chosen.has(f.value)} />
                  <span>{f.label}</span>
                </label>
              ))}
            </div>
          </form>
        </search>
        <div id="coffee-results">
          {coffees.length > 0 ? (
            <Rows>
              {coffees.map((k) => (
                <Row
                  href={`/coffees/${k.id}`}
                  title={k.name}
                  sub={[
                    k.roasterName,
                    countryName(k.country),
                    labelOrOther(PROCESS_LABELS, k.process, k.processOther),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                  end={<Figure value={listFigure(k)} />}
                />
              ))}
            </Rows>
          ) : (
            <EmptyLine>
              {q
                ? `Nothing matches "${q}". Try a roaster or a country instead.`
                : 'No coffees fit that yet. Try fewer filters.'}
            </EmptyLine>
          )}
        </div>
      </main>
    </>,
  );
});

// ---------- a coffee's page ----------
async function coffeePage(c: Context<AppEnv>) {
  const id = paramId(c);
  const { db, today } = c.var;
  const coffee = id ? await coffeeById(db, id) : undefined;
  if (!coffee || !id) return notFoundPage(c);
  const [figures, notes, varieties, bags] = await Promise.all([
    coffeeFigures(db, id),
    coffeeFlavorNames(db, id),
    coffeeVarietyNames(db, id),
    bagsOfCoffee(db, id),
  ]);
  const altitude =
    coffee.altitudeMinM && coffee.altitudeMaxM && coffee.altitudeMinM !== coffee.altitudeMaxM
      ? `${showMeters(coffee.altitudeMinM)} to ${showMeters(coffee.altitudeMaxM)}`.replace(' m to', ' to')
      : (coffee.altitudeMinM ?? coffee.altitudeMaxM)
        ? showMeters((coffee.altitudeMinM ?? coffee.altitudeMaxM) as number)
        : null;
  const roast = [
    label(ROAST_LEVEL_LABELS, coffee.roastLevel),
    coffee.roastFor ? label(ROAST_FOR_LABELS, coffee.roastFor)?.toLowerCase() : null,
  ]
    .filter(Boolean)
    .join(', ');
  const extras = await coffeeExtras(c, id, figures.cupCount, bags);
  const about: [string, string | null][] = [
    ['Variety', varieties.join(', ') || null],
    ['Producer', coffee.producer],
    ['Process', coffee.processDetail],
    ['Altitude', altitude],
    ['Roast', roast ? (roast[0]?.toUpperCase() ?? '') + roast.slice(1) : null],
    ['Harvest', coffee.harvest],
    ['Caffeine', coffee.caffeine === 'regular' ? null : label(CAFFEINE_LABELS, coffee.caffeine)],
    ['Blend', coffee.isBlend ? coffee.blendNotes || 'Yes' : null],
    ['Comes as', coffee.form === 'beans' ? null : label(FORM_LABELS, coffee.form)],
    ['Web page', coffee.sourceUrl ? new URL(coffee.sourceUrl).hostname.replace(/^www\./, '') : null],
  ];
  return renderPage(
    c,
    {
      title: coffee.name,
      bar: 'tabs',
      tab: 'coffees',
      logHref: `/cups/new?coffee=${id}&back=/coffees/${id}`,
    },
    <>
      <Header
        back={{ href: '/coffees', label: 'Back to Coffees' }}
        late={coffee.name}
        action={<HeaderLink href={`/coffees/${id}/edit`} label="Edit this coffee" icon="edit" />}
      />
      <main class="kx-page__body">
        <CoffeeLabel coffee={coffee} figures={figures} notes={notes} />
        {extras.photos}
        <SendButton href={`/coffees/${id}/send`} />
        <FromFriends c={c} what={{ coffeeId: id }} />
        {about.some(([, v]) => v) && (
          <Group title="About">
            <Facts rows={about} />
          </Group>
        )}
        {extras.verdict}
        <Group title="Bags">
          <Rows>
            {bags.map((b) => (
              <Row
                href={`/bags/${b.id}`}
                title={bagTitle(b, today)}
                sub={bagCupsSub(b, today)}
                end={<BagVerdict bag={b} />}
              />
            ))}
            <Row href={`/coffees/${id}/bags/new`} title="Add a bag" end={<RowEndIcon icon="add" />} />
          </Rows>
        </Group>
        {extras.history ?? (
          <Group title="Cups">
            <EmptyLine>No cups of this one yet. Log one whenever you brew it.</EmptyLine>
          </Group>
        )}
        <SentTo c={c} sent={await sentFrom(db, { coffeeId: id })} />
      </main>
    </>,
  );
}

// ---------- adding a coffee ----------
const coffeeFields = {
  roaster: requiredText({ max: 120, needed: "Who roasted it? Type the roaster's name." }),
  name: requiredText({ max: 160, needed: 'This one needs a name before it can be saved.' }),
  comes_as: oneOf(['beans', 'capsule', 'other'] as const),
  country: text({ max: 2 }).refine((v) => v === null || isCountry(v), 'Choose a country from the list.'),
  process: oneOf(PROCESS_CODES, 'Choose a process from the list.'),
  process_other: otherName(),
  notes: text({ max: 300 }),
  want_to_try: checkbox(),
};

const addSchema = z.object({
  ...coffeeFields,
  roast_date: localDate(),
  size: wholeNumber({
    min: 1,
    max: 100000,
    message: 'Try a whole number, like 250 for grams or 8 for capsules.',
  }),
  price: money(),
  opened: checkbox(),
});

async function addPage(c: Context<AppEnv>, form: FormState, then: string | null, status = 200) {
  const roasters = await roasterNames(c.var.db);
  const action = then === 'cup' ? '/coffees?then=cup' : '/coffees';
  const back =
    then === 'cup' ? { href: '/', label: 'Back to Home' } : { href: '/coffees', label: 'Back to Coffees' };
  return renderPage(
    c,
    {
      title: 'Add a coffee',
      bar: 'save',
      form: { action, save: then === 'cup' ? 'Save and log a cup' : 'Save coffee' },
    },
    <>
      <Header title="Add a coffee" back={back} />
      <main class="kx-page__body">
        <ErrorSummary form={form} what="this coffee" />
        {/* Photos lead: the bag is in your hand, and most of what follows is printed on it. */}
        <Group title="Photos" note="Snap the bag first. Most of what is asked below is printed on it.">
          <PhotoInput form={form} alt={String(form.values.name || 'The coffee')} />
        </Group>
        <Group title="The coffee">
          <div class="kx-card kx-rows">
            <TextField
              form={form}
              name="roaster"
              label="Roaster"
              words
              list="roaster-names"
              maxlength={120}
            />
            <TextField
              form={form}
              name="name"
              label="Coffee"
              words
              placeholder="As it's written on the bag"
              maxlength={160}
            />
            <SelectField
              form={form}
              name="country"
              label="Country"
              options={COUNTRY_OPTIONS}
              blank="Not sure"
            />
            <SelectField
              form={form}
              name="process"
              label="Process"
              options={PROCESS_OPTIONS}
              blank="Not sure"
            />
            <OtherField
              form={form}
              list="process"
              label="Which process?"
              placeholder="Lactic, double fermented"
            />
            <TextField
              form={form}
              name="notes"
              label="Roaster's notes"
              placeholder="blueberry, jasmine, cocoa"
              hint="As printed on the bag, separated by commas."
              maxlength={300}
            />
            <Tiles
              form={form}
              name="comes_as"
              label="Comes as"
              options={[
                { value: 'beans', label: 'Beans' },
                { value: 'capsule', label: 'Capsules' },
              ]}
            />
            <Switch
              form={form}
              name="want_to_try"
              label="Want to try"
              small="Not bought yet: no bag is added"
            />
          </div>
          <datalist id="roaster-names">
            {roasters.map((r) => (
              <option value={r} />
            ))}
          </datalist>
        </Group>
        <Group title="Your bag" note="Everything here can wait. Add details any time from the coffee's page.">
          <div class="kx-card kx-rows">
            <TextField form={form} name="roast_date" label="Roasted" type="date" row />
            <TextField
              form={form}
              name="size"
              label="Size"
              small="Grams, or capsules"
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
            <Switch form={form} name="opened" label="Opened today" />
          </div>
        </Group>
      </main>
    </>,
    status,
  );
}

coffeeRoutes.get('/coffees/new', (c) =>
  addPage(c, emptyForm({ comes_as: 'beans', opened: '1' }), c.req.query('then') === 'cup' ? 'cup' : null),
);

coffeeRoutes.post('/coffees', async (c) => {
  const values = await readForm(c);
  const then = c.req.query('then') === 'cup' ? 'cup' : null;
  const parsed = check(addSchema, withoutStrayOthers(values, ['process']));
  if (!parsed.ok) return addPage(c, { values, errors: parsed.errors }, then, 422);
  const d = parsed.data;
  const { db, today, settings } = c.var;
  const alreadyHave = () =>
    addPage(
      c,
      {
        values,
        errors: { name: `You already have ${d.name} from ${d.roaster}. Add a bag to it instead.` },
      },
      then,
      422,
    );
  let coffeeId: number;
  let bagId: number | null = null;
  let again = false;
  try {
    const result = await c.var.transaction(async (trx) => {
      const roasterId = await findOrCreateRoaster(trx, d.roaster);
      const wantsBag = !d.want_to_try || then === 'cup';
      // The same roaster and the same name is a coffee you have had before: this is a new
      // bag of it, not a second coffee. (Names compare without regard to capitals.)
      const known = await knownCoffee(trx, roasterId, d.name);
      // On the want-to-try list no bag is added, so there would be nothing new to keep.
      if (known && !wantsBag) return null;
      let id: number;
      if (known) {
        id = known.id;
        // What the coffee was missing is filled in; what it already says is left alone.
        await trx
          .updateTable('coffees')
          .set({
            ...(known.country === null && d.country ? { country: d.country } : {}),
            ...(known.process === null && d.process
              ? { process: d.process, processOther: d.process_other }
              : {}),
            wantToTry: 0,
            updatedAt: nowString(c.var.clock),
          })
          .where('id', '=', id)
          .execute();
      } else {
        const coffee = await trx
          .insertInto('coffees')
          .values({
            roasterId,
            name: d.name,
            form: d.comes_as ?? 'beans',
            country: d.country,
            process: d.process,
            processOther: d.process_other,
            wantToTry: d.want_to_try ? 1 : 0,
          })
          .returning('id')
          .executeTakeFirstOrThrow();
        id = coffee.id;
      }
      const flavors = await flavorIds(trx, splitList(d.notes));
      const hasNotes =
        known &&
        (await trx
          .selectFrom('coffeeFlavors')
          .select('flavorId')
          .where('coffeeId', '=', id)
          .limit(1)
          .executeTakeFirst());
      if (flavors.length && !hasNotes) {
        await trx
          .insertInto('coffeeFlavors')
          .values(flavors.map((flavorId) => ({ coffeeId: id, flavorId })))
          .execute();
      }
      let bag: { id: number } | null = null;
      if (wantsBag) {
        const capsules = (known ? await coffeeForm(trx, id) : d.comes_as) === 'capsule';
        bag = await trx
          .insertInto('bags')
          .values({
            coffeeId: id,
            roastDate: d.roast_date,
            openedOn: d.opened ? today : null,
            purchasedOn: today,
            sizeG: capsules ? null : d.size,
            unitCount: capsules ? d.size : null,
            priceCents: d.price,
            priceCurrency: d.price === null ? null : settings.currency,
          })
          .returning('id')
          .executeTakeFirstOrThrow();
      }
      return { coffeeId: id, bagId: bag?.id ?? null, again: !!known };
    });
    if (!result) return alreadyHave();
    coffeeId = result.coffeeId;
    bagId = result.bagId;
    again = result.again;
  } catch (err) {
    if (isUniqueError(err)) return alreadyHave();
    throw err;
  }
  // The photos taken on the form join the coffee's own; none it already has is dropped.
  const taken = many(values, 'photo');
  if (taken.length) {
    const had = again ? await photosOf(db, { coffeeId }) : [];
    await syncPhotos(db, c.var.photos, { coffeeId }, [...had, ...taken]);
  }
  if (then === 'cup' && bagId) return goTo(c, `/cups/new?bag=${bagId}`);
  return goTo(
    c,
    again && bagId
      ? withToast(`/coffees/${coffeeId}`, 'coffee-again', `/bags/${bagId}`)
      : withToast(`/coffees/${coffeeId}`, 'coffee-added'),
  );
});

/** Whether a coffee comes as beans or capsules, which decides how its bag's size is kept. */
async function coffeeForm(db: Db, id: number): Promise<string> {
  const row = await db.selectFrom('coffees').select('form').where('id', '=', id).executeTakeFirstOrThrow();
  return row.form;
}

// ---------- editing a coffee ----------
const editSchema = z
  .object({
    ...coffeeFields,
    roast_level: oneOf(Object.keys(ROAST_LEVEL_LABELS)),
    roast_for: oneOf(Object.keys(ROAST_FOR_LABELS)),
    caffeine: oneOf(['regular', 'decaf', 'half'] as const),
    is_blend: checkbox(),
    blend_notes: text({ max: 300 }),
    region: text({ max: 120 }),
    producer: text({ max: 160 }),
    process_detail: text({ max: 160 }),
    altitude_min: wholeNumber({ min: 0, max: 4000, message: 'Try meters above sea level, like 1850.' }),
    altitude_max: wholeNumber({ min: 0, max: 4000, message: 'Try meters above sea level, like 2100.' }),
    harvest: text({ max: 40 }),
    varieties: text({ max: 300 }),
    source_url: url(),
  })
  .refine((d) => d.altitude_min === null || d.altitude_max === null || d.altitude_min <= d.altitude_max, {
    path: ['altitude_max'],
    message: 'The top of the range should be the higher number.',
  });

async function editPage(
  c: Context<AppEnv>,
  form: FormState,
  id: number,
  canDelete: boolean,
  roasterId: number,
  status = 200,
) {
  const [roasters, varieties] = await Promise.all([roasterNames(c.var.db), varietyNames(c.var.db)]);
  return renderPage(
    c,
    {
      title: 'Edit coffee',
      bar: 'save',
      form: { action: `/coffees/${id}`, save: 'Save coffee' },
      extra: canDelete ? (
        <DeleteSheet
          id="delete-coffee"
          title="Delete this coffee?"
          text={`${String(form.values.name ?? 'This coffee')} and its bags will be gone for good.`}
          action={`/coffees/${id}/delete`}
          confirm="Delete coffee"
          keep="Keep it"
        />
      ) : undefined,
    },
    <>
      <Header title="Edit coffee" back={{ href: `/coffees/${id}`, label: 'Back to the coffee' }} />
      <main class="kx-page__body">
        <ErrorSummary form={form} what="this coffee" />
        <Group title="The coffee">
          <div class="kx-card kx-rows">
            <TextField
              form={form}
              name="roaster"
              label="Roaster"
              words
              list="roaster-names"
              maxlength={120}
            />
            <TextField form={form} name="name" label="Coffee" words maxlength={160} />
            <Tiles
              form={form}
              name="comes_as"
              label="Comes as"
              options={[
                { value: 'beans', label: 'Beans' },
                { value: 'capsule', label: 'Capsules' },
              ]}
            />
            <TextField
              form={form}
              name="notes"
              label="Roaster's notes"
              placeholder="blueberry, jasmine, cocoa"
              hint="As printed on the bag, separated by commas."
              maxlength={300}
            />
            <Switch
              form={form}
              name="want_to_try"
              label="Want to try"
              small="Shows this coffee on the want-to-try list"
            />
          </div>
          <datalist id="roaster-names">
            {roasters.map((r) => (
              <option value={r} />
            ))}
          </datalist>
        </Group>
        <Group title="Origin">
          <div class="kx-card kx-rows">
            <SelectField
              form={form}
              name="country"
              label="Country"
              options={COUNTRY_OPTIONS}
              blank="Not sure"
            />
            <TextField form={form} name="region" label="Region" words maxlength={120} />
            <TextField
              form={form}
              name="producer"
              label="Producer"
              words
              hint="The farm, washing station or co-op on the bag."
              maxlength={160}
            />
            <TextField
              form={form}
              name="varieties"
              label="Varieties"
              list="variety-names"
              placeholder="Bourbon, Typica"
              maxlength={300}
            />
            <SelectField
              form={form}
              name="process"
              label="Process"
              options={PROCESS_OPTIONS}
              blank="Not sure"
            />
            <OtherField
              form={form}
              list="process"
              label="Which process?"
              placeholder="Lactic, double fermented"
            />
            <TextField
              form={form}
              name="process_detail"
              label="Process details"
              placeholder="72-hour anaerobic"
              maxlength={160}
            />
            <TextField
              form={form}
              name="altitude_min"
              label="Altitude from"
              small="Meters"
              inputmode="numeric"
              size={6}
              row
            />
            <TextField
              form={form}
              name="altitude_max"
              label="Altitude to"
              small="Meters"
              inputmode="numeric"
              size={6}
              row
            />
            <TextField
              form={form}
              name="harvest"
              label="Harvest"
              placeholder="2026"
              size={8}
              row
              maxlength={40}
            />
          </div>
          <datalist id="variety-names">
            {varieties.map((v) => (
              <option value={v} />
            ))}
          </datalist>
        </Group>
        <Group title="Roast">
          <div class="kx-card kx-rows">
            <SelectField
              form={form}
              name="roast_level"
              label="Roast"
              options={options(ROAST_LEVEL_LABELS)}
              blank="Not sure"
            />
            <SelectField
              form={form}
              name="roast_for"
              label="Roasted for"
              options={options(ROAST_FOR_LABELS)}
              blank="Not sure"
            />
            <Tiles form={form} name="caffeine" label="Caffeine" options={options(CAFFEINE_LABELS)} />
            <Switch form={form} name="is_blend" label="Blend" />
            <TextField form={form} name="blend_notes" label="What's in the blend" maxlength={300} />
            <TextField
              form={form}
              name="source_url"
              label="Web page"
              type="url"
              inputmode="url"
              placeholder="roaster.example/hambela"
            />
          </div>
        </Group>
        <Group title="Photos">
          <PhotoInput form={form} alt={String(form.values.name ?? 'The coffee')} />
        </Group>
        <Rows>
          <Row
            href={`/roasters/${roasterId}/edit?back=${encodeURIComponent(`/coffees/${id}/edit`)}`}
            title="Roaster details"
            sub="City, country and web page"
            end={<RowEndIcon icon="next" />}
          />
        </Rows>
        {canDelete && (
          <div class="kx-card kx-rows">
            <button class="kx-row kx-row--destructive" type="button" data-sheet-open="delete-coffee">
              <span class="kx-row__main">
                <span class="kx-row__title">Delete this coffee</span>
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

const coffeeHasCups = async (c: Context<AppEnv>, id: number) =>
  !!(await c.var.db.selectFrom('cups').select('id').where('coffeeId', '=', id).limit(1).executeTakeFirst());

coffeeRoutes.get('/coffees/:id/edit', async (c) => {
  const id = paramId(c);
  const coffee = id ? await coffeeById(c.var.db, id) : undefined;
  if (!coffee || !id) return notFoundPage(c);
  const [notes, varieties] = await Promise.all([
    coffeeFlavorNames(c.var.db, id),
    coffeeVarietyNames(c.var.db, id),
  ]);
  const s = (v: string | number | null) => (v === null ? '' : String(v));
  return editPage(
    c,
    emptyForm({
      roaster: coffee.roasterName,
      name: coffee.name,
      comes_as: coffee.form,
      country: s(coffee.country),
      process: s(coffee.process),
      process_other: s(coffee.processOther),
      notes: notes.join(', '),
      want_to_try: coffee.wantToTry ? '1' : '',
      roast_level: s(coffee.roastLevel),
      roast_for: s(coffee.roastFor),
      caffeine: coffee.caffeine,
      is_blend: coffee.isBlend ? '1' : '',
      blend_notes: s(coffee.blendNotes),
      region: s(coffee.region),
      producer: s(coffee.producer),
      process_detail: s(coffee.processDetail),
      altitude_min: s(coffee.altitudeMinM),
      altitude_max: s(coffee.altitudeMaxM),
      harvest: s(coffee.harvest),
      varieties: varieties.join(', '),
      source_url: s(coffee.sourceUrl),
      photo: await photosOf(c.var.db, { coffeeId: id }),
    }),
    id,
    !(await coffeeHasCups(c, id)),
    coffee.roasterId,
  );
});

coffeeRoutes.post('/coffees/:id', async (c) => {
  const id = paramId(c);
  const existing = id ? await coffeeById(c.var.db, id) : undefined;
  if (!existing || !id) return notFoundPage(c);
  const values = await readForm(c);
  const canDelete = !(await coffeeHasCups(c, id));
  const parsed = check(editSchema, withoutStrayOthers(values, ['process']));
  if (!parsed.ok)
    return editPage(c, { values, errors: parsed.errors }, id, canDelete, existing.roasterId, 422);
  const d = parsed.data;
  const { db, clock } = c.var;
  try {
    await c.var.transaction(async (trx) => {
      const roasterId = await findOrCreateRoaster(trx, d.roaster);
      await trx
        .updateTable('coffees')
        .set({
          roasterId,
          name: d.name,
          form: d.comes_as ?? 'beans',
          country: d.country,
          process: d.process,
          processOther: d.process_other,
          wantToTry: d.want_to_try ? 1 : 0,
          roastLevel: d.roast_level,
          roastFor: d.roast_for,
          caffeine: d.caffeine ?? 'regular',
          isBlend: d.is_blend ? 1 : 0,
          blendNotes: d.blend_notes,
          region: d.region,
          producer: d.producer,
          processDetail: d.process_detail,
          altitudeMinM: d.altitude_min,
          altitudeMaxM: d.altitude_max,
          harvest: d.harvest,
          sourceUrl: d.source_url,
          updatedAt: nowString(clock),
        })
        .where('id', '=', id)
        .execute();
      await trx.deleteFrom('coffeeFlavors').where('coffeeId', '=', id).execute();
      const flavors = await flavorIds(trx, splitList(d.notes));
      if (flavors.length) {
        await trx
          .insertInto('coffeeFlavors')
          .values(flavors.map((flavorId) => ({ coffeeId: id, flavorId })))
          .execute();
      }
      await trx.deleteFrom('coffeeVarieties').where('coffeeId', '=', id).execute();
      const vars = await varietyIds(trx, splitList(d.varieties));
      if (vars.length) {
        await trx
          .insertInto('coffeeVarieties')
          .values(vars.map((varietyId) => ({ coffeeId: id, varietyId })))
          .execute();
      }
    });
  } catch (err) {
    if (isUniqueError(err)) {
      return editPage(
        c,
        { values, errors: { name: `You already have ${d.name} from ${d.roaster}.` } },
        id,
        canDelete,
        existing.roasterId,
        422,
      );
    }
    throw err;
  }
  await syncPhotos(db, c.var.photos, { coffeeId: id }, many(values, 'photo'));
  return goTo(c, withToast(`/coffees/${id}`, 'coffee-updated'));
});

coffeeRoutes.post('/coffees/:id/delete', async (c) => {
  const id = paramId(c);
  if (!id || !(await coffeeById(c.var.db, id))) return notFoundPage(c);
  if (await coffeeHasCups(c, id)) return goTo(c, `/coffees/${id}`);
  await c.var.db.deleteFrom('coffees').where('id', '=', id).execute();
  return goTo(c, withToast('/coffees', 'coffee-deleted'));
});

// Registered last, so /coffees/new is not read as a coffee's id.
coffeeRoutes.get('/coffees/:id', coffeePage);
