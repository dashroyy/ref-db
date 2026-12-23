// Heat in the game's motor: how hot each part gets during the burn and while it cools. One-dimensional conduction
// through the wall at each place, with the gas side from the Bartz correlation. The insulation at each angle is heated
// from the moment the flame front reaches it (the burn-back), so a star charge heats the case in stripes.
// Left out: conduction along the wall, radiation from the gas, the heat that charring absorbs, the wall lost to erosion.
// Units: mm, MPa, s, °C in the interface; SI inside.

import { portOutline, type Port } from '../grain.ts';
import { heatRatio } from '../nozzle.ts';
import { CLOSURES, CASE_METALS, INSERTS, INSULATION, CONES, type Propellant, type Solid } from './stock.ts';
import { frameAt, grainOd, insulOf, propOf, segmentsOf, GAME_PROPELLANT, type Firing, type MotorDesign } from './motor.ts';

// The materials of the sample motor
export type { Solid };
export const RUBBER = INSULATION.epdm.heat, STEEL = CASE_METALS.d6ac.heat, GRAPHITE = INSERTS.graphite.heat, PHENOLIC = CONES.cphen.heat, ALLOY = CLOSURES.al.heat;
export const T_AIR = 20; // °C
const H_AIR = 12, H_STILL = 5; // W/m²K, outside in air, and inside after the burn

type Gas = Pick<Propellant, 'gamma' | 'cStar' | 'tFlame'>;
/** Gas constant, J/kg·K, that makes c* and the flame temperature agree. */
export const gasConstant = (P: Gas) => (P.cStar ** 2 * P.gamma * (2 / (P.gamma + 1)) ** ((P.gamma + 1) / (P.gamma - 1))) / P.tFlame;
export const T_FLAME = GAME_PROPELLANT.tFlame - 273; // °C
/** Static temperature of the gas, °C, at a Mach number. */
export const gasTemp = (M: number, P: Gas = GAME_PROPELLANT) => P.tFlame / (1 + ((P.gamma - 1) / 2) * M * M) - 273;

/** Bartz heat transfer coefficient at the throat, W/m²K (MPa, mm), without the boundary-layer property factor. */
export function bartz(p: number, throatD: number, P: Gas = GAME_PROPELLANT) {
  const g = P.gamma, R = gasConstant(P), cp = (g * R) / (g - 1), Pr = (4 * g) / (9 * g - 5), MW = 8314.5 / R, mu = 1.184e-7 * Math.sqrt(MW) * P.tFlame ** 0.6;
  return ((0.026 / (throatD / 1000) ** 0.2) * (mu ** 0.2 * cp) / Pr ** 0.6) * ((p * 1e6) / P.cStar) ** 0.8;
}

/** Wall temperatures at the given times: rows of `cells` + 1 values at equal depths, from the hot face to the back. */
export function wall(layers: { m: Solid; t: number }[], times: number[], hGas: (t: number) => number, t0 = T_AIR, cells = 48, emissivity = 0.85, flame = T_FLAME): Float32Array[] {
  const total = layers.reduce((s, l) => s + l.t, 0), dx = total / cells / 1000, n = cells + 1; // nodes on the faces
  const matAt = (x: number) => { let s = 0; for (const l of layers) { s += l.t; if (x < s) return l.m; } return layers[layers.length - 1].m; };
  const edge = Array.from({ length: cells }, (_, i) => matAt(((i + 0.5) * total) / cells));
  const C = Array.from({ length: n }, (_, i) => ((i ? edge[i - 1].rho * edge[i - 1].cp : 0) + (i < cells ? edge[i].rho * edge[i].cp : 0)) * (dx / 2));
  const G = edge.map((m) => m.k / dx), T = new Float64Array(n).fill(t0), c = new Float64Array(n), d = new Float64Array(n), out = [Float32Array.from(T)];
  for (let s = 1; s < times.length; s++) {
    const dt = times[s] - times[s - 1], h = hGas((times[s] + times[s - 1]) / 2), hot = h > 0 ? h : H_STILL, Tg = h > 0 ? flame : T_AIR, a = T[cells] + 273, b0 = T_AIR + 273, out_ = H_AIR + emissivity * 5.67e-8 * (a * a + b0 * b0) * (a + b0); // air and radiation outside
    for (let i = 0; i < n; i++) { // implicit, solved by elimination
      const gl = i ? G[i - 1] : 0, gr = i < cells ? G[i] : 0, ext = i === 0 ? hot : i === cells ? out_ : 0;
      const b = C[i] / dt + gl + gr + ext + gl * (i ? c[i - 1] : 0);
      c[i] = -gr / b; d[i] = ((C[i] / dt) * T[i] + ext * (i === 0 ? Tg : T_AIR) + gl * (i ? d[i - 1] : 0)) / b;
    }
    for (let i = n - 1; i >= 0; i--) T[i] = d[i] - (i < n - 1 ? c[i] * T[i + 1] : 0);
    out.push(Float32Array.from(T));
  }
  return out;
}

/** The web that has burned when the flame reaches the case at each angle: the distance from there to the port outline. */
export function webToCase(port: Port, R: number, angles: number[]) {
  const pts = portOutline(port, 1);
  return angles.map((a) => { const x = R * Math.cos(a), y = R * Math.sin(a); let m = Infinity; for (const [px, py] of pts) m = Math.min(m, (px - x) ** 2 + (py - y) ** 2); return Math.sqrt(m); });
}

/** With a gap between segments, or with a burning end, some of the insulation meets the flame from the start. */
export const bareCase = (d: MotorDesign) => { const s = segmentsOf(d); return s.n > 1 || s.ends > 0; };

/** The hottest the steel gets behind the insulation, °C, where the flame arrives first. */
export function bondPeakOf(d: MotorDesign, f: Firing, metal: Solid = STEEL) {
  const P = propOf(d), end = f.burnTime, Rg = grainOd(d) / 2, y = bareCase(d) ? 0 : Math.min(...webToCase(d.port, Rg, Array.from({ length: 180 }, (_, i) => (Math.PI * i) / 90))), from = f.frames.find((q) => q.y >= y)?.t ?? end, hc = heatRatio(Rg ** 2 / (d.throatD ** 2 / 4));
  const times = [0, ...Array.from({ length: 60 }, (_, i) => (end * (i + 1)) / 60), ...Array.from({ length: 60 }, (_, i) => end + COOL * ((i + 1) / 60) ** 2.2)], cells = 32, bond = Math.ceil((d.insulation / (d.insulation + d.wall)) * cells);
  return Math.max(...wall([{ m: insulOf(d).heat, t: d.insulation }, { m: metal, t: d.wall }], times, (t) => (t >= from && t < end ? bartz(frameAt(f, t).p, d.throatD, P) * hc : 0), T_AIR, cells, 0.85, P.tFlame - 273).map((r) => r[bond]));
}

export const COOL = 300; // s of cooling after the burn
export const ANGLES = 96, STATIONS = 24, DEPTHS = 49;

export interface Heat {
  end: number; // s, when the firing ends
  caseAt(t: number, out?: Float32Array): Float32Array; // ANGLES rows of DEPTHS, from the bore of the insulation to the outside
  nozzleAt(t: number, out?: Float32Array): Float32Array; // STATIONS rows of DEPTHS, from the gas wall to 60 mm deep
  char: number; // mm, the deepest charring of the insulation
  bondPeak: number; // °C, the hottest the steel gets behind the insulation
}
/** One place of the nozzle: axial position, area ratio A/At there, and the wall behind it. */
export interface Station { ratio: number; layers: { m: Solid; t: number }[] }

export function heatOf(d: MotorDesign, f: Firing, stations: Station[], metal: Solid = STEEL): Heat {
  const P = propOf(d), rubber = insulOf(d), end = f.burnTime, times: number[] = [0];
  for (let i = 1; i <= 110; i++) times.push((end * i) / 110);
  for (let i = 1; i <= 90; i++) times.push(end + COOL * (i / 90) ** 2.2);
  const hot = (t: number) => (t < end ? bartz(frameAt(f, t).p, d.throatD, P) : 0), At = d.throatD ** 2 / 4, Rg = grainOd(d) / 2;
  // the case: a few contact times are solved, and every angle takes its value between two of them
  const webs = webToCase(d.port, Rg, Array.from({ length: ANGLES }, (_, i) => (2 * Math.PI * i) / ANGLES));
  const timeOf = (y: number) => { const q = f.frames.find((g) => g.y >= y); return q ? q.t : end; };
  const lo = bareCase(d) ? 0 : timeOf(Math.min(...webs)), hi = Math.max(lo + 1e-3, timeOf(Math.max(...webs))), K = 9, hc = heatRatio(Rg ** 2 / At);
  const layers = [{ m: rubber.heat, t: d.insulation }, { m: metal, t: d.wall }];
  const runs = Array.from({ length: K }, (_, i) => { const from = lo + ((hi - lo) * i) / (K - 1); return wall(layers, times, (t) => (t >= from ? hot(t) * hc : 0), T_AIR, DEPTHS - 1, 0.85, P.tFlame - 273); });
  const at = webs.map((y) => ((timeOf(y) - lo) / (hi - lo)) * (K - 1));
  const noz = stations.map((s) => wall(s.layers, times, (t) => hot(t) * heatRatio(Math.max(1, s.ratio)), T_AIR, DEPTHS - 1, 0.85, P.tFlame - 273)), deep = stations.map((s) => s.layers.reduce((q, l) => q + l.t, 0));
  const when = (t: number) => { const x = Math.max(0, Math.min(times[times.length - 1] - 1e-9, t)); let a = 0, b = times.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (times[m] <= x) a = m; else b = m; } return [a, (x - times[a]) / (times[b] - times[a])] as const; };
  const total = d.insulation + layers[1].t; let char = 0, bondPeak = T_AIR; const bond = Math.ceil((d.insulation / total) * (DEPTHS - 1));
  for (const row of runs[0]) for (let i = 0; i < DEPTHS; i++) { if (row[i] >= rubber.char) char = Math.max(char, Math.min(d.insulation, (i * total) / (DEPTHS - 1))); if (i >= bond) bondPeak = Math.max(bondPeak, row[i]); }
  return {
    end, char, bondPeak,
    caseAt(t, out = new Float32Array(ANGLES * DEPTHS)) {
      const [s, k] = when(t);
      at.forEach((a, j) => { const i0 = Math.min(K - 2, Math.floor(a)), w = a - i0; for (let i = 0; i < DEPTHS; i++) { const v = (r: Float32Array[]) => r[s][i] + k * (r[s + 1][i] - r[s][i]); out[j * DEPTHS + i] = (1 - w) * v(runs[i0]) + w * v(runs[i0 + 1]); } });
      return out;
    },
    nozzleAt(t, out = new Float32Array(stations.length * DEPTHS)) {
      const [s, k] = when(t);
      noz.forEach((r, j) => { for (let i = 0; i < DEPTHS; i++) { const x = Math.min(DEPTHS - 1.001, (((i * 60) / (DEPTHS - 1)) / deep[j]) * (DEPTHS - 1)), q = Math.floor(x), v = (row: Float32Array) => row[q] + (x - q) * (row[q + 1] - row[q]); out[j * DEPTHS + i] = v(r[s]) + k * (v(r[s + 1]) - v(r[s])); } });
      return out;
    },
  };
}
