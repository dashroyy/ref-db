// The sky and the black hole are decoration, so they wait: their code loads when the page has settled, and only where they can be
// seen: in the dark theme, on a screen that is wider than the text. A phone or the light theme never loads them.
const root = document.documentElement, wide = matchMedia('(min-width: 50rem)');
const when = new MutationObserver(() => go());
const go = () => {
  if (!wide.matches || root.dataset.theme === 'light') return;
  when.disconnect(); wide.removeEventListener('change', go);
  const load = () => import('./deepfield.js').catch(() => { /* the page is complete without them */ });
  if ('requestIdleCallback' in window) requestIdleCallback(load, { timeout: 2500 }); else setTimeout(load, 400);
};
when.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
wide.addEventListener('change', go);
if (document.readyState === 'complete') go(); else addEventListener('load', go);
