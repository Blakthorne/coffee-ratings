# coffee-ratings

A personal web app for logging and rating coffee, for David and a few friends he lets in. Each person has a diary of their own, in a database of its own, on Cloudflare Workers. Its name in the interface is **Dialed**.

This file holds the standing rules for work in this repo. Read `docs/architecture/build-plan.md` for where the build stands, `docs/domain.md` for the words, and `docs/development.md` for how to run things.

## Standing rules

- **No AI and no usage-billed services.** No Claude API, no LLM SDKs, nothing that bills per use. `scripts/forbidden-code.sh` refuses the common SDKs.
- **The repo is public.** Real hostnames, addresses, IP addresses, places and keys never enter it: not in code, docs, commits, issues or screenshots. Use `coffee.example.com` and environment variables. `pnpm hygiene` checks every file against a local, git-ignored `.hygiene-denylist`.
- **Scope changes need a recorded decision** in `docs/architecture/decisions.md`. Anything not in the plan is out until David says otherwise.
- **Conventional commits**, one logical change each. Commit or push only when David asks; milestones go up as one pull request each, merged by David.
- **Comments say what code does and why**, not what changed.
- **Migrations are add-only.** No statement that loses data without a `-- destructive-ok: <reason>` line and David's approval. A snapshot is taken before every migration.
- **Never deploy unless David asks.** Deploys also wait for his approval in GitHub.
- **The clock is read only in `src/time/time.ts`.** No `new Date(` anywhere else.
- **The database enforces the rules**, not just the forms. A new rule gets a CHECK and a test in `test/db/` that shows it refusing a bad row.
- **Verify with `pnpm check`** before saying something works. `pnpm check:quick` skips the browser tests.

## Design system (source of truth: `design/`)

All UI work follows the design spec in `design/`. Its rendered form is `design/styleguide.html`.

- **Read first.** Before touching any UI, read `design/principles.md` and the pages in `design/foundations/`, `design/components/` and `design/patterns/` for what you are building.
- **Build from the reference.** `design/interactive/components.css` and `components.js` are the implementation of every component, with classes prefixed `kx-`. The app links these files. It does not restyle or rewrite them. `src/ui/kit.tsx` and `src/ui/fields.tsx` print their markup.
- **Semantic tokens only.** Use the variables in `design/tokens.css`. Never a primitive token (`--color-primitive-*`), and never a raw color, size or font.
- **Nothing new without asking.** If a screen needs a component, a color or a pattern the spec does not have, stop and ask David. Do not improvise one.
- **David approves anything visible.** A change to how something looks, reads or behaves is shown to him first, as a rendered example. A fix nobody would see goes in with a line in the changelog. See `design/governance.md`.
- **Words follow `design/foundations/voice.md`.** Warm, like a barista. Dates read Dec 6; times read 3:10 PM.
- **Every control declares its cursor**: `pointer`, or `default` when disabled. `design/audit.mjs` enforces it.
- **Never edit `design/styleguide.html` or `design/tokens.css`.** They are built. Edit the source and run `node design/render.mjs`. For an icon, add the SVG to `design/icons/` and run `node design/icons.mjs`.
- **Verify.** `sh design/check.sh` must pass.
