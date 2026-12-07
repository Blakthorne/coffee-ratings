---
name: Banner
purpose: A message that belongs to the page it is on, and stays until it no longer applies.
variants: [note, warning, error, success]
states: [default]
sizes: [md]
tokens:
  text: color.text.primary
  second-part: color.text.secondary
  note-icon: color.feedback.note
  note-wash: color.feedback.note-bg
  warning-icon: color.feedback.warning
  warning-wash: color.feedback.warning-bg
  error-icon: color.feedback.error
  error-wash: color.feedback.error-bg
  success-icon: color.feedback.success
  success-wash: color.feedback.success-bg
  radius: radius.control
  gutter: space.md
relationships:
  - "Sits at the top of a page or a form, above the first Card."
  - "A Field's own error sits under that field. A banner sums up when there is more than one."
  - "Use a Toast for something that just happened and needs no action."
donts:
  - "Never stack more than two banners. If three things are wrong, one banner says so."
  - "Never rely on the color to say what kind of message it is. The icon and the words do."
  - "Never use a banner for a message that goes away by itself. That is a toast."
  - "Never use the error banner for anything but a problem the user can fix."
---
## Use When
- **Note**: something worth knowing, with nothing wrong. The "next time" reminder from your last cup of this bag.
- **Warning**: something that may need attention soon. The last backup is more than a day and a half old.
- **Error**: something stops the page from doing its job. Two things need a look before this cup can be saved.
- **Success**: a lasting result on this page. Rare; most confirmations are toasts.

## Anatomy
A soft wash of the message's own color, with rounded corners and no edge. Inside: an icon in that color, then one or two sentences in the primary text color.

## Behavior
- A banner fills the column and grows with its text.
- It stays until the thing it describes changes. It has no close button.
- A link inside it is underlined and takes the text color. A link in a sentence is the one thing allowed to be smaller than `size.touch-min`.

## Accessibility
- An error banner has `role="alert"`, so it is read out when it appears. A success banner has `role="status"`.
- The icon is decoration. The first words say what kind of message it is.
- Text on every wash measures at least 4.5:1.

```html render
<div class="kx-demo kx-demo--phone">
  <p class="kx-demo__note">The four kinds</p>
  <div class="kx-stack kx-stack--sm">
    <div class="kx-banner">
      <span class="kx-icon kx-icon--info" aria-hidden="true"></span>
      <p class="kx-banner__text"><strong>Next time:</strong> three clicks finer. <span class="kx-banner__meta">From your cup on Dec 4.</span></p>
    </div>
    <div class="kx-banner kx-banner--warning">
      <span class="kx-icon kx-icon--warning" aria-hidden="true"></span>
      <p class="kx-banner__text">Your last backup was two days ago. <a href="#c-40-banner">Have a look</a></p>
    </div>
    <div class="kx-banner kx-banner--error" role="alert">
      <span class="kx-icon kx-icon--warning" aria-hidden="true"></span>
      <p class="kx-banner__text">Two things need a quick look before this cup can be saved.</p>
    </div>
    <div class="kx-banner kx-banner--success" role="status">
      <span class="kx-icon kx-icon--check" aria-hidden="true"></span>
      <p class="kx-banner__text">You're all set. Everything is back from last night's backup.</p>
    </div>
  </div>
</div>
```

```html render
<div class="kx-demo kx-demo--screen kx-demo--short">
  <p class="kx-demo__note">At the top of the cup form</p>
  <div class="kx-page">
    <header class="kx-header kx-header--back">
      <a class="kx-btn kx-btn--ghost kx-btn--icon" href="#c-40-banner" aria-label="Back to Home"><span class="kx-icon kx-icon--back" aria-hidden="true"></span></a>
      <p class="kx-header__title">Log a cup</p>
    </header>
    <div class="kx-page__body">
      <div class="kx-banner">
        <span class="kx-icon kx-icon--info" aria-hidden="true"></span>
        <p class="kx-banner__text"><strong>Next time:</strong> three clicks finer. <span class="kx-banner__meta">From your cup on Dec 4.</span></p>
      </div>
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
