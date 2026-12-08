## Navigation

Four main screens and a Log button, always at the bottom.

### Where everything lives

| Screen | Reached from | Bottom bar |
|---|---|---|
| Home | The Home tab | Tabs |
| Coffees | The Coffees tab | Tabs |
| A coffee | A row in Coffees or Insights | Tabs, Coffees current |
| A bag | A row on its coffee's page | Tabs, Coffees current |
| A cup | A row on Home or in a Cup history | Tabs |
| Places | The Places tab | Tabs |
| A place | A row in Places | Tabs, Places current |
| Insights | The Insights tab | Tabs |
| Gear, Recipes, Settings | The gear on Home | Tabs, Home current |
| Any form | Log, Add, or Edit | Save bar |

### Rules
- **The tab bar stays** on every screen that is not a form, with the tab you came through still lit.
- **Back goes up one level**, and its name says where: "Back to Coffees". The browser's own Back works too, because every screen has its own address.
- **Log is one tap from anywhere.** From a bag on Home or from a coffee's page it goes straight to the cup form for that coffee. From anywhere else it asks "What are you drinking?" in a Sheet: your open bags, "Something at a café", or "A new coffee".
- **The top corners hold the occasional things**: Add on a list, Edit on a page, the gear on Home. Nothing used every day lives there.
- **Destructive actions hide one level down**, in the More menu of the thing's own page, and always ask first.
- **After a form is saved** you return to the screen you started from.
- **Moving shows where you went.** The tab bar holds still between screens; a page under the one you were on slides in from the right, Back slides it away, and a form rises from the bottom and drops away when you leave it. See Motion, "Moving between screens".

### Starting a cup from Log
```html render
<div class="kx-demo kx-demo--card kx-demo--phone">
  <p class="kx-demo__note">Log, from a screen with no coffee on it</p>
  <button class="kx-btn kx-btn--secondary kx-btn--block" type="button" data-sheet-open="pt-sheet-log">Open the sheet that Log opens</button>
  <dialog class="kx-sheet" id="pt-sheet-log" aria-labelledby="pt-sheet-log-title">
    <div class="kx-sheet__body">
      <p class="kx-sheet__title" id="pt-sheet-log-title">What are you drinking?</p>
      <div class="kx-sheet__rows">
        <button class="kx-row" type="button" data-sheet-close><span class="kx-row__main"><span class="kx-row__title">Hambela Natural</span><span class="kx-row__sub">Opened Dec 1 &middot; 6 cups</span></span><span class="kx-row__end"><span class="kx-icon kx-icon--next" aria-hidden="true"></span></span></button>
        <button class="kx-row" type="button" data-sheet-close><span class="kx-row__main"><span class="kx-row__title">Daterra Sweet Blue</span><span class="kx-row__sub">Opened today &middot; 1 cup</span></span><span class="kx-row__end"><span class="kx-icon kx-icon--next" aria-hidden="true"></span></span></button>
        <button class="kx-row" type="button" data-sheet-close><span class="kx-row__main"><span class="kx-row__title">Something at a café</span></span><span class="kx-row__end"><span class="kx-icon kx-icon--places" aria-hidden="true"></span></span></button>
        <button class="kx-row" type="button" data-sheet-close><span class="kx-row__main"><span class="kx-row__title">A new coffee</span></span><span class="kx-row__end"><span class="kx-icon kx-icon--add" aria-hidden="true"></span></span></button>
      </div>
      <button class="kx-btn kx-btn--ghost kx-btn--block" type="button" data-sheet-close>Cancel</button>
    </div>
  </dialog>
</div>
```
