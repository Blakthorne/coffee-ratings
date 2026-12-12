---
name: Card and grouped rows
purpose: The surface that holds one group of related rows.
variants: [card, padded card, rows, group with a title]
states: [default]
sizes: [md]
tokens:
  surface: color.surface.card
  edge: color.border.subtle
  divider: color.border.subtle
  shadow: shadow.raised
  radius: radius.surface
  title: color.text.subtle
  title-size: font-size.caption
  title-tracking: letter-spacing.caps
  note: color.text.subtle
  gutter: space.md
  between-groups: space.lg
relationships:
  - "Rows hold List rows, row Fields, Switches and Pickers."
  - "Cup history, Key-value list and Bar row are cards with their own inner layout."
  - "The Coffee label is not a card. It has its own frame."
donts:
  - "Never put a card inside a card."
  - "Never use a card for one lone control or one line of text. A card groups."
  - "Never give a card a colored edge or a tinted fill to rank it. Order on the page does that."
  - "Never leave a gap between rows in one group. A hairline divides them."
---
## Use When
To gather things that belong together: the recipe numbers of a cup, the list of coffees, the facts about a coffee.

## Anatomy
- **Card**: `surface.card` with a hairline edge, `radius.surface` corners and the faintest shadow.
- **Rows**: whatever sits directly inside `kx-rows` becomes a row, with a hairline above every row but the first.
- **Group**: a card with a small title in capitals above it and, optionally, a one-line note below.

## Behavior
- A card fills the column. Cards and groups are `space.lg` apart.
- Rows run edge to edge inside the card, so a row's hover wash reaches both sides.
- A padded card (`kx-card--pad`) is for one block of free content, such as notes.

## Accessibility
- A group's title is a heading at the right level for the page, so the groups can be jumped between.
- A list of things uses `ul` and `li` for its rows.
- A full-width row's focus ring is drawn just inside the row, because the card clips anything outside it.

```html render
<div class="kx-demo kx-demo--phone">
  <p class="kx-demo__note">A group of form rows</p>
  <section class="kx-group">
    <h4 class="kx-group__title">Recipe</h4>
    <div class="kx-card kx-rows">
      <div class="kx-field kx-field--row">
        <label class="kx-field__label" for="ex-card-dose">Dose<span class="kx-vh">, grams</span></label>
        <div class="kx-stepper" data-format="number" data-step="0.1" data-min="0.1" data-max="99.9">
          <button class="kx-stepper__btn" type="button" data-step-dir="-1" aria-label="Less dose"><span class="kx-icon kx-icon--less" aria-hidden="true"></span></button>
          <label class="kx-stepper__value"><input class="kx-stepper__input" id="ex-card-dose" name="ex-card-dose" value="18.0" inputmode="decimal" autocomplete="off"><span class="kx-stepper__unit" aria-hidden="true">g</span></label>
          <button class="kx-stepper__btn" type="button" data-step-dir="1" aria-label="More dose"><span class="kx-icon kx-icon--add" aria-hidden="true"></span></button>
        </div>
      </div>
      <div class="kx-field kx-field--row">
        <label class="kx-field__label" for="ex-card-grind">Grind<small>K-Ultra</small></label>
        <div class="kx-stepper" data-format="dotted" data-bases="10,10" data-min="0.0.0">
          <button class="kx-stepper__btn" type="button" data-step-dir="-1" aria-label="Finer grind"><span class="kx-icon kx-icon--less" aria-hidden="true"></span></button>
          <label class="kx-stepper__value"><input class="kx-stepper__input" id="ex-card-grind" name="ex-card-grind" value="0.8.1" inputmode="decimal" autocomplete="off"></label>
          <button class="kx-stepper__btn" type="button" data-step-dir="1" aria-label="Coarser grind"><span class="kx-icon kx-icon--add" aria-hidden="true"></span></button>
        </div>
      </div>
      <label class="kx-switch"><span class="kx-switch__label">Iced</span><input type="checkbox" role="switch" switch name="ex-card-iced"><span class="kx-switch__track" aria-hidden="true"></span></label>
      <button class="kx-picker" type="button">
        <span class="kx-picker__label">Brewer</span>
        <span class="kx-picker__value"><span>V60 02</span><span class="kx-icon kx-icon--next" aria-hidden="true"></span></span>
      </button>
    </div>
    <p class="kx-group__note">Picked up from your last cup of this bag.</p>
  </section>
</div>
```

```html render
<div class="kx-demo kx-demo--phone">
  <p class="kx-demo__note">A padded card</p>
  <section class="kx-group">
    <h4 class="kx-group__title">Notes</h4>
    <div class="kx-card kx-card--pad">Blueberry jam up front, jasmine as it cools. A little sour at 0.8.4, so I went three clicks finer and it balanced out.</div>
  </section>
</div>
```
