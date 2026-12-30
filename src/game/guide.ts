// The first visit, and the tour. A first visit begins with the opening film (opening.ts), and then the strip over the picture says what to do (path.ts): nothing else stands in the way. The tour is for who asks for it behind
// Guide: three cards at most, each beside what it names, while the motor on the bench shows it: it comes apart, and it burns. What the tour did to the picture is undone when it ends. The words are in src/lib/game/begin.ts.
import { forTouch, tourOf, type Card } from '../lib/game/begin.ts';
import { h } from './dom.ts';
import { makeOpening } from './opening.ts';
import { phone } from './size.ts';

const KEY = 'refdb-motor-guide';
/** On a touch screen there is no click. */
const touch = () => matchMedia('(pointer: coarse)').matches || phone(), words = (s: string) => (touch() ? forTouch(s, phone()) : s);

/** `before`: brings the bench into sight. `sandbox`: which cards. `first`: after the film of a first visit, or when it was skipped. `live`: the motor on the bench does what the card speaks of, and with null it is as it was before the tour. `known`: somebody who has delivered a batch, and needs no opening. */
export function makeGuide(before: () => void, sandbox: () => boolean, first: () => void, live: (k: Card['live'] | null) => void, known: () => boolean, works?: () => void) {
  let STEPS: Card[] = [];
  const veil = document.getElementById('guide')!, ring = h('div', { className: 'ring' }), card = h('div', { className: 'card', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'g-title', tabIndex: -1 });
  veil.append(ring, card); let i = 0, back: HTMLElement | null = null, was: { roll: number; page: number } | null = null;
  const roll = document.querySelector('.left.studio .roll')!, bar = document.querySelector('.left.studio .act')!, narrow = phone;
  const place = () => {
    const target = document.querySelector<HTMLElement>(STEPS[i].at)!, W = innerWidth, H = innerHeight;
    const more = narrow() ? undefined : STEPS[i].to, r = target.getBoundingClientRect(), also = more ? document.querySelector(more)!.getBoundingClientRect() : r, x0 = Math.max(4, r.left - 5), y0 = Math.max(4, r.top - 5), x1 = Math.min(W - 4, Math.max(r.right, also.right) + 5), edge = bar.contains(target) ? 0 : bar.getBoundingClientRect().top, y1 = Math.min(narrow() && edge > y0 ? edge - 4 : H - 4, Math.max(r.bottom, also.bottom) + 5), w = card.offsetWidth, t = card.offsetHeight;
    Object.assign(ring.style, { left: `${x0}px`, top: `${y0}px`, width: `${x1 - x0}px`, height: `${Math.max(0, y1 - y0)}px` });
    // beside the target if there is room, or else under or over it, or else over its lower end
    const right = x1 + 14 + w < W, left = x0 - 14 - w > 0, mid = Math.min(H - t - 12, Math.max(12, (y0 + y1 - t) / 2));
    const [x, y] = right ? [x1 + 14, mid] : left ? [x0 - 14 - w, mid] : more ? [W - w - 12, Math.min(mid, r.bottom - t - 12)] /* over the column beside it, and clear of the curves */ : [Math.max(12, Math.min(W - w - 12, (x0 + x1 - w) / 2)), y1 + 14 + t < H ? y1 + 14 : y0 - 14 - t > 0 ? y0 - 14 - t : H - t - 12];
    card.style.left = `${x}px`; card.style.top = `${y}px`;
  };
  let been = false; /* where the browser keeps nothing, it holds for this page */ const seen = () => { try { return been || !!localStorage.getItem(KEY); } catch { return true; } }, keep = () => { been = true; try { localStorage.setItem(KEY, '1'); } catch { /* private window */ } };
  const close = () => { if (veil.hidden) return; veil.hidden = true; live(null); removeEventListener('resize', place); if (was) { roll.scrollTop = was.roll; scrollTo(0, was.page); was = null; } (back && back !== document.body ? back : document.getElementById('b-check'))?.focus({ preventScroll: true }); }; // the page is as it was before
  const show = (n: number) => {
    i = n; const s = STEPS[n], last = n === STEPS.length - 1, next = h('button', { type: 'button', className: 'main', textContent: last ? 'Start' : 'Next', onclick: () => (last ? close() : show(n + 1)) });
    card.replaceChildren(h('h2', { id: 'g-title' }, s.title), h('p', {}, words(s.text)), h('div', { className: 'row' }, h('span', { className: 'n' }, `${n + 1} of ${STEPS.length}`), ...(last ? [] : [h('button', { type: 'button', className: 'quiet', textContent: 'Skip', onclick: close })]), ...(n ? [h('button', { type: 'button', textContent: 'Back', onclick: () => show(n - 1) })] : []), next));
    // on a phone the target goes to the top of the page, so that the card finds room under it and above the buttons that stay there
    const e = document.querySelector(s.at)!; if (narrow()) { if (!bar.contains(e)) scrollTo(0, Math.max(0, scrollY + (s.at === '#card' ? document.getElementById('modes')! : e).getBoundingClientRect().top - 12 - (s.at === '#card' ? 64 : 0))); /* the card speaks of both tabs over it */ } else e.scrollIntoView({ block: 'nearest' }); place(); live(s.live); next.focus({ preventScroll: true });
  };
  const open = () => { before(); STEPS = tourOf(sandbox()); back = document.activeElement as HTMLElement | null; was = { roll: roll.scrollTop, page: scrollY }; veil.hidden = false; addEventListener('resize', place); show(0); };
  veil.addEventListener('keydown', (e) => {
    e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); return close(); } if (e.key === 'ArrowRight' && i < STEPS.length - 1) return show(i + 1); if (e.key === 'ArrowLeft' && i) return show(i - 1);
    if (e.key === 'Tab') { const all = [...card.querySelectorAll('button')], a = all.indexOf(document.activeElement as HTMLButtonElement), n = (a + (e.shiftKey ? -1 : 1) + all.length) % all.length; e.preventDefault(); all[n].focus(); }
  });
  let waits = false; // “How a motor works” was asked for at the end of the film: the first step of the strip is shown when that window is shut
  const film = makeOpening((visit, toWorks) => { keep(); if (toWorks && works) { waits = visit; return works(); } document.getElementById('b-check')?.focus({ preventScroll: true }); if (visit) first(); });
  return { open, close, film, /** The window with “How a motor works” is shut: now the bench begins, as after the film. */ began() { if (!waits) return; waits = false; document.getElementById('b-check')?.focus({ preventScroll: true }); first(); }, /** The opening, for who has never been here. It begins while the workshop behind it is still being prepared. */ first() { if (!seen() && !known() && !film.on) film.open(true); } };
}
