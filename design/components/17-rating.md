---
name: Rating
purpose: Sets a cup's score from 1 to 10, in half points, in at most two taps.
variants: [default]
states: [not rated, rated, hover, focus, pressed, disabled]
sizes: [md]
tokens:
  figure: color.text.accent
  figure-empty: color.text.subtle
  label: color.text.primary
  tile-edge: color.border.control
  tile-label: color.text.secondary
  selected-fill: color.state.selected-bg
  selected-label: color.state.selected-text
  clear: color.text.action
  figure-size: font-size.score
  figure-face: font.display
  tile-height: size.control-md
  half-height: size.touch-min
  gap: space.xs
relationships:
  - "Built from Choice tiles and a ghost Button."
  - "The same figure appears read-only on the Coffee label and in the Dial-in table."
donts:
  - "Never put words under the figure. The number stands alone; what each number means lives in docs/domain.md."
  - "Never use a slider or stars. Ten tiles are exact, need no dragging, and cannot be nudged by accident."
  - "Never preselect a rating. A new cup starts unrated."
  - "Never use crema for the chosen number. The figure is crema; the chosen tile is cream."
---
## Use When
Once on every cup form, for the cup, and once on a verdict's own form, for a bag. A rating is first given with this control.

The one other place a rating can change is the cup form's "The bag" row: a Stepper that nudges the bag's verdict by half a point, saved with the cup. It moves a verdict; this control gives one.

## Anatomy
- **Head**: the label on the left and the figure on the right, in the display face. An unrated cup shows a dash.
- **Keys**: ten number tiles in two rows of five, 1 to 5 above 6 to 10.
- **Foot**: a half tile (`+ ½`) on the left, and Clear on the right once a number is chosen.

## Behavior
- Tap a number to set it. Tap the half tile to add half a point: 8 then `+ ½` is 8.5.
- The half tile is off until a number is chosen, and at 10, because 10.5 does not exist.
- The figure always shows one decimal: `8.0`, `8.5`.
- Clear removes the rating and hides itself. Nothing else on the form is touched.
- The control fills the width it is given. The tiles never shrink below `size.touch-min` at 320px.

## Accessibility
- The control is a `div` with `role="group"`, named by its label.
- The numbers are a native radio group: arrow keys move between them. The half is a native checkbox.
- The form sends two ordinary fields, the number and the half, so it works without scripts. The figure is an echo for sighted use and is hidden from assistive technology.
- After Clear, focus moves to the first number.

```html render
<div class="kx-demo kx-demo--card kx-demo--phone">
  <p class="kx-demo__note">Not rated yet. Try it</p>
  <div class="kx-rating" role="group" aria-labelledby="ex-rating-a-label">
    <div class="kx-rating__head">
      <span class="kx-rating__label" id="ex-rating-a-label">Rating</span>
      <span class="kx-rating__value" aria-hidden="true" data-empty>–</span>
    </div>
    <div class="kx-rating__keys">
      <label class="kx-tile"><input type="radio" name="ex-rating-a" value="1"><span>1</span></label>
      <label class="kx-tile"><input type="radio" name="ex-rating-a" value="2"><span>2</span></label>
      <label class="kx-tile"><input type="radio" name="ex-rating-a" value="3"><span>3</span></label>
      <label class="kx-tile"><input type="radio" name="ex-rating-a" value="4"><span>4</span></label>
      <label class="kx-tile"><input type="radio" name="ex-rating-a" value="5"><span>5</span></label>
      <label class="kx-tile"><input type="radio" name="ex-rating-a" value="6"><span>6</span></label>
      <label class="kx-tile"><input type="radio" name="ex-rating-a" value="7"><span>7</span></label>
      <label class="kx-tile"><input type="radio" name="ex-rating-a" value="8"><span>8</span></label>
      <label class="kx-tile"><input type="radio" name="ex-rating-a" value="9"><span>9</span></label>
      <label class="kx-tile"><input type="radio" name="ex-rating-a" value="10"><span>10</span></label>
    </div>
    <div class="kx-rating__foot">
      <label class="kx-tile kx-rating__half"><input type="checkbox" name="ex-rating-a-half" value="1" disabled><span>+ ½</span></label>
      <button class="kx-btn kx-btn--ghost" type="button" data-rating-clear hidden>Clear</button>
    </div>
  </div>
</div>
```

```html render
<div class="kx-demo kx-demo--phone">
  <p class="kx-demo__note">Rated 8.5</p>
  <div class="kx-rating" role="group" aria-labelledby="ex-rating-b-label">
    <div class="kx-rating__head">
      <span class="kx-rating__label" id="ex-rating-b-label">Rating</span>
      <span class="kx-rating__value" aria-hidden="true">8.5</span>
    </div>
    <div class="kx-rating__keys">
      <label class="kx-tile"><input type="radio" name="ex-rating-b" value="1"><span>1</span></label>
      <label class="kx-tile"><input type="radio" name="ex-rating-b" value="2"><span>2</span></label>
      <label class="kx-tile"><input type="radio" name="ex-rating-b" value="3"><span>3</span></label>
      <label class="kx-tile"><input type="radio" name="ex-rating-b" value="4"><span>4</span></label>
      <label class="kx-tile"><input type="radio" name="ex-rating-b" value="5"><span>5</span></label>
      <label class="kx-tile"><input type="radio" name="ex-rating-b" value="6"><span>6</span></label>
      <label class="kx-tile"><input type="radio" name="ex-rating-b" value="7"><span>7</span></label>
      <label class="kx-tile"><input type="radio" name="ex-rating-b" value="8" checked><span>8</span></label>
      <label class="kx-tile"><input type="radio" name="ex-rating-b" value="9"><span>9</span></label>
      <label class="kx-tile"><input type="radio" name="ex-rating-b" value="10"><span>10</span></label>
    </div>
    <div class="kx-rating__foot">
      <label class="kx-tile kx-rating__half"><input type="checkbox" name="ex-rating-b-half" value="1" checked><span>+ ½</span></label>
      <button class="kx-btn kx-btn--ghost" type="button" data-rating-clear>Clear</button>
    </div>
  </div>
</div>
```
