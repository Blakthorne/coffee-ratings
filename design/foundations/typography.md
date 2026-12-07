## Typography

### Faces

| Token | Face | Use |
|---|---|---|
| `font.display` | Fraunces (variable: opsz, wght, SOFT, WONK) | Coffee names, rating figures, the wordmark, page titles |
| `font.body` | Hanken Grotesk (variable: wght) | Everything else |
| `font.mono` | System monospace | Code in this guide only; no mono face ships in the app |

- Fraunces is always set with `font-variation-settings: "SOFT" 50, "WONK" 0` and `font-optical-sizing: auto`. SOFT 50 rounds the terminals; WONK 0 keeps the upright forms of h, n and m.
- Both faces are self-hosted from `design/fonts/` under the SIL Open Font License 1.1, each as a latin and a latin-ext file.
- Never put `var()` inside the `font` shorthand: Safari drops the whole declaration. Use `font-family: var(--font-body)` longhand.

### Scale

| Token | Size | Face | Weight | Use |
|---|---|---|---|---|
| `font-size.caption` | 11px | body | 600 | Eyebrows in capitals, tab labels, units |
| `font-size.small` | 13px | body | 400 | Meta lines, hints, read-only chips |
| `font-size.body`, `.row` | 16px | body | 400 | Base text, row labels. Button labels at 600 |
| `font-size.title` | 17px | body | 600 | The main action's label, section and card titles |
| `font-size.value` | 20px | body | 500 | The current value in a stepper or row |
| `font-size.heading` | 22px | display | 500 | Page titles |
| `font-size.display` | 30px | display | 500 | A coffee's name on its label |
| `font-size.score` | 36px | display | 500 | The rating figure on a label |

Text in an input is never smaller than 16px: iOS zooms the page on focus below that.

### Numbers
- Digits that align or change take `font-variant-numeric: lining-nums tabular-nums`: steppers, ratings, tables.
- Recipe numbers are set in `font.body`. Rating figures are set in `font.display`.

### Capitals and tracking

| Token | Value | Use |
|---|---|---|
| `letter-spacing.display` | -0.01em | Fraunces at display sizes |
| `letter-spacing.wide` | 0.04em | Dates and other short capitals |
| `letter-spacing.caps` | 0.14em | Eyebrows: the roaster line, section labels |
| `letter-spacing.wordmark` | 0.26em | The wordmark only |

Capitals are for short labels of four words or fewer. A coffee's name is never set in capitals.

### Line height

| Token | Value | Use |
|---|---|---|
| `line-height.tight` | 1.12 | Display type |
| `line-height.snug` | 1.3 | Titles, two-line rows |
| `line-height.body` | 1.5 | Body copy |
