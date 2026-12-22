// Signing in: an email address and its password, or a code sent to that address, or a
// passkey and neither. There is no sign-up. Whether an address is on the list is never
// said: someone who is not on it sees the same pages, and simply gets no email.
import { type Context, Hono } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { securityHeaders } from '../security.ts';
import { type Errors, emptyForm, type FormState, PostForm, TextField } from '../ui/fields.tsx';
import { readForm } from '../ui/form.ts';
import {
  afterInvitation,
  byWayOfHomeScreen,
  comesBeforeSignIn,
  HOME_SCREEN_TITLE,
  IPhoneStep,
  rememberOffered,
} from '../ui/home-screen.tsx';
import { Banner, BlankLabel, ButtonLink, Header } from '../ui/kit.tsx';
import { renderPlainPage } from '../ui/layout.tsx';
import { errorPage, notFoundPage } from '../ui/pages.tsx';
import { askAgain, formLimit, goTo, originCheck, safeNext, siteOf } from '../ui/requests.ts';
import { type Accounts, CODE_MINUTES, newToken } from './accounts.ts';
import { deviceLabel, flowCookie, flowCookieName, sessionCookie, sessionCookieName } from './cookies.ts';
import { type Mailer, whyNot } from './mail.ts';
import { missWords } from './passwords.ts';
import type { AuthenticationResponseJSON } from './types.ts';

export type SignInDeps = { accounts: Accounts; mail: Mailer };

const text = (v: unknown): string => (typeof v === 'string' ? v : '');
const isSecure = (c: Context) => siteOf(c).origin.startsWith('https:');
const withNext = (path: string, next: string) =>
  next === '/' ? path : `${path}?next=${encodeURIComponent(next)}`;

function signInPage(c: Context, form: FormState, next: string, status = 200) {
  return renderPlainPage(
    c,
    { title: 'Sign in', passkeys: true },
    <>
      <Header title="Dialed" wordmark />
      <main class="kx-page__body">
        <div data-passkey-problem hidden>
          <Banner kind="error">That passkey didn't work here. Try a code by email instead.</Banner>
        </div>
        <PostForm action="/sign-in" class="kx-stack">
          <input type="hidden" name="next" value={next} />
          <input type="hidden" name="tz" value="" data-local-tz />
          <TextField
            form={form}
            name="email"
            label="Email"
            type="email"
            inputmode="email"
            autocomplete="username"
            autofocus
          />
          <TextField
            form={form}
            name="password"
            label="Password"
            type="password"
            autocomplete="current-password"
          />
          <button class="kx-btn kx-btn--primary kx-btn--lg kx-btn--block" type="submit">
            Sign in
          </button>
          <button
            class="kx-btn kx-btn--secondary kx-btn--lg kx-btn--block"
            type="button"
            data-passkey="use"
            data-next={next}
            hidden
          >
            Use a passkey
          </button>
          <button class="kx-btn kx-btn--ghost kx-btn--block" type="submit" formaction="/sign-in/email">
            Email a code instead
          </button>
        </PostForm>
      </main>
    </>,
    status,
  );
}

function codePage(c: Context, form: FormState, email: string, next: string, status = 200) {
  return renderPlainPage(
    c,
    { title: 'Check your email' },
    <>
      <Header
        title="Check your email"
        back={{ href: withNext('/sign-in', next), label: 'Back to Sign in' }}
      />
      <main class="kx-page__body">
        <PostForm action="/sign-in/code" class="kx-stack">
          <input type="hidden" name="next" value={next} />
          <input type="hidden" name="tz" value="" data-local-tz />
          <TextField
            form={form}
            name="code"
            label="Code"
            inputmode="numeric"
            autocomplete="one-time-code"
            maxlength={12}
            hint={`If ${email} is on the list, six digits are on their way. They work for ${CODE_MINUTES} minutes.`}
            autofocus
          />
          <button class="kx-btn kx-btn--primary kx-btn--lg kx-btn--block" type="submit">
            Sign in
          </button>
        </PostForm>
        <PostForm action="/sign-in/email">
          <input type="hidden" name="next" value={next} />
          <input type="hidden" name="email" value={email} />
          <button class="kx-btn kx-btn--ghost kx-btn--block" type="submit">
            Send another code
          </button>
        </PostForm>
      </main>
    </>,
    status,
  );
}

/** `email` is who the invitation is for, or null when its link no longer works. */
function invitationPage(c: Context, token: string, email: string | null, status = 200) {
  return renderPlainPage(
    c,
    { title: email ? "You're invited" : 'This invitation has run out' },
    <>
      <Header title="Dialed" wordmark />
      <main class="kx-page__body">
        {email ? (
          <BlankLabel
            caps="You're invited"
            line="A coffee log of your own"
            help={`It's for ${email}, and what you log is yours alone.`}
            action={
              <PostForm action="/sign-in/invitation">
                <input type="hidden" name="token" value={token} />
                <input type="hidden" name="tz" value="" data-local-tz />
                <button class="kx-btn kx-btn--primary kx-btn--lg kx-btn--block" type="submit">
                  Come in
                </button>
              </PostForm>
            }
          />
        ) : (
          <BlankLabel
            caps="Good only once"
            line="This invitation has run out"
            help="You can still come in with the email address it was sent to."
            action={<ButtonLink href="/sign-in">Sign in</ButtonLink>}
          />
        )}
      </main>
    </>,
    status,
  );
}

/**
 * The home screen step, on an iPhone that has not seen it, or null to show the page asked
 * for. Its way on is the same address marked `here`, which is remembered.
 */
function homeScreenFirst(c: Context) {
  if (c.req.query('here') !== undefined) {
    rememberOffered(c);
    return null;
  }
  if (!comesBeforeSignIn(c)) return null;
  const { pathname, search } = new URL(c.req.url);
  const onward = `${pathname}${search}${search ? '&' : '?'}here`;
  return renderPlainPage(c, { title: HOME_SCREEN_TITLE, homeScreen: onward }, <IPhoneStep onward={onward} />);
}

/** The browser's half of a code: a token only it holds, and the address it was sent to. */
function readFlow(c: Context): { token: string; email: string } | null {
  const [token = '', email = ''] = (getCookie(c, flowCookieName(isSecure(c))) ?? '').split('|');
  return token && email ? { token, email } : null;
}

const EMAIL = /^[^\s@|]+@[^\s@|]+\.[^\s@|]+$/;

/** What an email field needs, or null. `blank` is what to say when nothing was typed. */
function emailProblem(email: string, blank: string): string | null {
  if (!email) return blank;
  if (EMAIL.test(email) && email.length <= 254) return null;
  return "That doesn't look like an email address. Try something like you@example.com.";
}

export function createSignIn(deps: SignInDeps) {
  const { accounts, mail } = deps;
  const app = new Hono();
  app.use(securityHeaders);
  app.use(formLimit);
  app.use(originCheck);
  app.use(askAgain);

  /** `proved` when it was not a password that let them in: they may then choose a new one. */
  const signInAs = async (c: Context, personId: number, how: { proved: boolean; timeZone?: string }) => {
    const label = deviceLabel(c.req.header('User-Agent'));
    const token = await accounts.startSession(personId, label, how.timeZone, how.proved);
    setCookie(c, sessionCookieName(isSecure(c)), token, sessionCookie(isSecure(c)));
  };

  app.get('/sign-in', async (c) => {
    const next = safeNext(c.req.query('next'));
    if (await accounts.checkSession(getCookie(c, sessionCookieName(isSecure(c))) ?? ''))
      return c.redirect(next, 303);
    return homeScreenFirst(c) ?? signInPage(c, emptyForm(), next);
  });

  app.post('/sign-in', async (c) => {
    const values = await readForm(c);
    const next = safeNext(text(values.next));
    const email = text(values.email).trim();
    const back = (errors: Errors) => signInPage(c, { values: { email }, errors }, next, 422);
    const password = text(values.password);
    const problem = emailProblem(email, 'Type your email address to sign in.');
    if (problem) return back({ email: problem });
    if (!password) return back({ password: 'Type your password, or have a code emailed instead.' });
    const tried = await accounts.usePassword(email, password);
    if ('kind' in tried) return back({ password: missWords(tried) });
    await signInAs(c, tried.personId, { proved: false, timeZone: text(values.tz) });
    return goTo(c, byWayOfHomeScreen(c, next));
  });

  app.post('/sign-in/email', async (c) => {
    const values = await readForm(c);
    const next = safeNext(text(values.next));
    const email = text(values.email).trim();
    const problem = emailProblem(email, 'Type your email address to get a code.');
    if (problem) return signInPage(c, { values: { email }, errors: { email: problem } }, next, 422);
    const flow = newToken();
    const ready = await accounts.askForCode(email, flow);
    if (ready) {
      try {
        await mail.code(ready.to, ready.code);
      } catch (err) {
        // Said in the log only: a page that looked different would tell who is on the list.
        console.error('A sign-in code was not sent:', whyNot(err));
      }
    }
    setCookie(c, flowCookieName(isSecure(c)), `${flow}|${email}`, flowCookie(isSecure(c)));
    return goTo(c, withNext('/sign-in/code', next));
  });

  app.get('/sign-in/code', (c) => {
    const next = safeNext(c.req.query('next'));
    const flow = readFlow(c);
    if (!flow) return c.redirect(withNext('/sign-in', next), 303);
    return codePage(c, emptyForm(), flow.email, next);
  });

  app.post('/sign-in/code', async (c) => {
    const values = await readForm(c);
    const next = safeNext(text(values.next));
    const flow = readFlow(c);
    if (!flow) return goTo(c, withNext('/sign-in', next));
    const back = (code: string) => codePage(c, { values: {}, errors: { code } }, flow.email, next, 422);
    const code = text(values.code).replace(/\D/g, '');
    if (code.length !== 6) return back('Type the six digits from the email.');
    const personId = await accounts.useCode(flow.token, code);
    if (!personId) {
      return back("That code didn't match, or it has run out. Check the newest email, or send another.");
    }
    await signInAs(c, personId, { proved: true, timeZone: text(values.tz) });
    deleteCookie(c, flowCookieName(isSecure(c)), flowCookie(isSecure(c)));
    // They may be offered a password, and then a passkey if they have none, so that next time
    // needs no email. Both can be passed on: a code goes on working for whoever prefers one.
    let onward = byWayOfHomeScreen(c, next);
    if ((await accounts.passkeysOf(personId)).length === 0) onward = withNext('/passkeys/new', onward);
    if (await accounts.offersPassword(personId)) onward = withNext('/password/new', onward);
    return goTo(c, onward);
  });

  // An invitation's link only shows this page. Taking it up is a button, because mail
  // programs open links by themselves to look them over, and it works only once.
  app.get('/sign-in/invitation', async (c) => {
    const token = c.req.query('token') ?? '';
    return invitationPage(c, token, await accounts.invitationFor(token));
  });

  app.post('/sign-in/invitation', async (c) => {
    const values = await readForm(c);
    const personId = await accounts.acceptInvitation(text(values.token));
    if (!personId) return invitationPage(c, '', null, 422);
    await signInAs(c, personId, { proved: true, timeZone: text(values.tz) });
    // A password is offered, not asked for: they can pass on it and sign in with codes.
    const onward = afterInvitation(c);
    return goTo(c, (await accounts.offersPassword(personId)) ? withNext('/password/new', onward) : onward);
  });

  // Both halves of a passkey speak JSON to public/passkeys.js.
  app.post('/sign-in/passkey/options', async (c) => c.json(await accounts.passkeyToUse(siteOf(c))));

  app.post('/sign-in/passkey', async (c) => {
    const body = await c.req
      .json<{ response?: AuthenticationResponseJSON; next?: string }>()
      .catch(() => ({}) as { response?: AuthenticationResponseJSON; next?: string });
    const personId = body.response ? await accounts.usePasskey(siteOf(c), body.response) : null;
    if (!personId) return c.json({ ok: false }, 422);
    await signInAs(c, personId, { proved: true });
    return c.json({ ok: true, to: byWayOfHomeScreen(c, safeNext(text(body.next))) });
  });

  app.post('/sign-out', async (c) => {
    const token = getCookie(c, sessionCookieName(isSecure(c)));
    if (token) await accounts.forgetSession(token);
    deleteCookie(c, sessionCookieName(isSecure(c)), sessionCookie(isSecure(c)));
    return goTo(c, '/sign-in');
  });

  app.get('/health', (c) => c.json({ status: 'ok' }));
  app.notFound((c) => notFoundPage(c));
  app.onError((err, c) => {
    console.error(err);
    return errorPage(c);
  });
  return app;
}
