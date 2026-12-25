// The words for a charge that stands free in the gas: a rod in a tube, or a bundle of sticks. What its grid leaves open, what to watch, and what to do about it. No DOM.
import { freeAt } from '../grain.ts';
import type { MotorDesign } from './motor.ts';
import { isLoose } from './free.ts';
import { openOf } from './grid.ts';

const cm2 = (mm2: number) => `${(mm2 / 100).toFixed(mm2 < 1e3 ? 1 : 0)} cm²`, kg = (v: number) => `${v.toFixed(v < 10 ? 2 : 1)} kg`;
/** What stands free: 'the rod', 'the stick' or 'the 7 sticks'. */
export const looseName = (d: MotorDesign) => (d.port.kind === 'sticks' ? (d.port.sticks > 1 ? `the ${d.port.sticks} sticks` : 'the stick') : 'the rod');
/** Below this open area ÷ throat area the grid begins to be the tightest place before the nozzle. A game value: the review asks the same of a port. */
export const OPEN_LEAST = 1.2;
/** The support grid in the panel of a part: its name, the topic page, and its results. */
export function gridPart(d: MotorDesign, mass: number): { name: string; page: string; rows: [string, string][] } {
  const o = openOf(d); return { name: 'Support grid', page: 'motor/propellant-grain', rows: !o ? [] : [['Holds', looseName(d)], ['Port at ignition', cm2(o.port)], ['Left open by the grid', cm2(o.open)], ['Open ÷ throat area', o.ratio.toFixed(2)], ['Mass', kg(mass)], ['Status', 'Game values, not checked']] };
}
/** How thick the propellant of a free body is, mm: what burns there before it is gone. */
export const freeWeb = (d: MotorDesign) => (isLoose(d) ? freeAt(d.port, 0).web : 0);
