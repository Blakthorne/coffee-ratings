// Your data: a full export as JSON (everything, in the stored units, which a later import
// or another tool can read exactly) and the cups as a spreadsheet; and the list of
// devices signed in, each of which can be signed out.
import { type Context, Hono } from 'hono';
import { sql } from 'kysely';
import { goTo } from '../../auth/middleware.ts';
import { showRating } from '../../domain/rating.ts';
import { showDecimal, showDuration, showTemperature } from '../../domain/units.ts';
import type { AppEnv } from '../../env.ts';
import { fileStamp, formatDay, formatTime, instantToLocal } from '../../time/time.ts';
import { readForm } from '../../ui/form.ts';
import { Group, Header, Row, Rows } from '../../ui/kit.tsx';
import { renderPage } from '../../ui/layout.tsx';
import { withToast } from '../../ui/toasts.ts';

export const dataRoutes = new Hono<AppEnv>();

const TABLES = [
  'settings',
  'roasters',
  'coffees',
  'varieties',
  'coffee_varieties',
  'flavors',
  'coffee_flavors',
  'bags',
  'brewers',
  'grinders',
  'places',
  'recipes',
  'cups',
  'cup_flavors',
  'photos',
] as const;

dataRoutes.get('/settings/export.json', (c) => {
  const { sqlite, clock } = c.var;
  const data: Record<string, unknown[]> = {};
  for (const t of TABLES) data[t] = sqlite.prepare(`select * from "${t}"`).all();
  const body = {
    app: 'Dialed',
    format: 1,
    exportedAt: clock.now().toString(),
    units: {
      rating: 'whole half-points: 2 is 1.0, 20 is 10.0',
      verdict_rating:
        "on bags, that bag's verdict; on coffees, a copy of its newest bag's (its own when it has no bags)",
      '*_dg': 'tenths of a gram',
      '*_dc': 'tenths of a degree Celsius',
      '*_s': 'seconds',
      '*_cents': 'cents of the currency beside it',
      dates: 'local dates and times where the cup was drunk; instants in UTC',
      photos: 'files are named <sha256>.jpg; they are not inside this file',
    },
    tables: data,
  };
  return c.body(JSON.stringify(body, null, 2), 200, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Disposition': `attachment; filename="dialed-${fileStamp(clock)}.json"`,
  });
});

const csvCell = (v: unknown): string => {
  if (v === null || v === undefined) return '';
  // A cell starting with = + - @ would run as a formula in a spreadsheet: quote it as text.
  const raw = String(v);
  const s = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

type CsvCup = {
  drankOn: string;
  drankTime: string | null;
  kind: string;
  coffee: string | null;
  roaster: string | null;
  place: string | null;
  brewer: string | null;
  family: string | null;
  grinder: string | null;
  grindText: string | null;
  doseDg: number | null;
  waterDg: number | null;
  yieldDg: number | null;
  timeS: number | null;
  tempDc: number | null;
  drink: string | null;
  drinkOther: string | null;
  milk: string | null;
  milkOther: string | null;
  isIced: number;
  rating: number | null;
  extraction: string | null;
  strength: string | null;
  flavors: string | null;
  notes: string | null;
  nextTime: string | null;
  priceCents: number | null;
  priceCurrency: string | null;
};

dataRoutes.get('/settings/export.csv', async (c) => {
  const { db, clock, settings } = c.var;
  const unit = settings.temperatureUnit;
  const r = await sql<CsvCup>`
    select u.drank_on, u.drank_time, u.kind, coalesce(k.name, u.coffee_text) as coffee, ro.name as roaster,
      p.name as place, br.name as brewer, u.family, g.name as grinder, u.grind_text, u.dose_dg, u.water_dg,
      u.yield_dg, u.time_s, u.temp_dc, u.drink, u.drink_other, u.milk, u.milk_other, u.is_iced, u.rating,
      u.extraction, u.strength,
      (select group_concat(f.name, '; ') from cup_flavors cf join flavors f on f.id = cf.flavor_id where cf.cup_id = u.id) as flavors,
      u.notes, u.next_time, u.price_cents, u.price_currency
    from cups u
    left join coffees k on k.id = u.coffee_id
    left join roasters ro on ro.id = k.roaster_id
    left join places p on p.id = u.place_id
    left join brewers br on br.id = u.brewer_id
    left join grinders g on g.id = u.grinder_id
    order by u.drank_on, u.drank_time, u.id`.execute(db);
  const head = [
    'date',
    'time',
    'kind',
    'coffee',
    'roaster',
    'place',
    'brewer',
    'brew family',
    'grinder',
    'grind',
    'dose (g)',
    'water (g)',
    'yield (g)',
    'time',
    `temperature (°${unit})`,
    'drink',
    'drink (other)',
    'milk',
    'milk (other)',
    'iced',
    'rating',
    'extraction',
    'strength',
    'flavors',
    'notes',
    'next time',
    'price',
    'currency',
  ];
  const lines = [head.join(',')];
  for (const u of r.rows) {
    lines.push(
      [
        u.drankOn,
        u.drankTime,
        u.kind,
        u.coffee,
        u.roaster,
        u.place,
        u.brewer,
        u.family,
        u.grinder,
        u.grindText,
        u.doseDg === null ? null : showDecimal(u.doseDg, 1),
        u.waterDg === null ? null : showDecimal(u.waterDg, 1),
        u.yieldDg === null ? null : showDecimal(u.yieldDg, 1),
        u.timeS === null ? null : showDuration(u.timeS),
        u.tempDc === null ? null : showTemperature(u.tempDc, unit),
        u.drink,
        u.drinkOther,
        u.milk,
        u.milkOther,
        u.isIced ? 'yes' : '',
        u.rating === null ? null : showRating(u.rating),
        u.extraction,
        u.strength,
        u.flavors,
        u.notes,
        u.nextTime,
        u.priceCents === null ? null : showDecimal(u.priceCents, 2),
        u.priceCurrency,
      ]
        .map(csvCell)
        .join(','),
    );
  }
  return c.body(`${lines.join('\r\n')}\r\n`, 200, {
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="dialed-cups-${fileStamp(clock)}.csv"`,
  });
});

// ---------- signed-in devices ----------
function lastSeen(c: Context<AppEnv>, iso: string): string {
  const local = instantToLocal(iso, c.var.settings.timeZone);
  return `${formatDay(local.date, c.var.today, { lower: true })} at ${formatTime(local.time)}`;
}

dataRoutes.get('/settings/sessions', async (c) => {
  const sessions = await c.var.db
    .selectFrom('sessions')
    .select(['tokenHash', 'label', 'lastSeenAt', 'createdAt'])
    .orderBy('lastSeenAt', 'desc')
    .execute();
  const current = c.var.sessionHash;
  const others = sessions.filter((s) => s.tokenHash !== current);
  return renderPage(
    c,
    { title: 'Signed-in devices', bar: 'tabs', tab: 'home' },
    <>
      <Header title="Signed-in devices" back={{ href: '/settings', label: 'Back to Settings' }} />
      <main class="kx-page__body">
        <Group note="A device stays signed in for about thirteen months after it was last used.">
          <Rows>
            {sessions.map((s) => (
              <Row
                title={s.label ?? 'A device'}
                sub={s.tokenHash === current ? 'This device' : `Last used ${lastSeen(c, s.lastSeenAt)}`}
                end={
                  s.tokenHash === current ? undefined : (
                    <form method="post" action="/settings/sessions/sign-out" class="kx-row__end">
                      <input type="hidden" name="session" value={s.tokenHash} />
                      <button
                        class="kx-btn kx-btn--ghost"
                        type="submit"
                        aria-label={`Sign out ${s.label ?? 'this device'}`}
                      >
                        Sign out
                      </button>
                    </form>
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

dataRoutes.post('/settings/sessions/sign-out', async (c) => {
  const values = await readForm(c);
  const which = typeof values.session === 'string' ? values.session : '';
  const current = c.var.sessionHash ?? '';
  if (which === 'others') {
    await c.var.db.deleteFrom('sessions').where('tokenHash', '!=', current).execute();
    return goTo(c, withToast('/settings/sessions', 'signed-out-others'));
  }
  if (/^[0-9a-f]{64}$/.test(which) && which !== current) {
    await c.var.db.deleteFrom('sessions').where('tokenHash', '=', which).execute();
  }
  return goTo(c, '/settings/sessions');
});
