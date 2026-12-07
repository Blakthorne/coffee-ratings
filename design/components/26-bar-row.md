---
name: Bar row
purpose: Compares groups by one number, with a bar for a quick read.
variants: [static, link]
states: [default, hover, focus, pressed]
sizes: [md]
tokens:
  surface: color.surface.card
  label: color.text.primary
  count: color.text.secondary
  figure: color.text.accent
  bar: color.data.bar
  track: color.surface.sunken
  divider: color.border.subtle
  hover-wash: color.action.hover-wash
  pressed-wash: color.action.pressed-wash
  bar-height: space.xs
relationships:
  - "A Card of rows on the Insights page."
  - "Each row ends in a Rating figure."
  - "A link row opens the Coffees list filtered to that group."
donts:
  - "Never color the bar by its value, and never use crema for it. The figure carries the emphasis."
  - "Never start the scale anywhere but zero. A bar's length is the rating out of ten."
  - "Never show a group with too few cups to mean anything. The page hides those."
  - "Never use a bar without its number. The bar is a picture of the figure beside it."
---
## Use When
On Insights, for the average rating by origin, process, variety, roast, roaster, brew family or flavor.

## Anatomy
Two lines. The first has the group's name, how many cups it covers, and the average as a rating figure. The second is a bar on a sunken track, as long as the average is out of ten.

## Behavior
- `--kx-bar` on the row sets the bar's length as a percentage.
- Rows are sorted by the figure, highest first.
- A long name wraps; the count and figure stay on the first line.
- A link row takes the hover and pressed washes across the whole row.

## Accessibility
- The bar is decoration: the name, the count and the figure say everything it shows, so it is hidden from assistive technology.
- The list is a `ul`, so the number of groups is announced.

```html render
<div class="kx-demo kx-demo--phone">
  <p class="kx-demo__note">Average rating by origin</p>
  <section class="kx-group">
    <h4 class="kx-group__title">By origin</h4>
    <ul class="kx-card kx-bars">
      <li><a class="kx-bar" href="#c-26-bar-row" style="--kx-bar: 86%"><span class="kx-bar__label">Ethiopia</span><span class="kx-bar__count">12 cups</span><span class="kx-figure"><span class="kx-vh">Average </span>8.6</span><span class="kx-bar__track" aria-hidden="true"></span></a></li>
      <li><a class="kx-bar" href="#c-26-bar-row" style="--kx-bar: 81%"><span class="kx-bar__label">Kenya</span><span class="kx-bar__count">7 cups</span><span class="kx-figure"><span class="kx-vh">Average </span>8.1</span><span class="kx-bar__track" aria-hidden="true"></span></a></li>
      <li><a class="kx-bar" href="#c-26-bar-row" style="--kx-bar: 78%"><span class="kx-bar__label">Colombia</span><span class="kx-bar__count">9 cups</span><span class="kx-figure"><span class="kx-vh">Average </span>7.8</span><span class="kx-bar__track" aria-hidden="true"></span></a></li>
      <li><a class="kx-bar" href="#c-26-bar-row" style="--kx-bar: 64%"><span class="kx-bar__label">Brazil</span><span class="kx-bar__count">4 cups</span><span class="kx-figure"><span class="kx-vh">Average </span>6.4</span><span class="kx-bar__track" aria-hidden="true"></span></a></li>
    </ul>
  </section>
</div>
```
