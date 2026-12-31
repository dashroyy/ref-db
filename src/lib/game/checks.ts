// The history of checks: every check of a contract's design is kept with its result, so that "the version two checks ago" can be brought back, and so that a check outlives a reload.
// Pure: the page keeps the text in the browser and gives it back to readChecks, which takes anything and never throws. The results are those of the version of the contracts
// that made them (`v`): a list from another version is dropped, because its lines and points would no longer be true.
import { readDesign } from './contract.ts';
import { sameMotor } from './link.ts';
import type { MotorDesign } from './motor.ts';

/** One check: the motor, how many lines it met, the points on paper where every line was met (else null), and when (ms). */
export interface Checked { d: MotorDesign; met: number; of: number; points: number | null; t: number; /** Its number in the contract's row of checks, from 1: it stays when the oldest go. */ n: number }
/** By the code of the contract, the oldest check first. `v`: the version of the contracts. */
export interface Checks { v: number; by: Record<string, Checked[]> }
export const MOST_CHECKS = 20, MOST_CHECKED_ORDERS = 12;

const count = (v: unknown, most: number) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= most ? v : -1);
export function readChecks(text: string | null, v: number): Checks {
  const none: Checks = { v, by: {} }; let all: unknown; try { all = JSON.parse(text ?? 'null'); } catch { return none; }
  const o = all as { v?: unknown; by?: unknown } | null; if (!o || typeof o !== 'object' || o.v !== v || !o.by || typeof o.by !== 'object') return none;
  for (const [code, list] of Object.entries(o.by as Record<string, unknown>).slice(-MOST_CHECKED_ORDERS)) {
    if (!/^[\w-]{1,40}$/.test(code) || !Array.isArray(list)) continue;
    const q = list.flatMap((e: unknown): Checked[] => { const c = (e ?? {}) as Record<string, unknown>, d = readDesign(c.d), of = count(c.of, 99), met = count(c.met, 99), p = c.points; return d && of > 0 && met >= 0 && met <= of && typeof c.t === 'number' && Number.isFinite(c.t) ? [{ d, met, of, points: typeof p === 'number' && Number.isFinite(p) ? Math.max(0, Math.min(100, p)) : null, t: c.t, n: Math.max(1, count(c.n, 1e6)) }] : []; }).slice(-MOST_CHECKS);
    if (q.length) none.by[code] = q;
  }
  return none;
}
/** With one more check of this contract. A motor that was checked before keeps its row and its number, and the row comes to the end as the newest: a history of one motor ten times says nothing. The contract checked last stands last, and the oldest contracts go when there are too many. */
export function withCheck(all: Checks, code: string, c: Omit<Checked, 'n'>): Checks {
  const was = all.by[code] ?? [], old = was.find((q) => sameMotor(q.d, c.d)), list = [...was.filter((q) => q !== old), { ...c, n: old?.n ?? Math.max(0, ...was.map((q) => q.n)) + 1 }].slice(-MOST_CHECKS), by = { ...all.by }; delete by[code]; by[code] = list;
  return { v: all.v, by: Object.fromEntries(Object.entries(by).slice(-MOST_CHECKED_ORDERS)) };
}
/** The batch is delivered: its history goes. */
export function withoutChecks(all: Checks, code: string): Checks { if (!all.by[code]) return all; const by = { ...all.by }; delete by[code]; return { v: all.v, by }; }
/** The last check of this contract, if it was of this very motor: then the page may show its lines after a reload without a press. */
export const lastCheckOf = (all: Checks, code: string, d: MotorDesign): Checked | null => { const q = all.by[code], c = q?.[q.length - 1]; return c && sameMotor(c.d, d) ? c : null; };
/** The best check of a list: most lines met, then most points, then the later one. −1 for none. */
export function bestCheck(list: Checked[]): number { let at = -1; list.forEach((c, i) => { const b = list[at]; if (!b || c.met / c.of > b.met / b.of || (c.met / c.of === b.met / b.of && (c.points ?? -1) >= (b.points ?? -1))) at = i; }); return at; }
/** "5 of 6 lines · 78 points", or "Every line met · 78 points". */
export const sayChecked = (c: Checked) => `${c.met === c.of ? 'Every line met' : `${c.met} of ${c.of} lines`}${c.points === null ? '' : ` · ${c.points.toFixed(1)} points`}`;
/** How long ago, in words that stay true for a while: "just now", "12 min ago", "3 h ago", "2 days ago". */
export function sayAgo(t: number, now: number): string { const m = Math.max(0, Math.round((now - t) / 60_000)); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 48 * 60 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`; }
