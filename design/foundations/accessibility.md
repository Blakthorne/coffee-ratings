## Accessibility

The baseline is **WCAG 2.2 Level AA**. These are the rules every screen must meet. Where a tool can check a rule, it does.

### Perceivable
- Text is at least 4.5:1 against what it sits on. Edges, icons and marks you need to see are at least 3:1.
- Nothing quieter than `text.secondary` sits on a surface that takes a hover or pressed wash. Nothing quieter than `text.subtle` carries words at all.
- Color is never the only signal. A chosen chip has a check, the current tab has a bar, a message has an icon and words, and on and off differ by where the thumb sits.
- Text must survive being enlarged to 200%: sizes come from tokens, rows grow with their text, and only a row's second line is ever cut short.
- Dark is the only theme and it is declared, so the browser's own parts (scrollbars, pickers, the caret) match.
- Photos have alt text. Decorative icons, rules and bars are hidden from assistive technology.

### Operable
- Everything works from the keyboard. Tab reaches every control, Enter and Space activate, arrow keys move within a group, Esc closes a sheet.
- There is one focus ring: 2px crema, 2px clear of the control, or just inside it on a full-width row. It is never removed.
- A touch target is at least `size.touch-min` (44px), well above the 24px floor. The one exception is a link inside a sentence.
- Nothing needs a drag, a long press, a hover or two fingers. Every stepper also accepts typing, and a sheet that can be dragged down also closes with Cancel, Esc and a tap outside it.
- Controls do not select as text and open no link preview on a long press. Everything meant to be read can still be selected and copied.
- Motion is short and can be turned off. With reduced motion, transitions and the sheet's slide happen at once, the header's veil appears at once instead of fading, and the current tab jumps to the top without scrolling; only spinners keep turning.
- A tick under the thumb is never the only sign that something happened.
- Nothing is timed except a toast, which waits while it is touched or focused and never carries anything essential.
- Focus is looked after. A sheet takes focus and hands it back; a form that returns with problems puts focus on the first one.

### Understandable
- Every page declares its language, has one `h1`, and has a title that names it.
- Navigation is in the same place on every screen: the bar at the bottom, Back at the top left.
- A label is always visible. A placeholder is never the label.
- A problem is marked by an icon, a red edge and a sentence saying what is needed, beside its field, and summed up at the top when there are several.
- Nothing changes by surprise. Choosing a value never submits, moves or reloads the page.
- Deleting always asks first, in words that say what will be lost.

### Robust
- Native elements first: real buttons, links, radios, checkboxes, selects and a real `dialog`. ARIA only names and groups them.
- A form works without scripts: it submits, a rating is radio buttons, a switch is a checkbox. Scripts add the stepping, the echo and the sheets.
- Changes of state are announced: a toast is a status, an error banner is an alert, a busy button says it is busy.

### How it is checked

| What | How | When |
|---|---|---|
| Contrast of every pairing, including text on washes | `node design/contrast.mjs` | Every change to the spec |
| Colors outside the tokens; controls with no cursor | `node design/audit.mjs` | Every change |
| Each component | Operated with a pointer, then with the keyboard alone, at 320, 390 and 1280px | Before it is called done |
| Each page of the app | An automated scan in both mobile browsers | In the app's tests |
| Screen readers | VoiceOver on iPhone and TalkBack on Android, on the cup form and a coffee's page | Before go-live |

Following this spec does not by itself make the app accessible. Each screen is still tested as it is built.
