## Empty, Loading & Error States

### Empty
A bare main screen shows a blank label and one button. An empty section on a fuller page shows one sentence. A section that is merely optional is left out.

| Where | Small capitals | Display line | Help | Button |
|---|---|---|---|---|
| Home | Welcome in | Your first cup goes here | One from home or one from a café, whichever you're having. | Log a cup |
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
Until the first cup, Home shows a blank label and one button. The button opens the sheet Log opens, which asks where the cup is: at home, or at a café. The label goes with the first cup of any kind; a bag already open is listed under it.

```html render
<div class="kx-demo kx-demo--screen" data-demo-tabs>
  <div class="kx-demo__scroll">
    <div class="kx-page kx-page--tabs">
      <header class="kx-header">
        <p class="kx-header__title kx-header__title--wordmark">Dialed</p>
        <a class="kx-btn kx-btn--ghost kx-btn--icon" href="#p-states" aria-label="Gear and settings"><span class="kx-icon kx-icon--settings" aria-hidden="true"></span></a>
      </header>
      <div class="kx-page__body">
        <div class="kx-empty">
          <div class="kx-label kx-label--blank">
            <div class="kx-label__frame">
              <p class="kx-label__roaster">Welcome in</p>
              <span class="kx-label__rule" aria-hidden="true"><i></i></span>
              <p class="kx-label__name">Your first cup goes here</p>
              <p class="kx-label__notes">One from home or one from a café, whichever you're having.</p>
            </div>
          </div>
          <a class="kx-btn kx-btn--secondary kx-btn--block" href="#p-states"><span class="kx-icon kx-icon--add" aria-hidden="true"></span>Log a cup</a>
        </div>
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

**A first cup at home** goes straight through: the brewer, then the coffee, then the cup, each form's button naming the next ("Save and add your coffee", "Save and log a cup"). The brewer's form opens with a note, "First, what do you make your coffee with? You only need to say this once.", and asks for a name and a kind, then Weights and times in a Measuring group of its own, nothing else. The X leads Home.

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
- **An email address and a password**, and one main button, Sign in. Under it, the two ways in that need no password: Use a passkey, only where the device has passkeys, and Email a code instead, which carries over the address already typed. A code is also the way back in for someone who has forgotten their password.
- **Never says who is on the list.** Someone who is not sees the same words: "That email and password don't go together", "If you@example.com is on the list, six digits are on their way."
- **A password that has to wait** says for how long, and that a code works now.
- **Nobody has to have a password.** It is offered on the way in, after an invitation or a code, always with Not now. Someone who passes on it is not asked again, and signs in with codes for as long as they like. Someone who has one is offered a new one after a code, in case that is why they needed it.
- **Choosing a password** is one field, never two, with what it needs as its hint and a Show password switch under it. It is the same on the way in and in Settings. A password that will not do says why in a sentence, and the field comes back empty.
- **The invitation**, **the password offer** and **the passkey offer** are the blank label with what they offer under it: A coffee log of your own, then Come in; Choose a password, then Save password or Not now; Skip the code next time, then Add a passkey or Not now. After a code the password comes first, then the passkey.
- **Who can sign in** is a list in Settings, for the owner alone. Each person's row leads to a page to send a new invitation or remove them. Removing asks first, in a Sheet, and says that their coffees are kept.

```html render
<div class="kx-demo kx-demo--screen kx-demo--short">
  <p class="kx-demo__note">Signing in, after a miss</p>
  <div class="kx-page">
    <header class="kx-header"><p class="kx-header__title kx-header__title--wordmark">Dialed</p></header>
    <div class="kx-page__body">
      <div class="kx-stack">
        <div class="kx-field">
          <label class="kx-field__label" for="pt-in-email">Email</label>
          <input class="kx-input" id="pt-in-email" type="email" inputmode="email" value="you@example.com" autocomplete="off">
        </div>
        <div class="kx-field">
          <label class="kx-field__label" for="pt-in-password">Password</label>
          <input class="kx-input" id="pt-in-password" type="password" autocomplete="off" aria-invalid="true" aria-describedby="pt-in-password-err">
          <span class="kx-field__error" id="pt-in-password-err"><span class="kx-icon kx-icon--sm kx-icon--warning" aria-hidden="true"></span>That email and password don't go together. Give it another try, or have a code emailed.</span>
        </div>
        <button class="kx-btn kx-btn--primary kx-btn--lg kx-btn--block" type="button">Sign in</button>
        <button class="kx-btn kx-btn--secondary kx-btn--lg kx-btn--block" type="button">Use a passkey</button>
        <button class="kx-btn kx-btn--ghost kx-btn--block" type="button">Email a code instead</button>
      </div>
    </div>
  </div>
</div>
```

```html render
<div class="kx-demo kx-demo--screen kx-demo--short">
  <p class="kx-demo__note">The password offer</p>
  <div class="kx-page">
    <header class="kx-header"><p class="kx-header__title kx-header__title--wordmark">Dialed</p></header>
    <div class="kx-page__body">
      <div class="kx-empty">
        <div class="kx-label kx-label--blank">
          <div class="kx-label__frame">
            <p class="kx-label__roaster">You're in</p>
            <span class="kx-label__rule" aria-hidden="true"><i></i></span>
            <p class="kx-label__name">Choose a password</p>
            <p class="kx-label__notes">You can sign in with it next time. Or skip this, and have a code emailed whenever you need one.</p>
          </div>
        </div>
        <div class="kx-stack">
          <div class="kx-field">
            <label class="kx-field__label" for="pt-new-password">New password</label>
            <input class="kx-input" id="pt-new-password" type="password" autocomplete="off" aria-describedby="pt-new-password-hint">
            <span class="kx-field__hint" id="pt-new-password-hint">At least 8 characters. A short sentence works well.</span>
          </div>
          <label class="kx-switch"><span class="kx-switch__label">Show password</span><input type="checkbox" role="switch" switch><span class="kx-switch__track" aria-hidden="true"></span></label>
          <button class="kx-btn kx-btn--primary kx-btn--lg kx-btn--block" type="button">Save password</button>
          <a class="kx-btn kx-btn--ghost kx-btn--block" href="#p-states">Not now</a>
        </div>
      </div>
    </div>
  </div>
</div>
```

### On the home screen
Dialed is at its best opened from the home screen, so a friend's phone is offered that on the way in: once, and only in the phone's browser. Each phone gets it where it saves the most signing in.

| Phone | When | What it shows |
|---|---|---|
| iPhone | Before signing in, because the home screen app keeps a sign-in of its own. After an invitation, so that whoever chooses a password has it to sign in with there | The steps. No page can ask an iPhone to install anything |
| Android, in Chrome | Last, once signed in, because the two share one sign-in | Install Dialed, which opens Chrome's own question. If Chrome isn't ready to ask, the steps |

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
