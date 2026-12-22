// Settings: the hub behind the gear on Home, and the units Dialed shows.
import { type Context, Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../../env.ts';
import { isTimeZone, nowString } from '../../time/time.ts';
import { ErrorSummary, emptyForm, type FormState, SelectField, Tiles } from '../../ui/fields.tsx';
import { check, oneOf, readForm, text } from '../../ui/form.ts';
import { Group, Header, Row, RowEndIcon, Rows } from '../../ui/kit.tsx';
import { renderPage } from '../../ui/layout.tsx';
import { goTo } from '../../ui/requests.ts';
import { withToast } from '../../ui/toasts.ts';
import { BackupWarning, backupStatus, settingsExtras } from './extras.tsx';

export const settingsRoutes = new Hono<AppEnv>();

const CURRENCIES = ['USD', 'CAD', 'EUR', 'GBP', 'AUD', 'NZD', 'JPY', 'CHF', 'SEK', 'NOK', 'DKK', 'MXN'];
const currencyName = new Intl.DisplayNames(['en-US'], { type: 'currency' });
const TIME_ZONES = Intl.supportedValuesOf('timeZone');

settingsRoutes.get('/settings', async (c) => {
  const { db, settings } = c.var;
  const brewers = await db.selectFrom('brewers').select('name').where('isActive', '=', 1).execute();
  const grinders = await db.selectFrom('grinders').select('name').where('isActive', '=', 1).execute();
  const gearLine =
    [...brewers.map((b) => b.name), ...grinders.map((g) => g.name)].join(', ') ||
    'Add your brewer and grinder';
  const backups = await backupStatus(c);
  return renderPage(
    c,
    { title: 'Settings', bar: 'tabs', tab: 'home' },
    <>
      <Header title="Settings" back={{ href: '/', label: 'Back to Home' }} />
      <main class="kx-page__body">
        <BackupWarning status={backups} c={c} />
        <Group title="Brewing">
          <Rows>
            <Row href="/gear" title="Gear" sub={gearLine} end={<RowEndIcon icon="next" />} />
            <Row
              href="/recipes"
              title="Recipes"
              sub="Named starting points for a cup"
              end={<RowEndIcon icon="next" />}
            />
          </Rows>
        </Group>
        <Group title="Units">
          <Rows>
            <Row
              href="/settings/units"
              title="Units and time zone"
              sub={`${settings.temperatureUnit === 'C' ? '°C' : '°F'} · ${settings.currency} · ${settings.timeZone.replace(/_/g, ' ')}`}
              end={<RowEndIcon icon="next" />}
            />
          </Rows>
        </Group>
        {await settingsExtras(c, backups)}
      </main>
    </>,
  );
});

const unitsSchema = z.object({
  temperature_unit: oneOf(['C', 'F'] as const),
  currency: oneOf(CURRENCIES, 'Choose a currency from the list.'),
  time_zone: text({ max: 64 }).refine(
    (tz) => tz === null || isTimeZone(tz),
    'Choose a time zone from the list.',
  ),
});

function unitsPage(c: Context<AppEnv>, form: FormState, status = 200) {
  return renderPage(
    c,
    { title: 'Units and time zone', bar: 'save', form: { action: '/settings/units', save: 'Save settings' } },
    <>
      <Header title="Units and time zone" back={{ href: '/settings', label: 'Back to Settings' }} />
      <main class="kx-page__body">
        <ErrorSummary form={form} what="these settings" />
        <Group>
          <div class="kx-card kx-rows">
            <Tiles
              form={form}
              name="temperature_unit"
              label="Temperature"
              options={[
                { value: 'C', label: '°C' },
                { value: 'F', label: '°F' },
              ]}
            />
            <SelectField
              form={form}
              name="currency"
              label="Currency"
              options={CURRENCIES.map((code) => ({
                value: code,
                label: `${currencyName.of(code)} (${code})`,
              }))}
            />
            <SelectField
              form={form}
              name="time_zone"
              label="Time zone"
              hint="Decides what counts as today when you log a cup."
              options={TIME_ZONES.map((tz) => ({ value: tz, label: tz.replace(/_/g, ' ') }))}
            />
          </div>
        </Group>
      </main>
    </>,
    status,
  );
}

settingsRoutes.get('/settings/units', (c) => {
  const s = c.var.settings;
  return unitsPage(
    c,
    emptyForm({ temperature_unit: s.temperatureUnit, currency: s.currency, time_zone: s.timeZone }),
  );
});

settingsRoutes.post('/settings/units', async (c) => {
  const values = await readForm(c);
  const parsed = check(unitsSchema, values);
  if (!parsed.ok) return unitsPage(c, { values, errors: parsed.errors }, 422);
  const d = parsed.data;
  await c.var.db
    .updateTable('settings')
    .set({
      temperatureUnit: d.temperature_unit ?? c.var.settings.temperatureUnit,
      currency: d.currency ?? c.var.settings.currency,
      timeZone: d.time_zone ?? c.var.settings.timeZone,
      updatedAt: nowString(c.var.clock),
    })
    .where('id', '=', 1)
    .execute();
  return goTo(c, withToast('/settings', 'settings-saved'));
});
