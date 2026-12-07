// Photos on disk. Every upload is decoded and re-encoded as JPEG (at most 2048 px on its
// longest side, turned upright, with all metadata — location included — stripped), then
// named by the SHA-256 of what was written. A 480 px square thumbnail sits beside it.
// A file no photo row points at is an upload whose form was never saved; the sweep
// removes those after a day.
import { createHash } from 'node:crypto';
import { mkdir, readdir, stat, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp, { type Metadata, type OutputInfo } from 'sharp';
import type { Db } from '../db/client.ts';
import type { Clock } from '../time/time.ts';

export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;
/** Enough for a 48-megapixel phone camera; refuses images built to exhaust memory. */
const MAX_PIXELS = 64_000_000;
const READABLE = new Set(['jpeg', 'png', 'webp', 'heif', 'avif', 'gif', 'tiff']);
export const isPhotoName = (name: string) => /^[0-9a-f]{64}(-thumb)?\.jpg$/.test(name);
export const isSha = (s: string) => /^[0-9a-f]{64}$/.test(s);

export class PhotoError extends Error {}

export type StoredPhoto = { sha: string; width: number; height: number; bytes: number };

export async function storePhoto(dir: string, input: Buffer): Promise<StoredPhoto> {
  let format: string | undefined;
  try {
    format = (await sharp(input, { limitInputPixels: MAX_PIXELS }).metadata()).format;
  } catch {
    format = undefined;
  }
  if (!format || !READABLE.has(format)) {
    throw new PhotoError("That file isn't a photo Dialed can read. Try a JPEG, PNG or WebP.");
  }
  let full: { data: Buffer; info: OutputInfo };
  try {
    full = await sharp(input, { limitInputPixels: MAX_PIXELS })
      .rotate()
      .resize(2048, 2048, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer({ resolveWithObject: true });
  } catch {
    throw new PhotoError(
      "That photo is in a format Dialed can't open. On Android, set the camera to save JPEG; on iPhone it converts by itself.",
    );
  }
  const sha = createHash('sha256').update(full.data).digest('hex');
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, `${sha}.jpg`), full.data);
  const thumb = await sharp(full.data)
    .resize(480, 480, { fit: 'cover' })
    .jpeg({ quality: 78, mozjpeg: true })
    .toBuffer();
  await writeFile(join(dir, `${sha}-thumb.jpg`), thumb);
  return { sha, width: full.info.width, height: full.info.height, bytes: full.data.length };
}

export type Owner = { coffeeId: number } | { cupId: number } | { placeId: number };

const ownerColumn = (o: Owner) =>
  'coffeeId' in o
    ? (['coffeeId', o.coffeeId] as const)
    : 'cupId' in o
      ? (['cupId', o.cupId] as const)
      : (['placeId', (o as { placeId: number }).placeId] as const);

export async function photosOf(db: Db, owner: Owner): Promise<string[]> {
  const [col, id] = ownerColumn(owner);
  const rows = await db
    .selectFrom('photos')
    .select('sha256')
    .where(col, '=', id)
    .orderBy('position')
    .orderBy('id')
    .execute();
  return rows.map((r) => r.sha256);
}

/** Makes an owner's photos exactly `shas`, in that order. Unknown files are skipped. */
export async function syncPhotos(db: Db, dir: string, owner: Owner, shas: string[]): Promise<void> {
  const [col, id] = ownerColumn(owner);
  const wanted = [...new Set(shas.filter(isSha))];
  const current = await db.selectFrom('photos').select(['id', 'sha256']).where(col, '=', id).execute();
  const keep = new Set(wanted);
  const gone = current.filter((p) => !keep.has(p.sha256)).map((p) => p.id);
  if (gone.length) await db.deleteFrom('photos').where('id', 'in', gone).execute();
  const have = new Set(current.map((p) => p.sha256));
  for (const [position, sha] of wanted.entries()) {
    if (have.has(sha)) {
      await db
        .updateTable('photos')
        .set({ position })
        .where(col, '=', id)
        .where('sha256', '=', sha)
        .execute();
      continue;
    }
    let meta: Metadata;
    let bytes: number;
    try {
      const file = join(dir, `${sha}.jpg`);
      meta = await sharp(file).metadata();
      bytes = (await stat(file)).size;
    } catch {
      continue;
    }
    await db
      .insertInto('photos')
      .values({ [col]: id, sha256: sha, width: meta.width ?? 1, height: meta.height ?? 1, bytes, position })
      .execute();
  }
}

/** Deletes photo files that no row points at and that are more than a day old. */
export async function sweepOrphans(db: Db, dir: string, clock: Clock): Promise<number> {
  let names: string[];
  try {
    names = await readdir(dir);
  } catch {
    return 0;
  }
  const used = new Set((await db.selectFrom('photos').select('sha256').execute()).map((r) => r.sha256));
  const cutoff = clock.now().epochMilliseconds - 24 * 3600 * 1000;
  let removed = 0;
  for (const name of names) {
    if (!isPhotoName(name)) continue;
    const sha = name.slice(0, 64);
    if (used.has(sha)) continue;
    const file = join(dir, name);
    if ((await stat(file)).mtimeMs < cutoff) {
      await unlink(file);
      removed += 1;
    }
  }
  return removed;
}
