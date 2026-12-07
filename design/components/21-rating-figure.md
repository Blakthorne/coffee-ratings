---
name: Rating figure
purpose: Shows a rating as a number, wherever something rated is listed.
variants: [default, score]
states: [rated, not rated]
sizes: [default, score]
tokens:
  color: color.text.accent
  not-rated: color.text.subtle
  face: font.display
  weight: font-weight.medium
  size: font-size.value
  size-score: font-size.score
relationships:
  - "The end of a List row and of a Cup history row; the value in a Bar row."
  - "The Rating control shows the same figure while you set it."
  - "The Coffee label sets its own three figures the same way."
donts:
  - "Never show a rating as stars, dots or a bar on its own. It is always this number."
  - "Never put words under or beside the figure to explain it."
  - "Never color the figure by its value. A 4.0 is the same crema as a 9.5."
  - "Never drop the decimal. An 8 is written 8.0, so a column of ratings lines up."
---
## Use When
Anywhere a rated cup or coffee appears in a list, a table or a summary.

## Anatomy
A number with one decimal, in the display face and the crema accent. It is the only place crema appears that is not an action.

## Behavior
- Two sizes: the default (20px) in rows and lists, and `score` (36px) for the one figure a screen is about.
- Digits are tabular and lining, so figures stacked in a column align.
- Something not rated yet shows a dash in the subtle text color, with `data-empty`.

## Accessibility
- The figure is text. Where the surrounding words do not already say what it is, a visually hidden "Rating" comes before it.
- The dash is hidden from assistive technology and replaced by the words "Not rated".

```html render
<div class="kx-demo">
  <p class="kx-demo__note">Two sizes, and not rated</p>
  <div class="kx-cluster kx-cluster--baseline">
    <span class="kx-figure">8.5</span>
    <span class="kx-figure kx-figure--score">8.5</span>
    <span class="kx-figure" data-empty><span aria-hidden="true">&ndash;</span><span class="kx-vh">Not rated</span></span>
  </div>
</div>
```
