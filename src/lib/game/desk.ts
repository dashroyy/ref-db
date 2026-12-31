// What lies on the player's desk: which order is worked on, the designs for the orders before it, and the first call of each
// order. Pure: the page keeps it with the rest of its state and gives it back to readDesk, which takes anything and never throws.
// Two tabs share one store, so each brings its desk together with the stored one (joined) before it writes. A page from before the campaign may be one of them: see stowed.

import { CONTRACT, evaluate, readDesign, type Call, type Order } from './contract.ts';
import { MISSIONS, missionAt, missionOf, specialAt } from './missions.ts';
import { BRIEFS, GENERATOR, LEVELS, briefOf, codeFor, demandsIn, orderSteps, readCode, type Level } from './orders.ts';
import type { MotorDesign } from './motor.ts';

/** The call of the first firing of an order, what was measured then, and its points, 0 to 100. `v`: the version of the orders at that time (GENERATOR). The first players had no number: that was version 1. */
export interface First { call: Call; was: Call; points: number; v?: number; /** The first motor had a fault from the shop: these are the numbers of the motor as drawn, and the points are those against them. */ drawn?: Call; /** What the motor as drawn reads at the temperature of that firing. Absent in calls of before: then nothing is said about it. */ plan?: Call; /** What the gauges would have read at 20 °C, where every call starts: for the words that name what the call got wrong (callsaid.ts). An older call has none. */ at20?: Call }
export interface Job { code: string; d: MotorDesign }
/** `jobs`: the designs of the other orders, the last one first. `calls`: by the code of the order. */
export interface Desk { code: string; jobs: Job[]; calls: Record<string, First> }
export const MOST_JOBS = 100, MOST_CALLS = 500;

/** The version that a stored thing was made with: 1 if it carries none. */
export const versionOf = (v: unknown) => { const n = v && typeof v === 'object' ? (v as { v?: unknown }).v : 0; return typeof n === 'number' && Number.isInteger(n) && n > 0 && n < 1e6 ? n : 1; };
const nums = (v: unknown): Call | null => { const o = v as Record<string, unknown> | null, n = (k: string) => { const q = o && typeof o === 'object' ? o[k] : NaN; return typeof q === 'number' && Number.isFinite(q) && q >= 0 ? q : NaN; }, c = { peak: n('peak'), time: n('time'), impulse: n('impulse') }; return Object.values(c).some(Number.isNaN) ? null : c; };
/** A code in the one way that it is written, or '' if it is none. */
export const tidyCode = (v: unknown) => { const c = typeof v === 'string' ? readCode(v) : null; return c ? codeFor(c.level, c.seed) : ''; };
/** The desk out of what was stored. An older version knew only the demonstration, and kept no code. */
export function readDesk(v: unknown): Desk {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>, desk: Desk = { code: tidyCode(o.code) || CONTRACT.code, jobs: [], calls: {} };
  for (const q of Array.isArray(o.jobs) ? o.jobs.slice(0, MOST_JOBS) : []) { const code = tidyCode(q?.code), d = readDesign(q?.d); if (code && code !== desk.code && d && desk.jobs.length < MOST_JOBS && !desk.jobs.some((j) => j.code === code)) desk.jobs.push({ code, d }); }
  if (o.calls && typeof o.calls === 'object') for (const [k, q] of Object.entries(o.calls as Record<string, Record<string, unknown> | null>).slice(-MOST_CALLS)) { const code = tidyCode(k), call = nums(q?.call), was = nums(q?.was); if (code && call && was) desk.calls[code] = { call, was, points: typeof q!.points === 'number' ? Math.max(0, Math.min(100, q!.points)) || 0 : 0, ...(versionOf(q) > 1 ? { v: versionOf(q) } : {}), ...(nums(q!.drawn) ? { drawn: nums(q!.drawn)! } : {}), ...(nums(q!.plan) ? { plan: nums(q!.plan)! } : {}), ...(nums(q!.at20) ? { at20: nums(q!.at20)! } : {}) }; }
  return desk;
}
/** Was this store written with an earlier version of the orders? The designs in it all load, but the lines, and the rivals are new. The page says so once (AGAIN), and writes `v: GENERATOR` with its state from then on. */
export const isOld = (v: unknown) => { const s = v && typeof v === 'object' ? (v as Record<string, unknown>) : null; return !!s && versionOf(s) < GENERATOR && (!!readDesign(s.contract) || readDesk(s).jobs.length > 0); };
export const AGAIN = { head: 'The contracts have been drawn up again.', text: 'Your designs are all here, and your medals stay. But the lines, the rivals and their bids are new. The throat of the nozzle now waits until it is hot before it wears, so most motors peak at a pressure a few per cent higher than before. Motors of one batch now differ in how hot their case gets, so a design close to its heat limit loses some of them. So check each design again. Some new contracts ask for the first motors of a new design, and each drawn one tells you whether its case may be 3D-printed.' };
/**
 * The desk of this tab together with what the store holds now (`v`), which another tab may have written. This tab can have older copies of all but the order on its desk, so for every other order the stored design
 * counts, and so does every stored call, unless it is one of an earlier version of the orders. `back`: the design that the store has for the order on this desk, on the other desk or put away there. It is the newer one as long as this tab has not changed its own.
 */
export function joined(desk: Desk, v: unknown): { desk: Desk; back: MotorDesign | null } {
  const s = readDesk(v), d = v && typeof v === 'object' ? readDesign((v as Record<string, unknown>).contract) : null, stored = [...(d ? [{ code: s.code, d }] : []), ...s.jobs], others = [...stored, ...desk.jobs.filter((j) => !stored.some((q) => q.code === j.code))].filter((j) => j.code !== desk.code);
  return { desk: { code: desk.code, jobs: others.slice(0, MOST_JOBS), calls: Object.fromEntries(Object.entries({ ...desk.calls, ...Object.fromEntries(Object.entries(s.calls).filter(([k, q]) => !Object.hasOwn(desk.calls, k) || versionOf(q) >= versionOf(desk.calls[k]))) }).slice(-MOST_CALLS)) }, back: stored.find((j) => j.code === desk.code)?.d ?? null };
}
/**
 * The desk as it goes into the store, with the design of its order. A page from before the campaign knows no code such as c-3, and would take the design for a mission as one for the demonstration. So while
 * a mission is on the desk, the last other order stands where such a page looks. `on` names the mission, and its design lies with the others.
 */
export function stowed(desk: Desk, d: MotorDesign | null): Record<string, unknown> {
  if (!d || !missionOf(desk.code)) return { contract: d, ...desk }; const last = desk.jobs.find((j) => !missionOf(j.code));
  return { contract: last?.d ?? null, code: last?.code ?? CONTRACT.code, jobs: [{ code: desk.code, d }, ...desk.jobs.filter((j) => j !== last)], calls: desk.calls, on: desk.code };
}
/** What was stored, with the mission back on the desk. Without `on`, or if its design has gone, it stays as it is: then an older page wrote last. */
export function unstowed(v: unknown): unknown {
  const s = v as Record<string, unknown> | null, jobs = s && typeof s === 'object' && Array.isArray(s.jobs) ? (s.jobs as (Partial<Job> | null)[]) : [], on = s && typeof s === 'object' && typeof s.on === 'string' && missionOf(s.on) ? jobs.find((j) => j?.code === s.on) : null; if (!s || !on) return v;
  const { on: _, ...rest } = s; return { ...rest, code: on.code, contract: on.d, jobs: [...(s.contract ? [{ code: s.code, d: s.contract }] : []), ...jobs.filter((j) => j !== on)] };
}
/** Another order comes on the desk. The design of the one before it (`d`) is put away, and the oldest one goes. `back`: the design that the player had left for the new one. */
export function turnTo(desk: Desk, code: string, d: MotorDesign): { desk: Desk; back: MotorDesign | null } {
  if (code === desk.code) return { desk, back: d }; const back = desk.jobs.find((j) => j.code === code)?.d ?? null;
  return { desk: { ...desk, code, jobs: [{ code: desk.code, d }, ...desk.jobs.filter((j) => j.code !== code && j.code !== desk.code)].slice(0, MOST_JOBS) }, back };
}
/** The first call of an order is kept for good: a second one changes nothing, whatever the design. A call that was made for an earlier version of the order was for another motor, so it makes way. */
export function lockCall(desk: Desk, code: string, first: First): Desk { return callOf(desk, code) ? desk : { ...desk, calls: Object.fromEntries([...Object.entries(desk.calls).filter(([k]) => k !== code), [code, { ...first, v: GENERATOR }] as const].slice(-MOST_CALLS)) }; }
/** The demonstration and the campaign are written by hand, and have been the same contracts since this version. */
const BY_HAND = 4;
/** The locked call of an order as it is now. */
export const callOf = (desk: Desk, code: string): First | null => (Object.hasOwn(desk.calls, code) && (versionOf(desk.calls[code]) === GENERATOR || (readCode(code)?.level === 0 && versionOf(desk.calls[code]) >= BY_HAND)) ? desk.calls[code] : null);
/** What a player typed in a box of the call: a number or a sum, with a point or a comma, and its unit if they like. 0 stands for an empty box and for anything else. */
export const readCall = (text: string) => { const v = evaluate(String(text).trim().replace(/\s*(mpa|kn\s*[·*.]?\s*s|s)\.?$/i, '').replace(/,/g, '.')); return Number.isFinite(v) && v > 0 ? v : 0; }; // here a comma is always a decimal point: no number of a call is in the thousands with three more digits after it

// ---- the call while it is written ----
/** Where the page keeps what stands in the three boxes of a call that is not locked yet. It is kept for the visit (sessionStorage): a reload does not empty the boxes, and the next visit starts with empty ones. */
export const CALLING_KEY = 'refdb-motor-calling', MOST_CALLING = 12;
type Calling = Record<string, string[]>;
const calling = (text: string | null): Calling => { try { const v: unknown = JSON.parse(text ?? 'null'), out: Calling = {}; if (!v || typeof v !== 'object' || Array.isArray(v)) return {}; for (const [code, t] of Object.entries(v).slice(-MOST_CALLING)) if (Array.isArray(t) && t.length === 3 && t.every((q) => typeof q === 'string' && q.length <= 24) && t.some(Boolean)) out[code] = t as string[]; return out; } catch { return {}; } };
/** What was typed for this order, box by box as it stood there, or null. Takes anything and never throws. */
export const callingOf = (text: string | null, code: string): string[] | null => { const all = calling(text); return Object.hasOwn(all, code) ? all[code] : null; };
/** The note with these three boxes for this order. Empty boxes, or `null` once the call is locked, take the order out of it. The order that was typed in last stands last, and the oldest ones go. */
export function keepCalling(text: string | null, code: string, boxes: string[] | null): string { const all = calling(text); delete all[code]; const t = (boxes ?? []).slice(0, 3).map((q) => String(q).trim().slice(0, 24)); if (t.length === 3 && t.some(Boolean)) all[code] = t; return JSON.stringify(Object.fromEntries(Object.entries(all).slice(-MOST_CALLING))); }

// ---- the order on the desk, again ----
/**
 * An order, and the number of the draw that made it. Most of the time goes into draws that give nothing, so a page that knows the number (`from`) makes only that draw again. If it gives nothing now, all of them are
 * made from the first one, as for everyone else.
 */
export function drawOrder(level: Level, seed: number, from = 1): { o: Order; n: number } {
  let steps = orderSteps(level, seed, from), n = from;
  for (;;) { const s = steps.next(); if (s.done) return { o: s.value, n }; if (from > 1 && s.value === from) { from = n = 1; steps = orderSteps(level, seed); } else n = s.value + 1; }
}
/** The number of a draw out of what was stored, or 1. With another `version` of the generator it may lead to another order than everyone else has, so it does not count. */
export function readDraw(v: unknown, version = GENERATOR): number { const q = v as { v?: unknown; n?: unknown } | null, n = q && typeof q === 'object' && version && q.v === version ? q.n : 1; return typeof n === 'number' && Number.isInteger(n) && n > 1 && n < 1e4 ? n : 1; }
/** How many special demands an order has. The code tells it, before the order is made: those that belong to its kind, and one more for each level above the first, up to four. */
export const demandsOf = (level: Level, seed: number) => (level ? demandsIn(level, BRIEFS[briefOf(level, seed)]) : ((missionAt(seed) ?? specialAt(seed))?.order.extra.length ?? 0));
/** What the board says of a level: how tight the limits are, and the count of the extra demands. */
export const aboutOf = (level: Level, seed: number) => { const n = demandsOf(level, seed), m = level ? null : missionAt(seed), of = m ? `Campaign, contract ${m.n} of ${MISSIONS.length}` : ((level ? null : specialAt(seed))?.about ?? LEVELS[level].about); return `${of}${n ? `. ${['No', 'One', 'Two', 'Three', 'Four'][n]} extra demand${n > 1 ? 's' : ''}` : ''}.`; };
