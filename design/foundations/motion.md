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
- Animate opacity, transform and color only; never a property that moves layout.
- Nothing runs longer than `duration.slow`. The one exception is a spinner, which turns for as long as the wait lasts.
- Under `prefers-reduced-motion: reduce`, transitions drop to an instant change. Spinners keep turning, because they are the only sign of a wait. Nothing depends on motion to be understood.
