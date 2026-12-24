// What a customer orders, and the design that has to meet it: the fields of a design with their ranges, the lines of an order,
// checks that show their working, and the batch as it is made and fired. CONTRACT is the demonstration order. The other orders are
// made in orders.ts, the score is in score.ts. Customers and orders are invented. Scatter values are illustrative.
//
//   Design     fieldsOf, rangeOf, getField, setField, choose, setPort, setBolts, readDesign, toContract(d, order)
//   Order      linesOf(order, d): each line with its limit, unit and condition, before anything is fired. review(d, bb, order): the same with values
//   Batch      deliver(d, order): motors as made, with what the shop reports; fireOne(d, batch, i, order): one of them on the stand; batch(): all of them at once

import { burnBack, type BurnBack, type Port } from '../grain.ts';
import { expansionState, machFromArea, pressureRatio } from '../nozzle.ts';
import { LATE, bareCase } from './heat.ts';
import { hotWall, strengthLeft } from './hotwall.ts';
import { massOf, type Mass } from './mass.ts';
import { basisOf, fireUnit, setMake, stream, type Basis, type Make, type Result, type Unit } from './make.ts';
import type { BriefKey, CustomerKey } from './orders.ts';
import { overall } from './outline.ts';
import { manufacture, plan, type Batch, type Plan } from './plan.ts';
import { BOLT_AREA, BOLT_CLASS, CASE_METALS, CLOSURES, CONES, INSERTS, INSULATION, PAINTS, PROPELLANTS, SEALS } from './stock.ts';
import { burnLaw, caseRi, domeWallOf, endInsulOf, fire, grainOd, grainOf, insulOf, metalOf, propOf, startPressure, strengths, wearRate, LOOK_MOTOR, P_AMB, T_REF, type Built, type Firing, type FiringConditions, type MotorDesign } from './motor.ts';

/**
 * A special line of an order. length: the whole motor, mm, at most. ash: the solid share of the exhaust, at most. burnMin, burnMax: the action time at 20 °C, s.
 * wear: how much the area of the throat grows at 20 °C, %, at most. skin: the hottest place on the outside of the case after the hottest firing, °C, at most.
 * thrust: the highest thrust of the hottest firing, kN, at most.
 */
export interface Extra { key: 'length' | 'ash' | 'burnMin' | 'burnMax' | 'wear' | 'skin' | 'thrust'; limit: number }
/** How much each line of the score counts, %. Together they are 100. */
export type Weights = Record<'mass' | 'cost' | 'days' | 'reliability', number>;
/** What someone offers: the loaded motor in kg, £ for each motor, working days for the batch, and the share of motors that are lost (0–1). */
export interface Bid { design: MotorDesign; mass: number; cost: number; days: number; lost: number }
/** An order. `level` 0 is the demonstration. `text` is what the customer says. N·s, mm, °C. The rival's motor meets every line: that is how the order was made. */
export interface Order {
  code: string; seed: number; level: 0 | 1 | 2 | 3; customer: CustomerKey; brief: BriefKey; title: string; text: string[];
  od: number; qty: number; tCold: number; tHot: number; impulse: number; areaRatio: number; burstFactor: number; tCase: number; extra: Extra[]; weights: Weights; rival: Bid;
}
export { CASE_METALS, metalOf };
export const setMetal = (d: MotorDesign, key: string): MotorDesign => { if (!Object.hasOwn(CASE_METALS, key)) return d; const m = CASE_METALS[key], e = { ...d, caseMat: key, uts: m.uts, caseRho: m.rho, jointEff: m.eff }; return d.make ? setMake(e, {}) : e; }; // a chosen make stays as far as the new material allows it

/**
 * What the player can change. `wide` is the range, for a motor of 200 mm: with `scales` it grows with the diameter. `min` and
 * `max` are the usual sizes, for random designs. The fields marked `sandbox` are closed in a contract: the customer sets the
 * diameter, and the propellants are used as they are. `within` names the group of the design that holds the value.
 */
export type FieldPart = 'motor' | 'case' | 'insulation' | 'charge' | 'propellant' | 'throat' | 'cone' | 'closure';
export interface Field { key: string; part: FieldPart; label: string; unit: string; min: number; max: number; step: number; wide?: [number, number]; scales?: boolean; port?: Port['kind']; sandbox?: boolean; within?: 'burn' | 'mix' }
export const FIELDS: Field[] = [
  { key: 'caseOd', part: 'motor', label: 'Case diameter', unit: 'mm', min: 80, max: 400, step: 1, sandbox: true },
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
export const PORTS: Record<'star' | 'circular' | 'slots', Port> = { star: { kind: 'star', points: 6, tipD: 120, valleyD: 60 }, circular: { kind: 'circular', d: 80 }, slots: { kind: 'slots', slots: 6, coreD: 60, slotW: 10, slotD: 130 } };
/** A port shape drawn for a 200 mm motor, scaled to this one. */
export const setPort = (d: MotorDesign, kind: keyof typeof PORTS): MotorDesign => tidy({ ...d, port: scalePort(PORTS[kind], d.caseOd / 200) });
/** Where the sandbox starts: the sample motor, with the choices that the contract leaves out written down. */
export const SANDBOX: MotorDesign = { ...LOOK_MOTOR, dome: 0.5, joint: 'flange', bolts: { n: 24, size: 8, cls: '10.9' } };

const num = (o: object) => o as unknown as Record<string, number>, r1 = (v: number, step: number) => +(Math.round(v / step) * step).toFixed(4);
const scalePort = (p: Port, k: number): Port => Object.fromEntries(Object.entries(p).map(([a, v]) => [a, typeof v === 'number' && a !== 'points' && a !== 'slots' ? r1(v * k, a === 'slotW' ? 0.5 : 1) : v])) as unknown as Port;
export const fieldsOf = (d: MotorDesign, sandbox: boolean) => FIELDS.filter((f) => (!f.port || f.port === d.port.kind) && (sandbox || !f.sandbox));
export function rangeOf(f: Field, d?: MotorDesign): [number, number] {
  const [a, b] = f.wide ?? [f.min, f.max], k = f.scales && d ? d.caseOd / 200 : 1;
  return k === 1 ? [a, b] : [+(Math.ceil((a * k) / f.step - 1e-9) * f.step).toFixed(4), +(Math.floor((b * k) / f.step + 1e-9) * f.step).toFixed(4)];
}
export function getField(d: MotorDesign, key: string): number {
  if (key === 'n') return +burnLaw(d).n.toFixed(4);
  if (key === 'r7') { const b = burnLaw(d); return +(b.a * 7 ** b.n).toFixed(2); }
  if (key === 'dome') return d.dome ?? 0.5; if (key === 'domeWall') return domeWallOf(d); if (key === 'segments') return d.segments ?? 1; if (key === 'ends') return d.ends ?? 0; if (key === 'endInsulation') return +endInsulOf(d).toFixed(2);
  if (FIELDS.some((f) => f.key === key && f.within === 'mix')) return num(propOf(d))[key];
  return key in d.port ? num(d.port)[key] : num(d)[key];
}
/** Keep a design drawable: the port stays inside the charge, and the cone opens after the throat. */
function tidy(d: MotorDesign): MotorDesign {
  const k = d.caseOd / 200, top = Math.floor(grainOd(d) - 4 * k), port = { ...d.port }, whole = (v: number) => Math.floor(v + 1e-9);
  if (port.kind === 'star') { port.tipD = Math.min(port.tipD, top); port.valleyD = Math.min(port.valleyD, whole(port.tipD - 6 * k)); }
  if (port.kind === 'slots') { port.slotD = Math.min(port.slotD, top); port.coreD = Math.min(port.coreD, whole(port.slotD - 6 * k)); port.slotW = Math.min(port.slotW, Math.floor(((Math.PI * port.coreD * 0.85) / port.slots) * 2) / 2); }
  if (port.kind === 'circular') port.d = Math.min(port.d, top);
  return { ...d, port, exitD: Math.max(d.exitD, +(d.throatD + 18.4 * k).toFixed(1)) };
}
/**
 * Set one dimension, held to its range and step. A star tip or slot tip stays at least 6 mm (in diameter) outside the core.
 * A new diameter scales the wall, the port and the insulation with it. `steady` also resizes the nozzle after a change of
 * diameter or length, so that the ratio of burning area to throat area, and with it the pressure, stays about the same.
 */
export function setField(d: MotorDesign, key: string, v: number, sandbox = false, steady = false): MotorDesign {
  const f = fieldsOf(d, sandbox).find((q) => q.key === key);
  if (!f || !Number.isFinite(v)) return d;
  const [min, max] = rangeOf(f, d), x = +(Math.round(Math.min(max, Math.max(min, v)) / f.step) * f.step).toFixed(4);
  if (f.within === 'burn') return { ...d, burn: { r7: getField(d, 'r7'), n: getField(d, 'n'), [key]: x } };
  if (f.within === 'mix') return { ...d, mix: { ...d.mix, [key]: x } };
  if (key === 'caseOd' || key === 'grainLength') {
    const k = key === 'caseOd' ? x / d.caseOd : 1, held = (q: string, to: number, e: MotorDesign) => { const g = FIELDS.find((w) => w.key === q)!, [lo, hi] = rangeOf(g, e); return +(Math.round(Math.min(hi, Math.max(lo, to)) / g.step) * g.step).toFixed(4); };
    let e: MotorDesign = { ...d, [key]: x };
    if (k !== 1) e = { ...e, port: scalePort(d.port, k), wall: held('wall', d.wall * k, e), insulation: held('insulation', d.insulation * k, e), grainLength: held('grainLength', d.grainLength, e), ...(d.endInsulation !== undefined ? { endInsulation: held('endInsulation', d.endInsulation * k, e) } : {}) };
    if (k !== 1 && d.bolts) { const sizes = boltSizes(e); e = setBolts(e, { size: sizes.find((q) => q >= d.bolts!.size * k - 0.6) ?? sizes[sizes.length - 1] }); }
    const g = Math.sqrt((k * e.grainLength) / d.grainLength), s = steady ? g : 1;
    return tidy({ ...e, throatD: held('throatD', d.throatD * s, e), exitD: held('exitD', d.exitD * s, e) });
  }
  if (!f.port) return tidy({ ...d, [key]: x });
  const port = { ...d.port, [key]: x } as Port, gap = Math.ceil(6 * (d.caseOd / 200) - 1e-9);
  if (port.kind === 'star') { if (key === 'valleyD') port.tipD = Math.max(port.tipD, x + gap); else port.valleyD = Math.min(port.valleyD, port.tipD - gap); }
  if (port.kind === 'slots') { if (key === 'coreD') port.slotD = Math.max(port.slotD, x + gap); else port.coreD = Math.min(port.coreD, port.slotD - gap); port.slotW = Math.min(port.slotW, Math.floor(((Math.PI * port.coreD * 0.85) / port.slots) * 2) / 2); }
  return tidy({ ...d, port });
}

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
    c = setField(d, 'caseOd', D, true, true); c = setField(c, 'grainLength', d.grainLength * (d.caseOd / D) ** 2, true, true);
    kept.push(`Diameter: ${D} mm, not ${d.caseOd} mm, because the customer needs that. The motor was scaled, and its charge is now ${c.grainLength} mm long instead of ${d.grainLength} mm, for about the same propellant.`);
  }
  if (d.burn || d.mix) { c = { ...c }; delete c.burn; delete c.mix; kept.push(`Propellant: ${propOf(c).name} with its stock values. Your changed values stay in the sandbox.`); }
  return { design: c.make ? setMake(c, {}) : c, kept };
}

/** The lists to choose from, and the design key of each. */
export const CHOICES = { insul: INSULATION, insert: INSERTS, coneMat: CONES, closureMat: CLOSURES, sealMat: SEALS, propellant: PROPELLANTS } as const;
export type ChoiceKey = keyof typeof CHOICES;
export function choose(d: MotorDesign, key: ChoiceKey | 'caseMat' | 'joint', v: string): MotorDesign {
  if (key === 'caseMat') return setMetal(d, v);
  if (key === 'joint') return v === 'flange' || v === 'thread' ? { ...d, joint: v } : d;
  if (!Object.hasOwn(CHOICES[key], v)) return d;
  const e = { ...d, [key]: v }; if (key === 'propellant') { delete e.burn; delete e.mix; } return e; // a new propellant comes with its own numbers
}
/** Most bolts that fit round the flange, at 2.2 diameters apart. */
export const boltRoom = (d: MotorDesign, size: number) => Math.max(4, Math.floor((Math.PI * (d.caseOd + 19 * (d.caseOd / 200))) / (2.2 * size)));
export const boltSizes = (d: MotorDesign) => Object.keys(BOLT_AREA).map(Number).filter((s) => s <= Math.max(6, 0.062 * d.caseOd)); // the head has to fit on the flange
export function setBolts(d: MotorDesign, b: Partial<NonNullable<MotorDesign['bolts']>>): MotorDesign {
  const q = { ...(d.bolts ?? SANDBOX.bolts!), ...b }, sizes = boltSizes(d); if (!sizes.includes(q.size)) q.size = sizes[sizes.length - 1]; if (!Object.hasOwn(BOLT_CLASS, q.cls)) q.cls = '10.9';
  return { ...d, bolts: { n: Math.max(4, Math.min(boltRoom(d, q.size), Math.round(q.n) || 4)), size: q.size, cls: q.cls } };
}

/** Words for the case. An empty name takes them off. */
export const nameIt = (d: MotorDesign, name: string): MotorDesign => { const { name: _, ...rest } = d, s = name.replace(/[^\p{L}\p{N} .,&+\-/]/gu, '').trim().slice(0, 18); return s ? { ...rest, name: s } : rest; };
export const paintIt = (d: MotorDesign, key: string): MotorDesign => { const { paint: _, ...rest } = d; return key !== 'bare' && Object.hasOwn(PAINTS, key) ? { ...rest, paint: key } : rest; };

/** A design from outside, such as a shared link: every value goes through its range. Returns null if it is not a design. */
export function readDesign(v: unknown): MotorDesign | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>, group = (k: string) => (o[k] && typeof o[k] === 'object' ? o[k] : {}) as Record<string, unknown>, port = group('port'), kind = port.kind as keyof typeof PORTS;
  if (!Object.hasOwn(PORTS, String(kind))) return null;
  let d: MotorDesign = { ...SANDBOX };
  if (typeof o.caseOd === 'number') d = setField(d, 'caseOd', o.caseOd, true);
  d = setPort(d, kind);
  for (const k of [...Object.keys(CHOICES), 'caseMat', 'joint'] as (ChoiceKey | 'caseMat' | 'joint')[]) if (typeof o[k] === 'string') d = choose(d, k, o[k] as string);
  if (o.make && typeof o.make === 'object') d = setMake(d, o.make as Partial<Make>); // after the material, which says what is allowed
  // the outer dimensions first, because the inner ones are held inside them
  for (const f of fieldsOf(d, true)) { if (f.key === 'caseOd') continue; const q = f.port ? port[f.key] : f.within ? group(f.within)[f.key] : o[f.key]; if (typeof q === 'number') d = f.key === 'grainLength' ? { ...d, grainLength: setField(d, f.key, q, true).grainLength } : setField(d, f.key, q, true); }
  if (typeof o.name === 'string') d = nameIt(d, o.name); if (typeof o.paint === 'string') d = paintIt(d, o.paint);
  const b = group('bolts'); return setBolts(d, { ...(typeof b.n === 'number' ? { n: b.n } : {}), ...(typeof b.size === 'number' ? { size: b.size } : {}), ...(typeof b.cls === 'string' ? { cls: b.cls } : {}) });
}

/** A random design for the sandbox, from the whole stock. `r` gives numbers from 0 to 1. */
export function randomDesign(r: () => number): MotorDesign {
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)]; let d = setField(SANDBOX, 'caseOd', 100 + 220 * r(), true, true);
  d = setField(d, 'grainLength', d.caseOd * (2 + 5 * r()), true, true); d = setPort(d, pick(Object.keys(PORTS) as (keyof typeof PORTS)[]));
  for (const k of Object.keys(CHOICES) as ChoiceKey[]) d = choose(d, k, pick(Object.keys(CHOICES[k])));
  d = choose(choose(d, 'caseMat', pick(Object.keys(CASE_METALS))), 'joint', r() < 0.7 ? 'flange' : 'thread'); d = setField(d, 'dome', 0.4 + 0.6 * r(), true);
  const k = d.caseOd / 200; for (const f of fieldsOf(d, true)) if (f.part === 'charge' && f.port) d = setField(d, f.key, (f.min + (f.max - f.min) * (0.15 + 0.7 * r())) * (f.scales ? k : 1), true);
  if (r() < 0.5) d = setField(d, 'endInsulation', d.insulation * (1.5 + r()), true);
  // a nozzle for about 5 to 10 MPa, and a wall for 1.2 to 2.6 times that
  const p = propOf(d), want = 5 + 5 * r(), bb = burnBackOf(d, 160), A = Math.max(...bb.steps.map((s) => s.burnArea)), kn = (want * 1e6) ** (1 - p.n) / (p.rhoP * (p.a / 1000 / (1e6 ** p.n)) * p.cStar);
  d = setField(d, 'throatD', Math.sqrt((4 * A) / kn / Math.PI), true); d = setField(d, 'exitD', d.throatD * (2.2 + 0.9 * r()), true);
  d = setField(d, 'wall', ((1.2 + 1.4 * r()) * want * d.caseOd) / 2 / (d.uts * d.jointEff), true);
  d = setField(d, 'domeWall', Math.max(1, 0.6 + r()), true); d = setBolts(d, { size: pick(boltSizes(d)), cls: pick(Object.keys(BOLT_CLASS)) }); return setBolts(d, { n: boltRoom(d, d.bolts!.size) * (0.4 + 0.6 * r()) });
}

/** A sum typed into a dimension box: numbers with + − * / and brackets. NaN if it is anything else. */
export function evaluate(text: string): number {
  const s = text.replace(/,/g, '.').replace(/[×x]/g, '*').replace(/[−–]/g, '-').replace(/÷/g, '/').replace(/\s*(mm|°)\s*$/, '').replace(/\s+/g, '');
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
 * The burn-back of a design. `n` is only the fineness of its picture: the curve is exact. The last few are
 * kept, by the shape of the charge: a new nozzle, material, name or paint leaves it as it was. The result is shared, so do not write into it.
 */
export const burnBackOf = (d: MotorDesign, n = 240): BurnBack => {
  const g = grainOf(d), key = `${n} ${JSON.stringify(g)}`, b = burns.get(key) ?? burnBack(g, 160, n); burns.delete(key); burns.set(key, b); if (burns.size > 8) burns.delete(burns.keys().next().value!); return b;
};

/** Mass of the case tube, its insulation and the charge, kg, for the lessons. The domes, closures and nozzle are left out: massOf has them all. */
export function tubeMass(d: MotorDesign, propMass: number) {
  const ro = d.caseOd / 2, ri = caseRi(d), rg = grainOd(d) / 2, L = d.grainLength;
  const shell = Math.PI * (ro * ro - ri * ri) * L * 1e-9 * d.caseRho, liner = Math.PI * (ri * ri - rg * rg) * L * 1e-9 * insulOf(d).heat.rho;
  return { shell, liner, propMass, total: shell + liner + propMass };
}

/** The hottest that the case may get, °C: the limit of the customer, or of the case material if that is lower. */
export const caseLimit = (d: MotorDesign, o: Order = CONTRACT) => Math.min(o.tCase, metalOf(d).maxT);

/** A line of an order before anything is fired: the limit with its unit, `when` it holds, and `say`, what it means. `need` is the limit as a number, in the unit that is shown. */
export interface Line { key: string; label: string; limit: string; when: string; need: number; better: 'more' | 'less'; say: string; page: string }
export interface Check extends Line { value: string; is: number; pass: boolean; working: string[] }
export interface Review { checks: Check[]; pass: boolean; nominal: Firing; hot: Firing; cold: Firing; mass: Mass } // mass: the whole loaded motor, as drawn

/** A temperature as it is written: +60 °C, −40 °C, 0 °C. */
export const degrees = (t: number) => `${t > 0 ? '+' : t < 0 ? '−' : ''}${Math.abs(t)} °C`;
/** The lines of an order. The heat line depends on the case of the design, because some materials take less than the customer allows. */
export function linesOf(o: Order = CONTRACT, d?: MotorDesign): Line[] {
  const hot = degrees(o.tHot), cold = degrees(o.tCold), line = (key: string, label: string, better: Line['better'], need: number, unit: string, when: string, page: string, say: string, k = 0): Line => ({ key, label, better, need, limit: `${better === 'more' ? '≥' : '≤'} ${need.toFixed(k)}${unit}`, when, page, say }), places = (v: number) => (Math.abs(v - Math.round(v)) < 1e-9 ? 0 : 1);
  const extra: Record<Extra['key'], (v: number) => Line> = {
    length: (v) => line('length', 'Length of the motor', 'less', v, ' mm', 'from front plug to cone end', 'motor/charge-design', 'The place where the motor goes is only so long. A wider charge with a smaller port, a flatter dome or a shorter cone all save length.'),
    ash: (v) => line('ash', 'Particles in the exhaust', 'less', 100 * v, '%', 'share of the mass of the exhaust', 'motor/propellant', 'Solid particles make the smoke that the customer cannot look through. The propellant decides this line alone.', places(100 * v)),
    burnMin: (v) => line('burnMin', 'Action time, at least', 'more', v, ' s', 'action time at +20 °C', 'motor/charge-design', 'The time from the first to the last tenth of the peak pressure. A thicker web, a slower propellant or a lower pressure makes it longer.', 1),
    burnMax: (v) => line('burnMax', 'Action time, at most', 'less', v, ' s', 'action time at +20 °C', 'motor/charge-design', 'The time from the first to the last tenth of the peak pressure. A thinner web, a faster propellant or a higher pressure makes it shorter.', 1),
    wear: (v) => line('wear', 'Growth of the throat', 'less', v, '%', 'of its area, fired at +20 °C', 'motor/nozzle', 'Hot gas wears the throat, and the thrust drifts away from the plan. A harder insert, a lower pressure or a shorter burn all help.', 1),
    skin: (v) => line('skin', 'Outside of the case', 'less', v, ' °C', `its hottest, fired at ${hot}`, 'motor/insulation', 'Something that cannot take the heat sits against the motor. The outside is often hottest a minute or more after the burn, when heat has soaked through.'),
    thrust: (v) => line('thrust', 'Peak thrust', 'less', v, ' kN', `in a firing at ${hot}`, 'verify/static-firing', 'The customer’s structure takes no more than this. A longer burn or a flatter trace lowers the peak for the same impulse.', places(v)),
  };
  return [
    line('impulse', 'Total impulse', 'more', o.impulse / 1e3, ' kN·s', `from ${cold.replace(' °C', '')} to ${hot}`, 'motor/propellant-grain', 'The whole push of the motor: thrust multiplied by the time that it lasts. The coldest and the hottest firing are both checked, and the lower one counts.', places(o.impulse / 1e3)),
    line('area', 'Burning area, max ÷ min', 'less', o.areaRatio, '', 'until the flame is at the case', 'motor/propellant-grain', 'How much the burning surface changes during the main burn. The pressure and the thrust follow it, so a low number is an even push.', 2),
    line('burst', 'Burst ÷ maximum expected', 'more', o.burstFactor, '', `in the hottest firing, at ${hot}`, 'motor/case-sizing', 'How much stronger the motor is than the highest pressure to expect in any motor of the batch.', 2),
    line('heat', 'Case behind insulation', 'less', d ? caseLimit(d, o) : o.tCase, ' °C', `its hottest, fired at ${hot}`, 'motor/insulation', 'The hottest that the case gets under its insulation, behind the charge or at the ends, in the burn or after it. The customer sets a limit, and the material of the case may set a lower one.'),
    line('nozzle', 'Exit ÷ outside pressure', 'more', 0.4, '', `at its lowest, fired at ${cold}`, 'motor/nozzle', 'The pressure of the jet where it leaves the cone. If it is far below that of the air outside, the jet comes off the wall. A cone that is too wide causes that.', 1),
    line('port', 'Port ÷ throat area', 'more', 2, '', 'at ignition', 'motor/erosive-burning', 'The open area through the charge against the throat. A tight port makes the gas rush, and the charge near the nozzle then burns too fast.', 1),
    ...o.extra.map((e) => extra[e.key](e.limit)),
  ];
}
/** A value with as many decimals as it takes to stand on its own side of the limit: 1.503 against 1.50 is not shown as 1.50. */
const shown = (v: number, q: Line, k: number, unit = '') => { if (!Number.isFinite(v)) return '–'; const ok = (x: number) => (q.better === 'more' ? x >= q.need - 1e-9 : x <= q.need + 1e-9); let n = k; while (n < k + 3 && ok(+v.toFixed(n)) !== ok(v)) n++; return `${v.toFixed(n)}${unit}`; };

/** Check a design against an order. Each check carries its own working, in words and numbers. */
export function review(d: MotorDesign, bb: BurnBack = burnBackOf(d), o: Order = CONTRACT): Review {
  const nominal = fire(d, { tempC: T_REF }, bb), hot = fire(d, { tempC: o.tHot }, bb), cold = fire(d, { tempC: o.tCold }, bb), HOT = degrees(o.tHot), COLD = degrees(o.tCold);
  const f = (v: number, k = 1) => v.toFixed(k), P = propOf(d), eps = (d.exitD / d.throatD) ** 2, At = (Math.PI * d.throatD ** 2) / 4;
  const low = Math.min(hot.impulse, cold.impulse), held = hot.burst ? fire(d, { tempC: o.tHot, holds: true }, bb) : hot, most = maxExpected(d, held), factor = hot.burstPressure / most.p, still = nominal.burst ? fire(d, { tempC: T_REF, holds: true }, bb) : nominal, fast = startOf(d, still, bb), ri = caseRi(d), ro = d.caseOd / 2;
  const jet = weakJet(d, cold, bb), J = bb.portArea0 / At, hold = strengths(d), weak = hot.weakest, tMax = caseLimit(d, o);
  const bond = hotWall(d, held, 0, tMax), wound = metalOf(d).look === 'wound', end = bond.burnEnd, spot = bond[bond.hot], loaded = Math.max(bond.tube.most, bond.ends.most), later = spot.when - end; // as if it held, when it bursts
  const found: Record<string, () => [is: number, decimals: number, unit: string, working: string[]]> = {
    impulse: () => [low / 1e3, 1, ' kN·s', ['Impulse is the area under the thrust curve: I = ∫ F dt, with F = C_F · p · A_t. The wear of the throat is included.', `At ${COLD}: ${f(cold.impulse / 1e3)} kN·s. At ${HOT}: ${f(hot.impulse / 1e3)} kN·s. The lower one counts.`, `The charge holds ${f(nominal.propMass)} kg.`]],
    area: () => [nominal.areaRatio, 2, '', ['The surface moves back along its own normal, and its area is followed until the flame first reaches the case.', `Web ${f(bb.web)} mm. A long, thin star starts with more area and stays flatter.`]],
    burst: () => [factor, 2, '', ['Lamé, at the bore: p_burst = σ (r_o² − r_i²) / (r_o² + r_i²).', `σ = ${d.uts} × ${d.jointEff} = ${f(d.uts * d.jointEff, 0)} MPa, r_i = ${f(ri, 2)} mm, r_o = ${f(ro, 1)} mm, so p_burst = ${f(hold.case)} MPa.`, ...(weak === 'case' ? [] : [`The ${weak === 'dome' ? 'domes fail' : 'closure fails'} first, at ${f(hot.burstPressure)} MPa, and that is what counts.`]), `At ${HOT} the pressure at the front of the charge peaks at ${f(most.hot)} MPa. Motors differ, and three standard deviations of their pressure are ${f(300 * most.sigma)}%, so the maximum expected pressure is ${f(most.p)} MPa. The factor is ${f(hot.burstPressure)} ÷ ${f(most.p)}.`]],
    heat: () => [bond.peak, 0, ' °C', [`Judged on the hottest day: the motor starts at ${HOT}, and the air outside is at 20 °C. The hotter of two places counts, and here that is ${bond.hot === 'ends' ? 'at the ends' : 'behind the charge'}.`, `While the pressure is on, the case gets to ${f(loaded, 0)} °C at the most${later > 0.5 ? `. It is at its hottest, ${f(spot.peak, 0)} °C, only ${later < 90 ? `${f(later, 0)} s` : `${f(later / 60)} minutes`} after the burn, when heat has soaked through and nothing loads it any more` : ', and it does not get hotter after the burn'}. The limit is for both, so this line covers the burn as well.${bond.least >= 1 && Number.isFinite(bond.least) ? ` In the burn the hot case holds at least ${f(bond.least, 2)} times the pressure on it, with ${f(100 * strengthLeft(d, bond.at.temp), 0)}% of its strength left at that moment.` : ''}`, `Behind the charge: ${f(bond.tube.peak, 0)} °C under ${f(d.insulation)} mm, ${bareCase(d) ? 'which is bare from ignition at the gaps or the burning ends' : `from the moment the flame gets there, in the last ${100 * LATE}% of the burn at the latest (a game value)`}.`, `At the ends: ${f(bond.ends.peak, 0)} °C under ${f(endInsulOf(d))} mm, bare from ignition. The gas wears ${f(bond.ends.worn)} mm away, with the heat that is in it, and the char goes ${f(bond.ends.char)} mm deep.`, 'Heat flow through the insulation and the wall, in one dimension, with the gas side from the Bartz correlation.', 'Left out: heat along the wall, radiation from the gas, and the heat that charring takes up.', ...(tMax < o.tCase ? [`The customer allows ${o.tCase} °C, but this case material only ${tMax} °C.`] : [])]],
    nozzle: () => [jet.ratio, 2, '', ['Below about 0.4 of the outside pressure the jet is likely to separate from the cone (Summerfield).', `Area ratio ${f(eps)} gives Mach ${f(jet.Me, 2)} at the exit. The lowest pressure before the flame reaches the case, in a firing at ${COLD}, is ${f(jet.p)} MPa, and the jet then leaves at ${f(jet.pe, 3)} MPa.`]],
    port: () => [J, 2, '', ['A port that is small for its throat makes the gas fast, and the charge then burns faster near the nozzle: erosive burning. The firing counts it, and so does the burst factor.', fast.say, `Port ${f(bb.portArea0, 0)} mm², throat ${f(At, 0)} mm².`, 'Why at least 2: the jump at the start grows steeply as the port gets tighter. In a long star of propellant A erosive burning raises the start by 1.2 times at a ratio of 3, by 1.5 times at 2 and by 1.8 times at 1.5. Below 2 the burst factor would hang on a law that no firing of this motor has checked.']],
    length: () => { const all = overall(d), k = d.caseOd / 200, L = d.grainLength; return [all.length, 0, ' mm', [`The charge takes ${f(L, 0)} mm, the front dome with its boss and plug ${f(-all.head - L / 2, 0)} mm, and the closure with the nozzle ${f(all.exitX - L / 2, 0)} mm, as drawn.`, `The cone alone is ${f(all.exitX - L / 2 - 130 * k, 0)} mm long: (exit radius − throat radius) ÷ tan of the half-angle, about.`]]; },
    ash: () => [100 * P.ash, 1, '%', [`${P.name}: ${f(100 * P.ash)}% of its exhaust is solid particles (a game value).`, 'Smoke that forms later, when water in the air turns to droplets, is not in this number.']],
    burnMin: () => [still.action, 2, ' s', time], burnMax: () => [still.action, 2, ' s', time],
    wear: () => { const end = still.frames[still.frames.length - 1].throat, worn = wearRate(d, still.frames[0].p); return [100 * ((end / d.throatD) ** 2 - 1), 1, '%', [`The throat opens from ${f(d.throatD, 2)} to ${f(end, 2)} mm in a firing at +20 °C, and its area grows with the square of that.`, `The rate of wear is an illustrative value of the nozzle page for graphite. It goes with the pressure to the power 0.8, and a small throat wears faster (D^−0.2). It also goes with the insert, here × ${f(worn.insert, 2)}, and with the gas of the propellant, here × ${f(worn.gas, 2)} (a game value).`]]; },
    skin: () => { const at = bond.tube.skin > bond.ends.skin ? 'behind the charge' : 'at the ends'; return [Math.max(bond.tube.skin, bond.ends.skin), 0, ' °C', [`Behind the charge the outside reaches ${f(bond.tube.skin, 0)} °C, at the ends ${f(bond.ends.skin, 0)} °C. The hotter one counts: ${at}.`, 'The same heat flow as for the case behind the insulation, read at the outside of the wall. The air outside is still, at 20 °C, and the case radiates.', ...(wound ? ['Heat crosses a wound wall slowly, so the outside stays cooler than the inside.'] : ['Metal carries heat well, so the outside is nearly as hot as the inside.']), 'Left out: heat along the wall, wind and sun.']]; },
    thrust: () => { const top = Math.max(...held.frames.map((q) => q.F)) / 1e3; return [top, 1, ' kN', [`F = C_F · p · A_t, at its highest in the firing at ${HOT}.`, `The mean over that burn is ${f(held.impulse / held.action / 1e3)} kN, for about ${f(held.action)} s.`]]; },
  }, time = [`The time while the pressure is above a tenth of its peak, at +20 °C: ${f(still.action, 2)} s.`, `The web is ${f(bb.web)} mm, so the surface moves back at ${f(bb.web / still.action)} mm/s on average. The last slivers burn on a little longer.`];
  const checks = linesOf(o, d).map((q): Check => { const [is, k, unit, working] = found[q.key](); return { ...q, is, value: shown(is, q, k, unit), pass: q.better === 'more' ? is >= q.need : is <= q.need, working }; }); // a value that is no number fails
  return { checks, pass: checks.every((c) => c.pass), nominal, hot, cold, mass: massOf(d, nominal.propMass) };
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

/** One standard deviation of each ratio: burn rate 1%, burning area 0.3%, throat area 0.3%, wall 1.5%, strength 2%. */
export const SCATTER: Built = { rate: 0.01, area: 0.003, throat: 0.003, wall: 0.015, strength: 0.02 };

/** What a design comes to as a bid for an order: its mass, and the plan of the batch with cost, days and the share of motors lost (burst, burned through, short of impulse or not delivered). It does not say whether the lines are met. */
export function bidOf(d: MotorDesign, o: Order = CONTRACT, bb: BurnBack = burnBackOf(d), basis: Basis = basisOf(d, bb, o.tCold, o.tHot, caseLimit(d, o)), n?: number): Bid & { plan: Plan; basis: Basis } {
  const m = massOf(d, basis.charge), p = plan(d, basis, m.parts, o.qty, { impulse: o.impulse, ...(n ? { n } : {}) }); return { design: d, mass: m.total, cost: p.cost, days: p.days, lost: p.risk.lost + p.risk.short + p.risk.undelivered, plan: p, basis };
}
/** A batch from the shop: how each motor was made, with what is hidden in it. `basis` is the sound motor, for explain() of make.ts. */
export interface Lot { design: MotorDesign; order: Order; seed: number; basis: Basis; made: Batch }
/** One motor of a batch on the stand. `short`: it held, but gave too little impulse. `undelivered`: no case that was made for it passed. */
export interface Shot { i: number; unit: Unit; tempC: number; result: Result | null; end: 'good' | 'short' | 'burst' | 'burned' | 'undelivered'; ok: boolean }
/** Make the batch of an order. The seed belongs to the order, so everyone has the same luck: a flaw waits in the same motor until an inspection looks for it. */
export const deliver = (d: MotorDesign, o: Order = CONTRACT, bb: BurnBack = burnBackOf(d), seed = o.seed): Lot => { const basis = basisOf(d, bb, o.tCold, o.tHot, caseLimit(d, o)); return { design: d, order: o, seed, basis, made: manufacture(d, basis, massOf(d, basis.charge).parts, seed, o.qty) }; };
/**
 * The temperature of motor `i` on the stand, in whole °C. The first one is the acceptance firing: from the cold or the hot third of the range, and never within 20 K
 * of the 20 °C that every prediction is made for. The others are spread evenly over the range.
 */
export function tempOf(o: Order, i: number, seed = o.seed) {
  const r = stream(seed, 71), span = o.tHot - o.tCold, cold = r() < 0.5, u = r(), [a, b] = cold ? [o.tCold, Math.min(o.tCold + span / 3, 0)] : [Math.max(o.tHot - span / 3, 40), o.tHot];
  return Math.round(i ? o.tCold + span * ((r() + i * 0.6180339887) % 1) : a + (b - a) * u);
}
/** The motor of the acceptance firing: the first one that left the shop, or -1 if none did. */
export const firstOf = (lot: Lot) => lot.made.units.findIndex((u) => u.delivered);
/** Fire motor `i` of a batch, as it was made. It is good if it did not burst or burn through and gave the impulse of the order. */
export function fireOne(lot: Lot, i: number): Shot {
  const unit = lot.made.units[i], tempC = tempOf(lot.order, i === firstOf(lot) ? 0 : i, lot.seed); if (!unit.delivered) return { i, unit, tempC, result: null, end: 'undelivered', ok: false };
  const result = fireUnit(lot.design, unit, tempC, lot.basis), end = result.lost || (result.firing.impulse < lot.order.impulse ? 'short' : 'good'); return { i, unit, tempC, result, end, ok: end === 'good' };
}
/** Make the batch and fire all of it, about 5 ms for each motor. A page that has to stay alive calls deliver() and fires one at a time. */
export const batch = (d: MotorDesign, seed?: number, bb?: BurnBack, o: Order = CONTRACT): Shot[] => { const lot = deliver(d, o, bb, seed); return lot.made.units.map((_, i) => fireOne(lot, i)); };

export interface Call { peak: number; time: number; impulse: number } // MPa, s, kN·s
export const CALL_SPAN = 0.08; // the error at which a prediction is worth nothing
/** Points for a prediction: 100 for exact, falling to 0 at 8% away, averaged over the three. A blank scores 0. */
export function callScore(c: Call, f: Firing) {
  const one = (said: number, was: number) => (Number.isFinite(said) && said > 0 ? Math.max(0, 100 * (1 - Math.abs(said / was - 1) / CALL_SPAN)) : 0);
  return (one(c.peak, f.peak) + one(c.time, f.action) + one(c.impulse, f.impulse / 1e3)) / 3;
}

/** The demonstration order: always the same, and the usual limits for the lessons and the sandbox. The numbers of the rival are those of bidOf (a test compares them). */
export const CONTRACT: Order = {
  code: '0-demo', seed: 7, level: 0, customer: 'halden', brief: 'demonstration', title: 'Boost motor, demonstration batch',
  text: ['We have a stand booked and nothing to put on it. Soon would be good.', 'They push a test vehicle off its rail.', 'We need 8 motors of 200 mm. They have to work from −40 to +60 °C.'],
  od: 200, qty: 8, tCold: -40, tHot: 60, impulse: 75e3, areaRatio: 1.5, burstFactor: 1.5, tCase: 180, extra: [], weights: { mass: 20, cost: 25, days: 35, reliability: 20 },
  rival: { design: { ...SANDBOX, wall: 1, insulation: 3.9, endInsulation: 7.6, grainLength: 875, port: { kind: 'star', points: 6, tipD: 118, valleyD: 58 }, segments: 1, ends: 0, throatD: 44.3, exitD: 140, coneDeg: 15, propellant: 'a', insert: 'graphite', caseMat: 'd6ac', bolts: { n: 20, size: 6, cls: '10.9' }, make: { route: 'weld', look: 'rt', proof: 0, charge: 'xray' } }, mass: 53.52, cost: 8530, days: 83.0, lost: 0.0144 },
};
