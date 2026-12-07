## Iconography

The set is **Phosphor**, regular weight (MIT license). It is an outline set with soft corners, which suits the rounded terminals of the display face.

- An icon takes `currentColor`: it is always the color of the text beside it.
- An icon never carries meaning alone. It sits beside a label, or its control has an accessible name.
- Icons are named for their job, not their shape: `close`, `delete`, `want`.

| Token | Size | Use |
|---|---|---|
| `size.icon-sm` | 16px | Inline with small text, the mark on a chip |
| `size.icon-md` | 20px | Inside controls. The default |
| `size.icon-lg` | 24px | The tab bar |

### How icons are built
- The source of truth is one SVG per icon in `design/icons/`, with the license beside them.
- `node design/icons.mjs` turns them into CSS masks inside `interactive/components.css`. A page needs no sprite and no inline SVG: an icon is one empty `span`.
- `node design/icons.mjs --check` fails when the stylesheet is out of step with the folder.
- Only icons the app uses are in the set. Add one when a component needs it, not before.

The full set is shown under Components, Icon.
