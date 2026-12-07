---
name: Key-value list
purpose: Lists the facts about one thing as pairs of a name and a value.
variants: [default]
states: [default]
sizes: [md]
tokens:
  surface: color.surface.card
  name: color.text.secondary
  value: color.text.primary
  divider: color.border.subtle
  row-height: size.control-md
  text-size: font-size.row
  gutter: space.md
relationships:
  - "A Card, usually inside a group with a title."
  - "Sits under the Coffee label for the facts the label leaves out."
  - "Use row Fields instead when the values can be edited in place."
donts:
  - "Never show a fact that has no value. Leave the row out rather than writing 'unknown' or a dash."
  - "Never put a control in a value. This list is for reading."
  - "Never use it for more than about eight facts. Split it into titled groups."
---
## Use When
For the facts about a coffee, a bag or a place that are read, not edited: variety, altitude, producer, roast date, price.

## Anatomy
A card of rows. Each row has the fact's name on the left in the secondary text color and its value on the right in the primary one.

## Behavior
- The name stays on one line. A long value wraps and stays right-aligned.
- Rows are at least `size.control-md` tall, with a hairline between them.
- A fact with no value has no row, so the list is only as long as what is known.

## Accessibility
- A real description list (`dl`, `dt`, `dd`), so each value is announced with its name.
- Values are text. A link in a value, such as a roaster's site, is an ordinary link.

```html render
<div class="kx-demo kx-demo--phone">
  <p class="kx-demo__note">About a coffee</p>
  <section class="kx-group">
    <h4 class="kx-group__title">About</h4>
    <dl class="kx-card kx-facts">
      <div class="kx-facts__row"><dt>Variety</dt><dd>Heirloom</dd></div>
      <div class="kx-facts__row"><dt>Altitude</dt><dd>2,050 m</dd></div>
      <div class="kx-facts__row"><dt>Producer</dt><dd>Smallholders around Hambela Wamena, washed at the Buku station</dd></div>
      <div class="kx-facts__row"><dt>Roast</dt><dd>Light, for filter</dd></div>
      <div class="kx-facts__row"><dt>Harvest</dt><dd>2026</dd></div>
    </dl>
  </section>
</div>
```
