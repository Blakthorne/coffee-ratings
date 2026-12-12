## Color

Dark is the only theme. Every token has one value.

### Organization
- **Primitives** (`color.primitive.*`) are five ramps: `roast` (neutral), `crema` (accent), `red`, `green`, `gold`. Components never use them directly.
- **Semantic roles** are what components reference: `surface`, `text`, `border`, `action`, `state`, `feedback`.

### Surfaces: higher is lighter

| Token | Ramp step | Use |
|---|---|---|
| `surface.stage` | roast.13 | The mat behind the app column on wide screens |
| `surface.sunken` | roast.12 | Wells: stepper bodies, inputs, the switch track |
| `surface.page` | roast.11 | The app ground |
| `surface.card` | roast.10 | The coffee label, grouped rows, lists |
| `surface.raised` | roast.9 | The tab bar, the save bar, sheets, toasts |
| `surface.subtle` | cream at 4.5% | A quiet inset fill, on page or card |
| `surface.veil` | roast.11 at 90% | The header's fill once the page scrolls under it, over a blur of `size.bar-blur` |

The steps between surfaces are small by intent (1.08–1.13:1). A hairline (`border.subtle`) always marks the edge, so a surface never relies on its fill alone.

### Text

| Token | On page | Use |
|---|---|---|
| `text.primary` | 15.7:1 | Coffee names, values, body copy |
| `text.secondary` | 9.2:1 | Labels, meta lines |
| `text.subtle` | 6.4:1 | Hints, captions, units. The floor: nothing quieter carries words |
| `text.disabled` | 3.1:1 | Inactive controls (exempt) |
| `text.action` | 10.1:1 | Links and text buttons |
| `text.accent` | 10.1:1 | Rating figures, the active tab |

### The accent
- One accent, crema. It marks what you can act on (the primary button, links, the focus ring) and the rating figure.
- It is never decoration: no accent-colored headings, rules, or icons that do nothing.
- The wordmark (`text.brand`) is cream, not crema.
- Warning (`gold`) is yellower than crema, so a warning never reads as the accent.

### Feedback
- `feedback.error`, `.warning` and `.success` are text and edge colors. Their `-bg` partners are 12–14% washes of the same hue.
- Color never carries a message alone; words or an icon accompany it.

### Contrast
- Text ≥ 4.5:1. Control edges, focus rings and state markers ≥ 3:1 (WCAG 2.2 AA, SC 1.4.11).
- `contrast.mjs` asserts every pairing it lists. A new component adds its pairings there.

### State layers are translucent, never a surface color
- `action.hover-wash` (cream at 6%) and `action.pressed-wash` (cream at 11%) are alpha layers. Pressed is stronger than hover.
- A wash is the whole signal for hover and press, so an opaque wash would vanish on whichever surface shares its value. `contrast.mjs` measures every wash on every surface it can cover.
- Text on anything that takes a wash is `text.secondary` or brighter. `text.subtle` on a pressed wash over a card measures 4.4:1, just under the line.
- A fill has its own token. A text color is never stretched into a fill: the destructive washes (`action.destructive-hover`, `-pressed`) and the switch thumb (`action.handle`) are tokens of their own.

### Selection is cream, not crema
- A chosen tile, chip or switch fills with `state.selected-bg` (cream) and its text turns `state.selected-text` (dark), like ink reversed on a label.
- Crema stays reserved for actions, so a chosen value never competes with the Save button.
- Selection swaps colors only, never size, weight or border width.
- On a disabled control the fill dims to `state.selected-bg-disabled`.
