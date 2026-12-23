// The sample contract of the look test: its requirements, checks that show their working, the batch and the score.
// Customer and contract are invented. Scatter values are illustrative. Cost and lead time are not modelled yet.

import { burnBack, type BurnBack, type Port } from '../grain.ts';
import { expansionState, machFromArea, pressureRatio } from '../nozzle.ts';
import { ALLOY, STEEL, bondPeakOf, type Solid } from './heat.ts';
import { burnLaw, caseRi, fire, grainOd, GAME_PROPELLANT as P, LOOK_MOTOR, P_AMB, T_REF, type Built, type Firing, type MotorDesign } from './motor.ts';

export const CONTRACT = { customer: 'Halden Dynamics', title: 'Boost motor, demonstration batch', impulse: 75e3, areaRatio: 1.5, burstFactor: 1.5, tCase: 180, tCold: -40, tHot: 60, qty: 12 };
export const RHO_LINER = 1100; // kg/m³, an EPDM insulation (illustrative)

/** Case metals of the sandbox: ultimate strength (MPa), density and weld efficiency, with the values of the material library. */
export const CASE_METALS: Record<string, { name: string; uts: number; rho: number; eff: number; heat: Solid }> = {
  d6ac: { name: 'D6AC steel', uts: 1520, rho: 7850, eff: 0.9, heat: STEEL },
  maraging: { name: 'Maraging 250 steel', uts: 1725, rho: 8000, eff: 0.9, heat: { k: 25.5, rho: 8000, cp: 450 } },
  s4130: { name: '4130 steel', uts: 655, rho: 7850, eff: 0.9, heat: { k: 42, rho: 7850, cp: 477 } },
  titanium: { name: 'Titanium 6Al-4V', uts: 950, rho: 4430, eff: 0.9, heat: { k: 6.7, rho: 4430, cp: 526 } },
  aluminium: { name: 'Aluminium 7075-T6, no weld', uts: 570, rho: 2810, eff: 1, heat: { ...ALLOY, k: 130 } },
};
export const metalOf = (d: MotorDesign) => CASE_METALS[d.caseMat ?? 'd6ac'] ?? CASE_METALS.d6ac;
export const setMetal = (d: MotorDesign, key: string): MotorDesign => { const m = CASE_METALS[key]; return m ? { ...d, caseMat: key, uts: m.uts, caseRho: m.rho, jointEff: m.eff } : d; };

/** What the player can change. The range keeps every shape valid to draw; `wide` is the range in the sandbox. */
export interface Field { key: string; part: 'case' | 'insulation' | 'charge' | 'throat' | 'cone'; label: string; unit: string; min: number; max: number; step: number; wide?: [number, number]; port?: Port['kind']; sandbox?: boolean }
export const FIELDS: Field[] = [
  { key: 'wall', part: 'case', label: 'Wall', unit: 'mm', min: 0.6, max: 3, step: 0.05, wide: [0.4, 8] },
  { key: 'insulation', part: 'insulation', label: 'Thickness', unit: 'mm', min: 1.5, max: 9, step: 0.1, wide: [0.5, 14] },
  { key: 'points', part: 'charge', port: 'star', label: 'Star points', unit: '', min: 3, max: 9, step: 1, wide: [3, 12] },
  { key: 'tipD', part: 'charge', port: 'star', label: 'Tip diameter', unit: 'mm', min: 70, max: 160, step: 1, wide: [50, 164] },
  { key: 'valleyD', part: 'charge', port: 'star', label: 'Valley diameter', unit: 'mm', min: 30, max: 100, step: 1, wide: [24, 140] },
  { key: 'd', part: 'charge', port: 'circular', label: 'Bore', unit: 'mm', min: 40, max: 150, step: 1 },
  { key: 'slots', part: 'charge', port: 'slots', label: 'Slots', unit: '', min: 2, max: 10, step: 1 },
  { key: 'coreD', part: 'charge', port: 'slots', label: 'Core diameter', unit: 'mm', min: 40, max: 120, step: 1 },
  { key: 'slotD', part: 'charge', port: 'slots', label: 'Slot tip diameter', unit: 'mm', min: 60, max: 164, step: 1 },
  { key: 'slotW', part: 'charge', port: 'slots', label: 'Slot width', unit: 'mm', min: 4, max: 24, step: 0.5 },
  { key: 'grainLength', part: 'charge', label: 'Length', unit: 'mm', min: 750, max: 1000, step: 5, wide: [700, 1100] },
  { key: 'r7', part: 'charge', label: 'Burn rate at 7 MPa', unit: 'mm/s', min: 4, max: 16, step: 0.1, sandbox: true },
  { key: 'n', part: 'charge', label: 'Pressure exponent', unit: '', min: 0.1, max: 0.6, step: 0.01, sandbox: true },
  { key: 'throatD', part: 'throat', label: 'Throat diameter', unit: 'mm', min: 34, max: 54, step: 0.1, wide: [28, 68] },
  { key: 'exitD', part: 'cone', label: 'Exit diameter', unit: 'mm', min: 100, max: 160, step: 0.1, wide: [90, 190] },
  { key: 'coneDeg', part: 'cone', label: 'Half-angle', unit: '°', min: 12, max: 20, step: 0.5, wide: [10, 25] },
];
export const PORTS: Record<'star' | 'circular' | 'slots', Port> = { star: { kind: 'star', points: 6, tipD: 120, valleyD: 60 }, circular: { kind: 'circular', d: 80 }, slots: { kind: 'slots', slots: 6, coreD: 60, slotW: 10, slotD: 130 } };
const num = (o: object) => o as unknown as Record<string, number>;
export const fieldsOf = (d: MotorDesign, sandbox: boolean) => FIELDS.filter((f) => (!f.port || f.port === d.port.kind) && (sandbox || !f.sandbox));
export const rangeOf = (f: Field, sandbox: boolean): [number, number] => (sandbox && f.wide ? f.wide : [f.min, f.max]);
export function getField(d: MotorDesign, key: string): number {
  if (key === 'n') return burnLaw(d).n;
  if (key === 'r7') { const b = burnLaw(d); return +(b.a * 7 ** b.n).toFixed(2); }
  return key in d.port ? num(d.port)[key] : num(d)[key];
}
/** Set one dimension, held to its range and step. A star tip or slot tip stays at least 6 mm (in diameter) outside the core. */
export function setField(d: MotorDesign, key: string, v: number, sandbox = false): MotorDesign {
  const f = fieldsOf(d, sandbox).find((q) => q.key === key);
  if (!f || !Number.isFinite(v)) return d;
  const [min, max] = rangeOf(f, sandbox), x = +(Math.round(Math.min(max, Math.max(min, v)) / f.step) * f.step).toFixed(4);
  if (f.sandbox) return { ...d, burn: { r7: getField(d, 'r7'), n: getField(d, 'n'), [key]: x } };
  if (!f.port) return { ...d, [key]: x };
  const port = { ...d.port, [key]: x } as Port;
  if (port.kind === 'star') { if (key === 'valleyD') port.tipD = Math.max(port.tipD, x + 6); else port.valleyD = Math.min(port.valleyD, port.tipD - 6); }
  if (port.kind === 'slots') { if (key === 'coreD') port.slotD = Math.max(port.slotD, x + 6); else port.coreD = Math.min(port.coreD, port.slotD - 6); port.slotW = Math.min(port.slotW, Math.floor(((Math.PI * port.coreD * 0.85) / port.slots) * 2) / 2); }
  return { ...d, port };
}
/** A design from outside, such as a shared link: every value goes through its range. Returns null if it is not a design. */
export function readDesign(v: unknown): MotorDesign | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>, port = (o.port ?? {}) as Record<string, unknown>, kind = port.kind as keyof typeof PORTS;
  if (!Object.hasOwn(PORTS, String(kind))) return null;
  let d: MotorDesign = { ...LOOK_MOTOR, port: PORTS[kind] };
  if (typeof o.caseMat === 'string' && Object.hasOwn(CASE_METALS, o.caseMat)) d = setMetal(d, o.caseMat);
  const burn = (o.burn ?? {}) as Record<string, unknown>;
  for (const f of fieldsOf(d, true)) { const q = f.port ? port[f.key] : f.sandbox ? burn[f.key] : o[f.key]; if (typeof q === 'number') d = setField(d, f.key, q, true); }
  return d;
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
  const shell = Math.PI * (ro * ro - ri * ri) * L * 1e-9 * d.caseRho, liner = Math.PI * (ri * ri - rg * rg) * L * 1e-9 * RHO_LINER;
  return { shell, liner, propMass, total: shell + liner + propMass };
}

export interface Check { key: string; label: string; value: string; limit: string; pass: boolean; working: string[]; page: string }
export interface Review { checks: Check[]; pass: boolean; nominal: Firing; hot: Firing; cold: Firing; mass: ReturnType<typeof tubeMass> }

/** Check a design against the contract. Each check carries its own working, in words and numbers. */
export function review(d: MotorDesign, bb: BurnBack = burnBackOf(d)): Review {
  const nominal = fire(d, { tempC: T_REF }, bb), hot = fire(d, { tempC: CONTRACT.tHot }, bb), cold = fire(d, { tempC: CONTRACT.tCold }, bb);
  const f = (v: number, k = 1) => v.toFixed(k), eps = (d.exitD / d.throatD) ** 2, At = (Math.PI * d.throatD ** 2) / 4;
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
const hotPressures = (d: MotorDesign, bb: BurnBack) => fire({ ...d, uts: 1e6 }, { tempC: CONTRACT.tHot }, bb).frames.map((q) => q.p);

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
