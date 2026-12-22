## Empty, Loading & Error States

### Empty
A bare main screen shows a blank label and one button. An empty section on a fuller page shows one sentence. A section that is merely optional is left out.

| Where | Small capitals | Display line | Help | Button |
|---|---|---|---|---|
| Coffees | Nothing here yet | Your first bag goes here | Let's add the one you're drinking now. | Add a coffee |
| Places | No places yet | Your first café goes here | Add a spot you love, or one you've been meaning to try. | Add a place |
| Insights | Not enough cups yet | Your taste will show up here | Log a few more cups and come back. | none |
| Recipes | No recipes yet | Your best brew goes here | Save a cup you loved as a recipe and start from it next time. | none |

| Section | The one sentence |
|---|---|
| A coffee with no cups | No cups of this one yet. Log one whenever you brew it. |
| A place with no cups | Nothing logged here yet. |
| A search with no matches | Nothing matches "gesha". Try a roaster or a country instead. |

### First run
On day one Home shows a short list of first steps in place of its usual sections. Each step is ticked off as it is done, and the list goes away once all three are.

```html render
<div class="kx-demo kx-demo--screen" data-demo-tabs>
  <div class="kx-demo__scroll">
    <div class="kx-page kx-page--tabs">
      <header class="kx-header">
        <p class="kx-header__title kx-header__title--wordmark">Dialed</p>
        <a class="kx-btn kx-btn--ghost kx-btn--icon" href="#p-states" aria-label="Gear and settings"><span class="kx-icon kx-icon--settings" aria-hidden="true"></span></a>
      </header>
      <div class="kx-page__body">
        <div class="kx-banner">
          <span class="kx-icon kx-icon--info" aria-hidden="true"></span>
          <p class="kx-banner__text">Welcome in. Three small steps and you're brewing.</p>
        </div>
        <section class="kx-group">
          <h4 class="kx-group__title">Getting started</h4>
          <ul class="kx-card kx-rows">
            <li><a class="kx-row" href="#p-states"><span class="kx-row__main"><span class="kx-row__title">Add your gear</span><span class="kx-row__sub">V60 02 and K-Ultra added</span></span><span class="kx-row__end"><span class="kx-icon kx-icon--check" aria-hidden="true"></span><span class="kx-vh">Done</span></span></a></li>
            <li><a class="kx-row" href="#p-states"><span class="kx-row__main"><span class="kx-row__title">Add a coffee</span><span class="kx-row__sub">The bag you're drinking now</span></span><span class="kx-row__end"><span class="kx-icon kx-icon--next" aria-hidden="true"></span></span></a></li>
            <li><a class="kx-row" href="#p-states"><span class="kx-row__main"><span class="kx-row__title">Log your first cup</span><span class="kx-row__sub">It takes about a minute</span></span><span class="kx-row__end"><span class="kx-icon kx-icon--next" aria-hidden="true"></span></span></a></li>
          </ul>
        </section>
      </div>
    </div>
  </div>
  <nav class="kx-tabbar" aria-label="Main">
    <a class="kx-tabbar__tab" href="#p-states" aria-current="page"><span class="kx-tabbar__marker" aria-hidden="true"></span><span class="kx-icon kx-icon--lg kx-icon--home" aria-hidden="true"></span>Home</a>
    <a class="kx-tabbar__tab" href="#p-states"><span class="kx-icon kx-icon--lg kx-icon--coffees" aria-hidden="true"></span>Coffees</a>
    <a class="kx-tabbar__log" href="#p-states"><span class="kx-tabbar__disc"><span class="kx-icon kx-icon--lg kx-icon--add" aria-hidden="true"></span></span>Log</a>
    <a class="kx-tabbar__tab" href="#p-states"><span class="kx-icon kx-icon--lg kx-icon--places" aria-hidden="true"></span>Places</a>
    <a class="kx-tabbar__tab" href="#p-states"><span class="kx-icon kx-icon--lg kx-icon--insights" aria-hidden="true"></span>Insights</a>
  </nav>
</div>
```

### Loading
- A page arrives whole. There are no skeletons and no spinner standing in for content.
- The one sign of waiting is the button you pressed: it shows its spinner until the answer comes back.
- A photo shows its own spinner while it uploads, and the rest of the form stays usable.

### Errors
- **A field** says what it needs, under itself. See Forms.
- **A form** with more than one problem adds a Banner at the top.
- **The server could not be reached.** The form stays exactly as it was, Save is free again, and a Banner says so.
- **A page that is not there** shows a blank label and a way home.
- **Signed out.** You are asked to sign in, then land where you were going.

```html render
<div class="kx-demo kx-demo--phone">
  <p class="kx-demo__note">The server could not be reached</p>
  <div class="kx-banner kx-banner--error" role="alert">
    <span class="kx-icon kx-icon--warning" aria-hidden="true"></span>
    <p class="kx-banner__text">Couldn't reach Dialed just now. Everything you entered is still here, so give Save another go.</p>
  </div>
</div>
```

```html render
<div class="kx-demo kx-demo--screen kx-demo--short">
  <p class="kx-demo__note">A page that is not there</p>
  <div class="kx-page">
    <header class="kx-header kx-header--back">
      <a class="kx-btn kx-btn--ghost kx-btn--icon" href="#p-states" aria-label="Back to Home"><span class="kx-icon kx-icon--back" aria-hidden="true"></span></a>
      <span class="kx-header__space"></span>
    </header>
    <div class="kx-page__body">
      <div class="kx-empty">
        <div class="kx-label kx-label--blank">
          <div class="kx-label__frame">
            <p class="kx-label__roaster">Nothing at this address</p>
            <span class="kx-label__rule" aria-hidden="true"><i></i></span>
            <p class="kx-label__name">This page has wandered off</p>
            <p class="kx-label__notes">It may have been deleted, or the link may be old.</p>
          </div>
        </div>
        <a class="kx-btn kx-btn--secondary kx-btn--block" href="#p-states">Back to Home</a>
      </div>
    </div>
  </div>
</div>
```

### Success
A Toast says what happened and leaves: "Saved. Enjoy the cup!" Nothing important is only in a toast; the saved cup is also at the top of Recent cups.

### Signing in
- **One thing at a time.** An email address, then the six digits sent to it. Use a passkey sits under Email a code, and only where the device has passkeys.
- **Never says who is on the list.** Someone who is not sees the same words: "If you@example.com is on the list, six digits are on their way."
- **The passkey offer** and **the invitation** are the blank label with one main button, as on an empty screen: Skip the code next time, then Add a passkey or Not now; A coffee log of your own, then Come in.
- **Who can sign in** is a list in Settings, for the owner alone. Each person's row leads to a page to send a new invitation or remove them. Removing asks first, in a Sheet, and says that their coffees are kept.

### On the home screen
Dialed is at its best opened from the home screen, so a friend's phone is offered that on the way in: once, and only in the phone's browser. Each phone gets it where it saves the most signing in.

| Phone | When | What it shows |
|---|---|---|
| iPhone | Before signing in, because the home screen app keeps a sign-in of its own | The steps. No page can ask an iPhone to install anything |
| Android, in Chrome | After signing in and the passkey, because the two share one sign-in | Install Dialed, which opens Chrome's own question. If Chrome isn't ready to ask, the steps |

- Passing on it is remembered on that phone.
- It never shows on a computer, or in Dialed opened from the home screen.
- Another browser on Android goes straight in: its menus are not the ones the steps describe.

```html render
<div class="kx-demo kx-demo--screen kx-demo--short">
  <p class="kx-demo__note">An iPhone, before signing in</p>
  <div class="kx-page">
    <header class="kx-header"><p class="kx-header__title kx-header__title--wordmark">Dialed</p></header>
    <div class="kx-page__body">
      <div class="kx-empty">
        <div class="kx-label kx-label--blank">
          <div class="kx-label__frame">
            <p class="kx-label__roaster">Before you sign in</p>
            <span class="kx-label__rule" aria-hidden="true"><i></i></span>
            <p class="kx-label__name">Put Dialed on your home screen</p>
            <p class="kx-label__notes">It opens like an app, and you'll only sign in once.</p>
          </div>
        </div>
      </div>
      <section class="kx-group">
        <h4 class="kx-group__title">Three quick steps</h4>
        <ol class="kx-card kx-rows">
          <li><div class="kx-row"><span class="kx-row__main"><span class="kx-row__title">Tap <span aria-hidden="true">&bull;&bull;&bull;</span><span class="kx-vh">the three dots</span>, then Share</span><span class="kx-row__sub">Or just Share, if you can see it</span></span><span class="kx-row__end"><span class="kx-icon kx-icon--share" aria-hidden="true"></span></span></div></li>
          <li><div class="kx-row"><span class="kx-row__main"><span class="kx-row__title">Tap Add to Home Screen</span><span class="kx-row__sub">It's further down the list</span></span><span class="kx-row__end"><span class="kx-icon kx-icon--home-add" aria-hidden="true"></span></span></div></li>
          <li><div class="kx-row"><span class="kx-row__main"><span class="kx-row__title">Tap Add</span><span class="kx-row__sub">Keep Open as Web App switched on</span></span></div></li>
        </ol>
        <p class="kx-group__note">Then open Dialed from there and sign in.</p>
      </section>
      <a class="kx-btn kx-btn--secondary kx-btn--block" href="#p-states">Sign in here instead</a>
    </div>
  </div>
</div>
```

```html render
<div class="kx-demo kx-demo--screen kx-demo--short">
  <p class="kx-demo__note">Android, once signed in</p>
  <div class="kx-page">
    <header class="kx-header"><p class="kx-header__title kx-header__title--wordmark">Dialed</p></header>
    <div class="kx-page__body">
      <div class="kx-empty">
        <div class="kx-label kx-label--blank">
          <div class="kx-label__frame">
            <p class="kx-label__roaster">One last thing</p>
            <span class="kx-label__rule" aria-hidden="true"><i></i></span>
            <p class="kx-label__name">Put Dialed on your home screen</p>
            <p class="kx-label__notes">It opens like an app, and you're already signed in.</p>
          </div>
        </div>
        <div class="kx-stack kx-stack--sm">
          <button class="kx-btn kx-btn--primary kx-btn--lg kx-btn--block" type="button">Install Dialed</button>
          <a class="kx-btn kx-btn--ghost kx-btn--block" href="#p-states">Not now</a>
        </div>
      </div>
    </div>
  </div>
</div>
```
