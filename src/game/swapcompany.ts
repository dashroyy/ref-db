// A copy of a company that the player chose to load (companyfile.ts), a new company, or the way back from either, is put into the browser's store HERE, as the first thing
// the page does: before any part of the game has read the store, and after the page that asked for it has gone, so that nothing of the old page can write over it.
// The old page left the request in the store of this tab (sessionStorage), which a reload keeps and a closed tab forgets. This file must stay the first import of the page.
import { companyIn, ofCompany, withCompany } from '../lib/game/companyfile.ts';

export const SWAP_KEY = 'refdb-motor-swap', BEFORE_KEY = 'refdb-motor-before';
/** `keep`: what was here before is kept for one Undo, until the tab closes. */
export interface Swap { what: 'loaded' | 'new' | 'undone'; name: string; entries: Record<string, string>; keep: boolean }
/** The whole store of the browser as a record of texts. */
export const storeNow = (): Record<string, string> => { const all: Record<string, string> = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k !== null) all[k] = localStorage.getItem(k) ?? ''; } return all; };
/** Put a store in the place of the one that is there: only the company's entries change. */
export function putStore(to: Record<string, string>) { const now = storeNow(); for (const k of Object.keys(now)) if (ofCompany(k) && !(k in to)) localStorage.removeItem(k); for (const [k, v] of Object.entries(to)) if (ofCompany(k) && now[k] !== v) localStorage.setItem(k, v); }
/** What this start of the page has just done, for one line to the player. Null: an ordinary start. */
export let swapped: { what: Swap['what']; name: string } | null = null;
try {
  const text = sessionStorage.getItem(SWAP_KEY);
  if (text !== null) {
    sessionStorage.removeItem(SWAP_KEY); const s = JSON.parse(text) as Swap, now = storeNow();
    if (s.keep) sessionStorage.setItem(BEFORE_KEY, JSON.stringify(companyIn(now))); else sessionStorage.removeItem(BEFORE_KEY);
    putStore(withCompany(now, s.entries)); swapped = { what: s.what, name: String(s.name ?? '') };
  }
} catch { /* a private window that keeps nothing, or no room: the company stays as it was */ }
