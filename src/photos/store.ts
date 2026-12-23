// Photos. Every upload is written again as JPEG (at most 2048 px on its longest side,
// turned upright, with its location and all other metadata taken out), then named by the
// SHA-256 of what was written. A 480 px square thumbnail sits beside it. A file no photo
// row points at is an upload whose form was never saved; the sweep removes those after a
// day.
import { createHash } from 'node:crypto';
import { sql } from 'kysely';
import type { Db } from '../db/client.ts';
import type { Clock } from '../time/time.ts';
import { stripMetadata } from './jpeg.ts';

/** What Cloudflare Images takes in one go. The form shrinks a photo well below it first. */
export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;
/** Enough for a 48-megapixel phone camera; refuses images built to exhaust memory. */
const MAX_PIXELS = 64_000_000;
/**
 * Room for each person's photos, about two thousand of them. Storage is free up to 10 GB
 * and billed after that, so nobody may get near it.
 */
const MAX_TOTAL_BYTES = 1024 * 1024 * 1024;

export const isPhotoName = (name: string) => /^[0-9a-f]{64}(-thumb)?\.jpg$/.test(name);
export const isSha = (s: string) => /^[0-9a-f]{64}$/.test(s);

export class PhotoError extends Error {}

export type StoredPhoto = { sha: string; width: number; height: number; bytes: number };

/** Where one person's photo files live. */
export type PhotoStore = {
  /** Writes an upload and its thumbnail; throws PhotoError when it cannot be read. */
  save(upload: Blob): Promise<StoredPhoto>;
  open(name: string): Promise<ReadableStream | null>;
  /**
   * Copies a photo from someone else's folder, for a coffee they sent. False when it is no
   * longer there. One already here is written again, so the nightly sweep sees it as new.
   */
  copyFrom(folder: string, sha: string): Promise<boolean>;
  /** The size of a stored photo, or null when there is no such file. */
  measure(sha: string): Promise<{ width: number; height: number; bytes: number } | null>;
  /** Deletes files older than this moment that are not in use. */
  sweep(inUse: Set<string>, olderThanMs: number): Promise<number>;
};

const UNREADABLE = "That file isn't a photo Dialed can read. Try a JPEG, PNG or WebP.";
const UNOPENED =
  "That photo is in a format Dialed can't open. On Android, set the camera to save JPEG; on iPhone it converts by itself.";

/** Photos in R2, under a folder per person, shrunk and re-encoded by Cloudflare Images. */
export function r2Photos(bucket: R2Bucket, images: ImagesBinding, folder: string): PhotoStore {
  const jpeg = async (input: Uint8Array, size: ImageTransform, quality: number) => {
    const result = await images
      .input(new Blob([input]).stream())
      .transform(size)
      .output({ format: 'image/jpeg', quality });
    return stripMetadata(new Uint8Array(await result.response().arrayBuffer()));
  };
  const measureImage = async (data: Uint8Array) => {
    const info = await images.info(new Blob([data]).stream());
    return 'width' in info ? { width: info.width, height: info.height } : null;
  };

  return {
    async save(upload) {
      const input = new Uint8Array(await upload.arrayBuffer());
      const original = await measureImage(input).catch(() => null);
      if (!original || original.width * original.height > MAX_PIXELS) throw new PhotoError(UNREADABLE);
      let full: Uint8Array;
      let thumb: Uint8Array;
      try {
        full = await jpeg(input, { width: 2048, height: 2048, fit: 'scale-down' }, 82);
        thumb = await jpeg(full, { width: 480, height: 480, fit: 'cover' }, 78);
      } catch (err) {
        console.error('photo:', err);
        throw new PhotoError(UNOPENED);
      }
      const size = await measureImage(full);
      if (!size) throw new PhotoError(UNOPENED);
      const sha = createHash('sha256').update(full).digest('hex');
      const httpMetadata = { contentType: 'image/jpeg' };
      await bucket.put(`${folder}/${sha}-thumb.jpg`, thumb, { httpMetadata });
      await bucket.put(`${folder}/${sha}.jpg`, full, {
        httpMetadata,
        customMetadata: { width: String(size.width), height: String(size.height) },
      });
      return { sha, ...size, bytes: full.length };
    },

    async open(name) {
      return (await bucket.get(`${folder}/${name}`))?.body ?? null;
    },

    async copyFrom(from, sha) {
      for (const name of [`${sha}-thumb.jpg`, `${sha}.jpg`]) {
        const file = await bucket.get(`${from}/${name}`);
        if (!file) return false;
        await bucket.put(`${folder}/${name}`, await file.arrayBuffer(), {
          httpMetadata: { contentType: 'image/jpeg' },
          ...(file.customMetadata ? { customMetadata: file.customMetadata } : {}),
        });
      }
      return true;
    },

    async measure(sha) {
      const key = `${folder}/${sha}.jpg`;
      const object = await bucket.head(key);
      if (!object) return null;
      const width = Number(object.customMetadata?.width);
      const height = Number(object.customMetadata?.height);
      if (width > 0 && height > 0) return { width, height, bytes: object.size };
      // A file put there by hand (a restore) does not say; look at the picture itself.
      const file = await bucket.get(key);
      const size = file && (await measureImage(new Uint8Array(await file.arrayBuffer())));
      return size ? { ...size, bytes: object.size } : null;
    },

    async sweep(inUse, olderThanMs) {
      let removed = 0;
      let cursor: string | undefined;
      do {
        const page = await bucket.list({ prefix: `${folder}/`, ...(cursor ? { cursor } : {}) });
        const gone = page.objects
          .filter((o) => {
            const name = o.key.slice(folder.length + 1);
            return isPhotoName(name) && !inUse.has(name.slice(0, 64)) && o.uploaded.getTime() < olderThanMs;
          })
          .map((o) => o.key);
        if (gone.length) await bucket.delete(gone);
        removed += gone.length;
        cursor = page.truncated ? page.cursor : undefined;
      } while (cursor);
      return removed;
    },
  };
}

/**
 * Photos that came with a friend's coffee stay with it (src/modules/friends/parcel.ts):
 * while it waits on Home, and for as long as the coffee or café it became is here.
 */
const RECEIVED_PHOTOS = sql`received_coffees r, json_each(r.parcel, '$.photos') p
  where r.answer is null or r.coffee_id is not null or r.place_id is not null`;

export async function hasRoom(db: Db): Promise<boolean> {
  const { rows } = await sql<{ bytes: number }>`
    select (select coalesce(sum(bytes), 0) from photos)
      + (select coalesce(sum(p.value ->> 'bytes'), 0) from ${RECEIVED_PHOTOS}) as bytes`.execute(db);
  return Number(rows[0]?.bytes ?? 0) < MAX_TOTAL_BYTES;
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
export async function syncPhotos(db: Db, photos: PhotoStore, owner: Owner, shas: string[]): Promise<void> {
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
    const file = await photos.measure(sha);
    if (!file) continue;
    await db
      .insertInto('photos')
      .values({ [col]: id, sha256: sha, ...file, position })
      .execute();
  }
}

/**
 * Deletes photo files that nothing points at and that are more than a day old. One in a
 * coffee still on its way to a friend is needed until it gets there.
 */
export async function sweepOrphans(db: Db, photos: PhotoStore, clock: Clock): Promise<number> {
  const { rows } = await sql<{ sha: string }>`
    select sha256 as sha from photos
    union select p.value ->> 'sha' from ${RECEIVED_PHOTOS}
    union select p.value ->> 'sha' from sent_coffees s, json_each(s.parcel, '$.photos') p
      where s.arrived_at is null`.execute(db);
  return photos.sweep(new Set(rows.map((r) => r.sha)), clock.now().epochMilliseconds - 24 * 3600 * 1000);
}
