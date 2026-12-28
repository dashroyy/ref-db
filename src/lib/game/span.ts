// The two ends of the sandbox, where the case is thinner than 80 mm or wider than 400 mm. Between them every range, step and list is the one of the first games, to the last bit.
// Under 80 mm a whole millimetre is too coarse for a port, a wall or an insulation. The rules of contract.ts then work on the same motor ten times as large, and go back: so all that they
// round to is ten times as fine, and a rule that is added for the usual sizes holds for the small ones too. Over 400 mm the steps on the screen get coarser, and larger threads and pins come in.
// The smallest sizes and the steps are game values. This file takes only types from contract.ts, so that contract.ts can start from here.
import type { Field } from './contract.ts';
import type { MotorDesign } from './motor.ts';
import { scaled } from './size.ts';

/** The diameters of the sandbox, mm, and the two ends of the usual ones. */
export const DIAMETERS: [number, number] = [40, 1000], SMALL = 80, LARGE = 400;
const UP = 10, isSmall = (d: MotorDesign) => d.caseOd < SMALL;

/** Rounds what has changed, and only that: 4.66 × 10 is 46.6 again. */
const clean = (was: unknown, is: unknown): unknown => (typeof is === 'number' ? (is === was ? is : +is.toFixed(6)) : Array.isArray(is) ? is.map((v, i) => clean((was as unknown[] | undefined)?.[i], v)) : is && typeof is === 'object' ? Object.fromEntries(Object.entries(is).map(([k, v]) => [k, clean((was as Record<string, unknown> | undefined)?.[k], v)])) : is);
const times = (d: MotorDesign, k: number) => clean(d, scaled(d, k)) as MotorDesign;
/** Is this a motor, or will it be one at this diameter, whose rules work ten times as large? */
export const isFine = (d: MotorDesign, D = d.caseOd) => D < SMALL;
/** A rule of the usual sizes, for a small motor. Bolts and pins have a size of their own, so they come through as they were. */
export function finely(d: MotorDesign, rule: (large: MotorDesign) => MotorDesign): MotorDesign {
  const { pins, bolts, ...rest } = d, e = times(rule(times(rest, UP)), 1 / UP); delete e.pins; delete e.bolts; return { ...e, ...(bolts ? { bolts } : {}), ...(pins && e.joint === 'pins' ? { pins } : {}) };
}
export const large = (d: MotorDesign) => times(d, UP), LARGER = UP;

/** What a typed value is kept to, mm: under 80 mm a tenth of the usual. A wall is made to a hundredth, and pins come in half millimetres. */
export const gridOf = (f: Field, d: MotorDesign) => (!isSmall(d) ? (f.grid ?? f.step) : f.key === 'pins.size' ? 0.5 : !f.scales ? (f.grid ?? f.step) : f.key === 'wall' ? 0.01 : +((f.grid ?? f.step) / UP).toFixed(4));
/** One step of a slider or an arrow key, mm: so that the way from one end of a range to the other has about as many at every size. */
export const stepOf = (f: Field, d: MotorDesign) => (!f.scales && f.key !== 'pins.size' ? f.step : +(f.step * (isSmall(d) ? (f.scales ? 0.2 : 0.5) : d.caseOd <= LARGE ? 1 : d.caseOd < 700 ? 2 : 5)).toFixed(4));
/** The thinnest and narrowest that is made here, mm (game values). They count only under 80 mm, where a size that follows the diameter would come out below them. */
const LEAST: Record<string, number> = { wall: 0.2, insulation: 0.2, endInsulation: 0.2, aftInsulation: 0.2, hotInsulation: 0.2, slotW: 1, stickBore: 1.5, draft: 0.1, 'grooves.width': 1.5, 'mount.sleeve': 0.3, 'mount.gap': 0.2, 'mount.fill': 0.4 };
const MOST: Record<string, number> = { insulation: 5.6, hotInsulation: 5.6, endInsulation: 11.2, aftInsulation: 11.2 }; // as thick as in a case of 80 mm: a small motor needs more for its size, because heat goes in with the square root of the time
export const fineRange = (f: Field, [lo, hi]: [number, number], d: MotorDesign): [number, number] => { const g = gridOf(f, d), a = +(Math.ceil(Math.max(LEAST[f.key] ?? 0, lo / UP) / g - 1e-6) * g).toFixed(4); return [a, Math.max(a, +(Math.floor(Math.max(MOST[f.key] ?? 0, hi / UP) / g + 1e-6) * g).toFixed(4))]; };

/** The threads that suit a flange of this case, out of all: the head has to fit on it. On a large one the smallest would be lost, and there would be hundreds. */
export const threadsFor = (D: number, all: number[]) => (D < SMALL ? all.filter((s) => s <= Math.max(3, 0.075 * D)) : all.filter((s) => s >= Math.max(5, D > LARGE ? 0.012 * D : 0) && s <= Math.max(6, 0.062 * D)));
/** The sizes of a pin, mm, and the most pins, where the case is not of the usual size. `Ri`: its bore, mm. Eight have to find room, 2.5 diameters apart (pinRoom). */
export const pinSpan = (D: number, Ri: number): [number, number] => (D < SMALL ? [2, Math.max(2, Math.floor((2 * Math.PI * Ri) / 10) / 2)] : [Math.ceil(0.0125 * D), Math.min(Math.floor(0.05 * D), Math.floor((2 * Math.PI * Ri) / 20))]);
export const pinsMost = (D: number) => (D > LARGE ? 2 * Math.floor((0.12 * D) / 2) : 48);

/** An amount as the tables write it, with `k` digits after the point. A very small one gets more of them, and one from a thousand on none, with a comma in the thousands. */
export const amount = (v: number, k = 1) => (!Number.isFinite(v) ? '–' : Math.abs(v) >= 999.95 ? Math.round(v).toLocaleString('en-GB') : v.toFixed(v && Math.abs(v) < 0.1 ? k + 2 : Math.abs(v) < 0.95 && v ? k + 1 : k)).replace(/^-/, '−');
