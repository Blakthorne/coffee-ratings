// A brewer belongs to a family, and the family decides which recipe fields a cup has.
// This one table drives the cup form's rows, its validation, and which columns are
// cleared when a cup is saved, so the three can never disagree.

export const FAMILIES = ['drip', 'pour_over', 'immersion', 'espresso', 'capsule', 'other'] as const;
export type Family = (typeof FAMILIES)[number];

export type RecipeField =
  | 'grinder'
  | 'grind'
  | 'dose'
  | 'water'
  | 'yield'
  | 'time'
  | 'temp'
  | 'technique'
  | 'drink'
  | 'milk'
  | 'iced';

export const RECIPE_FIELDS: Record<Family, readonly RecipeField[]> = {
  drip: ['dose', 'water', 'milk', 'iced'],
  pour_over: ['grinder', 'grind', 'dose', 'water', 'time', 'temp', 'technique'],
  immersion: ['grinder', 'grind', 'dose', 'water', 'time', 'temp'],
  espresso: ['grinder', 'grind', 'dose', 'yield', 'time', 'drink', 'milk', 'iced'],
  capsule: ['drink', 'iced', 'water'],
  other: ['grinder', 'grind', 'dose', 'water', 'time', 'temp', 'technique', 'drink', 'milk', 'iced'],
};

export function isFamily(x: unknown): x is Family {
  return typeof x === 'string' && (FAMILIES as readonly string[]).includes(x);
}

export function hasField(family: Family, field: RecipeField): boolean {
  return RECIPE_FIELDS[family].includes(field);
}

/**
 * The fields that take a scale, a timer or a thermometer to answer. The cup form leaves
 * them out for someone who has turned off Weights and times (Gear, "Measuring").
 */
export const MEASURED_FIELDS = ['dose', 'water', 'yield', 'time', 'temp'] as const;

export function isMeasured(field: RecipeField): boolean {
  return (MEASURED_FIELDS as readonly RecipeField[]).includes(field);
}

/** What the time row is called in each family. */
export function timeLabel(family: Family): string {
  if (family === 'immersion') return 'Steep time';
  if (family === 'espresso') return 'Shot time';
  return 'Time';
}

/** What the water row is called: a capsule is topped up with water or milk. */
export function waterLabel(family: Family): string {
  return family === 'capsule' ? 'Water or milk' : 'Water';
}

export type RecipeNumbers = {
  doseDg: number | null;
  waterDg: number | null;
  yieldDg: number | null;
  timeS: number | null;
  tempDc: number | null;
  drink: string | null;
};

/** The last resort when nothing has been brewed on this brewer yet. */
export const FAMILY_DEFAULTS: Record<Family, RecipeNumbers> = {
  drip: { doseDg: 300, waterDg: 5000, yieldDg: null, timeS: null, tempDc: null, drink: null },
  pour_over: { doseDg: 180, waterDg: 3000, yieldDg: null, timeS: 180, tempDc: 940, drink: null },
  immersion: { doseDg: 150, waterDg: 2500, yieldDg: null, timeS: 240, tempDc: 940, drink: null },
  espresso: { doseDg: 180, waterDg: null, yieldDg: 360, timeS: 28, tempDc: null, drink: 'espresso' },
  capsule: { doseDg: null, waterDg: 1500, yieldDg: null, timeS: null, tempDc: null, drink: 'filter' },
  other: { doseDg: 150, waterDg: 2500, yieldDg: null, timeS: null, tempDc: null, drink: null },
};
