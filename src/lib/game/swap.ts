// An option put into a motor, and what it is worth there. A fair swap keeps what the option should not be judged by: a port or a propellant is
// compared at the same peak pressure, with another throat, and a case material at the same strength, with another wall. The sizing is that of the
// contract (sizeThroat) and of the shop (wallFor), so there is no second one here.
import { burnBackOf, getField, idOf, review, setField, sizeThroat, twoLevels, type Order, type Review } from './contract.ts';
import { costOf } from './cost.ts';
import { makeOf, setMake, thinnest, wallFor, type Make } from './make.ts';
import { routeWords } from './goback.ts';
import { planOf, termsOf } from './making.ts';
import { massOf } from './mass.ts';
import { fire, portToThroat, strengths, type Firing, type MotorDesign } from './motor.ts';
import { overall } from './outline.ts';
import type { BurnBack } from '../grain.ts';
import type { Choice } from './options.ts';

/** `impulse` kN·s, `peak` MPa, `thrust` (the largest) and `mean` kN, `length` mm, `hold`: the pressure at which the tube or the dome goes, MPa. `port`: port ÷ throat area, Infinity without a port. */
export interface Facts { bb: BurnBack; f: Firing; mass: number; prop: number; cost: number; impulse: number; time: number; peak: number; thrust: number; mean: number; length: number; hold: number; port: number; boost: number; sustain: number }
const kept = <T>(most: number) => { const m = new Map<string, T>(); return (k: string, of: () => T): T => { const v = m.get(k) ?? of(); m.delete(k); m.set(k, v); if (m.size > most) m.delete(m.keys().next().value!); return v; }; };
const facts = kept<Facts>(60), checks = kept<Review>(60), days = kept<number>(60), holds = (d: MotorDesign) => { const s = strengths(d); return Math.min(s.case, s.dome); };
/** What a motor is worth: one firing at 20 °C of a case that holds, its mass, and its price in a batch of 12. `nodes`: as in burnBackOf, 32 while the pointer moves. `tempC`: another temperature of the motor, for a study. */
export const factsOf = (d: MotorDesign, nodes = 96, tempC = 20): Facts => facts(`${nodes}${tempC === 20 ? '' : ` at ${tempC} `}${idOf(d)}`, () => {
  const bb = burnBackOf(d, 240, nodes), f = fire(d, { tempC, holds: true }, bb), m = massOf(d, f.propMass), two = twoLevels(f);
  return { bb, f, mass: m.total, prop: f.propMass, cost: costOf(d, m.parts, f.propMass, 120).total, impulse: f.impulse / 1e3, time: f.action, peak: f.peak, thrust: Math.max(...f.frames.map((q) => q.F)) / 1e3, mean: f.impulse / 1e3 / f.action, length: overall(d).length, hold: holds(d), port: portToThroat(d, bb), boost: two.boost, sustain: two.sustain };
});
/** Working days of a batch. About 30 ms, so only for the option that is looked at. */
export const daysOf = (d: MotorDesign, qty = 120): number => days(qty + idOf(d), () => planOf(d, burnBackOf(d), termsOf(qty)).days);
/** The lines of an order for a motor. */
export const linesFor = (d: MotorDesign, o: Order, nodes = 96): Review => checks(`${nodes} ${o.code} ${o.seed}${idOf(d)}`, () => review(d, burnBackOf(d, 240, nodes), o));

/** The wall with which the tube and the dome hold a pressure, MPa. It is no thinner than the route of the case makes well. */
export function sizeWall(d: MotorDesign, hold: number): MotorDesign {
  let e = d; for (let i = 0, want = hold; i < 4; i++) { e = setField(d, 'wall', Math.max(wallFor(e, 1, want), Math.ceil(thinnest(e, makeOf(e).route) / 0.05 - 1e-6) * 0.05), true); const now = holds(e); if (now >= hold * (1 - 1e-9)) break; want *= (hold / now) * 1.002; } return e; // the dome can be the weaker of the two
}
const n1 = (v: number) => String(+v.toFixed(1)), n2 = (v: number) => String(+v.toFixed(2));
/** Another metal for the case, made as the player wants it if this metal allows that. */
export const withMetal = (d: MotorDesign, c: Choice, v: string, want?: Make) => { const e = c.set(d, v); return want && e !== d && e.make ? setMake(e, want) : e; };
/** An option put into a motor. `fair`: with the same peak pressure or the same strength. `said`: what was sized with it, in words, or null. `way`: how the case is made now, if a metal changes that. `want`: how the player wants it made, where a material has forced another way on it: the next one takes it up again if it can. */
export function swap(d: MotorDesign, c: Choice, v: string, fair = true, nodes = 96, want?: Make): { design: MotorDesign; said: string | null; way: string } {
  if (c.key === 'caseMat') { const r = fit(d, withMetal(d, c, v, want), c, fair, nodes); return { ...r, way: routeWords(d, r.design, want) }; }
  return { ...fit(d, c.set(d, v), c, fair, nodes), way: '' };
}
function fit(d: MotorDesign, e: MotorDesign, c: Choice, fair: boolean, nodes: number): { design: MotorDesign; said: string | null } {
  if (!fair || !c.fit || e === d) return { design: e, said: null };
  if (c.fit === 'strength') { const hold = holds(d), q = sizeWall(e, hold), now = holds(q); return { design: q, said: q.wall === d.wall ? null : `Wall ${n2(d.wall)} to ${n2(q.wall)} mm, ${now < 0.98 * hold ? `the most there is: the case holds ${n1(now)} MPa, not ${n1(hold)}` : now > 1.1 * hold ? 'as thin as this route makes it well' : `so that the case still holds ${n1(hold)} MPa`}.` }; }
  const was = factsOf(d, nodes).peak, q = sizeThroat(e, was, burnBackOf(e, 240, nodes)), now = factsOf(q, nodes).peak;
  return { design: q, said: q.throatD === d.throatD ? null : `Throat ${n1(getField(d, 'throatD'))} to ${n1(q.throatD)} mm, ${Math.abs(now / was - 1) > 0.02 ? `as far as it goes: the peak is ${n1(now)} MPa, not ${n1(was)}` : `for the same peak of ${n1(was)} MPa`}.` };
}
