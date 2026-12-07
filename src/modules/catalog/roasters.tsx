// A roaster's details. Roasters are created by name from the coffee form; this page adds
// the rest.
import { type Context, Hono } from 'hono';
import { z } from 'zod';
import { goTo } from '../../auth/middleware.ts';
import { COUNTRIES, isCountry } from '../../domain/labels.ts';
import type { AppEnv } from '../../env.ts';
import { nowString } from '../../time/time.ts';
import {
  ErrorSummary,
  emptyForm,
  type FormState,
  SelectField,
  TextArea,
  TextField,
} from '../../ui/fields.tsx';
import { check, readForm, requiredText, text, url } from '../../ui/form.ts';
import { backTo, isUniqueError, paramId } from '../../ui/http.ts';
import { Group, Header } from '../../ui/kit.tsx';
import { renderPage } from '../../ui/layout.tsx';
import { notFoundPage } from '../../ui/pages.tsx';
import { withToast } from '../../ui/toasts.ts';

export const roasterRoutes = new Hono<AppEnv>();

const schema = z.object({
  name: requiredText({ max: 120, needed: 'A roaster needs a name.' }),
  city: text({ max: 120 }),
  country: text({ max: 2 }).refine((v) => v === null || isCountry(v), 'Choose a country from the list.'),
  website: url(),
  notes: text({ max: 2000 }),
});

function page(c: Context<AppEnv>, form: FormState, id: number, back: string, status = 200) {
  return renderPage(
    c,
    {
      title: 'Edit roaster',
      bar: 'save',
      form: { action: `/roasters/${id}?back=${encodeURIComponent(back)}`, save: 'Save roaster' },
    },
    <>
      <Header
        title="Edit roaster"
        back={{
          href: back,
          label: back.endsWith('/edit') ? 'Back to editing the coffee' : 'Back to the coffee',
        }}
      />
      <main class="kx-page__body">
        <ErrorSummary form={form} what="this roaster" />
        <Group>
          <div class="kx-card kx-rows">
            <TextField form={form} name="name" label="Name" words maxlength={120} />
            <TextField form={form} name="city" label="City" words maxlength={120} />
            <SelectField
              form={form}
              name="country"
              label="Country"
              options={COUNTRIES.map((k) => ({ value: k.code, label: k.name }))}
              blank="Not sure"
            />
            <TextField form={form} name="website" label="Web page" type="url" inputmode="url" />
          </div>
        </Group>
        <TextArea form={form} name="notes" label="Notes" rows={2} />
      </main>
    </>,
    status,
  );
}

async function referer(c: Context<AppEnv>, id: number): Promise<string> {
  const first = await c.var.db
    .selectFrom('coffees')
    .select('id')
    .where('roasterId', '=', id)
    .executeTakeFirst();
  return backTo(c, first ? `/coffees/${first.id}` : '/coffees');
}

roasterRoutes.get('/roasters/:id/edit', async (c) => {
  const id = paramId(c);
  const r = id
    ? await c.var.db.selectFrom('roasters').selectAll().where('id', '=', id).executeTakeFirst()
    : undefined;
  if (!r || !id) return notFoundPage(c);
  return page(
    c,
    emptyForm({
      name: r.name,
      city: r.city ?? '',
      country: r.country ?? '',
      website: r.website ?? '',
      notes: r.notes ?? '',
    }),
    id,
    await referer(c, id),
  );
});

roasterRoutes.post('/roasters/:id', async (c) => {
  const id = paramId(c);
  if (!id || !(await c.var.db.selectFrom('roasters').select('id').where('id', '=', id).executeTakeFirst())) {
    return notFoundPage(c);
  }
  const back = await referer(c, id);
  const values = await readForm(c);
  const parsed = check(schema, values);
  if (!parsed.ok) return page(c, { values, errors: parsed.errors }, id, back, 422);
  try {
    await c.var.db
      .updateTable('roasters')
      .set({ ...parsed.data, updatedAt: nowString(c.var.clock) })
      .where('id', '=', id)
      .execute();
  } catch (err) {
    if (isUniqueError(err))
      return page(c, { values, errors: { name: 'Another roaster already has that name.' } }, id, back, 422);
    throw err;
  }
  return goTo(c, withToast(back, 'roaster-saved'));
});
