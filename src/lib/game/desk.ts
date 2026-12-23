// What lies on the player's desk: which order is worked on, the designs for the orders before it, and the first call of each
// order. Pure: the page keeps it with the rest of its state and gives it back to readDesk, which takes anything and never throws.

import { CONTRACT, readDesign, type Call } from './contract.ts';
import { codeFor, readCode } from './orders.ts';
import type { MotorDesign } from './motor.ts';

/** The call of the first firing of an order, what was measured then, and its points, 0 to 100. */
export interface First { call: Call; was: Call; points: number }
export interface Job { code: string; d: MotorDesign }
/** `jobs`: the designs of the other orders, the last one first. `calls`: by the code of the order. */
export interface Desk { code: string; jobs: Job[]; calls: Record<string, First> }
export const MOST_JOBS = 8, MOST_CALLS = 500;

const nums = (v: unknown): Call | null => { const o = v as Record<string, unknown> | null, n = (k: string) => { const q = o && typeof o === 'object' ? o[k] : NaN; return typeof q === 'number' && Number.isFinite(q) && q >= 0 ? q : NaN; }, c = { peak: n('peak'), time: n('time'), impulse: n('impulse') }; return Object.values(c).some(Number.isNaN) ? null : c; };
/** A code in the one way that it is written, or '' if it is none. */
export const tidyCode = (v: unknown) => { const c = typeof v === 'string' ? readCode(v) : null; return c ? codeFor(c.level, c.seed) : ''; };
/** The desk out of what was stored. An older version knew only the demonstration, and kept no code. */
export function readDesk(v: unknown): Desk {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>, desk: Desk = { code: tidyCode(o.code) || CONTRACT.code, jobs: [], calls: {} };
  for (const q of Array.isArray(o.jobs) ? o.jobs.slice(0, 50) : []) { const code = tidyCode(q?.code), d = readDesign(q?.d); if (code && code !== desk.code && d && desk.jobs.length < MOST_JOBS && !desk.jobs.some((j) => j.code === code)) desk.jobs.push({ code, d }); }
  if (o.calls && typeof o.calls === 'object') for (const [k, q] of Object.entries(o.calls as Record<string, Record<string, unknown> | null>).slice(-MOST_CALLS)) { const code = tidyCode(k), call = nums(q?.call), was = nums(q?.was); if (code && call && was) desk.calls[code] = { call, was, points: typeof q!.points === 'number' ? Math.max(0, Math.min(100, q!.points)) || 0 : 0 }; }
  return desk;
}
/** Another order comes on the desk. The design of the one before it (`d`) is put away, and the oldest one goes. `back`: the design that the player had left for the new one. */
export function turnTo(desk: Desk, code: string, d: MotorDesign): { desk: Desk; back: MotorDesign | null } {
  if (code === desk.code) return { desk, back: d }; const back = desk.jobs.find((j) => j.code === code)?.d ?? null;
  return { desk: { ...desk, code, jobs: [{ code: desk.code, d }, ...desk.jobs.filter((j) => j.code !== code && j.code !== desk.code)].slice(0, MOST_JOBS) }, back };
}
/** The first call of an order is kept for good: a second one changes nothing, whatever the design. */
export function lockCall(desk: Desk, code: string, first: First): Desk { return Object.hasOwn(desk.calls, code) ? desk : { ...desk, calls: Object.fromEntries([...Object.entries(desk.calls), [code, first] as const].slice(-MOST_CALLS)) }; }
export const callOf = (desk: Desk, code: string): First | null => (Object.hasOwn(desk.calls, code) ? desk.calls[code] : null);
/** What a player typed in a box of the call: a number, with a point or a comma. 0 stands for an empty box. */
export const readCall = (text: string) => { const v = parseFloat(String(text).trim().replace(',', '.')); return Number.isFinite(v) && v > 0 ? v : 0; };
