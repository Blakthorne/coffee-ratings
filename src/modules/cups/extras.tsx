// Hooks the cup routes call for café cups and named recipes (milestone 6).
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

export async function chosenFromRecipe(
  _c: Context<AppEnv>,
  _recipeId: number | null,
): Promise<Chosen | null> {
  return null;
}
