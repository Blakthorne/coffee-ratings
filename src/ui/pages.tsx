// The two pages every app needs and nobody asks for: not found, and something broke.
import type { Context } from 'hono';
import { BlankLabel, ButtonLink, Header } from './kit.tsx';
import { renderPlainPage } from './layout.tsx';

export function notFoundPage(c: Context) {
  return renderPlainPage(
    c,
    { title: 'Not found' },
    <>
      <Header back={{ href: '/', label: 'Back to Home' }} />
      <main class="kx-page__body">
        <BlankLabel
          caps="Nothing at this address"
          line="This page has wandered off"
          help="It may have been deleted, or the link may be old."
          action={<ButtonLink href="/">Back to Home</ButtonLink>}
        />
      </main>
    </>,
    404,
  );
}

export function errorPage(c: Context) {
  return renderPlainPage(
    c,
    { title: 'Something went wrong' },
    <>
      <Header back={{ href: '/', label: 'Back to Home' }} />
      <main class="kx-page__body">
        <BlankLabel
          caps="Something went wrong"
          line="Dialed tripped over this one"
          help="Nothing you've saved is affected. Give it another try in a moment."
          action={<ButtonLink href="/">Back to Home</ButtonLink>}
        />
      </main>
    </>,
    500,
  );
}
