// Who can get into Dialed: your passkeys, the devices you are signed in on and, for the
// owner, the list of people who may sign in. All of it belongs to accounts, not to the
// diary; these pages only show it and ask for changes.
import { type Context, Hono } from 'hono';
import { z } from 'zod';
import { deviceLabel } from '../../accounts/cookies.ts';
import type { Invited, PersonInfo, RegistrationResponseJSON } from '../../accounts/types.ts';
import type { AppEnv } from '../../env.ts';
import { formatDay, formatTime, instantToLocal } from '../../time/time.ts';
import { ErrorSummary, emptyForm, type FormState, TextField } from '../../ui/fields.tsx';
import { check, readForm, requiredText } from '../../ui/form.ts';
import {
  AndroidStep,
  canComeAfterSignIn,
  HOME_SCREEN_TITLE,
  rememberOffered,
} from '../../ui/home-screen.tsx';
import { paramId } from '../../ui/http.ts';
import {
  Banner,
  BlankLabel,
  ButtonLink,
  DeleteSheet,
  EmptyLine,
  Group,
  Header,
  HeaderLink,
  Row,
  RowEndIcon,
  Rows,
} from '../../ui/kit.tsx';
import { renderPage } from '../../ui/layout.tsx';
import { notFoundPage } from '../../ui/pages.tsx';
import { goTo, safeNext, siteOf } from '../../ui/requests.ts';
import { withToast } from '../../ui/toasts.ts';

export const accessRoutes = new Hono<AppEnv>();

function lastSeen(c: Context<AppEnv>, iso: string): string {
  const local = instantToLocal(iso, c.var.settings.timeZone);
  return `${formatDay(local.date, c.var.today, { lower: true })} at ${formatTime(local.time)}`;
}

/** The button at the end of a row that acts at once. `label` says what it acts on. */
function RowAction(props: { action: string; name: string; value: string; label: string; children: string }) {
  return (
    <form method="post" action={props.action} class="kx-row__end">
      <input type="hidden" name={props.name} value={props.value} />
      <button class="kx-btn kx-btn--ghost" type="submit" aria-label={props.label}>
        {props.children}
      </button>
    </form>
  );
}

const toSettings = { href: '/settings', label: 'Back to Settings' };

// ---------- signed-in devices ----------
accessRoutes.get('/settings/sessions', async (c) => {
  const { accounts, who } = c.var;
  const sessions = await accounts.sessionsOf(who.personId);
  const others = sessions.filter((s) => s.tokenHash !== who.session);
  return renderPage(
    c,
    { title: 'Signed-in devices', bar: 'tabs', tab: 'home' },
    <>
      <Header title="Signed-in devices" back={toSettings} />
      <main class="kx-page__body">
        <Group note="A device stays signed in for about thirteen months after it was last used.">
          <Rows>
            {sessions.map((s) => (
              <Row
                title={s.label ?? 'A device'}
                sub={s.tokenHash === who.session ? 'This device' : `Last used ${lastSeen(c, s.lastSeenAt)}`}
                end={
                  s.tokenHash === who.session ? undefined : (
                    <RowAction
                      action="/settings/sessions/sign-out"
                      name="session"
                      value={s.tokenHash}
                      label={`Sign out ${s.label ?? 'this device'}`}
                    >
                      Sign out
                    </RowAction>
                  )
                }
              />
            ))}
          </Rows>
        </Group>
        {others.length > 0 && (
          <form method="post" action="/settings/sessions/sign-out">
            <input type="hidden" name="session" value="others" />
            <button class="kx-btn kx-btn--secondary kx-btn--block" type="submit">
              Sign out everywhere else
            </button>
          </form>
        )}
      </main>
    </>,
  );
});

accessRoutes.post('/settings/sessions/sign-out', async (c) => {
  const { accounts, who } = c.var;
  const values = await readForm(c);
  const which = typeof values.session === 'string' ? values.session : '';
  if (which === 'others') {
    await accounts.endOtherSessions(who.personId, who.session);
    return goTo(c, withToast('/settings/sessions', 'signed-out-others'));
  }
  if (/^[0-9a-f]{64}$/.test(which) && which !== who.session) {
    await accounts.endSession(who.personId, which);
  }
  return goTo(c, '/settings/sessions');
});

// ---------- passkeys ----------
/** Shown by public/passkeys.js where the browser has passkeys, and only there. */
function AddPasskey(props: { next: string; primary?: boolean }) {
  return (
    <button
      class={`kx-btn ${props.primary ? 'kx-btn--primary kx-btn--lg' : 'kx-btn--secondary'} kx-btn--block`}
      type="button"
      data-passkey="add"
      data-next={props.next}
      hidden
    >
      Add a passkey
    </button>
  );
}

function PasskeyProblem() {
  return (
    <div data-passkey-problem hidden>
      <Banner kind="error">That passkey wasn't added. Give it another try.</Banner>
    </div>
  );
}

accessRoutes.get('/settings/passkeys', async (c) => {
  const keys = await c.var.accounts.passkeysOf(c.var.who.personId);
  return renderPage(
    c,
    { title: 'Passkeys', bar: 'tabs', tab: 'home', passkeys: true },
    <>
      <Header title="Passkeys" back={toSettings} />
      <main class="kx-page__body">
        <PasskeyProblem />
        <Group note="A passkey signs you in with your face, your fingerprint or your phone's lock, with no email to wait for.">
          {keys.length === 0 ? (
            <EmptyLine>No passkeys yet.</EmptyLine>
          ) : (
            <Rows>
              {keys.map((k) => (
                <Row
                  title={k.label}
                  sub={
                    k.lastUsedAt
                      ? `Last used ${lastSeen(c, k.lastUsedAt)}`
                      : `Added ${lastSeen(c, k.createdAt)}`
                  }
                  end={
                    <RowAction
                      action="/settings/passkeys/remove"
                      name="passkey"
                      value={k.id}
                      label={`Remove the passkey from ${k.label}`}
                    >
                      Remove
                    </RowAction>
                  }
                />
              ))}
            </Rows>
          )}
        </Group>
        <AddPasskey next={withToast('/settings/passkeys', 'passkey-added')} />
      </main>
    </>,
  );
});

accessRoutes.post('/settings/passkeys/remove', async (c) => {
  const values = await readForm(c);
  if (typeof values.passkey === 'string') {
    await c.var.accounts.removePasskey(c.var.who.personId, values.passkey);
  }
  return goTo(c, withToast('/settings/passkeys', 'passkey-removed'));
});

/** Offered once, right after signing in with a code. */
accessRoutes.get('/passkeys/new', (c) => {
  const next = safeNext(c.req.query('next'));
  return renderPage(
    c,
    { title: 'Skip the code next time', bar: 'none', passkeys: true },
    <>
      <Header title="Dialed" wordmark />
      <main class="kx-page__body">
        <PasskeyProblem />
        <BlankLabel
          caps="You're in"
          line="Skip the code next time"
          help="A passkey signs you in with your face, your fingerprint or your phone's lock."
          action={
            <div class="kx-stack kx-stack--sm">
              <AddPasskey next={next} primary />
              <ButtonLink href={next} variant="ghost">
                Not now
              </ButtonLink>
            </div>
          }
        />
      </main>
    </>,
  );
});

/** Offered once on an Android phone, last of all on the way in. */
accessRoutes.get('/home-screen', (c) => {
  const next = safeNext(c.req.query('next'));
  if (!canComeAfterSignIn(c)) return c.redirect(next, 303);
  rememberOffered(c);
  return renderPage(
    c,
    { title: HOME_SCREEN_TITLE, bar: 'none', homeScreen: next },
    <AndroidStep onward={next} />,
  );
});

// These two speak JSON to public/passkeys.js.
accessRoutes.post('/passkeys/options', async (c) =>
  c.json(await c.var.accounts.passkeyToAdd(c.var.who.personId, siteOf(c))),
);

accessRoutes.post('/passkeys', async (c) => {
  const body = await c.req
    .json<{ response?: RegistrationResponseJSON }>()
    .catch(() => ({}) as { response?: RegistrationResponseJSON });
  const label = deviceLabel(c.req.header('User-Agent'));
  const added =
    !!body.response && (await c.var.accounts.addPasskey(c.var.who.personId, siteOf(c), body.response, label));
  return c.json({ ok: added }, added ? 200 : 422);
});

// ---------- who can sign in ----------
// The owner's pages. To anyone else they are simply not there.
accessRoutes.use('/settings/people/*', async (c, next) => {
  if (!c.var.who.isOwner) return notFoundPage(c);
  return next();
});

/** Where someone stands: when they were last here, or how long they have been invited. */
const standing = (c: Context<AppEnv>, p: PersonInfo): string =>
  p.lastSeenAt ? `Last here ${lastSeen(c, p.lastSeenAt)}` : `Invited ${lastSeen(c, p.createdAt)}`;

accessRoutes.get('/settings/people', async (c) => {
  const people = await c.var.accounts.people(c.var.who.personId);
  return renderPage(
    c,
    { title: 'Who can sign in', bar: 'tabs', tab: 'home' },
    <>
      <Header
        title="Who can sign in"
        back={toSettings}
        action={<HeaderLink href="/settings/people/new" label="Invite someone" icon="add" />}
      />
      <main class="kx-page__body">
        <Group note="Everyone keeps their own coffees, and nobody sees anyone else's.">
          <Rows>
            {people.map((p) =>
              p.isOwner ? (
                <Row title={p.email} sub="You" />
              ) : (
                <Row
                  href={`/settings/people/${p.id}`}
                  title={p.email}
                  sub={standing(c, p)}
                  end={<RowEndIcon icon="next" />}
                />
              ),
            )}
          </Rows>
        </Group>
      </main>
    </>,
  );
});

const personSchema = z.object({
  email: requiredText({ max: 254, needed: 'Type the email address to invite.' }).refine(
    (e) => /^[^\s@|]+@[^\s@|]+\.[^\s@|]+$/.test(e),
    "That doesn't look like an email address. Try something like you@example.com.",
  ),
});

function invitePage(c: Context<AppEnv>, form: FormState, status = 200) {
  return renderPage(
    c,
    {
      title: 'Invite someone',
      bar: 'save',
      form: { action: '/settings/people/new', save: 'Send invitation' },
    },
    <>
      <Header title="Invite someone" back={{ href: '/settings/people', label: 'Back to Who can sign in' }} />
      <main class="kx-page__body">
        <ErrorSummary form={form} what="this address" />
        <Group note="They get an email with a link that lets them in. It works once, for a week.">
          <div class="kx-card kx-rows">
            <TextField
              form={form}
              name="email"
              label="Email"
              type="email"
              inputmode="email"
              placeholder="you@example.com"
            />
          </div>
        </Group>
      </main>
    </>,
    status,
  );
}

/** After an invitation: the person's page if the email did not go, or the list. */
const afterInviting = ({ personId, result }: Invited): string =>
  result === 'sent'
    ? withToast('/settings/people', 'invitation-sent')
    : `/settings/people/${personId}?unsent=1`;

accessRoutes.get('/settings/people/new', (c) => invitePage(c, emptyForm()));

accessRoutes.post('/settings/people/new', async (c) => {
  const values = await readForm(c);
  const parsed = check(personSchema, values);
  if (!parsed.ok) return invitePage(c, { values, errors: parsed.errors }, 422);
  const done = await c.var.accounts.invite(c.var.who.personId, parsed.data.email, siteOf(c));
  if (done.result === 'already') {
    return invitePage(c, { values, errors: { email: 'They are already on the list.' } }, 422);
  }
  return goTo(c, afterInviting(done));
});

/** Someone else on the list, by the number in the address. */
async function loadPerson(c: Context<AppEnv>): Promise<PersonInfo | undefined> {
  const id = paramId(c);
  const people = await c.var.accounts.people(c.var.who.personId);
  return people.find((p) => p.id === id && !p.isOwner);
}

accessRoutes.get('/settings/people/:id', async (c) => {
  const person = await loadPerson(c);
  if (!person) return notFoundPage(c);
  const at = `/settings/people/${person.id}`;
  return renderPage(
    c,
    {
      title: person.email,
      bar: 'tabs',
      tab: 'home',
      extra: (
        <DeleteSheet
          id="remove-sheet"
          title={`Remove ${person.email}?`}
          text="They'll be signed out everywhere. Their coffees are kept, in case you invite them again."
          action={`${at}/remove`}
          confirm="Remove"
          keep="Keep them"
        />
      ),
    },
    <>
      <Header title="On the list" back={{ href: '/settings/people', label: 'Back to Who can sign in' }} />
      <main class="kx-page__body">
        {c.req.query('unsent') && (
          <Banner kind="warning">
            They're on the list, but the invitation didn't go out. Give it another try.
          </Banner>
        )}
        <Group>
          <Rows>
            <Row title={person.email} sub={standing(c, person)} />
          </Rows>
        </Group>
        <div class="kx-stack kx-stack--sm">
          {!person.lastSeenAt && (
            <form method="post" action={`${at}/invite`}>
              <button class="kx-btn kx-btn--secondary kx-btn--block" type="submit">
                Send a new invitation
              </button>
            </form>
          )}
          <button class="kx-btn kx-btn--ghost kx-btn--block" type="button" data-sheet-open="remove-sheet">
            Remove from the list
          </button>
        </div>
      </main>
    </>,
  );
});

accessRoutes.post('/settings/people/:id/invite', async (c) => {
  const person = await loadPerson(c);
  if (!person) return notFoundPage(c);
  return goTo(c, afterInviting(await c.var.accounts.inviteAgain(c.var.who.personId, person.id, siteOf(c))));
});

accessRoutes.post('/settings/people/:id/remove', async (c) => {
  const person = await loadPerson(c);
  if (!person) return notFoundPage(c);
  await c.var.accounts.letGo(c.var.who.personId, person.id);
  return goTo(c, withToast('/settings/people', 'person-removed'));
});
