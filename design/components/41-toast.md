---
name: Toast
purpose: One line that confirms what just happened, then leaves by itself.
variants: [plain, with an action]
states: [arriving, showing, leaving]
sizes: [md]
tokens:
  surface: color.surface.raised
  edge: color.border.subtle
  shadow: shadow.overlay
  text: color.text.primary
  icon: color.feedback.success
  action: color.text.action
  radius: radius.pill
  height: size.control-md
  stay: duration.notice
  arrive: duration.slow
  leave: duration.base
  layer: z.toast
relationships:
  - "Appears above the Tab bar or the Save bar, clear of the Log button."
  - "Use a Banner for a message that should stay."
  - "An error is never a toast. Errors stay on the page until fixed."
donts:
  - "Never put an error or anything that needs reading twice in a toast. It will be gone."
  - "Never show two toasts at once. A new one replaces the old."
  - "Never write more than one short line."
  - "Never give a toast more than one action."
---
## Use When
Right after something worked: a cup was saved, a coffee was added, a photo was removed.

## Anatomy
A raised pill near the bottom of the screen: a green check, a short line, and optionally one text action such as Undo.

## Behavior
- It rises into place over `duration.slow`, stays for `duration.notice` (four seconds), then fades out.
- It waits while the pointer is over it or the keyboard focus is inside it.
- It sits above whichever bar the page ends in, so it never covers the Log button or Save.
- A new toast replaces one that is still showing.
- After a cup is saved, its row on the page you land on (Recent cups, a Cup history) is lit with `color.state.modified-bg` for as long as the toast shows, so you see where it went. The server passes the cup's address as the toast's `data-saved`.

## Accessibility
- `role="status"`, so the line is read out without moving focus.
- Nothing essential is only in a toast: the saved cup is also there in the list.
- The action, when there is one, is a real button or link, reachable with Tab while the toast shows.

```html render
<div class="kx-demo kx-demo--screen">
  <div class="kx-demo__scroll">
    <div class="kx-page kx-page--tabs">
      <header class="kx-header">
        <p class="kx-header__title">Toast</p>
      </header>
      <div class="kx-page__body">
        <div class="kx-stack kx-stack--sm">
          <button class="kx-btn kx-btn--secondary kx-btn--block" type="button" data-demo-toast="plain">Show a toast</button>
          <button class="kx-btn kx-btn--secondary kx-btn--block" type="button" data-demo-toast="action">Show one with an action</button>
        </div>
        <p class="kx-empty__line">It shows up above the tab bar, clear of the Log button, and slips away after four seconds.</p>
      </div>
      <template data-toast="plain"><div class="kx-toast" role="status"><span class="kx-icon kx-icon--check" aria-hidden="true"></span>Saved. Enjoy the cup!</div></template>
      <template data-toast="action"><div class="kx-toast" role="status"><span class="kx-icon kx-icon--check" aria-hidden="true"></span>Photo removed.<button class="kx-toast__action" type="button">Undo</button></div></template>
    </div>
  </div>
  <nav class="kx-tabbar" aria-label="Main">
    <a class="kx-tabbar__tab" href="#c-41-toast" aria-current="page"><span class="kx-tabbar__marker" aria-hidden="true"></span><span class="kx-icon kx-icon--lg kx-icon--home" aria-hidden="true"></span>Home</a>
    <a class="kx-tabbar__tab" href="#c-41-toast"><span class="kx-icon kx-icon--lg kx-icon--coffees" aria-hidden="true"></span>Coffees</a>
    <a class="kx-tabbar__log" href="#c-41-toast"><span class="kx-tabbar__disc"><span class="kx-icon kx-icon--lg kx-icon--add" aria-hidden="true"></span></span>Log</a>
    <a class="kx-tabbar__tab" href="#c-41-toast"><span class="kx-icon kx-icon--lg kx-icon--places" aria-hidden="true"></span>Places</a>
    <a class="kx-tabbar__tab" href="#c-41-toast"><span class="kx-icon kx-icon--lg kx-icon--insights" aria-hidden="true"></span>Insights</a>
  </nav>
</div>
```
