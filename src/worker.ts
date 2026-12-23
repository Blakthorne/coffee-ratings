// Where every request arrives (static files aside, which Cloudflare serves by itself). It
// does as little as it can: work out who is asking, then hand the request to the sign-in
// pages or to that person's own diary.
import { Hono } from 'hono';
import { parse, serialize } from 'hono/utils/cookie';
import { sessionCookie, sessionCookieName } from './accounts/cookies.ts';
import { restoresWaiting } from './backup/files.ts';
import { addSecurityHeaders, securityHeaders } from './security.ts';
import { utcMoment } from './time/time.ts';
import { errorPage } from './ui/pages.tsx';

export { AccountsObject as Accounts } from './accounts/object.ts';
export { Diary } from './diary.ts';

/** Pages that need nobody signed in. */
const isPublic = (path: string) =>
  path === '/sign-in' || path.startsWith('/sign-in/') || path === '/sign-out' || path === '/health';

/** 3 AM in New York, 4 AM in summer. */
const NIGHTLY_HOUR_UTC = 8;

function redirect(url: string, request: Request, https: boolean): Response {
  const htmx = request.headers.get('HX-Request') === 'true';
  const headers = new Headers(htmx ? { 'HX-Redirect': url } : { Location: url });
  headers.set('Cache-Control', 'no-store');
  addSecurityHeaders(headers, https);
  return new Response(null, { status: htmx ? 200 : 303, headers });
}

/** Says so kindly when a database could not be opened at all. */
const trouble = new Hono().use(securityHeaders).all('*', (c) => errorPage(c));

async function answer(request: Request, env: Env, { exports }: ExecutionContext): Promise<Response> {
  const url = new URL(request.url);
  const https = url.protocol === 'https:';
  if (!https && url.hostname !== 'localhost') {
    return Response.redirect(`https://${url.host}${url.pathname}${url.search}`, 301);
  }

  const accounts = exports.Accounts.getByName('accounts');
  if (isPublic(url.pathname)) {
    if (request.method === 'POST') {
      // Plenty for a person, too few for a machine working through addresses or codes.
      const key = request.headers.get('CF-Connecting-IP') ?? 'local';
      const { success } = await env.SIGN_IN_LIMIT.limit({ key });
      if (!success) return new Response('Give it a minute, then try again.', { status: 429 });
    }
    return accounts.serve(request);
  }

  const cookie = sessionCookieName(https);
  const token = parse(request.headers.get('Cookie') ?? '', cookie)[cookie];
  const session = token ? await accounts.checkSession(token) : null;
  if (!token || !session) {
    const back = request.method === 'GET' ? `${url.pathname}${url.search}` : '/';
    return redirect(back === '/' ? '/sign-in' : `/sign-in?next=${encodeURIComponent(back)}`, request, https);
  }

  const page = await exports.Diary.getByName(String(session.who.personId)).serve(request, session.who);
  if (!session.renewed) return page;
  const renewed = new Response(page.body, page);
  renewed.headers.append('Set-Cookie', serialize(cookie, token, sessionCookie(https)));
  return renewed;
}

export default {
  async fetch(request, env, ctx) {
    try {
      return await answer(request, env, ctx);
    } catch (err) {
      console.error(err);
      return trouble.fetch(request);
    }
  },

  /** On the hour: anything waiting to be restored or sent; once a night, every backup. */
  async scheduled(event, env, { exports }) {
    const accounts = exports.Accounts.getByName('accounts');
    const diary = (id: string) => exports.Diary.getByName(id);
    // One that goes wrong is logged and must not stop the rest.
    const attempt = async (what: string, work: () => Promise<void>) => {
      try {
        await work();
      } catch (err) {
        console.error(`${what} did not finish:`, err);
      }
    };
    for (const who of await restoresWaiting(env.BACKUPS)) {
      await attempt(`Restore of ${who}`, () =>
        who === 'accounts' ? accounts.restore() : diary(who).restore(),
      );
    }
    const people = await accounts.everyone();
    for (const id of people) await attempt(`Post from diary ${id}`, () => diary(String(id)).sendWaiting());
    const { date, hour } = utcMoment(event.scheduledTime);
    if (hour !== NIGHTLY_HOUR_UTC) return;
    await attempt('Backup of accounts', () => accounts.nightly(date));
    for (const id of people) {
      await attempt(`Backup of diary ${id}`, () => diary(String(id)).nightly(date));
    }
  },
} satisfies ExportedHandler<Env>;
