// What travels when a coffee is sent to a friend: a copy of the coffee, the café it was had
// at, or both, with a note, a rating and any photos. It is a copy, so nothing done to the
// original later changes it, and it holds only what the send page shows: no cups, no notes
// the sender keeps for themselves, no prices.
import { z } from 'zod';
import type { Db } from '../../db/client.ts';
import { DRINK_LABELS, labelOrOther } from '../../domain/labels.ts';
import { isSha, type PhotoStore } from '../../photos/store.ts';
import { coffeeById, coffeeFlavorNames, coffeeVarietyNames } from '../catalog/queries.ts';
import type { CupDetail } from '../cups/queries.ts';

/** The longest note, and the longest line back. */
export const LONGEST_NOTE = 240;
export const MOST_PHOTOS = 6;

const word = z.string().nullable();
const coffeeSchema = z.object({
  roaster: z.object({ name: z.string(), city: word, country: word, website: word }),
  name: z.string(),
  form: z.string(),
  roastLevel: word,
  roastFor: word,
  caffeine: z.string(),
  isBlend: z.number(),
  blendNotes: word,
  country: word,
  region: word,
  producer: word,
  process: word,
  processOther: word,
  processDetail: word,
  altitudeMinM: z.number().nullable(),
  altitudeMaxM: z.number().nullable(),
  harvest: word,
  sourceUrl: word,
  flavors: z.array(z.string()),
  varieties: z.array(z.string()),
});
const cafeSchema = z.object({
  name: z.string(),
  kind: z.string(),
  address: word,
  city: word,
  region: word,
  country: word,
  website: word,
  /** What was ordered, in words: "Flat white". */
  drink: word,
  /** The coffee in it, when all that is known is a name. */
  coffeeText: word,
});
const parcelSchema = z
  .object({
    note: word,
    /** In half-points, like every rating. */
    rating: z.number().int().min(2).max(20).nullable(),
    /** Whether that is a verdict on the coffee, or the rating of one cup at a café. */
    rated: z.enum(['verdict', 'cup']),
    coffee: coffeeSchema.nullable(),
    cafe: cafeSchema.nullable(),
    photos: z.array(z.object({ sha: z.string().refine(isSha), bytes: z.number() })),
  })
  .refine((p) => p.coffee || p.cafe);

export type CoffeeCopy = z.infer<typeof coffeeSchema>;
export type CafeCopy = z.infer<typeof cafeSchema>;
export type Parcel = z.infer<typeof parcelSchema>;

export const readParcel = (text: string): Parcel => parcelSchema.parse(JSON.parse(text));

/** What the parcel is called in a sentence: the coffee's name, or else the café's. */
export const parcelName = (p: Parcel): string => p.coffee?.name ?? p.cafe?.name ?? 'A coffee';

/** A parcel with an address on it, as one diary hands it to another. */
export type Envelope = {
  id: string;
  fromPerson: number;
  fromName: string;
  parcel: string;
  /** Where Dialed is, for the link in the email. */
  site: string;
};

/** What a friend thought, on its way back. */
export type Reply = { id: string; rating: number; line: string | null };

/**
 * The way to a friend's diary. Either throws when it does not get there, and either can be
 * sent again without harm: a diary keeps the first of each and ignores the rest.
 */
export type Post = {
  coffee(toPerson: number, envelope: Envelope): Promise<void>;
  reply(toPerson: number, reply: Reply): Promise<void>;
};

// ---------- packing ----------

export async function copyCoffee(db: Db, id: number): Promise<CoffeeCopy | null> {
  const c = await coffeeById(db, id);
  if (!c) return null;
  const roaster = await db
    .selectFrom('roasters')
    .select(['name', 'city', 'country', 'website'])
    .where('id', '=', c.roasterId)
    .executeTakeFirstOrThrow();
  return {
    roaster,
    name: c.name,
    form: c.form,
    roastLevel: c.roastLevel,
    roastFor: c.roastFor,
    caffeine: c.caffeine,
    isBlend: c.isBlend,
    blendNotes: c.blendNotes,
    country: c.country,
    region: c.region,
    producer: c.producer,
    process: c.process,
    processOther: c.processOther,
    processDetail: c.processDetail,
    altitudeMinM: c.altitudeMinM,
    altitudeMaxM: c.altitudeMaxM,
    harvest: c.harvest,
    sourceUrl: c.sourceUrl,
    flavors: await coffeeFlavorNames(db, id),
    varieties: await coffeeVarietyNames(db, id),
  };
}

/** The café a cup was had at, and what it was. */
export async function copyCafe(
  db: Db,
  cup: Pick<CupDetail, 'placeId' | 'drink' | 'drinkOther' | 'coffeeText'>,
): Promise<CafeCopy | null> {
  if (!cup.placeId) return null;
  const place = await db
    .selectFrom('places')
    .select(['name', 'kind', 'address', 'city', 'region', 'country', 'website'])
    .where('id', '=', cup.placeId)
    .executeTakeFirst();
  if (!place) return null;
  const drink = cup.drink === 'other' && !cup.drinkOther ? null : cup.drink;
  return {
    ...place,
    drink: labelOrOther(DRINK_LABELS, drink, cup.drinkOther),
    coffeeText: cup.coffeeText,
  };
}

/** The photos chosen on the send page. One that is not in this diary's folder is skipped. */
export async function copyPhotos(store: PhotoStore, shas: string[]): Promise<Parcel['photos']> {
  const photos: Parcel['photos'] = [];
  for (const sha of new Set(shas.filter(isSha))) {
    const file = await store.measure(sha);
    if (file) photos.push({ sha, bytes: file.bytes });
  }
  return photos;
}
