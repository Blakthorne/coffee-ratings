---
name: Page header
purpose: Says which screen this is, and holds its one action and the way back.
variants: [main screen, Home, inner page, coffee page]
states: [default]
sizes: [md]
tokens:
  title: color.text.primary
  title-face: font.display
  title-size: font-size.heading
  wordmark: color.text.brand
  wordmark-size: font-size.title
  wordmark-tracking: letter-spacing.wordmark
  buttons: color.text.primary
  height: size.control-lg
  gutter: space.md
relationships:
  - "Its buttons are ghost icon Buttons, drawn in the text color."
  - "On a coffee's page the Coffee label is the title, so the header holds only Back and Edit."
  - "A main screen ends in the Tab bar; an inner form ends in the Save bar."
donts:
  - "Never pin the header to the top. It scrolls away, so the content has the whole screen."
  - "Never put more than one action beside the title. A second one goes in the page."
  - "Never put the page's main action here. The top corner is the hardest place to reach; the main action is at the bottom."
  - "Never set a title in capitals, except the wordmark."
  - "Never show both a title and a Coffee label on one screen."
---
## Use When
At the top of every screen.

## Anatomy
One row with no fill and no rule: it is the page's own heading, not a bar.

- **Main screen**: the screen's name in the display face at the left, and one icon button at the right.
- **Home**: the Dialed wordmark in place of a name, and the gear at the right.
- **Inner page**: a Back button, then the page's name.
- **Coffee page**: Back at the left and Edit at the right, with nothing between. The Coffee label below is the title.

## Behavior
- The header scrolls away with the page. Back is still one tap away on a phone: the tab bar or the system gesture.
- A long title wraps onto a second line; the buttons stay level with the first.
- The row pads its top by the phone's status-bar area.

## Accessibility
- The title is the page's `h1`. On a coffee's page the label's name is the `h1` instead.
- Every icon button has a name that says where it goes or what it does: "Back to Coffees", "Add a coffee".
- Each button is `size.control-md` square.

```html render
<div class="kx-demo kx-demo--screen kx-demo--short">
  <p class="kx-demo__note">A main screen</p>
  <div class="kx-page">
    <header class="kx-header">
      <p class="kx-header__title">Coffees</p>
      <a class="kx-btn kx-btn--ghost kx-btn--icon" href="#c-31-page-header" aria-label="Add a coffee"><span class="kx-icon kx-icon--add" aria-hidden="true"></span></a>
    </header>
    <div class="kx-page__body">
      <ul class="kx-card kx-rows">
        <li><a class="kx-row" href="#c-31-page-header"><span class="kx-row__main"><span class="kx-row__title">Hambela Natural</span><span class="kx-row__sub">North Lantern Roasters &middot; Ethiopia &middot; Natural</span></span><span class="kx-figure"><span class="kx-vh">Rating </span>8.5</span></a></li>
        <li><a class="kx-row" href="#c-31-page-header"><span class="kx-row__main"><span class="kx-row__title">Kiamabara AA</span><span class="kx-row__sub">North Lantern Roasters &middot; Kenya &middot; Washed</span></span><span class="kx-figure"><span class="kx-vh">Rating </span>7.5</span></a></li>
      </ul>
    </div>
  </div>
</div>
```

```html render
<div class="kx-demo kx-demo--screen kx-demo--short">
  <p class="kx-demo__note">Home</p>
  <div class="kx-page">
    <header class="kx-header">
      <p class="kx-header__title kx-header__title--wordmark">Dialed</p>
      <a class="kx-btn kx-btn--ghost kx-btn--icon" href="#c-31-page-header" aria-label="Gear and settings"><span class="kx-icon kx-icon--settings" aria-hidden="true"></span></a>
    </header>
    <div class="kx-page__body">
      <ul class="kx-card kx-rows">
        <li><a class="kx-row" href="#c-31-page-header"><span class="kx-row__main"><span class="kx-row__title">Hambela Natural</span><span class="kx-row__sub">Opened Dec 1 &middot; 6 cups</span></span><span class="kx-figure"><span class="kx-vh">Rating </span>8.5</span></a></li>
      </ul>
    </div>
  </div>
</div>
```

```html render
<div class="kx-demo kx-demo--screen kx-demo--short">
  <p class="kx-demo__note">An inner page</p>
  <div class="kx-page">
    <header class="kx-header kx-header--back">
      <a class="kx-btn kx-btn--ghost kx-btn--icon" href="#c-31-page-header" aria-label="Back to Home"><span class="kx-icon kx-icon--back" aria-hidden="true"></span></a>
      <p class="kx-header__title">Log a cup</p>
    </header>
    <div class="kx-page__body">
      <article class="kx-label kx-label--compact">
        <div class="kx-label__frame">
          <p class="kx-label__roaster">North Lantern Roasters</p>
          <p class="kx-label__name">Hambela Natural</p>
          <p class="kx-label__origin">Roasted Nov 24 &middot; Best 9.0</p>
        </div>
      </article>
    </div>
  </div>
</div>
```

```html render
<div class="kx-demo kx-demo--screen kx-demo--short">
  <p class="kx-demo__note">A coffee's page: the label is the title</p>
  <div class="kx-page">
    <header class="kx-header kx-header--back">
      <a class="kx-btn kx-btn--ghost kx-btn--icon" href="#c-31-page-header" aria-label="Back to Coffees"><span class="kx-icon kx-icon--back" aria-hidden="true"></span></a>
      <span class="kx-header__space"></span>
      <a class="kx-btn kx-btn--ghost kx-btn--icon" href="#c-31-page-header" aria-label="Edit this coffee"><span class="kx-icon kx-icon--edit" aria-hidden="true"></span></a>
    </header>
    <div class="kx-page__body">
      <article class="kx-label">
        <div class="kx-label__frame">
          <p class="kx-label__roaster">North Lantern Roasters</p>
          <span class="kx-label__rule" aria-hidden="true"><i></i></span>
          <p class="kx-label__name">Hambela Natural</p>
          <p class="kx-label__origin">Ethiopia &middot; Guji &middot; Natural</p>
          <dl class="kx-label__figures">
            <div><dt>Best</dt><dd>9.0</dd></div>
            <div class="kx-label__verdict"><dt>Verdict</dt><dd>8.5</dd></div>
            <div><dt>Average</dt><dd>8.3</dd></div>
          </dl>
          <p class="kx-label__notes">blueberry &middot; jasmine &middot; cocoa</p>
        </div>
      </article>
    </div>
  </div>
</div>
```
