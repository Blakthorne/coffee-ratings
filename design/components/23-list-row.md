---
name: List row
purpose: One item in a list, such as a coffee, a cup or a place.
variants: [link, static]
states: [default, hover, focus, pressed, lit]
sizes: [md]
tokens:
  title: color.text.primary
  title-weight: font-weight.medium
  sub: color.text.secondary
  sub-size: font-size.small
  end: color.text.secondary
  hover-wash: color.action.hover-wash
  pressed-wash: color.action.pressed-wash
  lit-wash: color.state.modified-bg
  height: size.row-min
  gutter: space.md
relationships:
  - "Lives inside Card and grouped rows."
  - "Ends in a Rating figure, an Icon or nothing."
  - "A coffee's own page shows it as a Coffee label instead."
donts:
  - "Never cut the title short. It wraps; only the second line is cut."
  - "Never put two actions in one row. The whole row is one link."
  - "Never add a chevron to a row that already ends in a figure or an icon."
  - "Never add a picture to a list row. Photos belong on the page the row opens."
---
## Use When
For every list in the app: coffees, recent cups, bags, places, recipes.

## Anatomy
- **Title**: the thing's name, in medium weight.
- **Second line** (optional): two or three facts in the secondary text color, separated by middle dots.
- **End** (optional): a rating figure, a dash for not rated, or one icon such as want-to-try.

## Behavior
- A row is at least `size.row-min` tall and grows when its title wraps.
- The whole row is one link. Hover and press wash it from edge to edge.
- The second line stays on one line and ends in an ellipsis when it is too long.
- **Lit**: the row of a cup you just saved is washed with `color.state.modified-bg` while the Toast that confirms it shows, then fades back. It marks where the cup went; the toast says that it was saved.

## Accessibility
- The row is a single `a` element, so its name is the title, the second line and the rating read together.
- An icon at the end has a visually hidden label, such as "Want to try".
- The focus ring is drawn inside the row.

```html render
<div class="kx-demo kx-demo--phone">
  <p class="kx-demo__note">Coffees: rated, not rated, want to try</p>
  <ul class="kx-card kx-rows">
    <li><a class="kx-row" href="#c-23-list-row"><span class="kx-row__main"><span class="kx-row__title">Hambela Natural</span><span class="kx-row__sub">North Lantern Roasters &middot; Ethiopia &middot; Natural</span></span><span class="kx-figure"><span class="kx-vh">Rating </span>8.5</span></a></li>
    <li><a class="kx-row" href="#c-23-list-row"><span class="kx-row__main"><span class="kx-row__title">La Esperanza Pink Bourbon Double Anaerobic</span><span class="kx-row__sub">Tidewater Coffee &middot; Colombia &middot; Washed</span></span><span class="kx-figure"><span class="kx-vh">Rating </span>9.0</span></a></li>
    <li><a class="kx-row" href="#c-23-list-row"><span class="kx-row__main"><span class="kx-row__title">Daterra Sweet Blue</span><span class="kx-row__sub">Corner Counter Roasting &middot; Brazil &middot; Pulped natural</span></span><span class="kx-figure" data-empty><span aria-hidden="true">&ndash;</span><span class="kx-vh">Not rated</span></span></a></li>
    <li><a class="kx-row" href="#c-23-list-row"><span class="kx-row__main"><span class="kx-row__title">Las Lajas Black Honey</span><span class="kx-row__sub">Tidewater Coffee &middot; Costa Rica &middot; Honey</span></span><span class="kx-row__end"><span class="kx-icon kx-icon--want" aria-hidden="true"></span><span class="kx-vh">Want to try</span></span></a></li>
  </ul>
</div>
```

```html render
<div class="kx-demo kx-demo--phone">
  <p class="kx-demo__note">Recent cups, the first just saved, and a static row</p>
  <div class="kx-stack">
    <ul class="kx-card kx-rows">
      <li><a class="kx-row" href="#c-23-list-row" data-lit><span class="kx-row__main"><span class="kx-row__title">V60 &middot; 18 g to 290 g</span><span class="kx-row__sub">Yesterday &middot; Hambela Natural</span></span><span class="kx-figure"><span class="kx-vh">Rating </span>9.0</span></a></li>
      <li><a class="kx-row" href="#c-23-list-row"><span class="kx-row__main"><span class="kx-row__title">Cortado</span><span class="kx-row__sub">Friday &middot; Corner Counter</span></span><span class="kx-figure"><span class="kx-vh">Rating </span>7.0</span></a></li>
    </ul>
    <div class="kx-card kx-rows">
      <div class="kx-row"><span class="kx-row__main"><span class="kx-row__title">Last backup</span><span class="kx-row__sub">Today at 3:10 AM</span></span><span class="kx-row__end"><span class="kx-icon kx-icon--check" aria-hidden="true"></span><span class="kx-vh">Up to date</span></span></div>
    </div>
  </div>
</div>
```
