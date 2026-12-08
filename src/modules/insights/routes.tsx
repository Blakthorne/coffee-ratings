// Insights: what you like, from the cups. Coffee traits (origin, process, variety, roast,
// roaster) count each coffee once, by its verdict or else its home-cup average, so the
// coffees brewed most do not drown out the rest. Brew family and flavor count per cup.
// A group covering fewer than three cups is left out (docs/domain.md). A coffee whose
// process is Other counts under the name typed for it, when it has one.
import { Hono } from 'hono';
import { sql } from 'kysely';
import type { Db } from '../../db/client.ts';
import { type Family, isFamily } from '../../domain/families.ts';
import {
  countryName,
  FAMILY_LABELS,
  label,
  labelOrOther,
  PROCESS_LABELS,
  ROAST_LEVEL_LABELS,
} from '../../domain/labels.ts';
import { showAverage } from '../../domain/rating.ts';
import { showCount } from '../../domain/units.ts';
import type { AppEnv } from '../../env.ts';
import { BlankLabel, Figure, Group, Header, Row, Rows } from '../../ui/kit.tsx';
import { renderPage } from '../../ui/layout.tsx';

export const MIN_CUPS = 3;

type Bar = { key: string; avg: number; cups: number };

const COFFEE_FIGURES = sql`
  with fig as (
    select c.id, c.country, coalesce(c.process_other, c.process) as process, c.roast_level, c.roaster_id,
      coalesce(c.verdict_rating,
        (select avg(u.rating) from cups u where u.coffee_id = c.id and u.kind = 'home' and u.rating is not null)) as fig,
      (select count(*) from cups u where u.coffee_id = c.id and u.rating is not null) as cups
    from coffees c
  )`;

async function byCoffeeTrait(db: Db, column: 'country' | 'process' | 'roast_level'): Promise<Bar[]> {
  const r = await sql<Bar>`
    ${COFFEE_FIGURES}
    select ${sql.ref(column)} as key, avg(fig) as avg, sum(cups) as cups from fig
    where fig is not null and ${sql.ref(column)} is not null
    group by ${sql.ref(column)} having sum(cups) >= ${MIN_CUPS}
    order by avg desc, cups desc`.execute(db);
  return r.rows;
}

async function byRoaster(db: Db): Promise<Bar[]> {
  const r = await sql<Bar>`
    ${COFFEE_FIGURES}
    select r.name as key, avg(fig) as avg, sum(cups) as cups from fig join roasters r on r.id = fig.roaster_id
    where fig is not null group by r.id having sum(cups) >= ${MIN_CUPS}
    order by avg desc, cups desc`.execute(db);
  return r.rows;
}

async function byVariety(db: Db): Promise<Bar[]> {
  const r = await sql<Bar>`
    ${COFFEE_FIGURES}
    select v.name as key, avg(fig) as avg, sum(cups) as cups
    from fig join coffee_varieties cv on cv.coffee_id = fig.id join varieties v on v.id = cv.variety_id
    where fig is not null group by v.id having sum(cups) >= ${MIN_CUPS}
    order by avg desc, cups desc`.execute(db);
  return r.rows;
}

async function byFamily(db: Db): Promise<Bar[]> {
  const r = await sql<Bar>`
    select family as key, avg(rating) as avg, count(*) as cups from cups
    where kind = 'home' and rating is not null group by family having count(*) >= ${MIN_CUPS}
    order by avg desc, cups desc`.execute(db);
  return r.rows;
}

async function byFlavor(db: Db): Promise<Bar[]> {
  const r = await sql<Bar>`
    select f.name as key, avg(u.rating) as avg, count(*) as cups
    from cup_flavors cf join cups u on u.id = cf.cup_id join flavors f on f.id = cf.flavor_id
    where u.rating is not null group by f.id having count(*) >= ${MIN_CUPS}
    order by avg desc, cups desc limit 12`.execute(db);
  return r.rows;
}

type Favorite = {
  id: number;
  name: string;
  roasterName: string;
  country: string | null;
  process: string | null;
  processOther: string | null;
  fig: number;
};

async function favorites(db: Db): Promise<Favorite[]> {
  const r = await sql<Favorite>`
    ${COFFEE_FIGURES}
    select c.id, c.name, r.name as roaster_name, c.country, c.process, c.process_other, fig.fig
    from fig join coffees c on c.id = fig.id join roasters r on r.id = c.roaster_id
    where fig.fig is not null and fig.cups >= 1
    order by fig.fig desc, fig.cups desc limit 5`.execute(db);
  return r.rows;
}

function Bars(props: {
  title: string;
  bars: Bar[];
  name: (key: string) => string;
  href?: (key: string) => string;
  note?: string;
}) {
  if (props.bars.length === 0) return null;
  return (
    <Group title={props.title} note={props.note}>
      <ul class="kx-card kx-bars">
        {props.bars.map((b) => {
          const inner = (
            <>
              <span class="kx-bar__label">{props.name(b.key)}</span>
              <span class="kx-bar__count">{showCount(b.cups, 'cup', 'cups')}</span>
              <Figure value={showAverage(b.avg)} label="Average" />
              <span class="kx-bar__track" aria-hidden="true" />
            </>
          );
          const style = `--kx-bar: ${Math.round((b.avg / 20) * 100)}%`;
          return (
            <li>
              {props.href ? (
                <a class="kx-bar" href={props.href(b.key)} style={style}>
                  {inner}
                </a>
              ) : (
                <div class="kx-bar" style={style}>
                  {inner}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </Group>
  );
}

export const insightRoutes = new Hono<AppEnv>();

insightRoutes.get('/insights', async (c) => {
  const { db } = c.var;
  const [origin, process, variety, roast, roaster, family, flavor, top] = await Promise.all([
    byCoffeeTrait(db, 'country'),
    byCoffeeTrait(db, 'process'),
    byVariety(db),
    byCoffeeTrait(db, 'roast_level'),
    byRoaster(db),
    byFamily(db),
    byFlavor(db),
    favorites(db),
  ]);
  const anything = [origin, process, variety, roast, roaster, family, flavor].some((g) => g.length > 0);
  const search = (text: string) => `/coffees?q=${encodeURIComponent(text)}`;
  return renderPage(
    c,
    { title: 'Insights', bar: 'tabs', tab: 'insights' },
    <>
      <Header title="Insights" />
      <main class="kx-page__body">
        {!anything ? (
          <BlankLabel
            caps="Not enough cups yet"
            line="Your taste will show up here"
            help="Log a few more cups and come back."
          />
        ) : (
          <>
            <Bars
              title="By origin"
              bars={origin}
              name={(k) => countryName(k) ?? k}
              href={(k) => search(countryName(k) ?? k)}
              note={`Groups with fewer than ${MIN_CUPS === 3 ? 'three' : MIN_CUPS} cups are left out.`}
            />
            <Bars
              title="By process"
              bars={process}
              name={(k) => label(PROCESS_LABELS, k) ?? k}
              href={(k) => search(label(PROCESS_LABELS, k) ?? k)}
            />
            <Bars title="By variety" bars={variety} name={(k) => k} href={(k) => search(k)} />
            <Bars title="By roast" bars={roast} name={(k) => label(ROAST_LEVEL_LABELS, k) ?? k} />
            <Bars title="By roaster" bars={roaster} name={(k) => k} href={(k) => search(k)} />
            <Bars
              title="By brew family"
              bars={family}
              name={(k) => (isFamily(k) ? FAMILY_LABELS[k as Family] : k)}
            />
            <Bars title="By flavor" bars={flavor} name={(k) => k} />
            {top.length > 0 && (
              <Group title="Your favorites">
                <Rows>
                  {top.map((f) => (
                    <Row
                      href={`/coffees/${f.id}`}
                      title={f.name}
                      sub={[
                        f.roasterName,
                        countryName(f.country),
                        labelOrOther(PROCESS_LABELS, f.process, f.processOther),
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                      end={<Figure value={showAverage(f.fig)} />}
                    />
                  ))}
                </Rows>
              </Group>
            )}
          </>
        )}
      </main>
    </>,
  );
});
