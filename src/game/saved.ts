// The saved designs of this browser: one shelf, "Your designs". The list is read again before each change, because another tab may have changed it too.
// A design that is saved from the bench knows where it came from: the contract, the day and the last check (lib/game/link.ts). The page says that through `origin`.
import { MOST_SAVED, freeName, nameFrom, readSaved, sameDesign, type Saved, type SavedFrom } from '../lib/game/link.ts';
import type { MotorDesign } from '../lib/game/motor.ts';
import { tally } from './found.ts';

export { MOST_SAVED, type Saved };
const KEY = 'refdb-motor-saved';
export type Shelf = ReturnType<typeof makeShelf>;
/** `origin`: the contract that this motor is on the bench of, with its last check there. Null: it is a motor of the sandbox, or no motor of the bench at all. */
export function makeShelf(origin: (d: MotorDesign) => SavedFrom | null = () => null) {
  let kept = true; const read = () => { try { return kept ? readSaved(localStorage.getItem(KEY)) : null; } catch { return null; } }; let all = read() ?? []; const told: (() => void)[] = [], tell = () => { for (const f of told) f(); };
  const change = (to: (all: Saved[]) => Saved[]) => { all = to(read() ?? all).slice(0, MOST_SAVED); try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { kept = false; /* private window: the list lives as long as the page */ } tell(); };
  addEventListener('storage', (e) => { if (e.key !== KEY) return; all = readSaved(e.newValue); tell(); });
  const same = (a: Saved, b: Saved) => a.name === b.name && sameDesign(a.d, b.d), entry = (name: string, d: MotorDesign, mass: Record<string, number>): Saved => { const from = origin(d); return { name, d, mass: { ...mass }, ...(from ? { from } : {}), at: Date.now() }; };
  /** The first name of a design: its own, or else that of its contract, or "Design 1". */
  const firstName = (d: MotorDesign) => { const from = origin(d); return d.name ?? (from ? nameFrom(from.code, from.title) : 'Design 1'); };
  return {
    get all() { return all; }, get full() { return all.length >= MOST_SAVED; }, /** False once the browser has refused to store them. */ get kept() { return kept; }, changed: (f: () => void) => { told.push(f); },
    /** The next name that is free for this design. */
    nameFor: (d: MotorDesign) => freeName(firstName(d), all),
    /** The name under which it was saved, or null if there is no room. */
    add(d: MotorDesign, mass: Record<string, number>, name = ''): string | null { all = read() ?? all; if (all.length >= MOST_SAVED) return null; const as = freeName(name.trim().slice(0, 24) || firstName(d), all); change((q) => [...q, entry(as, d, mass)]); tally('saved'); return as; },
    /** Save over: the entry keeps its name and its place, and holds this motor from now on. The entry as it is then, or null if it has gone. */
    over(s: Saved, d: MotorDesign, mass: Record<string, number>): Saved | null { let to: Saved | null = null; change((q) => { const i = q.findIndex((v) => same(v, s)); return q.map((v, j) => (j === i ? (to = entry(v.name, d, mass)) : v)); }); return to; },
    /** Take one away. What comes back puts it where it was (for "Deleted. Undo"), or does nothing if the list has no room any more. */
    remove(s: Saved): () => void { let at = -1; change((q) => { at = q.findIndex((v) => same(v, s)); return q.filter((_, j) => j !== at); }); return () => { if (at >= 0) change((q) => (q.length >= MOST_SAVED || q.some((v) => same(v, s)) ? q : [...q.slice(0, at), s, ...q.slice(at)])); }; },
    /** Put an entry back as it was before something was saved over it. */
    restore(now: Saved, was: Saved) { change((q) => { const i = q.findIndex((v) => same(v, now)); return i < 0 ? q : q.map((v, j) => (j === i ? was : v)); }); },
    rename(s: Saved, name: string) { const as = name.trim().slice(0, 24); if (as && as !== s.name) change((q) => { const i = q.findIndex((v) => same(v, s)); return q.map((v, j) => (j === i ? { ...v, name: freeName(as, q.filter((_, k) => k !== i)) } : v)); }); },
  };
}
