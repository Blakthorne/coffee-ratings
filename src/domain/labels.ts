// The words shown for each stored code. Sentence case, per design/foundations/voice.md.
import type { Family } from './families.ts';

export const FAMILY_LABELS: Record<Family, string> = {
  drip: 'Drip machine',
  pour_over: 'Pour-over',
  immersion: 'Immersion',
  espresso: 'Espresso',
  capsule: 'Capsule',
  other: 'Something else',
};

/** The families as a list to choose from, with examples for the names not everyone knows. */
export const FAMILY_CHOICES: Record<Family, string> = {
  ...FAMILY_LABELS,
  pour_over: 'Pour-over (V60, Chemex)',
  immersion: 'Immersion (French press, AeroPress)',
  capsule: 'Capsule (Nespresso, Keurig)',
};

export const DRINK_LABELS: Record<string, string> = {
  filter: 'Filter coffee',
  espresso: 'Espresso',
  americano: 'Americano',
  macchiato: 'Macchiato',
  cortado: 'Cortado',
  flat_white: 'Flat white',
  cappuccino: 'Cappuccino',
  latte: 'Latte',
  mocha: 'Mocha',
  cold_brew: 'Cold brew',
  other: 'Something else',
};

export const MILK_LABELS: Record<string, string> = {
  whole: 'Whole',
  low_fat: 'Low-fat',
  oat: 'Oat',
  almond: 'Almond',
  soy: 'Soy',
  other: 'Other',
};

export const PROCESS_LABELS: Record<string, string> = {
  washed: 'Washed',
  natural: 'Natural',
  honey: 'Honey',
  wet_hulled: 'Wet-hulled',
  anaerobic: 'Anaerobic',
  carbonic: 'Carbonic maceration',
  co_ferment: 'Co-fermented',
  other: 'Other',
};

export const ROAST_LEVEL_LABELS: Record<string, string> = {
  light: 'Light',
  medium_light: 'Medium-light',
  medium: 'Medium',
  medium_dark: 'Medium-dark',
  dark: 'Dark',
};

export const ROAST_FOR_LABELS: Record<string, string> = {
  filter: 'For filter',
  espresso: 'For espresso',
  omni: 'Omni',
};

export const FORM_LABELS: Record<string, string> = {
  beans: 'Beans',
  capsule: 'Capsules',
  other: 'Something else',
};

export const CAFFEINE_LABELS: Record<string, string> = {
  regular: 'Regular',
  decaf: 'Decaf',
  half: 'Half-caf',
};

export const BUY_AGAIN_LABELS: Record<string, string> = {
  yes: 'Buy again',
  maybe: 'Maybe',
  no: 'Not again',
};

export const EXTRACTION_LABELS: Record<string, string> = {
  sour: 'Sour',
  balanced: 'Balanced',
  bitter: 'Bitter',
};
export const STRENGTH_LABELS: Record<string, string> = {
  weak: 'Weak',
  balanced: 'Balanced',
  strong: 'Strong',
};

export const PLACE_KIND_LABELS: Record<string, string> = { cafe: 'Café', roastery: 'Roastery', shop: 'Shop' };

export const FLAVOR_CATEGORY_LABELS: Record<string, string> = {
  fruit: 'Fruit',
  floral: 'Floral and tea',
  sweet: 'Sweet',
  nutty_cocoa: 'Nutty and cocoa',
  spice: 'Spice',
  roast: 'Roast',
  vegetal: 'Green and herbal',
  fermented: 'Fermented',
  other: 'Other',
};

// ---------- countries ----------
// Every region the runtime can name, from its own data, so no list is kept by hand.
const NOT_COUNTRIES = new Set([
  'EU',
  'EZ',
  'UN',
  'QO',
  'XA',
  'XB',
  'ZZ',
  'AC',
  'CP',
  'DG',
  'EA',
  'IC',
  'TA',
  'CQ',
]);
const regionNames = new Intl.DisplayNames(['en-US'], { type: 'region', fallback: 'none' });

export const COUNTRIES: { code: string; name: string }[] = (() => {
  const out: { code: string; name: string }[] = [];
  for (let a = 65; a <= 90; a += 1) {
    for (let b = 65; b <= 90; b += 1) {
      const code = String.fromCharCode(a, b);
      if (NOT_COUNTRIES.has(code)) continue;
      const name = regionNames.of(code);
      if (name && name !== code) out.push({ code, name });
    }
  }
  return out.sort((x, y) => x.name.localeCompare(y.name, 'en-US'));
})();

const COUNTRY_BY_CODE = new Map(COUNTRIES.map((c) => [c.code, c.name]));

export function countryName(code: string | null | undefined): string | null {
  return code ? (COUNTRY_BY_CODE.get(code) ?? code) : null;
}

export function isCountry(code: string): boolean {
  return COUNTRY_BY_CODE.has(code);
}

export function label(map: Record<string, string>, code: string | null | undefined): string | null {
  return code ? (map[code] ?? code) : null;
}

/**
 * The words for a choice from a list that has Other (a process, a drink, a milk): the
 * name typed for Other when there is one, so a cup reads "Cortadito", not "Something else".
 */
export function labelOrOther(
  map: Record<string, string>,
  code: string | null | undefined,
  other: string | null | undefined,
): string | null {
  return code === 'other' && other ? other : label(map, code);
}
