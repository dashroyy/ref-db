// The technical words. Each has a dotted line under it: rest the mouse on it, or go to it with Tab, and it is explained. On a touch
// screen a "?" stands behind the word. The explanations are those of src/lib/game/words.ts. One small box serves the whole page, the
// windows too. The button with the "?" is always there: it is what the keyboard and a screen reader find. A word that has a moving picture
// (figures.ts) shows the sign of a film in the place of the "?", on every screen, and its box has the picture over the words. The box of a word
// in a list stands beside the list, and never on its words.
import { pieces, wordFor } from '../lib/game/words.ts';
import { figureOf, type CallNow, type Now } from '../lib/game/figureof.ts';
import { h, svg } from './dom.ts';
import { phone } from './size.ts';
import { films, hasFigure, playIn, sceneOf } from './figures.ts';

/** A label that does not part a number from its sign or its unit at the end of a line. */
export const tied = (s: string) => s.replace(/([\d≤≥]) (?=\S)/g, '$1\u00a0');
/** A label, with a "?" behind it if there is something to explain. `now`: the limit of a line and the value of this motor, for the foot of its picture. */
export const term = (label: string, say = wordFor(label), now?: Now | CallNow): (Node | string)[] => (say ? [h('span', { className: 't' }, tied(label)), mark(label, say, now)] : [tied(label)]); // .t has the dotted line
/** A word in the middle of a sentence: it stands as the sentence writes it, and its box has it as the list of words does. */
export const termAs = (shown: string, label: string): (Node | string)[] => { const say = wordFor(label); return say ? [h('span', { className: 't' }, shown), mark(label, say)] : [shown]; };
/** For a thing that is no label and has a meaning all the same, such as the name on a key or a word in a drawing: the pointer that rests on it gets the box of the word with its picture, and so does a finger on a word of a drawing. */
export const saysOf = (label: string): Record<string, string> => { const say = wordFor(label), fig = figureOf(label); return say ? { 'data-word': label, 'data-say': say, ...(hasFigure(fig) ? { 'data-fig': fig } : {}) } : {}; };
/** The "?" for such a thing, for a finger and for the keyboard. It is never the sign of a film: in a row of names the signs would crowd. The box has the picture all the same. Null if the word has no meaning. */
export const ask = (label: string): HTMLElement | null => { const says = saysOf(label); return says['data-say'] ? h('button', { type: 'button', className: 'q', textContent: '?', 'aria-label': `${label}: ${says['data-say']}`, ...says }) : null; };
/** A customer writes in the words of customers. Where the page has another name for one of them, the word in the letter brings the box of that name: the “burst factor” of a letter is the limit of “Burst ÷ maximum expected”. Each once. */
const IN_LETTERS: [RegExp, string][] = [[/\bburst factor\b/i, 'Burst factor'], [/\bproof tests?\b/i, 'Proof test'], [/\bborescope\b/i, 'Borescope']];
export function lettered(text: string): (Node | string)[] {
  const found = IN_LETTERS.flatMap(([re, label]) => { const m = re.exec(text); return m && wordFor(label) ? [{ at: m.index, t: m[0], label }] : []; }).sort((a, b) => a.at - b.at), out: (Node | string)[] = []; let at = 0;
  for (const f of found) { if (f.at < at) continue; out.push(text.slice(at, f.at), ...termAs(f.t, f.label)); at = f.at + f.t.length; } out.push(text.slice(at)); return out;
}
/** A name that is no label of a row and has a meaning all the same, such as a phase of the campaign: the word with its dotted line, and its "?". */
export const named = (word: string, say: string): Node[] => [h('span', { className: 't' }, word), h('button', { type: 'button', className: 'q', textContent: '?', 'data-word': word, 'data-say': say, 'aria-label': `${word}: ${say}` })];
/** The sign of a word that has a picture. */
export const film = () => svg('svg', { viewBox: '0 0 16 12', 'aria-hidden': 'true' }, svg('path', { d: 'M.6.6h14.800v10.800H.6zM6 3.200v5.600l4.800-2.800z' }));
const mark = (label: string, say: string, now?: Now | CallNow, fig = figureOf(label)) => { const b = h('button', { type: 'button', className: 'q', textContent: '?', 'data-word': label, 'data-say': say, 'aria-label': `${label}: ${say}` }); if (!hasFigure(fig)) return b; b.classList.add('has-film'); b.replaceChildren(film()); b.dataset.fig = fig; if (now) b.dataset.now = JSON.stringify(now); b.setAttribute('aria-description', `Picture: ${sceneOf(fig).alt}`); return b; };
/** The same for a label that is on the page already. The "?" stands beside the label of a box, not in it, or it would become a part of its name. */
export function explain(e: Element) {
  const label = e.textContent?.trim() ?? '', say = wordFor(label); if (!say || e.querySelector('.q')) return;
  if (e.tagName !== 'LABEL') e.replaceChildren(...term(label)); else { const lab = h('div', { className: 'lab' }); e.replaceWith(lab); e.className = 't'; lab.append(e, mark(label, say)); }
}
/** Where a box of the size `b` stands beside the row `r`, in a window of the size `v`: at the right of it, at the left, under it or over it. `words`: where the labels of the list end; if there is no room beside a wide table the box lies on its numbers, but never on its labels. `most`: the height that there is for it, if it does not fit under or over. `top`: where the room over the row begins. It never lies on the row. */
export function placeBeside(r: { left: number; right: number; top: number; bottom: number }, b: { w: number; h: number }, v: { w: number; h: number }, words = Infinity, top = 8): { x: number; y: number; over?: boolean; most?: number } {
  const y = Math.max(8, Math.min(v.h - b.h - 8, r.top)), x = Math.max(8, Math.min(v.w - b.w - 8, r.left)); if (r.right + 10 + b.w + 8 <= v.w) return { x: r.right + 10, y }; if (r.left - 10 - b.w >= 8) return { x: r.left - 10 - b.w, y };
  const under = v.h - 8 - (r.bottom + 8), over = r.top - 8 - top; if (words + 14 + b.w + 8 <= v.w && Math.max(under, over) >= b.h) return under >= b.h ? { x: words + 14, y: r.bottom + 8 } : { x: words + 14, y: r.top - 8 - b.h, over: true }; if (under >= b.h) return { x, y: r.bottom + 8 }; if (over >= b.h) return { x, y: r.top - 8 - b.h, over: true }; return under >= over ? { x, y: r.bottom + 8, most: under } : { x, y: top, over: true, most: over };
}
/** A text with its formulas set properly: C_F with a subscript, p^0.35 with a power. */
export const rich = (s: string): (Node | string)[] => pieces(s).map((p) => (p.as ? h(p.as, {}, p.t) : p.t));

/** The list that a row stands in: the pane at the side of the window, or in a window the list or the table itself. */
const listOf = (row: Element) => row.closest('aside') ?? row.closest('dl, table, .checks') ?? row;
/** Where the labels of a list end that stand in one column with this word. */
const labelsEnd = (list: Element, e: Element) => { const left = (e.previousElementSibling ?? e).getBoundingClientRect().left; return Math.max(...[...list.querySelectorAll('.t')].map((t) => t.getBoundingClientRect()).filter((q) => Math.abs(q.left - left) < 40).map((q) => q.right)); };

/** On a phone the strip that says what to do now stands at the top of the page: a box over a row begins under it. */
const stripEnd = (e: Element) => { const s = phone() && !e.closest('dialog') ? document.getElementById('path') : null, r = s?.getClientRects().length ? s.getBoundingClientRect() : null; return r && r.top < 60 ? Math.max(8, r.bottom + 6) : 8; };

export function startWords() {
  const tip = h('div', { id: 'tip', hidden: true, 'aria-hidden': 'true' }), shutKey = h('button', { type: 'button', className: 'tip-x', tabIndex: -1, 'aria-label': 'Close', textContent: '×', onclick: () => hide() }); /* on a phone: there is no pointer to take away */ let of: HTMLElement | null = null, show_: ReturnType<typeof playIn> | null = null, pinned = false, timer = 0, spot = '', finger = false, shut = -1e9; // finger: the last touch was not a mouse, though the browser still sends the page a mouse at that place
  const hide = () => { clearTimeout(timer); if (of) shut = performance.now(); show_?.shut(); show_ = null; of = null; pinned = false; tip.hidden = true; };
  /** An opened line of the order has its picture in it already. */
  const there = (e: HTMLElement) => !!e.closest('details[open]')?.querySelector(':scope > .fig')?.getClientRects().length;
  const show = (e: HTMLElement, pin = false) => {
    clearTimeout(timer); if (!e.isConnected) return hide(); const same = of === e && !tip.hidden; of = e; pinned = pin; const home = e.closest('dialog') ?? document.body; if (tip.parentNode !== home) home.append(tip); // a window hides what is outside it
    if (!same) { show_?.shut(); show_ = null; const fig = hasFigure(e.dataset.fig) && !there(e) ? e.dataset.fig : null, frame = h('div', { className: 'fig' }); tip.classList.toggle('has-film', !!fig); tip.classList.remove('flat'); tip.replaceChildren(...(fig ? [frame] : []), shutKey, h('b', {}, e.dataset.word!), h('span', {}, ...rich(e.dataset.say!))); tip.hidden = false; if (fig) { show_ = playIn(frame, fig, e.dataset.now ? JSON.parse(e.dataset.now) : undefined, false); if (!/^score$/.test(fig)) films.meet(); } }
    place(e);
  };
  /** A word of a list or of a pane, its heading too: the box stands beside the whole list, over the picture, at the height of the row. So the next words stay in sight, and the pointer finds them. Any other word has its box under it, or over it. */
  const place = (e: HTMLElement) => {
    const fig = tip.querySelector<HTMLElement>('.fig'); if (fig) fig.style.width = fig.style.marginInline = ''; tip.classList.remove('flat'); const row = e.closest(phone() ? 'summary, .field, tr, .todo, dt, dl > div, #call h2' /* the call fills half of a phone */ : 'summary, .field, tr, .todo, dt, dl > div, #call') ?? (e.closest('aside') && (e.closest('h2, .lines-h, .lab, .word') ?? e)), list = row && listOf(row), w = tip.offsetWidth, t = tip.offsetHeight;
    if (!row && !fig) { const r = e.getBoundingClientRect(); tip.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2))}px`; tip.style.top = `${r.bottom + 9 + t < innerHeight ? r.bottom + 9 : Math.max(8, r.top - t - 9)}px`; return; }
    const r = (row ?? e.closest('th, h2, small, .lab, .word') ?? e).getBoundingClientRect(), c = list?.getBoundingClientRect() ?? r, at = placeBeside({ left: c.left, right: c.right, top: r.top, bottom: r.bottom }, { w, h: t }, { w: innerWidth, h: innerHeight }, list && list !== row ? labelsEnd(list, e) : undefined, stripEnd(e));
    if (at.most && fig) { // little room: the words stand beside the picture, as on a phone on its side, or under a smaller one, whichever leaves the picture larger. Its own words would soon be too small to read
      const side = Math.max(160, Math.min(320, innerWidth * 0.5, ((at.most - 2) * 16) / 9)), over = ((at.most - (t - fig.offsetHeight)) * 16) / 9; if (over > side) { fig.style.width = `${over}px`; fig.style.marginInline = 'auto'; } else { tip.classList.add('flat'); fig.style.width = `${side}px`; }
    }
    tip.style.left = `${at.x}px`; tip.style.top = `${Math.max(8, Math.min(innerHeight - 8 - tip.offsetHeight, at.over ? r.top - 8 - tip.offsetHeight : at.y))}px`; // whatever happens, in the window
  };
  /** The word that the pointer is on: its "?", the label beside that, or an element that brings its own words. */
  const under = (t: EventTarget | null) => { const e = t as Element | null; const next = e?.closest('.t')?.nextElementSibling; return e?.closest<HTMLElement>('[data-say]') ?? (next?.matches('.q') ? (next as HTMLElement) : null) ?? e?.closest('dt, th, h2, small, .lab, .word')?.querySelector<HTMLElement>(':scope > .q') ?? null; };
  document.addEventListener('pointerover', (e) => { const at = `${e.clientX} ${e.clientY}`, still = at === spot; spot = at; if (e.pointerType !== 'mouse' || finger || pinned || (still && !of)) return; /* the page moved, not the mouse */ const q = under(e.target), on = tip.contains(e.target as Node); clearTimeout(timer); if (q && q !== of && !(q.dataset.fig && there(q))) timer = window.setTimeout(() => show(q), of || performance.now() - shut < 500 ? 40 : q.matches('.q') && e.target === q ? 120 : 380); /* somebody who goes down a list has the next word at once */ else if (!q && !on && of) timer = window.setTimeout(hide, show_ ? 90 : 180); });
  document.addEventListener('focusin', (e) => { const q = e.target as HTMLElement; const own = q.closest<HTMLElement>('[data-live]'); if (own && !phone()) { if (own !== of) show(own); } else if (q.matches('.q:focus-visible')) show(q); else if (of) hide(); }); // data-live: boxes to type in whose picture stands beside them meanwhile
  document.addEventListener('focusout', (e) => { if (e.target === of || (of?.dataset.live && !of.contains(e.relatedTarget as Node))) hide(); });
  document.addEventListener('click', (e) => { const q = (e.target as Element).closest<HTMLElement>('.q, svg [data-say]'); if (q) { e.preventDefault(); if (of === q && pinned) hide(); else show(q, true); } }); // a word of a drawing has no "?": the finger goes on the word itself
  document.addEventListener('pointermove', (e) => { spot = `${e.clientX} ${e.clientY}`; if (e.pointerType === 'mouse') finger = false; });
  document.addEventListener('pointerdown', (e) => { finger = e.pointerType !== 'mouse'; clearTimeout(timer); if (of && !tip.contains(e.target as Node) && !(e.target as Element).closest('.q, svg [data-say]')) hide(); }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && of) { e.preventDefault(); e.stopPropagation(); hide(); } }, true); // only the box: the window behind it stays
  addEventListener('scroll', () => { if (of?.matches(':focus-visible')) show(of, pinned); else if (of) hide(); }, true); // Tab may have scrolled the word into view
  addEventListener('resize', hide);
  tip.addEventListener('mousedown', (e) => e.preventDefault()); // the focus stays on the word when Pause is pressed, or the box would close
  for (const e of document.querySelectorAll('aside.range h2, aside.range label[for], .read small')) explain(e);
}
