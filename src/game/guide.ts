// The tour of a first visit: five short cards, each beside the thing it is about, and Skip on every one. It is remembered in the browser. The list behind the Guide button (howto.ts) opens it again.
// The words are in src/lib/game/begin.ts.
import { forTouch, tourOf, type Card } from '../lib/game/begin.ts';
import { h } from './dom.ts';
import { phone } from './size.ts';

const KEY = 'refdb-motor-guide';
/** On a touch screen there is no click. */
const touch = () => matchMedia('(pointer: coarse)').matches || phone(), words = (s: string) => (touch() ? forTouch(s, phone()) : s);

/** `before`: brings the bench into sight. `sandbox`: which cards. `first`: after the tour of a first visit, or when it was skipped. */
export function makeGuide(before: () => void, sandbox: () => boolean, first: () => void) {
  let STEPS: Card[] = [];
  const veil = document.getElementById('guide')!, ring = h('div', { className: 'ring' }), card = h('div', { className: 'card', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'g-title', tabIndex: -1 });
  veil.append(ring, card); let i = 0, back: HTMLElement | null = null, was: { roll: number; page: number } | null = null;
  const roll = document.querySelector('.left.studio .roll')!, bar = document.querySelector('.left.studio .act')!, narrow = phone;
  const place = () => {
    const target = STEPS[i].at ? document.querySelector<HTMLElement>(STEPS[i].at) : null, W = innerWidth, H = innerHeight; ring.hidden = !target;
    if (!target) { card.style.left = `${(W - card.offsetWidth) / 2}px`; card.style.top = `${(H - card.offsetHeight) / 2}px`; veil.classList.add('plain'); return; }
    veil.classList.remove('plain'); const r = target.getBoundingClientRect(), x0 = Math.max(4, r.left - 5), y0 = Math.max(4, r.top - 5), x1 = Math.min(W - 4, r.right + 5), edge = bar.contains(target) ? 0 : bar.getBoundingClientRect().top, y1 = Math.min(narrow() && edge > y0 ? edge - 4 : H - 4, r.bottom + 5), w = card.offsetWidth, t = card.offsetHeight;
    Object.assign(ring.style, { left: `${x0}px`, top: `${y0}px`, width: `${x1 - x0}px`, height: `${Math.max(0, y1 - y0)}px` });
    // beside the target if there is room, or else under or over it, or else over its lower end
    const right = x1 + 14 + w < W, left = x0 - 14 - w > 0, mid = Math.min(H - t - 12, Math.max(12, (y0 + y1 - t) / 2));
    const [x, y] = right ? [x1 + 14, mid] : left ? [x0 - 14 - w, mid] : [Math.max(12, Math.min(W - w - 12, (x0 + x1 - w) / 2)), y1 + 14 + t < H ? y1 + 14 : y0 - 14 - t > 0 ? y0 - 14 - t : H - t - 12];
    card.style.left = `${x}px`; card.style.top = `${y}px`;
  };
  let visit = false; const close = () => { veil.hidden = true; try { localStorage.setItem(KEY, '1'); } catch { /* private window */ } removeEventListener('resize', place); if (was) { roll.scrollTop = was.roll; scrollTo(0, was.page); was = null; } (back && back !== document.body ? back : document.getElementById('b-check'))?.focus({ preventScroll: true }); if (visit) { visit = false; first(); } }; // the page is as it was before
  const show = (n: number) => {
    i = n; const s = STEPS[n], last = n === STEPS.length - 1, next = h('button', { type: 'button', className: 'main', textContent: last ? 'Start' : 'Next', onclick: () => (last ? close() : show(n + 1)) });
    card.replaceChildren(h('h2', { id: 'g-title' }, s.title), h('p', {}, words(s.text)), h('div', { className: 'row' }, h('span', { className: 'n' }, `${n + 1} of ${STEPS.length}`), ...(last ? [] : [h('button', { type: 'button', className: 'quiet', textContent: 'Skip', onclick: close })]), ...(n ? [h('button', { type: 'button', textContent: 'Back', onclick: () => show(n - 1) })] : []), next));
    // on a phone the target goes to the top of the page, so that the card finds room under it and above the buttons that stay there
    const e = s.at ? document.querySelector(s.at) : null; if (e && narrow()) { if (!bar.contains(e)) scrollTo(0, Math.max(0, scrollY + (s.at === '#card' ? document.getElementById('modes')! : e).getBoundingClientRect().top - 12)); /* the card speaks of both tabs over it */ } else e?.scrollIntoView({ block: 'nearest' }); place(); next.focus({ preventScroll: true });
  };
  const open = () => { before(); STEPS = tourOf(sandbox()); back = document.activeElement as HTMLElement | null; was = { roll: roll.scrollTop, page: scrollY }; veil.hidden = false; addEventListener('resize', place); show(0); };
  veil.addEventListener('keydown', (e) => {
    e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); return close(); } if (e.key === 'ArrowRight' && i < STEPS.length - 1) return show(i + 1); if (e.key === 'ArrowLeft' && i) return show(i - 1);
    if (e.key === 'Tab') { const all = [...card.querySelectorAll('button')], a = all.indexOf(document.activeElement as HTMLButtonElement), n = (a + (e.shiftKey ? -1 : 1) + all.length) % all.length; e.preventDefault(); all[n].focus(); }
  });
  const seen = () => { try { return !!localStorage.getItem(KEY); } catch { return true; } };
  return { open, close, first() { if (!seen()) { visit = true; open(); } } };
}
