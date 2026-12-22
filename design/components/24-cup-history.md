---
name: Cup history
purpose: Every cup of one coffee in aligned columns, so the grind that worked is easy to find.
variants: [four columns, three columns]
states: [default, hover, focus, pressed, best cup, not rated, lit, several bags]
sizes: [md]
tokens:
  surface: color.surface.card
  heading: color.text.subtle
  heading-size: font-size.caption
  value: color.text.primary
  value-size: font-size.title
  value-weight: font-weight.medium
  caption: color.text.secondary
  note: color.text.secondary
  rating: color.text.accent
  bag-line: color.text.secondary
  bag-line-fill: color.surface.subtle
  bag-line-size: font-size.caption
  best-marker: color.state.highlight
  marker-width: border-width.marker
  divider: color.border.subtle
  hover-wash: color.action.hover-wash
  lit-wash: color.state.modified-bg
  pressed-wash: color.action.pressed-wash
relationships:
  - "Sits on a coffee's page under the Coffee label."
  - "Each row ends in a Rating figure. The best cup carries a strong Tag."
  - "A row opens that cup. Brew again starts a new cup from it."
donts:
  - "Never mix brew families in one history. The columns differ, so each family gets its own."
  - "Never show more than four recipe columns. Temperature and the rest live on the cup's own page."
  - "Never let the table scroll sideways. If it does not fit, it has too many columns."
  - "Never mark more than one cup as best. On a tie, the most recent wins."
  - "Never name the bag when the coffee has only been bought once. One bag needs no telling apart."
  - "Never include a café cup. It has no recipe to compare."
---
## Use When
On a coffee's page, to answer "what did I use last time, and what worked best?"

## Anatomy
- **Heading row**: the column names in small capitals, once, at the top. They take the tighter `letter-spacing.wide`, so five headings fit a 320px screen.
- **A row per cup**, newest first:
  - a small line saying when, on what brewer, and how it tasted;
  - the recipe numbers, each under its heading;
  - the rating at the right;
  - optionally, the cup's "next time" note underneath.
- **Best cup**: a thin crema bar down the row's left edge and a "Best" tag.
- **Bag line**, only when the coffee's cups come from more than one bag: a quiet line in small capitals above each run of cups from one bag. It names the bag at the left ("Roasted Nov 24") and gives that bag's verdict at the right ("Verdict 8.5", or "No verdict yet").

## Behavior
- The columns share the width equally, with the rating at the right. Four recipe columns fit a 320px screen.
- `--kx-history-cols` sets the number of recipe columns. Pour-over and immersion use grind, dose, water, time. Espresso uses grind, dose, yield, time. A drip machine uses dose, water, milk.
- With Weights and times off, a column that would be all dashes is left out. When that leaves none, the brewer's name stands beside the rating.
- Numbers are tabular, so a column reads straight down.
- Each row is a link to its cup, washed edge to edge on hover and press.
- **Lit**: the row of a cup you just saved is washed with `color.state.modified-bg` while its Toast shows, as a List row is.
- Cups stay newest first. A bag line appears wherever the bag changes from one row to the next, so two bags open at once each get their runs named.

## Accessibility
- It is a list of links, not a table: each row is read as one sentence, with a hidden label before every number ("Grind 0.8.1, Dose 18.0").
- The heading row is for the eye only and is hidden from assistive technology, because every number carries its own label.
- "Best" is a word, never the bar alone.
- A bag line is plain text in the list, read before the cups under it.

```html render
<div class="kx-demo kx-demo--phone">
  <p class="kx-demo__note">Pour-over, with the best cup and a note</p>
  <section class="kx-group">
    <h4 class="kx-group__title">V60 cups</h4>
    <div class="kx-card kx-history">
      <div class="kx-history__head" aria-hidden="true"><span>Grind</span><span>Dose</span><span>Water</span><span>Time</span><span>Rating</span></div>
      <ul class="kx-history__list">
        <li><a class="kx-history__row kx-history__row--best" href="#c-24-cup-history">
          <span class="kx-history__cap">Dec 6 &middot; V60 &middot; balanced <span class="kx-tag kx-tag--strong">Best</span></span>
          <span><span class="kx-vh">Grind </span>0.8.1</span><span><span class="kx-vh">Dose </span>18.0</span><span><span class="kx-vh">Water </span>290</span><span><span class="kx-vh">Time </span>2:45</span>
          <span class="kx-figure"><span class="kx-vh">Rating </span>9.0</span>
        </a></li>
        <li><a class="kx-history__row" href="#c-24-cup-history">
          <span class="kx-history__cap">Dec 4 &middot; V60 &middot; sour</span>
          <span><span class="kx-vh">Grind </span>0.8.4</span><span><span class="kx-vh">Dose </span>18.0</span><span><span class="kx-vh">Water </span>290</span><span><span class="kx-vh">Time </span>2:30</span>
          <span class="kx-figure"><span class="kx-vh">Rating </span>7.5</span>
          <span class="kx-history__note">Next time: three clicks finer.</span>
        </a></li>
        <li><a class="kx-history__row" href="#c-24-cup-history">
          <span class="kx-history__cap">Dec 2 &middot; V60 &middot; sour</span>
          <span><span class="kx-vh">Grind </span>0.8.4</span><span><span class="kx-vh">Dose </span>18.0</span><span><span class="kx-vh">Water </span>300</span><span><span class="kx-vh">Time </span>2:35</span>
          <span class="kx-figure"><span class="kx-vh">Rating </span>7.0</span>
        </a></li>
        <li><a class="kx-history__row" href="#c-24-cup-history">
          <span class="kx-history__cap">Nov 29 &middot; V60 &middot; weak</span>
          <span><span class="kx-vh">Grind </span>0.9.0</span><span><span class="kx-vh">Dose </span>18.0</span><span><span class="kx-vh">Water </span>290</span><span><span class="kx-vh">Time </span>2:20</span>
          <span class="kx-figure"><span class="kx-vh">Rating </span>6.0</span>
        </a></li>
      </ul>
    </div>
  </section>
</div>
```

```html render
<div class="kx-demo kx-demo--phone">
  <p class="kx-demo__note">Espresso, with a cup not rated yet</p>
  <section class="kx-group">
    <h4 class="kx-group__title">Espresso cups</h4>
    <div class="kx-card kx-history">
      <div class="kx-history__head" aria-hidden="true"><span>Grind</span><span>Dose</span><span>Yield</span><span>Time</span><span>Rating</span></div>
      <ul class="kx-history__list">
        <li><a class="kx-history__row" href="#c-24-cup-history">
          <span class="kx-history__cap">Today &middot; Cortado, oat</span>
          <span><span class="kx-vh">Grind </span>2.4</span><span><span class="kx-vh">Dose </span>18.0</span><span><span class="kx-vh">Yield </span>38.5</span><span><span class="kx-vh">Time </span>0:29</span>
          <span class="kx-figure" data-empty><span aria-hidden="true">&ndash;</span><span class="kx-vh">Not rated</span></span>
        </a></li>
        <li><a class="kx-history__row kx-history__row--best" href="#c-24-cup-history">
          <span class="kx-history__cap">Dec 5 &middot; Straight &middot; balanced <span class="kx-tag kx-tag--strong">Best</span></span>
          <span><span class="kx-vh">Grind </span>2.4</span><span><span class="kx-vh">Dose </span>18.0</span><span><span class="kx-vh">Yield </span>36.0</span><span><span class="kx-vh">Time </span>0:28</span>
          <span class="kx-figure"><span class="kx-vh">Rating </span>8.5</span>
        </a></li>
        <li><a class="kx-history__row" href="#c-24-cup-history">
          <span class="kx-history__cap">Dec 3 &middot; Straight &middot; bitter</span>
          <span><span class="kx-vh">Grind </span>2.2</span><span><span class="kx-vh">Dose </span>18.0</span><span><span class="kx-vh">Yield </span>36.0</span><span><span class="kx-vh">Time </span>0:34</span>
          <span class="kx-figure"><span class="kx-vh">Rating </span>6.5</span>
        </a></li>
      </ul>
    </div>
  </section>
</div>
```

```html render
<div class="kx-demo kx-demo--phone">
  <p class="kx-demo__note">A coffee bought twice: each bag's cups, under its own line</p>
  <section class="kx-group">
    <h4 class="kx-group__title">V60 cups</h4>
    <div class="kx-card kx-history">
      <div class="kx-history__head" aria-hidden="true"><span>Grind</span><span>Dose</span><span>Water</span><span>Time</span><span>Rating</span></div>
      <ul class="kx-history__list">
        <li><div class="kx-history__bag"><span>Roasted Nov 24</span><span>Verdict 8.5</span></div>
        <a class="kx-history__row kx-history__row--best" href="#c-24-cup-history">
          <span class="kx-history__cap">Dec 6 &middot; balanced <span class="kx-tag kx-tag--strong">Best</span></span>
          <span><span class="kx-vh">Grind </span>0.8.1</span><span><span class="kx-vh">Dose </span>18.0</span><span><span class="kx-vh">Water </span>290</span><span><span class="kx-vh">Time </span>2:45</span>
          <span class="kx-figure"><span class="kx-vh">Rating </span>9.0</span>
        </a></li>
        <li><a class="kx-history__row" href="#c-24-cup-history">
          <span class="kx-history__cap">Dec 4 &middot; sour</span>
          <span><span class="kx-vh">Grind </span>0.8.4</span><span><span class="kx-vh">Dose </span>18.0</span><span><span class="kx-vh">Water </span>290</span><span><span class="kx-vh">Time </span>2:30</span>
          <span class="kx-figure"><span class="kx-vh">Rating </span>7.5</span>
        </a></li>
        <li><div class="kx-history__bag"><span>Roasted Oct 2</span><span>Verdict 7.0</span></div>
        <a class="kx-history__row" href="#c-24-cup-history">
          <span class="kx-history__cap">Oct 20 &middot; balanced</span>
          <span><span class="kx-vh">Grind </span>0.8.2</span><span><span class="kx-vh">Dose </span>18.0</span><span><span class="kx-vh">Water </span>300</span><span><span class="kx-vh">Time </span>2:50</span>
          <span class="kx-figure"><span class="kx-vh">Rating </span>7.5</span>
        </a></li>
        <li><a class="kx-history__row" href="#c-24-cup-history">
          <span class="kx-history__cap">Oct 12 &middot; bitter</span>
          <span><span class="kx-vh">Grind </span>0.7.8</span><span><span class="kx-vh">Dose </span>18.0</span><span><span class="kx-vh">Water </span>300</span><span><span class="kx-vh">Time </span>3:05</span>
          <span class="kx-figure"><span class="kx-vh">Rating </span>7.0</span>
        </a></li>
      </ul>
    </div>
  </section>
</div>
```
