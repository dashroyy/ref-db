// The contracts that a player has begun, kept as they were drawn. An order is worked out from its code, and another version of the generator (GENERATOR) works out another one: other lines, another rival, other pay.
// So each open contract stands in the browser's store with its whole order, and a later version lets the player finish it under the lines that it was taken with. Pure: the page reads and writes the text (src/game/kept.ts).
// Nothing of this changes a contract of today: an order of the present version is always worked out, and never read from here.
//
//   openCodes(desk, duels, career)     the codes that count as open: what lies on the desk, and what a duel is about, less what is delivered
//   keepDrawn(text, codes, career, known, more)   the text with these contracts in it, and the codes whose order the page does not have yet
//   earlier(text, career)              the orders of an earlier version that are still open, for the page to put in the place of those of today
import { sameOrder, type Career } from './career.ts';
import { payOf } from './company.ts';
import { readDesign, type Bid, type Extra, type Order } from './contract.ts';
import { readDesk, tidyCode, unstowed, versionOf } from './desk.ts';
import type { Duel } from './duel.ts';
import { BRIEFS, CUSTOMERS, GENERATOR, readCode } from './orders.ts';

/** Where the browser keeps them. It belongs to the company, so the copy of a company carries them (companyfile.ts). */
export const DRAWN_KEY = 'refdb-motor-drawn';
/** So many are kept, at about 1.3 kB each: the bench first, then the others, the last one first. */
export const MOST_DRAWN = 60;
/** `v`: the version that drew it. `pay`: £ for each motor. `more`: £ on top for the design, as agreed with the customer. */
export interface Drawn { v: number; pay: number; more: number; o: Order }

const rec = (v: unknown) => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {}), num = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi, str = (v: unknown, most: number): v is string => typeof v === 'string' && v.length > 0 && v.length <= most;
/** The numbers of an order, each with the range that any order has: only to tell a broken store. */
const SPANS = { od: [10, 2000], qty: [1, 1e6], tCold: [-120, 150], tHot: [-120, 150] /* one contract is fired in the cold only */, impulse: [1, 1e9], areaRatio: [1, 100], burstFactor: [1, 10], tCase: [20, 2000] } as const, EXTRAS: readonly Extra['key'][] = ['length', 'ash', 'burnMin', 'burnMax', 'wear', 'skin', 'thrust', 'boost', 'sustain', 'tail'], SHARES = ['mass', 'cost', 'days', 'reliability'] as const;
/** An order out of anything, or null. An order with a line, a customer or a material that this page does not know is none: it is worked out anew. */
export function readOrder(v: unknown, code: string): Order | null {
  const o = rec(v), at = readCode(code), w = rec(o.weights), r = rec(o.rival), design = readDesign(r.design); if (!at || o.code !== code || o.seed !== at.seed || o.level !== at.level) return null;
  if (!Object.entries(SPANS).every(([k, [lo, hi]]) => num(o[k], lo, hi)) || (o.tRing !== undefined && !num(o.tRing, 20, 2000)) || !SHARES.every((k) => num(w[k], 0, 100)) || !design || !num(r.mass, 0, 1e6) || !num(r.cost, 0, 1e9) || !num(r.days, 0, 1e5) || !num(r.lost, 0, 1)) return null;
  if (typeof o.customer !== 'string' || !Object.hasOwn(CUSTOMERS, o.customer) || typeof o.brief !== 'string' || !Object.hasOwn(BRIEFS, o.brief) || !str(o.title, 200) || !Array.isArray(o.text) || o.text.length > 20 || !o.text.every((t) => str(t, 1000))) return null;
  const extra = Array.isArray(o.extra) ? o.extra.map(rec) : null, why = Object.entries(rec(o.why)); if (!extra || extra.length > EXTRAS.length || !extra.every((e) => EXTRAS.includes(e.key as Extra['key']) && num(e.limit, 0, 1e7)) || why.length > 40 || !why.every(([, t]) => str(t, 1000))) return null;
  const pick = (from: Record<string, unknown>, keys: readonly string[]) => Object.fromEntries(keys.map((k) => [k, from[k]]));
  return { ...pick(o, ['code', 'seed', 'level', 'customer', 'brief', 'title', 'text', ...Object.keys(SPANS)]), ...(o.tRing !== undefined ? { tRing: o.tRing } : {}), ...(num(o.fee, 0, 1e9) ? { fee: o.fee } : {}), ...(why.length ? { why: Object.fromEntries(why) } : {}), extra: extra.map((e) => ({ key: e.key, limit: e.limit })), weights: pick(w, SHARES), rival: { design, ...pick(r, ['mass', 'cost', 'days', 'lost']) } as Bid, ...(o.added === true ? { added: true } : {}), ...(o.noPrint === true ? { noPrint: true } : {}), ...(o.near === true ? { near: true } : {}) } as unknown as Order;
}
const entries = (text: string | null): Record<string, unknown> => { try { return rec(JSON.parse(text ?? 'null')); } catch { return {}; } };
/** One contract out of the store, or null. */
export function readDrawn(v: unknown, code: string): Drawn | null { const q = rec(v), o = readOrder(q.o, code); return o && num(q.pay, 0, 1e9) && num(q.more, 0, 1e7) ? { v: versionOf(q), pay: q.pay, more: q.more, o } : null; }

type Codes = { code: string; jobs: readonly { code: string }[] };
/** What lies on the desk of this tab, and on the one in the store (`text`): another tab can have taken a contract since this tab wrote last, and that one must not go. */
export function onDesks(own: Codes, text: string | null): Codes { let v: unknown = null; try { v = JSON.parse(text ?? 'null'); } catch { /* broken: this tab alone counts */ } const s = readDesk(unstowed(v)); return { code: own.code, jobs: [{ code: s.code }, ...s.jobs, ...own.jobs] }; }
/** Delivered, in the version that it was drawn in: then it is finished. One that was sent back is still open. */
const delivered = (c: Career, code: string, v: number) => c.done.some((r) => sameOrder(r, { code, v }));
/** The contracts that the player has begun and not delivered, the most important first. `version` tells in which version a contract is held. */
export function openCodes(desk: Codes, duels: readonly Pick<Duel, 'code' | 'v' | 'open' | 'gone' | 'role'>[], c: Career, version: (code: string) => number): string[] {
  const all = [desk.code, ...desk.jobs.map((j) => j.code)].filter((code) => !delivered(c, code, version(code))), duel = duels.filter((q) => !q.gone && !q.open && q.role !== 'r' && (q.v === version(q.code) || readCode(q.code)?.level === 0)).map((q) => q.code); // a duel waits for its contract also after the player has delivered
  return [...new Set([...all, ...duel])].slice(0, MOST_DRAWN);
}
/**
 * The store with these contracts, and no others. One that another version has drawn stays as it is: it is the contract that the player took. `known`: the order as this page has it. `missing`: the page has not worked these out yet, and asks for them.
 */
export function keepDrawn(text: string | null, codes: readonly string[], c: Career, known: (code: string) => Order | undefined, more: (o: Order) => number): { text: string; missing: string[] } {
  const was = entries(text), to: Record<string, unknown> = {}, missing: string[] = [];
  for (const code of codes) { const old = Object.hasOwn(was, code) ? was[code] : null, v = old ? versionOf(old) : 0; if (v > GENERATOR || (v && v < GENERATOR && !delivered(c, code, v) && readDrawn(old, code))) { to[code] = old; continue; } const o = known(code); if (o && !o.was) to[code] = { v: GENERATOR, pay: payOf(o), more: more(o), o } satisfies Drawn; else if (!o && v) to[code] = old; else if (!o) missing.push(code); }
  return { text: JSON.stringify(to), missing };
}
/** The open contracts of an earlier version, each with what was agreed for it (`was`). */
export function earlier(text: string | null, c: Career, version = GENERATOR): Order[] {
  return Object.entries(entries(text)).slice(0, 2 * MOST_DRAWN).flatMap(([k, q]) => { const code = tidyCode(k), d = code && code === k && versionOf(q) < version ? readDrawn(q, code) : null; return d && !delivered(c, code, d.v) ? [{ ...d.o, was: { v: d.v, pay: d.pay, more: d.more } }] : []; });
}
