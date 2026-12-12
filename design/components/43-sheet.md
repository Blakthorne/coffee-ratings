---
name: Sheet
purpose: The one pop-up. It rises from the bottom edge for a menu, a list to choose from, or a question.
variants: [menu, chooser, question]
states: [closed, open, dragged, leaving, hover, focus, pressed, chosen]
sizes: [md]
tokens:
  surface: color.surface.raised
  edge: color.border.subtle
  shadow: shadow.sheet
  shadow-wide: shadow.overlay
  scrim: color.surface.scrim
  title: color.text.primary
  text: color.text.secondary
  divider: color.border.subtle
  hover-wash: color.action.hover-wash
  pressed-wash: color.action.pressed-wash
  destructive: color.action.destructive-text
  radius: radius.surface
  row-height: size.row-min
  grabber: color.border.control
  grabber-width: size.grabber
  arrive: duration.slow
  leave: duration.base
  layer: z.modal
relationships:
  - "A menu holds List rows that act. A chooser holds options and belongs to a Picker row."
  - "A question ends in two Buttons: the action, then the way out."
  - "On a screen wider than breakpoint.regular the same sheet sits in the middle, as a dialog."
donts:
  - "Never open a sheet from a sheet. One pop-up at a time."
  - "Never put a form with more than one field in a sheet. That is a page."
  - "Never ask a question for something that can be undone. Do it, and offer Undo in a toast."
  - "Never leave a sheet without a way out in words. Every sheet has Cancel or its equal, so nothing depends on dragging it."
  - "Never close a sheet in a blink. It leaves the way it came."
  - "Never use a sheet to say something. A sheet is for choosing or deciding."
---
## Use When
- **Menu**: the actions behind a More button. Brew again, Edit cup, Delete cup.
- **Chooser**: picking one thing whose name needs room, from a Picker row. Which coffee, which bag, which brewer.
- **Question**: confirming something that cannot be undone. Deleting a cup.

## Anatomy
A raised panel with rounded top corners, fixed to the bottom of the screen over a dimmed page. At its top edge sits a grabber: a short pill, `size.grabber` wide, that says the sheet can be pulled down.

- **Menu**: rows edge to edge, each a word and an icon, then Cancel. A destructive row is red.
- **Chooser**: a title, then one row per option. The current one carries a check. Then Cancel.
- **Question**: a title that asks, one or two sentences on what will happen, then two full-width buttons: the action, and the way out.

## Behavior
- It slides up over `duration.slow` while the page behind dims. The page does not scroll while it is open.
- It closes on Cancel, on a tap on the dimmed page, on Esc, or by dragging it down. Closing it without choosing changes nothing.
- However it closes, it slides back down over `duration.base` while the page brightens.
- **Dragging**: put a finger anywhere on the sheet and pull down. The sheet follows the finger exactly. Let go past a third of its height, or with a quick flick, and it goes; otherwise it settles back. It cannot be dragged upward.
- A sheet long enough to scroll is not dragged: there, a finger scrolls the list. It still closes the other ways.
- Opened with a finger or a mouse, a sheet shows no focus ring: focus rests on the sheet itself. Opened from the keyboard, focus goes to its first control, or in a chooser to the current choice.
- Choosing an option writes it into the Picker row and closes the sheet.
- A sheet is never taller than the screen less `space.2xl`. A long list scrolls inside it.
- From `breakpoint.regular` up it sits in the middle of the screen, with all four corners rounded. There it has no grabber and is not dragged; it fades away when it closes.

## Accessibility
- A native `dialog` opened as a modal: focus moves into it and cannot leave, Esc closes it, and focus returns to the button that opened it.
- Every sheet has a name: its title, or an `aria-label` on a menu.
- Options are a native radio group. Arrow keys move through them without choosing; Enter or Space chooses.
- The dimmed page behind is inert to pointer, keyboard and screen reader alike.
- Dragging is never the only way to close a sheet. Cancel, Esc and the dimmed page all do the same.
- With reduced motion the sheet appears and leaves at once.

```html render
<div class="kx-demo kx-demo--card kx-demo--phone">
  <p class="kx-demo__note">Open each one</p>
  <div class="kx-stack kx-stack--sm">
    <div class="kx-cluster kx-cluster--between">
      <span>A cup's More menu</span>
      <button class="kx-btn kx-btn--secondary kx-btn--icon" type="button" aria-label="More" data-sheet-open="ex-sheet-menu"><span class="kx-icon kx-icon--more" aria-hidden="true"></span></button>
    </div>
    <button class="kx-picker" type="button" data-sheet-open="ex-sheet-brewer">
      <span class="kx-picker__label">Brewer</span>
      <span class="kx-picker__value"><span data-picker-text>V60 02</span><span class="kx-icon kx-icon--next" aria-hidden="true"></span></span>
    </button>
    <input type="hidden" name="ex-brewer" value="v60" data-picker-input="ex-sheet-brewer">
    <button class="kx-btn kx-btn--destructive kx-btn--block" type="button" data-sheet-open="ex-sheet-delete"><span class="kx-icon kx-icon--delete" aria-hidden="true"></span>Delete cup</button>
  </div>

  <dialog class="kx-sheet" id="ex-sheet-menu" aria-label="This cup">
    <div class="kx-sheet__body">
      <div class="kx-sheet__rows">
        <button class="kx-row" type="button" data-sheet-close><span class="kx-row__main"><span class="kx-row__title">Brew again</span></span><span class="kx-row__end"><span class="kx-icon kx-icon--add" aria-hidden="true"></span></span></button>
        <button class="kx-row" type="button" data-sheet-close><span class="kx-row__main"><span class="kx-row__title">Edit cup</span></span><span class="kx-row__end"><span class="kx-icon kx-icon--edit" aria-hidden="true"></span></span></button>
        <button class="kx-row kx-row--destructive" type="button" data-sheet-close><span class="kx-row__main"><span class="kx-row__title">Delete cup</span></span><span class="kx-row__end"><span class="kx-icon kx-icon--delete" aria-hidden="true"></span></span></button>
      </div>
      <button class="kx-btn kx-btn--ghost kx-btn--block" type="button" data-sheet-close>Cancel</button>
    </div>
  </dialog>

  <dialog class="kx-sheet" id="ex-sheet-brewer" aria-labelledby="ex-sheet-brewer-title">
    <div class="kx-sheet__body">
      <p class="kx-sheet__title" id="ex-sheet-brewer-title">Brewer</p>
      <div class="kx-sheet__rows" role="radiogroup" aria-labelledby="ex-sheet-brewer-title">
        <label class="kx-option"><input type="radio" name="ex-sheet-brewer-choice" value="v60" checked><span class="kx-option__label">V60 02</span><span class="kx-icon kx-icon--check" aria-hidden="true"></span></label>
        <label class="kx-option"><input type="radio" name="ex-sheet-brewer-choice" value="kalita"><span class="kx-option__label">Kalita Wave 185</span><span class="kx-icon kx-icon--check" aria-hidden="true"></span></label>
        <label class="kx-option"><input type="radio" name="ex-sheet-brewer-choice" value="aeropress"><span class="kx-option__label">AeroPress</span><span class="kx-icon kx-icon--check" aria-hidden="true"></span></label>
        <label class="kx-option"><input type="radio" name="ex-sheet-brewer-choice" value="espresso"><span class="kx-option__label">Espresso machine</span><span class="kx-icon kx-icon--check" aria-hidden="true"></span></label>
      </div>
      <button class="kx-btn kx-btn--ghost kx-btn--block" type="button" data-sheet-close>Cancel</button>
    </div>
  </dialog>

  <dialog class="kx-sheet" id="ex-sheet-delete" aria-labelledby="ex-sheet-delete-title" aria-describedby="ex-sheet-delete-text">
    <div class="kx-sheet__body">
      <p class="kx-sheet__title" id="ex-sheet-delete-title">Delete this cup?</p>
      <p class="kx-sheet__text" id="ex-sheet-delete-text">Your Dec 6 cup of Hambela Natural will be gone for good.</p>
      <div class="kx-stack kx-stack--sm">
        <button class="kx-btn kx-btn--destructive kx-btn--block" type="button" data-sheet-close>Delete cup</button>
        <button class="kx-btn kx-btn--secondary kx-btn--block" type="button" data-sheet-close>Keep it</button>
      </div>
    </div>
  </dialog>
</div>
```
