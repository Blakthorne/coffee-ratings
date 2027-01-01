// Form controls in the spec's markup (design/components/12-19). Every control takes the
// form's current values and errors, so a form that comes back to be fixed shows exactly
// what was entered, with one friendly sentence under each field that needs a look.
import type { Child } from 'hono/jsx';
import { Icon } from './kit.tsx';

export type Values = Record<string, string | string[] | undefined>;
export type Errors = Record<string, string | undefined>;
export type FormState = { values: Values; errors: Errors };

export const emptyForm = (values: Values = {}): FormState => ({ values, errors: {} });

export function one(values: Values, name: string): string {
  const v = values[name];
  return Array.isArray(v) ? (v[0] ?? '') : (v ?? '');
}

export function many(values: Values, name: string): string[] {
  const v = values[name];
  if (v === undefined) return [];
  return Array.isArray(v) ? v : [v];
}

const fid = (name: string) => `f-${name}`;

function describedBy(name: string, hint: unknown, error: unknown): string | undefined {
  const ids = [hint ? `${fid(name)}-hint` : '', error ? `${fid(name)}-error` : ''].filter(Boolean);
  return ids.length ? ids.join(' ') : undefined;
}

export function FieldError(props: { name: string; error?: string | undefined }) {
  if (!props.error) return null;
  return (
    <span class="kx-field__error" id={`${fid(props.name)}-error`}>
      <Icon name="warning" size="sm" />
      {props.error}
    </span>
  );
}

function Hint(props: { name: string; hint?: Child }) {
  if (!props.hint) return null;
  return (
    <span class="kx-field__hint" id={`${fid(props.name)}-hint`}>
      {props.hint}
    </span>
  );
}

type Common = {
  form: FormState;
  name: string;
  label: string;
  hint?: Child;
  small?: string;
  srSuffix?: string;
  row?: boolean;
};

function Label(props: {
  name: string;
  label: string;
  small?: string | undefined;
  srSuffix?: string | undefined;
}) {
  return (
    <label class="kx-field__label" for={fid(props.name)}>
      {props.label}
      {props.srSuffix && <span class="kx-vh">{props.srSuffix}</span>}
      {props.small && <small>{props.small}</small>}
    </label>
  );
}

export function TextField(
  props: Common & {
    /** What was typed as a password is never sent back to the page. */
    type?: 'text' | 'url' | 'date' | 'time' | 'email' | 'search' | 'password';
    inputmode?: 'text' | 'decimal' | 'numeric' | 'url' | 'email';
    placeholder?: string;
    words?: boolean;
    autocomplete?: string;
    list?: string;
    size?: number;
    maxlength?: number;
    autofocus?: boolean;
    /** "name=value": the field shows only while that choice is made (public/app.js). */
    showIf?: string;
  },
) {
  const error = props.form.errors[props.name];
  const [showName = '', showValue] = props.showIf?.split('=') ?? [];
  return (
    <div
      class={props.row ? 'kx-field kx-field--row' : 'kx-field'}
      data-show-if={props.showIf}
      hidden={props.showIf ? one(props.form.values, showName) !== showValue : undefined}
    >
      <Label name={props.name} label={props.label} small={props.small} srSuffix={props.srSuffix} />
      <input
        class="kx-input"
        id={fid(props.name)}
        name={props.name}
        type={props.type ?? 'text'}
        value={props.type === 'password' ? undefined : one(props.form.values, props.name)}
        inputmode={props.inputmode}
        placeholder={props.placeholder}
        autocomplete={props.autocomplete ?? 'off'}
        autocapitalize={props.words ? 'words' : undefined}
        autocorrect={props.words ? 'off' : undefined}
        spellcheck={props.words ? false : undefined}
        list={props.list}
        size={props.size}
        maxlength={props.maxlength}
        autofocus={props.autofocus}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={describedBy(props.name, props.hint, error)}
      />
      <Hint name={props.name} hint={props.hint} />
      <FieldError name={props.name} error={error} />
    </div>
  );
}

/**
 * The name typed for Other, directly under a list that has it (a process, a drink, a
 * milk). Stacked, and shown only while the list is on Other. Sends `<list>_other`.
 */
export function OtherField(props: { form: FormState; list: string; label: string; placeholder: string }) {
  return (
    <TextField
      form={props.form}
      name={`${props.list}_other`}
      label={props.label}
      placeholder={props.placeholder}
      words
      maxlength={80}
      showIf={`${props.list}=other`}
    />
  );
}

export function TextArea(props: Common & { placeholder?: string; rows?: number; maxlength?: number }) {
  const error = props.form.errors[props.name];
  return (
    <div class="kx-field">
      <Label name={props.name} label={props.label} small={props.small} />
      <textarea
        class="kx-textarea"
        id={fid(props.name)}
        name={props.name}
        rows={props.rows ?? 3}
        placeholder={props.placeholder}
        maxlength={props.maxlength}
        autocapitalize="sentences"
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={describedBy(props.name, props.hint, error)}
      >
        {one(props.form.values, props.name)}
      </textarea>
      <Hint name={props.name} hint={props.hint} />
      <FieldError name={props.name} error={error} />
    </div>
  );
}

/** The − / + stepper in a row field. `attrs` are the data-* settings the browser's script reads. */
export function StepperField(
  props: Common & {
    attrs: Record<string, string>;
    unit?: string;
    less: string;
    more: string;
    inputmode?: 'decimal' | 'numeric';
  },
) {
  const error = props.form.errors[props.name];
  return (
    <div class="kx-field kx-field--row">
      <Label name={props.name} label={props.label} small={props.small} srSuffix={props.srSuffix} />
      <div class="kx-stepper" {...props.attrs}>
        <button class="kx-stepper__btn" type="button" data-step-dir="-1" aria-label={props.less}>
          <Icon name="less" />
        </button>
        <label class="kx-stepper__value">
          <input
            class="kx-stepper__input"
            id={fid(props.name)}
            name={props.name}
            value={one(props.form.values, props.name)}
            inputmode={props.inputmode ?? 'decimal'}
            autocomplete="off"
            aria-invalid={error ? 'true' : undefined}
            aria-describedby={describedBy(props.name, props.hint, error)}
          />
          {props.unit && (
            <span class="kx-stepper__unit" aria-hidden="true">
              {props.unit}
            </span>
          )}
        </label>
        <button class="kx-stepper__btn" type="button" data-step-dir="1" aria-label={props.more}>
          <Icon name="add" />
        </button>
      </div>
      <Hint name={props.name} hint={props.hint} />
      <FieldError name={props.name} error={error} />
    </div>
  );
}

export type Option = { value: string; label: string };

export function SelectField(
  props: Common & { options: Option[]; blank?: string; disabled?: boolean; reload?: boolean },
) {
  const error = props.form.errors[props.name];
  const current = one(props.form.values, props.name);
  return (
    <div class={props.row ? 'kx-field kx-field--row' : 'kx-field'}>
      <Label name={props.name} label={props.label} small={props.small} />
      <span class="kx-select">
        <select
          class="kx-select__control"
          id={fid(props.name)}
          name={props.name}
          disabled={props.disabled}
          data-reload-param={props.reload ? '' : undefined}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={describedBy(props.name, props.hint, error)}
        >
          {props.blank !== undefined && (
            <option value="" selected={current === ''}>
              {props.blank}
            </option>
          )}
          {props.options.map((o) => (
            <option value={o.value} selected={o.value === current}>
              {o.label}
            </option>
          ))}
        </select>
        <Icon name="down" />
      </span>
      <Hint name={props.name} hint={props.hint} />
      <FieldError name={props.name} error={error} />
    </div>
  );
}

export function Switch(props: { form: FormState; name: string; label: string; small?: string }) {
  const v = one(props.form.values, props.name);
  return (
    <label class="kx-switch">
      <span class="kx-switch__label">
        {props.label}
        {props.small && <small>{props.small}</small>}
      </span>
      {/* The switch attribute makes it a real switch to Safari, which gives one the system's
          own tick under the thumb. Everywhere else it is the checkbox it always was. */}
      <input
        type="checkbox"
        // biome-ignore lint/a11y/useAriaPropsForRole: a native checkbox reports its own checked state
        role="switch"
        switch
        name={props.name}
        value="1"
        checked={v === '1' || v === 'on'}
      />
      <span class="kx-switch__track" aria-hidden="true" />
    </label>
  );
}

/**
 * The switch that shows what is typed in a password field. It takes effect at once and is
 * never sent. Hidden until public/app.js finds it, since without scripts it could do nothing.
 */
export function ShowPassword(props: { field: string }) {
  return (
    <label class="kx-switch" data-show-password={fid(props.field)} hidden>
      <span class="kx-switch__label">Show password</span>
      <input
        type="checkbox"
        // biome-ignore lint/a11y/useAriaPropsForRole: a native checkbox reports its own checked state
        role="switch"
        switch
      />
      <span class="kx-switch__track" aria-hidden="true" />
    </label>
  );
}

/** A row of choice tiles: one answer from a few. `clearable` lets the answer be taken back. */
export function Tiles(props: {
  form: FormState;
  name: string;
  label: string;
  options: Option[];
  clearable?: boolean;
}) {
  const current = one(props.form.values, props.name);
  const labelId = `${fid(props.name)}-label`;
  const error = props.form.errors[props.name];
  return (
    <div class="kx-field">
      <span class="kx-field__label" id={labelId}>
        {props.label}
      </span>
      <div
        class="kx-tiles"
        role="radiogroup"
        aria-labelledby={labelId}
        data-clearable={props.clearable ? '' : undefined}
      >
        {props.options.map((o) => (
          <label class="kx-tile">
            <input type="radio" name={props.name} value={o.value} checked={o.value === current} />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
      <FieldError name={props.name} error={error} />
    </div>
  );
}

/** Flavor chips: any number of answers. */
export function Chips(props: {
  form: FormState;
  name: string;
  label: string;
  options: Option[];
  hint?: Child;
}) {
  const chosen = new Set(many(props.form.values, props.name));
  const labelId = `${fid(props.name)}-label`;
  return (
    <div class="kx-field">
      <span class="kx-field__label" id={labelId}>
        {props.label}
      </span>
      {/* biome-ignore lint/a11y/useSemanticElements: the spec's chip group is a div with role group */}
      <div class="kx-chips" role="group" aria-labelledby={labelId}>
        {props.options.map((o) => (
          <label class="kx-chip">
            <input type="checkbox" name={props.name} value={o.value} checked={chosen.has(o.value)} />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
      <Hint name={props.name} hint={props.hint} />
    </div>
  );
}

/** The rating: ten number tiles and a half. Sends `rating` (1–10) and `rating_half`. */
export function RatingInput(props: { form: FormState; label?: string }) {
  const whole = one(props.form.values, 'rating');
  const half = one(props.form.values, 'rating_half') === '1';
  const error = props.form.errors.rating;
  const labelId = 'f-rating-label';
  return (
    // biome-ignore lint/a11y/useSemanticElements: the spec's rating is a div with role group
    <div class="kx-rating" role="group" aria-labelledby={labelId}>
      <div class="kx-rating__head">
        <span class="kx-rating__label" id={labelId}>
          {props.label ?? 'Rating'}
        </span>
        <span class="kx-rating__value" aria-hidden="true" data-empty={whole ? undefined : ''}>
          {whole ? `${whole}.${half ? '5' : '0'}` : '–'}
        </span>
      </div>
      <div class="kx-rating__keys">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'].map((n) => (
          <label class="kx-tile">
            <input type="radio" name="rating" value={n} checked={n === whole} />
            <span>{n}</span>
          </label>
        ))}
      </div>
      <div class="kx-rating__foot">
        <label class="kx-tile kx-rating__half">
          <input
            type="checkbox"
            name="rating_half"
            value="1"
            checked={half}
            disabled={!whole || whole === '10'}
          />
          <span>+ ½</span>
        </label>
        <button class="kx-btn kx-btn--ghost" type="button" data-rating-clear hidden={!whole}>
          Clear
        </button>
      </div>
      <FieldError name="rating" error={error} />
    </div>
  );
}

/** A picker row that opens a chooser sheet, with the hidden field it writes to. */
export function PickerField(props: {
  form: FormState;
  name: string;
  label: string;
  options: Option[];
  sheetTitle?: string;
  /** Choosing reloads the page with the new value, for choices that change the form's rows. */
  reload?: boolean;
}) {
  const current = one(props.form.values, props.name);
  const chosen = props.options.find((o) => o.value === current);
  const sheetId = `${fid(props.name)}-sheet`;
  const error = props.form.errors[props.name];
  return (
    <>
      <button
        class="kx-picker"
        type="button"
        data-sheet-open={sheetId}
        aria-invalid={error ? 'true' : undefined}
      >
        <span class="kx-picker__label">{props.label}</span>
        <span class="kx-picker__value">
          <span data-picker-text>{chosen?.label ?? 'Choose one'}</span>
          <Icon name="next" />
        </span>
      </button>
      <input
        type="hidden"
        name={props.name}
        value={current}
        data-picker-input={sheetId}
        data-reload-param={props.reload ? '' : undefined}
      />
      {error && (
        <div class="kx-field">
          <FieldError name={props.name} error={error} />
        </div>
      )}
      <dialog class="kx-sheet" id={sheetId} aria-labelledby={`${sheetId}-title`}>
        <div class="kx-sheet__body">
          <p class="kx-sheet__title" id={`${sheetId}-title`}>
            {props.sheetTitle ?? props.label}
          </p>
          <div class="kx-sheet__rows" role="radiogroup" aria-labelledby={`${sheetId}-title`}>
            {props.options.map((o) => (
              <label class="kx-option">
                <input
                  type="radio"
                  name={`${props.name}__choice`}
                  value={o.value}
                  checked={o.value === current}
                />
                <span class="kx-option__label">{o.label}</span>
                <Icon name="check" />
              </label>
            ))}
          </div>
          <button class="kx-btn kx-btn--ghost kx-btn--block" type="button" data-sheet-close>
            Cancel
          </button>
        </div>
      </dialog>
    </>
  );
}

/** A form that posts through htmx, so a lost connection leaves it on screen, filled in. */
export function PostForm(props: {
  action: string;
  class?: string;
  children?: Child;
  multipart?: boolean;
  id?: string;
}) {
  return (
    <form
      method="post"
      action={props.action}
      class={props.class}
      id={props.id}
      enctype={props.multipart ? 'multipart/form-data' : undefined}
      hx-post={props.action}
      hx-target="body"
      hx-swap="innerHTML show:window:top"
      hx-encoding={props.multipart ? 'multipart/form-data' : undefined}
      novalidate
    >
      {props.children}
    </form>
  );
}

/** `namesFriend` keeps the label in step with the friend chosen: "Send to Sam" (public/app.js). */
export function SaveBar(props: { label: string; namesFriend?: boolean | undefined }) {
  return (
    <div class="kx-savebar">
      <button
        class="kx-btn kx-btn--primary kx-btn--lg kx-btn--block"
        type="submit"
        data-names-friend={props.namesFriend ? '' : undefined}
      >
        {props.label}
      </button>
    </div>
  );
}

/** "Two things need a quick look" — the banner at the top of a form that came back. */
export function ErrorSummary(props: { form: FormState; what: string; done?: 'saved' | 'sent' }) {
  const n = Object.values(props.form.errors).filter(Boolean).length;
  if (n === 0) return null;
  const words = ['', 'One thing needs', 'Two things need', 'Three things need', 'Four things need'];
  const lead = words[n] ?? `${n} things need`;
  return (
    <div class="kx-banner kx-banner--error" role="alert" id="form-problems" tabindex={-1}>
      <Icon name="warning" />
      <p class="kx-banner__text">
        {lead} a quick look before {props.what} can be {props.done ?? 'saved'}.
      </p>
    </div>
  );
}

/**
 * Pictures and nothing else, or Chrome on Android pays `capture` no heed. Naming the kinds
 * makes an iPhone convert its own before sending.
 */
const PHOTO_TYPES = 'image/jpeg,image/png,image/webp';

/**
 * Photo input (design/components/19-photo-input.md). Each photo is uploaded as soon as it
 * is chosen (public/app.js); the list sends the hashes of the photos to keep, in order.
 * It sits under a group titled Photos, so, as in the spec's cup form, the list's name is
 * not shown a second time.
 *
 * Two tiles on a phone: one opens the camera, the other the photo library. Left to itself,
 * Chrome on Android offers only the library. A computer has no camera to open, so there
 * the style sheet shows one tile, named Add.
 */
export function PhotoInput(props: { form: FormState; label?: string; alt: string }) {
  const shas = many(props.form.values, 'photo');
  const error = props.form.errors.photo;
  return (
    <div class="kx-field">
      <ul
        class="kx-photos"
        aria-label={props.label ?? 'Photos'}
        aria-describedby={error ? 'f-photo-error' : undefined}
        data-photo-alt={props.alt}
      >
        {shas.map((sha, i) => (
          <li class="kx-photo">
            <img src={`/photos/${sha}-thumb.jpg`} alt={`${props.alt}, ${i + 1} of ${shas.length}`} />
            <button class="kx-photo__remove" type="button" aria-label={`Remove photo ${i + 1}`}>
              <Icon name="close" size="sm" />
            </button>
            <input type="hidden" name="photo" value={sha} />
          </li>
        ))}
        <li class="kx-photos__touch">
          <label class="kx-photo-add">
            <input type="file" accept={PHOTO_TYPES} capture="environment" data-photo-upload />
            <Icon name="camera" />
            <span>Take photo</span>
          </label>
        </li>
        <li>
          <label class="kx-photo-add">
            <input type="file" accept={PHOTO_TYPES} multiple data-photo-upload />
            <span class="kx-photos__touch">
              <Icon name="image" />
              <span>Choose</span>
            </span>
            <span class="kx-photos__mouse">
              <Icon name="camera" />
              <span>Add</span>
            </span>
          </label>
        </li>
      </ul>
      <FieldError name="photo" error={error} />
    </div>
  );
}
