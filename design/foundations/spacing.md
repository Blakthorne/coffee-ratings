## Spacing

Layout uses these steps only; no raw pixel values.

| Token | Value | Token | Value |
|---|---|---|---|
| `space.3xs` | 2px | `space.md` | 16px |
| `space.2xs` | 4px | `space.lg` | 24px |
| `space.xs` | 8px | `space.xl` | 32px |
| `space.sm` | 12px | `space.2xl` | 48px |

### Where each step goes

| Where | Step |
|---|---|
| Page gutter on a phone | `md` |
| Padding inside a card | `md` |
| Between a label and its control | `xs` |
| Between rows in one group | none; a hairline divides them |
| Between groups or cards | `lg` |
| Between stacked buttons | `sm` |
| Between chips | `xs` |

### Sizes (comfortable density)

| Token | Value | Use |
|---|---|---|
| `size.touch-min` | 44px | Thumb first: nothing you tap on a phone is smaller |
| `size.control-md` | 48px | Stepper buttons, inputs, choice tiles |
| `size.control-lg` | 56px | The primary action |
| `size.row-min` | 64px | Form and list rows |
| `size.control-sm` | 36px | Read-only chips and dense desktop contexts; not a touch target on its own |
| `size.target-min` | 24px | The WCAG 2.2 floor (SC 2.5.8), and the height of a Tag |
| `size.thumb` | 88px | A photo thumbnail, and the add-photo tile beside it |
| `size.grabber` | 36px | The width of the grabber at the top of a sheet |
| `size.bar-blur` | 18px | How far the header's veil blurs what scrolls under it |
| `size.phone` | 390px | The phone width every screen is designed and checked at |
| `size.column` | 560px | The widest the app's one column grows |
