## Forms

Every form is one column of grouped rows that ends in the Save bar.

### Rules
- **Groups.** Related rows share a card under a small title: Recipe, How was it, Notes, Photos.
- **Rows or full width.** A short value sits in a row, label on the left and control on the right. Text gets the full width with its label above. A list follows its neighbors: stacked among text fields (a coffee's Process, under Country), in a row among steppers (the cup form's Grinder, Drink and Milk).
- **Other, with a name.** Picking Other on a list opens a field under it to type what it is. See Picker.
- **Only what applies.** The brew family decides the rows. A capsule cup has no grind row; it is not shown disabled.
- **Filled in for you.** Recipe numbers start from your last cup of this bag on this brewer. Rating, flavors and notes always start empty.
- **Nothing is marked required or optional.** Almost everything is optional, and the two things a cup needs (a bag and a brewer) arrive already chosen.
- **Save is always there.** It is never disabled. Checking happens when you press it.
- **Leaving.** A form's way out is the X at the top left. With nothing changed it just closes. With changes it asks first, in a Sheet.
- **After saving** you land back where you came from, and a Toast confirms it. A saved cup's row is lit there while the toast shows. The saved form is gone from the phone's history: going back never reopens it.
- **Coming and going.** A form rises from the bottom over the page you were on and drops away when you save or close it. See Motion, "Moving between screens".
- **Nothing reloads under your thumb.** On a form, pulling down past the top does not refresh the page, so what you typed is never lost that way.

### When something needs fixing
- The form comes back with everything you entered still in it.
- One Banner at the top says how many things need a look.
- Each field with a problem shows a red edge and one friendly sentence under it, saying what is needed.
- Focus moves to the first such field.

### The cup form, by brew family

| Family | Rows in Recipe |
|---|---|
| Drip machine | Brewer, Dose, Water, Milk, Iced |
| Pour-over | Brewer, Grind, Dose, Water, Time, Temperature, Technique |
| Immersion | Brewer, Grind, Dose, Water, Steep time, Temperature |
| Espresso | Brewer, Grind, Dose, Yield, Shot time, then Drink, Milk, Iced |
| Capsule | Drink, Iced, Water or milk |
| At a café | Place, Drink, Milk, Iced, Coffee if known, Price |

- **Weights and times** is one switch, under Gear. Off, the rows that take a scale, a timer or a thermometer are left out: Dose, Water, Yield, Time and Temperature, whatever a family calls them. A French press is then a brewer and how it was. A cup or recipe that already has a number keeps its rows, so nothing saved is lost or stuck.
- It is off for someone new, who is asked once, with their first brewer. It stands under the brewer in a Measuring group, as it does under Gear, because it goes for every cup and not for that brewer.
- **Kinds of brewer come with examples** where the name alone may not say enough: Pour-over (V60, Chemex), Immersion (French press, AeroPress), Capsule (Nespresso, Keurig). The examples are only in the list you choose from; everywhere else the kind goes by its name.

Every cup then has the same three groups: **How was it** (Rating, The bag, Extraction, Strength, Flavors), **Notes** (Notes, Next time) and **Photos**.

- **The bag** is the verdict on the whole bag, kept beside the rating of this cup so that judging the coffee is as routine as judging the cup. It is a Stepper in half points. It starts at the bag's verdict as you last left it; on a bag with none it is empty, and the first press starts from the average of the bag's cups (7.0 with no rated cup). It is saved with the cup. Left empty, the verdict stays as it was.

- Under the flavor chips, which start with the roaster's notes, a **More flavors** text field takes any other flavor by name.
- A new cup is logged for now. On a cup's edit page a fourth group, **When** (Day and Time rows), follows Photos.

### Adding a coffee
- **Photos lead.** The Photo input is the first group, with the line "Snap the bag first. Most of what is asked below is printed on it." Then The coffee, then Your bag.
- **A coffee you have had before becomes a new bag.** The same roaster and the same name (capitals aside) is the same coffee. Saving adds a bag to it and lands on the coffee's page with "You've had this one before. New bag added." and the new bag's row lit. The photo joins the coffee's photos, and a country, process or roaster's notes it was missing are filled in; what it already says is left alone.
- Only when no bag would be added (Want to try is on) does the form come back, saying the coffee is already there.

### Keyboards
- Weights and temperatures ask for the decimal pad; times ask for the number pad.
- Names capitalize each word and turn autocorrect off.
- Notes use the ordinary keyboard, with sentences capitalized.

### The cup form
```html render
<div class="kx-demo kx-demo--screen kx-demo--tall">
  <div class="kx-demo__scroll">
    <form class="kx-page kx-page--save" data-demo-request="1800">
      <header class="kx-header kx-header--back">
        <a class="kx-btn kx-btn--ghost kx-btn--icon" href="#p-forms" aria-label="Back to Home"><span class="kx-icon kx-icon--close" aria-hidden="true"></span></a>
        <p class="kx-header__title">Log a cup</p>
      </header>
      <div class="kx-page__body">
        <div class="kx-banner">
          <span class="kx-icon kx-icon--info" aria-hidden="true"></span>
          <p class="kx-banner__text"><strong>Next time:</strong> three clicks finer. <span class="kx-banner__meta">From your cup on Dec 4.</span></p>
        </div>
        <article class="kx-label kx-label--compact">
          <div class="kx-label__frame">
            <p class="kx-label__roaster">North Lantern Roasters</p>
            <p class="kx-label__name">Hambela Natural</p>
            <p class="kx-label__origin">Roasted Nov 24 &middot; Best 9.0</p>
          </div>
        </article>
        <section class="kx-group">
          <h4 class="kx-group__title">Recipe</h4>
          <div class="kx-card kx-rows">
            <button class="kx-picker" type="button" data-sheet-open="pt-sheet-brewer">
              <span class="kx-picker__label">Brewer</span>
              <span class="kx-picker__value"><span data-picker-text>V60 02</span><span class="kx-icon kx-icon--next" aria-hidden="true"></span></span>
            </button>
            <div class="kx-field kx-field--row">
              <label class="kx-field__label" for="pt-grind">Grind<small>K-Ultra</small></label>
              <div class="kx-stepper" data-format="dotted" data-bases="10,10" data-min="0.0.0">
                <button class="kx-stepper__btn" type="button" data-step-dir="-1" aria-label="Finer grind"><span class="kx-icon kx-icon--less" aria-hidden="true"></span></button>
                <label class="kx-stepper__value"><input class="kx-stepper__input" id="pt-grind" name="pt-grind" value="0.8.4" inputmode="decimal" autocomplete="off"></label>
                <button class="kx-stepper__btn" type="button" data-step-dir="1" aria-label="Coarser grind"><span class="kx-icon kx-icon--add" aria-hidden="true"></span></button>
              </div>
            </div>
            <div class="kx-field kx-field--row">
              <label class="kx-field__label" for="pt-dose">Dose<span class="kx-vh">, grams</span></label>
              <div class="kx-stepper" data-format="number" data-step="0.1" data-min="0.1" data-max="99.9">
                <button class="kx-stepper__btn" type="button" data-step-dir="-1" aria-label="Less dose"><span class="kx-icon kx-icon--less" aria-hidden="true"></span></button>
                <label class="kx-stepper__value"><input class="kx-stepper__input" id="pt-dose" name="pt-dose" value="18.0" inputmode="decimal" autocomplete="off"><span class="kx-stepper__unit" aria-hidden="true">g</span></label>
                <button class="kx-stepper__btn" type="button" data-step-dir="1" aria-label="More dose"><span class="kx-icon kx-icon--add" aria-hidden="true"></span></button>
              </div>
            </div>
            <div class="kx-field kx-field--row">
              <label class="kx-field__label" for="pt-water">Water<span class="kx-vh">, grams</span></label>
              <div class="kx-stepper" data-format="number" data-step="5" data-min="5" data-max="2000">
                <button class="kx-stepper__btn" type="button" data-step-dir="-1" aria-label="Less water"><span class="kx-icon kx-icon--less" aria-hidden="true"></span></button>
                <label class="kx-stepper__value"><input class="kx-stepper__input" id="pt-water" name="pt-water" value="290" inputmode="numeric" autocomplete="off"><span class="kx-stepper__unit" aria-hidden="true">g</span></label>
                <button class="kx-stepper__btn" type="button" data-step-dir="1" aria-label="More water"><span class="kx-icon kx-icon--add" aria-hidden="true"></span></button>
              </div>
            </div>
            <div class="kx-field kx-field--row">
              <label class="kx-field__label" for="pt-time">Time<span class="kx-vh">, minutes and seconds</span></label>
              <div class="kx-stepper" data-format="time" data-step="5" data-min="0:05">
                <button class="kx-stepper__btn" type="button" data-step-dir="-1" aria-label="Less time"><span class="kx-icon kx-icon--less" aria-hidden="true"></span></button>
                <label class="kx-stepper__value"><input class="kx-stepper__input" id="pt-time" name="pt-time" value="2:30" inputmode="numeric" autocomplete="off"></label>
                <button class="kx-stepper__btn" type="button" data-step-dir="1" aria-label="More time"><span class="kx-icon kx-icon--add" aria-hidden="true"></span></button>
              </div>
            </div>
            <div class="kx-field kx-field--row">
              <label class="kx-field__label" for="pt-temp">Temperature<span class="kx-vh">, degrees Fahrenheit</span></label>
              <div class="kx-stepper" data-format="number" data-step="1" data-min="33" data-max="212">
                <button class="kx-stepper__btn" type="button" data-step-dir="-1" aria-label="Lower temperature"><span class="kx-icon kx-icon--less" aria-hidden="true"></span></button>
                <label class="kx-stepper__value"><input class="kx-stepper__input" id="pt-temp" name="pt-temp" value="201" inputmode="numeric" autocomplete="off"><span class="kx-stepper__unit" aria-hidden="true">°F</span></label>
                <button class="kx-stepper__btn" type="button" data-step-dir="1" aria-label="Higher temperature"><span class="kx-icon kx-icon--add" aria-hidden="true"></span></button>
              </div>
            </div>
          </div>
          <input type="hidden" name="pt-brewer" value="v60" data-picker-input="pt-sheet-brewer">
          <p class="kx-group__note">Picked up from your last cup of this bag.</p>
        </section>
        <section class="kx-group">
          <h4 class="kx-group__title">How was it?</h4>
          <div class="kx-card kx-card--pad">
            <div class="kx-stack kx-stack--lg">
              <div class="kx-rating" role="group" aria-labelledby="pt-rating-label">
                <div class="kx-rating__head">
                  <span class="kx-rating__label" id="pt-rating-label">Rating</span>
                  <span class="kx-rating__value" aria-hidden="true" data-empty>–</span>
                </div>
                <div class="kx-rating__keys">
                  <label class="kx-tile"><input type="radio" name="pt-rating" value="1"><span>1</span></label>
                  <label class="kx-tile"><input type="radio" name="pt-rating" value="2"><span>2</span></label>
                  <label class="kx-tile"><input type="radio" name="pt-rating" value="3"><span>3</span></label>
                  <label class="kx-tile"><input type="radio" name="pt-rating" value="4"><span>4</span></label>
                  <label class="kx-tile"><input type="radio" name="pt-rating" value="5"><span>5</span></label>
                  <label class="kx-tile"><input type="radio" name="pt-rating" value="6"><span>6</span></label>
                  <label class="kx-tile"><input type="radio" name="pt-rating" value="7"><span>7</span></label>
                  <label class="kx-tile"><input type="radio" name="pt-rating" value="8"><span>8</span></label>
                  <label class="kx-tile"><input type="radio" name="pt-rating" value="9"><span>9</span></label>
                  <label class="kx-tile"><input type="radio" name="pt-rating" value="10"><span>10</span></label>
                </div>
                <div class="kx-rating__foot">
                  <label class="kx-tile kx-rating__half"><input type="checkbox" name="pt-rating-half" value="1" disabled><span>+ ½</span></label>
                  <button class="kx-btn kx-btn--ghost" type="button" data-rating-clear hidden>Clear</button>
                </div>
              </div>
              <div class="kx-field kx-field--row">
                <label class="kx-field__label" for="pt-bag-verdict">The bag<small>Verdict so far</small></label>
                <div class="kx-stepper" data-format="number" data-step="0.5" data-min="1.0" data-max="10.0" data-default="8.0">
                  <button class="kx-stepper__btn" type="button" data-step-dir="-1" aria-label="Lower verdict"><span class="kx-icon kx-icon--less" aria-hidden="true"></span></button>
                  <label class="kx-stepper__value"><input class="kx-stepper__input" id="pt-bag-verdict" name="pt-bag-verdict" value="8.5" inputmode="decimal" autocomplete="off"></label>
                  <button class="kx-stepper__btn" type="button" data-step-dir="1" aria-label="Higher verdict"><span class="kx-icon kx-icon--add" aria-hidden="true"></span></button>
                </div>
              </div>
              <div class="kx-field">
                <span class="kx-field__label" id="pt-ext-label">Extraction</span>
                <div class="kx-tiles" role="radiogroup" aria-labelledby="pt-ext-label" data-clearable>
                  <label class="kx-tile"><input type="radio" name="pt-extraction" value="sour"><span>Sour</span></label>
                  <label class="kx-tile"><input type="radio" name="pt-extraction" value="balanced"><span>Balanced</span></label>
                  <label class="kx-tile"><input type="radio" name="pt-extraction" value="bitter"><span>Bitter</span></label>
                </div>
              </div>
              <div class="kx-field">
                <span class="kx-field__label" id="pt-str-label">Strength</span>
                <div class="kx-tiles" role="radiogroup" aria-labelledby="pt-str-label" data-clearable>
                  <label class="kx-tile"><input type="radio" name="pt-strength" value="weak"><span>Weak</span></label>
                  <label class="kx-tile"><input type="radio" name="pt-strength" value="balanced"><span>Balanced</span></label>
                  <label class="kx-tile"><input type="radio" name="pt-strength" value="strong"><span>Strong</span></label>
                </div>
              </div>
              <div class="kx-field">
                <span class="kx-field__label" id="pt-flavors-label">Flavors</span>
                <div class="kx-chips" role="group" aria-labelledby="pt-flavors-label">
                  <label class="kx-chip"><input type="checkbox" name="pt-flavor" value="blueberry"><span>blueberry</span></label>
                  <label class="kx-chip"><input type="checkbox" name="pt-flavor" value="jasmine"><span>jasmine</span></label>
                  <label class="kx-chip"><input type="checkbox" name="pt-flavor" value="cocoa"><span>cocoa</span></label>
                  <label class="kx-chip"><input type="checkbox" name="pt-flavor" value="citrus"><span>citrus</span></label>
                  <label class="kx-chip"><input type="checkbox" name="pt-flavor" value="caramel"><span>caramel</span></label>
                </div>
                <span class="kx-field__hint">The first three are the roaster's notes for this coffee.</span>
              </div>
            </div>
          </div>
        </section>
        <section class="kx-group">
          <h4 class="kx-group__title">Notes</h4>
          <div class="kx-stack">
            <div class="kx-field">
              <label class="kx-field__label" for="pt-notes">Notes</label>
              <textarea class="kx-textarea" id="pt-notes" name="pt-notes" rows="3" placeholder="What did it taste like?"></textarea>
            </div>
            <div class="kx-field">
              <label class="kx-field__label" for="pt-next">Next time</label>
              <input class="kx-input" id="pt-next" name="pt-next" type="text" placeholder="What would you change?" aria-describedby="pt-next-hint">
              <span class="kx-field__hint" id="pt-next-hint">You'll see this at the top of your next cup of this bag.</span>
            </div>
          </div>
        </section>
        <section class="kx-group">
          <h4 class="kx-group__title">Photos</h4>
          <ul class="kx-photos" aria-label="Photos" data-demo-photos>
            <li class="kx-photos__touch"><label class="kx-photo-add"><input type="file" name="pt-photos-camera" accept="image/jpeg,image/png,image/webp" capture="environment"><span class="kx-icon kx-icon--camera" aria-hidden="true"></span><span>Take photo</span></label></li>
            <li><label class="kx-photo-add"><input type="file" name="pt-photos" accept="image/jpeg,image/png,image/webp" multiple><span class="kx-photos__touch"><span class="kx-icon kx-icon--image" aria-hidden="true"></span><span>Choose</span></span><span class="kx-photos__mouse"><span class="kx-icon kx-icon--camera" aria-hidden="true"></span><span>Add</span></span></label></li>
          </ul>
        </section>
      </div>
      <div class="kx-savebar"><button class="kx-btn kx-btn--primary kx-btn--lg kx-btn--block" type="submit">Save cup</button></div>
    </form>
  </div>
  <dialog class="kx-sheet" id="pt-sheet-brewer" aria-labelledby="pt-sheet-brewer-title">
    <div class="kx-sheet__body">
      <p class="kx-sheet__title" id="pt-sheet-brewer-title">Brewer</p>
      <div class="kx-sheet__rows" role="radiogroup" aria-labelledby="pt-sheet-brewer-title">
        <label class="kx-option"><input type="radio" name="pt-brewer-choice" value="v60" checked><span class="kx-option__label">V60 02</span><span class="kx-icon kx-icon--check" aria-hidden="true"></span></label>
        <label class="kx-option"><input type="radio" name="pt-brewer-choice" value="kalita"><span class="kx-option__label">Kalita Wave 185</span><span class="kx-icon kx-icon--check" aria-hidden="true"></span></label>
        <label class="kx-option"><input type="radio" name="pt-brewer-choice" value="aeropress"><span class="kx-option__label">AeroPress</span><span class="kx-icon kx-icon--check" aria-hidden="true"></span></label>
      </div>
      <button class="kx-btn kx-btn--ghost kx-btn--block" type="button" data-sheet-close>Cancel</button>
    </div>
  </dialog>
</div>
```

### When something needs fixing
```html render
<div class="kx-demo kx-demo--screen kx-demo--short">
  <div class="kx-page">
    <header class="kx-header kx-header--back">
      <a class="kx-btn kx-btn--ghost kx-btn--icon" href="#p-forms" aria-label="Back to Home"><span class="kx-icon kx-icon--back" aria-hidden="true"></span></a>
      <p class="kx-header__title">Log a cup</p>
    </header>
    <div class="kx-page__body">
      <div class="kx-banner kx-banner--error" role="alert">
        <span class="kx-icon kx-icon--warning" aria-hidden="true"></span>
        <p class="kx-banner__text">Two things need a quick look before this cup can be saved.</p>
      </div>
      <section class="kx-group">
        <h4 class="kx-group__title">Recipe</h4>
        <div class="kx-card kx-rows">
          <div class="kx-field kx-field--row">
            <label class="kx-field__label" for="pt-err-grind">Grind<small>K-Ultra</small></label>
            <div class="kx-stepper" data-format="dotted" data-bases="10,10" data-min="0.0.0">
              <button class="kx-stepper__btn" type="button" data-step-dir="-1" aria-label="Finer grind"><span class="kx-icon kx-icon--less" aria-hidden="true"></span></button>
              <label class="kx-stepper__value"><input class="kx-stepper__input" id="pt-err-grind" name="pt-err-grind" value="0.84" inputmode="decimal" autocomplete="off" aria-invalid="true" aria-describedby="pt-err-grind-msg"></label>
              <button class="kx-stepper__btn" type="button" data-step-dir="1" aria-label="Coarser grind"><span class="kx-icon kx-icon--add" aria-hidden="true"></span></button>
            </div>
            <span class="kx-field__error" id="pt-err-grind-msg"><span class="kx-icon kx-icon--sm kx-icon--warning" aria-hidden="true"></span>That isn't a setting on the K-Ultra. Try something like 0.8.4.</span>
          </div>
          <div class="kx-field kx-field--row">
            <label class="kx-field__label" for="pt-err-dose">Dose<span class="kx-vh">, grams</span></label>
            <div class="kx-stepper" data-format="number" data-step="0.1" data-min="0.1" data-max="99.9">
              <button class="kx-stepper__btn" type="button" data-step-dir="-1" aria-label="Less dose"><span class="kx-icon kx-icon--less" aria-hidden="true"></span></button>
              <label class="kx-stepper__value"><input class="kx-stepper__input" id="pt-err-dose" name="pt-err-dose" value="180" inputmode="decimal" autocomplete="off" aria-invalid="true" aria-describedby="pt-err-dose-msg"><span class="kx-stepper__unit" aria-hidden="true">g</span></label>
              <button class="kx-stepper__btn" type="button" data-step-dir="1" aria-label="More dose"><span class="kx-icon kx-icon--add" aria-hidden="true"></span></button>
            </div>
            <span class="kx-field__error" id="pt-err-dose-msg"><span class="kx-icon kx-icon--sm kx-icon--warning" aria-hidden="true"></span>That's a lot of coffee. Did you mean 18.0?</span>
          </div>
        </div>
      </section>
    </div>
  </div>
</div>
```
