// The cup form (design/patterns/forms.md): the heart of the app. One table of brew
// families decides its rows, its checks and which columns are cleared on save.
import type { Context } from 'hono';
import { z } from 'zod';
import {
  type Family,
  hasField,
  isFamily,
  isMeasured,
  MEASURED_FIELDS,
  RECIPE_FIELDS,
  type RecipeField,
  timeLabel,
  waterLabel,
} from '../../domain/families.ts';
import {
  exampleGrind,
  type GrindNotation,
  notationOf,
  parseGrind,
  stepperAttrs,
} from '../../domain/grind.ts';
import { DRINK_LABELS, MILK_LABELS } from '../../domain/labels.ts';
import { pickGrind, pickRecipe, type RecipeBlock } from '../../domain/prefill.ts';
import { ratingFromParts, ratingParts, showRating } from '../../domain/rating.ts';
import {
  showDose,
  showDuration,
  showTemperature,
  showWater,
  type TempUnit,
  tempSymbol,
} from '../../domain/units.ts';
import type { AppEnv, Settings } from '../../env.ts';
import { photosOf } from '../../photos/store.ts';
import { formatDate, localTime } from '../../time/time.ts';
import {
  Chips,
  ErrorSummary,
  type FormState,
  OtherField,
  one,
  PhotoInput,
  PickerField,
  RatingInput,
  SelectField,
  StepperField,
  Switch,
  TextArea,
  TextField,
  Tiles,
  type Values,
} from '../../ui/fields.tsx';
import {
  check,
  checkbox,
  duration,
  grams,
  list,
  localDate,
  oneOf,
  otherName,
  temperature,
  text,
  localTime as timeRule,
  waterGrams,
  wholeNumber,
  withoutStrayOthers,
} from '../../ui/form.ts';
import { Banner, Group, Header } from '../../ui/kit.tsx';
import { renderPage } from '../../ui/layout.tsx';
import { bagTitle } from '../catalog/bags.tsx';
import { type BagRow, bagById, coffeeFigures } from '../catalog/queries.ts';
import { CompactLabel } from '../catalog/views.tsx';
import {
  type CupDetail,
  cupFlavorNames,
  flavorChoices,
  lastBrewerUsed,
  lastCupOfBag,
  lastCupOnBagBrewer,
  lastCupOnBrewer,
  lastCupOnGrinder,
  lastGrinderOnBrewer,
} from './queries.ts';

type Brewer = { id: number; name: string; family: string; isActive: number };
type Grinder = {
  id: number;
  name: string;
  grindKind: string;
  grindStepMilli: number | null;
  grindBases: string | null;
  isActive: number;
};

export type CupContext = {
  cupId: number | null;
  bag: BagRow;
  coffee: { id: number; name: string; roasterName: string };
  brewers: Brewer[];
  brewer: Brewer;
  family: Family;
  grinders: Grinder[];
  grinder: Grinder | null;
  notation: GrindNotation | null;
  nextTime: { text: string; drankOn: string } | null;
  sourceNote: string | null;
  grindNote: string | null;
  flavors: { names: string[]; roasterCount: number };
  bestRating: number | null;
  back: string;
  backLabel: string;
  /** Prefilled values for a new cup, or the cup's own values when editing. */
  values: Values;
  recipeId: number | null;
  /** Saved recipes of this brew family, for the Recipe row. */
  recipes: { id: number; name: string }[];
};

/** Where Save and Back lead: a path on this site, or Home. */
export function safeBack(raw: string | undefined | null): string {
  return raw && /^\/(?!\/)[\w\-/?=&%.]*$/.test(raw) ? raw : '/';
}

function backLabelFor(back: string, coffeeName: string): string {
  if (back === '/') return 'Back to Home';
  if (/^\/coffees\/\d+$/.test(back)) return `Back to ${coffeeName}`;
  if (/^\/bags\/\d+$/.test(back)) return 'Back to the bag';
  if (/^\/cups\/\d+$/.test(back)) return 'Back to the cup';
  return 'Back';
}

export const recipeValues = (b: RecipeBlock, unit: TempUnit): Values => ({
  dose: b.doseDg === null ? '' : showDose(b.doseDg),
  water: b.waterDg === null ? '' : showWater(b.waterDg),
  yield: b.yieldDg === null ? '' : showDose(b.yieldDg),
  time: b.timeS === null ? '' : showDuration(b.timeS),
  temp: b.tempDc === null ? '' : showTemperature(b.tempDc, unit),
  technique: b.technique ?? '',
  drink: b.drink ?? '',
  drink_other: b.drinkOther ?? '',
  milk: b.milk ?? '',
  milk_other: b.milkOther ?? '',
  iced: b.isIced ? '1' : '',
});

const NO_NUMBERS: Values = Object.fromEntries(MEASURED_FIELDS.map((f) => [f, '']));

/**
 * The rows a form shows for a brew family. With Weights and times off, the ones that take
 * a scale, a timer or a thermometer are left out, unless one already holds a number: a cup
 * or recipe that has them keeps them, and can still be put right.
 */
export function rowsShown(family: Family, settings: Settings, values: Values) {
  const numbers = settings.weightsAndTimes || MEASURED_FIELDS.some((f) => one(values, f).trim() !== '');
  return (field: RecipeField) => hasField(family, field) && (numbers || !isMeasured(field));
}

export type Chosen = {
  block: RecipeBlock;
  label: string;
  brewerId: number | null;
  grinderId: number | null;
  grindText: string | null;
  recipeId: number | null;
  /** A recipe belongs to one brew family; a cup to brew again is free of this check. */
  family?: string;
};

/**
 * Everything the form needs. `want` carries the bag, brewer and grinder asked for (by the
 * address or by the form being sent back); `chosen` is a cup to brew again or a recipe;
 * `cup` is the cup being edited.
 */
export async function loadCupContext(
  c: Context<AppEnv>,
  want: { bagId: number; brewerId?: number | null; grinderId?: number | null; back?: string | null },
  chosen: Chosen | null,
  cup: CupDetail | null,
): Promise<CupContext | 'no-bag' | 'no-brewer'> {
  const { db, today, clock, settings } = c.var;
  const unit = settings.temperatureUnit;
  const bag = await bagById(db, want.bagId);
  if (!bag) return 'no-bag';
  const coffee = await db
    .selectFrom('coffees')
    .innerJoin('roasters', 'roasters.id', 'coffees.roasterId')
    .select(['coffees.id', 'coffees.name', 'roasters.name as roasterName'])
    .where('coffees.id', '=', bag.coffeeId)
    .executeTakeFirstOrThrow();

  const allBrewers = await db
    .selectFrom('brewers')
    .select(['id', 'name', 'family', 'isActive'])
    .orderBy('name')
    .execute();
  const keepBrewer = cup?.brewerId ?? null;
  const brewers = allBrewers.filter((b) => b.isActive || b.id === keepBrewer || b.id === want.brewerId);
  if (brewers.length === 0) return 'no-brewer';
  const lastOfBag = await lastCupOfBag(db, bag.id, cup?.id ?? null);
  const brewerId =
    [want.brewerId, cup?.brewerId, chosen?.brewerId, lastOfBag?.brewerId, await lastBrewerUsed(db)].find(
      (id) => id && brewers.some((b) => b.id === id),
    ) ?? Math.min(...brewers.map((b) => b.id));
  const brewer = brewers.find((b) => b.id === brewerId) ?? (brewers[0] as Brewer);
  const family: Family = isFamily(brewer.family) ? brewer.family : 'other';

  const allGrinders = await db.selectFrom('grinders').selectAll().orderBy('name').execute();
  const grinders = allGrinders.filter(
    (g) => g.isActive || g.id === cup?.grinderId || g.id === want.grinderId,
  );
  let grinder: Grinder | null = null;
  if (hasField(family, 'grinder') && grinders.length > 0) {
    const sameBrewer = lastOfBag?.brewerId === brewer.id ? lastOfBag.grinderId : null;
    const gid = [
      want.grinderId,
      cup?.grinderId,
      chosen?.grinderId,
      sameBrewer,
      await lastGrinderOnBrewer(db, brewer.id),
    ].find((id) => id && grinders.some((g) => g.id === id));
    grinder = grinders.find((g) => g.id === gid) ?? [...grinders].sort((a, b) => a.id - b.id)[0] ?? null;
  }
  const notation = grinder ? notationOf(grinder) : null;

  let values: Values;
  let sourceNote: string | null = null;
  let grindNote: string | null = null;
  if (cup) {
    const parts = cup.rating === null ? null : ratingParts(cup.rating);
    values = {
      ...recipeValues(cup, unit),
      grind: cup.grindText ?? '',
      rating: parts ? String(parts.whole) : '',
      rating_half: parts?.half ? '1' : '',
      extraction: cup.extraction ?? '',
      strength: cup.strength ?? '',
      notes: cup.notes ?? '',
      next_time: cup.nextTime ?? '',
      drank_on: cup.drankOn,
      drank_time: cup.drankTime ?? '',
    };
  } else {
    const picked = pickRecipe({
      family,
      chosen:
        chosen &&
        (chosen.brewerId === null || chosen.brewerId === brewer.id) &&
        (!chosen.family || chosen.family === family)
          ? chosen
          : null,
      lastOnBagBrewer: await lastCupOnBagBrewer(db, bag.id, brewer.id),
      lastOnBrewer: await lastCupOnBrewer(db, brewer.id),
    });
    const s = picked.source;
    // With numbers left out there may be nothing in the recipe to have picked up.
    const carried = RECIPE_FIELDS[family].some(
      (f) => f !== 'grinder' && f !== 'grind' && (settings.weightsAndTimes || !isMeasured(f)),
    );
    sourceNote = !carried
      ? null
      : s.kind === 'chosen'
        ? `Picked up from ${s.label}.`
        : s.kind === 'bag'
          ? 'Picked up from your last cup of this bag.'
          : s.kind === 'brewer'
            ? `Picked up from your last cup on the ${brewer.name}.`
            : null;
    let grind = '';
    if (grinder) {
      if (chosen?.grindText && chosen.grinderId === grinder.id) grind = chosen.grindText;
      else {
        const g = pickGrind(await lastCupOnGrinder(db, grinder.id), coffee.id);
        if (g) {
          grind = g.text;
          if (g.fromOther) grindNote = `From your last cup on the ${grinder.name}, of ${g.fromOther}.`;
        }
      }
    }
    values = {
      ...recipeValues(picked.block, unit),
      ...(settings.weightsAndTimes ? {} : NO_NUMBERS),
      grind,
      drank_on: today,
      drank_time: localTime(clock, settings.timeZone),
    };
  }

  const nextTime =
    !cup && lastOfBag?.nextTime ? { text: lastOfBag.nextTime, drankOn: lastOfBag.drankOn } : null;
  const tasted = cup ? await cupFlavorNames(db, cup.id) : [];
  if (cup) {
    values.flavor = tasted;
    values.photo = await photosOf(db, { cupId: cup.id });
  }
  values.bag_verdict = bag.verdictRating === null ? '' : showRating(bag.verdictRating);
  const flavors = await flavorChoices(db, coffee.id, tasted);
  const figures = await coffeeFigures(db, coffee.id);
  const back = safeBack(want.back ?? (cup ? `/cups/${cup.id}` : '/'));
  return {
    cupId: cup?.id ?? null,
    bag,
    coffee,
    brewers,
    brewer,
    family,
    grinders,
    grinder,
    notation,
    nextTime,
    sourceNote,
    grindNote,
    flavors,
    bestRating: figures.bestRating,
    back,
    backLabel: backLabelFor(back, coffee.name),
    values,
    recipeId: chosen?.recipeId ?? cup?.recipeId ?? null,
    recipes: await db
      .selectFrom('recipes')
      .select(['id', 'name'])
      .where('family', '=', family)
      .where('isArchived', '=', 0)
      .orderBy('name')
      .execute(),
  };
}

const COUNT_WORDS = ['', 'first', 'first two', 'first three', 'first four', 'first five', 'first six'];

/**
 * Where the bag's verdict stepper starts when the bag has none yet: the average of its
 * cups so far, to the nearest half, or 7.0 for a bag with no rated cup.
 */
function verdictStart(bag: Pick<BagRow, 'avgRating'>): string {
  return bag.avgRating === null ? '7.0' : showRating(Math.round(bag.avgRating));
}

/** "8.5" or "8" to half-points; null when it is not a step on the scale. Blank is undefined. */
export function parseBagVerdict(raw: string): number | null | undefined {
  const text = raw.trim();
  if (text === '') return undefined;
  const m = /^(10|[1-9])(?:[.,]([05]))?$/.exec(text);
  if (!m) return null;
  const rating = Number(m[1]) * 2 + (m[2] === '5' ? 1 : 0);
  return rating > 20 ? null : rating;
}

export function cupFormPage(c: Context<AppEnv>, ctx: CupContext, form: FormState, status = 200) {
  const { family, brewer, grinder, notation } = ctx;
  const unit = c.var.settings.temperatureUnit;
  const today = c.var.today;
  const has = rowsShown(family, c.var.settings, form.values);
  const editing = ctx.cupId !== null;
  const action = editing ? `/cups/${ctx.cupId}` : '/cups';
  const reloadBase = editing
    ? `/cups/${ctx.cupId}/edit?back=${encodeURIComponent(ctx.back)}`
    : `/cups/new?bag=${ctx.bag.id}&back=${encodeURIComponent(ctx.back)}`;
  const line = [
    bagTitle(ctx.bag, today),
    ctx.bestRating === null ? null : `Best ${showRating(ctx.bestRating)}`,
  ]
    .filter(Boolean)
    .join(' · ');
  const roasterHint =
    ctx.flavors.roasterCount > 0
      ? ctx.flavors.roasterCount === 1
        ? "The first is the roaster's note for this coffee."
        : `The ${COUNT_WORDS[ctx.flavors.roasterCount] ?? `first ${ctx.flavors.roasterCount}`} are the roaster's notes for this coffee.`
      : undefined;

  return renderPage(
    c,
    { title: editing ? 'Edit cup' : 'Log a cup', bar: 'save', form: { action, save: 'Save cup' } },
    <>
      <Header title={editing ? 'Edit cup' : 'Log a cup'} back={{ href: ctx.back, label: ctx.backLabel }} />
      <main class="kx-page__body" data-reload-url={reloadBase}>
        <ErrorSummary form={form} what="this cup" />
        {ctx.nextTime && (
          <Banner>
            <strong>Next time:</strong> {ctx.nextTime.text}{' '}
            <span class="kx-banner__meta">From your cup on {formatDate(ctx.nextTime.drankOn, today)}.</span>
          </Banner>
        )}
        <CompactLabel roasterName={ctx.coffee.roasterName} name={ctx.coffee.name} line={line} />
        <input type="hidden" name="bag" value={String(ctx.bag.id)} />
        <input type="hidden" name="back" value={ctx.back} />
        {ctx.recipes.length === 0 && ctx.recipeId && (
          <input type="hidden" name="recipe" value={String(ctx.recipeId)} />
        )}
        {!editing && <input type="hidden" name="drank_on" value={String(form.values.drank_on ?? today)} />}
        {!editing && <input type="hidden" name="drank_time" value={String(form.values.drank_time ?? '')} />}

        <Group title="Recipe" note={ctx.sourceNote ?? undefined}>
          <div class="kx-card kx-rows">
            <PickerField
              form={{ values: { ...form.values, brewer: String(brewer.id) }, errors: form.errors }}
              name="brewer"
              label="Brewer"
              options={ctx.brewers.map((b) => ({ value: String(b.id), label: b.name }))}
              reload
            />
            {ctx.recipes.length > 0 && !editing && (
              <PickerField
                form={{
                  values: { ...form.values, recipe: ctx.recipeId ? String(ctx.recipeId) : '' },
                  errors: form.errors,
                }}
                name="recipe"
                label="Recipe"
                options={[
                  { value: '', label: 'None' },
                  ...ctx.recipes.map((r) => ({ value: String(r.id), label: r.name })),
                ]}
                reload
              />
            )}
            {ctx.recipes.length > 0 && editing && ctx.recipeId && (
              <input type="hidden" name="recipe" value={String(ctx.recipeId)} />
            )}
            {grinder && ctx.grinders.length > 1 && (
              <SelectField
                form={{ values: { ...form.values, grinder: String(grinder.id) }, errors: form.errors }}
                name="grinder"
                label="Grinder"
                options={ctx.grinders.map((g) => ({ value: String(g.id), label: g.name }))}
                row
                reload
              />
            )}
            {grinder && ctx.grinders.length === 1 && (
              <input type="hidden" name="grinder" value={String(grinder.id)} />
            )}
            {grinder && notation && (
              <StepperField
                form={form}
                name="grind"
                label="Grind"
                small={grinder.name}
                attrs={stepperAttrs(notation)}
                less="Finer grind"
                more="Coarser grind"
                hint={ctx.grindNote ?? undefined}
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
                less={`Less ${waterLabel(family).toLowerCase()}`}
                more={`More ${waterLabel(family).toLowerCase()}`}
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
                attrs={
                  family === 'espresso'
                    ? { 'data-format': 'time', 'data-step': '1', 'data-min': '0:01' }
                    : { 'data-format': 'time', 'data-step': '5', 'data-min': '0:05' }
                }
                less="Less time"
                more="More time"
              />
            )}
            {has('temp') && (
              <StepperField
                form={form}
                name="temp"
                label="Temperature"
                srSuffix={unit === 'C' ? ', degrees Celsius' : ', degrees Fahrenheit'}
                unit={tempSymbol(unit)}
                inputmode="numeric"
                attrs={
                  unit === 'C'
                    ? { 'data-format': 'number', 'data-step': '1', 'data-min': '1', 'data-max': '100' }
                    : { 'data-format': 'number', 'data-step': '1', 'data-min': '33', 'data-max': '212' }
                }
                less="Lower temperature"
                more="Higher temperature"
              />
            )}
            {has('drink') && (
              <SelectField
                form={form}
                name="drink"
                label="Drink"
                options={Object.entries(DRINK_LABELS).map(([value, label]) => ({ value, label }))}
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
                options={Object.entries(MILK_LABELS).map(([value, label]) => ({ value, label }))}
                blank="None"
                row
              />
            )}
            {has('milk') && (
              <OtherField form={form} list="milk" label="Which milk?" placeholder="Coconut, macadamia" />
            )}
            {has('iced') && <Switch form={form} name="iced" label="Iced" />}
            {has('technique') && (
              <TextField
                form={form}
                name="technique"
                label="Technique"
                placeholder="Bloom 45 g, then two pours"
                maxlength={200}
              />
            )}
          </div>
        </Group>

        <Group title="How was it?">
          <div class="kx-card kx-card--pad">
            <div class="kx-stack kx-stack--lg">
              <RatingInput form={form} />
              {/* The verdict on the whole bag, beside the rating of this cup: it starts
                  where it was left and is saved with the cup. Left empty, it stays as it is. */}
              <StepperField
                form={form}
                name="bag_verdict"
                label="The bag"
                small="Verdict so far"
                attrs={{
                  'data-format': 'number',
                  'data-step': '0.5',
                  'data-min': '1.0',
                  'data-max': '10.0',
                  'data-default': verdictStart(ctx.bag),
                }}
                less="Lower verdict"
                more="Higher verdict"
              />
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
                options={ctx.flavors.names.map((n) => ({ value: n, label: n }))}
                hint={roasterHint}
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
          <div class="kx-stack">
            <TextArea
              form={form}
              name="notes"
              label="Notes"
              placeholder="What did it taste like?"
              maxlength={4000}
            />
            <TextField
              form={form}
              name="next_time"
              label="Next time"
              placeholder="What would you change?"
              hint="You'll see this at the top of your next cup of this bag."
              maxlength={200}
            />
          </div>
        </Group>

        <Group title="Photos">
          <PhotoInput form={form} alt={ctx.coffee.name} />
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

const DRINK_CODES = Object.keys(DRINK_LABELS);
const MILK_CODES = Object.keys(MILK_LABELS);

function cupSchema(family: Family, unit: TempUnit) {
  return z.object({
    drank_on: localDate({ needed: 'Pick the day you drank it.' }),
    drank_time: timeRule(),
    grind: text({ max: 20 }),
    dose: grams({ min: 1, max: 2000, what: 'coffee', example: '18.0' }),
    water: waterGrams({ max: 30000, example: family === 'capsule' ? '150' : '290' }),
    yield: grams({ min: 1, max: 5000, what: 'espresso', example: '36.0' }),
    time: duration({ max: 172800, example: family === 'espresso' ? '0:28' : '2:45' }),
    temp: temperature(unit),
    technique: text({ max: 200 }),
    drink: oneOf(DRINK_CODES, 'Choose a drink from the list.'),
    drink_other: otherName(),
    milk: oneOf(MILK_CODES, 'Choose a milk from the list.'),
    milk_other: otherName(),
    iced: checkbox(),
    rating: wholeNumber({ min: 1, max: 10, message: 'Pick a number from 1 to 10.' }),
    rating_half: checkbox(),
    extraction: oneOf(['sour', 'balanced', 'bitter'] as const),
    strength: oneOf(['weak', 'balanced', 'strong'] as const),
    flavor: list(),
    flavors_more: text({ max: 300 }),
    notes: text({ max: 4000 }),
    next_time: text({ max: 200, tooLong: 'Keep the note for next time short: under 200 characters.' }),
  });
}

export type CupData = {
  drankOn: string;
  drankTime: string | null;
  grinderId: number | null;
  grindText: string | null;
  grindValue: number | null;
  doseDg: number | null;
  waterDg: number | null;
  yieldDg: number | null;
  timeS: number | null;
  tempDc: number | null;
  technique: string | null;
  drink: string | null;
  drinkOther: string | null;
  milk: string | null;
  milkOther: string | null;
  isIced: number;
  rating: number | null;
  extraction: string | null;
  strength: string | null;
  notes: string | null;
  nextTime: string | null;
  flavors: string[];
};

/** Checks a posted cup against its family and grinder, and clears what does not apply. */
export function parseCup(
  values: Values,
  ctx: Pick<CupContext, 'family' | 'grinder' | 'notation'>,
  unit: TempUnit,
):
  | { ok: true; data: CupData; bagVerdict: number | undefined }
  | { ok: false; errors: Record<string, string> } {
  const parsed = check(cupSchema(ctx.family, unit), withoutStrayOthers(values, ['drink', 'milk']));
  const errors: Record<string, string> = parsed.ok ? {} : (parsed.errors as Record<string, string>);
  const has = (f: Parameters<typeof hasField>[1]) => hasField(ctx.family, f);
  // Only the rows this family shows can hold a problem.
  for (const key of [
    'grind',
    'dose',
    'water',
    'yield',
    'time',
    'temp',
    'technique',
    'drink',
    'milk',
  ] as const) {
    if (!has(key) && key !== 'grind') delete errors[key];
  }
  if (!has('drink')) delete errors.drink_other;
  if (!has('milk')) delete errors.milk_other;
  const raw = (k: string) => {
    const v = values[k];
    return (Array.isArray(v) ? v[0] : v)?.trim() ?? '';
  };
  let grindValue: number | null = null;
  const grindText = raw('grind');
  if (has('grind') && ctx.grinder && ctx.notation && grindText) {
    grindValue = parseGrind(grindText, ctx.notation);
    if (grindValue === null) {
      errors.grind = `That isn't a setting on the ${ctx.grinder.name}. Try something like ${exampleGrind(ctx.notation)}.`;
    }
  } else {
    delete errors.grind;
  }
  if (raw('rating') === '10' && (raw('rating_half') === '1' || raw('rating_half') === 'on')) {
    errors.rating = '10 is the top of the scale, so it has no half.';
  }
  const bagVerdict = parseBagVerdict(raw('bag_verdict'));
  if (bagVerdict === null) errors.bag_verdict = 'Try a number from 1 to 10 in halves, like 8.5.';
  if (Object.keys(errors).length > 0 || !parsed.ok) {
    return { ok: false, errors: Object.keys(errors).length ? errors : { _form: 'Something needs a look.' } };
  }
  const d = parsed.data;
  const rating = d.rating === null ? null : ratingFromParts(d.rating, d.rating_half);
  return {
    ok: true,
    bagVerdict: bagVerdict ?? undefined,
    data: {
      drankOn: d.drank_on as string,
      drankTime: d.drank_time,
      grinderId: has('grinder') && ctx.grinder ? ctx.grinder.id : null,
      grindText: has('grind') && ctx.grinder && grindText ? grindText : null,
      grindValue: has('grind') && ctx.grinder && grindText ? grindValue : null,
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
      rating,
      extraction: d.extraction,
      strength: d.strength,
      notes: d.notes,
      nextTime: d.next_time,
      flavors: [...d.flavor, ...(d.flavors_more ?? '').split(/[,;·\n]/)].map((s) => s.trim()).filter(Boolean),
    },
  };
}
