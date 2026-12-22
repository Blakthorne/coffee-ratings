// Named recipes: a cup worth repeating, saved under a name, and the starting point for a
// new cup (especially the first cup of a new bag).
import { type Context, Hono } from 'hono';
import { z } from 'zod';
import { type Family, hasField, isFamily, timeLabel, waterLabel } from '../../domain/families.ts';
import { exampleGrind, notationOf, parseGrind, stepperAttrs } from '../../domain/grind.ts';
import { DRINK_LABELS, FAMILY_LABELS, MILK_LABELS } from '../../domain/labels.ts';
import { tempSymbol } from '../../domain/units.ts';
import type { AppEnv } from '../../env.ts';
import { nowString } from '../../time/time.ts';
import {
  ErrorSummary,
  emptyForm,
  type FormState,
  OtherField,
  SelectField,
  StepperField,
  Switch,
  TextArea,
  TextField,
  type Values,
} from '../../ui/fields.tsx';
import {
  check,
  checkbox,
  duration,
  grams,
  oneOf,
  otherName,
  readForm,
  requiredText,
  temperature,
  text,
  waterGrams,
  withoutStrayOthers,
} from '../../ui/form.ts';
import { isUniqueError, paramId, queryId } from '../../ui/http.ts';
import { BlankLabel, DeleteSheet, Group, Header, Row, RowEndIcon, Rows } from '../../ui/kit.tsx';
import { renderPage } from '../../ui/layout.tsx';
import { notFoundPage } from '../../ui/pages.tsx';
import { goTo } from '../../ui/requests.ts';
import { withToast } from '../../ui/toasts.ts';
import { cupTitle } from '../cups/describe.ts';
import { recipeValues, rowsShown } from '../cups/form.tsx';
import { cupById } from '../cups/queries.ts';

export const recipeRoutes = new Hono<AppEnv>();

recipeRoutes.get('/recipes', async (c) => {
  const recipes = await c.var.db
    .selectFrom('recipes')
    .leftJoin('brewers', 'brewers.id', 'recipes.brewerId')
    .selectAll('recipes')
    .select('brewers.name as brewerName')
    .where('recipes.isArchived', '=', 0)
    .orderBy('recipes.name')
    .execute();
  return renderPage(
    c,
    { title: 'Recipes', bar: 'tabs', tab: 'home' },
    <>
      <Header title="Recipes" back={{ href: '/settings', label: 'Back to Settings' }} />
      <main class="kx-page__body">
        {recipes.length === 0 ? (
          <BlankLabel
            caps="No recipes yet"
            line="Your best brew goes here"
            help="Save a cup you loved as a recipe and start from it next time."
          />
        ) : (
          <Group note="Choose one in the cup form, under Recipe.">
            <Rows>
              {recipes.map((r) => (
                <Row
                  href={`/recipes/${r.id}/edit`}
                  title={r.name}
                  sub={cupTitle({
                    kind: 'home',
                    drink: r.drink,
                    drinkOther: r.drinkOther,
                    brewerName: r.brewerName ?? FAMILY_LABELS[r.family as Family] ?? null,
                    doseDg: r.doseDg,
                    waterDg: r.waterDg,
                    yieldDg: r.yieldDg,
                    family: r.family,
                  })}
                  end={<RowEndIcon icon="next" />}
                />
              ))}
            </Rows>
          </Group>
        )}
      </main>
    </>,
  );
});

type RecipeCtx = {
  id: number | null;
  family: Family;
  brewers: { id: number; name: string }[];
  grinders: {
    id: number;
    name: string;
    grindKind: string;
    grindStepMilli: number | null;
    grindBases: string | null;
  }[];
};

async function loadCtx(c: Context<AppEnv>, family: Family, id: number | null): Promise<RecipeCtx> {
  const brewers = await c.var.db
    .selectFrom('brewers')
    .select(['id', 'name'])
    .where('family', '=', family)
    .orderBy('name')
    .execute();
  const grinders = hasField(family, 'grinder')
    ? await c.var.db
        .selectFrom('grinders')
        .select(['id', 'name', 'grindKind', 'grindStepMilli', 'grindBases'])
        .where('isActive', '=', 1)
        .orderBy('name')
        .execute()
    : [];
  return { id, family, brewers, grinders };
}

function page(c: Context<AppEnv>, ctx: RecipeCtx, form: FormState, status = 200) {
  const { family } = ctx;
  const has = rowsShown(family, c.var.settings, form.values);
  const unit = c.var.settings.temperatureUnit;
  const grinderId = String(form.values.grinder ?? '');
  const grinder = ctx.grinders.find((g) => String(g.id) === grinderId) ?? ctx.grinders[0];
  const notation = grinder ? notationOf(grinder) : null;
  const action = ctx.id ? `/recipes/${ctx.id}` : `/recipes?family=${family}`;
  return renderPage(
    c,
    {
      title: ctx.id ? 'Edit recipe' : 'Save as a recipe',
      bar: 'save',
      form: { action, save: 'Save recipe' },
      extra: ctx.id ? (
        <DeleteSheet
          id="delete-recipe"
          title="Delete this recipe?"
          text={`${String(form.values.name ?? 'This recipe')} will be gone for good. Cups brewed from it stay as they are.`}
          action={`/recipes/${ctx.id}/delete`}
          confirm="Delete recipe"
          keep="Keep it"
        />
      ) : undefined,
    },
    <>
      <Header
        title={ctx.id ? 'Edit recipe' : 'Save as a recipe'}
        back={{
          href: ctx.id ? '/recipes' : String(form.values.back ?? '/recipes'),
          label: ctx.id ? 'Back to Recipes' : 'Back to the cup',
        }}
      />
      <main class="kx-page__body">
        <ErrorSummary form={form} what="this recipe" />
        <input type="hidden" name="back" value={String(form.values.back ?? '')} />
        <Group>
          <div class="kx-card kx-rows">
            <TextField
              form={form}
              name="name"
              label="Name"
              words
              placeholder="Hoffmann 1-cup V60"
              maxlength={80}
            />
          </div>
        </Group>
        <Group title={`${FAMILY_LABELS[family]} recipe`}>
          <div class="kx-card kx-rows">
            <SelectField
              form={form}
              name="brewer"
              label="Brewer"
              options={ctx.brewers.map((b) => ({ value: String(b.id), label: b.name }))}
              blank={
                family === 'drip' ? 'Any drip machine' : `Any ${FAMILY_LABELS[family].toLowerCase()} brewer`
              }
              row
            />
            {ctx.grinders.length > 0 && (
              <SelectField
                form={form}
                name="grinder"
                label="Grinder"
                options={ctx.grinders.map((g) => ({ value: String(g.id), label: g.name }))}
                row
              />
            )}
            {has('grind') && grinder && notation && (
              <StepperField
                form={form}
                name="grind"
                label="Grind"
                small={grinder.name}
                attrs={stepperAttrs(notation)}
                less="Finer grind"
                more="Coarser grind"
              />
            )}
            {has('dose') && (
              <StepperField
                form={form}
                name="dose"
                label="Dose"
                srSuffix=", grams"
                unit="g"
                attrs={{
                  'data-format': 'number',
                  'data-step': '0.1',
                  'data-min': '0.1',
                  'data-max': '200.0',
                }}
                less="Less dose"
                more="More dose"
              />
            )}
            {has('water') && (
              <StepperField
                form={form}
                name="water"
                label={waterLabel(family)}
                srSuffix=", grams"
                unit="g"
                inputmode="numeric"
                attrs={{ 'data-format': 'number', 'data-step': '5', 'data-min': '5', 'data-max': '3000' }}
                less="Less water"
                more="More water"
              />
            )}
            {has('yield') && (
              <StepperField
                form={form}
                name="yield"
                label="Yield"
                srSuffix=", grams"
                unit="g"
                attrs={{
                  'data-format': 'number',
                  'data-step': '0.5',
                  'data-min': '0.5',
                  'data-max': '500.0',
                }}
                less="Less yield"
                more="More yield"
              />
            )}
            {has('time') && (
              <StepperField
                form={form}
                name="time"
                label={timeLabel(family)}
                srSuffix=", minutes and seconds"
                inputmode="numeric"
                attrs={{
                  'data-format': 'time',
                  'data-step': family === 'espresso' ? '1' : '5',
                  'data-min': '0:01',
                }}
                less="Less time"
                more="More time"
              />
            )}
            {has('temp') && (
              <StepperField
                form={form}
                name="temp"
                label="Temperature"
                unit={tempSymbol(unit)}
                inputmode="numeric"
                attrs={{
                  'data-format': 'number',
                  'data-step': '1',
                  'data-min': unit === 'C' ? '1' : '33',
                  'data-max': unit === 'C' ? '100' : '212',
                }}
                less="Lower temperature"
                more="Higher temperature"
              />
            )}
            {has('drink') && (
              <SelectField
                form={form}
                name="drink"
                label="Drink"
                options={Object.entries(DRINK_LABELS).map(([value, l]) => ({ value, label: l }))}
                row
              />
            )}
            {has('drink') && (
              <OtherField form={form} list="drink" label="Which drink?" placeholder="Gibraltar, cortadito" />
            )}
            {has('milk') && (
              <SelectField
                form={form}
                name="milk"
                label="Milk"
                options={Object.entries(MILK_LABELS).map(([value, l]) => ({ value, label: l }))}
                blank="None"
                row
              />
            )}
            {has('milk') && (
              <OtherField form={form} list="milk" label="Which milk?" placeholder="Coconut, macadamia" />
            )}
            {has('iced') && <Switch form={form} name="iced" label="Iced" />}
            {has('technique') && <TextField form={form} name="technique" label="Technique" maxlength={200} />}
          </div>
        </Group>
        <TextArea form={form} name="notes" label="Notes" rows={2} />
        {ctx.id && (
          <div class="kx-card kx-rows">
            <button class="kx-row kx-row--destructive" type="button" data-sheet-open="delete-recipe">
              <span class="kx-row__main">
                <span class="kx-row__title">Delete this recipe</span>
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

function schema(family: Family, unit: 'C' | 'F') {
  return z.object({
    name: requiredText({ max: 80, needed: 'Give this recipe a name, like Hoffmann 1-cup V60.' }),
    brewer: text({ max: 12 }),
    grinder: text({ max: 12 }),
    grind: text({ max: 20 }),
    dose: grams({ min: 1, max: 2000, what: 'coffee', example: '18.0' }),
    water: waterGrams({ max: 30000, example: '290' }),
    yield: grams({ min: 1, max: 5000, what: 'espresso', example: '36.0' }),
    time: duration({ max: 172800, example: family === 'espresso' ? '0:28' : '2:45' }),
    temp: temperature(unit),
    technique: text({ max: 200 }),
    drink: oneOf(Object.keys(DRINK_LABELS)),
    drink_other: otherName(),
    milk: oneOf(Object.keys(MILK_LABELS)),
    milk_other: otherName(),
    iced: checkbox(),
    notes: text({ max: 2000 }),
  });
}

async function save(c: Context<AppEnv>, ctx: RecipeCtx) {
  const values = await readForm(c);
  const parsed = check(
    schema(ctx.family, c.var.settings.temperatureUnit),
    withoutStrayOthers(values, ['drink', 'milk']),
  );
  const errors: Record<string, string> = parsed.ok ? {} : { ...(parsed.errors as Record<string, string>) };
  const d = parsed.ok ? parsed.data : null;
  const has = (f: Parameters<typeof hasField>[1]) => hasField(ctx.family, f);
  const brewerId = d?.brewer && ctx.brewers.some((b) => String(b.id) === d.brewer) ? Number(d.brewer) : null;
  const grinder = has('grinder')
    ? (ctx.grinders.find((g) => String(g.id) === d?.grinder) ?? ctx.grinders[0])
    : undefined;
  if (d?.grind && grinder && parseGrind(d.grind, notationOf(grinder)) === null) {
    errors.grind = `That isn't a setting on the ${grinder.name}. Try something like ${exampleGrind(notationOf(grinder))}.`;
  }
  if (!d || Object.keys(errors).length) return page(c, ctx, { values, errors }, 422);
  const row = {
    name: d.name,
    family: ctx.family,
    brewerId,
    grinderId: grinder && d.grind ? grinder.id : null,
    grindText: grinder && d.grind ? d.grind : null,
    doseDg: has('dose') ? d.dose : null,
    waterDg: has('water') ? d.water : null,
    yieldDg: has('yield') ? d.yield : null,
    timeS: has('time') ? d.time : null,
    tempDc: has('temp') ? d.temp : null,
    technique: has('technique') ? d.technique : null,
    drink: has('drink') ? d.drink : null,
    drinkOther: has('drink') ? d.drink_other : null,
    milk: has('milk') ? d.milk : null,
    milkOther: has('milk') ? d.milk_other : null,
    isIced: has('iced') && d.iced ? 1 : 0,
    notes: d.notes,
  };
  try {
    if (ctx.id) {
      await c.var.db
        .updateTable('recipes')
        .set({ ...row, updatedAt: nowString(c.var.clock) })
        .where('id', '=', ctx.id)
        .execute();
    } else {
      await c.var.db.insertInto('recipes').values(row).execute();
    }
  } catch (err) {
    if (isUniqueError(err)) {
      return page(c, ctx, { values, errors: { name: 'You already have a recipe by that name.' } }, 422);
    }
    throw err;
  }
  const back =
    typeof values.back === 'string' && /^\/cups\/\d+$/.test(values.back) ? values.back : '/recipes';
  return goTo(c, withToast(back, 'recipe-saved'));
}

recipeRoutes.get('/recipes/new', async (c) => {
  const fromId = queryId(c, 'from');
  const cup = fromId ? await cupById(c.var.db, fromId) : undefined;
  if (!cup || cup.kind !== 'home' || !isFamily(cup.family)) return notFoundPage(c);
  const ctx = await loadCtx(c, cup.family, null);
  const values: Values = {
    ...recipeValues(cup, c.var.settings.temperatureUnit),
    brewer: cup.brewerId ? String(cup.brewerId) : '',
    grinder: cup.grinderId ? String(cup.grinderId) : '',
    grind: cup.grindText ?? '',
    back: `/cups/${cup.id}`,
  };
  return page(c, ctx, emptyForm(values));
});

recipeRoutes.post('/recipes', async (c) => {
  const family = c.req.query('family');
  if (!isFamily(family)) return notFoundPage(c);
  return save(c, await loadCtx(c, family, null));
});

async function loadRecipe(c: Context<AppEnv>) {
  const id = paramId(c);
  return id ? c.var.db.selectFrom('recipes').selectAll().where('id', '=', id).executeTakeFirst() : undefined;
}

recipeRoutes.get('/recipes/:id/edit', async (c) => {
  const r = await loadRecipe(c);
  if (!r || !isFamily(r.family)) return notFoundPage(c);
  const ctx = await loadCtx(c, r.family, r.id);
  return page(
    c,
    ctx,
    emptyForm({
      ...recipeValues(r, c.var.settings.temperatureUnit),
      name: r.name,
      brewer: r.brewerId ? String(r.brewerId) : '',
      grinder: r.grinderId ? String(r.grinderId) : '',
      grind: r.grindText ?? '',
      notes: r.notes ?? '',
    }),
  );
});

recipeRoutes.post('/recipes/:id', async (c) => {
  const r = await loadRecipe(c);
  if (!r || !isFamily(r.family)) return notFoundPage(c);
  return save(c, await loadCtx(c, r.family, r.id));
});

recipeRoutes.post('/recipes/:id/delete', async (c) => {
  const r = await loadRecipe(c);
  if (!r) return notFoundPage(c);
  await c.var.db.deleteFrom('recipes').where('id', '=', r.id).execute();
  return goTo(c, withToast('/recipes', 'recipe-deleted'));
});
