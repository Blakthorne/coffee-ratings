---
name: Choice tiles
purpose: Picks one of a few options, all of them visible at once.
variants: [required, clearable]
states: [default, hover, focus, pressed, selected, disabled]
sizes: [md]
tokens:
  edge: color.border.control
  edge-hover: color.border.strong
  label: color.text.secondary
  hover-wash: color.action.hover-wash
  pressed-wash: color.action.pressed-wash
  selected-fill: color.state.selected-bg
  selected-edge: color.state.selected-border
  selected-label: color.state.selected-text
  disabled-label: color.text.disabled
  radius: radius.control
  height: size.control-md
  gap: space.xs
relationships:
  - "Labelled by a Field."
  - "Rating is ten of these with a half tile."
  - "Use a Picker instead when there are more than six options."
  - "Use Flavor chips when more than one can be chosen."
donts:
  - "Never change a tile's size, weight or border width when it is chosen. Only colors change."
  - "Never use crema for the chosen tile. Crema is for actions; a choice is cream."
  - "Never use tiles for more than six options or for long names."
  - "Never put an action in a tile. A tile sets a value and does nothing else."
---
## Use When
For a single choice from two to six short options, where seeing them all beats opening a list: taste direction, hot or iced, roast level, the drink.

## Anatomy
A grid of equal tiles. Each tile is a native radio button with its label drawn as the tile. The chosen tile fills with cream and its text turns dark.

## Behavior
- Tiles share the row equally. When they do not fit, they wrap into rows of equal columns.
- A label wraps to a second line before it is cut. All tiles in a row match the tallest.
- **Required** groups always keep one tile chosen.
- **Clearable** groups (`data-clearable`) are for optional answers: tapping the chosen tile again clears it.
- Choosing a tile changes colors only, over `duration.base`.

## Accessibility
- The group is a `div` with `role="radiogroup"`, named by the field's label through `aria-labelledby`.
- Arrow keys move the choice, as with any radio group. Space clears a clearable choice.
- The chosen state is carried by the fill and by the radio's checked state, never by color alone for assistive technology.
- Each tile is at least `size.control-md` tall and far wider than `size.touch-min`.

```html render
<div class="kx-demo kx-demo--phone">
  <p class="kx-demo__note">Taste direction (clearable)</p>
  <div class="kx-stack">
    <div class="kx-field">
      <span class="kx-field__label" id="ex-tiles-ext">Extraction</span>
      <div class="kx-tiles" role="radiogroup" aria-labelledby="ex-tiles-ext" data-clearable>
        <label class="kx-tile"><input type="radio" name="ex-extraction" value="sour"><span>Sour</span></label>
        <label class="kx-tile"><input type="radio" name="ex-extraction" value="balanced" checked><span>Balanced</span></label>
        <label class="kx-tile"><input type="radio" name="ex-extraction" value="bitter"><span>Bitter</span></label>
      </div>
    </div>
    <div class="kx-field">
      <span class="kx-field__label" id="ex-tiles-str">Strength</span>
      <div class="kx-tiles" role="radiogroup" aria-labelledby="ex-tiles-str" data-clearable>
        <label class="kx-tile"><input type="radio" name="ex-strength" value="weak"><span>Weak</span></label>
        <label class="kx-tile"><input type="radio" name="ex-strength" value="balanced"><span>Balanced</span></label>
        <label class="kx-tile"><input type="radio" name="ex-strength" value="strong"><span>Strong</span></label>
      </div>
    </div>
  </div>
</div>
```

```html render
<div class="kx-demo kx-demo--card kx-demo--phone">
  <p class="kx-demo__note">Required, wrapping, one disabled</p>
  <div class="kx-stack">
    <div class="kx-field">
      <span class="kx-field__label" id="ex-tiles-temp">Served</span>
      <div class="kx-tiles" role="radiogroup" aria-labelledby="ex-tiles-temp">
        <label class="kx-tile"><input type="radio" name="ex-served" value="hot" checked><span>Hot</span></label>
        <label class="kx-tile"><input type="radio" name="ex-served" value="iced"><span>Iced</span></label>
      </div>
    </div>
    <div class="kx-field">
      <span class="kx-field__label" id="ex-tiles-drink">Drink</span>
      <div class="kx-tiles" role="radiogroup" aria-labelledby="ex-tiles-drink">
        <label class="kx-tile"><input type="radio" name="ex-drink" value="espresso" checked><span>Espresso</span></label>
        <label class="kx-tile"><input type="radio" name="ex-drink" value="americano"><span>Americano</span></label>
        <label class="kx-tile"><input type="radio" name="ex-drink" value="cortado"><span>Cortado</span></label>
        <label class="kx-tile"><input type="radio" name="ex-drink" value="flat_white"><span>Flat white</span></label>
        <label class="kx-tile"><input type="radio" name="ex-drink" value="cappuccino"><span>Cappuccino</span></label>
        <label class="kx-tile"><input type="radio" name="ex-drink" value="mocha" disabled><span>Mocha</span></label>
      </div>
    </div>
  </div>
</div>
```
