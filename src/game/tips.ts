// The hints that come once, each at its place and when it is of use: after the first check that misses a line, after the first change, in the first list of options, on the Make tab. There is never more than one.
// One goes with Close, with Escape, when its place has gone, or when it has been taken up (done). Only somebody who has seen the new tour, or skipped it, gets them: who knows the game already is left alone.
import { TIPS, type Tip } from '../lib/game/begin.ts';
import { h } from './dom.ts';
import { phone } from './size.ts';

const KEY = 'refdb-motor-tips';

export function makeTips() {
  const read = (): string[] | null => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? 'null'); return Array.isArray(v) ? v.map(String) : null; } catch { return null; } }; let told = read();
  const text = h('p', {}), shut = h('button', { type: 'button', textContent: 'Close', onclick: () => close() }), box = h('div', { id: 'once', role: 'status', hidden: true }, text, shut); document.body.append(box); let on: Tip | null = null, timer = 0;
  const busy = () => !!document.querySelector('dialog[open], #guide:not([hidden])');
  /** The part of a place that is on the screen now, or null. */
  const seenOf = (at: string) => { const e = document.querySelector<HTMLElement>(at), r = e?.getClientRects().length ? e.getBoundingClientRect() : null; if (!r) return null; const top = Math.max(0, r.top), bottom = Math.min(innerHeight, r.bottom); return bottom - top > 24 ? { left: r.left, right: r.right, top, bottom } : null; };
  /** Beside its place, over the picture, so that it covers no row. On a phone it stands over the buttons at the foot of the page, which the styles do. */
  const place = () => { if (!on) return; const r = seenOf(TIPS[on].at); if (!r || busy()) { if (!phone() || busy()) close(); return; } if (phone()) { box.style.left = box.style.top = ''; box.style.bottom = `${innerHeight - document.querySelector('.left.studio .act')!.getBoundingClientRect().top}px`; return; } box.style.bottom = ''; const w = box.offsetWidth, t = box.offsetHeight, right = r.right + 10 + w < innerWidth; box.dataset.side = right ? 'right' : 'left'; box.style.left = `${right ? r.right + 10 : Math.max(8, r.left - 10 - w)}px`; box.style.top = `${Math.max(8, Math.min(innerHeight - t - 8, r.top))}px`; };
  const close = () => { clearInterval(timer); on = null; box.hidden = true; };
  addEventListener('resize', place); addEventListener('keydown', (e) => { if (e.key !== 'Escape' || !on || busy() || (e.target as Element).closest?.('input[type=text], #pick')) return; close(); });
  let hush = () => false;
  return {
    /** While the strip over the picture says what to do (path.ts), the hints wait: two voices are one too many. */ set hush(f: () => boolean) { hush = f; },
    /** From now on the hints come. After the tour of a first visit. */
    begin() { if (told) return; told = []; try { localStorage.setItem(KEY, '[]'); } catch { /* private window: they last as long as the page */ } },
    /** Say it, if it has not been said and nothing else is. Otherwise it waits for the next time. */
    tell(k: Tip) {
      if (!told || hush() || told.includes(k) || on || busy() || !seenOf(TIPS[k].at)) return; told.push(k); try { localStorage.setItem(KEY, JSON.stringify(told)); } catch { /* private window */ }
      const q = TIPS[k]; on = k; text.textContent = (matchMedia('(pointer: coarse)').matches || phone()) && q.touch ? q.touch : q.text; box.hidden = false; place(); clearInterval(timer); timer = window.setInterval(place, 250); // the panels move under it, and it goes when its place does
    },
    /** It has been taken up. */
    done(k: Tip) { if (on === k) close(); }, close, get on() { return on; },
  };
}
