// The sample contract of the look test: its requirements, checks that show their working, the batch and the score.
// Customer and contract are invented. Scatter values are illustrative. Cost is in cost.ts, dates and risk in plan.ts.

import { burnBack, type BurnBack, type Port } from '../grain.ts';
import { expansionState, machFromArea, pressureRatio } from '../nozzle.ts';
import { LATE, bareCase, bondOf } from './heat.ts';
import { massOf, type Mass } from './mass.ts';
import { setMake, type Make } from './make.ts';
import { BOLT_AREA, BOLT_CLASS, CASE_METALS, CLOSURES, CONES, INSERTS, INSULATION, PAINTS, PROPELLANTS, SEALS } from './stock.ts';
import { burnLaw, caseRi, domeWallOf, endInsulOf, fire, grainOd, grainOf, insulOf, metalOf, propOf, startPressure, strengths, LOOK_MOTOR, P_AMB, T_REF, type Built, type Firing, type FiringConditions, type MotorDesign } from './motor.ts';

export const CONTRACT = { customer: 'Halden Dynamics', title: 'Boost motor, demonstration batch', impulse: 75e3, areaRatio: 1.5, burstFactor: 1.5, tCase: 180, tCold: -40, tHot: 60, qty: 12 };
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
export function toContract(d: MotorDesign): { design: MotorDesign; kept: string[] } {
  const kept: string[] = [], D = LOOK_MOTOR.caseOd; let c = d;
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
export const caseLimit = (d: MotorDesign) => Math.min(CONTRACT.tCase, metalOf(d).maxT);

export interface Check { key: string; label: string; value: string; limit: string; pass: boolean; working: string[]; page: string }
export interface Review { checks: Check[]; pass: boolean; nominal: Firing; hot: Firing; cold: Firing; mass: Mass } // mass: the whole loaded motor, as drawn

/** Check a design against the contract. Each check carries its own working, in words and numbers. */
export function review(d: MotorDesign, bb: BurnBack = burnBackOf(d)): Review {
  const nominal = fire(d, { tempC: T_REF }, bb), hot = fire(d, { tempC: CONTRACT.tHot }, bb), cold = fire(d, { tempC: CONTRACT.tCold }, bb);
  const f = (v: number, k = 1) => v.toFixed(k), P = propOf(d), eps = (d.exitD / d.throatD) ** 2, At = (Math.PI * d.throatD ** 2) / 4;
  const low = Math.min(hot.impulse, cold.impulse), held = hot.burst ? fire(d, { tempC: CONTRACT.tHot, holds: true }, bb) : hot, most = maxExpected(d, held), factor = hot.burstPressure / most.p, still = nominal.burst ? fire(d, { tempC: T_REF, holds: true }, bb) : nominal, fast = startOf(d, still, bb), ri = caseRi(d), ro = d.caseOd / 2;
  const Me = machFromArea(eps, P.gamma), pMin = Math.min(...cold.frames.filter((q) => Math.max(q.y, q.yAft) <= 0.985 * bb.web).map((q) => q.p)), pe = pMin * pressureRatio(Me, P.gamma), ex = expansionState(pe, P_AMB), J = bb.portArea0 / At, hold = strengths(d), weak = hot.weakest, tMax = caseLimit(d);
  const bond = bondOf(d, held, metalOf(d).heat); // as if it held, when it bursts
  const checks: Check[] = [
    { key: 'impulse', label: 'Total impulse', value: `${f(low / 1e3)} kN·s`, limit: `≥ ${CONTRACT.impulse / 1e3}`, pass: low >= CONTRACT.impulse, page: 'motor/propellant-grain',
      working: ['Impulse is the area under the thrust curve: I = ∫ F dt, with F = C_F · p · A_t. The wear of the throat is included.', `At −40 °C: ${f(cold.impulse / 1e3)} kN·s. At +60 °C: ${f(hot.impulse / 1e3)} kN·s. The lower one counts.`, `The charge holds ${f(nominal.propMass)} kg.`] },
    { key: 'area', label: 'Burning area, max ÷ min', value: f(nominal.areaRatio, 2), limit: `≤ ${CONTRACT.areaRatio}`, pass: nominal.areaRatio <= CONTRACT.areaRatio, page: 'motor/propellant-grain',
      working: ['The surface moves back along its own normal, and its area is followed until the flame first reaches the case.', `Web ${f(bb.web)} mm. A long, thin star starts with more area and stays flatter.`] },
    { key: 'burst', label: 'Burst ÷ maximum expected', value: Number.isFinite(factor) ? f(factor, 2) : '–', limit: `≥ ${CONTRACT.burstFactor}`, pass: factor >= CONTRACT.burstFactor, page: 'motor/case-sizing',
      working: ['Lamé, at the bore: p_burst = σ (r_o² − r_i²) / (r_o² + r_i²).', `σ = ${d.uts} × ${d.jointEff} = ${f(d.uts * d.jointEff, 0)} MPa, r_i = ${f(ri, 2)} mm, r_o = ${f(ro, 1)} mm, so p_burst = ${f(hold.case)} MPa.`, ...(weak === 'case' ? [] : [`The ${weak === 'dome' ? 'domes fail' : 'closure fails'} first, at ${f(hot.burstPressure)} MPa, and that is what counts.`]), `At +60 °C the pressure at the front of the charge peaks at ${f(most.hot)} MPa. Motors differ, and three standard deviations of their pressure are ${f(300 * most.sigma)}%, so the maximum expected pressure is ${f(most.p)} MPa. The factor is ${f(hot.burstPressure)} ÷ ${f(most.p)}.`] },
    { key: 'heat', label: 'Case behind insulation', value: `${f(bond.peak, 0)} °C`, limit: `≤ ${tMax}`, pass: bond.peak <= tMax, page: 'motor/insulation',
      working: [`Judged on the hottest day: the motor starts at +60 °C, and the air outside is at 20 °C. The hotter of two places counts, and here that is ${bond.at === 'ends' ? 'at the ends' : 'behind the charge'}.`, `Behind the charge: ${f(bond.tube.peak, 0)} °C under ${f(d.insulation)} mm, ${bareCase(d) ? 'which is bare from ignition at the gaps or the burning ends' : `from the moment the flame gets there, in the last ${100 * LATE}% of the burn at the latest (a game value)`}.`, `At the ends: ${f(bond.ends.peak, 0)} °C under ${f(endInsulOf(d))} mm, bare from ignition. The gas wears ${f(bond.ends.worn)} mm away, with the heat that is in it, and the char goes ${f(bond.ends.char)} mm deep.`, 'Heat flow through the insulation and the wall, in one dimension, with the gas side from the Bartz correlation. The peak comes after the burn, when heat is still soaking through.', 'Left out: heat along the wall, radiation from the gas, and the heat that charring takes up.', ...(tMax < CONTRACT.tCase ? [`The customer allows ${CONTRACT.tCase} °C, but this case material only ${tMax} °C.`] : [])] },
    { key: 'nozzle', label: 'Exit ÷ outside pressure', value: f(ex.ratio, 2), limit: '≥ 0.4', pass: ex.state !== 'separated', page: 'motor/nozzle',
      working: ['Below about 0.4 of the outside pressure the jet is likely to separate from the cone (Summerfield).', `Area ratio ${f(eps)} gives Mach ${f(Me, 2)} at the exit, and ${f(pe, 3)} MPa at the lowest pressure of a cold firing, ${f(pMin)} MPa.`] },
    { key: 'port', label: 'Port ÷ throat area', value: f(J, 2), limit: '≥ 2', pass: J >= 2, page: 'motor/erosive-burning',
      working: ['A port that is small for its throat makes the gas fast, and the charge then burns faster near the nozzle: erosive burning. The firing counts it, and so does the burst factor.', fast.say, `Port ${f(bb.portArea0, 0)} mm², throat ${f(At, 0)} mm².`, 'Why at least 2: the jump at the start grows steeply as the port gets tighter. In a long star of propellant A erosive burning raises the start by 1.2 times at a ratio of 3, by 1.5 times at 2 and by 1.8 times at 1.5. Below 2 the burst factor would hang on a law that no firing of this motor has checked.'] },
  ];
  return { checks, pass: checks.every((c) => c.pass), nominal, hot, cold, mass: massOf(d, nominal.propMass) };
}
/**
 * The maximum expected pressure of the batch, MPa: the hot peak at the front of the charge and three standard
 * deviations above it. The pressure goes as (burn rate × burning area ÷ throat area)^(1/(1−n)), so the scatter of those three
 * grows by that power. `hot` is the firing at +60 °C of a case that cannot burst.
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

/** A repeatable random number generator. */
const random = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** One standard deviation of each ratio: burn rate 1%, burning area 0.3%, throat area 0.3%, wall 1.5%, strength 2%. */
export const SCATTER: Built = { rate: 0.01, area: 0.003, throat: 0.003, wall: 0.015, strength: 0.02 };
const draw = (r: () => number): Built => {
  const n = () => Math.max(-3, Math.min(3, Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r())));
  return { rate: 1 + SCATTER.rate * n(), area: 1 + SCATTER.area * n(), throat: 1 + SCATTER.throat * n(), wall: 1 + SCATTER.wall * n(), strength: 1 + SCATTER.strength * n() };
};
export const builtFor = (seed: number) => draw(random(seed));

export interface Unit { tempC: number; built: Built; firing: Firing; ok: boolean }
/** Every motor of the batch, each a little different, fired at a temperature from the whole range. A motor is good if it does not burst and gives the impulse. */
export function batch(d: MotorDesign, seed: number, bb: BurnBack = burnBackOf(d), qty = CONTRACT.qty): Unit[] {
  const r = random(seed);
  return Array.from({ length: qty }, () => {
    const tempC = CONTRACT.tCold + r() * (CONTRACT.tHot - CONTRACT.tCold), built = draw(r), firing = fire(d, { tempC, built }, bb);
    return { tempC, built, firing, ok: !firing.burst && firing.impulse >= CONTRACT.impulse };
  });
}

export interface Call { peak: number; time: number; impulse: number } // MPa, s, kN·s
/** Points for a prediction: 100 for exact, falling to 0 at 15% away, averaged over the three. A blank scores 0. */
export function callScore(c: Call, f: Firing) {
  const one = (said: number, was: number) => (Number.isFinite(said) && said > 0 ? Math.max(0, 100 * (1 - Math.abs(said / was - 1) / 0.15)) : 0);
  return (one(c.peak, f.peak) + one(c.time, f.action) + one(c.impulse, f.impulse / 1e3)) / 3;
}

/** The lightest design found by a search over the shapes, the materials and the propellants: the 100-point mark for mass. */
export const REFERENCE: MotorDesign = {
  ...SANDBOX, ...setMetal(LOOK_MOTOR, 'carbon'), propellant: 'b', insert: 'tungsten', wall: 2.45, insulation: 0.9, grainLength: 630,
  port: { kind: 'slots', slots: 9, coreD: 70, slotW: 10.5, slotD: 106 }, throatD: 29.8, exitD: 125.7, coneDeg: 10, bolts: { n: 24, size: 10, cls: '10.9' },
};
export const REFERENCE_MASS = 41.7; // kg, of the whole loaded motor
/** 100 at the best known mass, falling by 1.5 for each per cent above it. */
export const massScore = (mass: number) => Math.max(0, Math.min(100, 100 - 150 * (mass / REFERENCE_MASS - 1)));

export const WEIGHTS = { mass: 0.4, call: 0.3, batch: 0.3 };
/** The score of a contract. A design that misses a requirement scores nothing. */
export function score(r: Review, call: number, units: Unit[]) {
  const mass = massScore(r.mass.total), good = (100 * units.filter((u) => u.ok).length) / units.length;
  return { mass, call, batch: good, total: r.pass ? Math.round(WEIGHTS.mass * mass + WEIGHTS.call * call + WEIGHTS.batch * good) : 0 };
}
