---
name: Picker
purpose: Chooses one item from a list too long to lay out as tiles.
variants: [select, row]
states: [default, hover, focus, pressed, disabled, error]
sizes: [md]
tokens:
  well: color.surface.sunken
  edge: color.border.control
  edge-hover: color.border.strong
  value: color.text.primary
  row-value: color.text.secondary
  caret: color.text.subtle
  hover-wash: color.action.hover-wash
  pressed-wash: color.action.pressed-wash
  error-edge: color.feedback.error
  radius: radius.control
  height: size.control-md
  row-height: size.row-min
relationships:
  - "The select form sits in a Field, stacked or in a row."
  - "The row form opens a Bottom sheet or a page that lists the choices."
  - "Use Choice tiles instead when there are six options or fewer."
donts:
  - "Never build a custom dropdown. The phone's own picker is faster and already accessible."
  - "Never use a picker for two or three options. Show them as Choice tiles."
  - "Never start a select on a blank option unless leaving it blank is allowed."
---
## Use When
- **Select**: a short list of plain names, such as brewer, grinder, milk or process. It opens the phone's own picker.
- **Row**: a choice that needs more than a name to recognize, such as which coffee or which bag. The row shows the current choice and opens a list.

## Anatomy
- **Select**: a native `select` styled as a well, with a `down` icon at the right.
- **Row**: a full-width button with a label on the left, and the current value with a `next` icon on the right.

## Behavior
- A select is as wide as its field. In a row field it is as wide as its longest option.
- A select stacks, label above, when the fields around it are stacked text fields. It sits in a row only among other rows, such as steppers and switches.
- **Other, with a name.** When a list has an Other (or "Something else") choice and nothing on the list fits, picking it opens a stacked text field right under the select to type what it is: "Which process?", "Which drink?", "Which milk?". The name is kept and shown wherever "Other" would have been. Leaving it empty is fine.
- A long value in a row is cut with an ellipsis; the label never is.
- The row is `size.row-min` tall and takes the hover and pressed washes across its whole width.

## Accessibility
- The select is a real `select` with a `label`. Its keyboard and screen-reader behavior is the browser's own.
- The row is a `button` (or an `a` when it leads to a page). Its name reads as label then value: "Coffee, Kiamabara AA".
- The icons are decoration and hidden from assistive technology.

```html render
<div class="kx-demo kx-demo--phone">
  <p class="kx-demo__note">Select</p>
  <div class="kx-stack">
    <div class="kx-field">
      <label class="kx-field__label" for="ex-pick-brewer">Brewer</label>
      <span class="kx-select">
        <select class="kx-select__control" id="ex-pick-brewer" name="brewer">
          <option>V60 02</option>
          <option>Kalita Wave 185</option>
          <option>AeroPress</option>
          <option>French press</option>
          <option>Espresso machine</option>
        </select>
        <span class="kx-icon kx-icon--down" aria-hidden="true"></span>
      </span>
    </div>
    <div class="kx-field kx-field--row">
      <label class="kx-field__label" for="ex-pick-milk">Milk</label>
      <span class="kx-select">
        <select class="kx-select__control" id="ex-pick-milk" name="milk">
          <option>None</option>
          <option>Whole</option>
          <option selected>Oat</option>
          <option>Almond</option>
        </select>
        <span class="kx-icon kx-icon--down" aria-hidden="true"></span>
      </span>
    </div>
    <div class="kx-field">
      <label class="kx-field__label" for="ex-pick-off">Grinder</label>
      <span class="kx-select">
        <select class="kx-select__control" id="ex-pick-off" name="grinder_off" disabled>
          <option>None added yet</option>
        </select>
        <span class="kx-icon kx-icon--down" aria-hidden="true"></span>
      </span>
    </div>
  </div>
</div>
```

```html render
<div class="kx-demo kx-demo--card kx-demo--phone">
  <p class="kx-demo__note">Row</p>
  <button class="kx-picker" type="button">
    <span class="kx-picker__label">Coffee</span>
    <span class="kx-picker__value"><span>Kiamabara AA</span><span class="kx-icon kx-icon--next" aria-hidden="true"></span></span>
  </button>
  <button class="kx-picker" type="button">
    <span class="kx-picker__label">Bag</span>
    <span class="kx-picker__value"><span>Roasted Nov 24, opened Dec 1, 250 g from Northbound Coffee</span><span class="kx-icon kx-icon--next" aria-hidden="true"></span></span>
  </button>
  <button class="kx-picker" type="button" disabled>
    <span class="kx-picker__label">Recipe</span>
    <span class="kx-picker__value"><span>None saved yet</span><span class="kx-icon kx-icon--next" aria-hidden="true"></span></span>
  </button>
</div>
```


```html render
<div class="kx-demo kx-demo--phone">
  <p class="kx-demo__note">Other, with a name</p>
  <div class="kx-card kx-rows">
    <div class="kx-field">
      <label class="kx-field__label" for="ex-pick-country">Country</label>
      <span class="kx-select"><select class="kx-select__control" id="ex-pick-country" name="ex-pick-country"><option>Not sure</option><option selected>Colombia</option><option>Ethiopia</option><option>Kenya</option></select><span class="kx-icon kx-icon--down" aria-hidden="true"></span></span>
    </div>
    <div class="kx-field">
      <label class="kx-field__label" for="ex-pick-process">Process</label>
      <span class="kx-select"><select class="kx-select__control" id="ex-pick-process" name="ex-pick-process"><option>Not sure</option><option>Washed</option><option>Natural</option><option>Honey</option><option selected>Other</option></select><span class="kx-icon kx-icon--down" aria-hidden="true"></span></span>
    </div>
    <div class="kx-field">
      <label class="kx-field__label" for="ex-pick-process-other">Which process?</label>
      <input class="kx-input" id="ex-pick-process-other" name="ex-pick-process-other" value="Lactic" placeholder="Lactic, double fermented" autocapitalize="words" autocorrect="off" spellcheck="false" autocomplete="off">
    </div>
  </div>
</div>
```
