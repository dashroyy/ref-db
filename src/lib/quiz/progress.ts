// What a reader has done in the quizzes, kept in this browser only: for each section the last result of every question, how many rounds, the best and
// the last one, and the round that is open now, so that a look at a page does not lose it.
import { LAST, type Answer, type Had } from './core.ts';

/** The open round: its number, the questions as they were, the answers so far, and the question that the reader sees (ids.length: the result). */
export interface Open { n: number; ids: string[]; a: Answer[]; at: number }
export interface Section { rounds: number; best: number; last?: { ok: number; of: number; d: string }; q: Record<string, Had>; now?: Open }
export type Progress = Record<string, Section>;
export const STORE = 'refdb-quiz';
export const EMPTY: Section = { rounds: 0, best: 0, q: {} };

const whole = (x: unknown, hi = 1e6): x is number => Number.isInteger(x) && (x as number) >= 0 && (x as number) <= hi;
const answer = (x: unknown): x is Answer => (typeof x === 'number' && Number.isFinite(x)) || (Array.isArray(x) && x.length <= 20 && x.every((v) => Number.isInteger(v) && v >= -1 && v < 20));
/** The record as it was stored. What does not look like a record is left out. */
export function parse(raw: string | null): Progress {
  const out: Progress = {};
  try {
    const x: unknown = JSON.parse(raw ?? '{}'); if (!x || typeof x !== 'object' || Array.isArray(x)) return out;
    for (const [k, s] of Object.entries(x as Record<string, any>)) {
      if (!/^[a-z]+$/.test(k) || !s || !whole(s.rounds) || !whole(s.best, 100)) continue;
      const one: Section = { rounds: s.rounds, best: s.best, q: {} };
      for (const [id, h] of Object.entries((s.q ?? {}) as Record<string, any>)) if (/^[a-z0-9-]+$/.test(id) && typeof h?.ok === 'boolean' && whole(h.at)) one.q[id] = { ok: h.ok, at: h.at };
      if (whole(s.last?.ok, 100) && whole(s.last?.of, 100) && /^\d{4}-\d\d-\d\d$/.test(s.last?.d)) one.last = { ok: s.last.ok, of: s.last.of, d: s.last.d };
      const o = s.now; if (o && whole(o.n, LAST) && o.n && Array.isArray(o.ids) && o.ids.every((i: unknown) => typeof i === 'string') && Array.isArray(o.a) && o.a.length <= o.ids.length && o.a.every(answer) && whole(o.at, o.a.length)) one.now = { n: o.n, ids: o.ids, a: o.a, at: o.at };
      out[k] = one;
    }
  } catch { /* not a record */ }
  return out;
}
export const load = (): Progress => { try { return parse(localStorage.getItem(STORE)); } catch { return {}; } };
export const save = (p: Progress) => { try { if (Object.keys(p).length) localStorage.setItem(STORE, JSON.stringify(p)); else localStorage.removeItem(STORE); return true; } catch { return false; } };

/** After an answer. */
export const answered = (s: Section, id: string, ok: boolean): Section => ({ ...s, q: { ...s.q, [id]: { ok, at: s.rounds } } });
/** After the last answer of a round. */
export const finished = (s: Section, ok: number, of: number, d: string): Section => ({ ...s, rounds: s.rounds + 1, best: Math.max(s.best, Math.round((100 * ok) / of)), last: { ok, of, d } });
/** How many of the questions that there are now were right at the last time. */
export const known = (s: Section | undefined, ids: string[]) => ids.filter((i) => s?.q[i]?.ok).length;
