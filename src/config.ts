import { resolve } from 'node:path';
import { z } from 'zod';
import { ROOT } from './paths.ts';

// Everything the app reads from its environment. None of it is secret: the password
// lives in the database, set from the command line.
const schema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  HOST: z.string().default('127.0.0.1'),
  // The address people type, such as https://coffee.example.com. Used to check that a
  // form was sent from this site, and to decide whether cookies are Secure.
  PUBLIC_ORIGIN: z.url().default('http://localhost:3000'),
  DATA_DIR: z.string().default(resolve(ROOT, 'data')),
  // Written by the backup job; the Settings page warns when it grows old.
  BACKUP_STATUS_FILE: z.string().optional(),
});

export type Config = {
  port: number;
  host: string;
  publicOrigin: string;
  secureCookies: boolean;
  dataDir: string;
  databasePath: string;
  photosDir: string;
  snapshotsDir: string;
  backupStatusFile: string | undefined;
};

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = schema.parse(env);
  const origin = new URL(parsed.PUBLIC_ORIGIN).origin;
  const dataDir = resolve(parsed.DATA_DIR);
  return {
    port: parsed.PORT,
    host: parsed.HOST,
    publicOrigin: origin,
    secureCookies: origin.startsWith('https://'),
    dataDir,
    databasePath: resolve(dataDir, 'coffee.db'),
    photosDir: resolve(dataDir, 'photos'),
    snapshotsDir: resolve(dataDir, 'snapshots'),
    backupStatusFile: parsed.BACKUP_STATUS_FILE,
  };
}
