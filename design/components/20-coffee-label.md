---
name: Coffee label
purpose: Presents a coffee like the front of its bag.
variants: [full, compact]
states: [with a verdict, no verdict yet, no cups yet, want to try]
sizes: [full, compact]
tokens:
  surface: color.surface.card
  outer-edge: color.border.subtle
  frame: color.border.control
  roaster: color.text.secondary
  name: color.text.primary
  origin: color.text.secondary
  verdict: color.text.accent
  best-and-average: color.text.primary
  caption: color.text.subtle
  notes: color.text.secondary
  buy-again: color.feedback.success
  name-face: font.display
  name-size: font-size.display
  name-size-compact: font-size.heading
  verdict-size: font-size.score
  figure-size: font-size.heading
  capitals: letter-spacing.caps
  radius: radius.surface
relationships:
  - "Opens the coffee's page, above its Key-value list and Cup history."
  - "The compact form opens the cup form, so it is always clear which coffee is being logged."
  - "In a list a coffee is a List row, never a label."
donts:
  - "Never more than one label on a screen. It is the masthead, not a card style."
  - "Never set the coffee's name in capitals, and never cut it short. It wraps."
  - "Never color the rule, the frame or the diamond with crema. Only the verdict is crema."
  - "Never add buttons or links inside the label. Actions live below it."
  - "Never show words in place of a missing figure. A missing figure is a dash."
---
## Use When
At the top of a coffee's own page (full), and at the top of the cup form and the send form (compact). Home shows one only for a coffee that passes between friends: see Turning label. Nowhere else.

## Anatomy
Everything is centered inside a thin ruled frame, set in from the card's edge so the two lines read as a double rule.

- **Roaster**, in small capitals.
- **Rule** with a small diamond.
- **Name**, in the display face.
- **Origin line**, in small capitals: country, region, process.
- **Figures** between two hairlines: best, verdict, average. The verdict is the large crema one in the middle. Between friends the figures are people's instead, each large and crema: the friend's alone, or yours beside theirs.
- **Notes**: the roaster's flavor notes as one line of words.
- **Mark**: buy again, maybe, not again, or want to try.

The compact form keeps the roaster, the name and one line about the bag.

## Behavior
- The name wraps onto as many lines as it needs, balanced so the lines are similar in length.
- The figures appear once the coffee has a rated cup. Until there is a verdict, its place shows a dash.
- A coffee with no cups shows no figures at all.
- The label fills the column. It has no hover or pressed state: it is not a control.

## Accessibility
- The name is the page's `h1` on the coffee page. On the cup form it is a plain paragraph, because the page's title is the form's.
- The figures are a description list: each number is read with its caption, as "Verdict, 8.5".
- The rule and diamond are decoration and hidden from assistive technology.
- The buy-again mark is words with an icon, never a color alone.

```html render
<div class="kx-demo kx-demo--phone">
  <p class="kx-demo__note">Full, with a verdict</p>
  <article class="kx-label">
    <div class="kx-label__frame">
      <p class="kx-label__roaster">North Lantern Roasters</p>
      <span class="kx-label__rule" aria-hidden="true"><i></i></span>
      <h4 class="kx-label__name">Hambela Natural</h4>
      <p class="kx-label__origin">Ethiopia &middot; Guji &middot; Natural</p>
      <dl class="kx-label__figures">
        <div><dt>Best</dt><dd>9.0</dd></div>
        <div class="kx-label__verdict"><dt>Verdict</dt><dd>8.5</dd></div>
        <div><dt>Average</dt><dd>8.3</dd></div>
      </dl>
      <p class="kx-label__notes">blueberry &middot; jasmine &middot; cocoa</p>
      <p class="kx-label__mark kx-label__mark--yes"><span class="kx-icon kx-icon--sm kx-icon--check" aria-hidden="true"></span>Buy again</p>
    </div>
  </article>
</div>
```

```html render
<div class="kx-demo kx-demo--phone">
  <p class="kx-demo__note">A long name, and no verdict yet</p>
  <article class="kx-label">
    <div class="kx-label__frame">
      <p class="kx-label__roaster">Tidewater Coffee</p>
      <span class="kx-label__rule" aria-hidden="true"><i></i></span>
      <h4 class="kx-label__name">La Esperanza Pink Bourbon Double Anaerobic</h4>
      <p class="kx-label__origin">Colombia &middot; Huila &middot; Washed</p>
      <dl class="kx-label__figures">
        <div><dt>Best</dt><dd>9.0</dd></div>
        <div class="kx-label__verdict"><dt>Verdict</dt><dd data-empty><span aria-hidden="true">&ndash;</span><span class="kx-vh">None yet</span></dd></div>
        <div><dt>Average</dt><dd>8.8</dd></div>
      </dl>
      <p class="kx-label__notes">peach &middot; rose &middot; panela</p>
    </div>
  </article>
</div>
```

```html render
<div class="kx-demo kx-demo--phone">
  <p class="kx-demo__note">Compact, on the cup form</p>
  <article class="kx-label kx-label--compact">
    <div class="kx-label__frame">
      <p class="kx-label__roaster">North Lantern Roasters</p>
      <p class="kx-label__name">Hambela Natural</p>
      <p class="kx-label__origin">Roasted Nov 24 &middot; Best 9.0</p>
    </div>
  </article>
</div>
```

```html render
<div class="kx-demo kx-demo--phone">
  <p class="kx-demo__note">No cups yet</p>
  <article class="kx-label">
    <div class="kx-label__frame">
      <p class="kx-label__roaster">Tidewater Coffee</p>
      <span class="kx-label__rule" aria-hidden="true"><i></i></span>
      <h4 class="kx-label__name">Las Lajas Black Honey</h4>
      <p class="kx-label__origin">Costa Rica &middot; Central Valley &middot; Honey</p>
      <p class="kx-label__notes">cherry &middot; brown sugar &middot; almond</p>
      <p class="kx-label__mark"><span class="kx-icon kx-icon--sm kx-icon--want" aria-hidden="true"></span>Want to try</p>
    </div>
  </article>
</div>
```
