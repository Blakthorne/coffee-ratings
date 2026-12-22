---
name: Icon
purpose: A small outline picture that helps a label read faster.
variants: [add, back, camera, check, close, coffees, delete, down, edit, favorite, home, home-add, image, info, insights, less, more, next, places, search, settings, share, want, warning]
states: [default]
sizes: [sm, md, lg]
tokens:
  size-sm: size.icon-sm
  size-md: size.icon-md
  size-lg: size.icon-lg
  color: currentColor
relationships:
  - "Used inside Button, Stepper, Picker, Flavor chips and Photo input."
donts:
  - "Never leave a control with an icon and no words unless it has an aria-label."
  - "Never color an icon on its own. It takes the color of the text beside it."
  - "Never paste SVG into a page. Add the file to design/icons/ and run icons.mjs."
  - "Never name an icon for its shape. The name is its job: close, not x."
---
## Use When
- Beside a label, to make a familiar action faster to find: add, delete, search.
- Alone only where the meaning is universal and space is tight: close, back, more.

## Anatomy
One empty `span` with two classes, `kx-icon` and `kx-icon--<name>`. The shape is a CSS mask filled with `currentColor`, so the icon always matches the text beside it.

## Behavior
- `md` (20px) is the default, for use inside controls. `sm` (16px) sits inline with small text. `lg` (24px) is for the tab bar.
- An icon never shrinks or stretches inside a row.

## Accessibility
- Every icon is `aria-hidden="true"`. The words beside it, or the control's `aria-label`, carry the meaning.
- In forced-colors mode the icon is drawn in the system text color.

## Adding an icon
The set is Phosphor, regular weight (MIT license, in `design/icons/`). Save the new SVG as `design/icons/<job>.svg`, run `node design/icons.mjs`, and use it as `kx-icon--<job>`.

```html render
<div class="kx-demo kx-demo--wide">
  <p class="kx-demo__note">The set, named by job</p>
  <ul class="kx-demo__grid">
    <li><span class="kx-icon kx-icon--lg kx-icon--home" aria-hidden="true"></span>home</li>
    <li><span class="kx-icon kx-icon--lg kx-icon--coffees" aria-hidden="true"></span>coffees</li>
    <li><span class="kx-icon kx-icon--lg kx-icon--places" aria-hidden="true"></span>places</li>
    <li><span class="kx-icon kx-icon--lg kx-icon--insights" aria-hidden="true"></span>insights</li>
    <li><span class="kx-icon kx-icon--lg kx-icon--settings" aria-hidden="true"></span>settings</li>
    <li><span class="kx-icon kx-icon--lg kx-icon--add" aria-hidden="true"></span>add</li>
    <li><span class="kx-icon kx-icon--lg kx-icon--less" aria-hidden="true"></span>less</li>
    <li><span class="kx-icon kx-icon--lg kx-icon--check" aria-hidden="true"></span>check</li>
    <li><span class="kx-icon kx-icon--lg kx-icon--close" aria-hidden="true"></span>close</li>
    <li><span class="kx-icon kx-icon--lg kx-icon--back" aria-hidden="true"></span>back</li>
    <li><span class="kx-icon kx-icon--lg kx-icon--next" aria-hidden="true"></span>next</li>
    <li><span class="kx-icon kx-icon--lg kx-icon--down" aria-hidden="true"></span>down</li>
    <li><span class="kx-icon kx-icon--lg kx-icon--more" aria-hidden="true"></span>more</li>
    <li><span class="kx-icon kx-icon--lg kx-icon--search" aria-hidden="true"></span>search</li>
    <li><span class="kx-icon kx-icon--lg kx-icon--edit" aria-hidden="true"></span>edit</li>
    <li><span class="kx-icon kx-icon--lg kx-icon--delete" aria-hidden="true"></span>delete</li>
    <li><span class="kx-icon kx-icon--lg kx-icon--camera" aria-hidden="true"></span>camera</li>
    <li><span class="kx-icon kx-icon--lg kx-icon--image" aria-hidden="true"></span>image</li>
    <li><span class="kx-icon kx-icon--lg kx-icon--favorite" aria-hidden="true"></span>favorite</li>
    <li><span class="kx-icon kx-icon--lg kx-icon--want" aria-hidden="true"></span>want</li>
    <li><span class="kx-icon kx-icon--lg kx-icon--info" aria-hidden="true"></span>info</li>
    <li><span class="kx-icon kx-icon--lg kx-icon--warning" aria-hidden="true"></span>warning</li>
    <li><span class="kx-icon kx-icon--lg kx-icon--share" aria-hidden="true"></span>share</li>
    <li><span class="kx-icon kx-icon--lg kx-icon--home-add" aria-hidden="true"></span>home-add</li>
  </ul>
</div>
```

```html render
<div class="kx-demo">
  <p class="kx-demo__note">Three sizes</p>
  <div class="kx-cluster">
    <span class="kx-icon kx-icon--sm kx-icon--favorite" aria-hidden="true"></span>
    <span class="kx-icon kx-icon--favorite" aria-hidden="true"></span>
    <span class="kx-icon kx-icon--lg kx-icon--favorite" aria-hidden="true"></span>
  </div>
</div>
```
