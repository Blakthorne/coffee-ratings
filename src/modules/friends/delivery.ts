// Getting a coffee to a friend's diary, and what they thought of it back. Everything is
// written down here before it is sent and marked once it has arrived, so whatever goes
// wrong in between, it is still waiting for the next try: the hourly timer's, or the next
// thing this person sends. A diary ignores a second copy, so trying again is always safe.
import type { Db } from '../../db/client.ts';
import type { Deps } from '../../env.ts';
import { hasRoom, type PhotoStore } from '../../photos/store.ts';
import { type Clock, nowString } from '../../time/time.ts';
import { type Envelope, type Parcel, type Reply, readParcel } from './parcel.ts';

/** Sends whatever has not arrived yet. `me` is the number of the person whose diary this is. */
export async function sendWaiting(deps: Pick<Deps, 'db' | 'post' | 'clock'>, me: number): Promise<void> {
  const { db, post, clock } = deps;
  // One that does not get there must not hold up the rest.
  const attempt = async (what: string, work: () => Promise<unknown>) => {
    try {
      await work();
    } catch (err) {
      console.error(`${what} did not get there, and will be tried again:`, err);
    }
  };
  const coffees = await db
    .selectFrom('sentCoffees')
    .select(['id', 'fromName', 'toPerson', 'parcel', 'site'])
    .where('arrivedAt', 'is', null)
    .orderBy('sentAt')
    .execute();
  for (const { toPerson, ...rest } of coffees) {
    await attempt('A coffee', async () => {
      await post.coffee(toPerson, { ...rest, fromPerson: me });
      await db
        .updateTable('sentCoffees')
        .set({ arrivedAt: nowString(clock) })
        .where('id', '=', rest.id)
        .where('arrivedAt', 'is', null)
        .execute();
    });
  }
  const replies = await db
    .selectFrom('receivedCoffees')
    .select(['id', 'fromPerson', 'replyRating', 'replyLine'])
    .where('repliedAt', 'is not', null)
    .where('replyArrivedAt', 'is', null)
    .orderBy('repliedAt')
    .execute();
  for (const r of replies) {
    await attempt('A reply', async () => {
      await post.reply(r.fromPerson, { id: r.id, rating: Number(r.replyRating), line: r.replyLine });
      await db
        .updateTable('receivedCoffees')
        .set({ replyArrivedAt: nowString(clock) })
        .where('id', '=', r.id)
        .execute();
    });
  }
}

/** Keeps a coffee a friend sent, with its photos. False when it was already here. */
export async function keepCoffee(
  { db, photos, clock }: { db: Db; photos: PhotoStore; clock: Clock },
  envelope: Envelope,
): Promise<boolean> {
  const { id, fromPerson, fromName } = envelope;
  const here = await db.selectFrom('receivedCoffees').select('id').where('id', '=', id).executeTakeFirst();
  if (here) return false;
  const parcel = readParcel(envelope.parcel);
  // The photos come first, so a coffee never points at one that is not here. Where there is
  // no room for them, or one is gone, the coffee comes without.
  const brought: Parcel['photos'] = [];
  if (parcel.photos.length && (await hasRoom(db))) {
    for (const photo of parcel.photos) {
      if (await photos.copyFrom(String(fromPerson), photo.sha)) brought.push(photo);
    }
  }
  const kept = await db
    .insertInto('receivedCoffees')
    .values({
      id,
      fromPerson,
      fromName,
      parcel: JSON.stringify({ ...parcel, photos: brought }),
      receivedAt: nowString(clock),
    })
    .onConflict((oc) => oc.column('id').doNothing())
    .returning('id')
    .executeTakeFirst();
  return !!kept;
}

/** Keeps what a friend thought of a coffee sent to them: the first word of it only. */
export async function keepReply({ db, clock }: { db: Db; clock: Clock }, reply: Reply): Promise<void> {
  const now = nowString(clock);
  await db
    .updateTable('sentCoffees')
    .set((eb) => ({
      repliedAt: now,
      replyRating: reply.rating,
      replyLine: reply.line,
      // They have it, even if word of that was lost.
      arrivedAt: eb.fn.coalesce('arrivedAt', eb.val(now)),
    }))
    .where('id', '=', reply.id)
    .where('repliedAt', 'is', null)
    .execute();
}
