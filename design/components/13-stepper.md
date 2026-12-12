---
name: Stepper
purpose: Nudges a recipe number down or up, or lets you type it.
variants: [number, time, dotted]
states: [default, hover, focus, pressed, at limit, disabled, error]
sizes: [md]
tokens:
  well: color.surface.sunken
  edge: color.border.control
  value: color.text.primary
  unit: color.text.subtle
  hover-wash: color.action.hover-wash
  pressed-wash: color.action.pressed-wash
  at-limit: color.text.disabled
  error-edge: color.feedback.error
  radius: radius.control
  button-size: size.control-md
  value-size: font-size.value
  unit-size: font-size.small
relationships:
  - "Sits on the right of a row Field."
  - "Uses the less and add Icons."
donts:
  - "Never use a stepper for a value with no natural step, such as a price."
  - "Never show the unit inside the field. It sits beside the number, outside the text."
  - "Never use the browser's number input. Its spinners are tiny and it cannot hold 2:45 or 0.8.1."
  - "Never hide the last value. A stepper is always prefilled when a previous cup exists."
---
## Use When
For every number in a recipe: dose, water, yield, time, temperature, grind. Most cups repeat the last one with a small change, and a nudge is faster than typing.

Also for a bag's verdict on the cup form ("The bag, verdict so far"): it is given once and then nudged by half a point as the bag goes on, which is what a stepper is for.

Each step gives a tick under the thumb where the phone allows one. See Motion, "A tick under the thumb".

## Anatomy
A well holding three parts in a row: a **minus** button, the **value** (a text field with its unit beside it), and a **plus** button. Each button is `size.control-md` square. The value area is a `label` around the field, so a tap anywhere on it lands in the field.

## Behavior
- **Number** (`data-format="number"`): `data-step` sets the step and the decimals shown. A step of `0.1` shows `18.0`; a step of `5` shows `290`.
- **Time** (`data-format="time"`): shown as `2:45`. Typed without a colon, the last two digits are seconds, so `245` is 2:45 and `28` is 0:28.
- **Dotted** (`data-format="dotted"`): a grinder's own notation. `data-bases="10,10"` makes `0.9.9` step to `1.0.0`.
- A step lands on the next multiple, so 2:43 goes up to 2:45.
- `data-min` and `data-max` stop the buttons. Typing is never blocked; the server checks the value.
- Tapping the number selects it for typing. Leaving the field rewrites it in standard form (`18` becomes `18.0`).
- The field is as wide as its number, so the unit always sits right beside it.
- There is no press-and-hold repeat. For a big change, type.

## Accessibility
- The field has a real label. The unit is spoken as part of the label, not as a separate word.
- The buttons are named for their effect: "Less dose", "More dose".
- Arrow up and arrow down step the value from the keyboard.
- A button at its limit stays focusable and is marked `aria-disabled`, so focus is never thrown away.
- Focusing the field rings the whole stepper.

```html render
<div class="kx-demo kx-demo--card kx-demo--phone">
  <p class="kx-demo__note">The three formats</p>
  <div class="kx-field kx-field--row">
    <label class="kx-field__label" for="ex-step-dose">Dose<span class="kx-vh">, grams</span></label>
    <div class="kx-stepper" data-format="number" data-step="0.1" data-min="0.1" data-max="99.9" data-default="15.0">
      <button class="kx-stepper__btn" type="button" data-step-dir="-1" aria-label="Less dose"><span class="kx-icon kx-icon--less" aria-hidden="true"></span></button>
      <label class="kx-stepper__value"><input class="kx-stepper__input" id="ex-step-dose" name="dose" value="18.0" inputmode="decimal" autocomplete="off"><span class="kx-stepper__unit" aria-hidden="true">g</span></label>
      <button class="kx-stepper__btn" type="button" data-step-dir="1" aria-label="More dose"><span class="kx-icon kx-icon--add" aria-hidden="true"></span></button>
    </div>
  </div>
  <div class="kx-field kx-field--row">
    <label class="kx-field__label" for="ex-step-water">Water<span class="kx-vh">, grams</span></label>
    <div class="kx-stepper" data-format="number" data-step="5" data-min="5" data-max="2000" data-default="250">
      <button class="kx-stepper__btn" type="button" data-step-dir="-1" aria-label="Less water"><span class="kx-icon kx-icon--less" aria-hidden="true"></span></button>
      <label class="kx-stepper__value"><input class="kx-stepper__input" id="ex-step-water" name="water" value="290" inputmode="numeric" autocomplete="off"><span class="kx-stepper__unit" aria-hidden="true">g</span></label>
      <button class="kx-stepper__btn" type="button" data-step-dir="1" aria-label="More water"><span class="kx-icon kx-icon--add" aria-hidden="true"></span></button>
    </div>
  </div>
  <div class="kx-field kx-field--row">
    <label class="kx-field__label" for="ex-step-grind">Grind<small>K-Ultra</small></label>
    <div class="kx-stepper" data-format="dotted" data-bases="10,10" data-min="0.0.0" data-default="0.8.0">
      <button class="kx-stepper__btn" type="button" data-step-dir="-1" aria-label="Finer grind"><span class="kx-icon kx-icon--less" aria-hidden="true"></span></button>
      <label class="kx-stepper__value"><input class="kx-stepper__input" id="ex-step-grind" name="grind" value="0.9.8" inputmode="decimal" autocomplete="off"></label>
      <button class="kx-stepper__btn" type="button" data-step-dir="1" aria-label="Coarser grind"><span class="kx-icon kx-icon--add" aria-hidden="true"></span></button>
    </div>
  </div>
  <div class="kx-field kx-field--row">
    <label class="kx-field__label" for="ex-step-time">Time<span class="kx-vh">, minutes and seconds</span></label>
    <div class="kx-stepper" data-format="time" data-step="5" data-min="0:05" data-default="2:30">
      <button class="kx-stepper__btn" type="button" data-step-dir="-1" aria-label="Less time"><span class="kx-icon kx-icon--less" aria-hidden="true"></span></button>
      <label class="kx-stepper__value"><input class="kx-stepper__input" id="ex-step-time" name="time" value="2:43" inputmode="numeric" autocomplete="off"></label>
      <button class="kx-stepper__btn" type="button" data-step-dir="1" aria-label="More time"><span class="kx-icon kx-icon--add" aria-hidden="true"></span></button>
    </div>
  </div>
</div>
```

```html render
<div class="kx-demo kx-demo--phone">
  <p class="kx-demo__note">At a limit, error, disabled</p>
  <div class="kx-field kx-field--row">
    <label class="kx-field__label" for="ex-step-temp">Temperature<span class="kx-vh">, degrees Celsius</span></label>
    <div class="kx-stepper" data-format="number" data-step="1" data-min="1" data-max="100">
      <button class="kx-stepper__btn" type="button" data-step-dir="-1" aria-label="Lower temperature"><span class="kx-icon kx-icon--less" aria-hidden="true"></span></button>
      <label class="kx-stepper__value"><input class="kx-stepper__input" id="ex-step-temp" name="temp" value="100" inputmode="numeric" autocomplete="off"><span class="kx-stepper__unit" aria-hidden="true">°C</span></label>
      <button class="kx-stepper__btn" type="button" data-step-dir="1" aria-label="Higher temperature"><span class="kx-icon kx-icon--add" aria-hidden="true"></span></button>
    </div>
  </div>
  <div class="kx-field kx-field--row">
    <label class="kx-field__label" for="ex-step-yield">Yield<span class="kx-vh">, grams</span></label>
    <div class="kx-stepper" data-format="number" data-step="0.1" data-min="0.1" data-max="500">
      <button class="kx-stepper__btn" type="button" data-step-dir="-1" aria-label="Less yield"><span class="kx-icon kx-icon--less" aria-hidden="true"></span></button>
      <label class="kx-stepper__value"><input class="kx-stepper__input" id="ex-step-yield" name="yield" value="36g" inputmode="decimal" autocomplete="off" aria-invalid="true" aria-describedby="ex-step-yield-err"><span class="kx-stepper__unit" aria-hidden="true">g</span></label>
      <button class="kx-stepper__btn" type="button" data-step-dir="1" aria-label="More yield"><span class="kx-icon kx-icon--add" aria-hidden="true"></span></button>
    </div>
    <span class="kx-field__error" id="ex-step-yield-err"><span class="kx-icon kx-icon--sm kx-icon--warning" aria-hidden="true"></span>That doesn't look like a weight. Try something like 36.0.</span>
  </div>
  <div class="kx-field kx-field--row">
    <label class="kx-field__label" for="ex-step-off">Dose<span class="kx-vh">, grams</span><small>Disabled</small></label>
    <div class="kx-stepper" data-format="number" data-step="0.1">
      <button class="kx-stepper__btn" type="button" data-step-dir="-1" aria-label="Less dose" disabled><span class="kx-icon kx-icon--less" aria-hidden="true"></span></button>
      <label class="kx-stepper__value"><input class="kx-stepper__input" id="ex-step-off" name="dose_off" value="18.0" inputmode="decimal" disabled><span class="kx-stepper__unit" aria-hidden="true">g</span></label>
      <button class="kx-stepper__btn" type="button" data-step-dir="1" aria-label="More dose" disabled><span class="kx-icon kx-icon--add" aria-hidden="true"></span></button>
    </div>
  </div>
</div>
```
