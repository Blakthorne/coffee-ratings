// Hooks the cup routes call for café cups and named recipes.
import type { Context } from 'hono';
import type { AppEnv } from '../../env.ts';
import { cafeCups } from './cafe.tsx';
import type { Chosen } from './form.tsx';
import type { CupDetail } from './queries.ts';

export const cafeCupRoutes = {
  newCafeCup: (c: Context<AppEnv>) => cafeCups.newCafeCup(c),
  editCafeCup: (c: Context<AppEnv>, cup: CupDetail) => cafeCups.editCafeCup(c, cup),
  saveCafeCup: (c: Context<AppEnv>, cup: CupDetail) => cafeCups.saveCafeCup(c, cup),
};

/** A named recipe as the starting point for a new cup. */
export async function chosenFromRecipe(c: Context<AppEnv>, recipeId: number | null): Promise<Chosen | null> {
  if (!recipeId) return null;
  const r = await c.var.db.selectFrom('recipes').selectAll().where('id', '=', recipeId).executeTakeFirst();
  if (!r) return null;
  return {
    block: r,
    label: r.name,
    brewerId: r.brewerId,
    grinderId: r.grinderId,
    grindText: r.grindText,
    recipeId: r.id,
    family: r.family,
  };
}
