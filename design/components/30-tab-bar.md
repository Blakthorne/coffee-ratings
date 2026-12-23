---
name: Tab bar
purpose: Moves between the four main screens, and starts a new cup from wherever you are.
variants: [default]
states: [default, hover, focus, pressed, current]
sizes: [md]
tokens:
  surface: color.surface.raised
  edge: color.border.subtle
  shadow: shadow.panel
  tab: color.text.secondary
  current-tab: color.text.accent
  current-marker: color.state.highlight
  hover-wash: color.action.hover-wash
  pressed-wash: color.action.pressed-wash
  log-fill: color.action.primary
  log-icon: color.action.primary-text
  log-label: color.text.secondary
  log-label-gap: space.xs
  log-size: size.control-lg
  tab-height: size.control-md
  icon: size.icon-lg
  label-size: font-size.caption
  layer: z.nav
relationships:
  - "On every screen you browse: the four main screens and the pages under them."
  - "A form shows the Save bar in its place."
  - "Gear, recipes and settings are not tabs. They open from the gear in Home's Page header."
donts:
  - "Never add a fifth destination or a More tab. Four screens and Log are the whole bar."
  - "Never show the tab bar on a form. The Save bar takes its place."
  - "Never mark the current tab by color alone. It also carries the bar above its icon."
  - "Never hide the labels. Every tab is an icon and a word."
  - "Never let content stop under the bar. A page with tabs pads its end to clear it."
---
## Use When
At the bottom of every screen that is not a form: Home, Coffees, Places, Insights, and the pages you reach from them, such as a coffee's page.

## Anatomy
A raised bar fixed to the bottom of the screen, with five equal places:

- **Four tabs**: an icon above a one-word label. The current one is crema and has a short crema bar above its icon: a `kx-tabbar__marker` inside the current tab only.
- **Log**, in the middle: a round primary button standing half above the bar, with the word "Log" under it in the tabs' color. The disc is much bigger than an icon, so the word sits `space.xs` below it, not the tabs' `space.3xs`. It opens the cup form.

## Behavior
- The bar stays put while the page scrolls under it, and pads its bottom by the phone's home-indicator area.
- Opened from an Android home screen, the strip under the bar, around the gesture handle, is the phone's to paint. It is the bar's color, so the two read as one: the manifest's `theme_color` is `color.surface.raised`.
- It holds still when you move to another screen that has it, and its marker glides to the new tab. See Motion, "Moving between screens".
- A tab takes the hover and pressed washes. Log brightens on hover and gives slightly when pressed.
- On a wide screen the bar is as wide as the column, not the window.
- On a page under a tab, that tab stays current. A coffee's page keeps Coffees lit, and tapping it goes back to the list.
- On a main screen, tapping the current tab scrolls the page back to its top, as tab bars do. It does not load the page again.
- Log starts a cup with whatever is on screen already chosen: from a coffee's page, that coffee.

## Accessibility
- A `nav` named "Main", holding five links.
- The current tab has `aria-current="page"`.
- Every target is at least `size.control-md` tall and a fifth of the screen wide. Log is `size.control-lg` across.
- Focusing Log rings the round button, not the square around it.

```html render
<div class="kx-demo kx-demo--screen" data-demo-tabs>
  <div class="kx-demo__scroll">
    <div class="kx-page kx-page--tabs">
      <header class="kx-header">
        <p class="kx-header__title kx-header__title--wordmark">Dialed</p>
        <a class="kx-btn kx-btn--ghost kx-btn--icon" href="#c-30-tab-bar" aria-label="Gear and settings"><span class="kx-icon kx-icon--settings" aria-hidden="true"></span></a>
      </header>
      <div class="kx-page__body">
        <section class="kx-group">
          <h4 class="kx-group__title">Open bags</h4>
          <ul class="kx-card kx-rows">
            <li><a class="kx-row" href="#c-30-tab-bar"><span class="kx-row__main"><span class="kx-row__title">Hambela Natural</span><span class="kx-row__sub">Opened Dec 1 &middot; 6 cups</span></span><span class="kx-figure"><span class="kx-vh">Rating </span>8.5</span></a></li>
            <li><a class="kx-row" href="#c-30-tab-bar"><span class="kx-row__main"><span class="kx-row__title">Daterra Sweet Blue</span><span class="kx-row__sub">Opened today &middot; 1 cup</span></span><span class="kx-figure" data-empty><span aria-hidden="true">&ndash;</span><span class="kx-vh">Not rated</span></span></a></li>
          </ul>
        </section>
        <section class="kx-group">
          <h4 class="kx-group__title">Recent cups</h4>
          <ul class="kx-card kx-rows">
            <li><a class="kx-row" href="#c-30-tab-bar"><span class="kx-row__main"><span class="kx-row__title">V60 &middot; 18 g to 290 g</span><span class="kx-row__sub">Yesterday &middot; Hambela Natural</span></span><span class="kx-figure"><span class="kx-vh">Rating </span>9.0</span></a></li>
            <li><a class="kx-row" href="#c-30-tab-bar"><span class="kx-row__main"><span class="kx-row__title">Cortado</span><span class="kx-row__sub">Friday &middot; Corner Counter</span></span><span class="kx-figure"><span class="kx-vh">Rating </span>7.0</span></a></li>
            <li><a class="kx-row" href="#c-30-tab-bar"><span class="kx-row__main"><span class="kx-row__title">AeroPress &middot; 15 g to 230 g</span><span class="kx-row__sub">Thursday &middot; Hambela Natural</span></span><span class="kx-figure"><span class="kx-vh">Rating </span>6.5</span></a></li>
            <li><a class="kx-row" href="#c-30-tab-bar"><span class="kx-row__main"><span class="kx-row__title">V60 &middot; 18 g to 300 g</span><span class="kx-row__sub">Wednesday &middot; Hambela Natural</span></span><span class="kx-figure"><span class="kx-vh">Rating </span>7.0</span></a></li>
            <li><a class="kx-row" href="#c-30-tab-bar"><span class="kx-row__main"><span class="kx-row__title">Flat white</span><span class="kx-row__sub">Tuesday &middot; Corner Counter</span></span><span class="kx-figure"><span class="kx-vh">Rating </span>8.0</span></a></li>
          </ul>
        </section>
      </div>
    </div>
  </div>
  <nav class="kx-tabbar" aria-label="Main">
    <a class="kx-tabbar__tab" href="#c-30-tab-bar" aria-current="page"><span class="kx-tabbar__marker" aria-hidden="true"></span><span class="kx-icon kx-icon--lg kx-icon--home" aria-hidden="true"></span>Home</a>
    <a class="kx-tabbar__tab" href="#c-30-tab-bar"><span class="kx-icon kx-icon--lg kx-icon--coffees" aria-hidden="true"></span>Coffees</a>
    <a class="kx-tabbar__log" href="#c-30-tab-bar"><span class="kx-tabbar__disc"><span class="kx-icon kx-icon--lg kx-icon--add" aria-hidden="true"></span></span>Log</a>
    <a class="kx-tabbar__tab" href="#c-30-tab-bar"><span class="kx-icon kx-icon--lg kx-icon--places" aria-hidden="true"></span>Places</a>
    <a class="kx-tabbar__tab" href="#c-30-tab-bar"><span class="kx-icon kx-icon--lg kx-icon--insights" aria-hidden="true"></span>Insights</a>
  </nav>
</div>
```
