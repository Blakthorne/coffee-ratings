# Governance

## Ownership
David owns the design. Claude builds it.

- **Anything you would see changes only with David's approval**: how something looks, reads or behaves. It is shown first, as a rendered example.
- **Anything you would not see** may go in without asking, with a line in the changelog: a contrast pairing, a bug in an example, a comment, a fix to the tools.
- **When the build needs something the spec does not have, the work stops and asks.** It does not improvise a component or a color.

## How a change is made
- Edit the source in `design/`: `tokens.json`, a Markdown file, or the files in `interactive/` and `icons/`.
- Never edit `styleguide.html` or `tokens.css`. They are built from the source.
- Run `node design/render.mjs`, then the checks below.
- For a visible change: publish the style guide, show it, and wait for a yes.
- Add a line to the changelog.
- A mockup made to decide something is deleted once the decision is written into the spec. The spec is the record.

## Checks
One command runs them all, and all must pass before a change is done.

```
sh design/check.sh
```

| Check | What it guards |
|---|---|
| `render.mjs --check` | The built style guide and `tokens.css` match their sources |
| `contrast.mjs` | Every color pairing the components use meets its contrast floor |
| `icons.mjs --check` | The icon rules match the files in `design/icons/` |
| `audit.mjs` | No raw colors, no primitive tokens, and every control declares its cursor |

## Versioning
The spec has one version number, kept here. **Current: 1.10.0**

- **Major**: a principle, the palette or a typeface changes, or a component is removed.
- **Minor**: a component, a token or a pattern is added.
- **Patch**: a fix that changes nothing you would see.

## Changelog
- 2026-12-31 — 1.10.0 — Taking a photo on the spot, asked for by David. On a touch screen the Photo input ends in two tiles, Take photo and Choose, in place of Add. He chose two tiles from a working mockup; the other option was one tile that opens a menu. A computer keeps Add.
- 2026-12-22 — 1.9.1 — Two fixes for Dialed opened from an Android home screen, asked for by David. The strip under the bar, around the gesture handle, was the page's color; it is the bar's now. A page with nothing more to show no longer scrolls, and a long Sheet keeps its top on the screen: Chrome counts the phone's status bar in `100dvh` there.
- 2026-12-22 — 1.9.0 — Sending a coffee to a friend (new pattern, Between Friends). David chose the label that turns over from a rendered mockup, and asked for photos and cafés to go too. New component, the Turning label, and one new token, `duration.turn`, the only motion longer than `duration.slow`. The Coffee label's figures may be one, two or three.
- 2026-12-22 — 1.8.0 — Approved by David from rendered options: on a first brewer, Weights and times moves out of the brewer's card into a Measuring group of its own, with a note that it goes for every cup (States, "First run"; Forms). Its second line, there and under Gear, says what turning it on does.
- 2026-12-22 — 1.7.0 — Approved by David from rendered screens: an email address and a password lead the way in, with a passkey and a code beside them (States, "Signing in"). A password is offered after an invitation or a code, once, and never asked for; it is changed in Settings. On an iPhone the home screen step follows an invitation. A Switch may show a password. Built from existing components; none was added.
- 2026-12-21 — 1.6.0 — Approved by David from rendered options, so friends with little gear can start with a cup. Home on day one is a blank label and Log a cup, in place of the three first steps (States, "First run"); Log offers home or a café until there has been a bag. Drip machine is a brew family, and the kinds of brewer come with examples. Weights and times is a switch under Gear that leaves the measured rows off the cup form; a Switch on a page with no Save bar takes effect as it is flipped. A Cup history without numbers leaves out its empty columns.
- 2026-12-21 — 1.5.0 — Approved by David from rendered options: putting Dialed on the home screen, a step on the way in (States, "On the home screen"). A blank label may stand above the steps it introduces, and a screen with no tab bar may have a primary button under it. New icons: share and home-add.
- 2026-12-21 — 1.4.0 — Approved by David from rendered screens, for Dialed with a few people in it. Signing in is a pattern now (States): an emailed code or a passkey in place of the password, the passkey offer, the invitation, and Who can sign in. Built from existing components; none was added or changed.
- 2026-12-11 — 1.3.0 — Approved by David from rendered options, to make Dialed feel like an app on a phone. The Page header stays at the top and takes a veil (`surface.veil`, `size.bar-blur`) once the page scrolls under it, with a late title on a coffee's page. A Sheet has a grabber (`size.grabber`), follows a finger dragged down, and slides away however it closes; opened by touch it shows no focus ring. A form's way out is the X. Back steps back through the phone's history, a saved form leaves none behind, and a page returned to is kept and current. The current tab scrolls to the top. Controls take no long-press preview or text selection, a double tap never zooms, and a form cannot be pulled to reload. A tick under the thumb on steps, ratings, switches and Save where the phone allows. A verdict now belongs to a bag: each bag's row ends in its own, the Cup history gains a bag line, the cup form gains "The bag" row, and Home's Not rated yet lists finished bags with none. Add a coffee leads with Photos, and a coffee you have had before becomes a new bag.
- 2026-12-07 — 1.2.0 — Approved by David from rendered options: moving between screens (the tab bar holds still and its marker glides, tabs fade through, deeper pages slide in from the right, forms rise and drop away); a saved cup's row is lit while its toast shows; the Log word sits `space.xs` below the disc in the tabs' color; a list stacks among text fields and stays in a row among steppers; Other on a list takes a name. The tab marker is now an element (`kx-tabbar__marker`) so it can glide.
- 2026-12-06 — 1.1.0 — Approved by David after the build: filter chips on the Coffees list, the cup form's More flavors field, and the When group on a cup's edit page. The app icon is the Coffee label's rule and diamond in its frame.
- 2026-12-06 — 1.0.0 — First complete spec: principles, tokens, foundations, 26 components, patterns, voice and accessibility.
