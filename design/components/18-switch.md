---
name: Switch
purpose: Turns one thing on or off.
variants: [default, with a second line]
states: [off, on, hover, focus, disabled]
sizes: [md]
tokens:
  label: color.text.primary
  second-line: color.text.subtle
  track-off: color.surface.sunken
  track-edge: color.border.control
  track-edge-hover: color.border.strong
  thumb-off: color.action.handle
  track-on: color.state.selected-bg
  thumb-on: color.state.selected-text
  thumb-disabled: color.action.handle-disabled
  track-on-disabled: color.state.selected-bg-disabled
  row-height: size.row-min
  radius: radius.pill
relationships:
  - "A row of its own, alongside row Fields in Grouped rows."
  - "Use Choice tiles when the two states are both named things, such as Hot and Iced."
donts:
  - "Never use a switch for something that needs Save to take effect on a page that looks instant, or the reverse. In a form it is a field like any other."
  - "Never label a switch with a question. The label names the thing that is on: Iced, Favorite, Want to try."
  - "Never use crema for the on state. On is cream, like every other chosen state."
---
## Use When
For a yes-or-no fact about a thing: iced, decaf, blend, favorite, want to try, want to visit.

## Anatomy
A row: the label on the left and the track on the right. The whole row is the target. Off, the track is a well with a muted thumb at the left. On, the track fills with cream and a dark thumb sits at the right.

## Behavior
- The row is `size.row-min` tall and can be tapped anywhere.
- The thumb slides and the track changes color over `duration.base`. Nothing else moves.
- Flipping it gives a tick under the thumb where the phone allows one. See Motion, "A tick under the thumb".
- An optional second line under the label explains what on means.
- **On a page with no Save bar** (Weights and times, under Gear) it takes effect as it is flipped, and nothing else says so. If Dialed can't be reached, it goes back to where it was and a Banner says that.

- **Show password** also takes effect as it is flipped, under a field where a password is chosen. It only changes what is on the screen and is never sent, so a form with a Save bar may have it.

## Accessibility
- A native checkbox with `role="switch"`, so it is announced as on or off.
- It also carries the `switch` attribute. Safari then treats it as a real switch and gives it the phone's own tick when it is flipped. Other browsers ignore the attribute.
- The label is the checkbox's own `label`. Space toggles it.
- On and off differ by the thumb's position as well as by color.
- The focus ring is drawn around the track.

```html render
<div class="kx-demo kx-demo--card kx-demo--phone">
  <p class="kx-demo__note">On a card</p>
  <label class="kx-switch"><span class="kx-switch__label">Iced</span><input type="checkbox" role="switch" switch name="ex-iced"><span class="kx-switch__track" aria-hidden="true"></span></label>
  <label class="kx-switch"><span class="kx-switch__label">Decaf</span><input type="checkbox" role="switch" switch name="ex-decaf" checked><span class="kx-switch__track" aria-hidden="true"></span></label>
  <label class="kx-switch"><span class="kx-switch__label">Want to try<small>Shows this coffee on the want-to-try list</small></span><input type="checkbox" role="switch" switch name="ex-want"><span class="kx-switch__track" aria-hidden="true"></span></label>
</div>
```

```html render
<div class="kx-demo kx-demo--phone">
  <p class="kx-demo__note">Disabled, off and on</p>
  <label class="kx-switch"><span class="kx-switch__label">Blend</span><input type="checkbox" role="switch" switch name="ex-blend-off" disabled><span class="kx-switch__track" aria-hidden="true"></span></label>
  <label class="kx-switch"><span class="kx-switch__label">Favorite<small>Only visited places can be favorites</small></span><input type="checkbox" role="switch" switch name="ex-fav-off" checked disabled><span class="kx-switch__track" aria-hidden="true"></span></label>
</div>
```
