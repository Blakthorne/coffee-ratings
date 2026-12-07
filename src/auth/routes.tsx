import { type Context, Hono } from 'hono';
import type { AppEnv } from '../env.ts';
import { isTimeZone } from '../time/time.ts';
import { emptyForm, type FormState, PostForm, TextField } from '../ui/fields.tsx';
import { readForm } from '../ui/form.ts';
import { Banner, Header } from '../ui/kit.tsx';
import { renderPage } from '../ui/layout.tsx';
import { goTo, safeNext } from './middleware.ts';
import { verifyPassword } from './password.ts';
import { currentSession, endSession, startSession } from './session.ts';
import { type LoginThrottle, tooManyTries } from './throttle.ts';

export function authRoutes(throttle: LoginThrottle) {
  const app = new Hono<AppEnv>();

  const page = async (c: Context<AppEnv>, form: FormState, status = 200) => {
    const hasPassword = !!(await c.var.db.selectFrom('credentials').select('id').executeTakeFirst());
    return renderPage(
      c,
      { title: 'Sign in', bar: 'none' },
      <>
        <Header title="Dialed" wordmark />
        <main class="kx-page__body">
          {!hasPassword && (
            <Banner>
              There's no password yet. Set one on the server with <code>pnpm cli set-password</code>, then
              come back here.
            </Banner>
          )}
          <PostForm action="/sign-in" class="kx-stack">
            <input type="hidden" name="next" value={String(form.values.next ?? '')} />
            <input type="hidden" name="tz" value="" data-local-tz />
            <TextField
              form={form}
              name="password"
              label="Password"
              type="password"
              autocomplete="current-password"
              autofocus
            />
            <button class="kx-btn kx-btn--primary kx-btn--lg kx-btn--block" type="submit">
              Sign in
            </button>
          </PostForm>
        </main>
      </>,
      status,
    );
  };

  app.get('/sign-in', async (c) => {
    if (await currentSession(c)) return c.redirect(safeNext(c.req.query('next')), 303);
    return page(c, emptyForm({ next: c.req.query('next') ?? '' }));
  });

  app.post('/sign-in', async (c) => {
    const values = await readForm(c);
    const next = safeNext(typeof values.next === 'string' ? values.next : '');
    const back = (password: string) => page(c, { values: { next }, errors: { password } }, 422);

    const password = typeof values.password === 'string' ? values.password : '';
    if (!password) return back('Type your password to sign in.');
    // Checked and charged with no await between, so a burst of parallel tries cannot
    // all slip past the check before the first one is counted.
    const wait = throttle.waitSeconds();
    if (wait > 0) return back(tooManyTries(wait));
    throttle.fail();
    const cred = await c.var.db.selectFrom('credentials').select('passwordHash').executeTakeFirst();
    if (!cred || !(await verifyPassword(password, cred.passwordHash))) {
      return back("That password didn't match. Give it another try.");
    }
    throttle.succeed();
    await startSession(c);
    // The first sign-in teaches Dialed the time zone of the device, if it still has the default.
    const tz = typeof values.tz === 'string' ? values.tz : '';
    if (tz && isTimeZone(tz) && c.var.settings.timeZone === 'UTC') {
      await c.var.db.updateTable('settings').set({ timeZone: tz }).where('id', '=', 1).execute();
    }
    return goTo(c, next);
  });

  app.post('/sign-out', async (c) => {
    await endSession(c);
    return goTo(c, '/sign-in');
  });

  return app;
}
