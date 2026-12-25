// What a reader has solved, kept in this browser only. One small record for each problem, under one key of localStorage.
export type State = 'solved' | 'tried';
export interface Mark { s: State; d: string } // the day: 2026-12-25
export type Progress = Record<string, Mark>;
export const STORE = 'refdb-problems';

/** The record as it was stored. What does not look like a record is left out. */
export function parse(raw: string | null): Progress {
  try {
    const x: unknown = JSON.parse(raw ?? '{}'), out: Progress = {};
    if (x && typeof x === 'object' && !Array.isArray(x)) for (const [k, m] of Object.entries(x as Record<string, any>)) if (/^[a-z]+\/[a-z-]+$/.test(k) && (m?.s === 'solved' || m?.s === 'tried') && /^\d{4}-\d\d-\d\d$/.test(m.d)) out[k] = { s: m.s, d: m.d };
    return out;
  } catch { return {}; }
}
/** After an answer: a solved problem stays solved, also when a later try fails. */
export const after = (p: Progress, key: string, ok: boolean, day: string): Progress => (p[key]?.s === 'solved' ? p : { ...p, [key]: { s: ok ? 'solved' : 'tried', d: day } });
export const load = (): Progress => { try { return parse(localStorage.getItem(STORE)); } catch { return {}; } };
export const save = (p: Progress) => { try { if (Object.keys(p).length) localStorage.setItem(STORE, JSON.stringify(p)); else localStorage.removeItem(STORE); return true; } catch { return false; } };
export const WORD: Record<State, string> = { solved: 'Solved', tried: 'Not solved yet' };
