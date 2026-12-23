// The lower groups of the Settings hub: backups, your data and the account. Kept apart so
// the hub's own file stays short.
import type { Context } from 'hono';
import type { Who } from '../../accounts/types.ts';
import type { AppEnv } from '../../env.ts';
import { formatDay, formatTime, hoursSince, instantToLocal } from '../../time/time.ts';
import { Banner, Facts, Group, Row, RowEndIcon, Rows } from '../../ui/kit.tsx';

/** A backup is made every night, so one older than this is a problem. */
const OLD_AFTER_HOURS = 36;

export type BackupStatus =
  | { state: 'none yet' | 'missing' }
  | { state: 'ok' | 'old'; finishedAt: string; hours: number };

export async function backupStatus(c: Context<AppEnv>): Promise<BackupStatus> {
  const { last, since } = await c.var.backups();
  if (!last) return { state: hoursSince(c.var.clock, since) > OLD_AFTER_HOURS ? 'missing' : 'none yet' };
  const hours = hoursSince(c.var.clock, last);
  return { state: hours > OLD_AFTER_HOURS ? 'old' : 'ok', finishedAt: last, hours };
}

function lastBackupWords(c: Context<AppEnv>, finishedAt: string): string {
  const local = instantToLocal(finishedAt, c.var.settings.timeZone);
  return `${formatDay(local.date, c.var.today)} at ${formatTime(local.time)}`;
}

/** Only the owner can do anything about a backup, so only the owner is told. */
export function BackupWarning(props: { status: BackupStatus; c: Context<AppEnv> }) {
  const s = props.status;
  if (!props.c.var.who.isOwner) return null;
  if (s.state === 'missing') {
    return (
      <Banner kind="warning">There's no record of a backup yet. Check Dialed's logs on Cloudflare.</Banner>
    );
  }
  if (s.state === 'old') {
    const days = Math.floor(s.hours / 24);
    const ago = days >= 2 ? `${days} days ago` : 'more than a day and a half ago';
    return <Banner kind="warning">Your last backup was {ago}. Check Dialed's logs on Cloudflare.</Banner>;
  }
  return null;
}

export async function settingsExtras(c: Context<AppEnv>, status: BackupStatus) {
  return (
    <>
      <Group title="Backups">
        <Facts
          rows={[
            ['Last backup', 'finishedAt' in status ? lastBackupWords(c, status.finishedAt) : 'None yet'],
          ]}
        />
      </Group>
      <Group title="Your data">
        <Rows>
          <li>
            <a class="kx-row" href="/settings/export.json" download>
              <span class="kx-row__main">
                <span class="kx-row__title">Download everything</span>
                <span class="kx-row__sub">Every coffee, cup and place, as JSON</span>
              </span>
              <RowEndIcon icon="down" />
            </a>
          </li>
          <li>
            <a class="kx-row" href="/settings/export.csv" download>
              <span class="kx-row__main">
                <span class="kx-row__title">Cups as a spreadsheet</span>
                <span class="kx-row__sub">One row per cup, as CSV</span>
              </span>
              <RowEndIcon icon="down" />
            </a>
          </li>
        </Rows>
      </Group>
      <AccountGroup who={c.var.who} />
    </>
  );
}

function AccountGroup(props: { who: Who }) {
  const { email, name, isOwner } = props.who;
  const next = <RowEndIcon icon="next" />;
  return (
    <Group title="Account">
      <Rows>
        <Row href="/settings/name" title="Your name" sub={name ?? 'So friends can find you'} end={next} />
        {isOwner && <Row href="/settings/people" title="Who can sign in" end={next} />}
        <Row href="/settings/password" title="Password" end={next} />
        <Row href="/settings/passkeys" title="Passkeys" end={next} />
        <Row href="/settings/sessions" title="Signed-in devices" end={next} />
        <li>
          <form method="post" action="/sign-out" class="kx-rows">
            <button class="kx-row" type="submit">
              <span class="kx-row__main">
                <span class="kx-row__title">Sign out</span>
                <span class="kx-row__sub">{email}</span>
              </span>
            </button>
          </form>
        </li>
      </Rows>
    </Group>
  );
}
