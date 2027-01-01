// The motors on their way to the weekly table. A delivered motor goes on this list in the player's browser before it is sent, and leaves it when the service has taken it or has said that it never will (NEVER in league.ts).
// So nothing is lost while the player has not joined yet, the service is down or older than the page, the clock of the computer is ahead, or the table does not take the name of the company.
//
//   readWaiting(v)   the list out of what was stored
//   put(list, m)     with another motor. Of two for one contract the better one stays
//   drop(list, m)    without this very motor
//   pause(n)         how long to wait before the next try, after n tries that failed
import type { MotorDesign } from './motor.ts';

/** `v`: the GENERATOR that drew its order. `points`: what the page worked out, only to tell the better of two motors; the service never sees it. The first pages of the table kept no points. */
export interface Waiting { code: string; v: number; points?: number; design: MotorDesign }
/** Two weeks of contracts. The motors of this week are the last ones on the list, so they are never the ones that have to go. */
export const ROOM = 14;
export const readWaiting = (v: unknown): Waiting[] => (Array.isArray(v) ? v : []).filter((w) => w && typeof w === 'object' && typeof w.code === 'string' && w.design && typeof w.design === 'object').slice(-ROOM);
/** A motor without points stays beside the other one, because nobody here can say which is better. */
export function put(list: readonly Waiting[], m: Waiting): Waiting[] { const same = (w: Waiting) => w.code === m.code && w.v === m.v; return list.some((w) => same(w) && w.points! >= m.points!) ? [...list] : [...list.filter((w) => !same(w) || !(w.points! < m.points!)), m].slice(-ROOM); }
/** Another tab may have put a better one in its place, and that one stays. */
export const drop = (list: readonly Waiting[], m: Waiting): Waiting[] => { const text = JSON.stringify(m); return list.filter((w) => JSON.stringify(w) !== text); };
/** The wait before the next try, ms, after `n` tries that failed: about 1, 2, 4, 8, 16 and then 30 minutes, each half as long or half as long again by chance. So the pages that all lost the service at one moment do not all come back at one moment, and a service with too much to do is asked less and less. */
export const pause = (n: number, chance = Math.random()) => 6e4 * Math.min(30, 2 ** Math.max(0, n - 1)) * (0.5 + chance);
