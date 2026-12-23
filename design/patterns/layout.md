## Layout

One column, built for a phone and centered on anything wider.

### The page
- `kx-page` is the column: never wider than `size.column`, with `space.md` gutters and `space.lg` between groups.
- Top to bottom: the Page header, a Banner if there is one, the content, and one fixed bar. The header stays at the top while the rest scrolls under it.
- The bar is the Tab bar on every screen you browse and the Save bar on every form. Never both, never neither.
- The page pads its end, so the last thing on it scrolls clear of the bar and of the Log button.
- The page is as tall as the screen, and no taller unless there is more to show, so a page with little on it does not scroll. That is `100dvh`, except when opened from an Android home screen: Chrome counts the status bar in it there, so the page and a Sheet take their height from the window instead.
- On a wide screen the column centers on `surface.stage`. No page uses a second column yet.

### Page templates

| Page | Top to bottom | Bar |
|---|---|---|
| Home | Wordmark and gear, Open bags, Not rated yet, Recent cups (a blank label first, until the first cup) | Tabs |
| Coffees | Title and Add, search, filter chips, the list | Tabs |
| A coffee | Back and Edit, Coffee label, photos, About, Bags (each ending in its verdict), one Cup history per brew family | Tabs |
| A bag | Back, title and More, its facts (with the average and best of its own cups), Verdict, Log a cup and Finish, its cups | Tabs |
| Add a coffee | Close and title, Photos, The coffee, Your bag | Save |
| Cup form | Close and title, the "next time" note, compact Coffee label, Recipe, How was it, Notes, Photos; When on an edit | Save |
| Places | Title and Add, Favorites, Want to visit, Visited | Tabs |
| A place | Back, title and Edit, About, photos, Cups here | Tabs |
| Insights | Title, then one group of Bar rows per question | Tabs |
| Gear | Back and title, Brewers, Grinders, Measuring (the Weights and times switch) | Tabs |
| Recipes, Settings | Back and title, grouped rows | Tabs |

### Rules
- **One label per screen.** Only a coffee's page and the cup form carry a Coffee label.
- **Most used first.** On Home, open bags come before history, because the usual visit is to log the next cup of a bag already open.
- **A section with nothing in it is left out**, unless it is the reason the page exists. Then it shows an Empty state.
- **A coffee's figure in a list** is its verdict, or its average until it has one.
- **A verdict belongs to a bag.** A coffee bought again has one verdict per bag, each on its own bag's row. The coffee itself shows the newest of them, on its label and in lists; nothing is averaged across bags. A coffee with no bags, one only ever had at a café, keeps a single verdict of its own.
- **A bag's row ends in its verdict**, the way a cup's row ends in its rating, with a dash until it has one. Once the bag has cups, its small line gives their count and average: "Opened Dec 1 · 3 cups · average 8.2".
- **Not rated yet covers both.** On Home it lists cups with no rating, then finished bags with no verdict.
- **A list narrows with chips.** Under the Coffees search, Flavor chips filter to want to try, buy again, open bags, and 8 and up. Roaster, country and process are found by the search.
- **Nothing sits in a top corner that is used every day.** The header's one button is for the occasional thing: add, edit, settings.
- **The document takes the page's color on a phone.** Pulling past either end of a page shows `surface.page`, never the darker stage.

### Home
```html render
<div class="kx-demo kx-demo--screen kx-demo--tall" data-demo-tabs>
  <div class="kx-demo__scroll">
    <div class="kx-page kx-page--tabs">
      <header class="kx-header">
        <p class="kx-header__title kx-header__title--wordmark">Dialed</p>
        <a class="kx-btn kx-btn--ghost kx-btn--icon" href="#p-layout" aria-label="Gear and settings"><span class="kx-icon kx-icon--settings" aria-hidden="true"></span></a>
      </header>
      <div class="kx-page__body">
        <section class="kx-group">
          <h4 class="kx-group__title">Open bags</h4>
          <ul class="kx-card kx-rows">
            <li><a class="kx-row" href="#p-layout"><span class="kx-row__main"><span class="kx-row__title">Hambela Natural</span><span class="kx-row__sub">Opened Dec 1 &middot; 6 cups &middot; last one 9.0</span></span><span class="kx-row__end"><span class="kx-icon kx-icon--add" aria-hidden="true"></span><span class="kx-vh">Log a cup of this</span></span></a></li>
            <li><a class="kx-row" href="#p-layout"><span class="kx-row__main"><span class="kx-row__title">Daterra Sweet Blue</span><span class="kx-row__sub">Opened today &middot; 1 cup</span></span><span class="kx-row__end"><span class="kx-icon kx-icon--add" aria-hidden="true"></span><span class="kx-vh">Log a cup of this</span></span></a></li>
          </ul>
          <p class="kx-group__note">Tap a bag to log your next cup of it.</p>
        </section>
        <section class="kx-group">
          <h4 class="kx-group__title">Not rated yet</h4>
          <ul class="kx-card kx-rows">
            <li><a class="kx-row" href="#p-layout"><span class="kx-row__main"><span class="kx-row__title">Cortado</span><span class="kx-row__sub">This morning &middot; Daterra Sweet Blue</span></span><span class="kx-figure" data-empty><span aria-hidden="true">&ndash;</span><span class="kx-vh">Not rated</span></span></a></li>
          </ul>
        </section>
        <section class="kx-group">
          <h4 class="kx-group__title">Recent cups</h4>
          <ul class="kx-card kx-rows">
            <li><a class="kx-row" href="#p-layout"><span class="kx-row__main"><span class="kx-row__title">V60 &middot; 18 g to 290 g</span><span class="kx-row__sub">Yesterday &middot; Hambela Natural</span></span><span class="kx-figure"><span class="kx-vh">Rating </span>9.0</span></a></li>
            <li><a class="kx-row" href="#p-layout"><span class="kx-row__main"><span class="kx-row__title">Cortado</span><span class="kx-row__sub">Friday &middot; Corner Counter</span></span><span class="kx-figure"><span class="kx-vh">Rating </span>7.0</span></a></li>
            <li><a class="kx-row" href="#p-layout"><span class="kx-row__main"><span class="kx-row__title">AeroPress &middot; 15 g to 230 g</span><span class="kx-row__sub">Thursday &middot; Hambela Natural</span></span><span class="kx-figure"><span class="kx-vh">Rating </span>6.5</span></a></li>
            <li><a class="kx-row" href="#p-layout"><span class="kx-row__main"><span class="kx-row__title">V60 &middot; 18 g to 300 g</span><span class="kx-row__sub">Wednesday &middot; Hambela Natural</span></span><span class="kx-figure"><span class="kx-vh">Rating </span>7.0</span></a></li>
          </ul>
        </section>
      </div>
    </div>
  </div>
  <nav class="kx-tabbar" aria-label="Main">
    <a class="kx-tabbar__tab" href="#p-layout" aria-current="page"><span class="kx-tabbar__marker" aria-hidden="true"></span><span class="kx-icon kx-icon--lg kx-icon--home" aria-hidden="true"></span>Home</a>
    <a class="kx-tabbar__tab" href="#p-layout"><span class="kx-icon kx-icon--lg kx-icon--coffees" aria-hidden="true"></span>Coffees</a>
    <a class="kx-tabbar__log" href="#p-layout"><span class="kx-tabbar__disc"><span class="kx-icon kx-icon--lg kx-icon--add" aria-hidden="true"></span></span>Log</a>
    <a class="kx-tabbar__tab" href="#p-layout"><span class="kx-icon kx-icon--lg kx-icon--places" aria-hidden="true"></span>Places</a>
    <a class="kx-tabbar__tab" href="#p-layout"><span class="kx-icon kx-icon--lg kx-icon--insights" aria-hidden="true"></span>Insights</a>
  </nav>
</div>
```

### A coffee
```html render
<div class="kx-demo kx-demo--screen kx-demo--tall">
  <div class="kx-demo__scroll">
    <div class="kx-page kx-page--tabs">
      <header class="kx-header kx-header--back">
        <a class="kx-btn kx-btn--ghost kx-btn--icon" href="#p-layout" aria-label="Back to Coffees"><span class="kx-icon kx-icon--back" aria-hidden="true"></span></a>
        <span class="kx-header__space"></span>
        <a class="kx-btn kx-btn--ghost kx-btn--icon" href="#p-layout" aria-label="Edit this coffee"><span class="kx-icon kx-icon--edit" aria-hidden="true"></span></a>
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
            <p class="kx-label__mark kx-label__mark--yes"><span class="kx-icon kx-icon--sm kx-icon--check" aria-hidden="true"></span>Buy again</p>
          </div>
        </article>
        <ul class="kx-thumbs">
          <li><a class="kx-thumb" href="#p-layout"><span class="kx-photo__img kx-demo__photo" role="img" aria-label="The bag, front"><span class="kx-icon kx-icon--lg kx-icon--image" aria-hidden="true"></span></span></a></li>
          <li><a class="kx-thumb" href="#p-layout"><span class="kx-photo__img kx-demo__photo" role="img" aria-label="The bag, back"><span class="kx-icon kx-icon--lg kx-icon--image" aria-hidden="true"></span></span></a></li>
          <li><a class="kx-thumb" href="#p-layout"><span class="kx-photo__img kx-demo__photo" role="img" aria-label="The beans"><span class="kx-icon kx-icon--lg kx-icon--image" aria-hidden="true"></span></span></a></li>
        </ul>
        <section class="kx-group">
          <h4 class="kx-group__title">About</h4>
          <dl class="kx-card kx-facts">
            <div class="kx-facts__row"><dt>Variety</dt><dd>Heirloom</dd></div>
            <div class="kx-facts__row"><dt>Altitude</dt><dd>2,050 m</dd></div>
            <div class="kx-facts__row"><dt>Roast</dt><dd>Light, for filter</dd></div>
          </dl>
        </section>
        <section class="kx-group">
          <h4 class="kx-group__title">Bags</h4>
          <ul class="kx-card kx-rows">
            <li><a class="kx-row" href="#p-layout"><span class="kx-row__main"><span class="kx-row__title">Roasted Nov 24</span><span class="kx-row__sub">Opened Dec 1 &middot; 250 g &middot; $21.50</span></span><span class="kx-row__end"><span class="kx-tag">open</span></span></a></li>
            <li><a class="kx-row" href="#p-layout"><span class="kx-row__main"><span class="kx-row__title">Roasted Oct 2</span><span class="kx-row__sub">Finished Oct 30 &middot; 250 g</span></span></a></li>
          </ul>
        </section>
        <section class="kx-group">
          <h4 class="kx-group__title">V60 cups</h4>
          <div class="kx-card kx-history">
            <div class="kx-history__head" aria-hidden="true"><span>Grind</span><span>Dose</span><span>Water</span><span>Time</span><span>Rating</span></div>
            <ul class="kx-history__list">
              <li><a class="kx-history__row kx-history__row--best" href="#p-layout">
                <span class="kx-history__cap">Dec 6 &middot; V60 &middot; balanced <span class="kx-tag kx-tag--strong">Best</span></span>
                <span><span class="kx-vh">Grind </span>0.8.1</span><span><span class="kx-vh">Dose </span>18.0</span><span><span class="kx-vh">Water </span>290</span><span><span class="kx-vh">Time </span>2:45</span>
                <span class="kx-figure"><span class="kx-vh">Rating </span>9.0</span>
              </a></li>
              <li><a class="kx-history__row" href="#p-layout">
                <span class="kx-history__cap">Dec 4 &middot; V60 &middot; sour</span>
                <span><span class="kx-vh">Grind </span>0.8.4</span><span><span class="kx-vh">Dose </span>18.0</span><span><span class="kx-vh">Water </span>290</span><span><span class="kx-vh">Time </span>2:30</span>
                <span class="kx-figure"><span class="kx-vh">Rating </span>7.5</span>
                <span class="kx-history__note">Next time: three clicks finer.</span>
              </a></li>
              <li><a class="kx-history__row" href="#p-layout">
                <span class="kx-history__cap">Dec 2 &middot; V60 &middot; sour</span>
                <span><span class="kx-vh">Grind </span>0.8.4</span><span><span class="kx-vh">Dose </span>18.0</span><span><span class="kx-vh">Water </span>300</span><span><span class="kx-vh">Time </span>2:35</span>
                <span class="kx-figure"><span class="kx-vh">Rating </span>7.0</span>
              </a></li>
            </ul>
          </div>
        </section>
      </div>
    </div>
  </div>
  <nav class="kx-tabbar" aria-label="Main">
    <a class="kx-tabbar__tab" href="#p-layout"><span class="kx-icon kx-icon--lg kx-icon--home" aria-hidden="true"></span>Home</a>
    <a class="kx-tabbar__tab" href="#p-layout" aria-current="page"><span class="kx-tabbar__marker" aria-hidden="true"></span><span class="kx-icon kx-icon--lg kx-icon--coffees" aria-hidden="true"></span>Coffees</a>
    <a class="kx-tabbar__log" href="#p-layout"><span class="kx-tabbar__disc"><span class="kx-icon kx-icon--lg kx-icon--add" aria-hidden="true"></span></span>Log</a>
    <a class="kx-tabbar__tab" href="#p-layout"><span class="kx-icon kx-icon--lg kx-icon--places" aria-hidden="true"></span>Places</a>
    <a class="kx-tabbar__tab" href="#p-layout"><span class="kx-icon kx-icon--lg kx-icon--insights" aria-hidden="true"></span>Insights</a>
  </nav>
</div>
```

### Insights
```html render
<div class="kx-demo kx-demo--screen kx-demo--tall">
  <div class="kx-demo__scroll">
    <div class="kx-page kx-page--tabs">
      <header class="kx-header">
        <p class="kx-header__title">Insights</p>
      </header>
      <div class="kx-page__body">
        <section class="kx-group">
          <h4 class="kx-group__title">By origin</h4>
          <ul class="kx-card kx-bars">
            <li><a class="kx-bar" href="#p-layout" style="--kx-bar: 86%"><span class="kx-bar__label">Ethiopia</span><span class="kx-bar__count">12 cups</span><span class="kx-figure"><span class="kx-vh">Average </span>8.6</span><span class="kx-bar__track" aria-hidden="true"></span></a></li>
            <li><a class="kx-bar" href="#p-layout" style="--kx-bar: 81%"><span class="kx-bar__label">Kenya</span><span class="kx-bar__count">7 cups</span><span class="kx-figure"><span class="kx-vh">Average </span>8.1</span><span class="kx-bar__track" aria-hidden="true"></span></a></li>
            <li><a class="kx-bar" href="#p-layout" style="--kx-bar: 78%"><span class="kx-bar__label">Colombia</span><span class="kx-bar__count">9 cups</span><span class="kx-figure"><span class="kx-vh">Average </span>7.8</span><span class="kx-bar__track" aria-hidden="true"></span></a></li>
          </ul>
        </section>
        <section class="kx-group">
          <h4 class="kx-group__title">By process</h4>
          <ul class="kx-card kx-bars">
            <li><a class="kx-bar" href="#p-layout" style="--kx-bar: 85%"><span class="kx-bar__label">Natural</span><span class="kx-bar__count">10 cups</span><span class="kx-figure"><span class="kx-vh">Average </span>8.5</span><span class="kx-bar__track" aria-hidden="true"></span></a></li>
            <li><a class="kx-bar" href="#p-layout" style="--kx-bar: 79%"><span class="kx-bar__label">Washed</span><span class="kx-bar__count">16 cups</span><span class="kx-figure"><span class="kx-vh">Average </span>7.9</span><span class="kx-bar__track" aria-hidden="true"></span></a></li>
          </ul>
          <p class="kx-group__note">Groups with fewer than three cups are left out.</p>
        </section>
        <section class="kx-group">
          <h4 class="kx-group__title">Your favorites</h4>
          <ul class="kx-card kx-rows">
            <li><a class="kx-row" href="#p-layout"><span class="kx-row__main"><span class="kx-row__title">Gesha Village Lot 86</span><span class="kx-row__sub">Tidewater Coffee &middot; Ethiopia &middot; Washed</span></span><span class="kx-figure"><span class="kx-vh">Rating </span>9.5</span></a></li>
            <li><a class="kx-row" href="#p-layout"><span class="kx-row__main"><span class="kx-row__title">La Esperanza Pink Bourbon</span><span class="kx-row__sub">Tidewater Coffee &middot; Colombia &middot; Washed</span></span><span class="kx-figure"><span class="kx-vh">Rating </span>9.0</span></a></li>
          </ul>
        </section>
      </div>
    </div>
  </div>
  <nav class="kx-tabbar" aria-label="Main">
    <a class="kx-tabbar__tab" href="#p-layout"><span class="kx-icon kx-icon--lg kx-icon--home" aria-hidden="true"></span>Home</a>
    <a class="kx-tabbar__tab" href="#p-layout"><span class="kx-icon kx-icon--lg kx-icon--coffees" aria-hidden="true"></span>Coffees</a>
    <a class="kx-tabbar__log" href="#p-layout"><span class="kx-tabbar__disc"><span class="kx-icon kx-icon--lg kx-icon--add" aria-hidden="true"></span></span>Log</a>
    <a class="kx-tabbar__tab" href="#p-layout"><span class="kx-icon kx-icon--lg kx-icon--places" aria-hidden="true"></span>Places</a>
    <a class="kx-tabbar__tab" href="#p-layout" aria-current="page"><span class="kx-tabbar__marker" aria-hidden="true"></span><span class="kx-icon kx-icon--lg kx-icon--insights" aria-hidden="true"></span>Insights</a>
  </nav>
</div>
```
