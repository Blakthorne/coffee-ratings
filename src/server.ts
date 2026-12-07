// Start-up: open the database, bring it up to date safely, then serve.
// If migrations are pending on a database that already holds data, it is first copied
// aside and the copy checked, so a bad migration can be rolled back with the previous
// image and that snapshot.
import { mkdirSync } from 'node:fs';
import { serve } from '@hono/node-server';
import { createApp } from './app.ts';
import { sweepExpiredSessions } from './auth/session.ts';
import { loadConfig } from './config.ts';
import { kyselyFor, openSqlite } from './db/client.ts';
import { appliedVersions, migrate, pendingMigrations, snapshot } from './db/migrate.ts';
import { fileStamp, systemClock } from './time/time.ts';

const config = loadConfig();
const clock = systemClock;
mkdirSync(config.dataDir, { recursive: true });
mkdirSync(config.photosDir, { recursive: true });

const sqlite = openSqlite(config.databasePath);
const pending = pendingMigrations(sqlite);
if (pending.length > 0) {
  if (appliedVersions(sqlite).size > 0) {
    const copy = await snapshot(sqlite, config.snapshotsDir, fileStamp(clock));
    console.log(`Snapshot before migrating: ${copy}`);
  }
  for (const name of migrate(sqlite)) console.log(`Migrated: ${name}`);
}

const db = kyselyFor(sqlite);
await sweepExpiredSessions(db, clock);

const app = createApp({ db, sqlite, config, clock });
const server = serve({ fetch: app.fetch, port: config.port, hostname: config.host }, (info) => {
  console.log(`Dialed is listening on ${info.address}:${info.port}`);
});

function shutdown() {
  server.close(() => {
    sqlite.close();
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 5000).unref();
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
