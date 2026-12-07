---
name: Flavor chips
purpose: Picks any number of tags from a set, most often the flavors in a cup.
variants: [default]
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
  radius: radius.chip
  height: size.touch-min
  mark: size.icon-sm
  gap: space.xs
relationships:
  - "Labelled by a Field."
  - "Use Choice tiles when only one can be chosen."
  - "A chosen flavor is shown read-only elsewhere as a Tag."
donts:
  - "Never let a chip change width when it is chosen. The plus and the check are the same size."
  - "Never use a chip as a button or a filter that acts at once. A chip sets a value in a form."
  - "Never write chip labels in capitals. They are words from the bag: blackcurrant, jasmine."
  - "Never show more than about twenty at once. Show the likely ones and search for the rest."
---
## Use When
For choosing several from a set: the flavors tasted in a cup, the roaster's notes on a coffee, the varieties in a lot.

## Anatomy
A pill with a mark and a word. The mark is a plus on an unchosen chip and a check on a chosen one. Each chip is a native checkbox with its label drawn as the pill.

## Behavior
- Chips flow left to right and wrap, `space.xs` apart.
- Choosing a chip fills it with cream and turns the plus into a check over `duration.base`. Its size does not change.
- A chip is as wide as its word. Words stay on one line.

## Accessibility
- The set is a `div` with `role="group"`, named by the field's label through `aria-labelledby`.
- Tab moves from chip to chip and Space toggles one, as with any checkbox.
- The check mark means a chosen chip never depends on color alone.
- Every chip is `size.touch-min` tall.

```html render
<div class="kx-demo kx-demo--phone">
  <p class="kx-demo__note">Flavors in the cup</p>
  <div class="kx-field">
    <span class="kx-field__label" id="ex-chips-flavors">Flavors</span>
    <div class="kx-chips" role="group" aria-labelledby="ex-chips-flavors">
      <label class="kx-chip"><input type="checkbox" name="ex-flavor" value="blackcurrant" checked><span>blackcurrant</span></label>
      <label class="kx-chip"><input type="checkbox" name="ex-flavor" value="jasmine" checked><span>jasmine</span></label>
      <label class="kx-chip"><input type="checkbox" name="ex-flavor" value="citrus"><span>citrus</span></label>
      <label class="kx-chip"><input type="checkbox" name="ex-flavor" value="stone-fruit"><span>stone fruit</span></label>
      <label class="kx-chip"><input type="checkbox" name="ex-flavor" value="caramel"><span>caramel</span></label>
      <label class="kx-chip"><input type="checkbox" name="ex-flavor" value="cocoa"><span>cocoa</span></label>
      <label class="kx-chip"><input type="checkbox" name="ex-flavor" value="hazelnut"><span>hazelnut</span></label>
      <label class="kx-chip"><input type="checkbox" name="ex-flavor" value="black-tea"><span>black tea</span></label>
    </div>
  </div>
</div>
```

```html render
<div class="kx-demo kx-demo--card kx-demo--phone">
  <p class="kx-demo__note">On a card, two disabled</p>
  <div class="kx-field">
    <span class="kx-field__label" id="ex-chips-var">Varieties</span>
    <div class="kx-chips" role="group" aria-labelledby="ex-chips-var">
      <label class="kx-chip"><input type="checkbox" name="ex-variety" value="sl28" checked><span>SL28</span></label>
      <label class="kx-chip"><input type="checkbox" name="ex-variety" value="sl34"><span>SL34</span></label>
      <label class="kx-chip"><input type="checkbox" name="ex-variety" value="ruiru" disabled><span>Ruiru 11</span></label>
      <label class="kx-chip"><input type="checkbox" name="ex-variety" value="batian" checked disabled><span>Batian</span></label>
    </div>
  </div>
</div>
```
