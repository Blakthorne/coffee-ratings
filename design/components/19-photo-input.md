---
name: Photo input
purpose: Adds photos to a cup, a coffee or a place, and shows the ones already there.
variants: [default]
states: [empty, with photos, uploading, failed, hover, focus]
sizes: [md]
tokens:
  thumb-size: size.thumb
  thumb-edge: color.border.subtle
  thumb-ground: color.surface.sunken
  add-edge: color.border.control
  add-label: color.text.secondary
  hover-wash: color.action.hover-wash
  pressed-wash: color.action.pressed-wash
  remove-disc: color.surface.raised
  remove-icon: color.text.primary
  failed-edge: color.feedback.error
  uploading: opacity.waiting
  radius: radius.control
  gap: space.xs
relationships:
  - "Labelled by a Field. A failed upload shows the field's error."
  - "Saved photos are shown elsewhere with Photo thumbnail."
  - "Uses the camera, image and close Icons."
donts:
  - "Never upload on Save. A photo starts uploading when it is chosen, so Save is instant."
  - "Never crop a photo to fit. Thumbnails cover their square; the full picture is kept."
  - "Never delete a saved photo without a confirmation."
  - "Never show a file name. The thumbnail is the identity."
---
## Use When
On the cup, coffee and place forms, for a picture of the bag, the cup or the café.

On Add a coffee it comes first, above the coffee's name: the bag is in your hand, and most of what the form asks is printed on it. On the other forms it comes last.

## Anatomy
A row of square thumbnails, `size.thumb` on a side, ending in two dashed tiles: **Take photo** and **Choose**. With a mouse there is one, **Add**. Each thumbnail has a remove button in its top corner.

## Behavior
- On a touch screen, **Take photo** opens the camera, one picture at a time, and **Choose** opens the photo library, where several can be picked. They are two tiles because Chrome on Android, asked for a picture, offers only the library.
- With a mouse there is no camera to open, so one **Add** tile opens the files.
- Every tile is a native file input.
- They accept JPEG, PNG and WebP, which makes an iPhone convert its own format before sending.
- A chosen photo appears at once, dimmed with a spinner while it uploads.
- A failed upload keeps its thumbnail with an error edge, and the field's error says what to do.
- Thumbnails wrap onto further rows. The tiles to add more are always last.

## Accessibility
- Each tile is its file input's `label`, so it has a name and works from the keyboard.
- Every photo has `alt` text. Every remove button is named for its photo: "Remove photo 2".
- The remove button's target is `size.touch-min` square, though the disc drawn inside it is smaller.
- An uploading photo has `aria-busy="true"`.

```html render
<div class="kx-demo kx-demo--phone">
  <p class="kx-demo__note">Add one of your own</p>
  <div class="kx-field">
    <span class="kx-field__label" id="ex-photos-label">Photos</span>
    <ul class="kx-photos" aria-labelledby="ex-photos-label" data-demo-photos>
      <li class="kx-photo"><span class="kx-photo__img kx-demo__photo" role="img" aria-label="Photo 1"><span class="kx-icon kx-icon--lg kx-icon--image" aria-hidden="true"></span></span><button class="kx-photo__remove" type="button" aria-label="Remove photo 1"><span class="kx-icon kx-icon--sm kx-icon--close" aria-hidden="true"></span></button></li>
      <li class="kx-photo" aria-busy="true"><span class="kx-photo__img kx-demo__photo" role="img" aria-label="Photo 2, uploading"><span class="kx-icon kx-icon--lg kx-icon--image" aria-hidden="true"></span></span></li>
      <li class="kx-photos__touch"><label class="kx-photo-add"><input type="file" name="ex-photos-camera" accept="image/jpeg,image/png,image/webp" capture="environment"><span class="kx-icon kx-icon--camera" aria-hidden="true"></span><span>Take photo</span></label></li>
      <li><label class="kx-photo-add"><input type="file" name="ex-photos" accept="image/jpeg,image/png,image/webp" multiple><span class="kx-photos__touch"><span class="kx-icon kx-icon--image" aria-hidden="true"></span><span>Choose</span></span><span class="kx-photos__mouse"><span class="kx-icon kx-icon--camera" aria-hidden="true"></span><span>Add</span></span></label></li>
    </ul>
  </div>
</div>
```

```html render
<div class="kx-demo kx-demo--card kx-demo--phone">
  <p class="kx-demo__note">Empty, and a failed upload</p>
  <div class="kx-stack">
    <div class="kx-field">
      <span class="kx-field__label" id="ex-photos-empty-label">Photos</span>
      <ul class="kx-photos" aria-labelledby="ex-photos-empty-label">
        <li class="kx-photos__touch"><label class="kx-photo-add"><input type="file" name="ex-photos-empty-camera" accept="image/jpeg,image/png,image/webp" capture="environment"><span class="kx-icon kx-icon--camera" aria-hidden="true"></span><span>Take photo</span></label></li>
        <li><label class="kx-photo-add"><input type="file" name="ex-photos-empty" accept="image/jpeg,image/png,image/webp" multiple><span class="kx-photos__touch"><span class="kx-icon kx-icon--image" aria-hidden="true"></span><span>Choose</span></span><span class="kx-photos__mouse"><span class="kx-icon kx-icon--camera" aria-hidden="true"></span><span>Add</span></span></label></li>
      </ul>
    </div>
    <div class="kx-field">
      <span class="kx-field__label" id="ex-photos-fail-label">Photos</span>
      <ul class="kx-photos" aria-labelledby="ex-photos-fail-label" aria-describedby="ex-photos-fail-msg">
        <li class="kx-photo kx-photo--error"><span class="kx-photo__img kx-demo__photo" role="img" aria-label="Photo 1, not uploaded"><span class="kx-icon kx-icon--lg kx-icon--image" aria-hidden="true"></span></span><button class="kx-photo__remove" type="button" aria-label="Remove photo 1"><span class="kx-icon kx-icon--sm kx-icon--close" aria-hidden="true"></span></button></li>
        <li class="kx-photos__touch"><label class="kx-photo-add"><input type="file" name="ex-photos-fail-camera" accept="image/jpeg,image/png,image/webp" capture="environment"><span class="kx-icon kx-icon--camera" aria-hidden="true"></span><span>Take photo</span></label></li>
        <li><label class="kx-photo-add"><input type="file" name="ex-photos-fail" accept="image/jpeg,image/png,image/webp" multiple><span class="kx-photos__touch"><span class="kx-icon kx-icon--image" aria-hidden="true"></span><span>Choose</span></span><span class="kx-photos__mouse"><span class="kx-icon kx-icon--camera" aria-hidden="true"></span><span>Add</span></span></label></li>
      </ul>
      <span class="kx-field__error" id="ex-photos-fail-msg"><span class="kx-icon kx-icon--sm kx-icon--warning" aria-hidden="true"></span>That photo didn't make it. Take it off and try adding it again.</span>
    </div>
  </div>
</div>
```
