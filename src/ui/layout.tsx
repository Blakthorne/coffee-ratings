// The document around every page, and the page shell from design/patterns/layout.md:
// a header, the content, and exactly one fixed bar — the tab bar on every screen you
// browse, the save bar on every form.
import { pageColor } from 'dialed:assets';
import type { Context } from 'hono';
import { raw } from 'hono/html';
import type { Child } from 'hono/jsx';
import { showCount } from '../domain/units.ts';
import type { AppEnv } from '../env.ts';
import { anyBags, openBags } from '../modules/bags/queries.ts';
import { tellSheet } from '../modules/friends/views.tsx';
import { anyBrewers } from '../modules/gear/queries.ts';
import { formatDay } from '../time/time.ts';
import { assetUrl } from './assets.ts';
import { PostForm, SaveBar } from './fields.tsx';
import { Icon, PageBar, Sheet, SheetCancel, SheetRow, Toast } from './kit.tsx';
import { savedPath, toastFor } from './toasts.ts';

export type Tab = 'home' | 'coffees' | 'places' | 'insights';

export type PageOptions = {
  title: string;
  /** Which fixed bar the page ends in. */
  bar: 'tabs' | 'save' | 'none';
  tab?: Tab;
  /** Log goes straight to this cup form instead of asking "What are you drinking?". */
  logHref?: string;
  /** For bar 'save': where the form posts and what its button says. */
  form?: { action: string; save: string; multipart?: boolean; namesFriend?: boolean };
  /** Sheets and other things that sit outside the page column. */
  extra?: Child;
  /** The page adds or uses a passkey. */
  passkeys?: boolean;
  /** The page is the home screen step, and this is where it leads. */
  homeScreen?: string;
};

const HTMX_CONFIG = JSON.stringify({
  historyCacheSize: 0,
  refreshOnHistoryMiss: true,
  includeIndicatorStyles: false,
  allowEval: false,
  allowScriptTags: false,
  selfRequestsOnly: true,
  scrollIntoViewOnBoost: false,
  responseHandling: [
    { code: '204', swap: false },
    { code: '[23]..', swap: true },
    { code: '422', swap: true },
    { code: '[45]..', swap: false, error: true },
  ],
});

/** `passkeys` and `homeScreen` add the scripts those pages need; see PageOptions. */
export function Document(props: {
  title: string;
  passkeys?: boolean | undefined;
  homeScreen?: string | undefined;
  children?: Child;
}) {
  return (
    <>
      {raw('<!DOCTYPE html>')}
      <html lang="en-US">
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
          <meta name="color-scheme" content="dark" />
          <meta name="theme-color" content={pageColor} />
          <meta name="htmx-config" content={HTMX_CONFIG} />
          <meta name="apple-mobile-web-app-title" content="Dialed" />
          <title>{props.title === 'Dialed' ? 'Dialed' : `${props.title} · Dialed`}</title>
          {/* On Android its theme_color paints the strip under the app, so that is the bar's
              color; the meta above is the page's, for the strip behind the clock. */}
          <link rel="manifest" href={assetUrl('/manifest.webmanifest')} />
          <link rel="icon" href="/icons/icon.svg" type="image/svg+xml" />
          <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
          <link rel="stylesheet" href={assetUrl('/assets/fonts/fonts.css')} />
          <link rel="stylesheet" href={assetUrl('/assets/tokens.css')} />
          <link rel="stylesheet" href={assetUrl('/assets/components.css')} />
          <link rel="stylesheet" href={assetUrl('/assets/app.css')} />
          {/* Not deferred: it must be listening before the page's first render to say how
              this page and the last one relate (see design/foundations/motion.md). */}
          <script src={assetUrl('/assets/transitions.js')} />
          {props.homeScreen && (
            <script src={assetUrl('/assets/home-screen.js')} data-onward={props.homeScreen} />
          )}
          {/* Holds the first render until the whole page is read, so the tab bar at its end
              is there when the browser moves from the last page to this one. */}
          <link rel="expect" href="#kx-page-end" blocking="render" />
          <script src={assetUrl('/assets/htmx.min.js')} defer />
          <script src={assetUrl('/assets/components.js')} defer />
          <script src={assetUrl('/assets/app.js')} defer />
          {props.passkeys && (
            <>
              <script src={assetUrl('/assets/webauthn.min.js')} defer />
              <script src={assetUrl('/assets/passkeys.js')} defer />
            </>
          )}
        </head>
        <body>
          {props.children}
          <span id="kx-page-end" hidden />
        </body>
      </html>
    </>
  );
}

function TabBar(props: { tab?: Tab | undefined; logHref?: string | undefined }) {
  const tab = (id: Tab, href: string, label: string, icon: 'home' | 'coffees' | 'places' | 'insights') => (
    <a class="kx-tabbar__tab" href={href} aria-current={props.tab === id ? 'page' : undefined}>
      {props.tab === id && <span class="kx-tabbar__marker" aria-hidden="true" />}
      <Icon name={icon} size="lg" />
      {label}
    </a>
  );
  return (
    <nav class="kx-tabbar" aria-label="Main">
      {tab('home', '/', 'Home', 'home')}
      {tab('coffees', '/coffees', 'Coffees', 'coffees')}
      <a
        class="kx-tabbar__log"
        href={props.logHref ?? '/log'}
        data-sheet-open={props.logHref ? undefined : 'log-sheet'}
      >
        <span class="kx-tabbar__disc">
          <Icon name="add" size="lg" />
        </span>
        Log
      </a>
      {tab('places', '/places', 'Places', 'places')}
      {tab('insights', '/insights', 'Insights', 'insights')}
    </nav>
  );
}

/**
 * "What are you drinking?" — the open bags, a café, or a new coffee. Until there has been
 * a bag at all it is simply home or a café, and home starts with what they brew with.
 */
export async function LogChoices(props: { c: Context<AppEnv> }) {
  const { db, today } = props.c.var;
  const bags = await openBags(db);
  if (bags.length === 0 && !(await anyBags(db))) {
    const home = (await anyBrewers(db)) ? '/coffees/new?then=cup' : '/gear/brewers/new?then=cup';
    return (
      <>
        <SheetRow href={home} title="Something at home" icon="home" />
        <SheetRow href="/cups/new?at=cafe" title="Something at a café" icon="places" />
      </>
    );
  }
  return (
    <>
      {bags.map((b) => (
        <SheetRow
          href={`/cups/new?bag=${b.bagId}`}
          title={b.coffeeName}
          sub={bagLine(b, today)}
          icon="next"
        />
      ))}
      <SheetRow href="/cups/new?at=cafe" title="Something at a café" icon="places" />
      <SheetRow href="/coffees/new?then=cup" title="A new coffee" icon="add" />
    </>
  );
}

export function bagLine(
  b: { openedOn: string | null; purchasedOn: string | null; roastDate: string | null; cups: number },
  today: string,
): string {
  const when = b.openedOn
    ? `Opened ${formatDay(b.openedOn, today, { lower: true })}`
    : b.purchasedOn
      ? `Bought ${formatDay(b.purchasedOn, today, { lower: true })}`
      : b.roastDate
        ? `Roasted ${formatDay(b.roastDate, today, { lower: true })}`
        : 'Not opened yet';
  return b.cups > 0 ? `${when} · ${showCount(b.cups, 'cup', 'cups')}` : when;
}

/**
 * A page with no bar and nothing of the diary's in it: signing in, and the pages for when
 * something is not there or went wrong.
 */
export function renderPlainPage(
  c: Context,
  opts: { title: string; passkeys?: boolean; homeScreen?: string },
  content: Child,
  status = 200,
) {
  return c.html(
    <Document title={opts.title} passkeys={opts.passkeys} homeScreen={opts.homeScreen}>
      <PageBar.Provider value="none">
        <div class="kx-page">{content}</div>
      </PageBar.Provider>
    </Document>,
    status as 200,
  );
}

/** Renders a whole page. `content` is the header and the body of the page column. */
export async function renderPage(c: Context<AppEnv>, opts: PageOptions, content: Child, status = 200) {
  const message = toastFor(c.req.query('done'));
  const toast = message ? <Toast saved={savedPath(c.req.query('saved'))}>{message}</Toast> : null;
  let column: Child;
  if (opts.bar === 'save' && opts.form) {
    column = (
      <>
        <PostForm action={opts.form.action} class="kx-page kx-page--save" multipart={opts.form.multipart}>
          {content}
          <SaveBar label={opts.form.save} namesFriend={opts.form.namesFriend} />
          {toast}
        </PostForm>
        <Sheet id="leave-sheet" title="Leave without saving?" text="What you changed here won't be kept.">
          <div class="kx-stack kx-stack--sm">
            <a class="kx-btn kx-btn--destructive kx-btn--block" href="/" data-leave>
              Leave without saving
            </a>
            <button class="kx-btn kx-btn--secondary kx-btn--block" type="button" data-sheet-close>
              Keep editing
            </button>
          </div>
        </Sheet>
      </>
    );
  } else if (opts.bar === 'tabs') {
    const tell = await tellSheet(c);
    column = (
      <>
        <div class="kx-page kx-page--tabs">
          {content}
          {toast}
        </div>
        <TabBar tab={opts.tab} logHref={opts.logHref} />
        {!opts.logHref && (
          <Sheet id="log-sheet" title="What are you drinking?">
            <div class="kx-sheet__rows">
              <LogChoices c={c} />
            </div>
            <SheetCancel />
          </Sheet>
        )}
        {tell}
      </>
    );
  } else {
    column = (
      <div class="kx-page">
        {content}
        {toast}
      </div>
    );
  }
  return c.html(
    <Document title={opts.title} passkeys={opts.passkeys} homeScreen={opts.homeScreen}>
      <PageBar.Provider value={opts.bar}>
        {column}
        {opts.extra}
      </PageBar.Provider>
    </Document>,
    status as 200,
  );
}
