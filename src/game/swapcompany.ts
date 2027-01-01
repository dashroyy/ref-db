// A copy of a company that the player chose to load (companyfile.ts), a new company, or the way back from either, is put into the browser's store HERE, as the first thing
// the page does: before any part of the game has read the store, and after the page that asked for it has gone, so that nothing of the old page can write over it.
// The old page left the request in the store of this tab (sessionStorage), which a reload keeps and a closed tab forgets. This file must stay the first import of the page.
import { foundAgain, handOf } from '../lib/game/bankruptcy.ts';
import { companyIn, ofCompany, withCompany } from '../lib/game/companyfile.ts';

export const SWAP_KEY = 'refdb-motor-swap', BEFORE_KEY = 'refdb-motor-before', /** Changes with every swap: another tab that has the game open sees it, and loads again too. It is no entry of the company. */ TURN_KEY = 'refdb-game-turn';
/** `keep`: what was here before is kept for one Undo, until the tab closes. `again`: the company that is here closes and starts again (bankruptcy.ts): its entries are worked out here, from the store as it is now. */
export interface Swap { what: 'loaded' | 'new' | 'undone' | 'again'; name: string; entries: Record<string, string>; keep: boolean }
/** The whole store of the browser as a record of texts. */
export const storeNow = (): Record<string, string> => { const all: Record<string, string> = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k !== null) all[k] = localStorage.getItem(k) ?? ''; } return all; };
/** Put a store in the place of the one that is there: only the company's entries change. */
export function putStore(to: Record<string, string>) { const now = storeNow(); for (const k of Object.keys(now)) if (ofCompany(k) && !(k in to)) localStorage.removeItem(k); for (const [k, v] of Object.entries(to)) if (ofCompany(k) && now[k] !== v) localStorage.setItem(k, v); }
/** What this start of the page has just done, for one line to the player. Null: an ordinary start. */
export let swapped: { what: Swap['what']; name: string } | null = null;
try {
  const text = sessionStorage.getItem(SWAP_KEY);
  if (text !== null) {
    sessionStorage.removeItem(SWAP_KEY); const s = JSON.parse(text) as Swap, now = storeNow(), here = companyIn(now), again = s.what === 'again';
    if (again && handOf(here) >= 0) throw 0; // another tab has earned the money meanwhile: there is nothing to close
    if (s.keep) sessionStorage.setItem(BEFORE_KEY, JSON.stringify(here)); else sessionStorage.removeItem(BEFORE_KEY);
    putStore(withCompany(now, again ? foundAgain(here, new Date()) : s.entries)); localStorage.setItem(TURN_KEY, `${Date.now()} ${Math.random().toString(36).slice(2, 8)}`); swapped = { what: s.what, name: String(s.name ?? '') };
  }
} catch { /* a private window that keeps nothing, or no room: the company stays as it was */ }
// Two tabs: a page that still shows the company from before must not go on with it. It loads again as soon as it hears of the swap, or when it comes back to life (a tab that slept, a page out of the browser's memory).
// What it would have written in between does no harm: every part of the game reads the store again before it changes it.
const turnNow = () => { try { return localStorage.getItem(TURN_KEY); } catch { return null; } }, turn = turnNow(), look = () => { if (turnNow() !== turn) location.reload(); };
if (typeof addEventListener === 'function') { addEventListener('storage', (e) => { if (e.key === TURN_KEY) look(); }); addEventListener('pageshow', (e) => { if (e.persisted) look(); }); document.addEventListener('visibilitychange', () => { if (!document.hidden) look(); }); }
