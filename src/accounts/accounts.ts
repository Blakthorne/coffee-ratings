// Who may sign in, and how: invitations, passwords, emailed codes, passkeys and sessions. Plain code
// over a database and a clock, so the tests can run it anywhere; src/accounts/object.ts is
// the Durable Object around it.
import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from '@simplewebauthn/server';
import { sql } from 'kysely';
import type { AccountsDb } from '../db/client.ts';
import {
  type Clock,
  formatDate,
  formatTime,
  hoursSince,
  instantPlusDays,
  instantPlusMinutes,
  instantToLocal,
  isBefore,
  isTimeZone,
  minutesUntil,
  nowString,
} from '../time/time.ts';
import { type Mailer, whyNot } from './mail.ts';
import {
  hashPassword,
  type LeakCheck,
  LONGEST_WAIT_MINUTES,
  MISSES_BEFORE_STOP,
  MISSES_BEFORE_WAIT,
  type Miss,
  missWords,
  verifyPassword,
  whyNotPassword,
} from './passwords.ts';
import type {
  AccountsApi,
  AuthenticationResponseJSON,
  Friend,
  Invited,
  PasskeyInfo,
  PasswordInfo,
  PasswordRefusal,
  PersonInfo,
  PublicKeyCredentialRequestOptionsJSON,
  RegistrationResponseJSON,
  SessionInfo,
  Site,
  Who,
} from './types.ts';

/** A session lasts about thirteen months, renewed at most once a day whenever it is used. */
export const SESSION_DAYS = 396;
const RENEW_AFTER_HOURS = 24;

/** The longest name friends can know someone by. */
const LONGEST_NAME = 40;

/** How long an invitation's link works. */
export const INVITATION_DAYS = 7;

export const CODE_MINUTES = 10;
/** Codes one person can be sent, so nobody can fill a friend's inbox or keep guessing. */
const CODES_IN_A_ROW = 5;
const IN_A_ROW_MINUTES = 15;
const CODES_A_DAY = 20;

const CHALLENGE_MINUTES = 5;

/** How long after a code, a passkey or an invitation a new password needs no old one. */
const PROOF_MINUTES = 15;
/** A run of wrong passwords is forgotten this long after the last of them. */
const MISSES_KEPT_DAYS = 30;

export const hashToken = (token: string): string => createHash('sha256').update(token).digest('hex');
export const newToken = (): string => randomBytes(32).toString('base64url');
export const cleanEmail = (email: string): string => email.trim().toLowerCase();

const hashCode = (flow: string, code: string) => hashToken(`${flow}:${code}`);
const sameHash = (a: string, b: string) =>
  a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export class NotOwnerError extends Error {}

export class Accounts implements AccountsApi {
  private readonly db: AccountsDb;
  private readonly clock: Clock;
  private readonly mail: Mailer;
  private readonly isLeaked: LeakCheck;

  constructor(db: AccountsDb, clock: Clock, mail: Mailer, isLeaked: LeakCheck) {
    this.db = db;
    this.clock = clock;
    this.mail = mail;
    this.isLeaked = isLeaked;
  }

  // ---------- people ----------

  /** Makes sure the owner can sign in, with the address the deployment names. */
  async ensureOwner(rawEmail: string): Promise<void> {
    const email = cleanEmail(rawEmail);
    const owner = await this.db
      .selectFrom('people')
      .select('email')
      .where('isOwner', '=', 1)
      .executeTakeFirst();
    if (owner?.email === email) return;
    const taken = await this.db
      .selectFrom('people')
      .select('id')
      .where('email', '=', email)
      .executeTakeFirst();
    if (taken) {
      // Going on would stop everyone signing in; the owner's old address still works.
      console.error('OWNER_EMAIL belongs to someone else on the list. Remove them first.');
      return;
    }
    if (owner) await this.db.updateTable('people').set({ email }).where('isOwner', '=', 1).execute();
    else await this.db.insertInto('people').values({ email, isOwner: 1 }).execute();
  }

  /** The owner's own address, or a refusal. */
  private async mustBeOwner(personId: number): Promise<string> {
    const person = await this.db
      .selectFrom('people')
      .select(['isOwner', 'email'])
      .where('id', '=', personId)
      .executeTakeFirst();
    if (person?.isOwner !== 1) throw new NotOwnerError('Only the owner can do this.');
    return person.email;
  }

  async people(byPersonId: number): Promise<PersonInfo[]> {
    await this.mustBeOwner(byPersonId);
    const rows = await this.db
      .selectFrom('people')
      .select(['id', 'email', 'isOwner', 'createdAt', 'lastSeenAt'])
      .where('removedAt', 'is', null)
      .orderBy('isOwner', 'desc')
      .orderBy('email')
      .execute();
    return rows.map((r) => ({ ...r, isOwner: r.isOwner === 1 }));
  }

  /**
   * Puts someone on the list and emails them an invitation. Someone let go before comes
   * back to the coffee they had.
   */
  async invite(byPersonId: number, rawEmail: string, site: Site): Promise<Invited> {
    const from = await this.mustBeOwner(byPersonId);
    const email = cleanEmail(rawEmail);
    const known = await this.db
      .selectFrom('people')
      .select(['id', 'removedAt'])
      .where('email', '=', email)
      .executeTakeFirst();
    if (known && known.removedAt === null) return { personId: known.id, result: 'already' };
    if (known) {
      await this.db.updateTable('people').set({ removedAt: null }).where('id', '=', known.id).execute();
      return this.sendInvitation({ id: known.id, email }, from, site);
    }
    const added = await this.db
      .insertInto('people')
      .values({ email, createdAt: nowString(this.clock) })
      .returning('id')
      .executeTakeFirstOrThrow();
    return this.sendInvitation({ id: added.id, email }, from, site);
  }

  async inviteAgain(byPersonId: number, personId: number, site: Site): Promise<Invited> {
    const from = await this.mustBeOwner(byPersonId);
    const person = await this.db
      .selectFrom('people')
      .select(['id', 'email'])
      .where('id', '=', personId)
      .where('isOwner', '=', 0)
      .where('removedAt', 'is', null)
      .executeTakeFirstOrThrow();
    return this.sendInvitation(person, from, site);
  }

  private async sendInvitation(person: { id: number; email: string }, from: string, site: Site) {
    const token = newToken();
    await this.db.deleteFrom('invitations').where('personId', '=', person.id).execute();
    await this.db
      .insertInto('invitations')
      .values({
        tokenHash: hashToken(token),
        personId: person.id,
        expiresAt: instantPlusDays(this.clock, INVITATION_DAYS),
      })
      .execute();
    try {
      // The token goes in the query, which is kept out of the logs (cloudflare.config.ts).
      await this.mail.invitation(person.email, from, `${site.origin}/sign-in/invitation?token=${token}`);
    } catch (err) {
      console.error('An invitation was not sent:', whyNot(err));
      return { personId: person.id, result: 'not sent' as const };
    }
    return { personId: person.id, result: 'sent' as const };
  }

  /** The address an invitation is for, while its link still works. Looking does not use it. */
  async invitationFor(token: string): Promise<string | null> {
    const row = await this.db
      .selectFrom('invitations')
      .innerJoin('people', 'people.id', 'invitations.personId')
      .select('people.email')
      .where('invitations.tokenHash', '=', hashToken(token))
      .where('invitations.usedAt', 'is', null)
      .where('invitations.expiresAt', '>', nowString(this.clock))
      .executeTakeFirst();
    return row?.email ?? null;
  }

  /** Uses an invitation, once, and says whose it was. */
  async acceptInvitation(token: string): Promise<number | null> {
    const row = await this.db
      .updateTable('invitations')
      .set({ usedAt: nowString(this.clock) })
      .where('tokenHash', '=', hashToken(token))
      .where('usedAt', 'is', null)
      .where('expiresAt', '>', nowString(this.clock))
      .returning('personId')
      .executeTakeFirst();
    return row?.personId ?? null;
  }

  /** Ends someone's access everywhere at once. Their coffee is kept. */
  async letGo(byPersonId: number, personId: number): Promise<void> {
    await this.mustBeOwner(byPersonId);
    const gone = await this.db
      .updateTable('people')
      .set({ removedAt: nowString(this.clock), name: null })
      .where('id', '=', personId)
      .where('isOwner', '=', 0)
      .returning('id')
      .executeTakeFirst();
    if (!gone) return;
    const theirs = [
      'sessions',
      'invitations',
      'passwords',
      'signInCodes',
      'passkeys',
      'passkeyChallenges',
    ] as const;
    for (const table of theirs) {
      await this.db.deleteFrom(table).where('personId', '=', personId).execute();
    }
  }

  // ---------- friends ----------

  async chooseName(personId: number, rawName: string): Promise<string | null> {
    const name = rawName
      .replace(/\p{Cc}+/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (name.length > LONGEST_NAME) {
      return `That's a little long. Keep it under ${LONGEST_NAME} characters.`;
    }
    const taken =
      name &&
      (await this.db
        .selectFrom('people')
        .select('id')
        .where('name', '=', name)
        .where('id', '!=', personId)
        .executeTakeFirst());
    if (taken) return `Someone here already goes by ${name}. Try adding an initial.`;
    await this.db
      .updateTable('people')
      .set({ name: name || null })
      .where('id', '=', personId)
      .execute();
    return null;
  }

  async friendsOf(personId: number): Promise<Friend[]> {
    // Someone invited who has never been here has no diary for a coffee to arrive in.
    const here = await this.db
      .selectFrom('people')
      .select(['id', 'email', 'name', 'isOwner'])
      .where('removedAt', 'is', null)
      .where('lastSeenAt', 'is not', null)
      .execute();
    const me = here.find((p) => p.id === personId);
    if (!me) return [];
    // The owner knows everyone's address, so the start of it can stand in for a name.
    const unnamed = (email: string) =>
      me.isOwner ? (email.split('@')[0] ?? email).slice(0, LONGEST_NAME) : 'The owner';
    return here
      .filter((p) => p.id !== me.id && (me.isOwner || p.isOwner || (me.name && p.name)))
      .map((p) => ({ id: p.id, name: p.name ?? unnamed(p.email) }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  async tellOfCoffee(toPersonId: number, fromName: string, site: string): Promise<void> {
    const person = await this.db
      .selectFrom('people')
      .select('email')
      .where('id', '=', toPersonId)
      .where('removedAt', 'is', null)
      .executeTakeFirst();
    if (!person) return;
    try {
      await this.mail.coffee(person.email, fromName, site);
    } catch (err) {
      console.error('Word of a coffee was not sent:', whyNot(err));
    }
  }

  /** Every person who has or had a diary, for the nightly backup. */
  async everyone(): Promise<number[]> {
    const rows = await this.db.selectFrom('people').select('id').orderBy('id').execute();
    return rows.map((r) => r.id);
  }

  // ---------- passwords ----------

  /**
   * Counts a try as a miss before the password is looked at; a right one clears the count.
   * Counted in one statement, so a burst of tries cannot slip past the limit together.
   * Says why, when the address has to wait first.
   */
  private async countTry(emailHash: string): Promise<Miss | null> {
    const now = nowString(this.clock);
    await this.db
      .deleteFrom('passwordMisses')
      .where('lastAt', '<', instantPlusDays(this.clock, -MISSES_KEPT_DAYS))
      .execute();
    // The wait after the fifth miss is a minute, and each one after that is twice as long.
    const counted = await sql`
      insert into password_misses as run (email_hash, misses, last_at) values (${emailHash}, 1, ${now})
      on conflict (email_hash) do update set
        misses = run.misses + 1,
        last_at = excluded.last_at,
        wait_until = case when run.misses + 1 < ${MISSES_BEFORE_WAIT} then null
          else strftime('%Y-%m-%dT%H:%M:%fZ', ${now}, '+' || min(${LONGEST_WAIT_MINUTES},
            1 << min(run.misses + 1 - ${MISSES_BEFORE_WAIT}, 10)) || ' minutes') end
      where run.misses < ${MISSES_BEFORE_STOP} and (run.wait_until is null or run.wait_until <= ${now})
      returning misses`.execute(this.db);
    if (counted.rows.length) return null;
    const run = await this.db
      .selectFrom('passwordMisses')
      .select(['misses', 'waitUntil'])
      .where('emailHash', '=', emailHash)
      .executeTakeFirst();
    if (!run?.waitUntil || run.misses >= MISSES_BEFORE_STOP) return { kind: 'stopped' };
    return { kind: 'waiting', minutes: minutesUntil(this.clock, run.waitUntil) };
  }

  /**
   * The person an address and a password belong to, or why not. An address that is not on
   * the list, or has no password, gets the same answers after the same amount of work.
   */
  async usePassword(rawEmail: string, password: string): Promise<{ personId: number } | Miss> {
    const email = cleanEmail(rawEmail);
    const emailHash = hashToken(email);
    const miss = await this.countTry(emailHash);
    if (miss) return miss;
    const row = await this.db
      .selectFrom('people')
      .innerJoin('passwords', 'passwords.personId', 'people.id')
      .select(['people.id', 'passwords.hash'])
      .where('people.email', '=', email)
      .where('people.removedAt', 'is', null)
      .executeTakeFirst();
    if (!(await verifyPassword(password, row?.hash ?? null)) || !row) return { kind: 'wrong' };
    await this.db.deleteFrom('passwordMisses').where('emailHash', '=', emailHash).execute();
    return { personId: row.id };
  }

  async passwordOf(personId: number, session: string): Promise<PasswordInfo> {
    const row = await this.db
      .selectFrom('passwords')
      .select('changedAt')
      .where('personId', '=', personId)
      .executeTakeFirst();
    if (!row) return { changedAt: null, needsCurrent: false };
    const proved = await this.db
      .selectFrom('sessions')
      .select('tokenHash')
      .where('tokenHash', '=', session)
      .where('personId', '=', personId)
      .where('provedAt', '>', instantPlusMinutes(this.clock, -PROOF_MINUTES))
      .executeTakeFirst();
    return { changedAt: row.changedAt, needsCurrent: !proved };
  }

  /**
   * Whether a code should lead to choosing a password: when there is one, since needing a
   * code may mean it is forgotten, and otherwise the first time only. Nobody has to have one.
   */
  async offersPassword(personId: number): Promise<boolean> {
    const row = await this.db
      .selectFrom('people')
      .leftJoin('passwords', 'passwords.personId', 'people.id')
      .select(['people.passwordOfferedAt', 'passwords.changedAt'])
      .where('people.id', '=', personId)
      .executeTakeFirstOrThrow();
    return row.changedAt !== null || row.passwordOfferedAt === null;
  }

  async passwordOffered(personId: number): Promise<void> {
    await this.db
      .updateTable('people')
      .set({ passwordOfferedAt: nowString(this.clock) })
      .where('id', '=', personId)
      .where('passwordOfferedAt', 'is', null)
      .execute();
  }

  async choosePassword(
    personId: number,
    session: string,
    site: Site,
    typed: { current: string; password: string },
  ): Promise<PasswordRefusal | null> {
    const { email } = await this.db
      .selectFrom('people')
      .select('email')
      .where('id', '=', personId)
      .executeTakeFirstOrThrow();
    // The new one first: a slip there should not use up a try at the old one.
    const problem = await whyNotPassword(typed.password, email, this.isLeaked);
    if (problem) return { field: 'password', message: problem };
    if ((await this.passwordOf(personId, session)).needsCurrent) {
      if (!typed.current) return { field: 'current', message: 'Type your current password first.' };
      const tried = await this.usePassword(email, typed.current);
      if ('kind' in tried) {
        const message =
          tried.kind === 'wrong'
            ? "That isn't your current password. If it has slipped your mind, sign out and have a code emailed."
            : missWords(tried);
        return { field: 'current', message };
      }
    }
    await this.keepPassword(personId, session, site, typed.password);
    return null;
  }

  /**
   * Keeps a password already found to be a good one. Whatever else could let someone in as
   * this person ends with it: every other session, and any code or invitation still unused.
   */
  private async keepPassword(personId: number, session: string, site: Site, password: string): Promise<void> {
    const hash = await hashPassword(password);
    // Looked up after the slow part, so someone let go meanwhile is not given a password.
    const person = await this.db
      .selectFrom('people')
      .innerJoin('sessions', 'sessions.personId', 'people.id')
      .select(['people.email', 'people.timeZone'])
      .where('people.id', '=', personId)
      .where('people.removedAt', 'is', null)
      .where('sessions.tokenHash', '=', session)
      .executeTakeFirstOrThrow();
    const now = nowString(this.clock);
    const { changedAt } = await this.passwordOf(personId, session);
    await this.db
      .insertInto('passwords')
      .values({ personId, hash, changedAt: now })
      .onConflict((oc) => oc.column('personId').doUpdateSet({ hash, changedAt: now }))
      .execute();
    await this.endOtherSessions(personId, session);
    await this.db.deleteFrom('invitations').where('personId', '=', personId).execute();
    await this.spendCodes(personId);
    await this.db.deleteFrom('passwordMisses').where('emailHash', '=', hashToken(person.email)).execute();
    const local = instantToLocal(now, person.timeZone ?? 'UTC');
    const when = `${formatDate(local.date, local.date)} at ${formatTime(local.time)}`;
    try {
      await this.mail.newPassword(person.email, {
        isFirst: changedAt === null,
        when: person.timeZone ? when : `${when} UTC`,
        site: site.origin,
      });
    } catch (err) {
      console.error('Word of a new password was not sent:', whyNot(err));
    }
  }

  // ---------- emailed codes ----------

  /** No code sent to this person so far works any more. They still count toward the limit. */
  private async spendCodes(personId: number): Promise<void> {
    await this.db
      .updateTable('signInCodes')
      .set({ usedAt: nowString(this.clock) })
      .where('personId', '=', personId)
      .where('usedAt', 'is', null)
      .execute();
  }

  /**
   * Makes a code for an address on the list, to be typed into the browser holding `flow`.
   * Null when there is nothing to send: the address is not on the list, or it has been
   * sent enough already. Whoever asked is told the same thing either way.
   */
  async askForCode(rawEmail: string, flow: string): Promise<{ to: string; code: string } | null> {
    await this.db
      .deleteFrom('signInCodes')
      .where('createdAt', '<', instantPlusMinutes(this.clock, -24 * 60))
      .execute();
    const person = await this.db
      .selectFrom('people')
      .select(['id', 'email'])
      .where('email', '=', cleanEmail(rawEmail))
      .where('removedAt', 'is', null)
      .executeTakeFirst();
    if (!person) return null;
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    // Counted and kept in one statement, so a burst of requests cannot slip past the limit.
    const kept = await sql`
      insert into sign_in_codes (flow_hash, person_id, code_hash, created_at, expires_at)
      select ${hashToken(flow)}, ${person.id}, ${hashCode(flow, code)}, ${nowString(this.clock)},
        ${instantPlusMinutes(this.clock, CODE_MINUTES)}
      where (select count(*) from sign_in_codes where person_id = ${person.id}) < ${CODES_A_DAY}
        and (select count(*) from sign_in_codes where person_id = ${person.id}
          and created_at > ${instantPlusMinutes(this.clock, -IN_A_ROW_MINUTES)}) < ${CODES_IN_A_ROW}
      returning flow_hash`.execute(this.db);
    return kept.rows.length ? { to: person.email, code } : null;
  }

  /** The person a code belongs to, if it is right. Every call uses up one of its tries. */
  async useCode(flow: string, code: string): Promise<number | null> {
    const row = await this.db
      .updateTable('signInCodes')
      .set((eb) => ({ tries: eb('tries', '+', 1) }))
      .where('flowHash', '=', hashToken(flow))
      .where('usedAt', 'is', null)
      .where('tries', '<', 5)
      .where('expiresAt', '>', nowString(this.clock))
      .returning(['personId', 'codeHash'])
      .executeTakeFirst();
    if (!row || !sameHash(row.codeHash, hashCode(flow, code))) return null;
    await this.spendCodes(row.personId);
    return row.personId;
  }

  // ---------- sessions ----------

  /**
   * Signs a device in and returns the token its cookie holds. `proved` is for a sign-in by
   * code, passkey or invitation: see sessions.proved_at.
   */
  async startSession(personId: number, label: string, timeZone?: string, proved = false): Promise<string> {
    const token = newToken();
    const now = nowString(this.clock);
    await this.db.deleteFrom('sessions').where('expiresAt', '<', now).execute();
    await this.db
      .insertInto('sessions')
      .values({
        tokenHash: hashToken(token),
        personId,
        label,
        createdAt: now,
        lastSeenAt: now,
        expiresAt: instantPlusDays(this.clock, SESSION_DAYS),
        provedAt: proved ? now : null,
      })
      .execute();
    await this.db
      .updateTable('people')
      .set({ lastSeenAt: now, ...(timeZone && isTimeZone(timeZone) ? { timeZone } : {}) })
      .where('id', '=', personId)
      .execute();
    return token;
  }

  /** Who a cookie's token belongs to; `renewed` says the cookie should be set again. */
  async checkSession(token: string): Promise<{ who: Who; renewed: boolean } | null> {
    if (!token || token.length > 100) return null;
    const tokenHash = hashToken(token);
    const row = await this.db
      .selectFrom('sessions')
      .innerJoin('people', 'people.id', 'sessions.personId')
      .select(['sessions.lastSeenAt', 'sessions.expiresAt', 'people.id', 'people.email'])
      .select(['people.isOwner', 'people.timeZone', 'people.name'])
      .where('sessions.tokenHash', '=', tokenHash)
      .where('people.removedAt', 'is', null)
      .executeTakeFirst();
    if (!row) return null;
    const now = nowString(this.clock);
    if (isBefore(row.expiresAt, now)) {
      await this.db.deleteFrom('sessions').where('tokenHash', '=', tokenHash).execute();
      return null;
    }
    const renewed = hoursSince(this.clock, row.lastSeenAt) >= RENEW_AFTER_HOURS;
    if (renewed) {
      await this.db
        .updateTable('sessions')
        .set({ lastSeenAt: now, expiresAt: instantPlusDays(this.clock, SESSION_DAYS) })
        .where('tokenHash', '=', tokenHash)
        .execute();
      await this.db.updateTable('people').set({ lastSeenAt: now }).where('id', '=', row.id).execute();
    }
    return {
      who: {
        personId: row.id,
        email: row.email,
        name: row.name,
        isOwner: row.isOwner === 1,
        timeZone: row.timeZone,
        session: tokenHash,
      },
      renewed,
    };
  }

  async forgetSession(token: string): Promise<void> {
    await this.db.deleteFrom('sessions').where('tokenHash', '=', hashToken(token)).execute();
  }

  sessionsOf(personId: number): Promise<SessionInfo[]> {
    return this.db
      .selectFrom('sessions')
      .select(['tokenHash', 'label', 'lastSeenAt'])
      .where('personId', '=', personId)
      .where('expiresAt', '>', nowString(this.clock))
      .orderBy('lastSeenAt', 'desc')
      .execute();
  }

  async endSession(personId: number, tokenHash: string): Promise<void> {
    await this.db
      .deleteFrom('sessions')
      .where('personId', '=', personId)
      .where('tokenHash', '=', tokenHash)
      .execute();
  }

  async endOtherSessions(personId: number, keep: string): Promise<void> {
    await this.db
      .deleteFrom('sessions')
      .where('personId', '=', personId)
      .where('tokenHash', '!=', keep)
      .execute();
  }

  // ---------- passkeys ----------

  private async keepChallenge(challenge: string, personId: number | null): Promise<void> {
    await this.db.deleteFrom('passkeyChallenges').where('expiresAt', '<', nowString(this.clock)).execute();
    await this.db
      .insertInto('passkeyChallenges')
      .values({ challenge, personId, expiresAt: instantPlusMinutes(this.clock, CHALLENGE_MINUTES) })
      .execute();
  }

  /** True once for a challenge asked here, of this person (or of nobody, at sign-in). */
  private async spendChallenge(challenge: string, personId: number | null): Promise<boolean> {
    const row = await this.db
      .deleteFrom('passkeyChallenges')
      .where('challenge', '=', challenge)
      .returning(['personId', 'expiresAt'])
      .executeTakeFirst();
    return !!row && row.personId === personId && !isBefore(row.expiresAt, nowString(this.clock));
  }

  passkeysOf(personId: number): Promise<PasskeyInfo[]> {
    return this.db
      .selectFrom('passkeys')
      .select(['id', 'label', 'createdAt', 'lastUsedAt'])
      .where('personId', '=', personId)
      .orderBy('createdAt')
      .execute();
  }

  async passkeyToAdd(personId: number, site: Site) {
    const person = await this.db
      .selectFrom('people')
      .select('email')
      .where('id', '=', personId)
      .executeTakeFirstOrThrow();
    const have = await this.db
      .selectFrom('passkeys')
      .select(['id', 'transports'])
      .where('personId', '=', personId)
      .execute();
    const options = await generateRegistrationOptions({
      rpName: 'Dialed',
      rpID: site.hostname,
      userName: person.email,
      userDisplayName: person.email,
      userID: new TextEncoder().encode(`dialed-person-${personId}`),
      attestationType: 'none',
      excludeCredentials: have.map((k) => ({
        id: k.id,
        ...(k.transports ? { transports: k.transports.split(',') } : {}),
      })),
      // A key the phone can find by itself, opened by the person and not just by touch:
      // it stands in for both the email and the code.
      authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
    });
    await this.keepChallenge(options.challenge, personId);
    return options;
  }

  async addPasskey(
    personId: number,
    site: Site,
    response: RegistrationResponseJSON,
    label: string,
  ): Promise<boolean> {
    const result = await verifyRegistrationResponse({
      response,
      expectedChallenge: (challenge) => this.spendChallenge(challenge, personId),
      expectedOrigin: site.origin,
      expectedRPID: site.hostname,
      requireUserVerification: true,
    }).catch(() => null);
    if (!result?.verified) return false;
    const { credential } = result.registrationInfo;
    const added = await this.db
      .insertInto('passkeys')
      .values({
        id: credential.id,
        personId,
        publicKey: credential.publicKey as unknown as Buffer,
        counter: credential.counter,
        transports: credential.transports?.join(',') ?? null,
        label,
        createdAt: nowString(this.clock),
      })
      .onConflict((oc) => oc.column('id').doNothing())
      .returning('id')
      .executeTakeFirst();
    return !!added;
  }

  async removePasskey(personId: number, id: string): Promise<void> {
    await this.db.deleteFrom('passkeys').where('personId', '=', personId).where('id', '=', id).execute();
  }

  async passkeyToUse(site: Site): Promise<PublicKeyCredentialRequestOptionsJSON> {
    const options = await generateAuthenticationOptions({
      rpID: site.hostname,
      userVerification: 'required',
    });
    await this.keepChallenge(options.challenge, null);
    return options;
  }

  /** The person whose passkey answered, if the answer holds. */
  async usePasskey(site: Site, response: AuthenticationResponseJSON): Promise<number | null> {
    const key = await this.db
      .selectFrom('passkeys')
      .innerJoin('people', 'people.id', 'passkeys.personId')
      .select(['passkeys.id', 'passkeys.publicKey', 'passkeys.counter', 'passkeys.transports'])
      .select('passkeys.personId')
      .where('passkeys.id', '=', String(response?.id ?? ''))
      .where('people.removedAt', 'is', null)
      .executeTakeFirst();
    if (!key) return null;
    const result = await verifyAuthenticationResponse({
      response,
      expectedChallenge: (challenge) => this.spendChallenge(challenge, null),
      expectedOrigin: site.origin,
      expectedRPID: site.hostname,
      requireUserVerification: true,
      credential: {
        id: key.id,
        publicKey: new Uint8Array(key.publicKey),
        counter: key.counter,
        ...(key.transports ? { transports: key.transports.split(',') } : {}),
      },
    }).catch(() => null);
    if (!result?.verified) return null;
    await this.db
      .updateTable('passkeys')
      .set({ counter: result.authenticationInfo.newCounter, lastUsedAt: nowString(this.clock) })
      .where('id', '=', key.id)
      .execute();
    return key.personId;
  }
}
