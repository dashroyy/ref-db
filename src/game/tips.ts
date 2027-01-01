// The hints that come once, each at its place and when it is of use: after the first check that misses a line, after the first change, in the first list of options, on the Make tab. There is never more than one.
// One goes with Close, with Escape, when its place has gone, or when it has been taken up (done). Only somebody who has seen the new tour, or skipped it, gets them: who knows the game already is left alone.
import { TIPS, type Tip } from '../lib/game/begin.ts';
import { h } from './dom.ts';
import { phone } from './size.ts';

const KEY = 'refdb-motor-tips', READ = 2500; // ms
type Box = { left: number; top: number; right: number; bottom: number };
const meets = (a: Box, b: Box, gap = 0) => a.left < b.right + gap && a.right > b.left - gap && a.top < b.bottom + gap && a.bottom > b.top - gap;
/**
 * Where a hint of the size `w` × `h` stands: beside its place `r`, inside `room` (the 3D picture), and on nothing of `taken` (the keys that lie on the picture). `right`: at the right of its place, if not at the left.
 * It tries the height of its place first, then goes up and down from there, and then further away from its place. Without a free spot it takes the one beside its place: over the picture it covers no chart at least.
 */
export function spotFor(r: Box, w: number, h: number, room: Box, taken: Box[], right: boolean, gap = 6): { x: number; y: number; free: boolean } {
  const lowX = room.left + 8, highX = room.right - w - 8, lowY = room.top + 8, highY = room.bottom - h - 8, clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(Math.max(a, b), v)), x0 = clamp(right ? r.right + 10 : r.left - 10 - w, lowX, highX), y0 = clamp(r.top, lowY, highY);
  const free = (x: number, y: number) => { const b = { left: x, top: y, right: x + w, bottom: y + h }; return !taken.some((q) => meets(b, q, gap)); };
  for (let dx = 0; dx <= Math.max(0, highX - lowX); dx += 24) { const x = clamp(x0 + (right ? dx : -dx), lowX, highX); for (let dy = 0; dy <= Math.max(0, highY - lowY); dy += 8) for (const y of dy ? [y0 - dy, y0 + dy] : [y0]) if (y >= lowY && y <= Math.max(lowY, highY) && free(x, y)) return { x, y, free: true }; if (x === (right ? highX : lowX)) break; }
  return { x: x0, y: y0, free: false };
}

export function makeTips() {
  const read = (): string[] | null => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? 'null'); return Array.isArray(v) ? v.map(String) : null; } catch { return null; } }; let told = read();
  const text = h('p', {}), shut = h('button', { type: 'button', textContent: 'Close', onclick: () => close() }), box = h('div', { id: 'once', role: 'status', hidden: true }, text, shut); document.body.append(box); let on: Tip | null = null, timer = 0, since = 0;
  const busy = () => !!document.querySelector('dialog[open], #guide:not([hidden])');
  /** The part of a place that is on the screen now, or null. */
  const seenOf = (at: string) => { const e = document.querySelector<HTMLElement>(at), r = e?.getClientRects().length ? e.getBoundingClientRect() : null; if (!r) return null; const top = Math.max(0, r.top), bottom = Math.min(innerHeight, r.bottom); return bottom - top > 24 ? { left: r.left, right: r.right, top, bottom } : null; };
  /** What a hint must not cover on the picture: every key that lies on it, the legend of a plot, the strip, and the folds of Make. The charts and the panes lie outside the picture, where a hint never stands. */
  const taken = (room: Box): Box[] => [...document.querySelectorAll<HTMLElement>('#box :is(button, select, input, summary, a[href], [role=button], #legend, #wall, #beside), #path')].filter((e) => !box.contains(e) && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').map((e) => e.getBoundingClientRect()).filter((q) => meets(q, room));
  /** Beside its place and over the 3D picture, where it covers no row, no chart and no key. On a phone it stands over the buttons at the foot of the page, which the styles do. */
  const place = () => {
    if (!on) return; const r = seenOf(TIPS[on].at); if (!r || busy()) { if (!phone() || busy()) close(); return; } if (phone()) { box.style.left = box.style.top = ''; box.style.bottom = `${innerHeight - document.querySelector('.left.studio .act')!.getBoundingClientRect().top}px`; return; } box.style.bottom = '';
    const w = box.offsetWidth, t = box.offsetHeight, right = r.right + 10 + w < innerWidth, view = document.getElementById('stage')?.getBoundingClientRect(), room = view?.width ? { left: Math.max(view.left, right ? r.right : 0), top: view.top, right: Math.min(view.right, right ? innerWidth : r.left), bottom: view.bottom } : { left: 0, top: 0, right: innerWidth, bottom: innerHeight }, at = spotFor(r, w, t, room, view?.width ? taken(room) : [], right);
    box.dataset.side = right ? 'right' : 'left'; box.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, at.x))}px`; box.style.top = `${Math.max(8, Math.min(innerHeight - t - 8, at.y))}px`;
  };
  const close = () => { clearInterval(timer); on = null; box.hidden = true; };
  // on a phone it lies over rows: the first touch of anything else sends it away, once there was time to read it
  addEventListener('pointerdown', (e) => { if (on && phone() && performance.now() - since > READ && !box.contains(e.target as Node)) close(); }, { capture: true, passive: true });
  addEventListener('resize', place); addEventListener('keydown', (e) => { if (e.key !== 'Escape' || !on || busy() || (e.target as Element).closest?.('input[type=text], #pick')) return; close(); });
  let hush = () => false;
  return {
    /** While the strip over the picture says what to do (path.ts), the hints wait: two voices are one too many. */ set hush(f: () => boolean) { hush = f; },
    /** From now on the hints come. After the tour of a first visit. */
    begin() { if (told) return; told = []; try { localStorage.setItem(KEY, '[]'); } catch { /* private window: they last as long as the page */ } },
    /** Say it, if it has not been said and nothing else is. Otherwise it waits for the next time. */
    tell(k: Tip) {
      if (!told || hush() || told.includes(k) || on || busy() || !seenOf(TIPS[k].at)) return; told.push(k); try { localStorage.setItem(KEY, JSON.stringify(told)); } catch { /* private window */ }
      const q = TIPS[k]; on = k; text.textContent = (matchMedia('(pointer: coarse)').matches || phone()) && q.touch ? q.touch : q.text; box.hidden = false; since = performance.now(); place(); clearInterval(timer); timer = window.setInterval(place, 250); // the panels move under it, and it goes when its place does
    },
    /** It has been taken up. */
    done(k: Tip) { if (on === k) close(); }, close, get on() { return on; },
  };
}
