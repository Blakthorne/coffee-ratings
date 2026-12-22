// Gear: brewers and grinders. A brewer's family decides which recipe fields its cups
// have; a grinder's notation decides how its grind is typed and stepped.
import { type Context, Hono } from 'hono';
import { z } from 'zod';
import type { Db } from '../../db/client.ts';
import { FAMILIES, type Family } from '../../domain/families.ts';
import { exampleGrind, notationOf, parseBases, parseStep, stepText } from '../../domain/grind.ts';
import { FAMILY_CHOICES, FAMILY_LABELS } from '../../domain/labels.ts';
import type { AppEnv } from '../../env.ts';
import { nowString } from '../../time/time.ts';
import {
  ErrorSummary,
  emptyForm,
  type FormState,
  SelectField,
  Switch,
  TextArea,
  TextField,
  Tiles,
} from '../../ui/fields.tsx';
import { check, checkbox, oneOf, readForm, requiredText, text } from '../../ui/form.ts';
import { isTriggerError, isUniqueError, paramId, queryId } from '../../ui/http.ts';
import { Banner, Group, Header, Row, RowEndIcon, Rows, Tag } from '../../ui/kit.tsx';
import { renderPage } from '../../ui/layout.tsx';
import { notFoundPage } from '../../ui/pages.tsx';
import { goTo } from '../../ui/requests.ts';
import { withToast } from '../../ui/toasts.ts';
import { anyBrewers } from './queries.ts';

export const gearRoutes = new Hono<AppEnv>();

const FAMILY_OPTIONS = FAMILIES.map((f) => ({ value: f, label: FAMILY_CHOICES[f] }));

/**
 * The one switch for whether the cup form asks for numbers: here, and on a first brewer. It
 * is about every cup, so it is always in a Measuring group, never among a brewer's own rows.
 */
function WeightsSwitch(props: { form: FormState }) {
  return (
    <Switch
      form={props.form}
      name="weights_and_times"
      label="Weights and times"
      small="Cups ask for grams, time and temperature"
    />
  );
}

gearRoutes.get('/gear', async (c) => {
  const { db } = c.var;
  const [brewers, grinders] = await Promise.all([
    db.selectFrom('brewers').selectAll().orderBy('isActive', 'desc').orderBy('name').execute(),
    db.selectFrom('grinders').selectAll().orderBy('isActive', 'desc').orderBy('name').execute(),
  ]);
  return renderPage(
    c,
    { title: 'Gear', bar: 'tabs', tab: 'home' },
    <>
      <Header title="Gear" back={{ href: '/settings', label: 'Back to Settings' }} />
      <main class="kx-page__body">
        <Group title="Brewers" note="A brewer's family decides which recipe rows its cups have.">
          <Rows>
            {brewers.map((b) => (
              <Row
                href={`/gear/brewers/${b.id}/edit`}
                title={b.name}
                sub={FAMILY_LABELS[b.family as Family]}
                end={
                  b.isActive ? undefined : (
                    <span class="kx-row__end">
                      <Tag>put away</Tag>
                    </span>
                  )
                }
              />
            ))}
            <Row href="/gear/brewers/new" title="Add a brewer" end={<RowEndIcon icon="add" />} />
          </Rows>
        </Group>
        <Group title="Grinders">
          <Rows>
            {grinders.map((g) => {
              const n = notationOf(g);
              return (
                <Row
                  href={`/gear/grinders/${g.id}/edit`}
                  title={g.name}
                  sub={
                    n.kind === 'dotted'
                      ? `Dotted, like ${exampleGrind(n)}`
                      : `Numbers in steps of ${stepText(n.stepMilli)}`
                  }
                  end={
                    g.isActive ? undefined : (
                      <span class="kx-row__end">
                        <Tag>put away</Tag>
                      </span>
                    )
                  }
                />
              );
            })}
            <Row href="/gear/grinders/new" title="Add a grinder" end={<RowEndIcon icon="add" />} />
          </Rows>
        </Group>
        <Group title="Measuring" note="Cups that already have numbers keep them.">
          {/* Sent as soon as it is flipped (public/app.js), so there is no Save to press. */}
          <form method="post" action="/gear/measuring" hx-post="/gear/measuring" hx-swap="none" data-at-once>
            <div class="kx-card kx-rows">
              <WeightsSwitch
                form={emptyForm({ weights_and_times: c.var.settings.weightsAndTimes ? '1' : '' })}
              />
            </div>
            <noscript>
              <button class="kx-btn kx-btn--secondary kx-btn--block" type="submit">
                Save settings
              </button>
            </noscript>
          </form>
        </Group>
      </main>
    </>,
  );
});

gearRoutes.post('/gear/measuring', async (c) => {
  const values = await readForm(c);
  await setWeightsAndTimes(c.var.db, c, values.weights_and_times === '1');
  // The switch already shows what was saved, so there is nothing to draw again.
  if (c.req.header('HX-Request') === 'true') return c.body(null, 204);
  return goTo(c, withToast('/gear', 'settings-saved'));
});

function setWeightsAndTimes(db: Db, c: Context<AppEnv>, on: boolean) {
  return db
    .updateTable('settings')
    .set({ weightsAndTimes: on ? 1 : 0, updatedAt: nowString(c.var.clock) })
    .where('id', '=', 1)
    .execute();
}

// ---------- brewers ----------
const brewerSchema = z.object({
  name: requiredText({ max: 80, needed: 'Give this brewer a name, like V60 02.' }),
  family: oneOf(FAMILIES, 'Choose the kind of brewer it is.').refine(
    (v) => v !== null,
    'Choose the kind of brewer it is.',
  ),
  is_active: checkbox(),
  notes: text({ max: 2000 }),
});

/**
 * Someone on the way to a cup who had no brewer yet (?then=cup) goes on from here: to the
 * cup form when their bag is known (&bag=3), or else to adding the coffee.
 */
type Onward = { address: string; next: string; save: string };

function onwardOf(c: Context<AppEnv>): Onward | null {
  if (c.req.query('then') !== 'cup') return null;
  const bag = queryId(c, 'bag');
  return bag
    ? { address: `?then=cup&bag=${bag}`, next: `/cups/new?bag=${bag}`, save: 'Save and log a cup' }
    : { address: '?then=cup', next: '/coffees/new?then=cup', save: 'Save and add your coffee' };
}

async function brewerPage(
  c: Context<AppEnv>,
  form: FormState,
  id: number | null,
  inUse: boolean,
  status = 200,
) {
  const onward = id ? null : onwardOf(c);
  const first = !id && !(await anyBrewers(c.var.db));
  return renderPage(
    c,
    {
      title: id ? 'Edit brewer' : 'Add a brewer',
      bar: 'save',
      form: {
        action: id ? `/gear/brewers/${id}` : `/gear/brewers${onward?.address ?? ''}`,
        save: onward?.save ?? 'Save brewer',
      },
    },
    <>
      <Header
        title={id ? 'Edit brewer' : 'Add a brewer'}
        back={onward ? { href: '/', label: 'Back to Home' } : { href: '/gear', label: 'Back to Gear' }}
      />
      <main class="kx-page__body">
        <ErrorSummary form={form} what="this brewer" />
        {first && onward && (
          <Banner>First, what do you make your coffee with? You only need to say this once.</Banner>
        )}
        <Group>
          <div class="kx-card kx-rows">
            <TextField form={form} name="name" label="Name" words placeholder="V60 02" maxlength={80} />
            <SelectField
              form={form}
              name="family"
              label="Kind"
              options={FAMILY_OPTIONS}
              blank={id ? undefined : 'Choose one'}
              disabled={inUse}
              hint={inUse ? 'Its cups are filed under this kind, so it stays as it is.' : undefined}
            />
            {inUse && <input type="hidden" name="family" value={String(form.values.family ?? '')} />}
            {/* On the way to a cup it is about to be used, so that is not a question. */}
            {onward ? (
              <input type="hidden" name="is_active" value="1" />
            ) : (
              <Switch
                form={form}
                name="is_active"
                label="In use"
                small="Put-away gear is left out of the cup form"
              />
            )}
          </div>
        </Group>
        {!onward && <TextArea form={form} name="notes" label="Notes" rows={2} />}
        {/* Asked once, with the first brewer. The hidden field says it was asked, since a
            switch that is off sends nothing. */}
        {first && (
          <Group
            title="Measuring"
            note="This goes for every cup, whatever you make it with. You can change it any time under Gear."
          >
            <div class="kx-card kx-rows">
              <WeightsSwitch form={form} />
            </div>
            <input type="hidden" name="asked_weights" value="1" />
          </Group>
        )}
      </main>
    </>,
    status,
  );
}

const brewerInUse = async (c: Context<AppEnv>, id: number) =>
  !!(await c.var.db.selectFrom('cups').select('id').where('brewerId', '=', id).limit(1).executeTakeFirst());

gearRoutes.get('/gear/brewers/new', (c) =>
  brewerPage(
    c,
    emptyForm({ is_active: '1', weights_and_times: c.var.settings.weightsAndTimes ? '1' : '' }),
    null,
    false,
  ),
);

gearRoutes.get('/gear/brewers/:id/edit', async (c) => {
  const id = paramId(c);
  const b = id
    ? await c.var.db.selectFrom('brewers').selectAll().where('id', '=', id).executeTakeFirst()
    : null;
  if (!b || !id) return notFoundPage(c);
  return brewerPage(
    c,
    emptyForm({ name: b.name, family: b.family, is_active: b.isActive ? '1' : '', notes: b.notes ?? '' }),
    id,
    await brewerInUse(c, id),
  );
});

async function saveBrewer(c: Context<AppEnv>, id: number | null) {
  const values = await readForm(c);
  const inUse = id ? await brewerInUse(c, id) : false;
  const parsed = check(brewerSchema, values);
  if (!parsed.ok) return brewerPage(c, { values, errors: parsed.errors }, id, inUse, 422);
  const d = parsed.data;
  const row = { name: d.name, family: d.family as Family, isActive: d.is_active ? 1 : 0, notes: d.notes };
  try {
    if (id) {
      await c.var.db
        .updateTable('brewers')
        .set({ ...row, updatedAt: nowString(c.var.clock) })
        .where('id', '=', id)
        .execute();
    } else {
      await c.var.transaction(async (trx) => {
        await trx.insertInto('brewers').values(row).execute();
        if (values.asked_weights === '1') {
          await setWeightsAndTimes(trx, c, values.weights_and_times === '1');
        }
      });
    }
  } catch (err) {
    if (isUniqueError(err)) {
      return brewerPage(
        c,
        { values, errors: { name: 'You already have a brewer by that name.' } },
        id,
        inUse,
        422,
      );
    }
    throw err;
  }
  const onward = id ? null : onwardOf(c);
  return goTo(c, onward?.next ?? withToast('/gear', 'brewer-saved'));
}

gearRoutes.post('/gear/brewers', (c) => saveBrewer(c, null));
gearRoutes.post('/gear/brewers/:id', async (c) => {
  const id = paramId(c);
  if (!id || !(await c.var.db.selectFrom('brewers').select('id').where('id', '=', id).executeTakeFirst())) {
    return notFoundPage(c);
  }
  return saveBrewer(c, id);
});

// ---------- grinders ----------
const grinderSchema = z
  .object({
    name: requiredText({ max: 80, needed: 'Give this grinder a name, like K-Ultra.' }),
    grind_kind: oneOf(['number', 'dotted'] as const),
    step: text({ max: 10 }),
    bases: text({ max: 20 }),
    is_active: checkbox(),
    notes: text({ max: 2000 }),
  })
  .transform((d, ctx) => {
    const kind = d.grind_kind ?? 'number';
    let stepMilli: number | null = null;
    let bases: string | null = null;
    if (kind === 'number') {
      stepMilli = parseStep(d.step ?? '1');
      if (stepMilli === null) {
        ctx.addIssue({
          code: 'custom',
          path: ['step'],
          message: 'Try a step like 1, or 0.5 for half numbers.',
        });
        return z.NEVER;
      }
    } else {
      const parsed = parseBases(d.bases ?? '');
      if (!parsed) {
        ctx.addIssue({
          code: 'custom',
          path: ['bases'],
          message: 'Try something like 10,10: ten numbers a turn, ten clicks a number.',
        });
        return z.NEVER;
      }
      bases = parsed.join(',');
    }
    return {
      name: d.name,
      grindKind: kind,
      grindStepMilli: stepMilli,
      grindBases: bases,
      isActive: d.is_active ? 1 : 0,
      notes: d.notes,
    };
  });

function grinderPage(c: Context<AppEnv>, form: FormState, id: number | null, status = 200) {
  const kind = String(form.values.grind_kind || 'number');
  return renderPage(
    c,
    {
      title: id ? 'Edit grinder' : 'Add a grinder',
      bar: 'save',
      form: { action: id ? `/gear/grinders/${id}` : '/gear/grinders', save: 'Save grinder' },
    },
    <>
      <Header title={id ? 'Edit grinder' : 'Add a grinder'} back={{ href: '/gear', label: 'Back to Gear' }} />
      <main class="kx-page__body">
        <ErrorSummary form={form} what="this grinder" />
        <Group>
          <div class="kx-card kx-rows">
            <TextField form={form} name="name" label="Name" words placeholder="K-Ultra" maxlength={80} />
            <Tiles
              form={{ ...form, values: { ...form.values, grind_kind: kind } }}
              name="grind_kind"
              label="How its grind is written"
              options={[
                { value: 'number', label: 'A number' },
                { value: 'dotted', label: 'Dotted' },
              ]}
            />
            <div data-show-if="grind_kind=number" class="kx-field kx-field--row" hidden={kind !== 'number'}>
              <label class="kx-field__label" for="f-step">
                Step<small>1 for whole numbers, 0.5 for halves</small>
              </label>
              <input
                class="kx-input"
                id="f-step"
                name="step"
                value={String(form.values.step ?? '1')}
                inputmode="decimal"
                size={5}
                autocomplete="off"
                aria-invalid={form.errors.step ? 'true' : undefined}
                aria-describedby={form.errors.step ? 'f-step-error' : undefined}
              />
              {form.errors.step && (
                <span class="kx-field__error" id="f-step-error">
                  <span class="kx-icon kx-icon--sm kx-icon--warning" aria-hidden="true" />
                  {form.errors.step}
                </span>
              )}
            </div>
            <div data-show-if="grind_kind=dotted" class="kx-field kx-field--row" hidden={kind !== 'dotted'}>
              <label class="kx-field__label" for="f-bases">
                Places<small>For 0.8.1 with ten numbers a turn and ten clicks a number: 10,10</small>
              </label>
              <input
                class="kx-input"
                id="f-bases"
                name="bases"
                value={String(form.values.bases ?? '10,10')}
                inputmode="decimal"
                size={6}
                autocomplete="off"
                aria-invalid={form.errors.bases ? 'true' : undefined}
                aria-describedby={form.errors.bases ? 'f-bases-error' : undefined}
              />
              {form.errors.bases && (
                <span class="kx-field__error" id="f-bases-error">
                  <span class="kx-icon kx-icon--sm kx-icon--warning" aria-hidden="true" />
                  {form.errors.bases}
                </span>
              )}
            </div>
            <Switch
              form={form}
              name="is_active"
              label="In use"
              small="Put-away gear is left out of the cup form"
            />
          </div>
          <p class="kx-group__note">
            A re-zeroed or re-burred grinder is a new grinder: its numbers mean something new.
          </p>
        </Group>
        <TextArea form={form} name="notes" label="Notes" rows={2} />
      </main>
    </>,
    status,
  );
}

gearRoutes.get('/gear/grinders/new', (c) =>
  grinderPage(c, emptyForm({ is_active: '1', grind_kind: 'number', step: '1', bases: '10,10' }), null),
);

gearRoutes.get('/gear/grinders/:id/edit', async (c) => {
  const id = paramId(c);
  const g = id
    ? await c.var.db.selectFrom('grinders').selectAll().where('id', '=', id).executeTakeFirst()
    : null;
  if (!g || !id) return notFoundPage(c);
  return grinderPage(
    c,
    emptyForm({
      name: g.name,
      grind_kind: g.grindKind,
      step: g.grindStepMilli ? stepText(g.grindStepMilli) : '1',
      bases: g.grindBases ?? '10,10',
      is_active: g.isActive ? '1' : '',
      notes: g.notes ?? '',
    }),
    id,
  );
});

async function saveGrinder(c: Context<AppEnv>, id: number | null) {
  const values = await readForm(c);
  const parsed = check(grinderSchema, values);
  if (!parsed.ok) return grinderPage(c, { values, errors: parsed.errors }, id, 422);
  try {
    if (id) {
      await c.var.db
        .updateTable('grinders')
        .set({ ...parsed.data, updatedAt: nowString(c.var.clock) })
        .where('id', '=', id)
        .execute();
    } else {
      await c.var.db.insertInto('grinders').values(parsed.data).execute();
    }
  } catch (err) {
    if (isUniqueError(err)) {
      return grinderPage(
        c,
        { values, errors: { name: 'You already have a grinder by that name.' } },
        id,
        422,
      );
    }
    if (isTriggerError(err, 'grinder_format_in_use')) {
      return grinderPage(
        c,
        {
          values,
          errors: {
            grind_kind:
              "Your cups already use this grinder's numbers, so how it's written can't change. Add it as a new grinder instead.",
          },
        },
        id,
        422,
      );
    }
    throw err;
  }
  return goTo(c, withToast('/gear', 'grinder-saved'));
}

gearRoutes.post('/gear/grinders', (c) => saveGrinder(c, null));
gearRoutes.post('/gear/grinders/:id', async (c) => {
  const id = paramId(c);
  if (!id || !(await c.var.db.selectFrom('grinders').select('id').where('id', '=', id).executeTakeFirst())) {
    return notFoundPage(c);
  }
  return saveGrinder(c, id);
});
