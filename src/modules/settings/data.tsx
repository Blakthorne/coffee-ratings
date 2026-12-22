// Your data: a full export as JSON (everything, in the stored units, the same file a
// backup is, so it can be read back in) and the cups as a spreadsheet.
import { Hono } from 'hono';
import { sql } from 'kysely';
import { showRating } from '../../domain/rating.ts';
import { showDecimal, showDuration, showTemperature } from '../../domain/units.ts';
import type { AppEnv } from '../../env.ts';
import { fileStamp } from '../../time/time.ts';

export const dataRoutes = new Hono<AppEnv>();

dataRoutes.get('/settings/export.json', (c) => {
  const file = c.var.exportAll();
  return c.body(JSON.stringify(file, null, 2), 200, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Disposition': `attachment; filename="dialed-${fileStamp(c.var.clock)}.json"`,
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
