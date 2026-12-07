# coffee-ratings

A personal, single-user web app for logging and rating coffee. Its name in the interface is **Dialed**.

This file holds the standing rules for work in this repo. It starts with the design system; the rest arrives with the app's foundations.

## Design system (source of truth: `design/`)

All UI work follows the design spec in `design/`. Its rendered form is `design/styleguide.html`.

- **Read first.** Before touching any UI, read `design/principles.md` and the pages in `design/foundations/`, `design/components/` and `design/patterns/` for what you are building.
- **Build from the reference.** `design/interactive/components.css` and `components.js` are the implementation of every component, with classes prefixed `kx-`. The app links these files. It does not restyle or rewrite them.
- **Semantic tokens only.** Use the variables in `design/tokens.css`. Never a primitive token (`--color-primitive-*`), and never a raw color, size or font.
- **Nothing new without asking.** If a screen needs a component, a color or a pattern the spec does not have, stop and ask David. Do not improvise one.
- **David approves anything visible.** A change to how something looks, reads or behaves is shown to him first, as a rendered example. A fix nobody would see goes in with a line in the changelog. See `design/governance.md`.
- **Words follow `design/foundations/voice.md`.** Warm, like a barista. Dates read Dec 6; times read 3:10 PM.
- **Every control declares its cursor**: `pointer`, or `default` when disabled. `design/audit.mjs` enforces it.
- **Never edit `design/styleguide.html` or `design/tokens.css`.** They are built. Edit the source and run `node design/render.mjs`. For an icon, add the SVG to `design/icons/` and run `node design/icons.mjs`.
- **Verify.** `sh design/check.sh` must pass.
