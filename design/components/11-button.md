---
name: Button
purpose: Starts one action.
variants: [primary, secondary, ghost, destructive]
states: [default, hover, focus, pressed, disabled, loading]
sizes: [md, lg]
tokens:
  primary-fill: color.action.primary
  primary-fill-hover: color.action.primary-hover
  primary-fill-pressed: color.action.primary-pressed
  primary-label: color.action.primary-text
  secondary-edge: color.border.control
  secondary-edge-hover: color.action.secondary-hover
  secondary-label: color.action.secondary-text
  ghost-label: color.text.action
  hover-wash: color.action.hover-wash
  pressed-wash: color.action.pressed-wash
  destructive-label: color.action.destructive-text
  destructive-hover: color.action.destructive-hover
  destructive-pressed: color.action.destructive-pressed
  disabled-fill: color.surface.subtle
  disabled-label: color.text.disabled
  radius: radius.control
  height-md: size.control-md
  height-lg: size.control-lg
  label-md: font-size.body
  label-lg: font-size.title
  label-weight: font-weight.semibold
  pressed-scale: scale.pressed
relationships:
  - "A screen's main action sits in the Sticky save bar."
  - "Stepper and Photo input have their own buttons. Never put a Button inside them."
donts:
  - "Never more than one primary button on a screen."
  - "Never a solid red button. Destructive is outlined, and the action asks for confirmation."
  - "Never disable a button without saying why nearby."
  - "Never use a ghost button for the only action on a screen."
---
## Use When
- **Primary**: the one act that finishes a screen, such as Save cup. One per screen.
- **Secondary**: an action that matters but is not the main one.
- **Ghost**: a low-stakes action, such as Cancel or Clear.
- **Destructive**: deleting something.

A button that goes to another page is an `a` element with the same classes.

## Anatomy
A label, an optional icon before it, and a container with `radius.control`. The primary button is a solid crema fill. Secondary and destructive are outlines. Ghost is colored text.

## Behavior
- `md` (48px) is the default. `lg` (56px) is for the screen's main action.
- `kx-btn--block` fills the row. `kx-btn--icon` makes a square button for a lone icon.
- A label stays on one line where it fits, and wraps rather than being cut off.
- Pressing scales the button to `scale.pressed` over `duration.fast`.
- **Loading**: the button that submits a form keeps its width, swaps its label for a spinner, and ignores a second press until the request ends. A form that does not leave the page, such as a download, opts out with `data-no-busy`.

## Accessibility
- A real `button` or `a`. Enter and Space activate it.
- An icon-only button has an `aria-label`.
- Loading sets `aria-busy="true"`. Disabled uses the `disabled` attribute.
- Every size meets `size.touch-min`.

```html render
<div class="kx-demo kx-demo--phone">
  <p class="kx-demo__note">The four variants</p>
  <div class="kx-stack kx-stack--sm">
    <button class="kx-btn kx-btn--primary kx-btn--lg kx-btn--block" type="button">Save cup</button>
    <button class="kx-btn kx-btn--secondary kx-btn--block" type="button">Start from a recipe</button>
    <div class="kx-cluster kx-cluster--between">
      <button class="kx-btn kx-btn--ghost" type="button">Cancel</button>
      <button class="kx-btn kx-btn--destructive" type="button"><span class="kx-icon kx-icon--delete" aria-hidden="true"></span>Delete cup</button>
    </div>
  </div>
</div>
```

```html render
<div class="kx-demo kx-demo--card kx-demo--phone">
  <p class="kx-demo__note">On a card, with icons</p>
  <div class="kx-stack kx-stack--sm">
    <div class="kx-cluster">
      <button class="kx-btn kx-btn--primary" type="button"><span class="kx-icon kx-icon--add" aria-hidden="true"></span>Log a cup</button>
      <button class="kx-btn kx-btn--secondary" type="button">Rate later</button>
    </div>
    <div class="kx-cluster">
      <button class="kx-btn kx-btn--secondary kx-btn--icon" type="button" aria-label="Edit"><span class="kx-icon kx-icon--edit" aria-hidden="true"></span></button>
      <button class="kx-btn kx-btn--ghost kx-btn--icon" type="button" aria-label="More"><span class="kx-icon kx-icon--more" aria-hidden="true"></span></button>
      <button class="kx-btn kx-btn--ghost" type="button">Clear</button>
    </div>
  </div>
</div>
```

```html render
<div class="kx-demo kx-demo--phone">
  <p class="kx-demo__note">Loading (press it) and disabled</p>
  <form class="kx-stack kx-stack--sm" data-demo-request="1800">
    <button class="kx-btn kx-btn--primary kx-btn--lg kx-btn--block" type="submit">Save cup</button>
    <button class="kx-btn kx-btn--primary kx-btn--lg kx-btn--block" type="button" disabled>Save cup</button>
    <button class="kx-btn kx-btn--secondary kx-btn--block" type="button" disabled>Start from a recipe</button>
  </form>
</div>
```
