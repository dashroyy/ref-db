// How large the parts of a motor are and how they scale. This file takes only types from the others, and mount.ts, which does the same, so any of them can start from here.
import type { MotorDesign } from './motor.ts';
import type { Port } from '../grain.ts';
import type { Front } from './front.ts';
import { scaledMount } from './mount.ts';

export const caseRi = (d: MotorDesign) => d.caseOd / 2 - d.wall, nozzlesOf = (d: MotorDesign) => d.nozzles ?? 1;
/** What lies between the insulation and the charge, mm on the radius: the sleeve of a loose charge and the gap round it, or the filler round a potted one. Nothing when the charge is bonded in. */
export const aroundOf = (d: MotorDesign) => (!d.mount ? 0 : d.mount.kind === 'loose' ? d.mount.sleeve + d.mount.gap : d.mount.fill);
/** The inside of the insulation along the charge, and the outside of the charge, mm. They are the same for a charge that is bonded in. */
export const liningOd = (d: MotorDesign) => 2 * (caseRi(d) - d.insulation), grainOd = (d: MotorDesign) => 2 * (caseRi(d) - d.insulation - aroundOf(d));
export const sizeOf = (d: MotorDesign) => d.caseOd / 200;
/** A port of another size. Numbers of points, slots, arms and sticks stay, and so do `open` and the first number of each corner of a drawn port, which are shares. */
export const scaledPort = (p: Port, k: number): Port => Object.fromEntries(Object.entries(p).map(([a, v]) => [a, a === 'pts' ? (v as [number, number][]).map(([u, r]) => [u, r * k]) : typeof v === 'number' && !COUNTS.includes(a) ? v * k : v])) as unknown as Port;
export const COUNTS = ['points', 'slots', 'open', 'arms', 'sticks'];
/** A front of another size. The pins and bolts keep theirs, and the run-out is a ratio. */
export const scaledFront = (f: Front, k: number): Front => Object.fromEntries(Object.entries(f).map(([a, v]) => [a, ['t', 'corner', 'h', 'g', 'le', 'rise'].includes(a) ? (v as number) * k : v])) as unknown as Front;
/** The same motor, `k` times as large. The only list of what scales: bolts and pins keep their own size, and shares and numbers stay. */
export function scaled(d: MotorDesign, k: number): MotorDesign {
  const more = (v: number | undefined, key: keyof MotorDesign) => (v === undefined ? {} : { [key]: v * k });
  return { ...d, caseOd: d.caseOd * k, wall: d.wall * k, insulation: d.insulation * k, ...more(d.endInsulation, 'endInsulation'), ...more(d.aftInsulation, 'aftInsulation'), ...more(d.hotInsulation, 'hotInsulation'), grainLength: d.grainLength * k, throatD: d.throatD * k, exitD: d.exitD * k, port: scaledPort(d.port, k),
    ...(d.rear ? { rear: { ...d.rear, port: scaledPort(d.rear.port, k) } } : {}), ...(d.grooves ? { grooves: { n: d.grooves.n, width: d.grooves.width * k, d: d.grooves.d * k } } : {}), ...more(d.draft, 'draft'), ...(d.front ? { front: scaledFront(d.front, k) } : {}), ...(d.plug ? { plug: d.plug.hole === undefined ? d.plug : { hole: d.plug.hole * k } } : {}), ...(d.mount ? { mount: scaledMount(d.mount, k) } : {}) };
}
/** The same motor with a case of 200 mm. */
export const at200 = (d: MotorDesign): MotorDesign => (d.caseOd === 200 ? d : { ...scaled(d, 1 / sizeOf(d)), caseOd: 200 });
