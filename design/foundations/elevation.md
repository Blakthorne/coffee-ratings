## Elevation

In a dark theme, height is shown by a lighter surface and a hairline. Shadows only separate things that overlap.

| Level | Surface | Shadow | Use |
|---|---|---|---|
| 0 | `surface.page` | none | The ground |
| 1 | `surface.card` | `shadow.raised` | The coffee label, grouped rows, lists |
| 2 | `surface.raised` | `shadow.panel` | The tab bar, sticky bars |
| 3 | `surface.raised` | `shadow.sheet` for a sheet at the bottom edge (it casts upward); `shadow.overlay` for the same sheet in the middle of a wide screen, and for a toast | Sheets, toasts |

### Rules
- `surface.scrim` sits behind anything at level 3.
- Only one overlay is open at a time.
- Wells go the other way: `surface.sunken` with a `border.control` edge and no shadow.
- The page header is not raised. Once the page scrolls under it, it takes `surface.veil`, the page's own color, with a hairline below: it stays part of the page, not a bar above it.
