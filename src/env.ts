import type { AccountsApi, Who } from './accounts/types.ts';
import type { TableFile } from './backup/tables.ts';
import type { Db, Transaction } from './db/client.ts';
import type { TempUnit } from './domain/units.ts';
import type { Post } from './modules/friends/parcel.ts';
import type { PhotoStore } from './photos/store.ts';
import type { Clock } from './time/time.ts';

export type Settings = {
  temperatureUnit: TempUnit;
  currency: string;
  timeZone: string;
  /** Whether the cup form asks for weights, times and temperatures. */
  weightsAndTimes: boolean;
};

/** What this diary knows about its own backups. */
export type BackupTimes = {
  /** When the last one finished, or null when none has. */
  last: string | null;
  /** When this diary began, so a new one is not told off for having none yet. */
  since: string;
};

/** What a diary's pages work with. Handed in, so the tests can run them anywhere. */
export type Deps = {
  db: Db;
  /** Runs work on the database whole or not at all. Never use db.transaction(). */
  transaction: Transaction<Db>;
  accounts: AccountsApi;
  photos: PhotoStore;
  /** The way to a friend's diary. */
  post: Post;
  backups: () => Promise<BackupTimes>;
  /** Everything in the diary, as one file. */
  exportAll: () => TableFile;
  clock: Clock;
};

// What every request handler can read from the context.
export type AppEnv = {
  Bindings: { who: Who };
  Variables: Deps & {
    /** The signed-in person. */
    who: Who;
    settings: Settings;
    /** Today's date where the person is, from Settings' time zone. */
    today: string;
  };
};
