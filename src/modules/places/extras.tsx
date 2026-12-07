// The part of a place's page that milestone 7 fills in: its photos.
import type { Context } from 'hono';
import type { Child } from 'hono/jsx';
import type { AppEnv } from '../../env.ts';

export async function placeExtras(_c: Context<AppEnv>, _placeId: number): Promise<{ photos: Child | null }> {
  return { photos: null };
}
