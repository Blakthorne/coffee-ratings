// One person's diary as a web app: every page behind sign-in. Who is asking was settled
// before a request gets here (src/worker.ts), and arrives beside it as `who`.
import { Hono } from 'hono';
import type { AppEnv, Deps, Settings } from './env.ts';
import { bagRoutes } from './modules/catalog/bags.tsx';
import { coffeeRoutes } from './modules/catalog/coffees.tsx';
import { roasterRoutes } from './modules/catalog/roasters.tsx';
import { verdictRoutes } from './modules/catalog/verdict.tsx';
import { cafeRoutes } from './modules/cups/cafe.tsx';
import { cupRoutes } from './modules/cups/routes.tsx';
import { friendRoutes } from './modules/friends/routes.tsx';
import { gearRoutes } from './modules/gear/routes.tsx';
import { homeRoutes } from './modules/home/routes.tsx';
import { insightRoutes } from './modules/insights/routes.tsx';
import { photoRoutes } from './modules/photos/routes.tsx';
import { placeRoutes } from './modules/places/routes.tsx';
import { recipeRoutes } from './modules/recipes/routes.tsx';
import { accessRoutes } from './modules/settings/access.tsx';
import { dataRoutes } from './modules/settings/data.tsx';
import { settingsRoutes } from './modules/settings/routes.tsx';
import { securityHeaders } from './security.ts';
import { localDate } from './time/time.ts';
import { errorPage, notFoundPage } from './ui/pages.tsx';
import { askAgain, formLimit, originCheck } from './ui/requests.ts';

export function createApp(deps: Deps) {
  const app = new Hono<AppEnv>();
  app.use(securityHeaders);

  // Everything a handler needs, on every request.
  app.use(async (c, next) => {
    c.set('db', deps.db);
    c.set('transaction', deps.transaction);
    c.set('accounts', deps.accounts);
    c.set('photos', deps.photos);
    c.set('post', deps.post);
    c.set('backups', deps.backups);
    c.set('exportAll', deps.exportAll);
    c.set('clock', deps.clock);
    c.set('who', c.env.who);
    await next();
  });

  app.use(formLimit);
  app.use(originCheck);

  app.use(async (c, next) => {
    const row = await c.var.db
      .selectFrom('settings')
      .select(['temperatureUnit', 'currency', 'timeZone', 'weightsAndTimes'])
      .where('id', '=', 1)
      .executeTakeFirstOrThrow();
    const settings = { ...row, weightsAndTimes: row.weightsAndTimes === 1 } as Settings;
    // A new diary takes the time zone of the device its person signed in on.
    const { timeZone } = c.var.who;
    if (settings.timeZone === 'UTC' && timeZone && timeZone !== 'UTC') {
      await c.var.db.updateTable('settings').set({ timeZone }).where('id', '=', 1).execute();
      settings.timeZone = timeZone;
    }
    c.set('settings', settings);
    c.set('today', localDate(c.var.clock, settings.timeZone));
    await next();
  });

  app.use(askAgain);

  app.route('/', homeRoutes);
  app.route('/', gearRoutes);
  app.route('/', settingsRoutes);
  app.route('/', accessRoutes);
  app.route('/', friendRoutes);
  app.route('/', verdictRoutes);
  app.route('/', coffeeRoutes);
  app.route('/', bagRoutes);
  app.route('/', roasterRoutes);
  // Before the cup routes, so POST /cups/cafe is not read as a cup's id.
  app.route('/', cafeRoutes);
  app.route('/', cupRoutes);
  app.route('/', placeRoutes);
  app.route('/', recipeRoutes);
  app.route('/', photoRoutes);
  app.route('/', insightRoutes);
  app.route('/', dataRoutes);

  app.notFound((c) => notFoundPage(c));
  app.onError((err, c) => {
    console.error(err);
    return errorPage(c);
  });

  return app;
}
