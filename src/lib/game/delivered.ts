// The motors that customers have taken, as they were delivered, for Compare. The career keeps the points of an order and not its motor, so they stand in a list of their own, in this browser only.
import { readDesign } from './contract.ts';
import type { MotorDesign } from './motor.ts';

export const DELIVERED_KEY = 'refdb-motor-delivered';
/** `code`: the order. `total`: the points of the delivery. */
export interface Delivered { code: string; title: string; total: number; d: MotorDesign }
export const MOST_DELIVERED = 24;
/** The list out of the storage of the browser, the newest last. An entry that is broken is left out. */
export function readDelivered(text: string | null): Delivered[] {
  let all: unknown; try { all = JSON.parse(text ?? '[]'); } catch { return []; } if (!Array.isArray(all)) return [];
  return all.flatMap((v: unknown) => { const q = (v ?? {}) as Partial<Delivered>, d = readDesign(q.d); return d && typeof q.code === 'string' && Number.isFinite(q.total) ? [{ code: q.code.slice(0, 12), title: String(q.title ?? '').slice(0, 60), total: q.total!, d }] : []; }).slice(-MOST_DELIVERED);
}
/** With one more. Of two deliveries of one order the better one stays, and of two that are as good the later one. */
export const putDelivered = (list: readonly Delivered[], m: Delivered): Delivered[] => (list.some((q) => q.code === m.code && q.total > m.total) ? [...list] : [...list.filter((q) => q.code !== m.code), m].slice(-MOST_DELIVERED));
/** Those on the list, and for orders that were delivered before there was one the design that still lies on the desk for them: that may have been changed since, and `left` says so. */
export function allDelivered(list: readonly Delivered[], done: readonly { code: string; title: string; total: number }[], desk: readonly { code: string; d: MotorDesign }[]): (Delivered & { left?: true })[] {
  const older = done.flatMap((q) => { const j = desk.find((k) => k.code === q.code); return j && !list.some((k) => k.code === q.code) ? [{ code: q.code, title: q.title, total: q.total, d: j.d, left: true as const }] : []; }); return [...older, ...list];
}
