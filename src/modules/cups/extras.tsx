// Hooks the cup routes call for café cups (milestone 5) and named recipes (milestone 6).
// Until those land, a café cup has no form and no recipe is ever chosen.
import type { Context } from 'hono';
import type { AppEnv } from '../../env.ts';
import { notFoundPage } from '../../ui/pages.tsx';
import type { Chosen } from './form.tsx';
import type { CupDetail } from './queries.ts';

export const cafeCupRoutes = {
  newCafeCup: (c: Context<AppEnv>) => notFoundPage(c),
  editCafeCup: (c: Context<AppEnv>, _cup: CupDetail) => notFoundPage(c),
  saveCafeCup: (c: Context<AppEnv>, _cup: CupDetail) => notFoundPage(c),
};

export async function chosenFromRecipe(
  _c: Context<AppEnv>,
  _recipeId: number | null,
): Promise<Chosen | null> {
  return null;
}
