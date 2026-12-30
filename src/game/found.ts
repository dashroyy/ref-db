// What this browser has found and done, for the achievements: easter eggs (lib/game/eggs.ts) and plain counts. Every part of the page may tell it, and the achievements read it.
// Each new thing is told with an event on the window, 'refdb-found', whose detail is { egg } or { tally, n }.
import { EGG_KEY, EGGS, TALLY_KEY, readEggs, readTally, type Tally } from '../lib/game/eggs.ts';

const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, put = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* a private window: it holds for this visit */ } };
let eggs = readEggs(get(EGG_KEY)), counts: Tally = readTally(get(TALLY_KEY));
const tell = (detail: { egg: string } | { tally: string; n: number }) => { if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('refdb-found', { detail })); }; // a test or a worker has no window: there it only counts
/** An egg was found. True the first time: then it is kept and told. */
export function foundEgg(key: string): boolean { if (!EGGS.some((e) => e.key === key) || eggs.includes(key)) return false; eggs = [...eggs, key]; put(EGG_KEY, eggs); tell({ egg: key }); return true; }
export const eggsFound = (): readonly string[] => eggs;
/** Something countable was done, such as 'fired', 'shared' or 'keyring': one more, kept and told. Returns the new count. */
export function tally(what: string, by = 1): number { const n = (counts[what] ?? 0) + Math.max(0, Math.floor(by)); counts = { ...counts, [what]: n }; put(TALLY_KEY, counts); tell({ tally: what, n }); return n; }
export const tallies = (): Readonly<Tally> => counts;
