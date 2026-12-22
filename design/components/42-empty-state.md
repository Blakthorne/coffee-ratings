---
name: Empty state
purpose: Shows what a screen is for before there is anything in it, and how to add the first thing.
variants: [blank label, blank label with steps, one line]
states: [default]
sizes: [md]
tokens:
  frame: color.border.control
  kicker: color.text.secondary
  line: color.text.secondary
  help: color.text.secondary
  line-face: font.display
  line-size: font-size.heading
  radius: radius.surface
relationships:
  - "The blank label is the Coffee label, unfilled: dashed where the label is ruled."
  - "Ends in one secondary Button that adds the first thing."
  - "A section inside a page that has other content uses the one-line form."
donts:
  - "Never show a blank label on a screen that has anything else to show. It is for a bare screen, or one whose only content is the steps it introduces."
  - "Never blame or tease. Say what goes here and offer to add the first one."
  - "Never use a primary button in an empty state above the tab bar. There, Log is the one crema button. A screen on the way in has no tab bar, and may have one."
  - "Never show an empty state while a list is still loading."
---
## Use When
- **Blank label**: a main screen with nothing in it yet. No coffees, no places, nothing to chart.
- **Blank label with steps**: a screen on the way in that asks for something done outside Dialed, such as putting it on the home screen. The label says what for, and the steps say how.
- **One line**: one empty section on a page that has other content. A coffee with no cups yet; a search with no matches.

## Anatomy
- **Blank label**: the Coffee label's frame, drawn dashed and left unfilled. Inside: a small-capitals line saying what is missing, the rule and diamond, and one line in the display face saying what goes here. One line of help sits under it, and a secondary button beneath the label adds the first thing.
- **Blank label with steps**: the label with no button of its own, then a titled group of rows in order, one step each. A row's icon is the one to look for on the phone. A secondary button below passes on it.
- **One line**: a single sentence in the secondary text color, centered in a padded card.

## Behavior
- The blank label fills the column like the real one, and sits where the first card would.
- It is replaced by real content the moment there is some.

## Accessibility
- The small-capitals line and the display line are ordinary text, read in order.
- The button's label says exactly what it adds: "Add a coffee".
- The dashed frame is decoration.

```html render
<div class="kx-demo kx-demo--screen kx-demo--short">
  <p class="kx-demo__note">The Coffees tab on day one</p>
  <div class="kx-page">
    <header class="kx-header">
      <p class="kx-header__title">Coffees</p>
      <a class="kx-btn kx-btn--ghost kx-btn--icon" href="#c-42-empty-state" aria-label="Add a coffee"><span class="kx-icon kx-icon--add" aria-hidden="true"></span></a>
    </header>
    <div class="kx-page__body">
      <div class="kx-empty">
        <div class="kx-label kx-label--blank">
          <div class="kx-label__frame">
            <p class="kx-label__roaster">Nothing here yet</p>
            <span class="kx-label__rule" aria-hidden="true"><i></i></span>
            <p class="kx-label__name">Your first bag goes here</p>
            <p class="kx-label__notes">Let's add the one you're drinking now.</p>
          </div>
        </div>
        <a class="kx-btn kx-btn--secondary kx-btn--block" href="#c-42-empty-state"><span class="kx-icon kx-icon--add" aria-hidden="true"></span>Add a coffee</a>
      </div>
    </div>
  </div>
</div>
```

```html render
<div class="kx-demo kx-demo--phone">
  <p class="kx-demo__note">One line, for an empty section</p>
  <div class="kx-stack kx-stack--lg">
    <section class="kx-group">
      <h4 class="kx-group__title">Cups</h4>
      <div class="kx-card kx-card--pad"><p class="kx-empty__line">No cups of this one yet. Log one whenever you brew it.</p></div>
    </section>
    <section class="kx-group">
      <h4 class="kx-group__title">Results</h4>
      <div class="kx-card kx-card--pad"><p class="kx-empty__line">Nothing matches "gesha". Try a roaster or a country instead.</p></div>
    </section>
  </div>
</div>
```
