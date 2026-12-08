// design/interactive/components.js — what Dialed's components need beyond HTML and CSS.
// render.mjs inlines this into the style guide; the app loads the same file.
//
// Every listener is delegated from `document`, so a control that arrives later (an htmx
// swap) works without being wired up. `init` does the jobs that need a first pass over
// new markup: sizing a stepper's field to its number, setting a rating's figure and
// starting a toast's clock.
//
// Nothing here validates. The server owns validation; these only step, format and echo.
(function () {
  'use strict';

  const each = (root, selector, fn) => {
    if (root.matches && root.matches(selector)) fn(root);
    root.querySelectorAll(selector).forEach(fn);
  };
  const pad2 = (n) => String(n).padStart(2, '0');
  const digitsOnly = (s) => /^\d+$/.test(s);

  // ---------- stepper ----------
  // <div class="kx-stepper" data-format="number|time|dotted" data-step data-min data-max
  //      data-default data-bases> holding two .kx-stepper__btn[data-step-dir] and one
  // .kx-stepper__input. Each format turns the field's text into a whole number of its
  // smallest unit and back, so stepping is integer arithmetic and 0.1 + 0.2 never appears.
  const formats = {
    // "18.0", "290", "5.5". data-step sets the step and, with it, the decimals shown.
    number(st) {
      const step = st.dataset.step || '1';
      const decimals = (step.split('.')[1] || '').length;
      const scale = 10 ** decimals;
      const parse = (text) => {
        const m = /^(\d*)(?:[.,](\d*))?$/.exec(text.trim());
        if (!m || (m[1] === '' && !m[2])) return null;
        const frac = (m[2] || '').padEnd(decimals + 1, '0');
        const roundUp = Number(frac[decimals]) >= 5 ? 1 : 0;   // one digit past what is shown
        return Number(m[1] || '0') * scale + Number(frac.slice(0, decimals) || '0') + roundUp;
      };
      const show = (n) => (decimals
        ? Math.floor(n / scale) + '.' + String(n % scale).padStart(decimals, '0')
        : String(n));
      return { parse, show, step: parse(step) || 1 };
    },
    // "2:45", and "1:02:30" from an hour up. Typed without a colon, the last two digits
    // are seconds ("245" is 2:45, "28" is 0:28), because a phone's number pad has no colon.
    time(st) {
      const parse = (text) => {
        const t = text.trim();
        if (digitsOnly(t)) {
          return t.length <= 2 ? Number(t) : Number(t.slice(0, -2)) * 60 + Number(t.slice(-2));
        }
        const parts = t.split(/[:.,]/);
        if (parts.length < 2 || parts.length > 3 || !parts.every(digitsOnly)) return null;
        return parts.reduce((total, part) => total * 60 + Number(part), 0);
      };
      const show = (n) => {
        const h = Math.floor(n / 3600);
        const m = Math.floor((n % 3600) / 60);
        return h ? h + ':' + pad2(m) + ':' + pad2(n % 60) : m + ':' + pad2(n % 60);
      };
      return { parse, show, step: Number(st.dataset.step) || 1 };
    },
    // A grinder's own notation, such as "0.8.1": rotations, numbers, clicks. data-bases
    // gives the size of every place after the first ("10,10"), so 0.9.9 steps to 1.0.0.
    dotted(st) {
      const bases = (st.dataset.bases || '10').split(',').map(Number);
      const parse = (text) => {
        const parts = text.trim().split(/[.,]/);
        if (parts.length !== bases.length + 1 || !parts.every(digitsOnly)) return null;
        let n = Number(parts[0]);
        for (let i = 0; i < bases.length; i += 1) {
          if (Number(parts[i + 1]) >= bases[i]) return null;
          n = n * bases[i] + Number(parts[i + 1]);
        }
        return n;
      };
      const show = (n) => {
        const out = [];
        let rest = n;
        for (let i = bases.length - 1; i >= 0; i -= 1) {
          out.unshift(rest % bases[i]);
          rest = Math.floor(rest / bases[i]);
        }
        return [rest, ...out].join('.');
      };
      return { parse, show, step: Number(st.dataset.step) || 1 };
    },
  };

  const stepperParts = (st) => {
    const input = st.querySelector('.kx-stepper__input');
    const make = formats[st.dataset.format] || formats.number;
    const f = make(st);
    const limit = (text) => (text === undefined ? null : f.parse(text));
    return { input, f, min: limit(st.dataset.min), max: limit(st.dataset.max) };
  };

  // The field is exactly as wide as its number, so the unit sits right beside it.
  const fit = (input) => { input.style.width = (Math.max(2, input.value.length) + 0.4) + 'ch'; };

  // A button at its limit is marked aria-disabled, not disabled: it keeps keyboard focus,
  // so stepping down to the minimum does not throw the focus back to the top of the page.
  const setLimits = (st) => {
    const { input, f, min, max } = stepperParts(st);
    if (!input) return;
    const n = f.parse(input.value);
    st.querySelectorAll('.kx-stepper__btn').forEach((btn) => {
      const up = Number(btn.dataset.stepDir) > 0;
      const atLimit = n !== null && (up ? max !== null && n >= max : min !== null && n <= min);
      if (atLimit || input.disabled) btn.setAttribute('aria-disabled', 'true');
      else btn.removeAttribute('aria-disabled');
    });
  };

  // Steps to the next multiple of the step, so 2:43 goes up to 2:45 rather than 2:48.
  const stepBy = (st, dir) => {
    const { input, f, min, max } = stepperParts(st);
    if (!input || input.disabled || input.readOnly) return;
    const current = f.parse(input.value);
    let next;
    if (current === null) {
      const start = st.dataset.default === undefined ? null : f.parse(st.dataset.default);
      next = start === null ? (min === null ? 0 : min) : start;
    } else if (dir > 0) {
      next = (Math.floor(current / f.step) + 1) * f.step;
    } else {
      next = (Math.ceil(current / f.step) - 1) * f.step;
    }
    if (max !== null) next = Math.min(next, max);
    next = Math.max(next, min === null ? 0 : min);
    input.value = f.show(next);
    fit(input);
    setLimits(st);
    // Tell the rest of the page, as if the value had been typed.
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  };

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.kx-stepper__btn');
    if (!btn || btn.disabled || btn.getAttribute('aria-disabled') === 'true') return;
    stepBy(btn.closest('.kx-stepper'), Number(btn.dataset.stepDir) > 0 ? 1 : -1);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    if (!e.target.matches || !e.target.matches('.kx-stepper__input')) return;
    e.preventDefault();
    stepBy(e.target.closest('.kx-stepper'), e.key === 'ArrowUp' ? 1 : -1);
  });
  // Focusing the number selects it, so typing replaces it.
  document.addEventListener('focusin', (e) => {
    if (e.target.matches && e.target.matches('.kx-stepper__input')) e.target.select();
  });
  document.addEventListener('input', (e) => {
    if (!e.target.matches || !e.target.matches('.kx-stepper__input')) return;
    fit(e.target);
    setLimits(e.target.closest('.kx-stepper'));
  });
  // On leaving the field, a value that can be read is rewritten in its standard form
  // ("18" becomes "18.0", "245" becomes "2:45"). One that cannot is left for the server.
  document.addEventListener('change', (e) => {
    if (!e.target.matches || !e.target.matches('.kx-stepper__input')) return;
    const st = e.target.closest('.kx-stepper');
    const { f } = stepperParts(st);
    const n = f.parse(e.target.value);
    if (n !== null) e.target.value = f.show(n);
    fit(e.target);
    setLimits(st);
  });

  // ---------- choice tiles: an optional choice can be taken back ----------
  // A radio cannot be unchecked, so an optional group would trap its first answer. In a
  // group marked data-clearable, choosing the tile that is already chosen clears it.
  const CLEARABLE = '.kx-tiles[data-clearable] input[type="radio"]';
  const clearTile = (input) => {
    input.checked = false;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  };
  // Pointer: what was chosen is noted before the press lands, because by the time `click`
  // fires the radio is checked either way.
  let chosenBefore = null;
  // Keyboard: the tile cleared by Space, until the key comes back up.
  let clearedByKey = null;
  document.addEventListener('pointerdown', (e) => {
    const group = e.target.closest && e.target.closest('.kx-tiles[data-clearable]');
    chosenBefore = group ? group.querySelector('input[type="radio"]:checked') : null;
  });
  document.addEventListener('keydown', (e) => {
    chosenBefore = null;   // an arrow key moving the choice is not a second press
    const input = e.target;
    if (e.key !== ' ' || !input.matches || !input.matches(CLEARABLE) || !input.checked) return;
    // Browsers ignore Space on a radio that is already checked, so this does the work.
    e.preventDefault();
    clearedByKey = input;
    clearTile(input);
  });
  document.addEventListener('keyup', () => { setTimeout(() => { clearedByKey = null; }, 0); });
  document.addEventListener('click', (e) => {
    const input = e.target;
    if (!input.matches || !input.matches(CLEARABLE)) return;
    if (input === clearedByKey) input.checked = false;        // a browser that clicks on Space anyway
    else if (input === chosenBefore) clearTile(input);
    chosenBefore = null;
  });

  // ---------- rating ----------
  // Ten radios in .kx-rating__keys and one checkbox in .kx-rating__half: two ordinary
  // form fields, so the form submits without this script. It only echoes the choice in
  // the large figure, keeps the half off where it cannot apply, and offers Clear.
  const paintRating = (rating) => {
    const whole = rating.querySelector('.kx-rating__keys input:checked');
    const half = rating.querySelector('.kx-rating__half input');
    const figure = rating.querySelector('.kx-rating__value');
    const clear = rating.querySelector('[data-rating-clear]');
    const keys = rating.querySelectorAll('.kx-rating__keys input');
    const top = keys.length ? keys[keys.length - 1].value : null;
    if (half) {
      half.disabled = !whole || whole.value === top || whole.disabled;
      if (!whole || whole.value === top) half.checked = false;
    }
    if (figure) {
      figure.textContent = whole ? whole.value + (half && half.checked ? '.5' : '.0') : '–';
      figure.toggleAttribute('data-empty', !whole);
    }
    if (clear) clear.hidden = !whole;
  };

  document.addEventListener('change', (e) => {
    const rating = e.target.closest && e.target.closest('.kx-rating');
    if (rating) paintRating(rating);
  });
  document.addEventListener('click', (e) => {
    const clear = e.target.closest('[data-rating-clear]');
    const rating = clear && clear.closest('.kx-rating');
    if (!rating) return;
    rating.querySelectorAll('input:checked').forEach((input) => { input.checked = false; });
    paintRating(rating);
    // Clear hides itself, so focus moves to the first number instead of being lost.
    const first = rating.querySelector('.kx-rating__keys input');
    if (first) first.focus();
  });

  // ---------- button: busy while its form is being sent ----------
  // The button that submitted a form shows a spinner until the request ends, and a second
  // submit meanwhile is dropped. Capture phase, so this runs before any other handler.
  // Two kinds of form never leave the page and would leave the spinner turning for ever:
  // one that closes a dialog, and one marked data-no-busy (a download, for instance).
  const clearBusy = (root) => {
    each(root, '.kx-btn[aria-busy="true"]', (btn) => btn.removeAttribute('aria-busy'));
  };
  document.addEventListener('submit', (e) => {
    const form = e.target;
    if (form.method === 'dialog' || form.hasAttribute('data-no-busy')) return;
    if (form.querySelector('.kx-btn[aria-busy="true"]')) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    const btn = e.submitter && e.submitter.closest('.kx-btn');
    if (btn) btn.setAttribute('aria-busy', 'true');
  }, true);
  // The request is over, whether it worked or not: the form can be sent again.
  document.addEventListener('htmx:afterRequest', () => clearBusy(document));
  // A page restored by the back button must not come back frozen mid-submit.
  window.addEventListener('pageshow', () => clearBusy(document));

  // ---------- sheet ----------
  // A <dialog class="kx-sheet">, opened as a modal: the browser keeps focus inside it,
  // closes it on Esc and hands focus back to whatever opened it. Anything with
  // data-sheet-open="its id" opens it; anything inside with data-sheet-close closes it;
  // so does a press on the dimmed page behind, which arrives as a click on the dialog itself.
  //
  // A sheet of options is a chooser. It belongs to a picker row and a hidden field:
  //   <button class="kx-picker" data-sheet-open="ID"> … <span data-picker-text>V60 02</span>
  //   <input type="hidden" name="brewer_id" value="1" data-picker-input="ID">
  // Choosing an option writes its value to the field and its words to the row, then closes.
  const pickerField = (sheet) => document.querySelector('[data-picker-input="' + sheet.id + '"]');
  const openSheet = (sheet) => {
    if (!sheet || !sheet.showModal || sheet.open) return;
    // Show what is currently chosen, in case the last visit ended without choosing.
    const field = pickerField(sheet);
    if (field) {
      sheet.querySelectorAll('.kx-option > input').forEach((input) => { input.checked = input.value === field.value; });
    }
    sheet.showModal();
    // The browser focuses the first thing in the sheet; in a chooser, start on the current choice.
    const current = sheet.querySelector('.kx-option > input:checked');
    if (current) current.focus();
  };
  const chooseOption = (input) => {
    const sheet = input.closest('dialog');
    const words = input.closest('.kx-option').querySelector('.kx-option__label');
    const field = pickerField(sheet);
    if (field) {
      field.value = input.value;
      field.dispatchEvent(new Event('change', { bubbles: true }));
    }
    document.querySelectorAll('[data-sheet-open="' + sheet.id + '"] [data-picker-text]').forEach((el) => {
      el.textContent = words ? words.textContent : input.value;
    });
    sheet.close();
  };
  // An arrow key moves through the options without choosing; the browser reports each
  // move as a click, so those clicks are told apart from a real press.
  let arrowMove = false;
  document.addEventListener('keydown', (e) => {
    arrowMove = e.key.indexOf('Arrow') === 0;
    const input = e.target;
    if (e.key === 'Enter' && input.matches && input.matches('.kx-sheet .kx-option > input')) {
      e.preventDefault();
      chooseOption(input);
    }
  });
  document.addEventListener('click', (e) => {
    const wasArrow = arrowMove;
    arrowMove = false;
    const opener = e.target.closest('[data-sheet-open]');
    if (opener) { openSheet(document.getElementById(opener.dataset.sheetOpen)); return; }
    const closer = e.target.closest('[data-sheet-close]');
    if (closer) { const sheet = closer.closest('dialog'); if (sheet) sheet.close(); return; }
    if (e.target.matches && e.target.matches('.kx-sheet .kx-option > input')) {
      if (!wasArrow) chooseOption(e.target);
      return;
    }
    if (e.target.matches && e.target.matches('dialog.kx-sheet')) e.target.close();
  });

  // ---------- toast ----------
  // The server renders a toast into the page. It stays for duration.notice, waits while
  // it is hovered or focused, then leaves and is removed. One toast shows at a time.
  // A toast with data-saved="/cups/42" also lights that thing's row on the page while it
  // shows, so you see where what you saved went.
  const noticeMs = () => {
    const raw = getComputedStyle(document.documentElement).getPropertyValue('--duration-notice').trim();
    const n = parseFloat(raw);
    if (!Number.isFinite(n)) return 4000;
    return /ms$/.test(raw) ? n : n * 1000;
  };
  const savedRows = (toast) => {
    const path = toast.dataset.saved;
    if (!path) return [];
    return Array.from(document.querySelectorAll('a.kx-row, a.kx-history__row')).filter(
      (row) => row.getAttribute('href') === path,
    );
  };
  const leaveToast = (toast) => {
    savedRows(toast).forEach((row) => row.removeAttribute('data-lit'));
    toast.setAttribute('data-leaving', '');
    toast.addEventListener('animationend', () => toast.remove(), { once: true });
    setTimeout(() => toast.remove(), 1000);   // in case no animation runs
  };
  const armToast = (toast) => {
    if (toast.dataset.armed) return;
    toast.dataset.armed = 'true';
    const page = toast.parentElement;
    if (page) page.querySelectorAll('.kx-toast').forEach((other) => { if (other !== toast) other.remove(); });
    savedRows(toast).forEach((row) => row.setAttribute('data-lit', ''));
    let timer = setTimeout(() => leaveToast(toast), noticeMs());
    const hold = () => clearTimeout(timer);
    const release = () => { clearTimeout(timer); timer = setTimeout(() => leaveToast(toast), noticeMs()); };
    toast.addEventListener('pointerenter', hold);
    toast.addEventListener('pointerleave', release);
    toast.addEventListener('focusin', hold);
    toast.addEventListener('focusout', release);
  };

  // ---------- first pass over new markup ----------
  const init = (root) => {
    each(root, '.kx-stepper', (st) => {
      const input = st.querySelector('.kx-stepper__input');
      if (input) fit(input);
      setLimits(st);
    });
    each(root, '.kx-rating', paintRating);
    each(root, '.kx-toast', armToast);
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => init(document));
  } else {
    init(document);
  }
  // htmx announces every piece of content it adds with this event.
  document.addEventListener('htmx:load', (e) => init(e.target));

  // ---------- style guide only ----------
  // The examples have no server behind them. These stand in for one, and do nothing in
  // the app because the app never uses the data-demo-* attributes.

  // A form marked data-demo-request pretends to be sent, then finishes.
  document.addEventListener('submit', (e) => {
    const form = e.target.closest('[data-demo-request]');
    if (!form) return;
    e.preventDefault();
    setTimeout(() => clearBusy(form), Number(form.dataset.demoRequest) || 1600);
  });

  // A button marked data-demo-toast shows the toast kept in the <template> of its demo frame.
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-demo-toast]');
    if (!btn) return;
    const frame = btn.closest('.kx-demo');
    const page = frame.querySelector('.kx-page');
    const template = frame.querySelector('template[data-toast="' + btn.dataset.demoToast + '"]') || frame.querySelector('template');
    if (!page || !template) return;
    page.appendChild(template.content.cloneNode(true));
    init(page);
  });

  // A tab bar marked data-demo-tabs moves "current", and its marker, to the tab you press
  // instead of leaving the page.
  document.addEventListener('click', (e) => {
    const tab = e.target.closest('[data-demo-tabs] .kx-tabbar__tab');
    if (!tab) return;
    e.preventDefault();
    const marker = tab.parentElement.querySelector('.kx-tabbar__marker');
    tab.parentElement.querySelectorAll('[aria-current]').forEach((t) => t.removeAttribute('aria-current'));
    tab.setAttribute('aria-current', 'page');
    if (marker) tab.prepend(marker);
  });

  // A photo list marked data-demo-photos shows the chosen pictures without uploading them.
  document.addEventListener('change', (e) => {
    const input = e.target;
    if (!input.matches || !input.matches('.kx-photo-add > input[type="file"]')) return;
    const list = input.closest('[data-demo-photos]');
    if (!list) return;
    Array.from(input.files).filter((file) => file.type.startsWith('image/')).forEach((file) => {
      const item = document.createElement('li');
      item.className = 'kx-photo';
      const img = document.createElement('img');
      img.src = URL.createObjectURL(file);
      img.alt = file.name;
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'kx-photo__remove';
      remove.setAttribute('aria-label', 'Remove ' + file.name);
      const icon = document.createElement('span');
      icon.className = 'kx-icon kx-icon--sm kx-icon--close';
      icon.setAttribute('aria-hidden', 'true');
      remove.appendChild(icon);
      item.append(img, remove);
      list.insertBefore(item, input.closest('li'));
    });
    input.value = '';
  });
  document.addEventListener('click', (e) => {
    const remove = e.target.closest('[data-demo-photos] .kx-photo__remove');
    if (remove) remove.closest('.kx-photo').remove();
  });
})();
