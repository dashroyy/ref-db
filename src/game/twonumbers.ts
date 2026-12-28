// Where one quantity has two honest numbers, the page says at both of them which one it is:
//   the heat of the case   in a firing at 20 °C, like the rest of the summary, and on the hottest day, which the order asks about
//   peak, time, impulse    as the design works them out, and as the gauges of the stand read them. The chamber has to fill and to empty, so
//                          the gauges miss the sharp top of a start (record.ts). A call is scored on the gauges, an order on the design.
import { degrees } from '../lib/game/contract.ts';
import type { Report } from '../lib/game/record.ts';
import type { Bond } from '../lib/game/heat.ts';
import { amount } from '../lib/game/span.ts';

/** A temperature beside its limit, with one more digit where rounding would hide on which side it lies: 180.3 °C against 180 °C, as in the line of the check. */
const beside = (v: number, limit: number) => { let n = 0; while (n < 3 && +v.toFixed(n) > limit !== v > limit) n++; return v.toFixed(n); };
/** The rows of the insulation. `hot`: the case on the hottest day, °C, or null if the player has not checked the design. */
export const heatPairs = (at20: Pick<Bond, 'tube' | 'ends'>, hot: number | null, tHot: number, limit: number): [string, string][] => [
  ['Behind the charge, fired at 20 °C', `${at20.tube.peak.toFixed(0)} °C`], ['At the ends, fired at 20 °C', `${at20.ends.peak.toFixed(0)} °C`],
  ['Hottest, on the hottest day', hot === null ? 'not checked' : `${beside(hot, limit)} °C at ${degrees(tHot)}`], ['Limit, on the hottest day', `${limit} °C`]];

/** Why the gauge reads less, for the line under the boxes of the call. Nothing if the two look the same. */
export const lowerSay = (design: number, gauge: number): string => (design.toFixed(1) === gauge.toFixed(1) ? '' : `The design says ${design.toFixed(1)} MPa for the peak: the gauge reads ${gauge < design ? 'less' : 'more'}, because the chamber takes a moment to fill. `);

/** In the summary over the range, before a firing: beside each number of the design what the gauges should read. At the bench the changes come back. */
export function besideGauges(dl: Element, q: Report | null) {
  const said: Record<string, string> = q ? { 'Impulse': amount(q.impulse.v), 'Peak pressure': q.peak.v.toFixed(1), 'Action time': q.action.v.toFixed(1) } : {};
  for (const row of dl.children) { const ch = row.lastElementChild as HTMLElement, name = (row.querySelector('.t') ?? row.firstElementChild!).textContent!; if (q) { ch.dataset.was ??= ch.textContent!; ch.textContent = said[name] ? `gauge ${said[name]}` : ''; } else if (ch.dataset.was !== undefined) { ch.textContent = ch.dataset.was; delete ch.dataset.was; } }
}

/** Under the figures of one motor of the batch: which numbers those are, and what the gauges read. `first`: that was the firing that the call was scored on. */
/** `earlier`: this is the first motor, but the call was scored on that of an earlier design. */
export interface Read { q: Report; first: boolean; earlier?: boolean }
export const gaugeLine = (r: Read | null): string => `These are the numbers inside the motor, and the contract is judged by them.${r ? ` ${r.first ? 'This is the motor that you fired first. The' : 'The'} gauges of the stand read ${r.q.peak.v.toFixed(1)} MPa, ${r.q.impulse.v.toFixed(1)} kN·s and ${r.q.action.v.toFixed(2)} s: they miss the sharp top of a start, and are good to 1%.${r.earlier ? ' Your call was scored on an earlier firing of this contract, with another design, so its numbers are not these.' : ''}` : ''}`;
