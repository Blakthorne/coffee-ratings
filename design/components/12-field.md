---
name: Field
purpose: A label, a control, and the hint or error that belongs to it.
variants: [stacked, row, text input, textarea]
states: [default, hover, focus, disabled, read-only, error]
sizes: [md]
tokens:
  label: color.text.secondary
  row-label: color.text.primary
  hint: color.text.subtle
  error: color.feedback.error
  well: color.surface.sunken
  edge: color.border.control
  edge-hover: color.border.strong
  value: color.text.primary
  placeholder: color.text.subtle
  disabled-fill: color.surface.subtle
  disabled-text: color.text.disabled
  radius: radius.control
  height: size.control-md
  row-height: size.row-min
  text-size: font-size.body
relationships:
  - "Wraps every other form control: Stepper, Picker, Choice tiles, Flavor chips, Photo input."
  - "Rows are grouped on a card by Grouped rows."
donts:
  - "Never use a placeholder as the label. It disappears as soon as you type."
  - "Never show an error by color alone. The message has an icon and words."
  - "Never let a hint or error push its control sideways. Messages sit on a row below."
  - "Never set input text below 16px. iOS zooms the page on focus."
  - "Never show a disabled control where the control could be left out. A screen shows only what this cup needs."
---
## Use When
Every control in a form sits in a field, so that its label, hint and error are always in the same place.

- **Stacked**: the label above the control. For text, notes, and anything that needs the full width.
- **Row**: the label on the left, the control on the right. For short values such as a stepper or a switch.

## Anatomy
- **Label** (required). Says what the value is, in a word or two.
- **Control**. A text input (`kx-input`), a textarea (`kx-textarea`), or any other form control.
- **Hint** (optional). One short line of help under the control.
- **Error**. A warning icon and one friendly sentence saying what is needed, under the hint.

A group of tiles or chips is labelled by a `span` with the same class, joined to the group with `aria-labelledby`.

## Behavior
- Inputs are wells: `surface.sunken` with a `border.control` edge, the same on page and card.
- The edge brightens on hover. An error doubles the edge inward, so nothing shifts.
- A password is hidden as it is typed. A form that comes back never brings it along.
- A textarea grows with what is written, where the browser supports it.
- A row is at least `size.row-min` tall. Its hint and error take a full row below, so a message never moves the control.
- Each input asks for the right phone keyboard with `inputmode`, and turns off autocorrect for names.

## Accessibility
- The label is a real `label` joined by `for`. Hint and error are joined with `aria-describedby`.
- An invalid control has `aria-invalid="true"`.
- A read-only value has no well, so it does not look editable.
- The focus ring is the shared one: 2px crema, 2px clear of the control.

```html render
<div class="kx-demo kx-demo--phone">
  <p class="kx-demo__note">Stacked</p>
  <div class="kx-stack">
    <div class="kx-field">
      <label class="kx-field__label" for="ex-field-name">Coffee name</label>
      <input class="kx-input" id="ex-field-name" type="text" value="Kiamabara AA" autocomplete="off" autocapitalize="words">
    </div>
    <div class="kx-field">
      <label class="kx-field__label" for="ex-field-producer">Producer</label>
      <input class="kx-input" id="ex-field-producer" type="text" placeholder="Optional" autocomplete="off" aria-describedby="ex-field-producer-hint">
      <span class="kx-field__hint" id="ex-field-producer-hint">The farm, washing station or co-op on the bag.</span>
    </div>
    <div class="kx-field">
      <label class="kx-field__label" for="ex-field-notes">Notes</label>
      <textarea class="kx-textarea" id="ex-field-notes" rows="3">Blackcurrant up front, then a long sweet finish.</textarea>
    </div>
  </div>
</div>
```

```html render
<div class="kx-demo kx-demo--phone">
  <p class="kx-demo__note">Error, disabled, read-only</p>
  <div class="kx-stack">
    <div class="kx-field">
      <label class="kx-field__label" for="ex-field-err">Coffee name</label>
      <input class="kx-input" id="ex-field-err" type="text" value="" aria-invalid="true" aria-describedby="ex-field-err-msg">
      <span class="kx-field__error" id="ex-field-err-msg"><span class="kx-icon kx-icon--sm kx-icon--warning" aria-hidden="true"></span>This one needs a name before it can be saved.</span>
    </div>
    <div class="kx-field">
      <label class="kx-field__label" for="ex-field-dis">Region</label>
      <input class="kx-input" id="ex-field-dis" type="text" value="Nyeri" disabled>
    </div>
    <div class="kx-field">
      <label class="kx-field__label" for="ex-field-ro">Roaster</label>
      <input class="kx-input" id="ex-field-ro" type="text" value="Northbound Coffee" readonly>
    </div>
  </div>
</div>
```

```html render
<div class="kx-demo kx-demo--card kx-demo--phone">
  <p class="kx-demo__note">Row, on a card</p>
  <div class="kx-field kx-field--row">
    <label class="kx-field__label" for="ex-field-size">Bag size<small>In grams</small></label>
    <input class="kx-input" id="ex-field-size" type="text" inputmode="numeric" value="250" size="6" autocomplete="off">
  </div>
  <div class="kx-field kx-field--row">
    <label class="kx-field__label" for="ex-field-price">Price<small>For the whole bag</small></label>
    <input class="kx-input" id="ex-field-price" type="text" inputmode="decimal" value="21,5o" size="6" autocomplete="off" aria-describedby="ex-field-price-err" aria-invalid="true">
    <span class="kx-field__error" id="ex-field-price-err"><span class="kx-icon kx-icon--sm kx-icon--warning" aria-hidden="true"></span>That doesn't look like a price. Try something like 21.50.</span>
  </div>
</div>
```
