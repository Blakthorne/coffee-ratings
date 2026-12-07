---
name: Photo thumbnail
purpose: Shows the photos saved on a cup, a coffee or a place.
variants: [link, static]
states: [default, hover, focus]
sizes: [md]
tokens:
  size: size.thumb
  edge: color.border.subtle
  edge-hover: color.border.strong
  ground: color.surface.sunken
  radius: radius.control
  gap: space.xs
relationships:
  - "The read-only partner of Photo input, at the same size."
  - "Tapping one opens the full photo."
donts:
  - "Never stretch or distort a photo. It covers its square and is cropped from the center."
  - "Never wrap thumbnails onto a second row on a page. The strip scrolls sideways."
  - "Never show a placeholder where there are no photos. No photos, no strip."
---
## Use When
On a cup's, a coffee's or a place's page, to show its photos. Editing them happens in Photo input.

## Anatomy
A single row of squares, `size.thumb` on a side, each a link to the full photo.

## Behavior
- The row scrolls sideways when the photos do not fit, and snaps to the start of a photo.
- A thumbnail's edge brightens on hover.
- With no photos, the strip is not shown at all.

## Accessibility
- Every photo has `alt` text saying what it shows.
- Each thumbnail is a link, reachable with Tab; the strip also scrolls with the arrow keys once focus is inside it.
- The focus ring is drawn inside the square, because the scrolling strip clips anything outside it.

```html render
<div class="kx-demo kx-demo--phone">
  <p class="kx-demo__note">Five photos. The strip scrolls sideways</p>
  <ul class="kx-thumbs">
    <li><a class="kx-thumb" href="#c-27-photo-thumbnail"><span class="kx-photo__img kx-demo__photo" role="img" aria-label="The bag, front"><span class="kx-icon kx-icon--lg kx-icon--image" aria-hidden="true"></span></span></a></li>
    <li><a class="kx-thumb" href="#c-27-photo-thumbnail"><span class="kx-photo__img kx-demo__photo" role="img" aria-label="The bag, back"><span class="kx-icon kx-icon--lg kx-icon--image" aria-hidden="true"></span></span></a></li>
    <li><a class="kx-thumb" href="#c-27-photo-thumbnail"><span class="kx-photo__img kx-demo__photo" role="img" aria-label="The beans"><span class="kx-icon kx-icon--lg kx-icon--image" aria-hidden="true"></span></span></a></li>
    <li><a class="kx-thumb" href="#c-27-photo-thumbnail"><span class="kx-photo__img kx-demo__photo" role="img" aria-label="The cup"><span class="kx-icon kx-icon--lg kx-icon--image" aria-hidden="true"></span></span></a></li>
    <li><a class="kx-thumb" href="#c-27-photo-thumbnail"><span class="kx-photo__img kx-demo__photo" role="img" aria-label="The brew bar"><span class="kx-icon kx-icon--lg kx-icon--image" aria-hidden="true"></span></span></a></li>
  </ul>
</div>
```
