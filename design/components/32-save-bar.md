---
name: Save bar
purpose: Keeps a form's one action under the thumb, however long the form is.
variants: [default]
states: [default, loading]
sizes: [md]
tokens:
  surface: color.surface.raised
  edge: color.border.subtle
  shadow: shadow.panel
  gutter: space.md
  button-height: size.control-lg
  layer: z.nav
relationships:
  - "Holds one primary Button at its large size."
  - "Takes the place of the Tab bar on a form."
  - "The Page header's Back is the way out without saving."
donts:
  - "Never show the save bar and the tab bar together."
  - "Never put two buttons in the bar. Cancel is Back, in the header."
  - "Never disable Save to say something is missing. Let it be pressed, then show what to fix."
  - "Never use the bar on a screen that is not a form."
---
## Use When
On every form with something to save: the cup form, a coffee, a bag, a place, a recipe.

## Anatomy
A raised bar fixed to the bottom of the screen, holding one full-width primary button, `size.control-lg` tall.

## Behavior
- The form scrolls under the bar. The page pads its end so the last field clears it.
- The bar pads its bottom by the phone's home-indicator area. On Android the strip under it is its color, as under the Tab bar.
- Pressing Save shows the button's loading state until the form has been sent.
- On a wide screen the bar is as wide as the column.

## Accessibility
- The button is the form's submit button, so Enter in a field does the same thing.
- It comes last in the form, so it is the last stop for the keyboard and a screen reader.
- The button's label says what is saved: "Save cup", not "Save" or "Done".

```html render
<div class="kx-demo kx-demo--screen">
  <div class="kx-demo__scroll">
    <form class="kx-page kx-page--save" data-demo-request="1800">
      <header class="kx-header kx-header--back">
        <a class="kx-btn kx-btn--ghost kx-btn--icon" href="#c-32-save-bar" aria-label="Back to Home"><span class="kx-icon kx-icon--close" aria-hidden="true"></span></a>
        <p class="kx-header__title">Log a cup</p>
      </header>
      <div class="kx-page__body">
        <section class="kx-group">
          <h4 class="kx-group__title">Recipe</h4>
          <div class="kx-card kx-rows">
            <div class="kx-field kx-field--row">
              <label class="kx-field__label" for="ex-save-dose">Dose<span class="kx-vh">, grams</span></label>
              <div class="kx-stepper" data-format="number" data-step="0.1" data-min="0.1" data-max="99.9">
                <button class="kx-stepper__btn" type="button" data-step-dir="-1" aria-label="Less dose"><span class="kx-icon kx-icon--less" aria-hidden="true"></span></button>
                <label class="kx-stepper__value"><input class="kx-stepper__input" id="ex-save-dose" name="ex-save-dose" value="18.0" inputmode="decimal" autocomplete="off"><span class="kx-stepper__unit" aria-hidden="true">g</span></label>
                <button class="kx-stepper__btn" type="button" data-step-dir="1" aria-label="More dose"><span class="kx-icon kx-icon--add" aria-hidden="true"></span></button>
              </div>
            </div>
            <div class="kx-field kx-field--row">
              <label class="kx-field__label" for="ex-save-water">Water<span class="kx-vh">, grams</span></label>
              <div class="kx-stepper" data-format="number" data-step="5" data-min="5" data-max="2000">
                <button class="kx-stepper__btn" type="button" data-step-dir="-1" aria-label="Less water"><span class="kx-icon kx-icon--less" aria-hidden="true"></span></button>
                <label class="kx-stepper__value"><input class="kx-stepper__input" id="ex-save-water" name="ex-save-water" value="290" inputmode="numeric" autocomplete="off"><span class="kx-stepper__unit" aria-hidden="true">g</span></label>
                <button class="kx-stepper__btn" type="button" data-step-dir="1" aria-label="More water"><span class="kx-icon kx-icon--add" aria-hidden="true"></span></button>
              </div>
            </div>
          </div>
        </section>
        <div class="kx-card kx-card--pad">
          <div class="kx-rating" role="group" aria-labelledby="ex-save-rating-label">
            <div class="kx-rating__head">
              <span class="kx-rating__label" id="ex-save-rating-label">Rating</span>
              <span class="kx-rating__value" aria-hidden="true" data-empty>–</span>
            </div>
            <div class="kx-rating__keys">
              <label class="kx-tile"><input type="radio" name="ex-save-rating" value="1"><span>1</span></label>
              <label class="kx-tile"><input type="radio" name="ex-save-rating" value="2"><span>2</span></label>
              <label class="kx-tile"><input type="radio" name="ex-save-rating" value="3"><span>3</span></label>
              <label class="kx-tile"><input type="radio" name="ex-save-rating" value="4"><span>4</span></label>
              <label class="kx-tile"><input type="radio" name="ex-save-rating" value="5"><span>5</span></label>
              <label class="kx-tile"><input type="radio" name="ex-save-rating" value="6"><span>6</span></label>
              <label class="kx-tile"><input type="radio" name="ex-save-rating" value="7"><span>7</span></label>
              <label class="kx-tile"><input type="radio" name="ex-save-rating" value="8"><span>8</span></label>
              <label class="kx-tile"><input type="radio" name="ex-save-rating" value="9"><span>9</span></label>
              <label class="kx-tile"><input type="radio" name="ex-save-rating" value="10"><span>10</span></label>
            </div>
            <div class="kx-rating__foot">
              <label class="kx-tile kx-rating__half"><input type="checkbox" name="ex-save-rating-half" value="1" disabled><span>+ ½</span></label>
              <button class="kx-btn kx-btn--ghost" type="button" data-rating-clear hidden>Clear</button>
            </div>
          </div>
        </div>
        <div class="kx-field">
          <label class="kx-field__label" for="ex-save-notes">Notes</label>
          <textarea class="kx-textarea" id="ex-save-notes" name="ex-save-notes" rows="3" placeholder="What did it taste like?"></textarea>
        </div>
      </div>
      <div class="kx-savebar"><button class="kx-btn kx-btn--primary kx-btn--lg kx-btn--block" type="submit">Save cup</button></div>
    </form>
  </div>
</div>
```
