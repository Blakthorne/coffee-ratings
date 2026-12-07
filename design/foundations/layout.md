## Layout

Phone-first, one column.

| Width | Layout |
|---|---|
| Below 600px (`breakpoint.regular`) | The design target. Full-width column, `space.md` gutters, tab bar at the bottom |
| 600px to 1023px | The column stops at `size.column` (560px) and centers on `surface.stage` |
| 1024px and up (`breakpoint.wide`) | Room for a second column beside the main one, decided per page in `patterns/layout.md` |

### Rules
- **Thumb zone.** A screen's main action sits in the bottom third. Nothing a daily action needs lives in a top corner.
- **Safe areas.** Bars fixed to the bottom pad by `env(safe-area-inset-bottom)`; the header pads by `env(safe-area-inset-top)`.
- **No sideways scroll.** The page never scrolls horizontally at any width from 320px up. A wide table scrolls inside its own container.
- **One column of controls.** Form controls stack; two controls share a row only when both stay at least `size.control-md` tall and `size.touch-min` wide.
