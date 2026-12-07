// The lower groups of the Settings hub: the account, and (from later milestones) your
// data. Kept apart so the hub's own file stays short.
import { type Context, Hono } from 'hono';
import { z } from 'zod';
import { goTo } from '../../auth/middleware.ts';
import { hashPassword, MIN_PASSWORD_LENGTH, verifyPassword } from '../../auth/password.ts';
import type { AppEnv } from '../../env.ts';
import { nowString } from '../../time/time.ts';
import { ErrorSummary, emptyForm, type FormState, TextField } from '../../ui/fields.tsx';
import { check, readForm } from '../../ui/form.ts';
import { Group, Header, Row, RowEndIcon, Rows } from '../../ui/kit.tsx';
import { renderPage } from '../../ui/layout.tsx';
import { withToast } from '../../ui/toasts.ts';

export async function settingsExtras(_c: Context<AppEnv>) {
  return (
    <Group title="Account">
      <Rows>
        <Row href="/settings/password" title="Change password" end={<RowEndIcon icon="next" />} />
        <li>
          <form method="post" action="/sign-out" class="kx-rows">
            <button class="kx-row" type="submit">
              <span class="kx-row__main">
                <span class="kx-row__title">Sign out</span>
              </span>
            </button>
          </form>
        </li>
      </Rows>
    </Group>
  );
}

export const accountRoutes = new Hono<AppEnv>();

const passwordSchema = z
  .object({
    current: z.string().default(''),
    password: z.string().default(''),
    again: z.string().default(''),
  })
  .superRefine((d, ctx) => {
    if (!d.current)
      ctx.addIssue({ code: 'custom', path: ['current'], message: 'Type your current password first.' });
    if (d.password.length < MIN_PASSWORD_LENGTH) {
      ctx.addIssue({
        code: 'custom',
        path: ['password'],
        message: `Make it at least ${MIN_PASSWORD_LENGTH} characters. A short sentence works well.`,
      });
    } else if (d.password !== d.again) {
      ctx.addIssue({
        code: 'custom',
        path: ['again'],
        message: "These two don't match yet. Type the new one again.",
      });
    }
  });

function passwordPage(c: Context<AppEnv>, form: FormState, status = 200) {
  return renderPage(
    c,
    {
      title: 'Change password',
      bar: 'save',
      form: { action: '/settings/password', save: 'Change password' },
    },
    <>
      <Header title="Change password" back={{ href: '/settings', label: 'Back to Settings' }} />
      <main class="kx-page__body">
        <ErrorSummary form={form} what="your new password" />
        <Group note="Every other device is signed out when it changes.">
          <div class="kx-card kx-rows">
            <TextField
              form={form}
              name="current"
              label="Current password"
              type="password"
              autocomplete="current-password"
            />
            <TextField
              form={form}
              name="password"
              label="New password"
              type="password"
              autocomplete="new-password"
            />
            <TextField
              form={form}
              name="again"
              label="New password again"
              type="password"
              autocomplete="new-password"
            />
          </div>
        </Group>
      </main>
    </>,
    status,
  );
}

accountRoutes.get('/settings/password', (c) => passwordPage(c, emptyForm()));

accountRoutes.post('/settings/password', async (c) => {
  const values = await readForm(c);
  const blank = { values: {}, errors: {} };
  const parsed = check(passwordSchema, values);
  if (!parsed.ok) return passwordPage(c, { ...blank, errors: parsed.errors }, 422);
  const cred = await c.var.db.selectFrom('credentials').select('passwordHash').executeTakeFirst();
  if (!cred || !(await verifyPassword(parsed.data.current, cred.passwordHash))) {
    return passwordPage(
      c,
      { ...blank, errors: { current: "That isn't your current password. Give it another try." } },
      422,
    );
  }
  const passwordHash = await hashPassword(parsed.data.password);
  await c.var.db
    .updateTable('credentials')
    .set({ passwordHash, updatedAt: nowString(c.var.clock) })
    .where('id', '=', 1)
    .execute();
  const keep = c.var.sessionHash ?? '';
  await c.var.db.deleteFrom('sessions').where('tokenHash', '!=', keep).execute();
  return goTo(c, withToast('/settings', 'password-changed'));
});
