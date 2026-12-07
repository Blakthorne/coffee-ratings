---
name: Tag
purpose: A read-only word or two attached to something, such as a flavor or a status.
variants: [default, strong]
states: [default]
sizes: [md]
tokens:
  edge: color.border.subtle
  text: color.text.secondary
  strong-fill: color.state.selected-bg
  strong-text: color.state.selected-text
  height: size.target-min
  radius: radius.chip
  text-size: font-size.small
  gap: space.xs
relationships:
  - "The read-only partner of Flavor chips: a chip is chosen in a form, a tag shows the result."
  - "The strong tag marks the best cup in a Cup history."
donts:
  - "Never make a tag tappable. If it does something, it is a chip or a button."
  - "Never use more than one strong tag in a group. It marks the single thing to find."
  - "Never use a tag for a number. Ratings are Rating figures."
  - "Never color a tag to give it a meaning. The word is the meaning."
---
## Use When
To show the flavors tasted in a cup, or a short status: decaf, blend, iced, best.

## Anatomy
A small pill, `size.target-min` tall, with a hairline edge and a word in the secondary text color. The strong tag reverses to cream with dark text. An icon may lead the word.

## Behavior
- Tags flow left to right and wrap, `space.xs` apart.
- A tag never wraps inside itself and has no hover or pressed state.

## Accessibility
- A tag is text. A set of tags is a `ul`, so their number is announced.
- An icon in a tag is decoration; the word carries the meaning.

```html render
<div class="kx-demo kx-demo--card kx-demo--phone">
  <p class="kx-demo__note">Flavors, statuses and the strong tag</p>
  <div class="kx-stack kx-stack--sm">
    <ul class="kx-tags">
      <li class="kx-tag">blueberry</li>
      <li class="kx-tag">jasmine</li>
      <li class="kx-tag">cocoa</li>
      <li class="kx-tag">black tea</li>
    </ul>
    <ul class="kx-tags">
      <li class="kx-tag">decaf</li>
      <li class="kx-tag">iced</li>
      <li class="kx-tag"><span class="kx-icon kx-icon--sm kx-icon--want" aria-hidden="true"></span>want to try</li>
      <li class="kx-tag kx-tag--strong">Best</li>
    </ul>
  </div>
</div>
```
