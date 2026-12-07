// The photos on a place's page.
import type { Context } from 'hono';
import type { Child } from 'hono/jsx';
import type { AppEnv } from '../../env.ts';
import { photosOf } from '../../photos/store.ts';
import { PhotoStrip } from '../../ui/kit.tsx';

export async function placeExtras(c: Context<AppEnv>, placeId: number): Promise<{ photos: Child | null }> {
  const place = await c.var.db
    .selectFrom('places')
    .select('name')
    .where('id', '=', placeId)
    .executeTakeFirst();
  return {
    photos: <PhotoStrip shas={await photosOf(c.var.db, { placeId })} alt={place?.name ?? 'The place'} />,
  };
}
