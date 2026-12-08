// Where a new cup's recipe comes from (docs/domain.md, "The cup form"). The whole recipe
// block comes from one source, so the ratio is always one that was actually brewed:
//   a chosen recipe or cup → the last cup of this bag on this brewer → the last cup on
//   this brewer → the family's defaults.
// Grind is prefilled separately, from the most recent cup on the grinder now chosen.
// Rating, notes and flavors are never prefilled.
import { FAMILY_DEFAULTS, type Family } from './families.ts';

export type RecipeBlock = {
  doseDg: number | null;
  waterDg: number | null;
  yieldDg: number | null;
  timeS: number | null;
  tempDc: number | null;
  technique: string | null;
  drink: string | null;
  /** The name typed when the drink is Other. */
  drinkOther: string | null;
  milk: string | null;
  /** The name typed when the milk is Other. */
  milkOther: string | null;
  isIced: number;
};

export type RecipeSource =
  | { kind: 'chosen'; label: string }
  | { kind: 'bag'; drankOn: string }
  | { kind: 'brewer'; drankOn: string }
  | { kind: 'defaults' };

type Candidate = RecipeBlock & { drankOn: string };

export function pickRecipe(opts: {
  family: Family;
  chosen?: { block: RecipeBlock; label: string } | null;
  lastOnBagBrewer?: Candidate | null;
  lastOnBrewer?: Candidate | null;
}): { block: RecipeBlock; source: RecipeSource } {
  if (opts.chosen) return { block: opts.chosen.block, source: { kind: 'chosen', label: opts.chosen.label } };
  if (opts.lastOnBagBrewer) {
    return { block: opts.lastOnBagBrewer, source: { kind: 'bag', drankOn: opts.lastOnBagBrewer.drankOn } };
  }
  if (opts.lastOnBrewer) {
    return { block: opts.lastOnBrewer, source: { kind: 'brewer', drankOn: opts.lastOnBrewer.drankOn } };
  }
  const d = FAMILY_DEFAULTS[opts.family];
  return {
    block: { ...d, technique: null, drinkOther: null, milk: null, milkOther: null, isIced: 0 },
    source: { kind: 'defaults' },
  };
}

export type GrindCandidate = { grindText: string | null; coffeeId: number | null; coffeeName: string | null };

/** The grind to start from, and whether it came from a different coffee. */
export function pickGrind(
  last: GrindCandidate | null,
  coffeeId: number,
): { text: string; fromOther: string | null } | null {
  if (!last?.grindText) return null;
  return { text: last.grindText, fromOther: last.coffeeId !== coffeeId ? last.coffeeName : null };
}
