// The numbers behind "How a motor works", the first chapter of Guide (src/game/works.ts shows it, src/game/scenes/works.ts draws it). One small motor of fixed sizes, and every number from the functions
// that the bench uses. No page and no canvas in here.
//   SMALL            a round hole in one piece: scenes 1, 2, 5 and 6
//   SHAPES           the same case and the same length of charge with four shapes of the hole, each with the throat that brings it to 7 MPa: scene 3
//   settleAt(D)      what the pressure comes to with a throat of D mm, and whether the case holds it: scene 4
//   alongNozzle(d)   Mach number, speed, pressure and temperature from the closure to the exit: scene 5
//   cutAt(u)         the thrust with the cone cut off after a share of its length: scene 5
//   behind(t)        the case behind t mm of insulation, during the burn and while it cools: scene 6
//   doesOf(part)     what a part is for, in a dozen words, with its own number where there is one: scene 1
import { gasConstant, machFromArea, pressureRatio } from '../nozzle.ts';
import { burnBackOf, caseLimit, setField } from './contract.ts';
import { endsRun, gasTemp } from './heat.ts';
import { P_AMB, fire, grainOd, metalOf, propOf, thrustOf, type Firing, type MotorDesign } from './motor.ts';
import { nozzlePath, wallAt, type PartKey } from './outline.ts';

const CASE = { caseOd: 200, wall: 1.2, uts: 1520, jointEff: 0.9, caseRho: 7850, insulation: 4.8, grainLength: 560, coneDeg: 15, dome: 0.5, joint: 'thread', bolts: { n: 24, size: 8, cls: '10.9' } } satisfies Partial<MotorDesign>;
/** The motor of the chapter: 200 mm across and 0.9 m long, with a round hole. */
export const SMALL: MotorDesign = { ...CASE, endInsulation: 8, port: { kind: 'circular', d: 80 }, throatD: 34.6, exitD: 97.9 };
/** The same charge in two pieces that burn on their ends too. The hole grows and the ends eat it shorter, so its pressure hardly changes: what the throat does is seen alone. */
export const EVEN: MotorDesign = { ...SMALL, segments: 2, ends: 2, throatD: 30.2, exitD: 85.4 };
export type Shape = 'round' | 'star' | 'slots' | 'end';
export const SHAPES: Record<Shape, MotorDesign> = {
  round: { ...SMALL, insert: 'tungsten', throatD: 35.7, exitD: 101 }, // the same insert in all four: the tiny throat of the last one would wear away in graphite
  star: { ...SMALL, insert: 'tungsten', port: { kind: 'star', points: 6, tipD: 120, valleyD: 60, open: 0.4, fillet: 4 }, throatD: 35.9, exitD: 101.5 },
  slots: { ...SMALL, insert: 'tungsten', port: { kind: 'slots', slots: 8, coreD: 50, slotW: 8, slotD: 164 }, throatD: 51.9, exitD: 146.8 },
  end: { ...SMALL, insert: 'tungsten', port: { kind: 'end' }, throatD: 10.4, exitD: 29.4 },
};
const keep = <A, B>(f: (a: A) => B) => { const all = new Map<string, B>(); return (a: A) => { const k = JSON.stringify(a); let v = all.get(k); if (!v) all.set(k, (v = f(a))); return v; }; };
/** A firing at 20 °C. Without `holds` the case can burst. */
export const shotOf = keep((d: MotorDesign): Firing => fire(d, { tempC: 20 }, burnBackOf(d)));
/** The moment of the highest pressure at the nozzle, as a share of the burn, 0 to 1. */
const topAt = (f: Firing) => { let i = 0; f.frames.forEach((q, j) => { if (q.p > f.frames[i].p) i = j; }); return i; };

/** The range of the throat in scene 4, mm. */
export const THROAT = { from: 20, to: 42, step: 0.5, start: 30 };
/** `p`: MPa, where the pressure settles at its highest, or where the case bursts. `holds`: what the case holds, MPa. `made(p)` and `out(p)`: gas made at the burning surface and gas that the throat lets out at a pressure, kg/s, at that moment of the burn. `web`: how far it has burned then, share of the firing. */
export interface Settled { d: MotorDesign; p: number; holds: number; burst: boolean; flow: number; web: number; made(p: number): number; out(p: number): number }
export const settleAt = keep((throatD: number): Settled => {
  const d = setField(EVEN, 'throatD', throatD, true), n = propOf(d).n, still = shotOf(EVEN), q = still.frames[topAt(still)], burst = !!shotOf(d).burst, own = shotOf(d);
  // At one moment of the burn the gas made goes with p^n and the gas let out with p · A. They are equal where the firing of the drawn motor has them equal
  const made = (p: number) => q.mdot * (p / q.p) ** n, out = (p: number) => q.mdot * (p / q.p) * (d.throatD / EVEN.throatD) ** 2;
  return { d, p: burst ? own.burst!.p : own.peak, holds: own.burstPressure, burst, flow: made(burst ? own.burst!.p : own.peak), web: q.t / still.burnTime, made, out };
});
/** Where the two lines of scene 4 cross, MPa: p^(1 − n) goes with 1 ÷ A. */
export const crossing = (s: Settled) => { const n = propOf(s.d).n; return (s.made(1) / s.out(1)) ** (1 / (1 - n)); };

/** One place along the nozzle: x in mm from the middle of the charge, r the radius of the wall, `u` the share of the way from the first place to the exit. */
export interface Along { x: number; r: number; u: number; M: number; v: number; p: number; T: number }
/** One-dimensional flow at the highest pressure of the firing: slower than sound before the throat, as fast as sound in it, faster behind it. The corners of the drawing are rounded off, as they are on the part. */
export const alongNozzle = keep((d: MotorDesign): { at: Along[]; throat: number; pc: number } => {
  const { path, throatX, exitX } = nozzlePath(d), P = propOf(d), g = P.gamma, R = gasConstant(P), pc = Math.max(...shotOf(d).frames.map((q) => q.p)), from = path[0][0] - 26, N = 120, rt = d.throatD / 2, im = Math.round((N * (throatX - from)) / (exitX - from));
  let r = Array.from({ length: N + 1 }, (_, i) => wallAt(path, Math.max(path[0][0], from + ((exitX - from) * i) / N))); for (let n = 0; n < 6; n++) r = r.map((v, i) => (i && i < N ? (r[i - 1] + 2 * v + r[i + 1]) / 4 : v)); const over = r[im] - rt; r = r.map((v, i) => Math.max(i === im ? rt : rt * 1.0002, v - over * Math.exp(-(((i - im) / 9) ** 2))));
  const at = r.map((v, i): Along => { const u = i / N, M = i === im ? 1 : machFromArea((v / rt) ** 2, g, i > im), T = gasTemp(M, P); return { x: from + (exitX - from) * u, r: v, u, M, v: M * Math.sqrt(g * R * (T + 273)), p: pc * pressureRatio(M, g), T }; });
  return { at, throat: im / N, pc };
});
/** The same at any share of the way. */
export function placeAt(d: MotorDesign, u: number): Along { const { at } = alongNozzle(d), q = Math.min(1, Math.max(0, u)) * (at.length - 1), i = Math.min(at.length - 2, Math.floor(q)), a = at[i], b = at[i + 1], m = (n: keyof Along) => a[n] + (q - i) * (b[n] - a[n]); return { x: m('x'), r: m('r'), u, M: m('M'), v: m('v'), p: m('p'), T: m('T') }; }

/** The motor at the moment of its highest thrust, with only the share u of its cone behind the throat. `F`: N. `r`: radius of the wall there, mm. `v`: speed of the gas where the cone ends, m/s. `gain`: the thrust against that of the throat alone. */
export interface Cut { d: MotorDesign; r: number; F: number; M: number; v: number; p: number; gain: number }
const most = keep((d: MotorDesign) => shotOf(d).frames.reduce((a, q) => (q.F > a.F ? q : a)));
export const cutAt = keep((u: number): Cut => {
  const q = most(SMALL), P = propOf(SMALL), exitD = SMALL.throatD + u * (SMALL.exitD - SMALL.throatD), d = { ...SMALL, exitD }, M = u > 0 ? machFromArea((exitD / SMALL.throatD) ** 2, P.gamma, true) : 1, F = thrustOf(d, q.p, q.throat);
  return { d, r: exitD / 2, F, M, v: M * Math.sqrt(P.gamma * gasConstant(P) * (gasTemp(M, P) + 273)), p: q.p * pressureRatio(M, P.gamma), gain: F / thrustOf({ ...SMALL, exitD: SMALL.throatD }, q.p, q.throat) - 1 };
});

/** The range of the insulation in scene 6, mm. */
export const RUBBER = { from: 2, to: 12, step: 0.5, start: 8 };
/** The wall at the nozzle end, where the insulation is bare from ignition. `rows`: temperatures at `times`, at equal depths from the gas to the air, °C. `metal(t)`: the hottest of the case then. `limit`: what the case of the demonstration order may get to. */
export interface Behind { t: number; wall: number; times: number[]; rows: Float32Array[]; metal(t: number): number; peak: number; when: number; char: number; end: number; limit: number }
export const behind = keep((t: number): Behind => {
  const d = setField(SMALL, 'endInsulation', t, true), f = shotOf(d), run = endsRun(d, f, metalOf(d).heat), skip = Math.ceil((t / (t + d.wall)) * (run.rows[0].length - 1)), hot = run.rows.map((r) => r[skip]);
  return { t, wall: d.wall, times: run.times, rows: run.rows, peak: run.spot.peak, when: run.spot.when, char: run.spot.char, end: f.burnTime, limit: caseLimit(d), metal(s) { let i = 0; while (i < run.times.length - 2 && run.times[i + 1] < s) i++; const k = Math.min(1, Math.max(0, (s - run.times[i]) / (run.times[i + 1] - run.times[i] || 1))); return hot[i] + k * (hot[i + 1] - hot[i]); } };
});

/** The parts of scene 1, from the front to the back. */
export type Shown = Extract<PartKey, 'plug' | 'case' | 'insulation' | 'charge' | 'closure' | 'seal' | 'throat' | 'cone'>;
export const SHOWN: [key: Shown, name: string][] = [['plug', 'Front plug'], ['case', 'Case'], ['insulation', 'Insulation'], ['charge', 'Charge'], ['seal', 'Seal'], ['closure', 'Closure'], ['throat', 'Throat'], ['cone', 'Exit cone']];
/** The push of the gas on the closed ends at the highest pressure, as the weight of so many tonnes. */
export const pushOn = (d: MotorDesign) => (shotOf(d).peak * (Math.PI / 4) * grainOd(d) ** 2) / 9806.65;
export function doesOf(part: Shown): string {
  const d = SMALL, f = shotOf(d);
  switch (part) {
    case 'plug': return 'It closes the front end. The motor pushes the vehicle through it.';
    case 'case': return `It holds the gas in: here up to ${Math.round(f.peak / P_AMB / 5) * 5} times the pressure of the air outside.`;
    case 'insulation': return 'A layer of rubber. It chars slowly and keeps the heat away from the case.';
    case 'charge': return `The propellant: ${f.propMass.toFixed(0)} kg. It burns on the wall of the hole (port) and turns into hot gas.`;
    case 'seal': return 'A rubber ring in a groove (O-ring). It keeps the hot gas from leaking out.';
    case 'closure': return `It closes the case and carries the nozzle. The gas pushes on it with the weight of ${pushOn(d).toFixed(0)} tonnes.`;
    case 'throat': return 'The narrowest place. Its width sets the pressure in the whole motor.';
    case 'cone': return `The gas spreads out and speeds up here, to ${(placeAt(d, 1).v / 1000).toFixed(1)} km/s.`;
  }
}
