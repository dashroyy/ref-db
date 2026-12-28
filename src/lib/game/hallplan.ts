// The machine hall that the page Make shows: where each station stands for a motor of this size, and which station a choice belongs to. "Play the plan" is a
// film of its own (film.ts). No DOM and no three.js. The money that counts up is the bill of the plan (plan.ts), spread over the steps that it is spent in: its sum is
// that bill, and how it is spread is a game value.
import { looksFor, makeOf, type Make, type RouteKey } from './make.ts';
import type { MotorDesign } from './motor.ts';
import { overall } from './outline.ts';
import type { Plan, Slot } from './plan.ts';

/** The machines for building a case up instead of cutting it down: a powder-bed printer, a cell that deposits wire with an arc, a CT scanner, and a vessel that presses hot. They stand in the four corners of the hall. */
export type CornerKey = 'lpbf' | 'waam' | 'ct' | 'hip';
/** The places in the hall. `hall`: all of it from the gate. */
export type StationKey = 'weld' | 'flow' | 'bar' | 'wound' | 'store' | 'pt' | 'rt' | 'ut' | 'proof' | 'bench' | 'gate' | 'hall' | CornerKey;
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
/** The four corners, beside the two rows and clear of the store and the gate: they are 6 m wide in every hall, so what stands there does not grow with the motor. */
export const cornersOf = (p: HallPlan): Spot[] => [{ key: 'waam', x: p.x0 + 3.1, z: HALL.back, turn: 0 }, { key: 'lpbf', x: p.x1 - 2.9, z: HALL.back, turn: 0 }, { key: 'ct', x: p.x1 - 2.1, z: HALL.front, turn: Math.PI }, { key: 'hip', x: p.x0 + 2.45, z: HALL.front, turn: Math.PI }];
/** Where any of them stands. */
export const spotOf = (p: HallPlan, key: StationKey): Spot | undefined => p.spots.find((s) => s.key === key) ?? cornersOf(p).find((s) => s.key === key);
/** The size that the hall is built for: the whole motor. */
export const hallOf = (d: MotorDesign) => hallFor(overall(d).length / 1000, d.caseOd / 1000);

const LOOK_AT: Record<Make['look'], StationKey[]> = { none: [], pt: ['pt'], rt: ['rt'], ut: ['ut'], both: ['rt', 'ut'], ct: ['ct'] };
/** Where a case is made: each way has a station of its own. A deposited case is turned to size on the lathe afterwards (`finish`). */
export const placeOf = (route: RouteKey): StationKey => route;
/** The station of a choice on the left. An inspection that is not wanted has none: then the camera stays where the case is made. */
export function stationOf(what: keyof Make, m: Make): StationKey { const at = placeOf(m.route); return what === 'route' ? at : what === 'hip' ? (m.hip ? 'hip' : at) : what === 'look' ? LOOK_AT[m.look][0] ?? at : what === 'proof' ? (m.proof ? 'proof' : at) : m.charge === 'bore' ? 'bench' : m.charge === 'none' ? at : 'rt'; }
export { looksFor, makeOf, type RouteKey };

// ---- "Play the plan" ----

/** The money of a batch, £, by the step that it is spent in. Each row of the bill goes to its steps by these shares, and what is done again goes to the cases. A step that this plan has not got passes its share to the others of its row, and a row without any step to the assembly. The sum is the bill. GAME: the shares. */
const SPENT: Record<string, { once: Record<string, number>; each: Record<string, number> }> = {
  case: { once: { tool: 1 }, each: { stock: 0.4, case: 0.6 } }, heat: { once: { heat: 1 }, each: { heat: 1 } }, look: { once: { look: 1 }, each: { look: 1 } }, proof: { once: { proof: 1 }, each: { proof: 1 } }, insulation: { once: { line: 1 }, each: { rubber: 0.4, line: 0.6 } }, charge: { once: { core: 1, sleeve: 0.2 }, each: { cast: 1 } }, chargeLook: { once: { chargeLook: 1 }, each: { chargeLook: 1 } },
  grid: { once: { grid: 1 }, each: { grid: 1 } }, nozzle: { once: { cone: 1 }, each: { throat: 0.35, cone: 0.35, nozzle: 0.3 } }, closures: { once: { blank: 1 }, each: { blank: 0.4, closure: 0.6 } }, assembly: { once: { fit: 1 }, each: { fit: 1 } },
};
export function moneyOf(p: Pick<Plan, 'bill' | 'slots' | 'qty'>): Map<string, number> {
  const out = new Map(p.slots.map((s) => [s.key, 0])), last = out.has('fit') ? 'fit' : p.slots.at(-1)!.key, n = Math.max(1, Math.round(p.qty));
  const put = (sum: number, to: Record<string, number>) => { const own = Object.entries(to).filter(([k]) => out.has(k)), all = own.reduce((s, [, v]) => s + v, 0); if (!all) out.set(last, out.get(last)! + sum); for (const [k, v] of own) out.set(k, out.get(k)! + (sum * v) / all); };
  for (const r of p.bill.rows) { const w = SPENT[r.key] ?? SPENT.assembly; put(r.once, w.once); put(r.each * n, w.each); } put(p.bill.rework, { case: 1 }); return out;
}
/** What has been spent by the end of this day, £. It grows evenly while a step runs. */
export const spentBy = (slots: readonly Slot[], money: ReadonlyMap<string, number>, day: number) => slots.reduce((s, q) => s + (money.get(q.key) ?? 0) * (q.end - q.start > 1e-9 ? Math.min(1, Math.max(0, (day - q.start) / (q.end - q.start))) : day >= q.end ? 1 : 0), 0);
