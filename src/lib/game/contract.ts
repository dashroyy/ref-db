// The sample contract of the look test: its requirements, checks that show their working, the batch and the score.
// Customer and contract are invented. Scatter values are illustrative. Cost and lead time are not modelled yet.

import { burnBack, type BurnBack, type Port } from '../grain.ts';
import { expansionState, machFromArea, pressureRatio } from '../nozzle.ts';
import { bondPeakOf } from './heat.ts';
import { BOLT_AREA, BOLT_CLASS, CASE_METALS, CLOSURES, CONES, INSERTS, INSULATION, PROPELLANTS, SEALS } from './stock.ts';
import { burnLaw, caseRi, closureOf, coneOf, fire, grainOd, insertOf, insulOf, metalOf, propOf, LOOK_MOTOR, P_AMB, T_REF, type Built, type Firing, type MotorDesign } from './motor.ts';

export const CONTRACT = { customer: 'Halden Dynamics', title: 'Boost motor, demonstration batch', impulse: 75e3, areaRatio: 1.5, burstFactor: 1.5, tCase: 180, tCold: -40, tHot: 60, qty: 12 };
export { CASE_METALS, metalOf };
export const setMetal = (d: MotorDesign, key: string): MotorDesign => { if (!Object.hasOwn(CASE_METALS, key)) return d; const m = CASE_METALS[key]; return { ...d, caseMat: key, uts: m.uts, caseRho: m.rho, jointEff: m.eff }; };

/**
 * What the player can change. The range keeps every shape valid to draw. `wide` is the range in the sandbox, for a motor of
 * 200 mm: with `scales` it grows with the diameter. `within` names the group of the design that holds the value.
 */
export type FieldPart = 'motor' | 'case' | 'insulation' | 'charge' | 'propellant' | 'throat' | 'cone' | 'closure';
export interface Field { key: string; part: FieldPart; label: string; unit: string; min: number; max: number; step: number; wide?: [number, number]; scales?: boolean; port?: Port['kind']; sandbox?: boolean; within?: 'burn' | 'mix' }
export const FIELDS: Field[] = [
  { key: 'caseOd', part: 'motor', label: 'Case diameter', unit: 'mm', min: 80, max: 400, step: 1, sandbox: true },
  { key: 'envD', part: 'motor', label: 'Envelope diameter', unit: 'mm', min: 80, max: 600, step: 1, sandbox: true },
  { key: 'envL', part: 'motor', label: 'Envelope length', unit: 'mm', min: 300, max: 5000, step: 10, sandbox: true },
  { key: 'wall', part: 'case', label: 'Wall', unit: 'mm', min: 0.6, max: 3, step: 0.05, wide: [0.4, 8], scales: true },
  { key: 'dome', part: 'case', label: 'Dome depth ÷ radius', unit: '', min: 0.3, max: 1, step: 0.05, sandbox: true },
  { key: 'insulation', part: 'insulation', label: 'Thickness', unit: 'mm', min: 1.5, max: 9, step: 0.1, wide: [0.5, 14], scales: true },
  { key: 'points', part: 'charge', port: 'star', label: 'Star points', unit: '', min: 3, max: 9, step: 1, wide: [3, 12] },
  { key: 'tipD', part: 'charge', port: 'star', label: 'Tip diameter', unit: 'mm', min: 70, max: 160, step: 1, wide: [50, 164], scales: true },
  { key: 'valleyD', part: 'charge', port: 'star', label: 'Valley diameter', unit: 'mm', min: 30, max: 100, step: 1, wide: [24, 140], scales: true },
  { key: 'd', part: 'charge', port: 'circular', label: 'Bore', unit: 'mm', min: 40, max: 150, step: 1, wide: [40, 150], scales: true },
  { key: 'slots', part: 'charge', port: 'slots', label: 'Slots', unit: '', min: 2, max: 10, step: 1 },
  { key: 'coreD', part: 'charge', port: 'slots', label: 'Core diameter', unit: 'mm', min: 40, max: 120, step: 1, wide: [40, 120], scales: true },
  { key: 'slotD', part: 'charge', port: 'slots', label: 'Slot tip diameter', unit: 'mm', min: 60, max: 164, step: 1, wide: [60, 164], scales: true },
  { key: 'slotW', part: 'charge', port: 'slots', label: 'Slot width', unit: 'mm', min: 4, max: 24, step: 0.5, wide: [4, 24], scales: true },
  { key: 'grainLength', part: 'charge', label: 'Charge length', unit: 'mm', min: 750, max: 1000, step: 5, wide: [160, 2000], scales: true },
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
export const SANDBOX: MotorDesign = { ...LOOK_MOTOR, dome: 0.5, joint: 'flange', bolts: { n: 24, size: 8, cls: '10.9' }, envD: 240, envL: 1300 };

const num = (o: object) => o as unknown as Record<string, number>, r1 = (v: number, step: number) => +(Math.round(v / step) * step).toFixed(4);
const scalePort = (p: Port, k: number): Port => Object.fromEntries(Object.entries(p).map(([a, v]) => [a, typeof v === 'number' && a !== 'points' && a !== 'slots' ? r1(v * k, a === 'slotW' ? 0.5 : 1) : v])) as unknown as Port;
export const fieldsOf = (d: MotorDesign, sandbox: boolean) => FIELDS.filter((f) => (!f.port || f.port === d.port.kind) && (sandbox || !f.sandbox));
export function rangeOf(f: Field, sandbox: boolean, d?: MotorDesign): [number, number] {
  const [a, b] = sandbox && f.wide ? f.wide : [f.min, f.max], k = sandbox && f.scales && d ? d.caseOd / 200 : 1;
  return k === 1 ? [a, b] : [+(Math.ceil((a * k) / f.step - 1e-9) * f.step).toFixed(4), +(Math.floor((b * k) / f.step + 1e-9) * f.step).toFixed(4)];
}
export function getField(d: MotorDesign, key: string): number {
  if (key === 'n') return +burnLaw(d).n.toFixed(4);
  if (key === 'r7') { const b = burnLaw(d); return +(b.a * 7 ** b.n).toFixed(2); }
  if (key === 'dome') return d.dome ?? 0.5;
  if (FIELDS.some((f) => f.key === key && f.within === 'mix')) return num(propOf(d))[key];
  return key in d.port ? num(d.port)[key] : num(d)[key];
}
/** Keep a sandbox design drawable: the port stays inside the charge, and the cone opens after the throat. */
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
  const [min, max] = rangeOf(f, sandbox, d), x = +(Math.round(Math.min(max, Math.max(min, v)) / f.step) * f.step).toFixed(4);
  if (f.within === 'burn') return { ...d, burn: { r7: getField(d, 'r7'), n: getField(d, 'n'), [key]: x } };
  if (f.within === 'mix') return { ...d, mix: { ...d.mix, [key]: x } };
  if (key === 'caseOd' || (key === 'grainLength' && sandbox)) {
    const k = key === 'caseOd' ? x / d.caseOd : 1, held = (q: string, to: number, e: MotorDesign) => { const g = FIELDS.find((w) => w.key === q)!, [lo, hi] = rangeOf(g, true, e); return +(Math.round(Math.min(hi, Math.max(lo, to)) / g.step) * g.step).toFixed(4); };
    let e: MotorDesign = { ...d, [key]: x };
    if (k !== 1) e = { ...e, port: scalePort(d.port, k), wall: held('wall', d.wall * k, e), insulation: held('insulation', d.insulation * k, e), grainLength: held('grainLength', d.grainLength, e) };
    if (k !== 1 && d.bolts) { const sizes = boltSizes(e); e = setBolts(e, { size: sizes.find((q) => q >= d.bolts!.size * k - 0.6) ?? sizes[sizes.length - 1] }); }
    const g = Math.sqrt((k * e.grainLength) / d.grainLength), s = steady ? g : 1;
    return tidy({ ...e, throatD: held('throatD', d.throatD * s, e), exitD: held('exitD', d.exitD * s, e) });
  }
  if (!f.port) { const e = { ...d, [key]: x }; return sandbox ? tidy(e) : e; }
  const port = { ...d.port, [key]: x } as Port, gap = Math.ceil(6 * (sandbox ? d.caseOd / 200 : 1) - 1e-9);
  if (port.kind === 'star') { if (key === 'valleyD') port.tipD = Math.max(port.tipD, x + gap); else port.valleyD = Math.min(port.valleyD, port.tipD - gap); }
  if (port.kind === 'slots') { if (key === 'coreD') port.slotD = Math.max(port.slotD, x + gap); else port.coreD = Math.min(port.coreD, port.slotD - gap); port.slotW = Math.min(port.slotW, Math.floor(((Math.PI * port.coreD * 0.85) / port.slots) * 2) / 2); }
  return sandbox ? tidy({ ...d, port }) : { ...d, port };
}

/** Size the throat, and the exit with it, for a peak pressure (MPa) at 20 °C, as far as the ranges allow. */
export function sizeThroat(d: MotorDesign, peak: number, bb = burnBackOf(d)): MotorDesign {
  let e = d; for (let i = 0; i < 6; i++) { const k = (fire(e, { tempC: T_REF, holds: true }, bb).peak / peak) ** ((1 - propOf(e).n) / 2); e = setField(e, 'throatD', e.throatD * k, true); }
  return setField(e, 'exitD', (d.exitD * e.throatD) / d.throatD, true);
}

/**
 * A sandbox design made to fit the contract: scaled to the diameter of the contract, with the sizes that the customer leaves
 * free, held to the contract's ranges. `kept` says what the customer has fixed and is different, for the player to read.
 */
export function toContract(d: MotorDesign): { design: MotorDesign; kept: string[] } {
  const kept: string[] = [], c0 = LOOK_MOTOR; let from = d;
  if (d.caseOd !== c0.caseOd) { from = setField(d, 'caseOd', c0.caseOd, true, true); kept.push(`Diameter: ${c0.caseOd} mm, not ${d.caseOd} mm. The motor was scaled.`); }
  let c = c0; const star = from.port.kind === c0.port.kind, asked = fieldsOf(c0, false).filter((f) => !f.port || star);
  for (let i = 0; i < 2; i++) for (const f of asked) c = setField(c, f.key, getField(from, f.key)); // twice: the port sizes hold each other
  const fixed = (label: string, is: string, was: string) => { if (is !== was) kept.push(`${label}: ${is}, not ${was}.`); };
  if (!star) kept.push(`Port: a star, not ${from.port.kind === 'slots' ? 'slots' : 'a round bore'}.`);
  fixed('Case', metalOf(c0).name, metalOf(d).name); fixed('Propellant', propOf(c0).name, propOf(d).name); if (d.burn || d.mix) kept.push('Propellant: your changed values were left out.');
  fixed('Insulation', insulOf(c0).name, insulOf(d).name); fixed('Throat', insertOf(c0).name, insertOf(d).name); fixed('Exit cone', coneOf(c0).name, coneOf(d).name); fixed('Closures', closureOf(c0).name, closureOf(d).name);
  if (d.joint === 'thread') kept.push('Closure: bolted, not threaded.');
  for (const f of asked) { const a = getField(from, f.key), b = getField(c, f.key); if (Math.abs(a - b) > f.step * 0.51) kept.push(`${f.label}: ${b}${f.unit ? ` ${f.unit}` : ''}, not ${+a.toFixed(2)}, the nearest that is allowed.`); }
  return { design: c, kept };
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

/** A design from outside, such as a shared link: every value goes through its range. Returns null if it is not a design. */
export function readDesign(v: unknown): MotorDesign | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>, group = (k: string) => (o[k] && typeof o[k] === 'object' ? o[k] : {}) as Record<string, unknown>, port = group('port'), kind = port.kind as keyof typeof PORTS;
  if (!Object.hasOwn(PORTS, String(kind))) return null;
  let d: MotorDesign = { ...SANDBOX };
  if (typeof o.caseOd === 'number') d = setField(d, 'caseOd', o.caseOd, true);
  d = setPort(d, kind);
  for (const k of [...Object.keys(CHOICES), 'caseMat', 'joint'] as (ChoiceKey | 'caseMat' | 'joint')[]) if (typeof o[k] === 'string') d = choose(d, k, o[k] as string);
  // the outer dimensions first, because the inner ones are held inside them
  for (const f of fieldsOf(d, true)) { if (f.key === 'caseOd') continue; const q = f.port ? port[f.key] : f.within ? group(f.within)[f.key] : o[f.key]; if (typeof q === 'number') d = f.key === 'grainLength' ? { ...d, grainLength: setField(d, f.key, q, true).grainLength } : setField(d, f.key, q, true); }
  const b = group('bolts'); return setBolts(d, { ...(typeof b.n === 'number' ? { n: b.n } : {}), ...(typeof b.size === 'number' ? { size: b.size } : {}), ...(typeof b.cls === 'string' ? { cls: b.cls } : {}) });
}

/** A random design for the sandbox, from the whole stock. `r` gives numbers from 0 to 1. */
export function randomDesign(r: () => number): MotorDesign {
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)]; let d = setField(SANDBOX, 'caseOd', 100 + 220 * r(), true, true);
  d = setField(d, 'grainLength', d.caseOd * (2 + 5 * r()), true, true); d = setPort(d, pick(Object.keys(PORTS) as (keyof typeof PORTS)[]));
  for (const k of Object.keys(CHOICES) as ChoiceKey[]) d = choose(d, k, pick(Object.keys(CHOICES[k])));
  d = choose(choose(d, 'caseMat', pick(Object.keys(CASE_METALS))), 'joint', r() < 0.7 ? 'flange' : 'thread'); d = setField(d, 'dome', 0.4 + 0.6 * r(), true);
  const k = d.caseOd / 200; for (const f of fieldsOf(d, true)) if (f.part === 'charge' && f.port) d = setField(d, f.key, (f.min + (f.max - f.min) * (0.15 + 0.7 * r())) * (f.scales ? k : 1), true);
  // a nozzle for about 5 to 10 MPa, and a wall for 1.2 to 2.6 times that
  const p = propOf(d), want = 5 + 5 * r(), bb = burnBackOf(d, 160), A = Math.max(...bb.steps.map((s) => s.burnArea)), kn = (want * 1e6) ** (1 - p.n) / (p.rhoP * (p.a / 1000 / (1e6 ** p.n)) * p.cStar);
  d = setField(d, 'throatD', Math.sqrt((4 * A) / kn / Math.PI), true); d = setField(d, 'exitD', d.throatD * (2.2 + 0.9 * r()), true);
  d = setField(d, 'wall', ((1.2 + 1.4 * r()) * want * d.caseOd) / 2 / (d.uts * d.jointEff), true);
  d = setBolts(d, { size: pick(boltSizes(d)), cls: pick(Object.keys(BOLT_CLASS)) }); return setBolts(d, { n: boltRoom(d, d.bolts!.size) * (0.4 + 0.6 * r()) });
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

/** The burn-back of a design, on a grid that is quick enough to follow a drag (within 1.5% of the fine one). */
export const burnBackOf = (d: MotorDesign, n = 240): BurnBack => burnBack({ od: grainOd(d), length: d.grainLength, segments: 1, burningEnds: 0, port: d.port }, 160, n);

/** Mass of the case tube, its insulation and the charge, kg. The domes, closures and nozzle are left out. */
export function tubeMass(d: MotorDesign, propMass: number) {
  const ro = d.caseOd / 2, ri = caseRi(d), rg = grainOd(d) / 2, L = d.grainLength;
  const shell = Math.PI * (ro * ro - ri * ri) * L * 1e-9 * d.caseRho, liner = Math.PI * (ri * ri - rg * rg) * L * 1e-9 * insulOf(d).heat.rho;
  return { shell, liner, propMass, total: shell + liner + propMass };
}

export interface Check { key: string; label: string; value: string; limit: string; pass: boolean; working: string[]; page: string }
export interface Review { checks: Check[]; pass: boolean; nominal: Firing; hot: Firing; cold: Firing; mass: ReturnType<typeof tubeMass> }

/** Check a design against the contract. Each check carries its own working, in words and numbers. */
export function review(d: MotorDesign, bb: BurnBack = burnBackOf(d)): Review {
  const nominal = fire(d, { tempC: T_REF }, bb), hot = fire(d, { tempC: CONTRACT.tHot }, bb), cold = fire(d, { tempC: CONTRACT.tCold }, bb);
  const f = (v: number, k = 1) => v.toFixed(k), P = propOf(d), eps = (d.exitD / d.throatD) ** 2, At = (Math.PI * d.throatD ** 2) / 4;
  const low = Math.min(hot.impulse, cold.impulse), factor = hot.burstPressure / Math.max(...hotPressures(d, bb)), ri = caseRi(d), ro = d.caseOd / 2;
  const Me = machFromArea(eps, P.gamma), pMin = Math.min(...cold.frames.filter((q) => q.y <= bb.web + 1e-9).map((q) => q.p)), pe = pMin * pressureRatio(Me, P.gamma), ex = expansionState(pe, P_AMB), J = bb.portArea0 / At, bond = bondPeakOf(d, nominal, metalOf(d).heat);
  const checks: Check[] = [
    { key: 'impulse', label: 'Total impulse', value: `${f(low / 1e3)} kN·s`, limit: `≥ ${CONTRACT.impulse / 1e3}`, pass: low >= CONTRACT.impulse, page: 'motor/propellant-grain',
      working: ['Impulse is the area under the thrust curve: I = ∫ F dt, with F = C_F · p · A_t. The wear of the throat is included.', `At −40 °C: ${f(cold.impulse / 1e3)} kN·s. At +60 °C: ${f(hot.impulse / 1e3)} kN·s. The lower one counts.`, `The charge holds ${f(nominal.propMass)} kg.`] },
    { key: 'area', label: 'Burning area, max ÷ min', value: f(nominal.areaRatio, 2), limit: `≤ ${CONTRACT.areaRatio}`, pass: nominal.areaRatio <= CONTRACT.areaRatio, page: 'motor/propellant-grain',
      working: ['The surface moves back along its own normal, and its area is followed until the flame first reaches the case.', `Web ${f(bb.web)} mm. A long, thin star starts with more area and stays flatter.`] },
    { key: 'burst', label: 'Burst ÷ hottest peak', value: Number.isFinite(factor) ? f(factor, 2) : '–', limit: `≥ ${CONTRACT.burstFactor}`, pass: factor >= CONTRACT.burstFactor, page: 'motor/case-sizing',
      working: ['Lamé, at the bore: p_burst = σ (r_o² − r_i²) / (r_o² + r_i²).', `σ = ${d.uts} × ${d.jointEff} = ${f(d.uts * d.jointEff, 0)} MPa, r_i = ${f(ri, 2)} mm, r_o = ${f(ro, 1)} mm, so p_burst = ${f(hot.burstPressure)} MPa.`, `The peak at +60 °C is ${f(hot.burstPressure / factor)} MPa.`] },
    { key: 'heat', label: 'Case behind insulation', value: `${f(bond, 0)} °C`, limit: `≤ ${CONTRACT.tCase}`, pass: bond <= CONTRACT.tCase, page: 'motor/insulation',
      working: ['Heat flow through the rubber and the metal, in one dimension, where the flame reaches the case first. The gas side comes from the Bartz correlation.', 'The peak comes after the burn, when heat is still soaking through the rubber.'] },
    { key: 'nozzle', label: 'Exit ÷ outside pressure', value: f(ex.ratio, 2), limit: '≥ 0.4', pass: ex.state !== 'separated', page: 'motor/nozzle',
      working: ['Below about 0.4 of the outside pressure the jet is likely to separate from the cone (Summerfield).', `Area ratio ${f(eps)} gives Mach ${f(Me, 2)} at the exit, and ${f(pe, 3)} MPa at the lowest pressure of a cold firing, ${f(pMin)} MPa.`] },
    { key: 'port', label: 'Port ÷ throat area', value: f(J, 2), limit: '≥ 2', pass: J >= 2, page: 'motor/erosive-burning',
      working: ['A port that is small for its throat makes the gas fast, and the charge then burns faster near the nozzle. This model leaves that out, so it asks for a ratio of 2 or more.', `Port ${f(bb.portArea0, 0)} mm², throat ${f(At, 0)} mm².`] },
  ];
  return { checks, pass: checks.every((c) => c.pass), nominal, hot, cold, mass: tubeMass(d, nominal.propMass) };
}
/** The hot pressures of a case that cannot burst, so that the factor is right even when the real one fails. */
const hotPressures = (d: MotorDesign, bb: BurnBack) => fire(d, { tempC: CONTRACT.tHot, holds: true }, bb).frames.map((q) => q.p);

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
  return (one(c.peak, f.peak) + one(c.time, f.burnTime) + one(c.impulse, f.impulse / 1e3)) / 3;
}

/** The lightest design found by a search over the fields: the 100-point mark for mass. */
export const REFERENCE: MotorDesign = { ...LOOK_MOTOR, wall: 0.75, insulation: 2.6, grainLength: 765, port: { kind: 'star', points: 7, tipD: 125, valleyD: 54 }, throatD: 44.7, exitD: 121.5, coneDeg: 12 };
export const REFERENCE_MASS = 37; // kg
export const massScore = (mass: number) => Math.max(0, Math.min(100, 100 - 250 * (mass / REFERENCE_MASS - 1)));

export const WEIGHTS = { mass: 0.4, call: 0.3, batch: 0.3 };
/** The score of a contract. A design that misses a requirement scores nothing. */
export function score(r: Review, call: number, units: Unit[]) {
  const mass = massScore(r.mass.total), good = (100 * units.filter((u) => u.ok).length) / units.length;
  return { mass, call, batch: good, total: r.pass ? Math.round(WEIGHTS.mass * mass + WEIGHTS.call * call + WEIGHTS.batch * good) : 0 };
}
