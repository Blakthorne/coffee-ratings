---
name: Page header
purpose: Says which screen this is, and holds its one action and the way back.
variants: [main screen, Home, inner page, form, coffee page]
states: [at rest, page scrolled under it]
sizes: [md]
tokens:
  title: color.text.primary
  title-face: font.display
  title-size: font-size.heading
  wordmark: color.text.brand
  wordmark-size: font-size.title
  wordmark-tracking: letter-spacing.wordmark
  buttons: color.text.primary
  late-title-size: font-size.title
  veil: color.surface.veil
  veil-blur: size.bar-blur
  veil-edge: color.border.subtle
  height: size.control-lg
  gutter: space.md
  layer: z.header
relationships:
  - "Its buttons are ghost icon Buttons, drawn in the text color."
  - "On a coffee's page the Coffee label is the title, so the header holds Back, Edit, and the coffee's name once the label has scrolled away."
  - "A main screen ends in the Tab bar; a form ends in the Save bar, and its way out is the close Icon, not Back."
donts:
  - "Never let the header scroll away. Back and the page's name are always at the top."
  - "Never fill the header while the page is at its top. The veil is for when something passes under it."
  - "Never put a Back arrow on a form. A form rose over the page, so it closes with the X."
  - "Never put more than one action beside the title. A second one goes in the page."
  - "Never put the page's main action here. The top corner is the hardest place to reach; the main action is at the bottom."
  - "Never set a title in capitals, except the wordmark."
  - "Never show both a title and a Coffee label on one screen."
---
## Use When
At the top of every screen.

## Anatomy
One row at the top of the page. At rest it has no fill and no rule: it reads as the page's own heading.

- **Main screen**: the screen's name in the display face at the left, and one icon button at the right.
- **Home**: the Dialed wordmark in place of a name, and the gear at the right.
- **Inner page**: a Back button, then the page's name.
- **Form**: the close Icon (an X) in Back's place, then the form's name. A form rises over the page it came from, so it is closed, not gone back from.
- **Coffee page**: Back at the left and Edit at the right. The Coffee label below is the title, so the space between holds a *late title*: the coffee's name, out of sight until the label has scrolled under the header.

## Behavior
- The header stays at the top while the page scrolls under it, so Back and the page's name are never out of reach.
- Once the page has moved under it, a veil fades in behind the row: `surface.veil` (the page's own color, nearly solid), blurring what passes beneath by `size.bar-blur`, with a hairline along its lower edge. The veil is fully there after `space.lg` of scrolling. A page too short to scroll never shows it.
- The veil takes the page's color, not a raised one, so it runs on from the strip behind the phone's clock without a seam.
- The late title fades in between three and four steps of `space.2xl` of scrolling, which is where a Coffee label's name passes under the header.
- The fade follows the scroll itself: it is not timed, and scrolling back up undoes it.
- A long title wraps onto a second line; the buttons stay level with the first. A late title stays on one line and is cut short with an ellipsis.
- The row pads its top by the phone's status-bar area.
- Back and the X step back through the phone's history when they lead to the page you came from. See Navigation, "Back means back".

## Accessibility
- The title is the page's `h1`. On a coffee's page the label's name is the `h1` instead, and the late title is hidden from assistive technology: it repeats the heading for the eye only.
- The X on a form keeps Back's name. It still says where it leads: "Back to Coffees".
- A browser that cannot tie the veil to scrolling keeps the veil up all the time, so nothing ever shows through the header.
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
  <p class="kx-demo__note">A form closes with the X</p>
  <div class="kx-page">
    <header class="kx-header kx-header--back">
      <a class="kx-btn kx-btn--ghost kx-btn--icon" href="#c-31-page-header" aria-label="Back to Coffees"><span class="kx-icon kx-icon--close" aria-hidden="true"></span></a>
      <p class="kx-header__title">Add a coffee</p>
    </header>
    <div class="kx-page__body">
      <div class="kx-card kx-rows">
        <div class="kx-field"><label class="kx-field__label" for="ex-header-roaster">Roaster</label><input class="kx-input" id="ex-header-roaster" type="text" value="North Lantern Roasters"></div>
      </div>
    </div>
  </div>
</div>
```

```html render
<div class="kx-demo kx-demo--screen">
  <p class="kx-demo__note">A coffee's page: scroll it. The header fills in, then takes the coffee's name</p>
  <div class="kx-demo__scroll">
  <div class="kx-page">
    <header class="kx-header kx-header--back">
      <a class="kx-btn kx-btn--ghost kx-btn--icon" href="#c-31-page-header" aria-label="Back to Coffees"><span class="kx-icon kx-icon--back" aria-hidden="true"></span></a>
      <p class="kx-header__title kx-header__title--late" aria-hidden="true">Hambela Natural</p>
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
      <section class="kx-group">
        <h4 class="kx-group__title">About</h4>
        <dl class="kx-card kx-facts">
          <div class="kx-facts__row"><dt>Variety</dt><dd>Heirloom</dd></div>
          <div class="kx-facts__row"><dt>Altitude</dt><dd>2,050 m</dd></div>
          <div class="kx-facts__row"><dt>Roast</dt><dd>Light, for filter</dd></div>
          <div class="kx-facts__row"><dt>Harvest</dt><dd>2026</dd></div>
        </dl>
      </section>
      <section class="kx-group">
        <h4 class="kx-group__title">Bags</h4>
        <ul class="kx-card kx-rows">
          <li><a class="kx-row" href="#c-31-page-header"><span class="kx-row__main"><span class="kx-row__title">Roasted Nov 24</span><span class="kx-row__sub">Opened Dec 1 &middot; 6 cups &middot; average 8.3</span></span><span class="kx-figure"><span class="kx-vh">Verdict </span>8.5</span></a></li>
          <li><a class="kx-row" href="#c-31-page-header"><span class="kx-row__main"><span class="kx-row__title">Roasted Oct 2</span><span class="kx-row__sub">Finished Oct 30 &middot; 9 cups &middot; average 7.2</span></span><span class="kx-figure"><span class="kx-vh">Verdict </span>7.0</span></a></li>
          <li><a class="kx-row" href="#c-31-page-header"><span class="kx-row__main"><span class="kx-row__title">Add a bag</span></span><span class="kx-row__end"><span class="kx-icon kx-icon--add" aria-hidden="true"></span></span></a></li>
        </ul>
      </section>
    </div>
  </div>
  </div>
</div>
```
