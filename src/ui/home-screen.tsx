// The step that puts Dialed on a phone's home screen (design/patterns/states.md, "On the
// home screen"). Each phone gets it where it saves the most signing in:
//   - An iPhone keeps the home screen app's sign-in apart from the browser's, so the step
//     comes before signing in. No page can ask an iPhone to install anything: it is steps.
//     An invitation is the exception. It comes first, so that whoever chooses a password has
//     it to sign in with there.
//   - Chrome on Android shares one sign-in between the two, so the step comes after. There a
//     button opens Chrome's own question, once Chrome is ready to ask it.
// It is offered once on each phone. public/home-screen.js does what only a browser can.
import type { Context } from 'hono';
import { getCookie, setCookie } from 'hono/cookie';
import type { Child } from 'hono/jsx';
import { homeScreenCookie, homeScreenCookieName } from '../accounts/cookies.ts';
import { BlankLabel, ButtonLink, Group, Header, Row, RowEndIcon, Rows } from './kit.tsx';
import { siteOf } from './requests.ts';

const isSecure = (c: Context) => siteOf(c).origin.startsWith('https:');
const agent = (c: Context) => c.req.header('User-Agent') ?? '';

/**
 * An iPhone browser with a Share button. A page inside another app, and Dialed opened from
 * the home screen, leave Safari out of what they say they are.
 */
const isIPhoneBrowser = (ua: string) => /iPhone/.test(ua) && / Safari\/[\d.]+$/.test(ua);

/**
 * Chrome itself on Android. Other browsers built on it add their own name at the end, or
 * before Chrome's when a page is inside another app, and keep these things elsewhere.
 */
const isAndroidChrome = (ua: string) =>
  /Android/.test(ua) && /\(KHTML, like Gecko\) Chrome\/[\d.]+ (Mobile )?Safari\/[\d.]+$/.test(ua);

const wasOffered = (c: Context) => getCookie(c, homeScreenCookieName(isSecure(c))) !== undefined;

/** Remembers on this phone that the step has been offered, so it is not offered again. */
export function rememberOffered(c: Context): void {
  setCookie(c, homeScreenCookieName(isSecure(c)), '1', homeScreenCookie(isSecure(c)));
}

/** True when the step belongs before this page: an iPhone's browser that has not passed on it. */
export function comesBeforeSignIn(c: Context): boolean {
  return isIPhoneBrowser(agent(c)) && !wasOffered(c);
}

/** Which phone's step can be shown to someone signed in, if either can. */
export function phoneForStep(c: Context): 'iphone' | 'android' | null {
  if (isAndroidChrome(agent(c))) return 'android';
  return isIPhoneBrowser(agent(c)) ? 'iphone' : null;
}

/** Where to go after signing in: by way of the step, on an Android phone not yet offered it. */
export function byWayOfHomeScreen(c: Context, next: string): string {
  if (phoneForStep(c) !== 'android' || wasOffered(c) || next.startsWith('/home-screen')) return next;
  return next === '/' ? '/home-screen' : `/home-screen?next=${encodeURIComponent(next)}`;
}

/** Where an invitation leads once it is taken up: the step, on a phone not yet offered it. */
export const afterInvitation = (c: Context): string =>
  phoneForStep(c) && !wasOffered(c) ? '/home-screen' : '/';

export const HOME_SCREEN_TITLE = 'Put Dialed on your home screen';

function Steps(props: { note?: string; children?: Child }) {
  return (
    <Group title="Three quick steps" note={props.note}>
      <Rows ordered>{props.children}</Rows>
    </Group>
  );
}

/**
 * On an iPhone: before signing in, or once an invitation is taken up (`invited`). `onward`
 * is the page they came for.
 */
export function IPhoneStep(props: { onward: string; invited?: { hasPassword: boolean } }) {
  return (
    <>
      <Header title="Dialed" wordmark />
      <main class="kx-page__body">
        <BlankLabel
          caps={props.invited ? 'One last thing' : 'Before you sign in'}
          line={HOME_SCREEN_TITLE}
          help={
            props.invited
              ? `It opens like an app. You'll sign in once more there, with ${props.invited.hasPassword ? 'the password you just chose' : 'a code sent to your email'}.`
              : "It opens like an app, and you'll only sign in once."
          }
        />
        <Steps note="Then open Dialed from there and sign in.">
          <Row
            title={
              <>
                Tap <span aria-hidden="true">•••</span>
                <span class="kx-vh">the three dots</span>, then Share
              </>
            }
            sub="Or just Share, if you can see it"
            end={<RowEndIcon icon="share" />}
          />
          <Row
            title="Tap Add to Home Screen"
            sub="It's further down the list"
            end={<RowEndIcon icon="home-add" />}
          />
          <Row title="Tap Add" sub="Keep Open as Web App switched on" />
        </Steps>
        {props.invited ? (
          <ButtonLink href={props.onward} variant="ghost">
            Not now
          </ButtonLink>
        ) : (
          <ButtonLink href={props.onward}>Sign in here instead</ButtonLink>
        )}
      </main>
    </>
  );
}

/**
 * After signing in, on Android. Both ways of doing it start hidden: home-screen.js shows
 * the button if Chrome is ready to ask, and the steps if it is not.
 */
export function AndroidStep(props: { onward: string }) {
  return (
    <>
      <Header title="Dialed" wordmark />
      <main class="kx-page__body">
        <BlankLabel
          caps="One last thing"
          line={HOME_SCREEN_TITLE}
          help="It opens like an app, and you're already signed in."
          action={
            <div class="kx-stack kx-stack--sm" data-home-screen="ask" hidden>
              <button
                class="kx-btn kx-btn--primary kx-btn--lg kx-btn--block"
                type="button"
                data-home-screen-install
              >
                Install Dialed
              </button>
              <ButtonLink href={props.onward} variant="ghost">
                Not now
              </ButtonLink>
            </div>
          }
        />
        <div class="kx-stack kx-stack--lg" data-home-screen="steps" hidden>
          <Steps>
            <Row title="Open Chrome's menu" sub="The three dots at the top right" />
            <Row
              title="Tap Add to Home screen"
              sub="It's further down the menu"
              end={<RowEndIcon icon="home-add" />}
            />
            <Row title="Tap Install" />
          </Steps>
          <ButtonLink href={props.onward}>Not now</ButtonLink>
        </div>
      </main>
    </>
  );
}
