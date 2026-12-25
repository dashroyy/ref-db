// The motors that customers have taken, as they were delivered, for Compare. The career keeps the points of an order and not its motor, so they stand in a list of their own, in this browser only.
import { readDesign } from './contract.ts';
import { versionOf } from './desk.ts';
import type { MotorDesign } from './motor.ts';

export const DELIVERED_KEY = 'refdb-motor-delivered';
/** The batch that a motor was delivered in, as the report of the delivery had it: how many motors, £ for one of them, and working days. */
export interface Batch { qty: number; cost: number; days: number }
/** `code`: the order. `total`: the points of the delivery. `made`: its batch. Deliveries from before that was kept have none. `v`: the version of the orders at that time, or none for those from before it was kept. */
export interface Delivered { code: string; title: string; total: number; d: MotorDesign; made?: Batch; v?: number }
const readBatch = (v: unknown): Batch | null => { const q = (v ?? {}) as Partial<Batch>; return [q.qty, q.cost, q.days].every((n) => typeof n === 'number' && Number.isFinite(n) && n > 0) ? { qty: Math.round(q.qty!), cost: q.cost!, days: q.days! } : null; };
export const MOST_DELIVERED = 60;
/** The list out of the storage of the browser, the newest last. An entry that is broken is left out. */
export function readDelivered(text: string | null): Delivered[] {
  let all: unknown; try { all = JSON.parse(text ?? '[]'); } catch { return []; } if (!Array.isArray(all)) return [];
  return all.flatMap((v: unknown) => { const q = (v ?? {}) as Partial<Delivered>, d = readDesign(q.d), made = readBatch(q.made); return d && typeof q.code === 'string' && Number.isFinite(q.total) ? [{ code: q.code.slice(0, 12), title: String(q.title ?? '').slice(0, 60), total: q.total!, d, ...(made ? { made } : {}), ...(versionOf(q) > 1 ? { v: versionOf(q) } : {}) }] : []; }).slice(-MOST_DELIVERED);
}
/** With one more. Of two deliveries of one order the better one stays, and of two that are as good the later one. One from an earlier version of the orders makes way: it was for other lines, or under other rules. */
export const putDelivered = (list: readonly Delivered[], m: Delivered): Delivered[] => (list.some((q) => q.code === m.code && versionOf(q) >= versionOf(m) && q.total > m.total) ? [...list] : [...list.filter((q) => q.code !== m.code), m].slice(-MOST_DELIVERED));
/** One of them for Compare. `left`: the design that still lies on the desk for the order, which may have been changed since. `qty`: how many motors the books say were ordered, for a delivery without `made`. */
export type Taken = Delivered & { left?: true; qty?: number };
/** Those on the list, and for orders that were delivered before there was one the design that still lies on the desk for them. */
export function allDelivered(list: readonly Delivered[], done: readonly { code: string; title: string; total: number; money?: { qty: number } }[], desk: readonly { code: string; d: MotorDesign }[]): Taken[] {
  const books = (code: string) => { const n = done.find((q) => q.code === code)?.money?.qty; return n ? { qty: n } : {}; };
  const older = done.flatMap((q) => { const j = desk.find((k) => k.code === q.code); return j && !list.some((k) => k.code === q.code) ? [{ code: q.code, title: q.title, total: q.total, d: j.d, left: true as const, ...books(q.code) }] : []; }); return [...older, ...list.map((q) => (q.made ? q : { ...q, ...books(q.code) }))];
}
