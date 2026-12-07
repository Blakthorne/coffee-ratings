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

  // ---------- the toast's key leaves the address ----------
  // After a save the page arrives as ?done=cup-saved so it can show its toast; a reload
  // must not show it again.
  const dropToastKey = () => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has('done')) return;
    url.searchParams.delete('done');
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
  };

  // ---------- first pass over a page ----------
  const init = (root) => {
    applyShowIf(root);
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
  // <div data-show-if="name=value"> shows only while that choice is made in its form.
  const applyShowIf = (root) => {
    root.querySelectorAll('[data-show-if]').forEach((el) => {
      const [name, value] = el.dataset.showIf.split('=');
      const form = el.closest('form');
      const chosen = form?.querySelector(`[name="${name}"]:checked`);
      if (chosen) el.hidden = chosen.value !== value;
    });
  };
  document.addEventListener('change', (e) => {
    if (e.target.name) applyShowIf(document);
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

  const ready = () => {
    init(document);
    dropToastKey();
    focusFirstProblem();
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
  const showUnreachable = (elt) => {
    const form = elt?.closest ? elt.closest('form') : null;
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
      text.textContent =
        "Couldn't reach Dialed just now. Everything you entered is still here, so give Save another go.";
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
    sheet.showModal();
  });
})();
