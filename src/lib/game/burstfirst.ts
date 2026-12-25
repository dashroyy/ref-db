// A motor that bursts cuts other lines of its check short: the impulse stops with the burst, and "Total impulse 0.0 kN·s" is then no fault of the charge. So the line on the burst stands first and says so, and
// a line that would be met if the motor held names nothing to change. No page in here, so that the tests can hold the words and the rule.
//
//   burstOf(d, bb, order, review)   the firings of a check in which the motor bursts, and the missed lines that follow from it. Null: it holds
//   burstIn(review)                 the same for a check that has been looked at already
//   burstFirst(lines, burst)        the lines in the order in which to read them
//   missedOf(d, bb, order, review)  the missed lines alone, in that order
import type { BurnBack } from '../grain.ts';
import { T_REF, fire, type MotorDesign } from './motor.ts';
import { degrees, weakJet, type Check, type Order, type Review } from './contract.ts';

/** `says`: under the line on the burst. `only`: the lines that are missed only because of the burst. `also`: those that it cuts short, but that would be missed without it too. */
export interface Burst { says: string; only: string[]; also: string[] }
export const ONLY = 'The burst cuts this short. If the motor held, the line would be met.', ALSO = 'The burst cuts this short. But the line would be missed even if the motor held.';

const known = new WeakMap<Review, Burst | null>(), and = (all: string[]) => (all.length < 2 ? all.join('') : `${all.slice(0, -1).join(', ')} and ${all[all.length - 1]}`);
export function burstOf(d: MotorDesign, bb: BurnBack, o: Pick<Order, 'tCold' | 'tHot'>, r: Review): Burst | null {
  const old = known.get(r); if (old !== undefined) return old; const put = (b: Burst | null) => { known.set(r, b); return b; };
  const at = ([[o.tCold, r.cold], [T_REF, r.nominal], [o.tHot, r.hot]] as const).filter(([, f]) => f.burst); if (!at.length) return put(null);
  // the other lines are worked out as if the motor held; these three are read from the firing as it ended
  const held = (tempC: number) => fire(d, { tempC, holds: true }, bb), cold = held(o.tCold), hot = held(o.tHot), is: Record<string, () => number> = { impulse: () => Math.min(cold.impulse, hot.impulse) / 1e3, area: () => held(T_REF).areaRatio, nozzle: () => weakJet(d, cold, bb).ratio };
  const only: string[] = [], also: string[] = [], cut: Check[] = []; for (const c of r.checks) { if (c.pass || !is[c.key]) continue; const v = is[c.key](); if (Math.abs(v - c.is) < 1e-9) continue; const met = c.better === 'more' ? v >= c.need : v <= c.need; (met ? only : also).push(c.key); if (met) cut.push(c); }
  const names = and(cut.map((c) => `“${c.label}”`)), one = cut.length === 1, rest = r.checks.some((c) => !c.pass && c.key !== 'burst' && !only.includes(c.key));
  return put({ only, also, says: `The motor bursts ${at.length > 2 ? 'at every temperature of this check' : `when it is fired at ${and(at.map(([t]) => degrees(t)))}`}. Put this right first${cut.length ? `: ${names} ${one ? 'is' : 'are'} missed only because of it` : ''}.${rest ? ' The other lines are worked out as if it held.' : ''}` });
}
/** What was found for a check that has been looked at already. */
export const burstIn = (r: Review | null) => (r && known.get(r)) || null;
export const burstFirst = <T extends { key: string }>(lines: T[], b: Burst | null): T[] => (b ? [...lines.filter((l) => l.key === 'burst'), ...lines.filter((l) => l.key !== 'burst')] : lines);
export const missedOf = (d: MotorDesign, bb: BurnBack, o: Pick<Order, 'tCold' | 'tHot'>, r: Review): Check[] => burstFirst(r.checks.filter((c) => !c.pass), burstOf(d, bb, o, r));
