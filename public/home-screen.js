// public/home-screen.js — the step that puts Dialed on a phone's home screen
// (src/ui/home-screen.tsx). Loaded in the head without defer, so it can leave before the
// page shows, and is listening before Chrome says it is ready to ask.
(() => {
  // Where the step leads, worked out by the server: always a page of Dialed's own.
  const onward = document.currentScript.dataset.onward;
  const goOn = () => window.location.replace(onward);

  // Opened from the home screen, the step is already done.
  if (window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches) {
    document.documentElement.hidden = true;
    goOn();
    return;
  }

  // How long Chrome gets to say it is ready before the steps are shown in its place.
  const PATIENCE_MS = 1500;
  let question = null;

  const show = () => {
    for (const way of document.querySelectorAll('[data-home-screen]')) {
      way.hidden = (way.dataset.homeScreen === 'ask') !== (question !== null);
    }
  };

  // Chrome is ready: keep its question for the button instead of letting it ask by itself.
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    question = e;
    show();
  });
  window.addEventListener('appinstalled', goOn);
  document.addEventListener('DOMContentLoaded', () => window.setTimeout(show, question ? 0 : PATIENCE_MS));

  document.addEventListener('click', async (e) => {
    if (!question || !e.target.closest?.('[data-home-screen-install]')) return;
    const asked = question;
    // Chrome answers each question once. After a no, the steps are there instead.
    question = null;
    try {
      await asked.prompt();
      const { outcome } = await asked.userChoice;
      if (outcome === 'accepted') return goOn();
    } catch (_) {
      // it could not ask after all: the steps do the same thing
    }
    show();
  });
})();
