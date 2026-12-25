// The left pane beside the motor: the card of the order or the lesson over the tree of the parts. What the page has just written there has to be read whole: the answer about a line, a hint, the reason under
// a lesson that is done, a message. The tree gives way to a card that has more to say (in the style sheet: down to a few rows, and it scrolls), and this file does the rest: it brings what is new into
// sight, and keeps the picked part in sight in a tree that has shrunk. A phone scrolls the page, and has ways of its own.
import { phone } from './size.ts';

/** Where a text has to go: how far a box has to scroll so that `top` to `end` lies between `from` and `to`. What is taller than the room starts at its top. All are measured on the screen. */
export const scrollFor = (top: number, end: number, from: number, to: number): number => (end - top >= to - from || top < from ? top - from : end > to ? end - to : 0);

/** What can be new, the most urgent first. A line that is open or missed is read with what stands under it. */
const SAID = ['.note.done', '.note', '.cure:has(> p)', 'details[open]', '.bad'], GAP = 6;
export function makeReading() {
  const card = document.getElementById('card')!, roll = card.parentElement!, side = roll.parentElement!, model = document.getElementById('model')!, tree = document.getElementById('tree')!, seen = new Map<string, string>(); let first = true;
  /** The box that scrolls: the card alone, or on a low window the whole pane between its two bars. */
  const box = () => (getComputedStyle(side).overflowY === 'auto' ? side : roll);
  const room = (q: HTMLElement): [number, number] => {
    const r = q.getBoundingClientRect(); if (q === side) return [side.querySelector('.seg')!.getBoundingClientRect().bottom, side.querySelector('.act')!.getBoundingClientRect().top];
    const bid = card.querySelector('.bid'); return [r.top, bid && getComputedStyle(bid).position === 'sticky' ? Math.min(r.bottom, bid.getBoundingClientRect().top) : r.bottom]; // the table of the bids stays over the foot of the card
  };
  const show = (e: Element) => {
    const q = box(), [from, to] = room(q); if (to - from < 40) return; const cure = e.matches('.cure'), up = cure && e.previousElementSibling ? e.previousElementSibling : e; let end = e; while (e.matches('.bad, .cure') && end.nextElementSibling?.matches('.cure')) end = end.nextElementSibling;
    const by = scrollFor(up.getBoundingClientRect().top - GAP, end.getBoundingClientRect().bottom + GAP, from, to); if (Math.abs(by) > 1) q.scrollTop += by;
  };
  const look = () => {
    let to: Element | null = null; const now = new Map<string, string>(); for (const s of SAID) for (const e of card.querySelectorAll<HTMLElement>(s)) { const key = `${s} ${e.dataset.k ?? ''}`, text = s === 'details[open]' || s === '.bad' ? '' : e.textContent!; if (now.has(key)) continue; now.set(key, text); if (!first && !to && seen.get(key) !== text) to = e; }
    seen.clear(); for (const [k, v] of now) seen.set(k, v); first = false; if (to && !phone()) show(to);
  };
  new MutationObserver(look).observe(card, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['open'] }); look();
  /** The part that is picked, in a tree that is shorter than its list. */
  const kept = () => { if (phone() || model.scrollHeight <= model.clientHeight + 1) return; const e = tree.querySelector('[aria-pressed=true]'); if (!e) return; const r = model.getBoundingClientRect(), a = e.getBoundingClientRect(); model.scrollTop += scrollFor(a.top - a.height, a.bottom + a.height, r.top + model.querySelector('summary')!.offsetHeight, r.bottom); };
  new ResizeObserver(kept).observe(model); new MutationObserver(kept).observe(tree, { subtree: true, attributes: true, attributeFilter: ['aria-pressed'] });
}
