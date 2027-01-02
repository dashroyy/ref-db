// What a customer orders, and the design that has to meet it: the fields of a design with their ranges, the lines of an order,
// checks that show their working, and the batch as it is made and fired. CONTRACT is the demonstration order. The other orders are
// made in orders.ts, the score is in score.ts. Customers and orders are invented. Scatter values are illustrative.
//
//   Design     fieldsOf, rangeOf, getField, setField, choose, setPort, setBolts, tidy, readDesign, idOf, toContract(d, order). The table of all choices is in options.ts
//   Order      linesOf(order, d): each line with its limit, unit and condition, before anything is fired. review(d, bb, order): the same with values
//   Batch      deliver(d, order): motors as made, with what the shop reports; fireOne(d, batch, i, order): one of them on the stand; batch(): all of them at once

import { DRAWN_MOST, isFree, repeatsOf, soundPort, stickRoom, type BurnBack, type Port } from '../grain.ts';
import { burnBack3 } from '../grain3d.ts';
import { expansionState, machFromArea, pressureRatio } from '../nozzle.ts';
import { LATE, bareCase, glowOn } from './heat.ts';
import { inWords } from './freewords.ts';
import { hotWall, strengthLeft } from './hotwall.ts';
import { massOf, type Mass } from './mass.ts';
import { MOUNTS, isLooseIn, isPotted, type Mount } from './mount.ts';
import type { Floor } from './floor.ts';
import { ROUTES, addedFor, basisOf, fateFor, fireUnit, firstTemp, isAdded, madeIn, makeOf, setMake, spreadAt, stream, usualMake, type Basis, type Make, type Result, type Unit } from './make.ts';
import type { BriefKey, CustomerKey } from './orders.ts';
import { cleanName } from './naming.ts';
import { exitMax, setOf, special, throatMax } from './nozzlepath.ts';
import { overall } from './outline.ts';
import { SPAN, soundProfile } from './profile.ts';
import { printOf, type Why } from './contractwords.ts';
import { LINE_NAMES } from './linenames.ts';
import { ringOf } from './ringheat.ts';
import { pinRoom } from './pins.ts';
import { mainWeb, webTimes } from './record.ts';
import { manufacture, plan, type Batch, type Plan } from './plan.ts';
import { COUNTS, scaled, scaledFront, scaledPort } from './size.ts';
import { flangeRoom } from '../closures.ts';
import { FRONT_SIZES, frontOf, hasSize, holeOf, nearBolt, sizedPort, soundFront, usualHole, type Front } from './front.ts';
import { RING_RUNOUT } from '../closures.ts';
import { DIAMETERS, LARGER, finely, fineRange, gridOf, isFine, large, pinSpan, pinsMost, threadsFor } from './span.ts';
import { BOLT_AREA, BOLT_CLASS, CASE_METALS, CLOSURES, CONES, INSERTS, INSULATION, PAINTS, PROPELLANTS, SEALS } from './stock.ts';
import { inWordsOf, throatOf } from './liner.ts';
import { aftInsulOf, burnBackFor, burnLaw, caseRi, chargeOf, domeWallOf, each, endInsulOf, fire, grainOd, insulOf, isPlain, liningOd, metalOf, nozzlesOf, pinsOf, portToThroat, propOf, startPressure, strengths, LOOK_MOTOR, P_AMB, T_REF, type Built, type Firing, type FiringConditions, type MotorDesign } from './motor.ts';
import { isPainted } from './radiate.ts';

/**
 * A special line of an order. length: the whole motor, mm, at most. ash: the solid share of the exhaust, at most. burnMin, burnMax: the action time at 20 °C, s.
 * wear: how much the area of the throat grows at 20 °C, %, at most. skin: the hottest place on the outside of the case after the hottest firing, °C, at most.
 * thrust: the highest thrust of the hottest firing, kN, at most. boost: mean thrust over the first quarter of the impulse ÷ that from 40 to 90% of it, at least, and sustain: the largest ÷ the
 * smallest thrust in that second part, at most, both at 20 °C. They go together: with boost alone a motor whose thrust just fades would do. tail: the length of the slim tube behind the case, mm, at least.
 */
export interface Extra { key: 'length' | 'ash' | 'burnMin' | 'burnMax' | 'wear' | 'skin' | 'thrust' | 'boost' | 'sustain' | 'tail'; limit: number }
/** How much each line of the score counts, %. Together they are 100. */
export type Weights = Record<'mass' | 'cost' | 'days' | 'reliability', number>;
/** What someone offers: the loaded motor in kg, £ for each motor, working days for the batch, and the share of motors that are lost (0–1). */
export interface Bid { design: MotorDesign; mass: number; cost: number; days: number; lost: number }
/**
 * An order. `level` 0 is written by hand: the demonstration, the campaign, and the special contracts. `text`: who wants the motor and what for, and `why`: the reasons of what is asked; contractwords.ts makes the whole contract out of them and the numbers. N·s, mm, °C. The rival's motor meets every line: that is how the order was made.
 * `noPrint`: a customer who takes no printed or deposited case, with the reason in `why.print`. Absent: as before there was the choice.
 * `added`: an order that is written by hand takes a printed or a deposited case. Without it such an order is made by the four usual routes, as every one of them was before there were the two.
 */
export interface Order {
  code: string; seed: number; level: 0 | 1 | 2 | 3 | 4; customer: CustomerKey; brief: BriefKey; title: string; text: string[]; why?: Why;
  od: number; qty: number; tCold: number; tHot: number; impulse: number; areaRatio: number; burstFactor: number; tCase: number; /** The hottest that the ring at the nozzle end may get after the burn, °C (ringheat.ts). Absent: the contract sets no limit there, as in every one before version 9. */ tRing?: number; extra: Extra[]; weights: Weights; rival: Bid; /** £ for the design, for the whole contract, where a contract written by hand pays one (feeOf in company.ts). */ fee?: number; added?: true; noPrint?: true; /** The first motor fired lies near its drawing (deliver): the contracts of the campaign. */ near?: true; /** An open contract that an earlier version drew (drawn.ts): that version, and what was agreed, £ for each motor and £ on top for the design. Absent: drawn by this version. */ was?: { v: number; pay: number; more: number };
}
/** Does this order take a case that is printed or deposited? The drawn orders do, if the customer does not say no, and the rival never bids one. The demonstration and the nine contracts of the campaign do not: their medals stay what they were. */
export const addedOpen = (o: Pick<Order, 'level' | 'added' | 'noPrint'>) => !o.noPrint && (o.level > 0 || o.added === true);
export { CASE_METALS, metalOf };
export const setMetal = (d: MotorDesign, key: string): MotorDesign => { if (!Object.hasOwn(CASE_METALS, key)) return d; const m = CASE_METALS[key], e = { ...d, caseMat: key, uts: m.uts, caseRho: m.rho, jointEff: m.eff }; return d.make ? setMake(e, {}) : e; }; // a chosen make stays as far as the new material allows it

/**
 * What the player can change. `wide` is the range, for a motor of 200 mm: with `scales` it grows with the diameter. `min` and
 * `max` are the usual sizes, for random designs. The fields marked `sandbox` are closed in a contract: the customer sets the
 * diameter, and the propellants are used as they are. `within` names the group of the design that holds the value. `has`: a size that
 * only some motors have. `grid`: a size is kept to this, where `step` is coarser.
 */
export type FieldPart = 'motor' | 'plug' | 'case' | 'insulation' | 'charge' | 'propellant' | 'throat' | 'cone' | 'closure';
export interface Field { key: string; part: FieldPart; label: string; unit: string; min: number; max: number; step: number; wide?: [number, number]; scales?: boolean; port?: Port['kind']; sandbox?: boolean; within?: 'burn' | 'mix'; has?(d: MotorDesign): boolean; grid?: number }
export const FIELDS: Field[] = [
  { key: 'caseOd', part: 'motor', label: 'Case diameter', unit: 'mm', min: 80, max: 400, step: 1, wide: DIAMETERS, sandbox: true },
  { key: 'wall', part: 'case', label: 'Wall', unit: 'mm', min: 0.6, max: 3, step: 0.05, wide: [0.4, 8], scales: true },
  { key: 'dome', part: 'case', label: 'Dome depth ÷ radius', unit: '', min: 0.3, max: 1, step: 0.05 },
  { key: 'domeWall', part: 'case', label: 'Dome wall ÷ tube wall', unit: '', min: 1, max: 2, step: 0.05 },
  { key: 'insulation', part: 'insulation', label: 'Thickness', unit: 'mm', min: 1.5, max: 9, step: 0.1, wide: [0.5, 14], scales: true },
  { key: 'endInsulation', part: 'insulation', label: 'Thickness at the ends', unit: 'mm', min: 3, max: 18, step: 0.1, wide: [0.5, 28], scales: true },
  { key: 'points', part: 'charge', port: 'star', label: 'Star points', unit: '', min: 3, max: 9, step: 1, wide: [3, 12] },
  { key: 'tipD', part: 'charge', port: 'star', label: 'Tip diameter', unit: 'mm', min: 70, max: 160, step: 1, wide: [50, 164], scales: true },
  { key: 'valleyD', part: 'charge', port: 'star', label: 'Valley diameter', unit: 'mm', min: 30, max: 100, step: 1, wide: [24, 140], scales: true },
  { key: 'd', part: 'charge', port: 'circular', label: 'Bore', unit: 'mm', min: 40, max: 150, step: 1, wide: [40, 150], scales: true },
  { key: 'slots', part: 'charge', port: 'slots', label: 'Slots', unit: '', min: 2, max: 10, step: 1 },
  { key: 'coreD', part: 'charge', port: 'slots', label: 'Core diameter', unit: 'mm', min: 40, max: 120, step: 1, wide: [40, 120], scales: true },
  { key: 'slotD', part: 'charge', port: 'slots', label: 'Slot tip diameter', unit: 'mm', min: 60, max: 164, step: 1, wide: [60, 164], scales: true },
  { key: 'slotW', part: 'charge', port: 'slots', label: 'Slot width', unit: 'mm', min: 4, max: 24, step: 0.5, wide: [4, 24], scales: true },
  { key: 'grainLength', part: 'charge', label: 'Charge length', unit: 'mm', min: 750, max: 1000, step: 5, wide: [160, 2000], scales: true },
  { key: 'segments', part: 'charge', label: 'Segments', unit: '', min: 1, max: 4, step: 1, wide: [1, 8] },
  { key: 'ends', part: 'charge', label: 'Burning ends of each', unit: '', min: 0, max: 2, step: 1 },
  { key: 'r7', part: 'propellant', label: 'Burn rate at 7 MPa', unit: 'mm/s', min: 2, max: 30, step: 0.1, sandbox: true, within: 'burn' },
  { key: 'n', part: 'propellant', label: 'Pressure exponent', unit: '', min: 0.1, max: 0.7, step: 0.01, sandbox: true, within: 'burn' },
  { key: 'rhoP', part: 'propellant', label: 'Density', unit: 'kg/m³', min: 1400, max: 2000, step: 10, sandbox: true, within: 'mix' },
  { key: 'cStar', part: 'propellant', label: 'Characteristic velocity c*', unit: 'm/s', min: 1100, max: 1750, step: 5, sandbox: true, within: 'mix' },
  { key: 'tFlame', part: 'propellant', label: 'Flame temperature', unit: 'K', min: 1800, max: 3800, step: 10, sandbox: true, within: 'mix' },
  { key: 'gamma', part: 'propellant', label: 'Ratio of specific heats', unit: '', min: 1.12, max: 1.35, step: 0.01, sandbox: true, within: 'mix' },
  { key: 'throatD', part: 'throat', label: 'Throat diameter', unit: 'mm', min: 34, max: 54, step: 0.1, wide: [14, 68], scales: true },
  { key: 'exitD', part: 'cone', label: 'Exit diameter', unit: 'mm', min: 100, max: 160, step: 0.1, wide: [60, 190], scales: true },
  { key: 'coneDeg', part: 'cone', label: 'Half-angle', unit: '°', min: 12, max: 20, step: 0.5, wide: [10, 25] },
];
const star = (p?: Port) => (p?.kind === 'star' ? p : null), countOf = (p?: Port) => (p?.kind === 'star' || p?.kind === 'slots' ? repeatsOf(p) : 0);
/** Has a star wide or round points? */
export const isWide = (p?: Port) => !!(star(p)?.open || star(p)?.fillet);
/**
 * Sizes that come with a choice (options.ts), of motors that have made it. They stand beside FIELDS, so that whatever goes over the sizes of any motor still finds only those.
 * A key with a dot goes into the group of that name; `rear.` stands for the port at the nozzle end, which has the sizes of any port. With points or slots at both ends the front port sets the number.
 */
export const LATER: Field[] = [
  { key: 'open', part: 'charge', label: 'Width of a point ÷ pitch', unit: '', min: 0, max: 0.6, step: 0.05, has: (d) => isWide(d.port) },
  { key: 'fillet', part: 'charge', label: 'Corner radius of the points', unit: 'mm', min: 0, max: 8, step: 0.5, grid: 0.1, scales: true, has: (d) => isWide(d.port) },
  { key: 'boreD', part: 'charge', port: 'rod', label: 'Bore around the rod', unit: 'mm', min: 70, max: 160, step: 1, wide: [50, 176], scales: true, has: (d) => d.port.kind === 'rod' },
  { key: 'rodD', part: 'charge', port: 'rod', label: 'Rod diameter', unit: 'mm', min: 20, max: 120, step: 1, wide: [16, 160], scales: true, has: (d) => d.port.kind === 'rod' },
  { key: 'sticks', part: 'charge', port: 'sticks', label: 'Sticks', unit: '', min: 1, max: 7, step: 1, has: (d) => d.port.kind === 'sticks' },
  { key: 'stickD', part: 'charge', port: 'sticks', label: 'Stick diameter', unit: 'mm', min: 30, max: 170, step: 0.5, wide: [20, 188], scales: true, has: (d) => d.port.kind === 'sticks' },
  { key: 'stickBore', part: 'charge', port: 'sticks', label: 'Bore of a stick', unit: 'mm', min: 8, max: 120, step: 0.5, wide: [6, 160], scales: true, has: (d) => d.port.kind === 'sticks' },
  { key: 'arms', part: 'charge', port: 'drawn', label: 'Arms', unit: '', min: 2, max: 12, step: 1, has: (d) => d.port.kind === 'drawn' },
  { key: 'round', part: 'charge', port: 'drawn', label: 'Corner radius', unit: 'mm', min: 0, max: 12, step: 0.5, grid: 0.1, scales: true, has: (d) => d.port.kind === 'drawn' },
  { key: 'rear.share', part: 'charge', label: 'Share of the length, nozzle end', unit: '', min: 0.1, max: 0.8, step: 0.01, has: (d) => !!d.rear },
  ...FIELDS.filter((f) => f.port && f.port in { star: 1, circular: 1, slots: 1 }).map(({ port, ...f }): Field => ({ ...f, key: `rear.${f.key}`, label: `${f.label}, nozzle end`, has: (d) => d.rear?.port.kind === port && !(f.key in { points: 1, slots: 1 } && countOf(d.port)) })),
  { key: 'rear.open', part: 'charge', label: 'Width of a point ÷ pitch, nozzle end', unit: '', min: 0, max: 0.6, step: 0.05, has: (d) => isWide(d.rear?.port) },
  { key: 'rear.fillet', part: 'charge', label: 'Corner radius of the points, nozzle end', unit: 'mm', min: 0, max: 8, step: 0.5, grid: 0.1, scales: true, has: (d) => isWide(d.rear?.port) },
  { key: 'grooves.n', part: 'charge', label: 'Grooves', unit: '', min: 1, max: 4, step: 1, has: (d) => !!d.grooves },
  { key: 'grooves.width', part: 'charge', label: 'Groove width', unit: 'mm', min: 8, max: 25, step: 1, scales: true, has: (d) => !!d.grooves },
  { key: 'grooves.d', part: 'charge', label: 'Groove diameter', unit: 'mm', min: 60, max: 176, step: 1, scales: true, has: (d) => !!d.grooves },
  { key: 'draft', part: 'charge', label: 'Draught at the nozzle end', unit: 'mm', min: 0.5, max: 6, step: 0.5, scales: true, has: (d) => !!d.draft },
  { key: 'mount.sleeve', part: 'charge', label: 'Sleeve', unit: 'mm', min: 1, max: 5, step: 0.1, scales: true, has: isLooseIn },
  { key: 'mount.gap', part: 'charge', label: 'Gap round the sleeve', unit: 'mm', min: 0.5, max: 5, step: 0.1, scales: true, has: isLooseIn },
  { key: 'mount.fill', part: 'charge', label: 'Filler', unit: 'mm', min: 1, max: 10, step: 0.1, scales: true, has: isPotted },
  { key: 'hotInsulation', part: 'insulation', label: 'Thickness where the flame is early', unit: 'mm', min: 0.5, max: 14, step: 0.1, scales: true, has: (d) => !!d.hotInsulation },
  { key: 'aftInsulation', part: 'insulation', label: 'Thickness at the nozzle end', unit: 'mm', min: 3, max: 18, step: 0.1, wide: [0.5, 28], scales: true, has: () => true },
  { key: 'contour', part: 'cone', label: 'Length ÷ straight 15° cone', unit: '', min: 0.6, max: 1, step: 0.05, has: (d) => !!d.contour },
  { key: 'profile.len', part: 'cone', label: 'Length of the drawn cone ÷ 15° cone', unit: '', min: SPAN.len[0], max: SPAN.len[1], step: 0.05, grid: 0.001, has: (d) => !!d.profile },
  { key: 'profile.out', part: 'cone', label: 'Radius behind the throat ÷ throat radius', unit: '', min: SPAN.out[0], max: SPAN.out[1], step: 0.05, grid: 0.001, has: (d) => !!d.profile },
  { key: 'profile.in', part: 'throat', label: 'Radius before the throat ÷ throat radius', unit: '', min: SPAN.in[0], max: SPAN.in[1], step: 0.1, grid: 0.01, has: (d) => !!d.profile },
  { key: 'profile.deg', part: 'throat', label: 'Angle of the way in', unit: '°', min: SPAN.deg[0], max: SPAN.deg[1], step: 1, has: (d) => !!d.profile },
  { key: 'insertT', part: 'throat', label: 'Insert thickness, 1 is usual', unit: '', min: 0.4, max: 1, step: 0.05, has: () => true },
  { key: 'submerged', part: 'closure', label: 'Nozzle inside the case ÷ diameter', unit: '', min: 0.1, max: 0.3, step: 0.05, has: (d) => !!d.submerged },
  { key: 'tubeL', part: 'closure', label: 'Tube length ÷ diameter', unit: '', min: 0.5, max: 2, step: 0.05, has: (d) => !!d.tubeL },
  { key: 'tubeA', part: 'closure', label: 'Tube area ÷ throat area', unit: '', min: 1.5, max: 4, step: 0.1, has: (d) => !!d.tubeL },
  { key: 'plug.hole', part: 'plug', label: 'Hole for the igniter', unit: 'mm', min: 24, max: 90, step: 1, grid: 0.5, scales: true, has: sizedPort },
  { key: 'front.t', part: 'plug', label: 'Thickness of the front', unit: 'mm', min: 1, max: 60, step: 0.5, grid: 0.1, scales: true, has: (d) => hasSize(d, 't') },
  { key: 'front.corner', part: 'plug', label: 'Radius in the corner', unit: 'mm', min: 1, max: 30, step: 0.5, scales: true, has: (d) => hasSize(d, 'corner') },
  { key: 'front.h', part: 'plug', label: 'Height of the spring ring', unit: 'mm', min: 1, max: 20, step: 0.5, grid: 0.1, scales: true, has: (d) => hasSize(d, 'h') },
  { key: 'front.g', part: 'plug', label: 'Depth of its groove', unit: 'mm', min: 0.4, max: 8, step: 0.1, scales: true, has: (d) => hasSize(d, 'g') },
  { key: 'front.le', part: 'plug', label: 'Length of the front thread', unit: 'mm', min: 4, max: 40, step: 0.5, scales: true, has: (d) => hasSize(d, 'le') },
  { key: 'front.size', part: 'plug', label: 'Pins or bolts, diameter', unit: 'mm', min: 2, max: 56, step: 1, has: (d) => hasSize(d, 'size') }, // before the number, which has to find room
  { key: 'front.n', part: 'plug', label: 'Pins or bolts, number', unit: '', min: 8, max: 200, step: 2, has: (d) => hasSize(d, 'n') },
  { key: 'front.rise', part: 'plug', label: 'Extra wall in the end ring', unit: 'mm', min: 0.5, max: 18, step: 0.5, grid: 0.1, scales: true, has: (d) => hasSize(d, 'rise') },
  { key: 'front.run', part: 'plug', label: 'Run-out ÷ extra wall', unit: '', min: 1, max: 8, step: 0.5, has: (d) => hasSize(d, 'run') },
  { key: 'pins.size', part: 'closure', label: 'Pin diameter', unit: 'mm', min: 5, max: 20, step: 1, has: (d) => d.joint === 'pins' }, // before the number, which has to find room
  { key: 'pins.n', part: 'closure', label: 'Pins', unit: '', min: 8, max: 48, step: 2, has: (d) => d.joint === 'pins' },
];
const ALL = [...FIELDS, ...LATER], fieldOf = (key: string) => ALL.find((f) => f.key === key)!;
/** The ranges of a motor without a port, for 200 mm. Its burning face is about a twentieth of the surface of a star, so its throat is small. */
const FOR_END: Record<string, [number, number]> = { grainLength: [100, 500], throatD: [8, 30], exitD: [20, 90], insulation: [1.5, 14] };
/** The same for a bundle of sticks, which has two or three times the surface of a star. */
const FOR_STICKS: Record<string, [number, number]> = { throatD: [20, 112], exitD: [60, 196] };
export const PORTS: Record<Exclude<Port['kind'], 'end'>, Port> = { star: { kind: 'star', points: 6, tipD: 120, valleyD: 60 }, circular: { kind: 'circular', d: 80 }, slots: { kind: 'slots', slots: 6, coreD: 60, slotW: 10, slotD: 130 },
  rod: { kind: 'rod', boreD: 120, rodD: 68 }, sticks: { kind: 'sticks', sticks: 7, stickD: 59, stickBore: 20 }, drawn: { kind: 'drawn', arms: 5, pts: [[0, 64], [0.3, 60], [0.55, 34], [1, 27]], curve: true } };
/**
 * A port shape drawn for a 200 mm motor, scaled to this one. An end burner has one piece of one thickness of insulation, and its burning area is far from that of any port. So on the
 * way to it and back the sizes are held to the ranges of the new kind, and the throat is drawn for 7 MPa.
 */
export function setPort(d: MotorDesign, kind: Port['kind']): MotorDesign {
  if (isFine(d)) return refine(tidy(finely(d, (q) => setPort(q, kind))));
  const far = (k: Port['kind']) => k === 'end' || k === 'sticks', e: MotorDesign = { ...d, port: kind === 'end' ? { kind } : kind === 'drawn' ? drawnFrom(d) : scalePort(PORTS[kind], d.caseOd / 200) }; if (!far(kind) && !far(d.port.kind)) return tidy(e); if (kind === d.port.kind) return d;
  for (const key of ['insulation', 'grainLength', 'throatD', 'exitD']) num(e)[key] = hold(e, key, num(e)[key]); const q = tidy(e), P = propOf(q), A = kind === 'end' ? (Math.PI / 4) * grainOd(q) ** 2 : Math.max(...burnBackOf(q, 160).steps.map((s) => s.burnArea));
  const throat = hold(q, 'throatD', Math.sqrt((4 * A) / knFor(P, 7) / Math.PI)); return tidy({ ...q, throatD: throat, exitD: hold(q, 'exitD', 2.8 * throat) });
}
/** What a player starts to draw from: the port that the motor has, with the same corners. A charge without a port of that kind gives the shape of PORTS. */
export function drawnFrom(d: MotorDesign): Port {
  const p = d.port, r = (v: number) => +v.toFixed(1); if (p.kind === 'drawn') return p;
  if (p.kind === 'circular') return { kind: 'drawn', arms: 6, pts: [[0, r(p.d / 2)], [1, r(p.d / 2)]], curve: true }; // a round bore: a smooth line through two points as far out as each other
  if (p.kind === 'star') return { kind: 'drawn', arms: p.points, pts: [[0, r(p.tipD / 2)], ...(p.open ? [[p.open, r(p.tipD / 2)] as [number, number]] : []), [1, r(p.valleyD / 2)]], ...(p.fillet ? { round: p.fillet } : {}) };
  if (p.kind === 'slots') { const S = Math.PI / p.slots, L = p.slotD / 2, w = p.slotW / 2, c = p.coreD / 2, foot = Math.asin(Math.min(1, w / c)) / S, tip = Math.atan2(w, L) / S; if (foot < 0.98) return { kind: 'drawn', arms: Math.max(2, p.slots), pts: [[0, r(L)], [tip, r(Math.hypot(L, w))], [foot, r(c)], ...[1, 2].map((i): [number, number] => [foot + ((1 - foot) * i) / 3, r(c)]), [1, r(c)]] }; }
  return scalePort(PORTS.drawn, d.caseOd / 200);
}
/** Burning area ÷ throat area for a pressure, MPa. */
const knFor = (p: ReturnType<typeof propOf>, want: number) => (want * 1e6) ** (1 - p.n) / (p.rhoP * (p.a / 1000 / (1e6 ** p.n)) * p.cStar);
/** The port that the nozzle end starts with: it carries on from the front port, and reaches further out. */
export function rearPort(d: MotorDesign, kind: 'star' | 'circular' | 'slots'): Port {
  const k = d.caseOd / 200, p = d.port, in_ = p.kind === 'circular' ? p.d : p.kind === 'star' ? p.valleyD : p.kind === 'slots' ? p.coreD : 80 * k, of = (key: string, v: number) => hold(d, key, v), out = 0.72 * d.caseOd;
  return kind === 'slots' ? { kind, slots: countOf(p) || 8, coreD: of('coreD', in_), slotW: of('slotW', 12 * k), slotD: of('slotD', out) } : kind === 'star' ? { kind, points: countOf(p) || 6, tipD: of('tipD', out), valleyD: of('valleyD', in_) } : { kind, d: of('d', p.kind === 'circular' ? 1.25 * in_ : p.kind === 'star' ? (in_ + p.tipD) / 2 : p.kind === 'slots' ? (in_ + p.slotD) / 2 : in_) };
}
/** Where the sandbox starts: the sample motor, with the choices that the contract leaves out written down. */
export const SANDBOX: MotorDesign = { ...LOOK_MOTOR, dome: 0.5, joint: 'flange', bolts: { n: 24, size: 8, cls: '10.9' } };
/** What a new player finds on the bench of the sandbox: a slotted charge, and a closure that is screwed in. SANDBOX stays the motor that recipes, lessons, links and orders are made from, so none of those change with it. */
export const OPENING: MotorDesign = { ...SANDBOX, joint: 'thread', port: { kind: 'slots', slots: 6, coreD: 60, slotW: 10, slotD: 130 }, throatD: 46.6, exitD: 131.8 };
/** A motor that a player starts from scratch has the lighter igniter port. One that was stored, shared or kept for a contract stays as it was, with the heavy one. */
export const newMotor = (d: MotorDesign): MotorDesign => (d.front || d.plug ? d : { ...d, plug: {} });
/** The motor that the sandbox starts with. */
export const NEW_BENCH: MotorDesign = newMotor(OPENING);

const num = (o: object) => o as unknown as Record<string, number>, r1 = (v: number, step: number) => +(Math.round(v / step) * step).toFixed(4);
/** A port of another size, in whole steps. What scales is said in size.ts. */
const scalePort = (p: Port, k: number): Port => { const q = num(scaledPort(p, k)), was = num(p); return Object.fromEntries(Object.entries(q).map(([a, v]) => [a, a === 'pts' ? (v as unknown as [number, number][]).map(([u, w]) => [u, r1(w, 0.5)]) : typeof v === 'number' && !COUNTS.includes(a) && was[a] !== undefined ? r1(v, a === 'slotW' || a === 'stickD' || a === 'stickBore' ? 0.5 : a === 'fillet' || a === 'round' ? 0.1 : 1) : v])) as unknown as Port; };
/** Sizes that a motor cannot have, because of a choice. */
const shut = (d: MotorDesign, key: string) => (key === 'segments' ? d.port.kind === 'end' || isFree(d.port) || !!d.rear || !!d.grooves : key === 'ends' ? d.port.kind === 'end' : key === 'coneDeg' && (!!d.contour || !!d.profile));
/** The sizes of a motor, with those of its choices. */
export const fieldsOf = (d: MotorDesign, sandbox: boolean) => [...FIELDS.filter((f) => (!f.port || f.port === d.port.kind) && (sandbox || !f.sandbox) && !shut(d, f.key)), ...LATER.filter((f) => f.has!(d))];
export function rangeOf(f: Field, d?: MotorDesign): [number, number] {
  if (d && isFine(d) && f.scales) return fineRange(f, rangeOf(f, large(d)), d);
  const [a, b] = (d?.port.kind === 'end' && FOR_END[f.key]) || (d?.port.kind === 'sticks' && FOR_STICKS[f.key]) || (f.wide ?? [f.min, f.max]), k = f.scales && d ? d.caseOd / 200 : 1, down = (v: number, step: number) => +(Math.floor(v / step + 1e-9) * step).toFixed(4);
  const g = f.grid ?? f.step, [lo, hi] = k === 1 ? [a, b] : [+(Math.ceil((a * k) / g - 1e-9) * g).toFixed(4), +(Math.floor((b * k) / g + 1e-9) * g).toFixed(4)]; if (!d) return [lo, hi]; // to the finest that a value is kept to, or a corner that was scaled comes out over its own limit
  if (f.key === 'throatD' && d.port.kind === 'sticks') return [lo, Math.max(lo, Math.min(hi, down(throatMax(d), 0.1)))]; // the closure has to have room round it
  if (f.key === 'exitD' && nozzlesOf(d) > 1) return [lo, Math.min(hi, down(exitMax(d), 0.1))]; // the ring of exits stays behind the case
  if ((f.key === 'points' || f.key === 'slots') && countOf(d.port) && countOf(d.rear?.port)) return [3, 10]; // a number that both ports can have
  if (f.key === 'hotInsulation') return [d.insulation, Math.max(hi, d.insulation)]; if (f.key === 'draft') return [0.5, Math.max(0.5, hi)];
  if (f.key === 'grooves.d') { const top = Math.min(hi, topOf(d)); return [Math.min(top, Math.ceil((d.port.kind === 'circular' ? d.port.d : lo) + 20 * (d.caseOd / 200) - 1e-9)), top]; }
  if (f.key === 'front.size') return d.front?.kind === 'bolts' ? [3, Math.max(4, Math.min(56, Math.round(0.09 * d.caseOd)))] : [2, Math.max(3, Math.round(0.07 * d.caseOd))]; if (f.key === 'front.n') { const z = frontOf({ ...d, front: { ...d.front!, n: undefined } })!.size; return [8, Math.max(8, d.front?.kind === 'bolts' ? flangeRoom(d.caseOd, z) : 2 * Math.floor(pinRoom(caseRi(d), z) / 2))]; }
  if (f.key === 'pins.size' && (d.caseOd < 80 || d.caseOd > 400)) return pinSpan(d.caseOd, caseRi(d));
  if (f.key === 'pins.n' && d.caseOd > 400) return [lo, Math.max(lo, Math.min(pinsMost(d.caseOd), 2 * Math.floor(pinRoom(caseRi(d), pinsOf(d).size) / 2)))];
  if (f.key === 'pins.size') return [lo, Math.max(lo, Math.min(hi, Math.floor((2 * Math.PI * caseRi(d)) / 20)))]; // so that 8 pins find room (pinRoom)
  if (f.key === 'pins.n') return [lo, Math.max(lo, Math.min(hi, 2 * Math.floor(pinRoom(caseRi(d), pinsOf(d).size) / 2)))];
  return [lo, hi];
}
/** A value of a size, in the range of this motor and in whole steps. */
const hold = (d: MotorDesign, key: string, v: number) => { const f = fieldOf(key.replace(/^rear\.(?!share)/, '')), [lo, hi] = rangeOf(f, d), step = gridOf(f, d); return +(Math.round(Math.min(hi, Math.max(lo, v)) / step) * step).toFixed(4); };
export function getField(d: MotorDesign, key: string): number {
  if (key === 'n') return +burnLaw(d).n.toFixed(4);
  if (key === 'r7') { const b = burnLaw(d); return +(b.a * 7 ** b.n).toFixed(2); }
  if (key === 'dome') return d.dome ?? 0.5; if (key === 'domeWall') return domeWallOf(d); if (key === 'segments') return d.segments ?? 1; if (key === 'ends') return d.ends ?? 0; if (key === 'endInsulation') return +endInsulOf(d).toFixed(2); if (key === 'aftInsulation') return +aftInsulOf(d).toFixed(2);
  if (FIELDS.some((f) => f.key === key && f.within === 'mix')) return num(propOf(d))[key];
  if (key.startsWith('front.')) { const s = frontOf(d); return s ? +({ t: s.t, corner: s.corner, h: s.h, g: s.g, le: s.le, size: s.size, n: s.n, rise: s.rise, run: d.front!.run ?? RING_RUNOUT[s.side] } as Record<string, number>)[key.slice(6)].toFixed(2) : NaN; } if (key === 'plug.hole') return +holeOf(d).toFixed(2);
  if (key.startsWith('pins.')) return num(pinsOf(d))[key.slice(5)]; if (key === 'tubeA') return d.tubeA ?? 3; if (key === 'insertT') return d.insertT ?? 1; if (key === 'open' || key === 'fillet') return star(d.port)?.[key] ?? 0; if (key === 'round') return d.port.kind === 'drawn' ? (d.port.round ?? 0) : NaN; if (key === 'rear.share') return d.rear?.share ?? NaN;
  if (key.startsWith('rear.')) return d.rear ? (num(d.rear.port)[key.slice(5)] ?? (d.rear.port.kind === 'star' ? 0 : NaN)) : NaN; if (key.startsWith('grooves.')) return d.grooves ? num(d.grooves)[key.slice(8)] : NaN; if (key.startsWith('mount.')) return d.mount ? (num(d.mount)[key.slice(6)] ?? NaN) : NaN;
  if (key.startsWith('profile.')) return d.profile ? num(d.profile)[key.slice(8)] : NaN;
  return key in d.port ? num(d.port)[key] : num(d)[key];
}
/** The widest port that leaves propellant at the case, mm: under the thicker of two insulations, and at the end where the core is thickest. */
const topOf = (d: MotorDesign) => Math.floor((d.hotInsulation ? 2 * (caseRi(d) - Math.max(d.insulation, d.hotInsulation)) : grainOd(d)) - 4 * (d.caseOd / 200) - 2 * (d.draft ?? 0));
/** A port that can be drawn inside `top`. */
function inside(p: Port, top: number, k: number): Port {
  const port = { ...p }, whole = (v: number) => Math.floor(v + 1e-9);
  if (port.kind === 'star') { port.tipD = Math.min(port.tipD, top); port.valleyD = Math.min(port.valleyD, whole(port.tipD - 6 * k)); if (port.open || port.fillet) { const q = soundPort(port) as typeof port; if (q.open) port.open = q.open; else delete port.open; if (q.fillet) port.fillet = q.fillet; else delete port.fillet; } else { delete port.open; delete port.fillet; } }
  if (port.kind === 'slots') { port.slotD = Math.min(port.slotD, top); port.coreD = Math.min(port.coreD, whole(port.slotD - 6 * k)); port.slotW = Math.min(port.slotW, Math.floor(((Math.PI * port.coreD * 0.85) / port.slots) * 2) / 2); }
  if (port.kind === 'circular') port.d = Math.min(port.d, top);
  if (port.kind === 'rod') { port.boreD = Math.min(port.boreD, top); port.rodD = Math.min(port.rodD, whole(port.boreD - 8 * k)); } // gas has to pass between the two
  if (port.kind === 'sticks') { port.stickD = Math.min(port.stickD, Math.floor(2 * stickRoom(port.sticks, top / 2)) / 2); port.stickBore = Math.min(port.stickBore, Math.floor(2 * (port.stickD - 6 * k)) / 2); }
  if (port.kind === 'drawn') { const q = soundPort({ ...port, pts: port.pts.map(([u, r]): [number, number] => [u, Math.min(top / 2, Math.max(10 * k, r))]) }) as typeof port; if (!q.round) delete q.round; if (!q.curve) delete q.curve; return q; }
  return port;
}
const NEW = ['rear', 'grooves', 'draft', 'hotInsulation', 'nozzles', 'contour', 'submerged', 'tubeL', 'tubeA', 'pins', 'mount', 'profile'] as const;
/**
 * Keep a design drawable: the ports stay inside the charge, and the cone opens after the throat. Of two choices that exclude each other the first one stays: an end burner over all shapes of a port,
 * a second port over grooves, both over segments, several nozzles over a submerged one, and that over a blast tube. A charge that is put in whole needs a smooth bore, so it goes over two thicknesses of insulation. What goes with a choice goes when the choice does.
 */
export function tidy(real: MotorDesign): MotorDesign {
  if (real.front || real.plug) { const { front, plug, ...rest } = real, e = tidy(rest); return foreheld({ ...e, ...(front ? { front } : {}), ...(plug ? { plug } : {}) }); } const d = real;
  if (isFine(d)) return fitPins(finely(d, tidy), pinsOf(d));
  const k = d.caseOd / 200, exit = (v: number) => Math.max(v, +(d.throatD + 18.4 * k).toFixed(1)); if (d.port.kind !== 'end' && !(isFree(d.port) && d.segments) && d.joint !== 'pins' && !NEW.some((q) => d[q] !== undefined)) return { ...d, port: inside(d.port, topOf(d), k), ...(d.port.kind === 'sticks' ? { throatD: Math.min(d.throatD, rangeOf(fieldOf('throatD'), d)[1]) } : {}), exitD: exit(d.exitD) };
  const e: MotorDesign = { ...d }, drop = (...keys: (keyof MotorDesign)[]) => { for (const q of keys) delete e[q]; }, on = (v?: number) => v !== undefined && v > 0;
  if (e.port.kind === 'end') drop('rear', 'grooves', 'draft', 'hotInsulation', 'segments', 'ends'); if (isFree(e.port)) drop('rear', 'grooves', 'draft', 'hotInsulation', 'segments'); if (e.rear) drop('grooves', 'segments'); if (e.grooves && (e.port.kind !== 'circular' || !(e.grooves.n >= 1))) drop('grooves'); if (e.grooves) drop('segments');
  if (!on(e.draft) || (e.segments ?? 1) > 1) drop('draft'); if (!on(e.hotInsulation) || !((e.segments ?? 1) > 1 || e.ends || e.rear || e.grooves)) drop('hotInsulation');
  if (!(nozzlesOf(e) > 1)) drop('nozzles'); if (e.nozzles || !on(e.submerged)) drop('submerged'); if (e.nozzles || e.submerged || !on(e.tubeL)) drop('tubeL', 'tubeA'); if (!on(e.contour)) drop('contour'); if (e.joint !== 'pins') drop('pins');
  if (e.profile) { const p = soundProfile(e.profile); if (p) { e.profile = p; drop('contour'); } else drop('profile'); }
  if (isFree(e.port)) drop('mount'); if (e.mount) drop('hotInsulation'); if (e.hotInsulation) e.hotInsulation = Math.max(e.hotInsulation, e.insulation); const n = countOf(e.port) && countOf(e.rear?.port) ? Math.min(10, Math.max(3, countOf(e.port))) : 0, same = (p: Port): Port => (!n ? p : p.kind === 'star' ? { ...p, points: n } : p.kind === 'slots' ? { ...p, slots: n } : p), top = topOf(e);
  if (e.grooves && e.port.kind === 'circular') { const most = Math.min(Math.floor(176 * k + 1e-9), top), g = Math.min(most, Math.max(e.grooves.d, Math.ceil(e.port.d + 20 * k - 1e-9))); e.grooves = { ...e.grooves, d: g }; e.port = { ...e.port, d: Math.min(e.port.d, Math.floor(g - 20 * k + 1e-9)) }; }
  e.port = inside(same(e.port), top, k); if (e.rear) e.rear = { ...e.rear, port: inside(same(e.rear.port), top, k) };
  if (e.joint === 'pins') { const p = pinsOf(e), size = hold({ ...e, pins: { n: 8, size: 5 } }, 'pins.size', p.size); e.pins = { size, n: 8 }; e.pins = { n: hold(e, 'pins.n', p.n), size }; }
  if (e.port.kind === 'sticks') e.throatD = Math.min(e.throatD, rangeOf(fieldOf('throatD'), e)[1]); e.exitD = exit(e.exitD); if (nozzlesOf(e) > 1) e.exitD = Math.min(e.exitD, rangeOf(fieldOf('exitD'), e)[1]); return e;
}
/** The front end with sizes that this motor can have (front.ts). It is held at its own size, also in a small motor, whose other rules work ten times as large. A size that comes out as the one that is worked out anyway stays, because the player has set it. */
function foreheld(d: MotorDesign): MotorDesign {
  const { front: f, plug: p, ...rest } = d, e: MotorDesign = rest; if (p) e.plug = {}; const s = f && soundFront(rest, f); if (s) { e.front = { kind: s.kind, ...(s.lid ? { lid: s.lid } : {}), ...(s.ring ? { ring: s.ring } : {}) }; for (const k of FRONT_SIZES) if (s[k] !== undefined) e.front[k] = k === 'size' && s.kind === 'bolts' ? nearBolt(hold(e, 'front.size', s[k]!)) : hold(e, `front.${k}`, s[k]!); }
  if (p?.hole !== undefined) { const v = hold(e, 'plug.hole', p.hole); if (Math.abs(v - usualHole(e.caseOd)) >= 0.51 * gridOf(fieldOf('plug.hole'), e)) e.plug = { hole: v }; } return e;
}
/**
 * Set one dimension, held to its range and step. A star tip or slot tip stays at least 6 mm (in diameter) outside the core.
 * A new diameter scales the wall, the port and the insulation with it. `steady` also resizes the nozzle after a change of
 * diameter or length, so that the ratio of burning area to throat area, and with it the pressure, stays about the same. The burning face
 * of an end burner does not grow with its length, so then its nozzle stays as it is.
 */
export function setField(d: MotorDesign, key: string, v: number, sandbox = false, steady = false): MotorDesign {
  const e = sized(d, key, v, sandbox, steady); return e.make && e.caseOd !== d.caseOd && isAdded(e.make.route) && !addedFor(e.caseMat ?? 'd6ac', e.caseOd).includes(e.make.route) ? setMake(e, {}) : e; // a printed case has to fit its bed, so another diameter can take that route away
}
function sized(d: MotorDesign, key: string, v: number, sandbox: boolean, steady: boolean): MotorDesign {
  if (Number.isFinite(v) && (key === 'caseOd' ? sandbox && isFine(d, hold(d, key, v)) : isFine(d) && (fieldOf(key)?.port || key.startsWith('rear.')))) return setFine(d, key, v, sandbox, steady);
  const f = fieldsOf(d, sandbox).find((q) => q.key === key);
  if (!f || !Number.isFinite(v)) return d;
  const x = hold(d, key, v);
  if (f.within === 'burn') return { ...d, burn: { r7: getField(d, 'r7'), n: getField(d, 'n'), [key]: x } };
  if (f.within === 'mix') return { ...d, mix: { ...d.mix, [key]: x } };
  if (key === 'caseOd' || key === 'grainLength') {
    const k = key === 'caseOd' ? x / d.caseOd : 1, held = (q: string, to: number, e: MotorDesign) => hold(e, q, to);
    let e: MotorDesign = { ...d, [key]: x };
    if (k !== 1) e = { ...e, port: scalePort(d.port, k), wall: held('wall', d.wall * k, e), insulation: held('insulation', d.insulation * k, e), grainLength: held('grainLength', d.grainLength, e), ...(d.endInsulation !== undefined ? { endInsulation: held('endInsulation', d.endInsulation * k, e) } : {}) };
    if (k !== 1 && isFree(e.port)) for (const f of LATER) if (f.port === e.port.kind) e = { ...e, port: { ...e.port, [f.key]: hold(e, f.key, num(e.port)[f.key]) } as Port };
    if (k !== 1) { // the sizes of the choices: what scales is said in size.ts
      const s = scaled(d, k); if (s.rear) e.rear = { ...s.rear, port: scalePort(d.rear!.port, k) }; if (s.grooves) e.grooves = { n: s.grooves.n, width: hold(e, 'grooves.width', s.grooves.width), d: r1(s.grooves.d, 1) };
      e.port = cornered(e, e.port); if (e.rear) e.rear = { ...e.rear, port: cornered(e, e.rear.port) };
      if (d.front) e.front = { ...scaledFront(d.front, k), ...(d.front.size ? { size: d.front.size * k } : {}) }; if (d.plug) e.plug = s.plug;
      if (s.draft) e.draft = hold(e, 'draft', s.draft); if (s.hotInsulation) e.hotInsulation = held('hotInsulation', s.hotInsulation, e); if (s.aftInsulation) e.aftInsulation = held('aftInsulation', s.aftInsulation, e); if (s.mount) e.mount = heldMount(e, s.mount); if (d.pins) e.pins = { ...d.pins, size: Math.round(d.pins.size * k) };
    }
    if (k !== 1 && d.bolts) { const sizes = boltSizes(e); e = setBolts(e, { size: sizes.find((q) => q >= d.bolts!.size * k - 0.6) ?? sizes[sizes.length - 1] }); }
    const g = d.port.kind === 'end' ? k : Math.sqrt((k * e.grainLength) / d.grainLength), s = steady ? g : 1;
    return tidy({ ...e, throatD: held('throatD', d.throatD * s, e), exitD: held('exitD', d.exitD * s, e) });
  }
  if (key === 'open' || key === 'fillet') return tidy({ ...d, port: { ...d.port, [key]: x } as Port }); if (key === 'rear.share') return { ...d, rear: { ...d.rear!, share: x } };
  if (key.startsWith('rear.')) return tidy({ ...d, rear: { ...d.rear!, port: pushed({ ...d.rear!.port, [key.slice(5)]: x } as Port, key.slice(5), x, d) } }); if (key.startsWith('grooves.')) return tidy({ ...d, grooves: { ...d.grooves!, [key.slice(8)]: x } }); if (key.startsWith('mount.')) return tidy({ ...d, mount: { ...d.mount!, [key.slice(6)]: x } as Mount });
  if (key.startsWith('profile.')) return tidy({ ...d, profile: { ...d.profile!, [key.slice(8)]: x } });
  if (key.startsWith('pins.')) { const { n, size } = pinsOf(d); return tidy({ ...d, pins: { n, size, [key.slice(5)]: x } }); }
  if (key.startsWith('front.')) { const k = key.slice(6) as (typeof FRONT_SIZES)[number], f = { ...d.front! }; delete f[k]; const auto = getField({ ...d, front: f }, key); return tidy({ ...d, front: Math.abs(x - auto) < 0.51 * gridOf(fieldOf(key), d) ? f : { ...f, [k]: x } }); } // the size that is worked out anyway: the same, and it goes with the motor from then on
  if (key === 'plug.hole') { const e = tidy({ ...d, plug: { hole: x } }); if (!d.plug && e.plug?.hole === undefined) delete e.plug; return e; } // the usual hole again, in a motor whose port has no size of its own
  if (key === 'insertT') { const { insertT: _, ...rest } = d; return x < 1 ? { ...rest, insertT: x } : rest; } // the usual one is a motor without the choice
  if (key === 'aftInsulation') { const { aftInsulation: _, ...rest } = d; return Math.abs(x - endInsulOf(d)) < 0.51 * gridOf(f, d) ? rest : { ...rest, aftInsulation: x }; } // as thick as at the ends: the same, and it goes with them from then on
  if (!f.port) return tidy({ ...d, [key]: x });
  return tidy({ ...d, port: pushed({ ...d.port, [key]: x } as Port, key, x, d) });
}
/** A star whose corners stay in their range: rounded up with the rest, they could come out a tenth over it, and a link would then give another motor. */
const cornered = (d: MotorDesign, p: Port): Port => (p.kind === 'star' && p.fillet ? { ...p, fillet: hold(d, 'fillet', p.fillet) } : p);
/** A size of a port, or a diameter, of a motor that is thinner than 80 mm or becomes one: on ten times its size (span.ts). Its bolts and pins are chosen at its own. */
function setFine(d: MotorDesign, key: string, v: number, sandbox: boolean, steady: boolean): MotorDesign {
  const f = fieldsOf(d, sandbox).find((q) => q.key === key); if (!f) return d; const x = hold(d, key, v), p = pinsOf(d);
  const k = key === 'caseOd' ? x / d.caseOd : 1, e = fitPins(finely(d, (q) => setField(q, key, f.scales || key === 'caseOd' ? x * LARGER : x, sandbox, steady)), { n: p.n, size: p.size * k }); if (k === 1) return e; if (!d.bolts) return refine(e);
  const sizes = boltSizes(e); return setBolts(refine(e), { size: sizes.find((q) => q >= d.bolts!.size * k - 0.6) ?? sizes[sizes.length - 1] });
}
/** Every size of a small motor inside its own range and on its own steps: what is ten times as large does not know what is the least that can be made. */
const refine = (d: MotorDesign): MotorDesign => fieldsOf(d, true).filter((f) => f.scales).reduce((e, f) => { const v = getField(e, f.key), x = hold(e, f.key, v); return !Number.isFinite(v) || x === v || ((f.key === 'endInsulation' || f.key === 'aftInsulation') && d[f.key] === undefined) ? e : setFine(e, f.key, x, true, false); }, d);
/** The pins of a joint that has them, at sizes and in a number that find room. */
function fitPins(d: MotorDesign, p: { n: number; size: number }): MotorDesign { if (d.joint !== 'pins') return d; const size = hold({ ...d, pins: { n: 8, size: 2 } }, 'pins.size', p.size); return { ...d, pins: { n: hold({ ...d, pins: { n: 8, size } }, 'pins.n', p.n), size } }; }
/** A sleeve and its gap, or a filler, with sizes that this motor can have. */
export const heldMount = (d: MotorDesign, m: Mount): Mount => { const e = { ...d, mount: m }, of = (key: string, v: number) => hold(e, `mount.${key}`, v); return m.kind === 'loose' ? { kind: 'loose', sleeve: of('sleeve', m.sleeve), gap: of('gap', m.gap) } : { kind: 'potted', fill: of('fill', m.fill) }; };
/** A port of which one size has just been set: the other one gives way. */
function pushed(port: Port, key: string, x: number, d: MotorDesign): Port {
  const gap = Math.ceil(6 * (d.caseOd / 200) - 1e-9);
  if (port.kind === 'star') { if (key === 'valleyD') port.tipD = Math.max(port.tipD, x + gap); else port.valleyD = Math.min(port.valleyD, port.tipD - gap); }
  if (port.kind === 'slots') { if (key === 'coreD') port.slotD = Math.max(port.slotD, x + gap); else port.coreD = Math.min(port.coreD, port.slotD - gap); port.slotW = Math.min(port.slotW, Math.floor(((Math.PI * port.coreD * 0.85) / port.slots) * 2) / 2); }
  if (port.kind === 'rod' && key === 'rodD') port.boreD = Math.max(port.boreD, x + Math.ceil(8 * (d.caseOd / 200) - 1e-9));
  if (port.kind === 'sticks' && key === 'stickBore') port.stickD = Math.max(port.stickD, Math.ceil(2 * (x + 6 * (d.caseOd / 200)) - 1e-9) / 2);
  return port;
}
/** The radii between which the corners of a drawn port stay, mm: room for a core at the axis, and propellant left at the case. */
export const cornerRange = (d: MotorDesign): [number, number] => [10 * (d.caseOd / 200), topOf(d) / 2];
/** A drawn port with other corners: [share, radius in mm] each. They come out in order, inside the charge, and seen from the axis. */
export const setCorners = (d: MotorDesign, pts: [number, number][], curve = d.port.kind === 'drawn' && !!d.port.curve): MotorDesign => (d.port.kind === 'drawn' ? tidy({ ...d, port: { ...d.port, pts: pts.map(([u, r]): [number, number] => [u, r1(r, isFine(d) ? 0.01 : 0.1)]), curve } }) : d);

/** Size the throat, and the exit with it, for a peak pressure (MPa) at 20 °C, as far as the ranges allow. */
export function sizeThroat(d: MotorDesign, peak: number, bb = burnBackOf(d)): MotorDesign {
  let e = d; for (let i = 0; i < 6; i++) { const k = (fire(e, { tempC: T_REF, holds: true }, bb).peak / peak) ** ((1 - propOf(e).n) / 2); e = setField(e, 'throatD', e.throatD * k, true); }
  return setField(e, 'exitD', (d.exitD * e.throatD) / d.throatD, true);
}

/**
 * A sandbox design made to fit the contract. The shape, the materials and the closure stay as they are. Only the diameter is
 * the customer's: the motor is scaled to it, and the charge gets the length that holds the same propellant. Changed
 * propellant values go back to stock. `kept` says what changed, for the player to read.
 */
export function toContract(d: MotorDesign, o: Order = CONTRACT): { design: MotorDesign; kept: string[] } {
  const kept: string[] = [], D = o.od; let c = d;
  if (d.caseOd !== D) {
    const want = d.grainLength * (d.caseOd / D) ** 2; c = setField(d, 'caseOd', D, true, true); c = setField(c, 'grainLength', want, true, true);
    const held = Math.abs(c.grainLength / want - 1) < 0.05 ? 'for about the same propellant' : c.grainLength < want ? 'the longest that is allowed, and holds less propellant' : 'the shortest that is allowed, and holds more propellant';
    kept.push(`Diameter: ${D} mm, not ${d.caseOd} mm, because the customer needs that. The motor was scaled, and its charge ${c.grainLength === d.grainLength ? `stays ${c.grainLength} mm long` : `is now ${c.grainLength} mm long instead of ${d.grainLength} mm`}, ${held}.`);
  }
  if (d.burn || d.mix) { c = { ...c }; delete c.burn; delete c.mix; delete c.mixName; kept.push(`Propellant: ${propOf(c).name} with its stock values. A contract allows only the listed ones, so ${d.mixName ? `“${d.mixName}” stays` : 'your changed values stay'} in the sandbox.`); }
  if (!FRONTS_IN_ORDERS && (c.front || c.plug)) { const { front, plug: _, ...rest } = c; c = rest; kept.push(front ? 'Front end: a closed dome with the usual port. Contracts take the other fronts from their next version, so that you and your rival choose from the same ones.' : 'Igniter port: the usual one. Contracts take the lighter port from their next version, so that you and your rival have the same one.'); }
  const was = d.make?.route; if (was && isAdded(was)) { // a printed or deposited case: not every order takes one, and not every diameter fits the bed
    if (c.make && isAdded(c.make.route) && !addedOpen(o)) c = setMake(c, { ...usualMake(c.caseMat ?? 'd6ac'), proof: c.make.proof, charge: c.make.charge });
    if (makeOf(c).route !== was) kept.push(`Route of the case: ${ROUTES[makeOf(c).route].name.toLowerCase()}, not ${ROUTES[was].name.toLowerCase()}. ${addedOpen(o) ? `A case of ${D} mm does not fit the powder bed.` : printOf(o) || 'This contract is made by the four usual routes.'}`);
  }
  return { design: c.make ? setMake(c, {}) : c, kept };
}

/**
 * Do contracts take a front that is no dome, and the lighter port? Not yet: the rivals of this version have only the dome with the heavy port, and at 200 mm that is 1.7 kg of steel. So toContract() puts the usual front back, the lists leave these choices out
 * (offered in options.ts), and the weekly table refuses a motor that has one (motorFor in league.ts). It goes true with a new GENERATOR (orders.ts) whose rivals choose from the same fronts, and with no other change.
 */
export const FRONTS_IN_ORDERS: boolean = false;
/** The lists to choose from, and the design key of each. */
export const CHOICES = { insul: INSULATION, insert: INSERTS, coneMat: CONES, closureMat: CLOSURES, sealMat: SEALS, propellant: PROPELLANTS } as const;
export type ChoiceKey = keyof typeof CHOICES;
export function choose(d: MotorDesign, key: ChoiceKey | 'caseMat' | 'joint', v: string): MotorDesign {
  if (key === 'caseMat') return setMetal(d, v);
  if (key === 'joint') { if (v !== 'flange' && v !== 'thread' && v !== 'pins') return d; const { pins: _, ...e } = d; return v === 'pins' ? tidy({ ...e, joint: v }) : { ...e, joint: v }; } // the pins come and go with their joint
  if (!Object.hasOwn(CHOICES[key], v)) return d;
  const e = { ...d, [key]: v }; if (key === 'propellant') { delete e.burn; delete e.mix; delete e.mixName; } return e; // a new propellant comes with its own numbers
}
/** Most bolts that fit round the flange, at 2.2 diameters apart. */
export const boltRoom = (d: MotorDesign, size: number) => Math.max(4, Math.floor((Math.PI * (d.caseOd + 19 * (d.caseOd / 200))) / (2.2 * size)));
export const boltSizes = (d: MotorDesign) => threadsFor(d.caseOd, Object.keys(BOLT_AREA).map(Number)); // the head has to fit on the flange
export function setBolts(d: MotorDesign, b: Partial<NonNullable<MotorDesign['bolts']>>): MotorDesign {
  const q = { ...(d.bolts ?? SANDBOX.bolts!), ...b }, sizes = boltSizes(d); if (!sizes.includes(q.size)) q.size = sizes[sizes.length - 1]; if (!Object.hasOwn(BOLT_CLASS, q.cls)) q.cls = '10.9';
  return { ...d, bolts: { n: Math.max(4, Math.min(boltRoom(d, q.size), Math.round(q.n) || 4)), size: q.size, cls: q.cls } };
}

/** Words for the case. An empty name takes them off. */
export const nameIt = (d: MotorDesign, name: string): MotorDesign => { const { name: _, ...rest } = d, s = name.replace(/[^\p{L}\p{N} .,&+\-/]/gu, '').trim().slice(0, 18); return s ? { ...rest, name: s } : rest; };
export const paintIt = (d: MotorDesign, key: string): MotorDesign => { const { paint: _, ...rest } = d; return key !== 'bare' && Object.hasOwn(PAINTS, key) ? { ...rest, paint: key } : rest; };

/** A design from outside, such as a shared link: every value goes through its range. Returns null if it is not a design. What it does not know it leaves out, and a field that is not there is the motor without that choice. */
export function readDesign(v: unknown): MotorDesign | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>, group = (k: string) => (o[k] && typeof o[k] === 'object' ? o[k] : {}) as Record<string, unknown>, port = group('port'), kind = port.kind as Port['kind'], is = (q: unknown): q is number => Number.isFinite(q);
  if (kind !== 'end' && !Object.hasOwn(PORTS, String(kind))) return null;
  let d: MotorDesign = { ...SANDBOX };
  if (typeof o.caseOd === 'number') d = setField(d, 'caseOd', o.caseOd, true);
  d = setPort(d, kind);
  for (const k of [...Object.keys(CHOICES), 'caseMat', 'joint'] as (ChoiceKey | 'caseMat' | 'joint')[]) if (typeof o[k] === 'string') d = choose(d, k, o[k] as string);
  if ([2, 3, 4, 6].includes(o.nozzles as number)) d = { ...d, nozzles: o.nozzles as number };
  if (o.make && typeof o.make === 'object') d = setMake(d, o.make as Partial<Make>); // after the material, which says what is allowed
  // the outer dimensions first, because the inner ones are held inside them
  for (const f of fieldsOf(d, true)) { if (f.key === 'caseOd') continue; const q = f.port ? port[f.key] : f.within ? group(f.within)[f.key] : o[f.key]; if (typeof q === 'number') d = f.key === 'grainLength' ? { ...d, grainLength: setField(d, f.key, q, true).grainLength } : setField(d, f.key, q, true); }
  // The choices that came later. All sizes of a shape are read first, and then its rules are applied once, so the order does not count, and reading twice changes nothing
  const of = (key: string, q: unknown, was: number) => hold(d, key, is(q) ? q : was), wide = (p: Port, from: Record<string, unknown>): Port => (p.kind === 'star' && (is(from.open) || is(from.fillet)) ? { ...p, open: of('open', from.open, 0), fillet: of('fillet', from.fillet, 0) } : p);
  if (kind === 'drawn' && Array.isArray(port.pts)) { const pts = (port.pts as unknown[]).filter((q): q is [number, number] => Array.isArray(q) && is(q[0]) && is(q[1])).slice(0, DRAWN_MOST); if (pts.length > 1) d = { ...d, port: { ...(d.port as Extract<Port, { kind: 'drawn' }>), pts: pts.map(([u, r]) => [u, r]), curve: port.curve === true } }; }
  d = { ...d, port: wide(d.port, port) }; const rear = group('rear'), aft = (rear.port && typeof rear.port === 'object' ? rear.port : {}) as Record<string, unknown>, cut = group('grooves');
  if (kind !== 'end' && !isFree(d.port) && (aft.kind === 'star' || aft.kind === 'circular' || aft.kind === 'slots')) { const p = rearPort(d, aft.kind); d = { ...d, rear: { share: of('rear.share', rear.share, 0.25), port: wide(Object.fromEntries(Object.entries(p).map(([a, v]) => [a, a === 'kind' ? v : of(`rear.${a}`, aft[a], v as number)])) as unknown as Port, aft) } }; }
  if (is(cut.n) && cut.n >= 1) d = { ...d, grooves: { n: of('grooves.n', cut.n, 1), width: of('grooves.width', cut.width, 10 * (d.caseOd / 200)), d: of('grooves.d', cut.d, 0.75 * d.caseOd) } };
  const m = group('mount'), usual = (v: unknown, was: number) => (is(v) ? v : was * (d.caseOd / 200)); if (m.kind === 'loose') d = { ...d, mount: heldMount(d, { kind: 'loose', sleeve: usual(m.sleeve, MOUNTS.loose.sleeve), gap: usual(m.gap, MOUNTS.loose.gap) }) }; else if (m.kind === 'potted') d = { ...d, mount: heldMount(d, { kind: 'potted', fill: usual(m.fill, MOUNTS.potted.fill) }) };
  for (const key of ['draft', 'hotInsulation', 'contour', 'submerged', 'tubeL'] as const) if (is(o[key]) && (o[key] as number) > 0) d = { ...d, [key]: hold(d, key, o[key] as number), ...(key === 'tubeL' ? { tubeA: of('tubeA', o.tubeA, 3) } : {}) };
  if (is(o.insertT)) d = setField(d, 'insertT', o.insertT, true); { const p = soundProfile(o.profile); if (p) d = { ...d, profile: p }; }
  d = tidy(d);
  const own = (d.burn || d.mix) && cleanName(o.mixName); if (own) d = { ...d, mixName: own }; if (typeof o.name === 'string') d = nameIt(d, o.name); if (typeof o.paint === 'string') d = paintIt(d, o.paint);
  { const q = group('front'), p = o.plug && typeof o.plug === 'object' ? (o.plug as Record<string, unknown>) : null; if (typeof q.kind === 'string') d = tidy({ ...d, front: q as unknown as Front }); if (p) d = tidy({ ...d, plug: is(p.hole) && p.hole > 0 ? { hole: p.hole } : {} }); }
  const b = group('bolts'), pins = group('pins'); if (d.joint === 'pins') { d = tidy({ ...d, pins: { n: 8, size: of('pins.size', pins.size, 0.05 * d.caseOd) } }); d = tidy({ ...d, pins: { ...d.pins!, n: of('pins.n', pins.n, 12) } }); }
  return setBolts(d, { ...(typeof b.n === 'number' ? { n: b.n } : {}), ...(typeof b.size === 'number' ? { size: b.size } : {}), ...(typeof b.cls === 'string' ? { cls: b.cls } : {}) });
}

/** One text for one motor: the keys in alphabetical order, without its name, without the colour of its paint, and without the name of its propellant. That it is painted counts, because a painted case sends out more heat (heat.ts); a motor without paint has the text that it always had. The order in which the choices were made does not count. For comparing, and for whatever keeps results. */
export const idOf = (d: MotorDesign): string => { const { name: _n, paint: _p, mixName: _m, ...q } = d, r = isPainted(d) ? { ...q, painted: true } : q; return JSON.stringify(r, (_, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v)); };

/** The stock of the first games. A random design picks from it, so that the same numbers go on giving the same motors: a test compares 3000 of them with those of that time. */
const FIRST: Record<ChoiceKey | 'caseMat', string> = { caseMat: 'd6ac maraging s4130 titanium aluminium al2219 cdv tista al6061 inconel carbon aramid glass', insul: 'epdm epdmc nbr silicone', insert: 'graphite fine cc tungsten cphen', coneMat: 'cphen sphen gphen cc', closureMat: 'al ti steel', sealMat: 'fkm epdm nbr vmq', propellant: 'a b c d e f' };
/** A random design for the sandbox, with a charge of one plain shape. randomMotor of options.ts takes the other choices too, and `all` of the stock. `r` gives numbers from 0 to 1. */
export function randomDesign(r: () => number, all = false): MotorDesign {
  const of = (key: ChoiceKey | 'caseMat') => (all ? Object.keys(key === 'caseMat' ? CASE_METALS : CHOICES[key]) : FIRST[key].split(' ')), pick = <T,>(a: readonly T[]) => a[Math.floor(r() * a.length)]; let d = setField(SANDBOX, 'caseOd', 100 + 220 * r(), true, true);
  d = setField(d, 'grainLength', d.caseOd * (2 + 5 * r()), true, true); d = setPort(d, pick(['star', 'circular', 'slots'] as const));
  for (const k of Object.keys(CHOICES) as ChoiceKey[]) d = choose(d, k, pick(of(k)));
  d = choose(choose(d, 'caseMat', pick(of('caseMat'))), 'joint', r() < 0.7 ? 'flange' : 'thread'); d = setField(d, 'dome', 0.4 + 0.6 * r(), true);
  const k = d.caseOd / 200; for (const f of fieldsOf(d, true)) if (f.part === 'charge' && f.port) d = setField(d, f.key, (f.min + (f.max - f.min) * (0.15 + 0.7 * r())) * (f.scales ? k : 1), true);
  if (r() < 0.5) d = setField(d, 'endInsulation', d.insulation * (1.5 + r()), true);
  // a nozzle for about 5 to 10 MPa, and a wall for 1.2 to 2.6 times that
  const p = propOf(d), want = 5 + 5 * r(), bb = burnBackOf(d, 160), A = Math.max(...bb.steps.map((s) => s.burnArea)), kn = knFor(p, want);
  d = setField(d, 'throatD', Math.sqrt((4 * A) / kn / Math.PI), true); d = setField(d, 'exitD', d.throatD * (2.2 + 0.9 * r()), true);
  d = setField(d, 'wall', ((1.2 + 1.4 * r()) * want * d.caseOd) / 2 / (d.uts * d.jointEff), true);
  d = setField(d, 'domeWall', Math.max(1, 0.6 + r()), true); d = setBolts(d, { size: pick(boltSizes(d)), cls: pick(Object.keys(BOLT_CLASS)) }); return setBolts(d, { n: boltRoom(d, d.bolts!.size) * (0.4 + 0.6 * r()) });
}

/** A sum typed into a dimension box: numbers with + − * / and brackets. NaN if it is anything else. A comma is a decimal point, but before three digits it stands in the thousands, as the tables write them: 1,000 is a thousand and not 1. */
export function evaluate(text: string): number {
  const s = text.replace(/(^|[^\d.,])([1-9]\d{0,2}),(?=\d{3}(?![\d,]))/g, '$1$2').replace(/,/g, '.').replace(/[×x]/g, '*').replace(/[−–]/g, '-').replace(/÷/g, '/').replace(/\s*(mm|°)\s*$/, '').replace(/\s+/g, '');
  let i = 0;
  const atom = (): number => {
    if (s[i] === '-') { i++; return -atom(); }
    if (s[i] === '(') { i++; const v = sum(); if (s[i++] !== ')') return NaN; return v; }
    const m = /^(\d+\.?\d*|\.\d+)/.exec(s.slice(i)); if (!m) return NaN;
    i += m[0].length; return +m[0];
  };
  const product = (): number => { let v = atom(); while (s[i] === '*' || s[i] === '/') v = s[i++] === '*' ? v * atom() : v / atom(); return v; };
  const sum = (): number => { let v = product(); while (s[i] === '+' || s[i] === '-') v = s[i++] === '+' ? v + product() : v - product(); return v; };
  const v = s && s.length < 60 ? sum() : NaN;
  return i === s.length && Number.isFinite(v) ? v : NaN;
}

const burns = new Map<string, BurnBack>();
/**
 * The burn-back of a design. `n` is only the fineness of its picture: the curve is exact. `nodes`: the steps of a charge whose shape changes along the way, 32 while a size is dragged. The last few are
 * kept, by the charge as cast (chargeOf): a new nozzle, material, name or paint leaves it as it was. The result is shared, so do not write into it.
 * A charge whose shape changes has no picture: with n under 100, as the orders ask, burnBackFor gives it the quick march of 32 steps, whose peak is up to 1.7% low. It is kept under a name of its own. Under that of the full march, whoever asks next for the same charge would be given the quick one.
 */
export const burnBackOf = (d: MotorDesign, n = 240, nodes = 96): BurnBack => {
  const plain = isPlain(d), c = chargeOf(d), key = `${plain ? n : `z${n < 100 ? 32 : nodes}`} ${JSON.stringify(c)}`, b = burns.get(key) ?? (plain || nodes >= 96 ? burnBackFor(d, 160, n) : burnBack3(c, 12, nodes)); burns.delete(key); burns.set(key, b); if (burns.size > 8) burns.delete(burns.keys().next().value!); return b;
};

/** The burn that the page has worked out for the motor on its bench, kept with that motor. Another motor that comes, with another contract, from the history or by a link, is never read with it: until the page has burned that one too, its own burn is worked out here. */
export const makeBurns = () => { let of: MotorDesign | null = null, kept: BurnBack | null = null; return { keep(d: MotorDesign, b: BurnBack) { of = d; kept = b; }, /** Null until the page has burned its first motor. */ of: (d: MotorDesign): BurnBack | null => (!kept || of === d ? kept : burnBackOf(d)), get any() { return !!kept; } }; };

/** Mass of the case tube, its insulation and the charge, kg, for the lessons. The domes, closures and nozzle are left out: massOf has them all. */
export function tubeMass(d: MotorDesign, propMass: number) {
  const ro = d.caseOd / 2, ri = caseRi(d), rg = liningOd(d) / 2, L = d.grainLength;
  const shell = Math.PI * (ro * ro - ri * ri) * L * 1e-9 * d.caseRho, liner = Math.PI * (ri * ri - rg * rg) * L * 1e-9 * insulOf(d).heat.rho;
  return { shell, liner, propMass, total: shell + liner + propMass };
}

/** The hottest that the case may get, °C: the limit of the customer, or of the case material if that is lower. */
export const caseLimit = (d: MotorDesign, o: Order = CONTRACT) => Math.min(o.tCase, metalOf(d).maxT);
/** The material of the case stands less heat than the order allows, so the limit of the line is its own. The line says so in the few words that its row has room for, and in full when it is opened: a limit that changes with a material looked like a mistake. */
export const ownLimit = (d: MotorDesign, o: Order = CONTRACT) => metalOf(d).maxT < o.tCase;
/** The hottest that the ring at the nozzle end may get after the burn, °C. Nothing loads it then, so a metal may get hotter there than round the charge. The end of a wound case is held in resin, and a resin that has gone soft lets go of it: so there the limit of the material stays. Infinity: the contract has none. */
/** GAME. How hot the ring at the nozzle end may get after the burn in nearly every contract, °C (insulation.mdx gives the reasons). The first contract of all does not speak of it: six lines are enough to begin with. */
export const RING = 250;
export const ringLimit = (d: MotorDesign, o: Order = CONTRACT) => (o.tRing === undefined ? Infinity : metalOf(d).look === 'wound' ? Math.min(o.tRing, metalOf(d).maxT) : o.tRing);
/** What to say at the moment a change of the motor changes that limit: which it is now, and why. '' while it stays. */
export function limitSays(from: MotorDesign, to: MotorDesign, o: Order = CONTRACT): string {
  const was = caseLimit(from, o), is = caseLimit(to, o); if (was === is) return ''; const name = metalOf(to).name.replace(/, no weld$/, '');
  return ownLimit(to, o) ? `The limit of “${LINE_NAMES.heat.name}” is ${is} °C now: ${name} stands no more. The contract allows ${o.tCase} °C.` : `The limit of “${LINE_NAMES.heat.name}” is the ${is} °C of the contract again: ${name} stands that.`;
}

/** A line of an order before anything is fired: the limit with its unit, `when` it holds, and `say`, what it means. `label` is its plain name, and `term` what an engineer calls it (linenames.ts). `need` is the limit as a number, in the unit that is shown. */
export interface Line { key: string; label: string; term: string; limit: string; when: string; need: number; better: 'more' | 'less'; say: string; page: string }
export interface Check extends Line { value: string; is: number; pass: boolean; working: string[] }
export interface Review { checks: Check[]; pass: boolean; nominal: Firing; hot: Firing; cold: Firing; mass: Mass } // mass: the whole loaded motor, as drawn

/** A temperature as it is written: +60 °C, −40 °C, 0 °C. */
export const degrees = (t: number) => `${t > 0 ? '+' : t < 0 ? '−' : ''}${Math.abs(t)} °C`;
/** The lines of an order. The heat line depends on the case of the design, because some materials take less than the customer allows. */
export function linesOf(o: Order = CONTRACT, d?: MotorDesign): Line[] {
  const hot = degrees(o.tHot), cold = degrees(o.tCold), coat = !d || metalOf(d).look === 'wound' ? '' : isPainted(d) ? ', painted' : ownLimit(d, o) ? ', bare' : ', bare metal' /* paint sends out more heat, so a painted case stays cooler (heat.ts); resin does so by itself */, line = (key: keyof typeof LINE_NAMES, better: Line['better'], need: number, unit: string, when: string, page: string, k = 0, more = ''): Line => { const { name, term, says } = LINE_NAMES[key]; return { key, label: name, term, better, need, limit: `${better === 'more' ? '≥' : '≤'} ${need.toFixed(k)}${unit}`, when, page, say: says + more }; }, places = (v: number) => (Math.abs(v - Math.round(v)) < 1e-9 ? 0 : 1);
  const extra: Record<Extra['key'], (v: number) => Line> = {
    length: (v) => line('length', 'less', v, ' mm', 'front plug to end of the nozzle', 'motor/charge-design'),
    ash: (v) => line('ash', 'less', 100 * v, '%', 'solid particles, share of the exhaust', 'motor/propellant', places(100 * v)),
    burnMin: (v) => line('burnMin', 'more', v, ' s', 'time of the push, fired at +20 °C', 'motor/charge-design', 1),
    burnMax: (v) => line('burnMax', 'less', v, ' s', 'time of the push, fired at +20 °C', 'motor/charge-design', 1),
    wear: (v) => line('wear', 'less', v, '%', 'growth of its opening, fired at +20 °C', 'motor/nozzle', 1),
    skin: (v) => line('skin', 'less', v, ' °C', `its hottest${coat}, fired at ${hot}`, 'motor/insulation'),
    boost: (v) => line('boost', 'more', v, '', 'start ÷ what follows, fired at +20 °C', 'motor/propellant-grain', 2),
    sustain: (v) => line('sustain', 'less', v, '', 'strongest ÷ weakest push, fired at +20 °C', 'motor/propellant-grain', 2),
    tail: (v) => line('tail', 'more', v, ' mm', 'length of the tube behind the case', 'motor/nozzle'),
    thrust: (v) => line('thrust', 'less', v, ' kN', `at any moment, fired at ${hot}`, 'verify/static-firing', places(v)),
  };
  return [
    line('impulse', 'more', o.impulse / 1e3, ' kN·s', `on every day from ${cold.replace(' °C', '')} to ${hot}`, 'motor/propellant-grain', places(o.impulse / 1e3)),
    ...(o.areaRatio >= 9 ? [] : [line('area', 'less', o.areaRatio, '', 'largest ÷ smallest burning surface', 'motor/propellant-grain', 2)]),
    line('burst', 'more', o.burstFactor, '', `× its highest pressure, fired at ${hot}`, 'motor/case-sizing', 2),
    line('heat', 'less', d ? caseLimit(d, o) : o.tCase, ' °C', `${d && ownLimit(d, o) ? 'the material’s limit' : 'its hottest'}${coat}, ${d && ownLimit(d, o) ? '' : 'fired '}at ${hot}`, 'motor/insulation', 0, d && ownLimit(d, o) ? ` Here it does: ${metalOf(d).name.replace(/, no weld$/, '')} stands ${caseLimit(d, o)} °C, and the contract would allow ${o.tCase} °C.` : ''),
    ...(o.tRing === undefined ? [] : [line('ring', 'less', d ? ringLimit(d, o) : o.tRing, ' °C', d && ringLimit(d, o) < o.tRing ? `its resin’s limit, after firing at ${hot}` : `minutes after the burn, fired at ${hot}`, 'motor/transient-thermal', 0, d && ringLimit(d, o) < o.tRing ? ` The end of a wound case is held in resin, and ${metalOf(d).name} stands ${ringLimit(d, o)} °C. With a metal case the contract would allow ${o.tRing} °C.` : '')]),
    line('nozzle', 'more', 0.4, '', `jet ÷ air pressure, fired at ${cold}`, 'motor/nozzle', 1),
    line('port', 'more', 2, '', '× the nozzle’s opening, at ignition', 'motor/erosive-burning', 1),
    ...o.extra.map((e) => extra[e.key](e.limit)),
  ];
}
/** A value with as many decimals as it takes to stand on its own side of the limit: 1.503 against 1.50 is not shown as 1.50. */
const shown = (v: number, q: Line, k: number, unit = '') => { if (!Number.isFinite(v)) return '–'; const ok = (x: number) => (q.better === 'more' ? x >= q.need - 1e-9 : x <= q.need + 1e-9); let n = k; while (n < k + 3 && ok(+v.toFixed(n)) !== ok(v)) n++; return `${v.toFixed(n)}${unit}`; };

/** Check a design against an order. Each check carries its own working, in words and numbers. */
export function review(d: MotorDesign, bb: BurnBack = burnBackOf(d), o: Order = CONTRACT): Review { const s = reviewSteps(d, bb, o); for (;;) { const r = s.next(); if (r.done) return r.value; } }
/** The same check in small steps, one after each firing and after the heat, for a page that must not stall while it works one out (forecast.ts). review() runs them to the end, so there is one check and not two. */
export function* reviewSteps(d: MotorDesign, bb: BurnBack = burnBackOf(d), o: Order = CONTRACT): Generator<void, Review> {
  const nominal = fire(d, { tempC: T_REF }, bb); yield; const hot = fire(d, { tempC: o.tHot }, bb); yield; const cold = fire(d, { tempC: o.tCold }, bb); yield; const HOT = degrees(o.tHot), COLD = degrees(o.tCold);
  const f = (v: number, k = 1) => v.toFixed(k), P = propOf(d), eps = (d.exitD / d.throatD) ** 2, At = (Math.PI * d.throatD ** 2) / 4;
  const low = Math.min(hot.impulse, cold.impulse), held = hot.burst ? fire(d, { tempC: o.tHot, holds: true }, bb) : hot; if (held !== hot) yield; const most = maxExpected(d, held), factor = hot.burstPressure / most.p, still = nominal.burst ? fire(d, { tempC: T_REF, holds: true }, bb) : nominal; if (still !== nominal) yield; const fast = startOf(d, still, bb), ri = caseRi(d), ro = d.caseOd / 2;
  const jet = weakJet(d, cold, bb), J = portToThroat(d, bb), holds = strengths(d), weak = hot.weakest, tMax = caseLimit(d, o);
  const web = mainWeb(bb), gone = webTimes(still, web).first; // the same web and time as in the results: the action time is longer, with the tail in it
  const bond = hotWall(d, held, 0, tMax), wound = metalOf(d).look === 'wound', end = bond.burnEnd, spot = bond[bond.hot], loaded = Math.max(bond.tube.most, bond.ends.most), later = spot.when - end, glow = glowOn(d, held), gain = Math.round(100 * (glow.times - 1)); yield; const ring = ringOf(d, held, bond.ends); yield; // as if it held, when it bursts
  const found: Record<string, () => [is: number, decimals: number, unit: string, working: string[]]> = {
    impulse: () => [low / 1e3, 1, ' kN·s', ['Impulse is the area under the thrust curve: I = ∫ F dt, with F = C_F · p · A_t. The wear of the throat is included.', `At ${COLD}: ${f(cold.impulse / 1e3)} kN·s. At ${HOT}: ${f(hot.impulse / 1e3)} kN·s. The lower one counts.`, `The charge holds ${f(nominal.propMass)} kg.`]],
    area: () => [nominal.areaRatio, 2, '', ['The surface moves back along its own normal, and its area is followed until the flame first reaches the case.', d.port.kind === 'end' ? 'It has no port. The flame moves from the nozzle end to the front, so the area stays that of the whole section.' : bb.cells ? `The port changes along this charge, so the area is followed until the flame is at the case all along, or nine tenths of the charge have burned. Web ${f(Math.min(...bb.cells.map((q) => q.web)))} to ${f(Math.max(...bb.cells.map((q) => q.web)))} mm.` : `Web ${f(bb.web)} mm. A long, thin star starts with more area and stays flatter.`]],
    burst: () => [factor, 2, '', ['Lamé, at the bore: p_burst = σ (r_o² − r_i²) / (r_o² + r_i²).', `σ = ${d.uts} × ${d.jointEff} = ${f(d.uts * d.jointEff, 0)} MPa, r_i = ${f(ri, 2)} mm, r_o = ${f(ro, 1)} mm, so p_burst = ${f(holds.case)} MPa.`, ...(weak === 'case' ? [] : [`The ${weak === 'dome' ? 'dome fails' : weak === 'front' ? 'front end fails' : 'closure fails'} first, at ${f(hot.burstPressure)} MPa, and that is what counts.`]), `At ${HOT} the pressure at the front of the charge peaks at ${f(most.hot)} MPa. Motors differ, and three standard deviations of their pressure are ${f(300 * most.sigma)}%, so the maximum expected pressure is ${f(most.p)} MPa. The factor is ${f(hot.burstPressure)} ÷ ${f(most.p)}.`]],
    heat: () => [bond.peak, 0, ' °C', [`Judged on the hottest day: the motor starts at ${HOT}, and the air outside is at 20 °C. The hotter of two places counts, and here that is ${bond.hot === 'ends' ? 'at the ends' : 'behind the charge'}.`, `While the pressure is on, the case gets to ${f(loaded, 0)} °C at the most${later > 0.5 ? `. It is at its hottest, ${f(spot.peak, 0)} °C, only ${later < 90 ? `${f(later, 0)} s` : `${f(later / 60)} minutes`} after the burn, when heat has soaked through and nothing loads it any more` : ', and it does not get hotter after the burn'}. The limit is for both, so this line covers the burn as well.${bond.least >= 1 && Number.isFinite(bond.least) ? ` In the burn the hot case holds at least ${f(bond.least, 2)} times the pressure on it, with ${f(100 * strengthLeft(d, bond.at.temp), 0)}% of its strength left at that moment.` : ''}`, `Behind the charge: ${f(bond.tube.peak, 0)} °C under ${f(d.insulation)} mm${d.hotInsulation ? `, or under ${f(d.hotInsulation)} mm where the flame comes early. The hotter of these two places is shown` : ''}, ${d.port.kind === 'end' ? 'which is bare at the nozzle end from ignition, and further forward from the moment the flame has passed' : bareCase(d) ? 'which is bare from ignition at the gaps or the burning ends' : `from the moment the flame gets there, in the last ${100 * LATE}% of the burn at the latest (a game value)`}.`, `At the ends: ${f(bond.ends.peak, 0)} °C under ${f(bond.ends.aft ? aftInsulOf(d) : endInsulOf(d))} mm, bare from ignition. That is the ${bond.ends.aft ? 'nozzle' : 'front'} end, the hotter of the two. The gas wears ${f(bond.ends.worn)} mm away, with the heat that is in it, and the char goes ${f(bond.ends.char)} mm deep. At the nozzle end the gas is faster, so it gives more heat and wears more away.`, `A large part of the heat is glow, above all that of the hot particles in the gas. It grows with the share of particles, the pressure and the width of the chamber. So a clean propellant in a small chamber needs less insulation than a smoky one in a big chamber. Here the gas glows ${f(100 * glow.e, 0)}% as brightly as it could (its emissivity). In the sample motor that is 80%${gain ? `. So for each degree between the gas and the surface of the insulation behind the charge, ${Math.abs(gain)}% ${gain > 0 ? 'more' : 'less'} heat gets across here. The case feels less of that difference, because the insulation holds back most of the heat` : ''}. The model takes it that the gas from the char keeps out the same share of the glow as of the heat of the flow. That is an assumption: it is known for the flow alone (NASA SP-8115, p. 82).`, 'Heat flow through the insulation and the wall, in one dimension, with the gas side from the Bartz correlation.', 'Left out: heat along the wall, and the heat that charring takes up.', o.tRing === undefined ? `The nozzle and the end closure store heat, and give it to the ring at the nozzle end after the burn. That ring gets to ${f(ring.peak, 0)} °C. This contract sets no limit there.` : `The ring at the nozzle end gets more heat after the burn, out of the nozzle and the end closure. It has a limit of its own: see “${LINE_NAMES.ring.name}”.`, ...(tMax < o.tCase ? [`The customer allows ${o.tCase} °C, but this case material only ${tMax} °C.`] : [])]],
    nozzle: () => [jet.ratio, 2, '', ['Below about 0.4 of the outside pressure the jet is likely to separate from the cone (Summerfield).', `Area ratio ${f(eps)} gives Mach ${f(jet.Me, 2)} at the exit. The lowest pressure before the flame reaches the case, in a firing at ${COLD}, is ${f(jet.p)} MPa, and the jet then leaves at ${f(jet.pe, 3)} MPa.`]],
    ring: () => [ring.peak, 0, ' °C', [`Judged on the hottest day: the motor starts at ${HOT}, and the air outside is at 20 °C. The ring is at ${f(ring.end, 0)} °C when the burn ends. It is hottest ${ring.when - end < 90 ? `${f(Math.max(0, ring.when - end), 0)} s` : `${f((ring.when - end) / 60, 0)} minutes`} after it, when the heat of the nozzle and the end closure has come through.`, 'Nothing loads the ring by then: the gas has gone, and the motor is used once. So its limit is higher than that of the case round the charge. While the motor burns, its strength counts, in the line on bursting.', `The closure and the thick end of the case warm up as one piece. ${d.tubeL ? 'The nozzle stands at the end of a tube, so only the heat of the funnel in front of the tube gets here.' : 'The heat comes in through the walls of the nozzle.'} It leaves to the air and along the case.`, 'An independent model in two dimensions checked this on 147 motors. Below 260 °C the two are 12 °C apart on average (root mean square), and this one reads at most 24 °C too low and 42 °C too high.', ...(nozzlesOf(d) > 1 ? ['That model has one nozzle. For several nozzles this number is not checked.'] : []), ...(ringLimit(d, o) < (o.tRing ?? 0) ? [`The customer allows ${o.tRing} °C, but the end of a wound case is held in resin, and this one stands only ${ringLimit(d, o)} °C.`] : [])]],
    port: () => [J, 2, '',  d.port.kind === 'end' ? ['An end burner has no port. The gas leaves straight from the burning face, so it never rushes along the charge.'] : ['A port that is small for its throat makes the gas fast, and the charge then burns faster near the nozzle: erosive burning. The firing counts it, and so does the strength against bursting.', fast.say, bb.cells ? `Throat ${f(At, 0)} mm². The port changes along the way, so each length is held against the gas that has come together there, and the tightest one counts.` : `Port ${f(bb.portArea0, 0)} mm², throat ${f(At, 0)} mm².`, 'Why at least 2: the jump at the start grows steeply as the port gets tighter. In a long star of propellant A erosive burning raises the start by 1.2 times at a ratio of 3, by 1.5 times at 2 and by 1.8 times at 1.5. Below 2 the strength against bursting would hang on a law that no firing of this motor has checked.']],
    length: () => { const all = overall(d), k = d.caseOd / 200, L = d.grainLength; return [all.length, 0, ' mm', [`The charge takes ${f(L, 0)} mm, the front dome with its boss and plug ${f(-all.head - L / 2, 0)} mm, and the closure with the nozzle ${f(all.exitX - L / 2, 0)} mm, as drawn.`, special(d) ? `From the throat to the exit it is ${f(setOf(d).exitX - setOf(d).throatX, 0)} mm.${nozzlesOf(d) > 1 ? ` One nozzle as large as all ${nozzlesOf(d)} would be longer.` : ''}` : `The cone alone is ${f(all.exitX - L / 2 - 130 * k, 0)} mm long: (exit radius − throat radius) ÷ tan of the half-angle, about.`]]; },
    boost: () => [two.boost, 2, '', [`While the first quarter of the impulse is made the thrust is ${f(two.first / 1e3)} kN on average, and from 40 to 90% of it ${f(two.later / 1e3)} kN.`, 'The part between is left out, because there the thrust goes from one level to the other.']],
    sustain: () => [two.sustain, 2, '', [`From 40 to 90% of the impulse the thrust stays between ${f(two.low / 1e3)} and ${f(two.high / 1e3)} kN.`]],
    tail: () => [d.tubeL ? d.tubeL * d.caseOd : 0, 0, ' mm', [d.tubeL ? `The tube is ${f(d.tubeL, 2)} diameters long, with ${f(d.tubeA ?? 3)} times the area of the throat.` : 'This motor has no blast tube: its nozzle sits right behind the case.']],
    ash: () => [100 * P.ash, 1, '%', [`${P.name}: ${f(100 * P.ash)}% of its exhaust is solid particles (a game value).`, 'Smoke that forms later, when water in the air turns to droplets, is not in this number.']],
    burnMin: () => [still.action, 2, ' s', time], burnMax: () => [still.action, 2, ' s', time],
    wear: () => { const end = still.frames[still.frames.length - 1].throat, q = throatOf(d, still); return [100 * ((end / d.throatD) ** 2 - 1), 1, '%', [`${nozzlesOf(d) > 1 ? 'Each throat' : 'The throat'} opens from ${f(each(d, d.throatD), 2)} to ${f(each(d, end), 2)} mm in a firing at +20 °C, and its area grows with the square of that.`, ...(q ? [inWordsOf(q)] : []), 'The wall of the throat is heated and lost as the burn goes. That is an estimate, good to a factor of 2 to 3 for a new size or exhaust, and it stands on game values.']]; },
    skin: () => { const at = bond.tube.skin > bond.ends.skin ? 'behind the charge' : 'at the ends'; return [Math.max(bond.tube.skin, bond.ends.skin), 0, ' °C', [`Behind the charge the outside reaches ${f(bond.tube.skin, 0)} °C, at the ends ${f(bond.ends.skin, 0)} °C. The hotter one counts: ${at}.`, 'The same heat flow as for the case behind the insulation, read at the outside of the wall. The air outside is still, at 20 °C, and the case radiates.', ...(wound ? ['Heat crosses a wound wall slowly, so the outside stays cooler than the inside.'] : ['Metal carries heat well, so the outside is nearly as hot as the inside.']), 'Left out: heat along the wall, wind and sun.']]; },
    thrust: () => { const top = Math.max(...held.frames.map((q) => q.F)) / 1e3; return [top, 1, ' kN', [`F = C_F · p · A_t, at its highest in the firing at ${HOT}.`, `The mean over that burn is about ${f(held.impulse / held.action / 1e3)} kN, for ${f(held.action)} s.`]]; },
  }, time = [`The time while the pressure is above a tenth of its peak, at +20 °C: ${f(still.action, 2)} s.`, `The web is ${f(web)} mm and has burned after ${f(gone, 2)} s, so the surface moves back at ${f(web / gone)} mm/s on average.${still.action > gone + 0.005 ? ' What is left then burns on, and that counts here until the pressure is down to a tenth of its peak.' : ''}`];
  if (isFree(d.port)) inWords(d, found);
  const two = twoLevels(still), checks = linesOf(o, d).map((q): Check => { const [is, k, unit, working] = found[q.key](); return { ...q, is, value: q.key === 'port' && is === Infinity ? 'no port' : shown(is, q, k, unit), pass: q.better === 'more' ? is >= q.need : is <= q.need, working }; }); // a value that is no number fails
  return { checks, pass: checks.every((c) => c.pass), nominal, hot, cold, mass: massOf(d, nominal.propMass) };
}
/**
 * The two levels of a boost and sustain motor, from one firing. boost: mean thrust while the first quarter of the impulse is made ÷ that between 40 and 90% of it. sustain: the largest ÷ the smallest
 * thrust in that second part. By impulse and not by time, so that a long tail does not count. `first` and `later` are the mean thrusts, `low` and `high` the ends of the second part, N.
 */
export function twoLevels(f: Firing) {
  const a = f.frames, sum = [0]; for (let i = 1; i < a.length; i++) sum.push(sum[i - 1] + ((a[i].F + a[i - 1].F) / 2) * (a[i].t - a[i - 1].t)); const I = sum[sum.length - 1];
  const at = (share: number) => { let i = 1; while (i < a.length - 1 && sum[i] < share * I) i++; const k = (share * I - sum[i - 1]) / (sum[i] - sum[i - 1] || 1), p = a[i - 1], q = a[i]; return { t: p.t + k * (q.t - p.t), F: p.F + k * (q.F - p.F) }; };
  if (a.length < 2 || !(I > 0)) return { boost: NaN, sustain: NaN, first: NaN, later: NaN, low: NaN, high: NaN };
  const b = at(0.4), e = at(0.9), F = [b.F, e.F, ...a.filter((_, i) => sum[i] >= 0.4 * I && sum[i] <= 0.9 * I).map((q) => q.F)], first = (0.25 * I) / (at(0.25).t - a[0].t), later = (0.5 * I) / (e.t - b.t), low = Math.min(...F), high = Math.max(...F);
  return { boost: first / later, sustain: high / low, first, later, low, high };
}
/** The jet at its weakest, for the line on the exit pressure: at the lowest pressure before the flame reaches the case, in the coldest firing. */
export function weakJet(d: MotorDesign, cold: Firing, bb: BurnBack) { const g = propOf(d).gamma, Me = machFromArea((d.exitD / d.throatD) ** 2, g), p = Math.min(...cold.frames.filter((q) => Math.max(q.y, q.yAft) <= 0.985 * bb.web).map((q) => q.p)), pe = p * pressureRatio(Me, g); return { Me, p, pe, ...expansionState(pe, P_AMB) }; }
/**
 * The maximum expected pressure of the batch, MPa: the hot peak at the front of the charge and three standard
 * deviations above it. The pressure goes as (burn rate × burning area ÷ throat area)^(1/(1−n)), so the scatter of those three
 * grows by that power. `hot` is the hottest firing of the order, of a case that cannot burst.
 */
export function maxExpected(d: MotorDesign, hot: Firing) {
  const sigma = Math.hypot(SCATTER.rate, SCATTER.area, SCATTER.throat) / (1 - propOf(d).n); return { hot: hot.peak, sigma, p: hot.peak * (1 + 3 * sigma) };
}
/** What the fast gas in the port does at the start. `even` is the pressure at the front with no erosive burning, MPa. `c`: how the motor was fired. */
export function startOf(d: MotorDesign, f: Firing, bb: BurnBack, c: FiringConditions = { tempC: T_REF }) {
  const a = f.frames[0], even = startPressure(d, { ...c, erosion: 0 }, bb), n = (v: number, k = 1) => v.toFixed(k), is = `At the start the pressure at the front is ${n(a.pHead)} MPa`;
  const say = c.erosion === 0 ? `${is}. Erosive burning is switched off in this firing.` : a.eta < 1.02 ? `${is}. The gas is too slow to change the burning.` : `${is}, and it would be ${n(even)} MPa without erosive burning. The end of the charge at the nozzle burns ${n(a.eta, 2)} times as fast as in slow gas.${a.eta > 2.5 ? ' That is far outside the firings behind the law, so take it as a trend, not a prediction.' : ''}`;
  return { p: a.pHead, even, eta: a.eta, say };
}

/** One standard deviation of each ratio: burn rate 1% (of its lot and of the motor together, see LOT in make.ts), burning area 0.3%, throat area 0.3%, wall 1.5%, strength 2%, and how well the insulation holds 5%. */
export const SCATTER: Required<Built> = { rate: 0.01, area: 0.003, throat: 0.003, wall: 0.015, strength: 0.02, insul: 0.05 };

/** What a design comes to as a bid for an order: its mass, and the plan of the batch with cost, days and the share of motors lost (burst, burned through, short of impulse or not delivered). It does not say whether the lines are met. */
export function bidOf(d: MotorDesign, o: Order = CONTRACT, bb: BurnBack = burnBackOf(d), sound: Basis = basisOf(d, bb, o.tCold, o.tHot, caseLimit(d, o)), n?: number, floor?: Floor): Bid & { plan: Plan; basis: Basis } {
  const basis = madeIn(sound, floor), m = massOf(d, basis.charge), p = plan(d, basis, m.parts, o.qty, { impulse: o.impulse, ...(n ? { n } : {}) }); return { design: d, mass: m.total, cost: p.cost, days: p.days, lost: p.risk.lost + p.risk.short + p.risk.undelivered, plan: p, basis };
}
/** A batch from the shop: how each motor was made, with what is hidden in it. `basis` is the sound motor, for explain() of make.ts. */
export interface Lot { design: MotorDesign; order: Order; seed: number; basis: Basis; made: Batch }
/** One motor of a batch on the stand. `short`: it held, but gave too little impulse. `undelivered`: no case that was made for it passed. */
export interface Shot { i: number; unit: Unit; tempC: number; result: Result | null; end: 'good' | 'short' | 'burst' | 'burned' | 'undelivered'; ok: boolean }
/** Make the batch of an order. The seed belongs to the order, so everyone has the same luck: a flaw waits in the same motor until an inspection looks for it. */
export const deliver = (d: MotorDesign, o: Order = CONTRACT, bb: BurnBack = burnBackOf(d), seed = o.seed, floor?: Floor): Lot => {
  const basis = madeIn(basisOf(d, bb, o.tCold, o.tHot, caseLimit(d, o)), floor), lot: Lot = { design: d, order: o, seed, basis, made: manufacture(d, basis, massOf(d, basis.charge).parts, seed, o.qty) };
  // a contract that teaches (`near`: the campaign's nine) fires a first motor that lies near its drawing: whatever its burn rate, its charge and its throat are off by is scaled down until its pressure is within NEAR_FIRST of the
  // prediction for its temperature. So the call by the rule of thumb is right there, and the scatter is met in the rest of the batch. Before version 8 the first motor of campaign 1 burned 4.6% low for every player
  const u = o.near ? lot.made.units[firstOf(lot)] : undefined; if (u) { const k = u.built, off = basis.pRate * (k.rate - k.throat) + basis.pArea * (k.area - 1), f = Math.min(1, NEAR_FIRST / Math.max(1e-9, Math.abs(off))); k.rate = 1 + f * (k.rate - 1); k.area = 1 + f * (k.area - 1); k.throat = 1 + f * (k.throat - 1); }
  return lot;
};
/** GAME: how far the peak pressure of the first motor of a teaching contract may lie from its drawing, as a share. */
export const NEAR_FIRST = 0.015;
/**
 * The temperature of motor `i` on the stand, in whole °C. The first one is the acceptance firing: from the cold or the hot third of the range, and never within 20 K
 * of the 20 °C that every prediction is made for (firstTemp). The others are spread evenly over the range.
 */
export function tempOf(o: Order, i: number, seed = o.seed) {
  const r = stream(seed, 71), span = o.tHot - o.tCold, cold = r() < 0.5, u = r();
  return Math.round(i ? o.tCold + span * spreadAt(r(), i) : firstTemp(o.tCold, o.tHot, cold, u));
}
/** The motor of the acceptance firing: the first one that left the shop, or -1 if none did. */
export const firstOf = (lot: Lot) => lot.made.units.findIndex((u) => u.delivered);
/**
 * Motor `i` of a batch as the customer finds it. Since version 8 a batch has hundreds of motors, and firing each one would take seconds, so they are judged as the big sample on paper is (fateFor of make.ts): quickly,
 * from the firings of the design. That judgement decides, for the page and for the service alike. Only the first motor is fired in earnest: the player watches it and calls it. The others have no `result`:
 * whoever wants to see one fires it (fireOne), and of 11,000 motors that were tried both ways, 6 came out differently.
 */
const fates = new WeakMap<Lot, ReturnType<typeof fateFor>>();
export function quickOne(lot: Lot, i: number): Shot {
  const unit = lot.made.units[i]; if (!unit.delivered || i === firstOf(lot)) return fireOne(lot, i); let fate = fates.get(lot); if (!fate) fates.set(lot, (fate = fateFor(lot.design, lot.basis, lot.order.impulse)));
  const tempC = tempOf(lot.order, i, lot.seed), how: { burst?: boolean } = {}, lost = fate(unit, tempC)(unit.built.rate, how); return lost ? { i, unit, tempC, result: null, end: lost === 'short' ? 'short' : how.burst ? 'burst' : 'burned', ok: false } : { i, unit, tempC, result: null, end: 'good', ok: true };
}
/** A motor that was judged quickly, with the numbers of its own firing, if that ends as the judgement said; else as it is. Kept, so that a motor is fired once. */
const fired_ = new WeakMap<Lot, Map<number, Shot>>();
export function opened(lot: Lot, s: Shot): Shot { if (s.result || s.end === 'undelivered') return s; let all = fired_.get(lot); if (!all) fired_.set(lot, (all = new Map())); let full = all.get(s.i); if (!full) all.set(s.i, (full = fireOne(lot, s.i))); return full.end === s.end ? { ...s, result: full.result } : s; }
/** GAME: how many of the motors that held carry gauges, and how many of the lost ones are examined, in a batch that is larger than that. */
export const GAUGED = 24, EXAMINED = 40;
/** The shots of a batch with the numbers of some firings: of GAUGED motors that held, spread evenly over the batch, and of the first EXAMINED that were lost. What the firings prove (lot.ts) and what a debrief says are read from these. */
export function gauged(lot: Lot, shots: readonly Shot[]): Shot[] {
  const held = shots.filter((s) => s.end === 'good' || s.end === 'short'), pick = new Set(held.length <= GAUGED ? held.map((s) => s.i) : Array.from({ length: GAUGED }, (_, k) => held[Math.floor((k * held.length) / GAUGED)].i)); let lost = 0;
  return shots.map((s) => (s.result || s.end === 'undelivered' ? s : s.ok || s.end === 'short' ? (pick.has(s.i) ? opened(lot, s) : s) : lost++ < EXAMINED ? opened(lot, s) : s));
}
/** Fire motor `i` of a batch, as it was made. It is good if it did not burst or burn through and gave the impulse of the order. */
export function fireOne(lot: Lot, i: number): Shot {
  const unit = lot.made.units[i], tempC = tempOf(lot.order, i === firstOf(lot) ? 0 : i, lot.seed); if (!unit.delivered) return { i, unit, tempC, result: null, end: 'undelivered', ok: false };
  const result = fireUnit(lot.design, unit, tempC, lot.basis), end = result.lost || (result.firing.impulse < lot.order.impulse ? 'short' : 'good'); return { i, unit, tempC, result, end, ok: end === 'good' };
}
/** Make the batch and fire all of it, about 5 ms for each motor. A page that has to stay alive calls deliver() and fires one at a time. */
export const batch = (d: MotorDesign, seed?: number, bb?: BurnBack, o: Order = CONTRACT, floor?: Floor): Shot[] => { const lot = deliver(d, o, bb, seed, floor); return gauged(lot, lot.made.units.map((_, i) => quickOne(lot, i))); };

export interface Call { peak: number; time: number; impulse: number } // MPa, s, kN·s
export const CALL_SPAN = 0.08; // the error at which a prediction is worth nothing
/** Points for a prediction: 100 for exact, falling to 0 at 8% away, averaged over the three. A blank scores 0. */
export function callScore(c: Call, f: Firing) {
  const one = (said: number, was: number) => (Number.isFinite(said) && said > 0 ? Math.max(0, 100 * (1 - Math.abs(said / was - 1) / CALL_SPAN)) : 0);
  return (one(c.peak, f.peak) + one(c.time, f.action) + one(c.impulse, f.impulse / 1e3)) / 3;
}

/** The demonstration order: always the same, and the usual limits for the lessons and the sandbox. The numbers of the rival are those of bidOf (a test compares them). */
export const CONTRACT: Order = {
  code: '0-demo', seed: 7, level: 0, customer: 'halden', brief: 'demonstration', title: 'Motor for a small test rocket',
  text: ['We launch small test rockets from a rail.', 'Your motor pushes the rocket off that rail and into the air.'], why: { fits: 'the rocket', heat: 'because the rocket’s paint touches it', wins: 'We need them soon, because our test day is already booked.' },
  od: 200, qty: 80, tCold: -40, tHot: 60, impulse: 75e3, areaRatio: 1.5, burstFactor: 1.5, tCase: 180, extra: [], weights: { mass: 20, cost: 25, days: 35, reliability: 20 },
  rival: { design: { ...SANDBOX, wall: 1, insulation: 4.1, endInsulation: 8.2, grainLength: 880, port: { kind: 'star', points: 6, tipD: 118, valleyD: 58 }, segments: 1, ends: 0, throatD: 45, exitD: 140, coneDeg: 15, propellant: 'a', insert: 'graphite', caseMat: 'd6ac', bolts: { n: 20, size: 6, cls: '10.9' }, make: { route: 'weld', look: 'rt', proof: 0, charge: 'xray' } }, mass: 53.71, cost: 17095, days: 83.1, lost: 0.0148 },
};
