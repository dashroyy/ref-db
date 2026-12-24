// How large the parts of a motor are and how they scale. This file takes only types from the others, so any of them can start from here.
import type { MotorDesign } from './motor.ts';
import type { Port } from '../grain.ts';

export const caseRi = (d: MotorDesign) => d.caseOd / 2 - d.wall, grainOd = (d: MotorDesign) => 2 * (caseRi(d) - d.insulation), nozzlesOf = (d: MotorDesign) => d.nozzles ?? 1;
export const sizeOf = (d: MotorDesign) => d.caseOd / 200;
/** A port of another size. Numbers of points and slots stay, and so does `open`, which is a share. */
export const scaledPort = (p: Port, k: number): Port => Object.fromEntries(Object.entries(p).map(([a, v]) => [a, typeof v === 'number' && !['points', 'slots', 'open'].includes(a) ? v * k : v])) as unknown as Port;
/** The same motor, `k` times as large. The only list of what scales: bolts and pins keep their own size, and shares and numbers stay. */
export function scaled(d: MotorDesign, k: number): MotorDesign {
  const more = (v: number | undefined, key: keyof MotorDesign) => (v === undefined ? {} : { [key]: v * k });
  return { ...d, caseOd: d.caseOd * k, wall: d.wall * k, insulation: d.insulation * k, ...more(d.endInsulation, 'endInsulation'), ...more(d.hotInsulation, 'hotInsulation'), grainLength: d.grainLength * k, throatD: d.throatD * k, exitD: d.exitD * k, port: scaledPort(d.port, k),
    ...(d.rear ? { rear: { ...d.rear, port: scaledPort(d.rear.port, k) } } : {}), ...(d.grooves ? { grooves: { n: d.grooves.n, width: d.grooves.width * k, d: d.grooves.d * k } } : {}), ...more(d.draft, 'draft') };
}
/** The same motor with a case of 200 mm. */
export const at200 = (d: MotorDesign): MotorDesign => (d.caseOd === 200 ? d : { ...scaled(d, 1 / sizeOf(d)), caseOd: 200 });
