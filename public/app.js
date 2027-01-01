// public/app.js — the app's own small behaviors, beside design/interactive/components.js.
// Everything here is page plumbing; no component looks or acts differently because of it.
(() => {
  // ---------- Log and other links that open a sheet ----------
  // A link with data-sheet-open still works without scripts (it goes to a page with the
  // same choices). With scripts, the sheet opens instead; components.js does the opening.
  document.addEventListener(
    'click',
    (e) => {
      const link = e.target.closest?.('a[data-sheet-open]');
      if (link && document.getElementById(link.dataset.sheetOpen)) e.preventDefault();
    },
    true,
  );

  // ---------- a page brought back shows what is true now ----------
  // The browser keeps a page you leave, so going back shows it at once, scrolled where
  // you left it. If anything was saved in the meantime the kept page is out of date, so
  // it loads again. Every form sent bumps a counter; a page remembers the count it was
  // made at and compares when it is brought back.
  const CHANGED = 'kx-changed';
  const changes = () => {
    try {
      return sessionStorage.getItem(CHANGED) || '0';
    } catch (_) {
      return '0';
    }
  };
  const madeAt = changes();
  document.addEventListener(
    'submit',
    () => {
      try {
        sessionStorage.setItem(CHANGED, String(Number(changes()) + 1));
      } catch (_) {
        // no storage: a kept page may show a moment of old news until it is next loaded
      }
    },
    true,
  );
  window.addEventListener('pageshow', (e) => {
    if (e.persisted && changes() !== madeAt) window.location.reload();
  });

  // ---------- a saved form leaves no trace behind it ----------
  // The server answers a saved form with the page to show next. That page takes the
  // form's place in the history, so going back never reopens a form already saved.
  document.addEventListener('htmx:beforeOnLoad', (e) => {
    const to = e.detail?.xhr?.getResponseHeader('HX-Redirect');
    if (!to) return;
    e.preventDefault();
    window.location.replace(to);
  });

  // ---------- the toast's key leaves the address ----------
  // After a save the page arrives as ?done=cup-saved (and &saved=/cups/42, the row to
  // light) so it can show its toast; a reload must not show it again. ?tell= opens a sheet
  // the same way, once.
  const dropToastKey = () => {
    const url = new URL(window.location.href);
    const once = ['done', 'saved', 'tell'];
    if (!once.some((key) => url.searchParams.has(key))) return;
    for (const key of once) url.searchParams.delete(key);
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
  };

  // ---------- first pass over a page ----------
  const init = (root) => {
    applyShowIf(root);
    root.querySelectorAll('[data-show-password][hidden]').forEach((el) => {
      el.hidden = false;
    });
    // The device's time zone, so the first sign-in can set it.
    root.querySelectorAll('[data-local-tz]').forEach((input) => {
      try {
        input.value = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      } catch (_) {
        input.value = '';
      }
    });
  };

  // ---------- rows that apply to one choice only ----------
  // <div data-show-if="name=value"> shows only while that choice is made in its form: the
  // checked radio of that name, or the select of that name, has that value.
  const applyShowIf = (root) => {
    root.querySelectorAll('[data-show-if]').forEach((el) => {
      const [name, value] = el.dataset.showIf.split('=');
      const form = el.closest('form');
      const chosen = form?.querySelector(`select[name="${name}"], [name="${name}"]:checked`);
      if (chosen) el.hidden = chosen.value !== value;
    });
  };
  document.addEventListener('change', (e) => {
    if (e.target.name) applyShowIf(document);
  });

  // ---------- sending to a friend ----------
  // The button says who it is about to go to.
  document.addEventListener('change', (e) => {
    const button = e.target.name === 'to' && e.target.form?.querySelector('[data-names-friend]');
    if (!button) return;
    const option = e.target.selectedOptions?.[0] ?? e.target.closest('label');
    button.textContent = e.target.value ? `Send to ${option.textContent.trim()}` : 'Send it';
  });

  // ---------- showing a password ----------
  // The switch names the field it shows. The field is a password again by the time it is
  // sent, so a password manager knows it for one and offers to keep it.
  const showPassword = (el, shown) => {
    const field = document.getElementById(el.dataset.showPassword);
    if (field) field.type = shown ? 'text' : 'password';
  };
  document.addEventListener('change', (e) => {
    const el = e.target.closest?.('[data-show-password]');
    if (el) showPassword(el, e.target.checked);
  });
  document.addEventListener(
    'submit',
    (e) => {
      e.target.querySelectorAll('[data-show-password]').forEach((el) => {
        showPassword(el, false);
        el.querySelector('input').checked = false;
      });
    },
    true,
  );

  // ---------- a switch that takes effect at once ----------
  // <form data-at-once> is sent as soon as something in it changes. If it does not get
  // through, the switch goes back to what was last saved, so it never shows a guess.
  document.addEventListener('change', (e) => {
    e.target.closest?.('form[data-at-once]')?.requestSubmit();
  });
  document.addEventListener('htmx:afterRequest', (e) => {
    const form = e.target.closest?.('form[data-at-once]');
    if (!form) return;
    const sent = e.detail.requestConfig?.formData;
    form.querySelectorAll('input[type="checkbox"]').forEach((input) => {
      if (!e.detail.successful) input.checked = input.defaultChecked;
      else if (sent) input.defaultChecked = sent.has(input.name);
    });
  });

  // ---------- choices that change the form's rows ----------
  // Changing the brewer (or grinder) of a cup changes which rows it has and where its
  // numbers come from, so the form is fetched again for the new choice.
  document.addEventListener('change', (e) => {
    const field = e.target;
    if (!field.matches || !field.matches('[data-reload-param]')) return;
    const holder = document.querySelector('[data-reload-url]');
    if (!holder) return;
    const url = new URL(holder.dataset.reloadUrl, window.location.href);
    url.searchParams.set(field.name, field.value);
    if (field.name === 'brewer') url.searchParams.delete('grinder');
    window.location.replace(url.pathname + url.search);
  });

  // A form that came back with problems: focus goes to the first field that needs a look.
  const focusFirstProblem = () => {
    const field = document.querySelector('[aria-invalid="true"]');
    if (!field) return;
    const target = field.type === 'hidden' ? null : field;
    if (target) target.focus({ preventScroll: false });
    else {
      const banner = document.getElementById('form-problems');
      if (banner) banner.focus();
    }
  };

  // A sheet the page arrived to ask with, such as telling a friend what you thought.
  const openWaitingSheet = () => {
    document
      .querySelector('dialog[data-sheet-now]')
      ?.dispatchEvent(new CustomEvent('kx-sheet-open', { bubbles: true }));
  };

  const ready = () => {
    init(document);
    dropToastKey();
    focusFirstProblem();
    openWaitingSheet();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready);
  else ready();

  document.addEventListener('htmx:load', (e) => init(e.target));
  document.addEventListener('htmx:afterSettle', () => {
    dropToastKey();
    focusFirstProblem();
  });

  // ---------- the server could not be reached ----------
  // The form stays exactly as it was, Save is free again, and a banner says so.
  // A form marked data-quiet only notes something down, so nothing is said if that is lost.
  const showUnreachable = (elt) => {
    const form = elt?.closest ? elt.closest('form') : null;
    if (form?.hasAttribute('data-quiet')) return;
    const page = form?.closest('.kx-page') || document.querySelector('.kx-page');
    const body = page?.querySelector('.kx-page__body');
    if (!body) return;
    let banner = body.querySelector('[data-unreachable]');
    if (!banner) {
      banner = document.createElement('div');
      banner.className = 'kx-banner kx-banner--error';
      banner.setAttribute('role', 'alert');
      banner.setAttribute('tabindex', '-1');
      banner.setAttribute('data-unreachable', '');
      const icon = document.createElement('span');
      icon.className = 'kx-icon kx-icon--warning';
      icon.setAttribute('aria-hidden', 'true');
      const text = document.createElement('p');
      text.className = 'kx-banner__text';
      text.textContent = form?.hasAttribute('data-at-once')
        ? "Couldn't reach Dialed just now, so the switch is back where it was. Give it another go."
        : "Couldn't reach Dialed just now. Everything you entered is still here, so give Save another go.";
      banner.append(icon, text);
      body.prepend(banner);
    }
    banner.focus();
    document.querySelectorAll('.kx-btn[aria-busy="true"]').forEach((b) => {
      b.removeAttribute('aria-busy');
    });
  };
  document.addEventListener('htmx:sendError', (e) => showUnreachable(e.target));
  document.addEventListener('htmx:responseError', (e) => showUnreachable(e.target));
  document.addEventListener('htmx:beforeRequest', () => {
    document.querySelectorAll('[data-unreachable]').forEach((b) => {
      b.remove();
    });
  });

  // ---------- photos ----------
  // A chosen photo appears at once, dimmed with a spinner, is shrunk to 2048 px and sent
  // to /photos, then carries its hash in a hidden field so Save attaches it. Save waits
  // for uploads still on their way. See design/components/19-photo-input.md.
  const pending = new Set();
  const shrink = async (file) => {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      const scale = Math.min(1, 2048 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      return await new Promise((resolve) => canvas.toBlob((b) => resolve(b || file), 'image/jpeg', 0.85));
    } catch (_) {
      return file; // a format the browser cannot draw: the server decides
    }
  };
  const renumber = (list) => {
    const alt = list.dataset.photoAlt || 'Photo';
    const items = list.querySelectorAll('.kx-photo');
    items.forEach((item, i) => {
      const img = item.querySelector('img');
      const failed = item.classList.contains('kx-photo--error');
      const busy = item.getAttribute('aria-busy') === 'true';
      if (img)
        img.alt = `${alt}, ${i + 1} of ${items.length}${busy ? ', uploading' : failed ? ', not uploaded' : ''}`;
      const remove = item.querySelector('.kx-photo__remove');
      if (remove) remove.setAttribute('aria-label', `Remove photo ${i + 1}`);
    });
  };
  const fieldError = (list, message) => {
    const field = list.closest('.kx-field');
    let error = field.querySelector('[data-photo-error]');
    if (!message) {
      if (error) error.remove();
      list.removeAttribute('aria-describedby');
      return;
    }
    if (!error) {
      error = document.createElement('span');
      error.className = 'kx-field__error';
      error.id = 'f-photo-error';
      error.setAttribute('data-photo-error', '');
      const icon = document.createElement('span');
      icon.className = 'kx-icon kx-icon--sm kx-icon--warning';
      icon.setAttribute('aria-hidden', 'true');
      error.append(icon, document.createTextNode(''));
      field.appendChild(error);
    }
    error.lastChild.textContent = message;
    list.setAttribute('aria-describedby', 'f-photo-error');
  };
  const upload = (list, file) => {
    const item = document.createElement('li');
    item.className = 'kx-photo';
    item.setAttribute('aria-busy', 'true');
    const img = document.createElement('img');
    img.src = URL.createObjectURL(file);
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'kx-photo__remove';
    const x = document.createElement('span');
    x.className = 'kx-icon kx-icon--sm kx-icon--close';
    x.setAttribute('aria-hidden', 'true');
    remove.appendChild(x);
    item.append(img, remove);
    list.insertBefore(item, list.querySelector('.kx-photo-add').closest('li'));
    renumber(list);
    const job = (async () => {
      try {
        const body = new FormData();
        body.append('photo', await shrink(file), 'photo.jpg');
        const res = await fetch('/photos', { method: 'POST', body, credentials: 'same-origin' });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.sha) throw new Error(json.error || '');
        const hidden = document.createElement('input');
        hidden.type = 'hidden';
        hidden.name = 'photo';
        hidden.value = json.sha;
        item.appendChild(hidden);
        img.src = json.thumb;
      } catch (err) {
        item.classList.add('kx-photo--error');
        fieldError(list, err.message || "That photo didn't make it. Take it off and try adding it again.");
      } finally {
        item.removeAttribute('aria-busy');
        renumber(list);
      }
    })();
    pending.add(job);
    job.finally(() => pending.delete(job));
  };
  document.addEventListener('change', (e) => {
    const input = e.target;
    if (!input.matches || !input.matches('.kx-photo-add > input[type="file"][data-photo-upload]')) return;
    const list = input.closest('.kx-photos');
    Array.from(input.files).forEach((file) => {
      upload(list, file);
    });
    input.value = '';
  });
  document.addEventListener('click', (e) => {
    const remove = e.target.closest && e.target.closest('.kx-photos[data-photo-alt] .kx-photo__remove');
    if (!remove) return;
    const list = remove.closest('.kx-photos');
    remove.closest('.kx-photo').remove();
    if (!list.querySelector('.kx-photo--error')) fieldError(list, null);
    renumber(list);
    // The first tile that shows: a computer has no Take photo.
    const add = Array.from(list.querySelectorAll('.kx-photo-add input')).find(
      (i) => i.getClientRects().length,
    );
    if (add) add.focus();
  });
  // Save waits for photos still uploading, then goes ahead by itself.
  document.addEventListener(
    'submit',
    (e) => {
      if (pending.size === 0) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const form = e.target;
      const submitter = e.submitter;
      Promise.allSettled([...pending]).then(() => {
        form.querySelectorAll('.kx-btn[aria-busy="true"]').forEach((b) => {
          b.removeAttribute('aria-busy');
        });
        form.requestSubmit(submitter || undefined);
      });
    },
    true,
  );

  // ---------- leaving a form with changes ----------
  // Back with nothing changed just leaves. Back with changes asks first, in a sheet.
  let dirty = false;
  document.addEventListener('input', (e) => {
    if (e.target.closest?.('form.kx-page--save')) dirty = true;
  });
  document.addEventListener('change', (e) => {
    if (e.target.closest?.('form.kx-page--save')) dirty = true;
  });
  document.addEventListener('submit', () => {
    dirty = false;
  });
  document.addEventListener('htmx:afterSettle', () => {
    dirty = false;
  });
  document.addEventListener('click', (e) => {
    const back = e.target.closest?.('form.kx-page--save .kx-header a');
    const sheet = document.getElementById('leave-sheet');
    if (!back || !dirty || !sheet?.showModal) return;
    e.preventDefault();
    const leave = sheet.querySelector('[data-leave]');
    if (leave) leave.setAttribute('href', back.getAttribute('href'));
    sheet.dispatchEvent(new CustomEvent('kx-sheet-open', { bubbles: true }));
  });

  // ---------- Back goes back ----------
  // The header's Back (the X on a form) names the page above this one. When that is the
  // page you came from, pressing it steps back through the history instead of adding to
  // it, so the arrow and the phone's own back gesture agree, and the page comes back as
  // you left it. Arriving any other way (a link from elsewhere, a fresh start) it is an
  // ordinary link. Registered after the handler above, which may have asked first.
  const cameFrom = () => {
    const nav = window.navigation;
    if (!nav?.currentEntry || typeof nav.entries !== 'function') return null;
    const before = nav.entries()[nav.currentEntry.index - 1];
    return before?.url ? new URL(before.url).pathname : null;
  };
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const back = e.target.closest?.('.kx-header--back > a[href]:first-child, #leave-sheet a[data-leave]');
    if (!back) return;
    const to = new URL(back.getAttribute('href'), window.location.href);
    if (to.origin !== window.location.origin || cameFrom() !== to.pathname) return;
    e.preventDefault();
    window.history.back();
  });
})();
