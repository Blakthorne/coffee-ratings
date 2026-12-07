// Jobs run on the server by hand: pnpm cli <command> (or `node dist/cli.js` in the image).
//   set-password   Set or change the one password. Reads it twice, hidden, or once from a pipe.
//   migrate        Bring the database up to date without starting the server.
//   sign-out-all   End every session, on every device.
import { mkdirSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { hashPassword, MIN_PASSWORD_LENGTH } from './auth/password.ts';
import { loadConfig } from './config.ts';
import { kyselyFor, openSqlite } from './db/client.ts';
import { migrate } from './db/migrate.ts';
import { nowString, systemClock } from './time/time.ts';

function ask(question: string, hidden: boolean): Promise<string> {
  return new Promise((resolve) => {
    const rl = createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: process.stdin.isTTY,
    });
    if (hidden && process.stdin.isTTY) {
      // Print the question, then echo nothing while the password is typed.
      const out = rl as unknown as { _writeToOutput: (s: string) => void };
      out._writeToOutput = (s: string) => {
        if (s.includes(question)) process.stdout.write(question);
      };
    }
    rl.question(question, (answer) => {
      rl.close();
      if (hidden && process.stdin.isTTY) process.stdout.write('\n');
      resolve(answer);
    });
  });
}

async function readPassword(): Promise<string> {
  if (!process.stdin.isTTY) {
    const chunks: Buffer[] = [];
    for await (const chunk of process.stdin) chunks.push(chunk as Buffer);
    return Buffer.concat(chunks)
      .toString('utf8')
      .replace(/\r?\n$/, '');
  }
  const first = await ask('New password: ', true);
  const second = await ask('Same again: ', true);
  if (first !== second) throw new Error('The two passwords did not match. Nothing was changed.');
  return first;
}

const config = loadConfig();
mkdirSync(config.dataDir, { recursive: true });
const sqlite = openSqlite(config.databasePath);
const command = process.argv[2];

try {
  if (command === 'migrate') {
    const applied = migrate(sqlite);
    console.log(applied.length ? applied.map((n) => `Migrated: ${n}`).join('\n') : 'Already up to date.');
  } else if (command === 'set-password') {
    migrate(sqlite);
    const password = await readPassword();
    if (password.length < MIN_PASSWORD_LENGTH) {
      throw new Error(`Use at least ${MIN_PASSWORD_LENGTH} characters. Nothing was changed.`);
    }
    const db = kyselyFor(sqlite);
    const passwordHash = await hashPassword(password);
    await db
      .insertInto('credentials')
      .values({ id: 1, passwordHash, updatedAt: nowString(systemClock) })
      .onConflict((oc) => oc.column('id').doUpdateSet({ passwordHash, updatedAt: nowString(systemClock) }))
      .execute();
    await db.deleteFrom('sessions').execute();
    console.log('Password set. Every device has been signed out; sign in again with the new one.');
  } else if (command === 'sign-out-all') {
    const result = sqlite.prepare('delete from sessions').run();
    console.log(`Signed out ${result.changes} session(s).`);
  } else {
    console.log('Usage: pnpm cli <set-password | migrate | sign-out-all>');
    process.exitCode = command ? 1 : 0;
  }
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
} finally {
  sqlite.close();
}
