// The offers on the board: four contracts to choose from, which stay until one of them is delivered or the day ends. Before January 2027 "Other offers" dealt again as often as it was pressed, free,
// so the offers were no choice: whoever wanted money pressed it until a large easy batch came. Now a deal is something to take or to leave. Pure: the page keeps the text under OFFERS_KEY.
//
//   readDealt(text, day)        what was stored: {seed, day, again}, or the number alone that earlier pages stored (it reads as dealt today, with the free deal still there)
//   dealtNow(dealt, day, gone)  the offers for now: new ones by themselves on another day (UTC), and when one of them was delivered (`gone`)
//   mayDeal, dealAgain          the one free deal of a day: for whoever likes none of the four
//   dealSays                    the rule in one line, for the board
// Nothing is locked by it: the contract of the day, the campaign, the special contracts and any contract by its code stay open.

export const OFFERS_KEY = 'refdb-motor-offers';
/** How often a day other offers may be asked for. */
export const FREE = 1;
/** `seed`: of offersOf and expertOf (orders.ts). `day`: the UTC date on which they were dealt. `again`: how often other offers were asked for on that day. */
export interface Dealt { seed: number; day: string; again: number }
const seedOf = (dice: () => number) => 1 + Math.floor(dice() * (2 ** 31 - 2)), okSeed = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n > 0 && n < 2 ** 31, isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v);
/** What was stored, for today. It takes anything and never throws: without a seed that can be read, a new deal. */
export function readDealt(text: string | null | undefined, day: string, dice: () => number = Math.random): Dealt {
  let v: unknown = null; try { v = JSON.parse(text ?? ''); } catch { v = null; } if (okSeed(v)) return { seed: v, day, again: 0 }; // the number of an earlier page: its offers stay, as if dealt today
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>, again = typeof o.again === 'number' && Number.isInteger(o.again) && o.again >= 0 ? Math.min(99, o.again) : 0;
  return okSeed(o.seed) && isDay(o.day) ? { seed: o.seed, day: o.day, again } : { seed: seedOf(dice), day, again: 0 };
}
export const dealtText = (d: Dealt) => JSON.stringify({ seed: d.seed, day: d.day, again: d.again });
/** The offers for now, and why they are new: another day has begun, or one of them was delivered. '' while they stay. A day that lies before the stored one (a clock set back) deals nothing. */
export function dealtNow(d: Dealt, day: string, gone: boolean, dice: () => number = Math.random): { d: Dealt; why: 'day' | 'delivered' | '' } {
  if (day > d.day) return { d: { seed: seedOf(dice), day, again: 0 }, why: 'day' }; if (gone) return { d: { seed: seedOf(dice), day: d.day, again: d.again }, why: 'delivered' }; return { d, why: '' };
}
/** May other offers be asked for now? */
export const mayDeal = (d: Dealt, day: string) => d.day !== day || d.again < FREE;
/** Other offers, on request. Null when the deals of the day are used up. */
export const dealAgain = (d: Dealt, day: string, dice: () => number = Math.random): Dealt | null => (mayDeal(d, day) ? { seed: seedOf(dice), day, again: (d.day === day ? d.again : 0) + 1 } : null);
/** The rule, as the board says it under its heading. */
export const dealSays = (d: Dealt, day: string) => (mayDeal(d, day) ? 'Four to choose from. New ones come when you deliver one of them, and each day at 00:00 UTC. Once a day you may ask for others.' : 'Four to choose from. New ones come when you deliver one of them, and tomorrow at 00:00 UTC.');
