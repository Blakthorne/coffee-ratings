// Thin wrappers that print the spec's kx- markup (design/components/*.md) exactly, so a
// page is written in terms of rows, groups and fields instead of class names. They add
// no styling of their own: design/interactive/components.css is the only stylesheet.
import type { Child } from 'hono/jsx';
import { createContext, useContext } from 'hono/jsx';

export type IconName =
  | 'add'
  | 'back'
  | 'camera'
  | 'check'
  | 'close'
  | 'coffees'
  | 'delete'
  | 'down'
  | 'edit'
  | 'favorite'
  | 'home'
  | 'home-add'
  | 'image'
  | 'info'
  | 'insights'
  | 'less'
  | 'more'
  | 'next'
  | 'places'
  | 'search'
  | 'settings'
  | 'share'
  | 'want'
  | 'warning';

export function Icon(props: { name: IconName; size?: 'sm' | 'lg' }) {
  const size = props.size ? ` kx-icon--${props.size}` : '';
  return <span class={`kx-icon${size} kx-icon--${props.name}`} aria-hidden="true" />;
}

// ---------- page header ----------
export type Back = { href: string; label: string };

/**
 * Which fixed bar the page ends in. renderPage sets it; the header reads it, because the
 * way out of a form is an X (a form rises over the page and closes) and everywhere else
 * it is the Back arrow.
 */
export const PageBar = createContext<'tabs' | 'save' | 'none'>('none');

/**
 * `late` names a page whose own heading is further down (a coffee's name is on its
 * label): it shows in the header only once that heading has scrolled under it, and is
 * hidden from assistive technology, which has the real heading.
 */
export function Header(props: {
  title?: string;
  wordmark?: boolean;
  back?: Back;
  action?: Child;
  late?: string;
}) {
  const closes = useContext(PageBar) === 'save';
  const cls = props.back ? 'kx-header kx-header--back' : 'kx-header';
  return (
    <header class={cls}>
      {props.back && (
        <a class="kx-btn kx-btn--ghost kx-btn--icon" href={props.back.href} aria-label={props.back.label}>
          <Icon name={closes ? 'close' : 'back'} />
        </a>
      )}
      {props.title ? (
        <h1 class={props.wordmark ? 'kx-header__title kx-header__title--wordmark' : 'kx-header__title'}>
          {props.title}
        </h1>
      ) : props.late ? (
        <p class="kx-header__title kx-header__title--late" aria-hidden="true">
          {props.late}
        </p>
      ) : (
        <span class="kx-header__space" />
      )}
      {props.action}
    </header>
  );
}

export function HeaderLink(props: { href: string; label: string; icon: IconName }) {
  return (
    <a class="kx-btn kx-btn--ghost kx-btn--icon" href={props.href} aria-label={props.label}>
      <Icon name={props.icon} />
    </a>
  );
}

export function HeaderButton(props: { sheet: string; label: string; icon: IconName }) {
  return (
    <button
      class="kx-btn kx-btn--ghost kx-btn--icon"
      type="button"
      aria-label={props.label}
      data-sheet-open={props.sheet}
    >
      <Icon name={props.icon} />
    </button>
  );
}

// ---------- groups, cards, rows ----------
export function Group(props: { title?: string; note?: Child; children?: Child; id?: string }) {
  return (
    <section class="kx-group" id={props.id}>
      {props.title && <h2 class="kx-group__title">{props.title}</h2>}
      {props.children}
      {props.note && <p class="kx-group__note">{props.note}</p>}
    </section>
  );
}

/** `ordered` when the rows are steps, done one after another. */
export function Rows(props: { ordered?: boolean; children?: Child }) {
  const List = props.ordered ? 'ol' : 'ul';
  return <List class="kx-card kx-rows">{props.children}</List>;
}

/** `label` names the number for a screen reader; `empty` says what a dash stands for. */
export function Figure(props: { value: string | null; label?: string; empty?: string }) {
  if (props.value === null) {
    return (
      <span class="kx-figure" data-empty>
        <span aria-hidden="true">&ndash;</span>
        <span class="kx-vh">{props.empty ?? 'Not rated'}</span>
      </span>
    );
  }
  return (
    <span class="kx-figure">
      <span class="kx-vh">{props.label ?? 'Rating'} </span>
      {props.value}
    </span>
  );
}

export function RowEndIcon(props: { icon: IconName; label?: string }) {
  return (
    <span class="kx-row__end">
      <Icon name={props.icon} />
      {props.label && <span class="kx-vh">{props.label}</span>}
    </span>
  );
}

export function Tag(props: { children?: Child; strong?: boolean }) {
  return <span class={props.strong ? 'kx-tag kx-tag--strong' : 'kx-tag'}>{props.children}</span>;
}

export function Row(props: { href?: string; title: Child; sub?: Child; end?: Child; destructive?: boolean }) {
  const inner = (
    <>
      <span class="kx-row__main">
        <span class="kx-row__title">{props.title}</span>
        {props.sub && <span class="kx-row__sub">{props.sub}</span>}
      </span>
      {props.end}
    </>
  );
  const cls = props.destructive ? 'kx-row kx-row--destructive' : 'kx-row';
  return (
    <li>
      {props.href ? (
        <a class={cls} href={props.href}>
          {inner}
        </a>
      ) : (
        <div class={cls}>{inner}</div>
      )}
    </li>
  );
}

export function Facts(props: { rows: [string, Child][] }) {
  const rows = props.rows.filter(([, v]) => v !== null && v !== undefined && v !== '');
  if (rows.length === 0) return null;
  return (
    <dl class="kx-card kx-facts">
      {rows.map(([k, v]) => (
        <div class="kx-facts__row">
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

// ---------- messages ----------
export function Banner(props: {
  kind?: 'note' | 'warning' | 'error' | 'success';
  children?: Child;
  id?: string;
}) {
  const kind = props.kind ?? 'note';
  const cls = kind === 'note' ? 'kx-banner' : `kx-banner kx-banner--${kind}`;
  const icon: IconName = kind === 'note' ? 'info' : kind === 'success' ? 'check' : 'warning';
  const role = kind === 'error' ? 'alert' : kind === 'success' ? 'status' : undefined;
  return (
    <div class={cls} role={role} id={props.id} tabindex={kind === 'error' ? -1 : undefined}>
      <Icon name={icon} />
      <p class="kx-banner__text">{props.children}</p>
    </div>
  );
}

/** `saved` is the address of what was just saved; its row on the page is lit while the toast shows. */
export function Toast(props: { children?: Child; saved?: string | undefined }) {
  return (
    <div class="kx-toast" role="status" data-saved={props.saved}>
      <Icon name="check" />
      {props.children}
    </div>
  );
}

export function EmptyLine(props: { children?: Child }) {
  return (
    <div class="kx-card kx-card--pad">
      <p class="kx-empty__line">{props.children}</p>
    </div>
  );
}

/** A main screen with nothing in it yet: the blank label and one button. */
export function BlankLabel(props: { caps: string; line: string; help: string; action?: Child }) {
  return (
    <div class="kx-empty">
      <div class="kx-label kx-label--blank">
        <div class="kx-label__frame">
          <p class="kx-label__roaster">{props.caps}</p>
          <span class="kx-label__rule" aria-hidden="true">
            <i />
          </span>
          <p class="kx-label__name">{props.line}</p>
          <p class="kx-label__notes">{props.help}</p>
        </div>
      </div>
      {props.action}
    </div>
  );
}

export function ButtonLink(props: {
  href: string;
  children?: Child;
  variant?: 'primary' | 'secondary' | 'ghost';
  icon?: IconName;
  block?: boolean;
  /** Opens this sheet; without scripts, the link leads to a page with the same choices. */
  sheet?: string;
}) {
  const cls = `kx-btn kx-btn--${props.variant ?? 'secondary'}${props.block === false ? '' : ' kx-btn--block'}`;
  return (
    <a class={cls} href={props.href} data-sheet-open={props.sheet}>
      {props.icon && <Icon name={props.icon} />}
      {props.children}
    </a>
  );
}

// ---------- sheets ----------
/** `now` opens it as the page arrives (public/app.js). */
export function Sheet(props: {
  id: string;
  title?: string;
  label?: string;
  text?: Child;
  now?: boolean;
  children?: Child;
}) {
  const titleId = `${props.id}-title`;
  const textId = `${props.id}-text`;
  return (
    <dialog
      class="kx-sheet"
      id={props.id}
      aria-labelledby={props.title ? titleId : undefined}
      aria-label={props.title ? undefined : props.label}
      aria-describedby={props.text ? textId : undefined}
      data-sheet-now={props.now ? '' : undefined}
    >
      <div class="kx-sheet__body">
        {props.title && (
          <p class="kx-sheet__title" id={titleId}>
            {props.title}
          </p>
        )}
        {props.text && (
          <p class="kx-sheet__text" id={textId}>
            {props.text}
          </p>
        )}
        {props.children}
      </div>
    </dialog>
  );
}

export function SheetCancel(props: { label?: string }) {
  return (
    <button class="kx-btn kx-btn--ghost kx-btn--block" type="button" data-sheet-close>
      {props.label ?? 'Cancel'}
    </button>
  );
}

export function SheetRow(props: {
  href: string;
  title: Child;
  sub?: Child;
  icon: IconName;
  destructive?: boolean;
}) {
  return (
    <a class={props.destructive ? 'kx-row kx-row--destructive' : 'kx-row'} href={props.href}>
      <span class="kx-row__main">
        <span class="kx-row__title">{props.title}</span>
        {props.sub && <span class="kx-row__sub">{props.sub}</span>}
      </span>
      <span class="kx-row__end">
        <Icon name={props.icon} />
      </span>
    </a>
  );
}

/** A Question sheet that deletes: posts to `action`, with the way out beside it. */
export function DeleteSheet(props: {
  id: string;
  title: string;
  text: Child;
  action: string;
  confirm: string;
  keep: string;
}) {
  return (
    <Sheet id={props.id} title={props.title} text={props.text}>
      <form method="post" action={props.action} class="kx-stack kx-stack--sm">
        <button class="kx-btn kx-btn--destructive kx-btn--block" type="submit">
          {props.confirm}
        </button>
        <button class="kx-btn kx-btn--secondary kx-btn--block" type="button" data-sheet-close>
          {props.keep}
        </button>
      </form>
    </Sheet>
  );
}

/** Photo thumbnails (design/components/27-photo-thumbnail.md): a strip of links. */
export function PhotoStrip(props: { shas: string[]; alt: string }) {
  if (props.shas.length === 0) return null;
  return (
    <ul class="kx-thumbs" aria-label="Photos">
      {props.shas.map((sha, i) => (
        <li>
          <a class="kx-thumb" href={`/photos/${sha}.jpg`}>
            <img src={`/photos/${sha}-thumb.jpg`} alt={`${props.alt}, ${i + 1} of ${props.shas.length}`} />
          </a>
        </li>
      ))}
    </ul>
  );
}
