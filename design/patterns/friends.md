## Between Friends

A person can send a friend one coffee, or one café. Diaries stay private: the friend gets a copy of what was on the send page and nothing else.

### How it goes

| Step | Where | What it is |
|---|---|---|
| Send to a friend | A secondary button on a coffee's page and on a cup's | A form: who it is for, why this one, and the photos to go with it |
| It arrives | An email that says who, and the friend's Home | A Turning label |
| Yes | Want to try, or Want to visit for a café | The coffee joins Coffees, the café joins Places, each on its want list |
| No | Not this time | It is put away. The sender is not told |
| Hearing back | A Sheet, after the friend's verdict on that coffee or rated cup at that café | Tell David, or Keep it to yourself |
| What they thought | The sender's Home | The Coffee label with both figures, until it is put away |

### Rules
- **One friend at a time.** The point is that it was chosen for them. There is no Send to everyone.
- **What goes is what is on the page.** The form shows everything the friend will get: the coffee, the figure, the note, the photos. Photos can be taken off or added before it goes.
- **A cup from a café sends the café too.** A cup made at home sends its coffee.
- **Asked once.** The sheet that offers to tell a friend comes up by itself once. After that it is a row on the coffee's or the café's page.
- **One label on Home.** The first coffee to arrive is shown, with a line saying how many wait behind it. What a friend thought waits until those are answered.
- **It leaves a trace.** A coffee that came from a friend keeps their note, figure and photos in a group named From David. One that was sent keeps a Sent to group, with what came back.
- **A name first.** Sending asks for a first name once, since the friend has to know who it is from. Friends find each other by it. An email address is never shown to another friend.
- **No counts, no likes, no badges.** Nothing keeps score.

### Asking what they thought
```html render
<div class="kx-demo kx-demo--card kx-demo--phone">
  <p class="kx-demo__note">After a verdict on a coffee from a friend</p>
  <button class="kx-btn kx-btn--secondary kx-btn--block" type="button" data-sheet-open="pf-sheet-tell">Open the sheet</button>
  <dialog class="kx-sheet" id="pf-sheet-tell" aria-labelledby="pf-sheet-tell-title" aria-describedby="pf-sheet-tell-text">
    <div class="kx-sheet__body">
      <p class="kx-sheet__title" id="pf-sheet-tell-title">Tell David what you thought?</p>
      <p class="kx-sheet__text" id="pf-sheet-tell-text">David sent you this one. Your 8.5 goes back, with a line if you like.</p>
      <div class="kx-field"><label class="kx-field__label" for="pf-line">A line for David</label><textarea class="kx-textarea" id="pf-line" rows="2"></textarea></div>
      <div class="kx-stack kx-stack--sm">
        <button class="kx-btn kx-btn--primary kx-btn--block" type="button" data-sheet-close>Tell David</button>
        <button class="kx-btn kx-btn--ghost kx-btn--block" type="button" data-sheet-close>Keep it to yourself</button>
      </div>
    </div>
  </dialog>
</div>
```
