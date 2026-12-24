// The saved designs of this browser. The list is read again before each change, because another tab may have changed it too.
import { MOST_SAVED, freeName, readSaved, sameDesign, type Saved } from '../lib/game/link.ts';
import type { MotorDesign } from '../lib/game/motor.ts';

export { MOST_SAVED, type Saved };
const KEY = 'refdb-motor-saved';
export type Shelf = ReturnType<typeof makeShelf>;
export function makeShelf() {
  let kept = true; const read = () => { try { return kept ? readSaved(localStorage.getItem(KEY)) : null; } catch { return null; } }; let all = read() ?? []; const told: (() => void)[] = [], tell = () => { for (const f of told) f(); };
  const change = (to: (all: Saved[]) => Saved[]) => { all = to(read() ?? all).slice(0, MOST_SAVED); try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { kept = false; /* private window: the list lives as long as the page */ } tell(); };
  addEventListener('storage', (e) => { if (e.key !== KEY) return; all = readSaved(e.newValue); tell(); });
  const same = (a: Saved, b: Saved) => a.name === b.name && sameDesign(a.d, b.d);
  return {
    get all() { return all; }, get full() { return all.length >= MOST_SAVED; }, /** False once the browser has refused to store them. */ get kept() { return kept; }, changed: (f: () => void) => { told.push(f); },
    /** The next name that is free for this design. */
    nameFor: (d: MotorDesign) => freeName(d.name ?? 'Design 1', all),
    /** The name under which it was saved, or null if there is no room. */
    add(d: MotorDesign, mass: Record<string, number>, name = ''): string | null { all = read() ?? all; if (all.length >= MOST_SAVED) return null; const as = freeName(name.trim().slice(0, 24) || (d.name ?? 'Design 1'), all); change((q) => [...q, { name: as, d, mass: { ...mass } }]); return as; },
    remove(s: Saved) { change((q) => { const i = q.findIndex((v) => same(v, s)); return q.filter((_, j) => j !== i); }); },
    rename(s: Saved, name: string) { const as = name.trim().slice(0, 24); if (as && as !== s.name) change((q) => { const i = q.findIndex((v) => same(v, s)); return q.map((v, j) => (j === i ? { ...v, name: freeName(as, q.filter((_, k) => k !== i)) } : v)); }); },
  };
}
