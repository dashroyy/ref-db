// The Back key or gesture of a phone (and the back button of a mouse) closes what is open, and does not leave the game: one entry of the browser's history stands for each window, for
// Settings, for the find box, for an open list of options, for the call at the range when a phone has unfolded it, and one for Make or Fire, from which Back goes to Design. At the root of a phone a first Back says "Press Back again to leave".
// The address never changes by this: every entry has the address that the page had, so the links with #c=, #curve= and the duels, which rewrite the address, go on as before.
// The entries carry their number (`rk`) and where the page rests (`rest`), so a reload finds its place again.
import { phone } from './size.ts';

export interface BackHooks { /** Is a list of options open? */ picking(): boolean; leavePicker(): void; /** Is the page on Make or Fire? */ away(): boolean; toDesign(): void; tell(text: string): void }
export function makeBack(hooks: BackHooks) {
  interface Mark { rk: number; rest: number }
  const read = (s: unknown): Mark => { const o = (s ?? {}) as Partial<Mark>; return { rk: Number.isInteger(o.rk) && o.rk! >= 0 ? o.rk! : 0, rest: o.rest === 1 ? 1 : 0 }; };
  let { rk: at, rest } = read(history.state), ignore = 0, url = location.href, leaving = 0, soon = false;
  // whoever rewrites the address keeps the number of the entry, and the address is remembered for the way back
  const replace = history.replaceState.bind(history), push = history.pushState.bind(history);
  history.replaceState = (s: unknown, t: string, u?: string | URL | null) => { replace({ ...((s && typeof s === 'object' ? s : {}) as object), rk: at, rest }, t, u); url = location.href; };
  // every entry of this page carries its number, the first one too: so an entry without one is a new one that a link in the address has made, and never a step back
  const numbered = (v: unknown) => !!v && typeof v === 'object' && Number.isInteger((v as Partial<Mark>).rk); if (!numbered(history.state)) try { replace({ rk: at, rest }, '', location.href); } catch { /* it stays without */ }
  const settings = () => document.getElementById('settings') as HTMLDetailsElement | null, finding = () => document.documentElement.classList.contains('finding');
  const windows = () => [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')];
  /** The call at the range, unfolded on a phone (range part of the page): its own key folds it again. */
  const callKey = () => { const k = phone() ? document.querySelector<HTMLElement>('#call .call-fold[aria-expanded="true"]') : null; return k?.getClientRects().length ? k : null; };
  /** How many things are open over the Design page. */
  const layers = () => windows().length + (settings()?.open ? 1 : 0) + (finding() ? 1 : 0) + (hooks.picking() ? 1 : 0) + (callKey() ? 1 : 0) + (hooks.away() ? 1 : 0);
  /** Close the one on top. */
  const closeTop = () => { const w = windows(); if (w.length) w[w.length - 1].close(); else if (settings()?.open) settings()!.removeAttribute('open'); else if (finding()) (document.getElementById('find') as HTMLElement | null)?.blur(); else if (hooks.picking()) hooks.leavePicker(); else if (callKey()) callKey()!.click(); else if (hooks.away()) hooks.toDesign(); else return false; return true; };
  /** Bring the history into step with what is open: an entry more for each thing opened, and those of things that were closed by hand are taken back. */
  const sync = () => {
    soon = false; if (at < rest || ignore) return; const want = layers(), have = at - rest;
    try { if (want > have) { for (let i = have; i < want; i++) push({ rk: ++at, rest }, '', location.href); url = location.href; } else if (want < have) { ignore++; history.go(want - have); } } catch { /* a browser that refuses: Back leaves, as before */ }
  };
  const later = () => { if (!soon) { soon = true; setTimeout(sync); } };
  const watch = new MutationObserver(later); watch.observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['open'] }); watch.observe(document.body, { attributes: true, attributeFilter: ['data-mode', 'data-make', 'data-pick'] }); new MutationObserver(later).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] }); { const call = document.getElementById('call'); if (call) new MutationObserver(later).observe(call, { attributes: true, attributeFilter: ['class'] }); } // an observer takes one set of wishes for a node, so the page's own class has a second one
  addEventListener('popstate', (e) => {
    // a link in the address (#c=, #curve=, a duel) is a new entry on top and no step back: it gets its number, and the page reads it as before. If nothing opens for it, the next look takes the entry away again
    if (!numbered(e.state)) { at += 1; replace({ rk: at, rest }, '', location.href); url = location.href; clearTimeout(leaving); setTimeout(later, 400); return; }
    const to = read(e.state).rk; if (location.href !== url) replace(history.state, '', url); // the address stays what it was
    if (ignore) { ignore--; at = to; later(); return; }
    at = to;
    if (at < rest) { // below the page's resting place: the next Back leaves. Everything closes, and for two seconds the page says so; then it rests again
      for (let i = 0; i < 20 && closeTop(); i++);
      hooks.tell('Press Back again to leave the game.'); clearTimeout(leaving); leaving = window.setTimeout(() => { if (at >= rest) return; try { push({ rk: ++at, rest }, '', location.href); } catch { /* it stays where it is */ } later(); }, 2000); return;
    }
    const n = layers() - (at - rest); if (n > 0) { for (let i = 0; i < n && closeTop(); i++); later(); } else if (n < 0) { ignore++; history.go(n); } // forward into an entry whose window has gone: back to where the page is
  });
  // a phone rests one entry above the first, so that the first Back can be answered. It needs a touch first: an entry made without one may be skipped by the browser
  const arm = () => { if (rest || at || !(phone() || document.documentElement.classList.contains('touch')) || layers()) return; try { rest = 1; push({ rk: ++at, rest }, '', location.href); url = location.href; } catch { rest = 0; } };
  addEventListener('pointerdown', arm, { capture: true, passive: true }); addEventListener('pageshow', () => { ({ rk: at, rest } = read(history.state)); later(); });
  later();
  return { /** For the tests of the page. */ get state() { return { at, rest, layers: layers() }; } };
}
