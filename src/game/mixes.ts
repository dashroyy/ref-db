// The player's own propellants, kept in this browser. The list is read again before each change, because another tab may have changed it too.
import { MOST_OWN, dropMix, keepMix, putMix, readMixes, renameMix, type OwnMix } from '../lib/game/ownmix.ts';

const KEY = 'refdb-motor-mixes';
export type Mixes = ReturnType<typeof makeMixes>;
export function makeMixes() {
  let kept = true; const read = () => { try { return kept ? readMixes(localStorage.getItem(KEY)) : null; } catch { return null; } }; let all = read() ?? []; const told: (() => void)[] = [], tell = () => { for (const f of told) f(); };
  const change = <T>(to: (all: OwnMix[]) => { all: OwnMix[]; as: T }): T => { const q = to(read() ?? all); all = q.all; try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { kept = false; /* private window: the list lives as long as the page */ } tell(); return q.as; };
  addEventListener('storage', (e) => { if (e.key !== KEY) return; all = readMixes(e.newValue); tell(); });
  return {
    get all() { return all; }, get full() { return all.length >= MOST_OWN; }, /** False once the browser has refused to store them. */ get kept() { return kept; }, changed: (f: () => void) => { told.push(f); },
    /** The name under which it was kept, or null if there is no room. */
    keep: (m: OwnMix) => change((q) => keepMix(q, m)), put: (m: OwnMix) => change((q) => ({ all: putMix(q, m), as: null })), rename: (from: string, to: string) => change((q) => renameMix(q, from, to)), drop: (name: string) => change((q) => ({ all: dropMix(q, name), as: null })),
  };
}
