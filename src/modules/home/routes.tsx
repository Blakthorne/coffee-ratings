import { Hono } from 'hono';
import { showRating } from '../../domain/rating.ts';
import type { AppEnv } from '../../env.ts';
import { formatDay } from '../../time/time.ts';
import {
  BlankLabel,
  ButtonLink,
  Figure,
  Group,
  Header,
  HeaderLink,
  Row,
  RowEndIcon,
  Rows,
} from '../../ui/kit.tsx';
import { bagLine, LogChoices, renderPage } from '../../ui/layout.tsx';
import { openBags } from '../bags/queries.ts';
import { bagsAwaitingVerdict } from '../catalog/queries.ts';
import { cupRating, cupSub, cupTitle } from '../cups/describe.ts';
import { recentCups, unratedCups } from '../cups/queries.ts';
import { friendNews } from '../friends/views.tsx';

export const homeRoutes = new Hono<AppEnv>();

homeRoutes.get('/', async (c) => {
  const { db, today } = c.var;
  const [news, bags, unrated, unjudged, recent] = await Promise.all([
    friendNews(c),
    openBags(db),
    unratedCups(db, 5),
    bagsAwaitingVerdict(db, 3),
    recentCups(db, 8),
  ]);

  return renderPage(
    c,
    { title: 'Dialed', bar: 'tabs', tab: 'home' },
    <>
      <Header
        title="Dialed"
        wordmark
        action={<HeaderLink href="/settings" label="Gear and settings" icon="settings" />}
      />
      <main class="kx-page__body">
        {news}
        {/* Until the first cup of any kind, at home or at a café. It makes way for a label
            from a friend: a screen has one at most. */}
        {recent.length === 0 && !news && (
          <BlankLabel
            caps="Welcome in"
            line="Your first cup goes here"
            help="One from home or one from a café, whichever you're having."
            action={
              <ButtonLink href="/log" sheet="log-sheet" icon="add">
                Log a cup
              </ButtonLink>
            }
          />
        )}
        {bags.length > 0 && (
          <Group title="Open bags" note="Tap a bag to log your next cup of it.">
            <Rows>
              {bags.map((b) => (
                <Row
                  href={`/cups/new?bag=${b.bagId}`}
                  title={b.coffeeName}
                  sub={
                    b.lastRating === null
                      ? bagLine(b, today)
                      : `${bagLine(b, today)} · last one ${showRating(b.lastRating)}`
                  }
                  end={<RowEndIcon icon="add" label="Log a cup of this" />}
                />
              ))}
            </Rows>
          </Group>
        )}
        {/* Cups with no rating, then finished bags with no verdict: neither gets forgotten. */}
        {unrated.length + unjudged.length > 0 && (
          <Group title="Not rated yet">
            <Rows>
              {unrated.map((u) => (
                <Row
                  href={`/cups/${u.id}/edit`}
                  title={cupTitle(u)}
                  sub={cupSub(u, today)}
                  end={<Figure value={null} />}
                />
              ))}
              {unjudged.map((b) => (
                <Row
                  href={`/bags/${b.id}/verdict?back=/`}
                  title={b.coffeeName}
                  sub={`The bag you finished ${formatDay(b.finishedOn, today, { lower: true })} · no verdict yet`}
                  end={<Figure value={null} empty="No verdict yet" />}
                />
              ))}
            </Rows>
          </Group>
        )}
        {recent.length > 0 && (
          <Group title="Recent cups">
            <Rows>
              {recent.map((u) => (
                <Row
                  href={`/cups/${u.id}`}
                  title={cupTitle(u)}
                  sub={cupSub(u, today)}
                  end={<Figure value={cupRating(u.rating)} />}
                />
              ))}
            </Rows>
          </Group>
        )}
      </main>
    </>,
  );
});

// Log without a coffee in hand, for a browser without scripts: the same choices as the sheet.
homeRoutes.get('/log', async (c) =>
  renderPage(
    c,
    { title: 'Log a cup', bar: 'tabs' },
    <>
      <Header title="What are you drinking?" back={{ href: '/', label: 'Back to Home' }} />
      <main class="kx-page__body">
        <div class="kx-card kx-rows">
          <LogChoices c={c} />
        </div>
      </main>
    </>,
  ),
);
