// The technical words. Each has a dotted line under it: rest the mouse on it, or go to it with Tab, and it is explained. On a touch
// screen a "?" stands behind the word. The explanations are those of src/lib/game/words.ts. One small box serves the whole page, the
// windows too. The button with the "?" is always there: it is what the keyboard and a screen reader find. A word that has a moving picture
// (figures.ts) shows the sign of a film in the place of the "?", on every screen, and its box has the picture over the words. That box never
// covers the row of its word: it stands beside the row, or on a small screen under or over it.
import { pieces, wordFor } from '../lib/game/words.ts';
import { figureOf, type CallNow, type Now } from '../lib/game/figureof.ts';
import { h, svg } from './dom.ts';
import { phone } from './size.ts';
import { films, hasFigure, playIn, sceneOf } from './figures.ts';

/** A label that does not part a number from its sign or its unit at the end of a line. */
export const tied = (s: string) => s.replace(/([\d≤≥]) (?=\S)/g, '$1\u00a0');
/** A label, with a "?" behind it if there is something to explain. `now`: the limit of a line and the value of this motor, for the foot of its picture. */
export const term = (label: string, say = wordFor(label), now?: Now | CallNow): (Node | string)[] => (say ? [h('span', { className: 't' }, tied(label)), mark(label, say, now)] : [tied(label)]); // .t has the dotted line
/** The sign of a word that has a picture. */
export const film = () => svg('svg', { viewBox: '0 0 16 12', 'aria-hidden': 'true' }, svg('path', { d: 'M.6.6h14.800v10.800H.6zM6 3.200v5.600l4.800-2.800z' }));
const mark = (label: string, say: string, now?: Now | CallNow, fig = figureOf(label)) => { const b = h('button', { type: 'button', className: 'q', textContent: '?', 'data-word': label, 'data-say': say, 'aria-label': `${label}: ${say}` }); if (!hasFigure(fig)) return b; b.classList.add('pic'); b.replaceChildren(film()); b.dataset.fig = fig; if (now) b.dataset.now = JSON.stringify(now); b.setAttribute('aria-description', `Picture: ${sceneOf(fig).alt}`); return b; };
/** The same for a label that is on the page already. The "?" stands beside the label of a box, not in it, or it would become a part of its name. */
export function explain(e: Element) {
  const label = e.textContent?.trim() ?? '', say = wordFor(label); if (!say || e.querySelector('.q')) return;
  if (e.tagName !== 'LABEL') e.replaceChildren(...term(label)); else { const lab = h('div', { className: 'lab' }); e.replaceWith(lab); e.className = 't'; lab.append(e, mark(label, say)); }
}
/** Where a box of the size `b` stands beside the row `r`, in a window of the size `v`: at the right of it, at the left, under it or over it. `most`: the height that there is for it, if it does not fit under or over. It never lies on the row. */
export function placeBeside(r: { left: number; right: number; top: number; bottom: number }, b: { w: number; h: number }, v: { w: number; h: number }): { x: number; y: number; over?: boolean; most?: number } {
  const y = Math.max(8, Math.min(v.h - b.h - 8, r.top)), x = Math.max(8, Math.min(v.w - b.w - 8, r.left)); if (r.right + 10 + b.w + 8 <= v.w) return { x: r.right + 10, y }; if (r.left - 10 - b.w >= 8) return { x: r.left - 10 - b.w, y };
  const under = v.h - 8 - (r.bottom + 8), over = r.top - 16; if (under >= b.h) return { x, y: r.bottom + 8 }; if (over >= b.h) return { x, y: r.top - 8 - b.h, over: true }; return under >= over ? { x, y: r.bottom + 8, most: under } : { x, y: 8, over: true, most: over };
}
/** A text with its formulas set properly: C_F with a subscript, p^0.35 with a power. */
export const rich = (s: string): (Node | string)[] => pieces(s).map((p) => (p.as ? h(p.as, {}, p.t) : p.t));

export function startWords() {
  const tip = h('div', { id: 'tip', hidden: true, 'aria-hidden': 'true' }); let of: HTMLElement | null = null, show_: ReturnType<typeof playIn> | null = null, pinned = false, timer = 0, spot = '', finger = false; // finger: the last touch was not a mouse, though the browser still sends the page a mouse at that place
  const hide = () => { clearTimeout(timer); show_?.shut(); show_ = null; of = null; pinned = false; tip.hidden = true; };
  /** An opened line of the order has its picture in it already. */
  const there = (e: HTMLElement) => !!e.closest('details[open]')?.querySelector(':scope > .fig')?.getClientRects().length;
  const show = (e: HTMLElement, pin = false) => {
    clearTimeout(timer); if (!e.isConnected) return hide(); const same = of === e && !tip.hidden; of = e; pinned = pin; const home = e.closest('dialog') ?? document.body; if (tip.parentNode !== home) home.append(tip); // a window hides what is outside it
    if (!same) { show_?.shut(); show_ = null; const fig = hasFigure(e.dataset.fig) && !there(e) ? e.dataset.fig : null, frame = h('div', { className: 'fig' }); tip.classList.toggle('pic', !!fig); tip.classList.remove('flat'); tip.replaceChildren(...(fig ? [frame] : []), h('b', {}, e.dataset.word!), h('span', {}, ...rich(e.dataset.say!))); tip.hidden = false; if (fig) { show_ = playIn(frame, fig, e.dataset.now ? JSON.parse(e.dataset.now) : undefined, false); if (!/^score$/.test(fig)) films.meet(); } }
    if (show_) return aside(e); const r = e.getBoundingClientRect(), w = tip.offsetWidth, t = tip.offsetHeight, beside = !e.matches('.q') && r.right + w + 18 < innerWidth; // beside a line of a list, so that the next lines stay in sight
    const x = beside ? r.right + 10 : Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)), y = beside ? Math.max(8, Math.min(innerHeight - t - 8, r.top)) : r.bottom + 9 + t < innerHeight ? r.bottom + 9 : Math.max(8, r.top - t - 9);
    tip.style.left = `${x}px`; tip.style.top = `${y}px`;
  };
  /** The box with a picture stands beside the row of its word, at the right or the left, so that the row and its number stay in sight. Where there is no room it stands under the row, or over it. */
  const aside = (e: HTMLElement) => { const fig = tip.querySelector<HTMLElement>('.fig')!; fig.style.width = ''; tip.classList.remove('flat'); const r = (e.closest('summary, .field, tr, .todo, dl > div, #call') ?? e.closest('dt, th, h2, small, .lab, .word') ?? e).getBoundingClientRect(), w = tip.offsetWidth, at = placeBeside(r, { w, h: tip.offsetHeight }, { w: innerWidth, h: innerHeight }); if (at.most) { tip.classList.add('flat'); fig.style.width = `${Math.max(160, Math.min(320, innerWidth * 0.5, ((at.most - 2) * 16) / 9))}px`; } /* little room, as on a phone on its side: the words stand beside the picture, or its own words would get too small to read */ tip.style.left = `${at.x}px`; tip.style.top = `${at.over ? r.top - 8 - tip.offsetHeight : at.y}px`; };
  /** The word that the pointer is on: its "?", the label beside that, or an element that brings its own words. */
  const under = (t: EventTarget | null) => { const e = t as Element | null; return e?.closest<HTMLElement>('[data-say]') ?? e?.closest('dt, th, h2, small, .lab, .word')?.querySelector<HTMLElement>(':scope > .q') ?? null; };
  document.addEventListener('pointerover', (e) => { const at = `${e.clientX} ${e.clientY}`, still = at === spot; spot = at; if (e.pointerType !== 'mouse' || finger || pinned || (still && !of)) return; /* the page moved, not the mouse */ const q = under(e.target), on = tip.contains(e.target as Node); clearTimeout(timer); if (q && q !== of && !(q.dataset.fig && there(q))) timer = window.setTimeout(() => show(q), q.matches('.q') && e.target === q ? 120 : 380); else if (!q && !on && of) timer = window.setTimeout(hide, show_ ? 90 : 180); });
  document.addEventListener('focusin', (e) => { const q = e.target as HTMLElement; const own = q.closest<HTMLElement>('[data-live]'); if (own && !phone()) { if (own !== of) show(own); } else if (q.matches('.q:focus-visible')) show(q); else if (of) hide(); }); // data-live: boxes to type in whose picture stands beside them meanwhile
  document.addEventListener('focusout', (e) => { if (e.target === of || (of?.dataset.live && !of.contains(e.relatedTarget as Node))) hide(); });
  document.addEventListener('click', (e) => { const q = (e.target as Element).closest<HTMLElement>('.q'); if (q) { e.preventDefault(); if (of === q && pinned) hide(); else show(q, true); } });
  document.addEventListener('pointermove', (e) => { spot = `${e.clientX} ${e.clientY}`; if (e.pointerType === 'mouse') finger = false; });
  document.addEventListener('pointerdown', (e) => { finger = e.pointerType !== 'mouse'; clearTimeout(timer); if (of && !tip.contains(e.target as Node) && !(e.target as Element).closest('.q')) hide(); }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && of) { e.preventDefault(); e.stopPropagation(); hide(); } }, true); // only the box: the window behind it stays
  addEventListener('scroll', () => { if (of?.matches(':focus-visible')) show(of, pinned); else if (of) hide(); }, true); // Tab may have scrolled the word into view
  addEventListener('resize', hide);
  tip.addEventListener('mousedown', (e) => e.preventDefault()); // the focus stays on the word when Pause is pressed, or the box would close
  for (const e of document.querySelectorAll('aside.range h2, aside.range label[for], .read small')) explain(e);
}
