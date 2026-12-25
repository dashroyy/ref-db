// The machine hall that the page Make shows: where each station stands for a motor of this size, which station a choice or a step of the plan belongs to, and how "Play the plan"
// runs through the days in about 40 seconds. No DOM and no three.js. The money that counts up is the bill of the plan (plan.ts), spread over the steps that it is spent in: its sum is
// that bill, and how it is spread is a game value.
import { looksFor, makeOf, type Make, type RouteKey } from './make.ts';
import type { MotorDesign } from './motor.ts';
import { overall } from './outline.ts';

/** The places in the hall. `hall`: all of it from the gate. */
export type StationKey = 'weld' | 'flow' | 'bar' | 'wound' | 'store' | 'pt' | 'rt' | 'ut' | 'proof' | 'bench' | 'gate' | 'hall';
export interface Spot { key: StationKey; x: number; z: number; /** 0: it looks into the aisle along +z, π: along −z. */ turn: number }
export interface HallPlan { x0: number; x1: number; z0: number; z1: number; bay: number; spots: Spot[] }

export const HALL = { z0: -8.8, z1: 10.8, aisle: [-0.7, 3.1], back: -4.9, front: 7.1 } as const;
/** The hall for a motor of this length and diameter, m. The bays follow the longest machine in steps of 3 m, so that small changes of the motor move nothing. */
export function hallFor(length: number, dia: number): HallPlan {
  const need = length + 5.2 + 1.5 * dia, bay = Math.max(9, 3 * Math.ceil(need / 3)), half = 2 * bay + 6, spots: Spot[] = [];
  (['weld', 'flow', 'bar', 'wound'] as const).forEach((key, i) => spots.push({ key, x: (i - 1.5) * bay, z: HALL.back, turn: 0 }));
  (['bench', 'pt', 'rt', 'ut', 'proof'] as const).forEach((key, i) => spots.push({ key, x: (i - 2) * 0.86 * bay, z: HALL.front, turn: Math.PI }));
  spots.push({ key: 'store', x: -half + 2.4, z: 1.6, turn: Math.PI / 2 }, { key: 'gate', x: half - 3.2, z: 1.2, turn: -Math.PI / 2 }); return { x0: -half, x1: half, z0: HALL.z0, z1: HALL.z1, bay, spots };
}
/** The size that the hall is built for: the whole motor. */
export const hallOf = (d: MotorDesign) => hallFor(overall(d).length / 1000, d.caseOd / 1000);

const LOOK_AT: Record<Make['look'], StationKey[]> = { none: [], pt: ['pt'], rt: ['rt'], ut: ['ut'], both: ['rt', 'ut'] };
/** The station of a choice on the left. An inspection that is not wanted has none: then the camera stays where the case is made. */
export function stationOf(what: keyof Make, m: Make): StationKey { return what === 'route' ? m.route : what === 'look' ? LOOK_AT[m.look][0] ?? m.route : what === 'proof' ? (m.proof ? 'proof' : m.route) : m.charge === 'bore' ? 'bench' : m.charge === 'none' ? m.route : 'rt'; }
export { looksFor, makeOf, type RouteKey };
