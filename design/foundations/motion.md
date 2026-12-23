## Motion

The feel is smooth: quick, with a gentle ease.

| Token | Value | Use |
|---|---|---|
| `duration.instant` | 80ms | Hover washes |
| `duration.fast` | 110ms | Press feedback |
| `duration.base` | 180ms | Selection, expanders |
| `duration.slow` | 280ms | Sheets, view changes |
| `duration.turn` | 560ms | A label from a friend turning over. Nothing else |
| `duration.notice` | 4000ms | How long a toast stays. Not a motion timing |
| `easing.standard` | cubic-bezier(0.2, 0, 0, 1) | The default |
| `easing.enter` | cubic-bezier(0, 0, 0.2, 1) | Things arriving |
| `easing.exit` | cubic-bezier(0.4, 0, 1, 1) | Things leaving |
| `scale.pressed` | 0.98 | A button gives slightly under the thumb |
| `opacity.waiting` | 0.4 | Content that is not ready yet, such as a photo while it uploads |

### Rules
- Motion confirms an action or shows where something came from. It never decorates.
- Moving to another screen never blinks: the old page stays up until the new one is ready, then the two move as below.
- Animate opacity, transform and color only; never a property that moves layout.
- Nothing runs longer than `duration.slow`. The exceptions are a label from a friend turning over (see Turning label), a spinner, which turns for as long as the wait lasts, and the scroll back to the top when the current tab is pressed, which is the browser's own.
- What follows a finger is not timed. A dragged sheet moves exactly with the finger, and the header's veil fades in with the scroll itself, not over a duration.
- Under `prefers-reduced-motion: reduce`, transitions drop to an instant change. Spinners keep turning, because they are the only sign of a wait. Nothing depends on motion to be understood.

### Moving between screens
The tab bar holds still through every move between screens that both have it; only the page changes. Its crema marker glides from the old tab to the new one.

| Move | What you see | Timing |
|---|---|---|
| Switching tabs, and any move not below | The old page fades out; the new one fades in, settling from `scale.pressed` to full size | out `duration.fast` with `easing.exit`; in `duration.base` with `easing.enter`, after `duration.instant` |
| Deeper: a page whose Back leads to the one you were on | It slides in from the right over the old page, which drifts a little left | `duration.slow`, `easing.standard` |
| Back: up to the page Back leads to | The page you leave slides away to the right, uncovering the one under it | `duration.slow`, `easing.standard` |
| A form opens (Log, Add, Edit) | It rises from the bottom over the page you were on, like a Sheet; the tab bar fades as it comes | `duration.slow`, `easing.enter` |
| A form closes, saved or not | It drops away, and the page under it is already there; the tab bar fades back in | `duration.slow`, `easing.exit` |

When the phone animates a back gesture itself (the swipe from the edge on iPhone, the back preview on Android), that is the only motion: Dialed's own is not added on top.

### Sheets
| Move | What you see | Timing |
|---|---|---|
| A sheet opens | It slides up from the bottom edge while the page dims | `duration.slow`, `easing.enter` |
| A sheet closes, any way | It slides back down while the page brightens | `duration.base`, `easing.exit` |
| A sheet is dragged | It follows the finger. Let go, and it settles back up or away | settling: `duration.base`, `easing.standard` |

### A tick under the thumb
Where the phone allows it, five things answer with a short tick: a step on a Stepper, a number on a Rating, a Switch, Save, and a label from a friend as it turns over.

- On Android the tick is a vibration of 10 ms. It is silent when the phone is on silent.
- On iPhone a web app cannot make the phone tick. A Switch is the exception: it is a real switch to Safari, which gives it the system's own tick.
- A tick only ever confirms a press. Nothing depends on feeling it.

These are cross-document view transitions: `components.css` holds the motion, and the app marks the kind of move on `<html data-kx-nav>` before the new page is shown. A browser without them simply loads the next page.
