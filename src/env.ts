import type { LoginThrottle } from './auth/throttle.ts';
import type { Config } from './config.ts';
import type { Db, Sqlite } from './db/client.ts';
import type { TempUnit } from './domain/units.ts';
import type { Clock } from './time/time.ts';

export type Settings = {
  temperatureUnit: TempUnit;
  currency: string;
  timeZone: string;
};

export type Deps = {
  db: Db;
  sqlite: Sqlite;
  config: Config;
  clock: Clock;
};

// What every request handler can read from the context.
export type AppEnv = {
  Variables: Deps & {
    settings: Settings;
    /** Today's date where the person is, from Settings' time zone. */
    today: string;
    /** The signed-in session's token hash, once the auth middleware has checked it. */
    sessionHash: string | null;
    /** Counts password guesses, at sign-in and when changing the password. */
    throttle: LoginThrottle;
  };
};
