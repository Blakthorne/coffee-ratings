import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { sql } from 'kysely';
import { originCheck, requireSession } from './auth/middleware.ts';
import { authRoutes } from './auth/routes.tsx';
import { LoginThrottle } from './auth/throttle.ts';
import type { AppEnv, Deps, Settings } from './env.ts';
import { bagRoutes } from './modules/catalog/bags.tsx';
import { coffeeRoutes } from './modules/catalog/coffees.tsx';
import { roasterRoutes } from './modules/catalog/roasters.tsx';
import { verdictRoutes } from './modules/catalog/verdict.tsx';
import { cafeRoutes } from './modules/cups/cafe.tsx';
import { cupRoutes } from './modules/cups/routes.tsx';
import { gearRoutes } from './modules/gear/routes.tsx';
import { homeRoutes } from './modules/home/routes.tsx';
import { insightRoutes } from './modules/insights/routes.tsx';
import { photoRoutes } from './modules/photos/routes.tsx';
import { placeRoutes } from './modules/places/routes.tsx';
import { recipeRoutes } from './modules/recipes/routes.tsx';
import { dataRoutes } from './modules/settings/data.tsx';
import { accountRoutes } from './modules/settings/extras.tsx';
import { settingsRoutes } from './modules/settings/routes.tsx';
import { securityHeaders } from './security.ts';
import { localDate } from './time/time.ts';
import { serveAsset } from './ui/assets.ts';
import { errorPage, notFoundPage } from './ui/pages.tsx';

export function createApp(deps: Deps) {
  const app = new Hono<AppEnv>();
  const throttle = new LoginThrottle(deps.clock);

  app.use(securityHeaders({ https: deps.config.secureCookies }));

  // Everything a handler needs, on every request.
  app.use(async (c, next) => {
    c.set('db', deps.db);
    c.set('sqlite', deps.sqlite);
    c.set('config', deps.config);
    c.set('clock', deps.clock);
    c.set('sessionHash', null);
    c.set('throttle', throttle);
    await next();
  });

  // Static files need no session and no settings.
  app.get('/assets/*', (c) => serveAsset(c) ?? c.notFound());
  app.get('/icons/*', (c) => serveAsset(c) ?? c.notFound());
  app.get('/manifest.webmanifest', (c) => serveAsset(c) ?? c.notFound());

  app.get('/health', async (c) => {
    await sql`select 1`.execute(c.var.db);
    return c.json({ status: 'ok' });
  });

  // No request body over 1 MB, except a photo upload (which has its own, larger limit).
  const limit = bodyLimit({
    maxSize: 1024 * 1024,
    onError: (c) => c.text('That is more than a form can send.', 413),
  });
  app.use((c, next) => (c.req.path === '/photos' ? next() : limit(c, next)));

  app.use(originCheck);

  app.use(async (c, next) => {
    const row = await c.var.db
      .selectFrom('settings')
      .select(['temperatureUnit', 'currency', 'timeZone'])
      .where('id', '=', 1)
      .executeTakeFirstOrThrow();
    const settings = row as Settings;
    c.set('settings', settings);
    c.set('today', localDate(c.var.clock, settings.timeZone));
    await next();
  });

  app.use(requireSession);

  // Every page shows live data, so none is ever reused without asking the server again
  // (no-cache). It is not no-store: that would also forbid the browser from keeping the
  // page you just left, and Back would have to load it afresh instead of showing it at
  // once. A kept page that has gone out of date reloads itself (public/app.js).
  app.use(async (c, next) => {
    await next();
    if (!c.res.headers.has('Cache-Control')) c.res.headers.set('Cache-Control', 'private, no-cache');
  });

  app.route('/', authRoutes(throttle));
  app.route('/', homeRoutes);
  app.route('/', gearRoutes);
  app.route('/', settingsRoutes);
  app.route('/', accountRoutes);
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
