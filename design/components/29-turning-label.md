---
name: Turning label
purpose: Hands over a coffee from a friend, their note first and the coffee on the other side.
variants: [a coffee, a café]
states: [as it arrives, turned over]
sizes: [full]
tokens:
  words-face: font.display
  words-size: font-size.heading
  turn: duration.turn
  turn-away: easing.exit
  turn-in: easing.enter
  gap: space.md
relationships:
  - "Two Coffee labels back to back. The first carries who it is from and what they wrote."
  - "Sits at the top of Home, in a group of its own, until it is answered."
  - "Photos that came with it are a strip of Photo thumbnails under the turned label."
donts:
  - "Never turn it by itself. The person it was sent to turns it, once."
  - "Never put the coffee's name, or its photos, on the side that arrives. Finding out is the point."
  - "Never use it for anything a person did not send to another."
  - "Never show two. A second coffee waits until the first is answered."
---
## Use When
A friend sent a coffee, or a café, and it has not been opened. Nowhere else.

## Anatomy
- **The side that arrives**: "From David" in small capitals, the rule and diamond, and the friend's note in the display face. With no note it says "Turn it over to see what it is."
- **The other side**: the Coffee label, with the friend's verdict as its one figure. For a café, the drink takes the roaster's place and the café's name the coffee's.
- **Under it**, a secondary button that turns it. Once turned, that button gives way to the photos and the two answers.

## Behavior
- Pressing See the coffee turns the label about its upright middle, over `duration.turn`: the note swings away for the first half, and the coffee swings in for the second. It is the one motion longer than `duration.slow`, because it is a small occasion and happens rarely.
- It turns once. Home shows it turned from then on, until it is answered.
- Both sides are as tall as the taller one, so nothing under them moves.
- When this person has had the coffee already, the turned label shows both figures and says so.

## Accessibility
- The side that faces away is `inert`: it is not read, and holds nothing to press.
- Once it turns, focus moves to the side now showing, which is named "The coffee" or "The café".
- With reduced motion, the sides change places at once.
- Without scripts, the button loads Home again with the label turned.

```html render
<div class="kx-demo kx-demo--phone">
  <p class="kx-demo__note">As it arrives. Press the button to turn it</p>
  <div class="kx-turn" id="tl-demo">
    <div class="kx-turn__sides">
      <div class="kx-turn__side">
        <article class="kx-label"><div class="kx-label__frame">
          <p class="kx-label__roaster">From David</p>
          <span class="kx-label__rule" aria-hidden="true"><i></i></span>
          <p class="kx-label__words">You said you never taste the fruit on the bag. Try this one.</p>
        </div></article>
      </div>
      <div class="kx-turn__side" role="group" aria-label="The coffee" tabindex="-1" inert>
        <article class="kx-label"><div class="kx-label__frame">
          <p class="kx-label__roaster">North Lantern Roasters</p>
          <span class="kx-label__rule" aria-hidden="true"><i></i></span>
          <p class="kx-label__name">Hambela Natural</p>
          <p class="kx-label__origin">Ethiopia &middot; Guji &middot; Natural</p>
          <dl class="kx-label__figures"><div class="kx-label__verdict"><dt>David's verdict</dt><dd>9.0</dd></div></dl>
          <p class="kx-label__notes">blueberry &middot; jasmine &middot; cocoa</p>
        </div></article>
      </div>
    </div>
    <div class="kx-turn__before"><button class="kx-btn kx-btn--secondary kx-btn--block" type="button" data-turn-over="tl-demo">See the coffee</button></div>
    <div class="kx-turn__after kx-stack kx-stack--sm">
      <button class="kx-btn kx-btn--secondary kx-btn--block" type="button"><span class="kx-icon kx-icon--want" aria-hidden="true"></span>Want to try</button>
      <button class="kx-btn kx-btn--ghost kx-btn--block" type="button">Not this time</button>
    </div>
  </div>
</div>
```

```html render
<div class="kx-demo kx-demo--phone">
  <p class="kx-demo__note">A café, turned over</p>
  <article class="kx-label"><div class="kx-label__frame">
    <p class="kx-label__roaster">Flat white</p>
    <span class="kx-label__rule" aria-hidden="true"><i></i></span>
    <p class="kx-label__name">Corner Counter</p>
    <p class="kx-label__origin">Portland &middot; Oregon</p>
    <dl class="kx-label__figures"><div class="kx-label__verdict"><dt>David's rating</dt><dd>8.5</dd></div></dl>
  </div></article>
</div>
```

```html render
<div class="kx-demo kx-demo--phone">
  <p class="kx-demo__note">What a friend made of it, back on Home</p>
  <article class="kx-label"><div class="kx-label__frame">
    <p class="kx-label__roaster">North Lantern Roasters</p>
    <span class="kx-label__rule" aria-hidden="true"><i></i></span>
    <p class="kx-label__name">Hambela Natural</p>
    <dl class="kx-label__figures">
      <div class="kx-label__verdict"><dt>You</dt><dd>9.0</dd></div>
      <div class="kx-label__verdict"><dt>Sam</dt><dd>8.5</dd></div>
    </dl>
    <p class="kx-label__words">OK, fine. Blueberry.</p>
  </div></article>
</div>
```
