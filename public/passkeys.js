// public/passkeys.js — adding a passkey, and signing in with one. A button marked
// data-passkey ("add" or "use") is hidden until this finds that the browser has passkeys.
// The library that talks to the browser is assets/webauthn.min.js, loaded just before.
(() => {
  const lib = window.SimpleWebAuthnBrowser;
  if (!lib?.browserSupportsWebAuthn()) return;

  const PATHS = {
    add: { options: '/passkeys/options', answer: '/passkeys' },
    use: { options: '/sign-in/passkey/options', answer: '/sign-in/passkey' },
  };

  const send = async (path, body) => {
    const res = await fetch(path, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error('refused');
    return json;
  };

  const showProblem = (shown) => {
    const problem = document.querySelector('[data-passkey-problem]');
    if (!problem) return;
    problem.hidden = !shown;
    if (shown) problem.querySelector('.kx-banner')?.focus();
  };

  const run = async (button) => {
    const kind = button.dataset.passkey;
    const next = button.dataset.next || '/';
    showProblem(false);
    button.setAttribute('aria-busy', 'true');
    try {
      const optionsJSON = await send(PATHS[kind].options, {});
      const response =
        kind === 'add'
          ? await lib.startRegistration({ optionsJSON })
          : await lib.startAuthentication({ optionsJSON });
      const done = await send(PATHS[kind].answer, { response, next });
      // Takes this page's place in the history, as a saved form does.
      window.location.replace(done.to || next);
    } catch (err) {
      button.removeAttribute('aria-busy');
      // Closing the phone's own sheet is a choice, not a problem.
      if (err?.name !== 'NotAllowedError' && err?.name !== 'AbortError') showProblem(true);
    }
  };

  const reveal = () => {
    for (const button of document.querySelectorAll('[data-passkey][hidden]')) button.hidden = false;
  };
  document.addEventListener('click', (e) => {
    const button = e.target.closest?.('[data-passkey]');
    if (button && button.getAttribute('aria-busy') !== 'true') run(button);
  });
  document.addEventListener('htmx:afterSettle', reveal);
  reveal();
})();
