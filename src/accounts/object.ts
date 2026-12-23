// The one Durable Object that knows who may sign in. It answers the sign-in pages itself;
// the Worker and the diaries ask it everything else through the calls below.
import { DurableObject } from 'cloudflare:workers';
import type { Hono } from 'hono';
import { keepBefore, keepNightly, takeRestore } from '../backup/files.ts';
import { ACCOUNT_TABLES, dumpTables, durableTables, loadTables } from '../backup/tables.ts';
import { type AccountsDb, kyselyFor } from '../db/client.ts';
import { durableDialect } from '../db/durable.ts';
import { appliedVersions, durableTarget, migrate, parseMigrations } from '../db/migrate.ts';
import { systemClock as clock } from '../time/time.ts';
import { Accounts } from './accounts.ts';
import { cloudflareMail, type Mailer } from './mail.ts';
import { askPwnedPasswords, type LeakCheck } from './passwords.ts';
import { createSignIn } from './sign-in.tsx';
import type { AccountsApi, RegistrationResponseJSON, Site } from './types.ts';

const migrations = parseMigrations(
  import.meta.glob<string>('../../db/accounts/*.sql', { query: '?raw', import: 'default', eager: true }),
);

/** The browser tests read each email from a page. The build leaves all of this out of what goes live. */
const TESTING = import.meta.env.MODE === 'e2e';

export class AccountsObject extends DurableObject<Env> implements AccountsApi {
  private readonly accounts: Accounts;
  private readonly signIn: Hono;
  private readonly sent = new Map<string, string>();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    const mail = this.mailer();
    const db = kyselyFor(durableDialect(ctx.storage.sql)) as AccountsDb;
    this.accounts = new Accounts(db, clock, mail, this.leakCheck());
    this.signIn = createSignIn({ accounts: this.accounts, mail });
    ctx.blockConcurrencyWhile(() => this.start());
  }

  private async start(): Promise<void> {
    const target = durableTarget(this.ctx.storage);
    const applied = appliedVersions(target);
    const isNew = applied.size === 0;
    const pending = migrations.some((m) => !applied.has(m.version));
    // A copy is put aside first, so a bad migration can be undone with a restore.
    if (pending && !isNew) await keepBefore(this.env.BACKUPS, 'accounts', this.dump(), clock);
    for (const name of migrate(target, migrations)) console.log(`Accounts: ${name}`);
    if (isNew) await this.restore();
    await this.accounts.ensureOwner(this.env.OWNER_EMAIL);
  }

  /** The browser tests must not depend on another site, so there one password stands for them all. */
  private leakCheck(): LeakCheck {
    return TESTING ? async (password) => password === 'correcthorsebatterystaple' : askPwnedPasswords;
  }

  private mailer(): Mailer {
    if (TESTING) {
      return {
        code: async (to, code) => void this.sent.set(to, code),
        invitation: async (to, _from, link) => void this.sent.set(`invitation:${to}`, link),
        newPassword: async (to, news) => void this.sent.set(`password:${to}`, news.when),
        coffee: async (to, from) => void this.sent.set(`coffee:${to}`, from),
      };
    }
    if (import.meta.env.MODE === 'development') {
      return {
        code: async (to, code) => console.log(`Sign-in code for ${to}: ${code}`),
        invitation: async (to, _from, link) => console.log(`Invitation for ${to}: ${link}`),
        newPassword: async (to) => console.log(`New password for ${to}`),
        coffee: async (to, from) => console.log(`A coffee from ${from} for ${to}`),
      };
    }
    return cloudflareMail(this.env.EMAIL, this.env.MAIL_FROM);
  }

  /** The sign-in pages. */
  async serve(request: Request): Promise<Response> {
    if (TESTING) {
      const url = new URL(request.url);
      if (url.pathname === '/sign-in/test-code') {
        return new Response(this.sent.get(url.searchParams.get('email') ?? '') ?? '');
      }
    }
    return this.signIn.fetch(request);
  }

  // ---------- backups ----------
  private dump() {
    return dumpTables(durableTables(this.ctx.storage), ACCOUNT_TABLES, clock);
  }

  async nightly(day: string): Promise<void> {
    await keepNightly(this.env.BACKUPS, 'accounts', this.dump(), day);
  }

  /** Reads back restore/accounts.json, if it is waiting. Everyone then signs in again. */
  async restore(): Promise<void> {
    await takeRestore(this.env.BACKUPS, 'accounts', async (file) => {
      await keepBefore(this.env.BACKUPS, 'accounts', this.dump(), clock);
      loadTables(durableTables(this.ctx.storage), ACCOUNT_TABLES, file);
    });
  }

  // ---------- what the Worker and the diaries ask ----------
  async checkSession(token: string) {
    return this.accounts.checkSession(token);
  }
  async everyone() {
    return this.accounts.everyone();
  }
  async sessionsOf(personId: number) {
    return this.accounts.sessionsOf(personId);
  }
  async endSession(personId: number, tokenHash: string) {
    return this.accounts.endSession(personId, tokenHash);
  }
  async endOtherSessions(personId: number, keep: string) {
    return this.accounts.endOtherSessions(personId, keep);
  }
  async passwordOf(personId: number, session: string) {
    return this.accounts.passwordOf(personId, session);
  }
  async passwordOffered(personId: number) {
    return this.accounts.passwordOffered(personId);
  }
  async choosePassword(
    personId: number,
    session: string,
    site: Site,
    typed: { current: string; password: string },
  ) {
    return this.accounts.choosePassword(personId, session, site, typed);
  }
  async passkeysOf(personId: number) {
    return this.accounts.passkeysOf(personId);
  }
  async passkeyToAdd(personId: number, site: Site) {
    return this.accounts.passkeyToAdd(personId, site);
  }
  async addPasskey(personId: number, site: Site, response: RegistrationResponseJSON, label: string) {
    return this.accounts.addPasskey(personId, site, response, label);
  }
  async removePasskey(personId: number, id: string) {
    return this.accounts.removePasskey(personId, id);
  }
  async chooseName(personId: number, name: string) {
    return this.accounts.chooseName(personId, name);
  }
  async friendsOf(personId: number) {
    return this.accounts.friendsOf(personId);
  }
  async tellOfCoffee(toPersonId: number, fromName: string, site: string) {
    return this.accounts.tellOfCoffee(toPersonId, fromName, site);
  }
  async people(byPersonId: number) {
    return this.accounts.people(byPersonId);
  }
  async invite(byPersonId: number, email: string, site: Site) {
    return this.accounts.invite(byPersonId, email, site);
  }
  async inviteAgain(byPersonId: number, personId: number, site: Site) {
    return this.accounts.inviteAgain(byPersonId, personId, site);
  }
  async letGo(byPersonId: number, personId: number) {
    return this.accounts.letGo(byPersonId, personId);
  }
}
