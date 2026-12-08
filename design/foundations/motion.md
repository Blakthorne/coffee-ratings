## Motion

The feel is smooth: quick, with a gentle ease.

| Token | Value | Use |
|---|---|---|
| `duration.instant` | 80ms | Hover washes |
| `duration.fast` | 110ms | Press feedback |
| `duration.base` | 180ms | Selection, expanders |
| `duration.slow` | 280ms | Sheets, view changes |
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
- Nothing runs longer than `duration.slow`. The one exception is a spinner, which turns for as long as the wait lasts.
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

These are cross-document view transitions: `components.css` holds the motion, and the app marks the kind of move on `<html data-kx-nav>` before the new page is shown. A browser without them simply loads the next page.
