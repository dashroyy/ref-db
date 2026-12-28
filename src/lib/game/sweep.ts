// The motor over temperature: the same design fired from the coldest to the hottest temperature that its order asks for, what limits it on the way, and what sets the spread.
// The values are those of the Results page and of the lines of an order. Pure, and one firing at a time (5 to 20 ms), so that a page can work it out in small steps.
//
//   tempsOf(order)              the temperatures: every 5 K, with both ends and +20 °C
//   beforeCall(order, T)       the two days that a design needs, with what stays shut on them until the first firing of the order is called
//   stepAt(d, bb, tempC)        one firing
//   limitsOf(d, bb, order)      what the order says about peak pressure, action time and impulse. Not for eyes that may not see the margins yet
//   spreadOf(d, steps)          the sensitivity of the propellant, what the firings show, and the sentence for the head of the page
import type { BurnBack } from '../grain.ts';
import { degrees, maxExpected, type Order } from './contract.ts';
import { T_REF, fire, propOf, type MotorDesign } from './motor.ts';
import { action } from './results.ts';

export type Quantity = 'peak' | 'thrust' | 'time' | 'impulse';
/** One firing. After a burst there is only the pressure that the case came to; the rest is NaN. */
export interface Step extends Record<Quantity, number> { tempC: number; burst: boolean }
export const QUANTITIES: { key: Quantity; name: string; unit: string }[] = [{ key: 'peak', name: 'Peak pressure', unit: 'MPa' }, { key: 'thrust', name: 'Mean thrust', unit: 'kN' }, { key: 'time', name: 'Action time', unit: 's' }, { key: 'impulse', name: 'Total impulse', unit: 'kN·s' }];
/** The digits after the point for a column with values about as large as `v`: fine enough to show the change from one step to the next. */
export const digitsFor = (v: number) => (!(v > 0) || v >= 1000 ? 0 : v < 1 ? 3 : v < 100 ? 2 : 1);

/** Every 5 K, with both ends and +20 °C. A step that would come within 3 K of an end is left out. */
export function tempsOf(o: Pick<Order, 'tCold' | 'tHot'>): number[] {
  const out = new Set([o.tCold, o.tHot, ...(o.tCold < T_REF && o.tHot > T_REF ? [T_REF] : [])]); for (let t = Math.ceil(o.tCold / 5) * 5; t < o.tHot; t += 5) if (t - o.tCold >= 3 && o.tHot - t >= 3) out.add(t); return [...out].sort((a, b) => a - b);
}
/**
 * Until the first firing of an order, at `T`, is called, only its coldest and its hottest day are open: the design is sized by them, and the days between would answer the call. If the firing is at one of
 * the two, or within 3 K of it, what the design does not need stays shut there as well. The peak and the impulse do not: the results and the lines of the order show them.
 */
export const beforeCall = (o: Pick<Order, 'tCold' | 'tHot'>, T: number): { tempC: number; shut: Quantity[] }[] => [o.tCold, o.tHot].map((tempC) => ({ tempC, shut: Math.abs(tempC - T) <= 3 ? ['thrust', 'time'] : [] }));
export function stepAt(d: MotorDesign, bb: BurnBack, tempC: number): Step {
  const f = fire(d, { tempC }, bb); if (f.burst) return { tempC, burst: true, peak: f.peak, thrust: NaN, time: NaN, impulse: NaN }; const a = action(f); return { tempC, burst: false, peak: f.peak, thrust: a.F / 1e3, time: a.time, impulse: f.impulse / 1e3 };
}

/** `at`: the one temperature that the line of the order is about, or null for all of them. `name`: what stands on its line, with the value in place of `#`. */
export interface Limit { key: Quantity; v: number; side: 'most' | 'least'; at: number | null; name: string; say: string }
/** For the sandbox, which has no order: the pressure at which the motor bursts. */
export function burstLine(d: MotorDesign, bb: BurnBack, o: Order): Limit { const v = fire(d, { tempC: o.tHot, holds: true }, bb).burstPressure; return { key: 'peak', v, side: 'most', at: null, name: 'The motor bursts at #', say: `The weakest part gives way at ${v.toFixed(1)} MPa. In a contract its own limits stand here.` }; }
export function limitsOf(d: MotorDesign, bb: BurnBack, o: Order): Limit[] {
  const hot = fire(d, { tempC: o.tHot, holds: true }, bb), up = maxExpected(d, hot).p / hot.peak, out: Limit[] = [{ key: 'peak', v: hot.burstPressure / (o.burstFactor * up), side: 'most', at: null, name: 'At most # for the burst factor', say: `The motor bursts at ${hot.burstPressure.toFixed(1)} MPa. That, divided by the burst factor of ${o.burstFactor.toFixed(2)} and by ${up.toFixed(3)} for the scatter between motors, is the highest peak that the contract allows.` }];
  out.push({ key: 'impulse', v: o.impulse / 1e3, side: 'least', at: null, name: 'At least # for the contract', say: `The contract asks for ${o.impulse / 1e3} kN·s, cold and hot.` });
  for (const e of o.extra) if (e.key === 'burnMin' || e.key === 'burnMax') out.push({ key: 'time', v: e.limit, side: e.key === 'burnMin' ? 'least' : 'most', at: T_REF, name: `At ${e.key === 'burnMin' ? 'least' : 'most'} # at ${degrees(T_REF)}`, say: `The contract asks for an action time of ${e.key === 'burnMin' ? 'at least' : 'at most'} ${e.limit} s, at ${degrees(T_REF)}.` });
  return out;
}
/** Does a firing keep to a limit? A limit for one temperature says nothing about the others. */
export const keeps = (s: Step, l: Limit) => (l.at !== null && l.at !== s.tempC ? true : s.burst ? l.key !== 'peak' && l.key !== 'impulse' : l.side === 'most' ? s[l.key] <= l.v : s[l.key] >= l.v);

export interface Spread {
  sigma: number; n: number; pi: number; // 1/K: the change of the burn rate at one pressure, and what the exponent makes of it, σp ÷ (1 − n)
  seen: number; // 1/K: the change of the peak that the firings show, or NaN
  share: Record<Quantity, number>; // the hottest ÷ the coldest, less 1, or NaN
  words: string; bursts: string;
}
const pc = (v: number, k = 0) => `${(100 * Math.abs(v)).toFixed(k)}%`;
export function spreadOf(d: MotorDesign, steps: Step[]): Spread {
  const p = propOf(d), pi = p.sigmaP / (1 - p.n), a = steps[0], b = steps[steps.length - 1], of = (k: Quantity) => (a.burst || b.burst ? NaN : b[k] / a[k] - 1), share = { peak: of('peak'), thrust: of('thrust'), time: of('time'), impulse: of('impulse') }, lost = steps.filter((s) => s.burst), whole = lost.length === steps.length;
  const cause = `The propellant sets the spread: its burn rate rises by ${pc(p.sigmaP, 2)} for each K, and with a pressure exponent of ${p.n.toFixed(2)} the pressure rises by ${pc(pi, 2)}`, from = degrees(a.tempC), to = degrees(b.tempC);
  return {
    sigma: p.sigmaP, n: p.n, pi, seen: Math.log(1 + share.peak) / (b.tempC - a.tempC), share, words: Number.isFinite(share.peak) ? `${cause}, so the peak is ${pc(share.peak)} ${share.peak < 0 ? 'lower' : 'higher'} at ${to} than at ${from}.` : `${cause}.`,
    bursts: !lost.length ? '' : whole ? 'The motor bursts at every temperature of this range.' : lost.every((s, i) => s === steps[steps.length - lost.length + i]) ? `The motor bursts from ${degrees(lost[0].tempC)} up.` : lost.every((s, i) => s === steps[i]) ? `The motor bursts up to ${degrees(lost[lost.length - 1].tempC)}.` : `The motor bursts at ${lost.map((s) => degrees(s.tempC)).join(', ')}.`,
  };
}
/** What each of them does, and why. The formulas are those of the site's page on propellants. */
export const WHY: Record<Quantity, string> = {
  peak: 'Follows the burn rate, to the power 1 ÷ (1 − n).', thrust: 'Goes with the pressure: F = C_F · p · A_t.', time: 'The same web burns faster, so it is over sooner.', impulse: 'Changes little, because the same charge burns.',
};
/** The range of the four charts, as shares of the value at +20 °C. It is the same for all of them, so that the slopes can be compared. A limit counts if it is not far away. */
export function viewOf(steps: Step[], limits: Limit[], far = 0.45): { base: Record<Quantity, number>; lo: number; hi: number } {
  const base = {} as Record<Quantity, number>; let lo = 0, hi = 0; for (const { key } of QUANTITIES) {
    const v = steps.filter((s) => Number.isFinite(s[key])), near = v.reduce((p, q) => (Math.abs(q.tempC - T_REF) < Math.abs(p.tempC - T_REF) ? q : p), v[0]); base[key] = near ? near[key] : NaN; if (!near || !(near[key] > 0)) continue;
    for (const x of [...v.map((s) => s[key] / near[key] - 1), ...limits.filter((l) => l.key === key).map((l) => l.v / near[key] - 1).filter((q) => Math.abs(q) <= far)]) { lo = Math.min(lo, x); hi = Math.max(hi, x); }
  }
  const room = Math.max(0.02, 0.1 * (hi - lo)); return { base, lo: lo - room, hi: hi + room };
}
