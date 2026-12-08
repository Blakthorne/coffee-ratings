// public/transitions.js — tells the browser how this page and the last one relate, so the
// move between them can show it (design/foundations/motion.md, "Moving between screens").
// The motion itself is CSS: the view-transition rules in design/interactive/components.css,
// keyed on <html data-kx-nav>. This file is loaded in the head without defer, because its
// pagereveal listener must be in place before the page's first render.
(() => {
  const KEY = 'kx-nav-from';

  // What a page is, as far as moving goes: its path, the page its Back leads to, and
  // whether it is a form (it ends in the save bar instead of the tab bar).
  const pageFacts = () => {
    const back = document.querySelector('.kx-header--back > a[href]:first-child');
    return {
      path: location.pathname,
      up: back ? new URL(back.getAttribute('href'), location.href).pathname : null,
      form: document.querySelector('.kx-savebar') !== null,
    };
  };

  // On the page being left: remember it for the next one.
  window.addEventListener('pageswap', (e) => {
    if (!e.viewTransition) return;
    try {
      sessionStorage.setItem(KEY, JSON.stringify(pageFacts()));
    } catch (_) {
      // no storage: the next page simply fades in
    }
  });

  // On the page arriving: compare, and mark the kind of move for the CSS.
  //   rise    a form opens over the page you were on
  //   drop    a form closes, saved or not
  //   deeper  a page whose Back leads to the last one
  //   back    the page the last one's Back leads to
  //   (none)  anything else, such as switching tabs: a fade through
  window.addEventListener('pagereveal', (e) => {
    let from = null;
    try {
      from = JSON.parse(sessionStorage.getItem(KEY) || 'null');
      sessionStorage.removeItem(KEY);
    } catch (_) {
      from = null;
    }
    if (!e.viewTransition || !from) return;
    const to = pageFacts();
    let kind = null;
    if (!from.form && to.form) kind = 'rise';
    else if (from.form && !to.form) kind = 'drop';
    else if (to.up && to.up === from.path) kind = 'deeper';
    else if (from.up && from.up === to.path) kind = 'back';
    if (!kind) return;
    const root = document.documentElement;
    root.dataset.kxNav = kind;
    e.viewTransition.finished.finally(() => {
      delete root.dataset.kxNav;
    });
  });
})();
