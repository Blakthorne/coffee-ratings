// Where backups live in their bucket, and how one is read back. Kept apart from the
// diaries' own databases, which Cloudflare can also wind back on its own for thirty days.
//   nightly/<who>/2026-12-22.json    every night; the bucket forgets them after 35 days
//   monthly/<who>/2026-12.json       the first of each month; forgotten after 400 days
//   before/<who>/<moment>.json       taken just before a migration or a restore
//   restore/<who>.json               put here by hand, to be read back within the hour
// <who> is "accounts", or a person's number for their diary.
import { type Clock, fileStamp } from '../time/time.ts';
import type { TableFile } from './tables.ts';

const put = (bucket: R2Bucket, name: string, file: TableFile) =>
  bucket.put(name, JSON.stringify(file), { httpMetadata: { contentType: 'application/json' } });

/** `day` is the night's date, 2026-12-22. */
export async function keepNightly(bucket: R2Bucket, who: string, file: TableFile, day: string) {
  await put(bucket, `nightly/${who}/${day}.json`, file);
  if (day.endsWith('-01')) await put(bucket, `monthly/${who}/${day.slice(0, 7)}.json`, file);
}

export async function keepBefore(bucket: R2Bucket, who: string, file: TableFile, clock: Clock) {
  await put(bucket, `before/${who}/${fileStamp(clock)}.json`, file);
}

export async function restoresWaiting(bucket: R2Bucket): Promise<string[]> {
  const { objects } = await bucket.list({ prefix: 'restore/' });
  return objects.flatMap((o) => /^restore\/(accounts|\d+)\.json$/.exec(o.key)?.[1] ?? []);
}

/**
 * Hands a waiting restore to `load`, then takes it out of the way. A file that cannot be
 * read back changes nothing: it stays where it is, and the log says why.
 */
export async function takeRestore(
  bucket: R2Bucket,
  who: string,
  load: (file: TableFile) => Promise<void> | void,
): Promise<boolean> {
  const key = `restore/${who}.json`;
  const object = await bucket.get(key);
  if (!object) return false;
  try {
    await load(await object.json<TableFile>());
  } catch (err) {
    console.error(`Restore of ${who} was refused:`, err);
    return false;
  }
  await bucket.delete(key);
  console.log(`Restored ${who}.`);
  return true;
}
