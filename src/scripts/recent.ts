// The last pages that a reader opened, in this browser only (localStorage), so that the search and the home page can offer them
// again. Nothing is sent anywhere.
const KEY = 'refdb-recent';
export interface Visit { u: string; t: string }
export const visits = (): Visit[] => { try { const x = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(x) ? x.filter((v) => typeof v?.u === 'string' && typeof v?.t === 'string') : []; } catch { return []; } };
/** Puts this page at the front of the list. The home page is not in it. */
export function recordVisit() {
  if (self !== top) return; // the design note opens a calculator in a frame to work a sheet out again
  const t = document.querySelector('main h1')?.textContent?.trim(), u = location.pathname; if (!t || u === import.meta.env.BASE_URL || document.querySelector('[data-no-visit]')) return;
  try { localStorage.setItem(KEY, JSON.stringify([{ u, t }, ...visits().filter((v) => v.u !== u)].slice(0, 12))); } catch { /* no storage: no list */ }
}
