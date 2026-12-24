// The technical words. Each has a dotted line under it: rest the mouse on it, or go to it with Tab, and it is explained. On a touch
// screen a "?" stands behind the word. The explanations are those of src/lib/game/words.ts. One small box serves the whole page, the
// windows too. The button with the "?" is always there: it is what the keyboard and a screen reader find.
import { pieces, wordFor } from '../lib/game/words.ts';
import { h } from './dom.ts';

/** A label that does not part a number from its sign or its unit at the end of a line. */
export const tied = (s: string) => s.replace(/([\d≤≥]) (?=\S)/g, '$1\u00a0');
/** A label, with a "?" behind it if there is something to explain. */
export const term = (label: string, say = wordFor(label)): (Node | string)[] => (say ? [h('span', { className: 't' }, tied(label)), mark(label, say)] : [tied(label)]); // .t has the dotted line
const mark = (label: string, say: string) => h('button', { type: 'button', className: 'q', textContent: '?', 'data-word': label, 'data-say': say, 'aria-label': `${label}: ${say}` });
/** The same for a label that is on the page already. The "?" stands beside the label of a box, not in it, or it would become a part of its name. */
export function explain(e: Element) {
  const label = e.textContent?.trim() ?? '', say = wordFor(label); if (!say || e.querySelector('.q')) return;
  if (e.tagName !== 'LABEL') e.replaceChildren(...term(label)); else { const lab = h('div', { className: 'lab' }); e.replaceWith(lab); e.className = 't'; lab.append(e, mark(label, say)); }
}
/** A text with its formulas set properly: C_F with a subscript, p^0.35 with a power. */
export const rich = (s: string): (Node | string)[] => pieces(s).map((p) => (p.as ? h(p.as, {}, p.t) : p.t));

export function startWords() {
  const tip = h('div', { id: 'tip', hidden: true, 'aria-hidden': 'true' }); let of: HTMLElement | null = null, pinned = false, timer = 0, spot = '', finger = false; // finger: the last touch was not a mouse, though the browser still sends the page a mouse at that place
  const hide = () => { clearTimeout(timer); of = null; pinned = false; tip.hidden = true; };
  const show = (e: HTMLElement, pin = false) => {
    clearTimeout(timer); if (!e.isConnected) return hide(); of = e; pinned = pin; const home = e.closest('dialog') ?? document.body; if (tip.parentNode !== home) home.append(tip); // a window hides what is outside it
    tip.replaceChildren(h('b', {}, e.dataset.word!), h('span', {}, ...rich(e.dataset.say!))); tip.hidden = false; const r = e.getBoundingClientRect(), w = tip.offsetWidth, t = tip.offsetHeight, beside = !e.matches('.q') && r.right + w + 18 < innerWidth; // beside a line of a list, so that the next lines stay in sight
    const x = beside ? r.right + 10 : Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)), y = beside ? Math.max(8, Math.min(innerHeight - t - 8, r.top)) : r.bottom + 9 + t < innerHeight ? r.bottom + 9 : Math.max(8, r.top - t - 9);
    tip.style.left = `${x}px`; tip.style.top = `${y}px`;
  };
  /** The word that the pointer is on: its "?", the label beside that, or an element that brings its own words. */
  const under = (t: EventTarget | null) => { const e = t as Element | null; return e?.closest<HTMLElement>('[data-say]') ?? e?.closest('dt, th, h2, small, .lab, .word')?.querySelector<HTMLElement>(':scope > .q') ?? null; };
  document.addEventListener('pointerover', (e) => { const at = `${e.clientX} ${e.clientY}`, still = at === spot; spot = at; if (e.pointerType !== 'mouse' || finger || pinned || (still && !of)) return; /* the page moved, not the mouse */ const q = under(e.target), on = tip.contains(e.target as Node); clearTimeout(timer); if (q && q !== of) timer = window.setTimeout(() => show(q), q.matches('.q') && e.target === q ? 120 : 380); else if (!q && !on && of) timer = window.setTimeout(hide, 180); });
  document.addEventListener('focusin', (e) => { const q = e.target as HTMLElement; if (q.matches('.q:focus-visible')) show(q); else if (of) hide(); });
  document.addEventListener('focusout', (e) => { if (e.target === of) hide(); });
  document.addEventListener('click', (e) => { const q = (e.target as Element).closest<HTMLElement>('.q'); if (q) { e.preventDefault(); if (of === q && pinned) hide(); else show(q, true); } });
  document.addEventListener('pointermove', (e) => { spot = `${e.clientX} ${e.clientY}`; if (e.pointerType === 'mouse') finger = false; });
  document.addEventListener('pointerdown', (e) => { finger = e.pointerType !== 'mouse'; clearTimeout(timer); if (of && !tip.contains(e.target as Node) && !(e.target as Element).closest('.q')) hide(); }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && of) { e.preventDefault(); e.stopPropagation(); hide(); } }, true); // only the box: the window behind it stays
  addEventListener('scroll', () => { if (of?.matches(':focus-visible')) show(of, pinned); else if (of) hide(); }, true); // Tab may have scrolled the word into view
  addEventListener('resize', hide);
  for (const e of document.querySelectorAll('aside.range h2, aside.range label[for], .read small')) explain(e);
}
