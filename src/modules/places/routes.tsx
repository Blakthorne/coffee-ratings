// Places: cafés, roasteries and shops, with favorites and want-to-visit. A place's page
// lists the cups drunk there; a café cup never appears in a coffee's dial-in history.
import { type Context, Hono } from 'hono';
import { sql } from 'kysely';
import { z } from 'zod';
import { COUNTRIES, countryName, isCountry, label, PLACE_KIND_LABELS } from '../../domain/labels.ts';
import { showAverage } from '../../domain/rating.ts';
import type { AppEnv } from '../../env.ts';
import { photosOf, syncPhotos } from '../../photos/store.ts';
import { nowString } from '../../time/time.ts';
import {
  ErrorSummary,
  emptyForm,
  type FormState,
  many,
  PhotoInput,
  SelectField,
  Switch,
  TextArea,
  TextField,
  Tiles,
} from '../../ui/fields.tsx';
import { check, checkbox, oneOf, readForm, requiredText, text, url } from '../../ui/form.ts';
import { paramId } from '../../ui/http.ts';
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
  Rows,
} from '../../ui/kit.tsx';
import { renderPage } from '../../ui/layout.tsx';
import { notFoundPage } from '../../ui/pages.tsx';
import { goTo } from '../../ui/requests.ts';
import { withToast } from '../../ui/toasts.ts';
import { findOrCreateRoaster, roasterNames } from '../catalog/queries.ts';
import { cupRating, cupSub, cupTitle } from '../cups/describe.ts';
import { cupsAtPlace } from '../cups/queries.ts';
import { FromFriends } from '../friends/views.tsx';
import { placeExtras } from './extras.tsx';

export const placeRoutes = new Hono<AppEnv>();

type PlaceSummary = {
  id: number;
  name: string;
  kind: string;
  city: string | null;
  country: string | null;
  isFavorite: number;
  wantToVisit: number;
  cups: number;
  avgRating: number | null;
  lastVisit: string | null;
};

export async function listPlaces(c: Context<AppEnv>): Promise<PlaceSummary[]> {
  const r = await sql<PlaceSummary>`
    select p.id, p.name, p.kind, p.city, p.country, p.is_favorite, p.want_to_visit,
      (select count(*) from cups u where u.place_id = p.id) as cups,
      (select avg(u.rating) from cups u where u.place_id = p.id and u.rating is not null) as avg_rating,
      (select max(u.drank_on) from cups u where u.place_id = p.id) as last_visit
    from places p
    order by last_visit desc nulls last, p.name collate nocase`.execute(c.var.db);
  return r.rows;
}

const placeLine = (p: { kind: string; city: string | null; country: string | null }) =>
  [p.city ?? countryName(p.country), label(PLACE_KIND_LABELS, p.kind)].filter(Boolean).join(' · ');

placeRoutes.get('/places', async (c) => {
  const places = await listPlaces(c);
  const header = (
    <Header title="Places" action={<HeaderLink href="/places/new" label="Add a place" icon="add" />} />
  );
  if (places.length === 0) {
    return renderPage(
      c,
      { title: 'Places', bar: 'tabs', tab: 'places' },
      <>
        {header}
        <main class="kx-page__body">
          <BlankLabel
            caps="No places yet"
            line="Your first café goes here"
            help="Add a spot you love, or one you've been meaning to try."
            action={
              <ButtonLink href="/places/new" icon="add">
                Add a place
              </ButtonLink>
            }
          />
        </main>
      </>,
    );
  }
  const favorites = places.filter((p) => p.isFavorite);
  const want = places.filter((p) => !p.isFavorite && (p.wantToVisit || p.cups === 0));
  const visited = places.filter((p) => !p.isFavorite && !p.wantToVisit && p.cups > 0);
  const rows = (list: PlaceSummary[]) => (
    <Rows>
      {list.map((p) => (
        <Row
          href={`/places/${p.id}`}
          title={p.name}
          sub={placeLine(p)}
          end={
            p.cups > 0 ? (
              <Figure value={p.avgRating === null ? null : showAverage(p.avgRating)} label="Average" />
            ) : undefined
          }
        />
      ))}
    </Rows>
  );
  return renderPage(
    c,
    { title: 'Places', bar: 'tabs', tab: 'places' },
    <>
      {header}
      <main class="kx-page__body">
        {favorites.length > 0 && <Group title="Favorites">{rows(favorites)}</Group>}
        {want.length > 0 && <Group title="Want to visit">{rows(want)}</Group>}
        {visited.length > 0 && <Group title="Visited">{rows(visited)}</Group>}
      </main>
    </>,
  );
});

async function placeById(c: Context<AppEnv>, id: number) {
  return c.var.db
    .selectFrom('places')
    .leftJoin('roasters', 'roasters.id', 'places.roasterId')
    .selectAll('places')
    .select('roasters.name as roasterName')
    .where('places.id', '=', id)
    .executeTakeFirst();
}

async function placePage(c: Context<AppEnv>) {
  const id = paramId(c);
  const place = id ? await placeById(c, id) : undefined;
  if (!place || !id) return notFoundPage(c);
  const cups = await cupsAtPlace(c.var.db, id);
  const extras = await placeExtras(c, id);
  let host: string | null = null;
  try {
    host = place.website ? new URL(place.website).hostname.replace(/^www\./, '') : null;
  } catch {}
  return renderPage(
    c,
    {
      title: place.name,
      bar: 'tabs',
      tab: 'places',
      logHref: `/cups/new?at=cafe&place=${id}&back=/places/${id}`,
    },
    <>
      <Header
        title={place.name}
        back={{ href: '/places', label: 'Back to Places' }}
        action={<HeaderLink href={`/places/${id}/edit`} label="Edit this place" icon="edit" />}
      />
      <main class="kx-page__body">
        <Group title="About">
          <Facts
            rows={[
              ['Kind', label(PLACE_KIND_LABELS, place.kind)],
              [
                'Where',
                [place.address, place.city, place.region, countryName(place.country)]
                  .filter(Boolean)
                  .join(', '),
              ],
              ['Roaster', place.roasterName],
              ['Web page', host],
              ['Favorite', place.isFavorite ? 'Yes' : null],
              ['Want to visit', place.wantToVisit ? 'Yes' : null],
              ['Notes', place.notes],
            ]}
          />
        </Group>
        {extras.photos}
        <FromFriends c={c} what={{ placeId: id }} />
        <Group title="Cups here">
          {cups.length === 0 ? (
            <EmptyLine>Nothing logged here yet.</EmptyLine>
          ) : (
            <Rows>
              {cups.map((u) => (
                <Row
                  href={`/cups/${u.id}`}
                  title={cupTitle(u)}
                  sub={cupSub(
                    { ...u, kind: 'home', coffeeName: u.coffeeName, coffeeText: u.coffeeText },
                    c.var.today,
                  )}
                  end={<Figure value={cupRating(u.rating)} />}
                />
              ))}
            </Rows>
          )}
        </Group>
      </main>
    </>,
  );
}

// ---------- adding and editing ----------
const schema = z.object({
  name: requiredText({ max: 120, needed: 'This place needs a name before it can be saved.' }),
  kind: oneOf(['cafe', 'roastery', 'shop'] as const),
  city: text({ max: 120 }),
  region: text({ max: 120 }),
  country: text({ max: 2 }).refine((v) => v === null || isCountry(v), 'Choose a country from the list.'),
  address: text({ max: 300 }),
  website: url(),
  roaster: text({ max: 120 }),
  is_favorite: checkbox(),
  want_to_visit: checkbox(),
  notes: text({ max: 2000 }),
});

async function formPage(
  c: Context<AppEnv>,
  form: FormState,
  id: number | null,
  cupCount: number,
  status = 200,
) {
  const roasters = await roasterNames(c.var.db);
  return renderPage(
    c,
    {
      title: id ? 'Edit place' : 'Add a place',
      bar: 'save',
      form: { action: id ? `/places/${id}` : '/places', save: 'Save place' },
      extra:
        id && cupCount === 0 ? (
          <DeleteSheet
            id="delete-place"
            title="Delete this place?"
            text={`${String(form.values.name ?? 'This place')} will be gone for good.`}
            action={`/places/${id}/delete`}
            confirm="Delete place"
            keep="Keep it"
          />
        ) : undefined,
    },
    <>
      <Header
        title={id ? 'Edit place' : 'Add a place'}
        back={
          id
            ? { href: `/places/${id}`, label: 'Back to the place' }
            : { href: '/places', label: 'Back to Places' }
        }
      />
      <main class="kx-page__body">
        <ErrorSummary form={form} what="this place" />
        <Group>
          <div class="kx-card kx-rows">
            <TextField form={form} name="name" label="Name" words maxlength={120} />
            <Tiles
              form={form}
              name="kind"
              label="Kind"
              options={[
                { value: 'cafe', label: 'Café' },
                { value: 'roastery', label: 'Roastery' },
                { value: 'shop', label: 'Shop' },
              ]}
            />
            <Switch
              form={form}
              name="want_to_visit"
              label="Want to visit"
              small="Shows it on your want-to-visit list"
            />
            {cupCount > 0 && <Switch form={form} name="is_favorite" label="Favorite" />}
          </div>
          {cupCount === 0 && <p class="kx-group__note">Once you've had a cup here it can be a favorite.</p>}
        </Group>
        <Group title="Where">
          <div class="kx-card kx-rows">
            <TextField form={form} name="address" label="Address" words maxlength={300} />
            <TextField form={form} name="city" label="City" words maxlength={120} />
            <TextField form={form} name="region" label="Region" words maxlength={120} />
            <SelectField
              form={form}
              name="country"
              label="Country"
              options={COUNTRIES.map((k) => ({ value: k.code, label: k.name }))}
              blank="Not sure"
            />
            <TextField form={form} name="website" label="Web page" type="url" inputmode="url" />
            <TextField
              form={form}
              name="roaster"
              label="Roaster"
              words
              list="roaster-names"
              hint="If the place roasts its own, or pours one roaster's coffee."
            />
          </div>
          <datalist id="roaster-names">
            {roasters.map((r) => (
              <option value={r} />
            ))}
          </datalist>
        </Group>
        <TextArea form={form} name="notes" label="Notes" rows={2} />
        <Group title="Photos">
          <PhotoInput form={form} alt={String(form.values.name ?? 'The place')} />
        </Group>
        {id && cupCount === 0 && (
          <div class="kx-card kx-rows">
            <button class="kx-row kx-row--destructive" type="button" data-sheet-open="delete-place">
              <span class="kx-row__main">
                <span class="kx-row__title">Delete this place</span>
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

const cupCountAt = async (c: Context<AppEnv>, id: number) =>
  (
    await c.var.db
      .selectFrom('cups')
      .select((eb) => eb.fn.countAll<number>().as('n'))
      .where('placeId', '=', id)
      .executeTakeFirstOrThrow()
  ).n;

placeRoutes.get('/places/new', (c) => formPage(c, emptyForm({ kind: 'cafe', want_to_visit: '1' }), null, 0));

placeRoutes.get('/places/:id/edit', async (c) => {
  const id = paramId(c);
  const p = id ? await placeById(c, id) : undefined;
  if (!p || !id) return notFoundPage(c);
  const s = (v: string | null) => v ?? '';
  return formPage(
    c,
    emptyForm({
      name: p.name,
      kind: p.kind,
      city: s(p.city),
      region: s(p.region),
      country: s(p.country),
      address: s(p.address),
      website: s(p.website),
      roaster: s(p.roasterName),
      is_favorite: p.isFavorite ? '1' : '',
      want_to_visit: p.wantToVisit ? '1' : '',
      notes: s(p.notes),
      photo: await photosOf(c.var.db, { placeId: id }),
    }),
    id,
    await cupCountAt(c, id),
  );
});

async function save(c: Context<AppEnv>, id: number | null) {
  const values = await readForm(c);
  const cupCount = id ? await cupCountAt(c, id) : 0;
  const parsed = check(schema, values);
  if (!parsed.ok) return formPage(c, { values, errors: parsed.errors }, id, cupCount, 422);
  const d = parsed.data;
  const roasterId = d.roaster ? await findOrCreateRoaster(c.var.db, d.roaster) : null;
  const row = {
    name: d.name,
    kind: d.kind ?? 'cafe',
    city: d.city,
    region: d.region,
    country: d.country,
    address: d.address,
    website: d.website,
    roasterId,
    isFavorite: cupCount > 0 && d.is_favorite ? 1 : 0,
    wantToVisit: d.want_to_visit ? 1 : 0,
    notes: d.notes,
  };
  if (id) {
    await c.var.db
      .updateTable('places')
      .set({ ...row, updatedAt: nowString(c.var.clock) })
      .where('id', '=', id)
      .execute();
    await syncPhotos(c.var.db, c.var.photos, { placeId: id }, many(values, 'photo'));
    return goTo(c, withToast(`/places/${id}`, 'place-saved'));
  }
  const created = await c.var.db.insertInto('places').values(row).returning('id').executeTakeFirstOrThrow();
  await syncPhotos(c.var.db, c.var.photos, { placeId: created.id }, many(values, 'photo'));
  return goTo(c, withToast(`/places/${created.id}`, 'place-saved'));
}

placeRoutes.post('/places', (c) => save(c, null));
placeRoutes.post('/places/:id', async (c) => {
  const id = paramId(c);
  if (!id || !(await placeById(c, id))) return notFoundPage(c);
  return save(c, id);
});

placeRoutes.post('/places/:id/delete', async (c) => {
  const id = paramId(c);
  if (!id || !(await placeById(c, id))) return notFoundPage(c);
  if ((await cupCountAt(c, id)) > 0) return goTo(c, `/places/${id}`);
  await c.var.db.deleteFrom('places').where('id', '=', id).execute();
  return goTo(c, withToast('/places', 'place-deleted'));
});

// Registered last, so /places/new is not read as a place's id.
placeRoutes.get('/places/:id', placePage);
