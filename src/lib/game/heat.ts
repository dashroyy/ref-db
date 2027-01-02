// Heat in the game's motor: how hot each part gets during the burn and while it cools. One-dimensional conduction
// through the wall at each place, with the gas side from the Bartz correlation. The motor starts at the temperature it was
// conditioned to, and the air outside stays at 20 °C. The insulation behind the charge is heated from the moment the flame
// front reaches it (the burn-back), so a star charge heats the case in stripes, and slots at the nozzle end heat it there first. In the gaps
// between segments, beside a burning end and at the ends of the motor it is bare from ignition. Round a bundle of sticks all of it is, and the gas rushes past. Its surface wears away while the gas flows. The wall round
// the nozzle is a ring: heat that enters at the bore spreads outwards through an area that grows with the radius. The case is
// thin against its radius, and counts as flat. What a hot case still holds is in hotwall.ts.
// At the aft end the gas speeds up to the nozzle, so the insulation there takes more heat and wears faster than at the front.
// The particles in the gas glow onto the wall as well, and the more of them there are along the way of the light, the brighter: see CLOUD.
// Left out: conduction along the wall, the heat that charring absorbs, the wear of the nozzle.
// Units: mm, MPa, s, °C in the interface; SI inside.

import { freeAt, portOutline, webTo, type Port } from '../grain.ts';
import { GLOW, GLOW_MACH, gasConstant, heatRatio, machFromArea, throatFilm } from '../nozzle.ts';
import { CLOSURES, CASE_METALS, INSERTS, INSULATION, CONES, type Propellant, type Solid } from './stock.ts';
import { sectorOf, webAt } from '../grain3d.ts';
import { aftInsulOf, chargeOf, closureOf, isPlain, each, nozzlesOf, caseRi, endInsulOf, grainOd, insulOf, liningOd, metalOf, propOf, segmentsOf, GAME_PROPELLANT, P_AMB, THROAT_WEAR, turnOf, type Firing, type MotorDesign } from './motor.ts';
import { frontOf as lidSizes } from './front.ts';
import { coverOf, stillOf } from './mount.ts';
import { emissivity as shareOf, surfaceOf, type Surface } from './radiate.ts';

// The materials of the sample motor
export type { Solid };
export const RUBBER = INSULATION.epdm.heat, STEEL = CASE_METALS.d6ac.heat, GRAPHITE = INSERTS.graphite.heat, PHENOLIC = CONES.cphen.heat, ALLOY = CLOSURES.al.heat;
export const T_AIR = 20; // °C
/**
 * The glow of the hot particles in the gas, and of the gas itself, onto the insulation. Its emissivity is 1 − exp(−a·Q), and Q is what the light passes: share of particles × pressure (MPa) × bore (m) (NASA SP-8093, pp. 34 and 35).
 * `gas`: a clean gas glows as if a tenth of it were particles. That gives 0.35 in the sample motor and 0.6 in one twice as wide, close to what the charts for hot water vapour and carbon dioxide give (our estimate). `a` gives the sample motor
 * the GLOW of 0.8 that the nozzle page takes for an entrance. A bore of 50 mm with many particles at 2 MPa then has under 0.2, and a wide one at a high pressure nearly 1, as the monograph says. `wall`: K, of the char that the glow falls on.
 * The film of the game stands for the flow and the glow of the sample motor together, less what the charring takes up. The glow of a whole cloud may not simply be added to it, because nothing in this model takes up heat at the char (NASA
 * SP-8115, eq. 8). ASSUMPTION: the charring blocks the same share of the glow as of the flow. The source has the blowing for the flow alone (SP-8115, p. 82): the gas that leaves the char pushes the hot gas away, and only smoke in it would stop light. So the heat of a motor that glows more than the sample may be read too low, and of one that glows less too high. So only the difference to the sample counts: h × (h + ε·R) ÷ (h + 0.8·R), with h the film of the flow and R the film that the glow of a black cloud makes. The sample stays where it was. The cleaner, the smaller and the lower in
 * pressure a motor is, the less heat its gas gives to the surface; the case behind the insulation feels less of that difference than the film does. The wear goes with the heat (SP-8093, p. 40).
 */
export const CLOUD = { a: 3.47, gas: 0.1, wall: 1500 };
/** The emissivity of the gas in a chamber: share of particles, MPa, and the bore in mm. */
export const cloudOf = (ash: number, p: number, bore: number) => 1 - Math.exp((-CLOUD.a * (ash + CLOUD.gas) * p * bore) / 1000);
/** The film that a black cloud at the flame temperature (K) makes by its glow on the char, W/m²K. */
const glowFilm = (tFlame: number) => (5.67e-8 * (tFlame ** 4 - CLOUD.wall ** 4)) / (tFlame - CLOUD.wall);
/** The heat behind a cloud of emissivity `e` ÷ that behind the cloud of the sample, where the flow alone has the film `h`, W/m²K. `share`: how much of the glow counts there. */
const brighter = (h: number, e: number, black: number, share = 1) => (h > 0 ? (h + share * e * black) / (h + share * GLOW * black) : 1);
/**
 * The cloud of one motor. `p`: the mean pressure of its burn, MPa, each moment counted by its pressure, so that a long thin tail hardly moves it. `e`: its emissivity at that pressure. One value stands for the whole firing. The wall behind the charge meets the
 * flame in the last moments, when the cloud thins out, and the thickness that the game asks for there was set without that. `times`: the heat onto a wall ÷ what it would get from the cloud of the sample motor, where the flow alone has the film `h`.
 */
export function cloudIn(d: MotorDesign, f: Firing) {
  const a = f.frames, P = propOf(d), black = glowFilm(P.tFlame); let s = 0, q = 0; for (let i = 1; i < a.length; i++) { const dt = a[i].t - a[i - 1].t, m = (a[i].p + a[i - 1].p) / 2; s += m * dt; q += m * m * dt; }
  const p = s > 0 ? q / s : a[0].p, e = cloudOf(P.ash, p, liningOd(d)); return { p, e, times: (h: number, share = 1) => brighter(h, e, black, share) };
}
/** The heat that the gas gives to the insulation behind the charge, for each degree between them, ÷ what it would get from the cloud of the sample motor, at the mean pressure. */
export function glowOn(d: MotorDesign, f: Firing) { const { p, e, times } = cloudIn(d, f); return { e, times: times(bartz(p, d.throatD, propOf(d)) * heatRatio(Math.max(1, liningOd(d) / d.throatD) ** 2)) }; }
export const H_AIR = 12; const H_STILL = 5; // W/m²K, outside in air, and inside after the burn

/**
 * How much of the heat that a black body would send out leaves the outside of a wall, by its surface (radiate.ts): bare metal sends out a fifth or less of it, paint and resin nearly all. What heat has made of the surface stays, so it goes by the hottest so far.
 * The shares there are those for all the heat of a surface near room temperature, or for the camera's band, which holds nearly half of it.
 * Paint counts, whatever its colour: a painted steel case stays 5 to 14 °C cooler at its hottest than a bare one. So idOf (contract.ts) tells a painted motor from a bare one, and a check is of the one or the other.
 */
/** What the outside of a new case sends out, as a share of a black body: it goes with the paint and with the route, and with both the heat. */
export const caseSends = (d: MotorDesign) => surfaceOf(d, 'case').fresh.camera;
/** The same share for the outside of any part, once it has been at `top` °C: for the heat after the burn in the strain view (plastic.ts), which must not read the surfaces itself. */
export const sendsOf = (d: MotorDesign, part: Parameters<typeof surfaceOf>[1]) => { const s = surfaceOf(d, part); return (top: number): number => shareOf(s, 'camera', top); };
export const sends = (s: Surface) => { let top = -273; return (T: number) => shareOf(s, 'camera', (top = Math.max(top, T))); };
/** The same of a part of a motor, for a model that follows it through a burn. */
export const emitsOf = (d: MotorDesign, part: Parameters<typeof surfaceOf>[1]) => sends(surfaceOf(d, part));

type Gas = Pick<Propellant, 'gamma' | 'cStar' | 'tFlame'>;
export { gasConstant };
export const T_FLAME = GAME_PROPELLANT.tFlame - 273; // °C
/** Static temperature of the gas, °C, at a Mach number. */
export const gasTemp = (M: number, P: Gas = GAME_PROPELLANT) => P.tFlame / (1 + ((P.gamma - 1) / 2) * M * M) - 273;

/** Bartz heat transfer coefficient at the throat, W/m²K (MPa, mm). As on the nozzle page, without its two small factors (the curvature of the throat and σ). */
export const bartz = (p: number, throatD: number, P: Gas = GAME_PROPELLANT) => throatFilm(p, throatD, P);

export interface Layer { m: Solid; t: number; n?: number } // t: mm; n: cells
/** Whole cells for each layer. Without a number of its own a layer gets its share of `cells`. */
const cellsOf = (layers: Layer[], cells: number) => { const total = layers.reduce((s, l) => s + l.t, 0); return layers.map((l) => l.n ?? Math.max(3, Math.round((cells * l.t) / total))); };
/** J/kg·K for every 10 °C from −60 °C, out of the points of a curve. Outside them the end value goes on. */
const GAPS = 100, tables = new WeakMap<object, Float64Array>(), tableOf = (c: [number, number][]) => { let v = tables.get(c); if (!v) tables.set(c, (v = Float64Array.from({ length: GAPS + 1 }, (_, i) => { const T = 10 * i - 60; let j = 1; while (j < c.length - 1 && T > c[j][0]) j++; const [a, b] = [c[j - 1], c[j]]; return a[1] + Math.min(1, Math.max(0, (T - a[0]) / (b[0] - a[0]))) * (b[1] - a[1]); }))); return v; };
/**
 * March the temperatures through a wall, from the hot face to the back. Every layer has cells of its own, so a node sits on
 * every boundary. The steps are implicit. `wear` (mm/s) takes the surface of the first layer away: its nodes move with it and
 * stay evenly spaced. `each` sees the temperatures after every step and the depth worn so far (mm), and must not keep the array.
 *
 * With a radius `r0` (mm) of the hot face the wall is the ring round it: ρc ∂T/∂t = (1/r) ∂/∂r (k r ∂T/∂r). Everything counts for
 * each m² of hot face, so a conductance, a heat capacity and the film outside grow with the area there, r ÷ r0. Without a radius
 * the wall is flat. Only a flat wall may wear.
 *
 * A material behind the first may have a heat capacity that goes with its temperature (`warm` in stock.ts). Each node then has the value at the temperature that it will have halfway through the step, if it goes on as in the step before. The
 * conductivity stays one number: that of a case metal can be a fifth higher or lower and the case moves by 0.14 °C at most, because the insulation in front of it holds back a hundred times as much.
 */
function march(layers: Layer[], cells: number[], times: number[], hGas: (t: number) => number, t0: number | Float64Array /* or the temperature of every node, to go on from */, emissivity: number | ((T: number) => number), flame: number, wear: (t: number) => number, each: (T: Float64Array, worn: number, s: number) => void, r0 = 0) {
  const n = cells.reduce((a, b) => a + b, 1), k0 = cells[0], rc = layers[0].m.rho * layers[0].m.cp, L0 = layers[0].t / 1000, G = new Float64Array(n), C0 = new Float64Array(n), C1 = new Float64Array(n), T = typeof t0 === 'number' ? new Float64Array(n).fill(t0) : t0.slice(), c = new Float64Array(n), d = new Float64Array(n);
  const bend = r0 > 0 ? 1000 / r0 : 0, area = (x: number) => 1 + bend * x; let at = 0, x = 0; // area at a depth x (m), against the hot face. The half of a cell from a to b holds (b² − a²) ÷ 2 r0 = (b − a) × the area at its middle
  const warm: { from: number; to: number; w: Float64Array; cp: Float64Array }[] = []; let base = C1, was1 = T, ago = 0; // w: kg/m² that a node of such a layer stands for
  layers.forEach(({ m, t }, j) => { const dx = t / 1000 / cells[j], hot = j > 0 && m.warm; if (hot) { const w = new Float64Array(cells[j] + 1); for (let q = 0, z = x; q < cells[j]; q++, z += dx) { w[q] += ((m.rho * dx) / 2) * area(z + dx / 4); w[q + 1] += ((m.rho * dx) / 2) * area(z + (3 * dx) / 4); } warm.push({ from: at, to: at + cells[j], w, cp: tableOf(hot) }); }
    const C = j ? C1 : C0, cp = hot ? 0 : m.cp; for (let q = 0; q < cells[j]; q++, at++, x += dx) { G[at] = (m.k / dx) * area(x + dx / 2); C[at] += ((m.rho * cp * dx) / 2) * area(x + dx / 4); C[at + 1] += ((m.rho * cp * dx) / 2) * area(x + (3 * dx) / 4); } });
  if (warm.length) { base = C1.slice(); was1 = T.slice(); }
  let gone = 0; each(T, 0, 0);
  for (let s = 1; s < times.length; s++) {
    const dt = times[s] - times[s - 1], mid = (times[s] + times[s - 1]) / 2, h = hGas(mid), hot = h > 0 ? h : H_STILL, Tg = h > 0 ? flame : T_AIR, a = T[n - 1] + 273, b0 = T_AIR + 273, out = area(x) * (H_AIR + (typeof emissivity === 'number' ? emissivity : emissivity(T[n - 1])) * 5.67e-8 * (a * a + b0 * b0) * (a + b0)); // air and radiation outside
    const was = 1 - gone / L0; gone = Math.min(0.97 * L0, gone + (h > 0 ? (wear(mid) / 1000) * dt : 0)); const left = 1 - gone / L0, sweep = (rc * L0 * (was - left)) / dt; // the moving nodes carry heat with them
    if (warm.length) { // the capacity for this step
      const on = ago > 0 ? dt / (2 * ago) : 0; ago = dt; C1.set(base);
      for (const { from, to, w, cp } of warm) for (let i = from; i <= to; i++) { const v = Math.min(GAPS - 1e-6, Math.max(0, (T[i] + on * (T[i] - was1[i]) + 60) / 10)), a = Math.floor(v); C1[i] += w[i - from] * (cp[a] + (v - a) * (cp[a + 1] - cp[a])); }
      was1.set(T);
    }
    const per = 1 / dt, thin = 1 / left; let gl = 0, wl = 0;
    // Where the nodes move faster than heat crosses a cell, the heat between two of them comes from the deeper, colder one alone (`max`): with both in equal parts the values would swing below the start.
    for (let i = 0; i < n; i++) { // solved by elimination
      const own = i < k0, wr = own ? (sweep / 2) * (1 - (i + 0.5) / k0) : 0, gr = i === n - 1 ? 0 : own ? Math.max(G[i] * thin, wr) : G[i], ext = i === 0 ? hot : i === n - 1 ? out : 0, low = wl - gl, prev = i ? i - 1 : 0;
      const b = 1 / ((C0[i] * left + C1[i]) * per + gl + gr + ext + wl - wr + (i ? 0 : sweep) - (i ? low * c[prev] : 0));
      c[i] = (-gr - wr) * b; d[i] = ((C0[i] * was + C1[i]) * per * T[i] + (i === 0 ? hot * Tg : ext * T_AIR) - (i ? low * d[prev] : 0)) * b; gl = gr; wl = wr;
    }
    T[n - 1] = d[n - 1]; for (let i = n - 2; i >= 0; i--) T[i] = d[i] - c[i] * T[i + 1];
    each(T, gone * 1000, s);
  }
}

/** Wall temperatures at the given times: rows of node values from the hot face to the back, evenly spaced in each layer. `r0`: the radius of the hot face, mm, for a ring. */
export function wall(layers: Layer[], times: number[], hGas: (t: number) => number, t0 = T_AIR, cells = 48, emissivity = 0.85, flame = T_FLAME, wear: (t: number) => number = () => 0, r0 = 0): Float32Array[] {
  const out: Float32Array[] = []; march(layers, cellsOf(layers, cells), times, hGas, t0, emissivity, flame, wear, (T) => out.push(Float32Array.from(T)), r0); return out;
}

/** The web that has burned when the flame reaches the case at each angle: the distance from there to the port, with the wide and the rounded points of a star. */
export function webToCase(port: Port, R: number, angles: number[]) { const web = webTo(port); return angles.map((a) => web(R * Math.cos(a), R * Math.sin(a))); }

/** With a gap between segments, or with a burning end, some of the insulation behind the charge meets the flame from the start. So it does in an end burner. Sticks cover none of it. */
export const bareCase = (d: MotorDesign) => { const s = segmentsOf(d); return s.n > 1 || s.ends > 0 || d.port.kind === 'end' || d.port.kind === 'sticks'; };

/**
 * The pressure of the gas on the walls, MPa. The chamber fills and empties with the time constant V ÷ (A_t · c* · Γ²), so hot
 * gas goes on flowing for a moment after the last of the charge has burned. `off` is when it is down to the outside pressure.
 */
export function gasIn(d: MotorDesign, f: Firing): { p(t: number): number; end: number; off: number } {
  const P = propOf(d), a = f.frames, last = a[a.length - 1], end = f.burnTime, At = (Math.PI * last.throat ** 2) / 4e6, V = Math.PI * (liningOd(d) / 2000) ** 2 * ((d.grainLength + d.caseOd / 2) / 1000), tau = (V * P.cStar) / (At * gasConstant(P) * P.tFlame);
  const t = [a[0].t], p = [a[0].p]; for (let i = 1; i < a.length; i++) { const dt = a[i].t - a[i - 1].t; if (dt <= 0) continue; const lag = ((a[i].p - a[i - 1].p) / dt) * tau; t.push(a[i].t); p.push(a[i].p - lag + (p[p.length - 1] - a[i - 1].p + lag) * Math.exp(-dt / tau)); }
  const pe = p[p.length - 1], off = f.burst || pe <= P_AMB ? end : end + tau * Math.log(pe / P_AMB);
  return { end, off, p(x) { if (x < 0 || x >= off) return 0; if (x >= end) return pe * Math.exp((end - x) / tau); let lo = 0, hi = t.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (t[m] <= x) lo = m; else hi = m; } return hi ? p[lo] + ((x - t[lo]) / (t[hi] - t[lo])) * (p[hi] - p[lo]) : p[0]; } };
}

export const COOL = 300; // s of cooling after the burn
export const ANGLES = 96, STATIONS = 24, DEPTHS = 49, ALONG = 1024;
/** No charge is quite centred and none burns quite evenly, so some insulation always meets the flame in the last 2% of the burn (a game value). */
export const LATE = 0.02;
/** How hard the gas wears the insulation, against the rate for moderate flow: slow gas along the tube, faster gas behind the charge (regimes of the insulation page). */
const FLOW = { tube: 0.25, ends: 1 };
/**
 * What the gas does along the tube: how hard it wears the insulation there, and for sticks how the heat that it gives goes with the time. The gas of a bundle has only the room between and round the sticks. So it rushes
 * past the wall as it does in a port, at its fastest at the nozzle end, and slows down as they burn away. `open`: that room ÷ the throat area. Without it the gas has the whole tube.
 */
function alongTube(d: MotorDesign, f: Firing): { flow: number; open?: (t: number) => number } {
  if (d.port.kind !== 'sticks') return { flow: FLOW.tube }; const a = f.frames, y0 = a[0].y, room = (Math.PI * grainOd(d) ** 2) / 4, At = (Math.PI * d.throatD ** 2) / 4, t = a.map((q) => q.t), k = a.map((q) => (room - freeAt(d.port, q.y - y0).area) / At);
  return { flow: FLOW.ends, open(x) { let lo = 0, hi = t.length - 1; if (x >= t[hi]) return k[hi]; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (t[m] <= x) lo = m; else hi = m; } return hi ? k[lo] + (Math.max(0, x - t[lo]) / (t[hi] - t[lo] || 1)) * (k[hi] - k[lo]) : k[0]; } };
}
/** Cells through the insulation and the case, and steps before the flame, in the burn, while the chamber empties and while it cools. */
const GRID = { rubber: 40, metal: 6, before: 8, burn: 160, empty: 16, cool: 200 }, NOZZLE_GRID = { before: 0, burn: 90, empty: 8, cool: 90 }, LATER = 60; // and steps after those of the pictures, for the metal behind the throat
/** The largest speed of the wear × cell ÷ diffusivity in the insulation, and the most cells for one of the usual grid to stay below it. */
const SKIN = 1, FINEST = 8;
/** Time steps, s: short ones just after the flame arrives and after the burn, when the heat moves fast. A step ends at each of those moments. */
export function steps(g: { before: number; burn: number; empty: number; cool: number }, from: number, gas: { end: number; off: number }, last: number, fine = 1) {
  const some = (n: number, a: number, b: number, pow: number) => (b > a ? Array.from({ length: n * fine }, (_, i) => a + (b - a) * ((i + 1) / (n * fine)) ** pow) : []);
  return [0, ...some(g.before, 0, from, 1), ...some(g.burn, from, gas.end, 1.6), ...some(g.empty, gas.end, gas.off, 1), ...some(g.cool, gas.off, last, 2.6)];
}

/** When the flame has burned a web y, s: at the front of the charge, or at its aft end, where fast gas can bring it sooner. */
function reach(f: Firing, y: number, aft = false) {
  const a = f.frames, of = (i: number) => (aft ? a[i].yAft : a[i].y), late = (f.burst ? 1 : 1 - LATE) * f.burnTime; let lo = 0, hi = a.length - 1; if (y <= of(0)) return 0; if (y >= of(hi)) return late;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (of(m) <= y) lo = m; else hi = m; } return Math.min(late, a[lo].t + ((y - of(lo)) / (of(hi) - of(lo) || 1)) * (a[hi].t - a[lo].t));
}
/** The temperature of the metal at one place, at every step of its solution: times in s from ignition, and °C. */
export interface Trace { t: number[]; T: Float64Array }
/** When a trace is at its hottest, s: between two steps, by the parabola through the three highest points. 0 if it never gets hotter than at the start. */
function topOf({ t, T }: Trace) {
  let i = 0; for (let j = 1; j < T.length; j++) if (T[j] > T[i]) i = j; if (i === 0 || i === T.length - 1) return t[i];
  const a = (T[i] - T[i - 1]) / (t[i] - t[i - 1]), b = (T[i + 1] - T[i]) / (t[i + 1] - t[i]), k = (2 * (a - b)) / (t[i + 1] - t[i - 1]); return k > 0 ? Math.min(t[i + 1], Math.max(t[i - 1], (t[i - 1] + t[i]) / 2 + a / k)) : t[i]; // the slope falls from a, halfway into the first step, at the rate k
}
/** Is a trace at its hottest at its last step? */
const stillUp = ({ T }: Trace) => { const top = T[T.length - 1]; for (let i = 0; i < T.length - 1; i++) if (T[i] >= top) return false; return true; };
/**
 * The hottest that the case gets behind a piece of insulation (°C), and how deep that is charred and worn (mm). `skin`: the hottest that the
 * outside of the case gets there. `end`: the case when the burn ends, °C. `when`: its hottest moment, s from ignition, often long after the burn.
 * `rising`: that is only the end of the calculation, and the case is still getting warmer. After a cold firing it mostly drifts to the 20 °C of the air then.
 */
export interface Spot { peak: number; char: number; worn: number; skin: number; end: number; when: number; rising: boolean; aft?: boolean; other?: Spot } // of the ends of the motor: whether this is the aft end, and the other end where that was solved too. This is the hotter of the two
interface Place { t: number; from: number; flow: number; ratio?: number; open?: (t: number) => number; out?: number; still?: number; lid?: { m: Solid; t: number; sends: (T: number) => number } } // thickness, mm; when the flame arrives, s; how hard the gas wears it; area of the gas ÷ that of the throat, where it is not the whole bore; how far it stands out from the rest of the insulation, mm; the share of the heat that gas standing beside it gives it before the flame is there; and the metal behind it, where that is a lid and not the wall of the case
/** The temperatures of one place at its own times: rows of DEPTHS values at equal depths, from the bore of the usual insulation, also where a thicker one stands out from it. */
interface Run { times: number[]; rows: Float32Array[] }
/** Insulation that the filler of a potted charge stands for along the charge, mm. The gaps between segments have none, and the hottest place is there. */
const coverIn = (d: MotorDesign) => (segmentsOf(d).n > 1 ? 0 : coverOf(d));
/** A place behind such a cover: how much of the insulation itself is charred and worn. */
const less = (s: Spot, cover: number): Spot => (cover ? { ...s, char: Math.max(0, s.char - cover), worn: Math.max(0, s.worn - cover) } : s);
/**
 * The insulation of one real motor, which holds `k` times as well as that of the drawing: one that is k times as thick, drawn in the thickness of the drawing. It conducts and wears less by k and holds more heat by k, so the heat equation is
 * that of the thicker layer to the last term, and every depth in a picture stays where the drawing has it.
 */
const heldBy = (q: ReturnType<typeof insulOf>, k = 1) => (k === 1 ? q : { ...q, heat: { ...q.heat, k: q.heat.k / k, rho: q.heat.rho * k }, erosion: q.erosion / k });
/** Solves places of the case of one motor. The gas gives the wall `heat` times what the Bartz correlation says. With a `run` the temperatures through the wall are kept, of every second step, and with a `trace` that of the metal at every step. */
function solver(d: MotorDesign, f: Firing, metal: Solid, fine = 1, heat = 1) {
  const P = propOf(d), rubber = heldBy(insulOf(d), f.insul), gas = gasIn(d, f), film = bartz(1, d.throatD, P), k1 = GRID.metal * fine, more = cloudIn(d, f).times, skin = surfaceOf(d, 'case');
  return (q: Place, run?: Run, trace?: Trace): Spot => {
    const back = q.lid?.m ?? metal, deep = q.lid?.t ?? d.wall, from = Math.min(q.from, gas.end), last = gas.end + Math.max(COOL, (0.6 * (q.t / 1000) ** 2 * rubber.heat.rho * rubber.heat.cp) / rubber.heat.k), Rg = caseRi(d) - q.t, hc = film * heatRatio(q.ratio ?? Math.max(1, (2 * Rg) / d.throatD) ** 2);
    const { open } = q, rush = open && ((t: number) => film * heatRatio(Math.max(1, open(t)))), flow = (t: number) => (rush && t >= q.from ? rush(t) : hc) * gas.p(t) ** 0.8; // what the flow alone would give, W/m²K
    const wears = (t: number) => (q.still && t < q.from ? 0 : 1) * q.flow * rubber.erosion * (gas.p(t) / THROAT_WEAR.pRef) ** THROAT_WEAR.m * more(flow(t)); // mm/s
    // Insulation that wears fast and conducts little (cork) is hot only in a skin that is thinner than a cell of the usual grid, and a whole hot cell chars too much below it after the burn. So its cells are as thin as the skin asks for.
    let fast = 0; for (let i = 0; i <= 8; i++) fast = Math.max(fast, wears(from + ((gas.end - from) * i) / 8)); const k0 = GRID.rubber * fine * Math.min(FINEST, Math.max(1, Math.ceil(((fast / 1000) * (q.t / 1000 / GRID.rubber / fine) * rubber.heat.rho * rubber.heat.cp) / rubber.heat.k / SKIN)));
    const times = steps(q.still ? { ...GRID, before: 6 * GRID.before } : GRID, from, gas, last, fine), spot: Spot = { peak: f.tempC, char: 0, worn: 0, skin: f.tempC, end: f.tempC, when: 0, rising: false }, metalT: Trace = { t: times, T: new Float64Array(times.length) };
    march([{ m: rubber.heat, t: q.t }, { m: back, t: deep }], [k0, k1], times, (t) => { const h = t >= q.from || q.still ? flow(t) : 0; return h * heat * more(h) * (t >= q.from ? 1 : q.still ?? 0); }, f.tempC, q.lid?.sends ?? sends(skin), P.tFlame - 273, wears, (T, worn, s) => {
      metalT.T[s] = T[k0]; if (times[s] <= gas.end + 1e-9) spot.end = T[k0]; spot.peak = Math.max(spot.peak, T[k0]); spot.skin = Math.max(spot.skin, T[k0 + k1]); spot.worn = worn;
      let i = k0; while (i >= 0 && T[i] < rubber.char) i--; if (i >= 0) spot.char = Math.max(spot.char, worn + ((q.t - worn) * (i === k0 ? k0 : i + (T[i] - rubber.char) / (T[i] - T[i + 1]))) / k0);
      if (!run || (s % 2 && s < times.length - 1)) return; const out = new Float32Array(DEPTHS), skip = q.out ?? 0, step = (q.t - skip + deep) / (DEPTHS - 1); run.times.push(times[s]); run.rows.push(out);
      for (let j = 0; j < DEPTHS; j++) { const x = skip + j * step, u = x <= worn ? 0 : x < q.t ? ((x - worn) / (q.t - worn)) * k0 : k0 + Math.min(1, (x - q.t) / deep) * k1, n = Math.min(k0 + k1 - 1, Math.floor(u)); out[j] = T[n] + (u - n) * (T[n + 1] - T[n]); }
    });
    spot.char = Math.max(spot.char, spot.worn); spot.when = topOf(metalT); spot.rising = stillUp(metalT); if (trace) Object.assign(trace, metalT); return spot;
  };
}
/** The first contact of the flame with the insulation behind a charge of one shape, s: at once where a part of it is bare, or else over the outermost points of the port, at the aft end. */
const first = (d: MotorDesign, f: Firing) => (bareCase(d) ? 0 : reach(f, grainOd(d) / 2 - Math.max(...portOutline(d.port, 1).map(([x, y]) => Math.hypot(x, y))), true));

/** When length `j` of a charge that changes along the way has burned a web w, s. */
function reachIn(f: Firing, j: number, w: number) {
  const a = f.frames, late = (f.burst ? 1 : 1 - LATE) * f.burnTime, of = (i: number) => a[i].webs![j]; let lo = 0, hi = a.length - 1; if (w <= of(0) + 1e-6) return 0; if (w > of(hi)) return late;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (of(m) < w) lo = m; else hi = m; } return Math.min(late, a[lo].t + ((w - of(lo)) / (of(hi) - of(lo) || 1)) * (a[hi].t - a[lo].t));
}
/** Which lengths of the march lie on the thicker insulation. */
const onThick = (d: MotorDesign, f: Firing) => { const c = chargeOf(d); return f.bb.cells!.map((q) => c.pieces[q.piece].lengths[q.length % 100].od !== undefined); };
/** For a charge that changes along the way: the first contact in each length of the march, s. */
export const firsts = (d: MotorDesign, f: Firing): number[] => f.bb.cells!.map((q, j) => reachIn(f, j, q.web));
/** The first contact under the usual thickness, and under the thicker insulation where the flame comes early, if there is any. Infinity: no charge lies on it. */
export function contacts(d: MotorDesign, f: Firing): { usual: number; early?: number } {
  if (isPlain(d)) return { usual: first(d, f) }; const t = firsts(d, f), thick = onThick(d, f), least = (on: boolean) => Math.min(...t.filter((_, j) => thick[j] === on)); if (!d.hotInsulation || d.port.kind === 'end') return { usual: bareCase(d) ? 0 : least(false) };
  return { usual: least(false), early: segmentsOf(d).n > 1 ? 0 : least(true) }; // the gaps between segments have the thicker one
}

/** The two ends of the motor, bare from ignition: the front dome, where the gas has the whole bore, and the aft end up to where the wall turns in to the nozzle. The gas is faster there. By the law of the film it gives more heat, and it wears the insulation faster in the same measure (NASA SP-8093, pp. 40 and 41: the wear goes with the heat, and with the local speed). What is worn away takes its heat along, so with much wear the front can be the hotter end by a degree or two. */
const frontOf = (d: MotorDesign): Place => ({ t: endInsulOf(d), from: 0, flow: FLOW.ends }), aftOf = (d: MotorDesign): Place => { const ratio = Math.max(1, (2 * turnOf(d)) / d.throatD) ** 2; return { t: aftInsulOf(d), from: 0, flow: FLOW.ends * Math.max(1, heatRatio(ratio) / heatRatio(Math.max(1, (2 * (caseRi(d) - aftInsulOf(d))) / d.throatD) ** 2)), ratio }; };
/** The metal of a lid or a flat end in front, under the insulation of the front end: the same march as for the case there. Its heat cannot be shared out by mass from that of the case: thick metal stays cooler, so it draws on the hot insulation for longer. */
const lidPlace = (d: MotorDesign): Place | null => { const s = lidSizes(d); return s && { ...frontOf(d), lid: { m: s.kind === 'flat' ? metalOf(d).heat : closureOf(d).heat, t: s.t, sends: sendsOf(d, s.kind === 'flat' ? 'case' : 'closure') } }; };
export const lidHeat = (d: MotorDesign, f: Firing): Spot | null => { const q = lidPlace(d); return q && solver(d, f, metalOf(d).heat)(q); };
/** Both ends as one spot: the hotter, with the other in `other`. */
const hotterEnd = (front: Spot, aft: Spot): Spot => (aft.peak >= front.peak ? { ...aft, aft: true, other: front } : { ...front, aft: false, other: aft });
/** Where the case gets hottest: behind the charge, or at the ends of the motor, where the insulation is bare from ignition. `early`: under the thicker insulation where the flame comes early, if there is any; `at` counts it as behind the charge. */
export interface Bond { tube: Spot; early?: Spot; ends: Spot; peak: number; at: 'tube' | 'ends' }
/**
 * `keep`: takes the temperatures of the metal at both places, for what a hot wall still holds (hotwall.ts). `known`: the ends of the motor, where they are solved already. A crack in the charge changes nothing there.
 * `off`: a real motor against the model, for sure.ts. Its insulation does the work of `thick` times what is drawn, the flame gets to the case `sooner`, s, and the gas gives the wall `heat` times as much.
 */
export function bondOf(d: MotorDesign, f: Firing, metal: Solid = STEEL, fine = 1, keep?: { tube: Trace; early?: Trace; ends: Trace }, known?: Spot, { thick = 1, sooner = 0, heat = 1 }: { thick?: number; sooner?: number; heat?: number } = {}): Bond {
  const solve = solver(d, f, metal, fine, heat), cover = coverIn(d), at = contacts(d, f), from = (t: number) => (t > 0 ? Math.max(0, t - sooner) : t), tube = less(solve({ t: thick * d.insulation + cover, from: from(at.usual), ...alongTube(d, f), still: stillOf(d) }, undefined, keep?.tube), cover), early = at.early === undefined ? undefined : solve({ t: thick * d.hotInsulation!, from: from(at.early), flow: FLOW.tube }, undefined, keep?.early), top = Math.max(tube.peak, early?.peak ?? 0), tip = (q: Place, k?: Trace) => solve({ ...q, t: thick * q.t }, undefined, k), front: Trace = { t: [], T: new Float64Array(0) }, ends = known ?? hotterEnd(tip(frontOf(d), front), tip(aftOf(d), keep?.ends)); if (keep && ends.aft === false) Object.assign(keep.ends, front); return { tube, ...(early ? { early } : {}), ends, peak: Math.max(top, ends.peak), at: ends.peak > top ? 'ends' : 'tube' };
}
/** The hottest the case gets behind its insulation, °C, for a firing that starts at the temperature of the motor. */
export const bondPeakOf = (d: MotorDesign, f: Firing, metal: Solid = STEEL) => bondOf(d, f, metal).peak;
/** The temperatures through the wall at the nozzle end of the motor, where the insulation is bare from ignition: rows of DEPTHS values at equal depths from the gas to the air, at `times`. For a picture of them (works.ts). */
export const endsRun = (d: MotorDesign, f: Firing, metal: Solid = STEEL): Run & { spot: Spot } => { const run: Run = { times: [], rows: [] }, spot = solver(d, f, metal)(aftOf(d), run); return { ...run, spot }; };
const TIMES = 10; // of contact with the flame that are solved for each thickness of the insulation
/** Rows of the case. Behind the charge: `RUNS`, the later the flame comes the higher, the first half under the thicker insulation and the second half under the usual one. Then the front end of the motor, the part inside the closure, where no gas comes, the aft end, and what closes a front without a dome (with a dome: the front end again). */
export const RUNS = 2 * TIMES, ROWS = RUNS + 4, AFT = RUNS + 2, LID = RUNS + 3;

export interface Heat {
  end: number; tempC: number; // s, when the firing ends; °C, of the motor before ignition
  bond: Bond; bondPeak: number; char: number; // char: mm, the deepest charring of the insulation behind the charge
  rowsAt(t: number, out?: Float32Array): Float32Array; // ROWS rows of DEPTHS, from the bore of the insulation, as drawn, to the outside
  angle: Float32Array; // ANGLES pairs: the row of each angle at the front and at the aft end of the charge. For a charge that changes along the way: in two of its rings, see ringsOf()
  along: Float32Array; // ALONG places from x0 to x1: the row that a burning end or a gap brings (none there is higher), the share of the aft end or of the second ring, the share of the ends of the motor, the share inside the closure
  x0: number; x1: number; // mm, from the middle of the charge
  lid(t: number): number; // °C, on the outside of what closes a front without a dome
  outside(t: number, x: number, th: number): number; // °C, on the outside of the case at x (mm) and an angle
  nozzleAt(t: number, out?: Float32Array): Float32Array; // STATIONS rows of DEPTHS, from the gas wall to 60 mm deep
  behind: ThroatMetal | null; // the metal behind the throat, if one of the stations is at the throat
  intoMetal(t: number): Float64Array; // for each station the heat that has gone into the last of its layers through the face in front of it up to a time, J for each m² of the hot face: what that layer holds and what it has lost to the air. 0 where the wall is one layer
  films(t: number): Float64Array; // for each station what the gas gives its hot face, W/m²K, and 0 when the gas has gone
  flame: number; rowsEnd: number; // °C; and s, the last time of the rows of the case: rowsAt() gives those of this moment later on
  later(to: number): { nozzleAt(t: number, out?: Float32Array): Float32Array; intoMetal(t: number): Float64Array }; // the nozzle followed up to a time long after the pictures end: the closure of a large motor is hottest then. Worked out only when it is asked for
}
/** One place of the nozzle: area ratio A/At there, the wall behind it, and the radius of its gas side in mm (without one the wall is flat). At the `throat` the last layer is the metal of the closure. `before`: in front of the throat, where the wall sees the cloud in the chamber as long as the gas is slower than about Mach 0.8. */
export interface Station { ratio: number; layers: Layer[]; r?: number; throat?: boolean; before?: boolean }
/**
 * The metal of the closure behind the throat insert and its sleeve, °C: when the burn ends, and at its hottest, `when` s from ignition. It is read at a
 * node inside the metal, so the steep step through the sleeve beside it never mixes in. `at` gives it at any time, for a sensor. For information only:
 * the model is one-dimensional, and nothing loads this metal when it is hot. Heat that runs along the closure is left out, so it reads on the high side.
 * An insert has its values at 20 °C here, and not the mean of a hot wall (`hot` in stock.ts) that the wear at the throat is worked out with. With those the metal reads 20 to 50 °C lower in the ready motors, and the graphite 12 mm deep up to 940 °C lower
 * as the burn ends. The char of a phenolic conducts more than the one number that it has: with the values of NASA CR-72080 the metal reads higher by as much or more. So neither is taken in without the other.
 * `rising`: as for a Spot.
 */
export interface ThroatMetal { end: number; peak: number; when: number; rising: boolean; at(t: number): number }
/** Is there a place where only graphite or carbon stands between the gas and the metal? Such a wall insulates nothing. */
export const bareWall = (stations: readonly Station[]) => stations.some((s) => s.layers.length > 1 && s.layers.slice(0, -1).every((l) => l.m.k > 10));
/** The same metal as the solid model has it (plastic.ts), where the heat spreads in the closure: kept for each firing for which that was worked out. */
export const spreadMetal = new WeakMap<Firing, ThroatMetal>();
export function metalFrom({ t, T }: { t: number[]; T: number[] }, burnEnd: number): ThroatMetal { const m: Trace = { t, T: Float64Array.from(T) }, at = (s: number) => { const [a, k] = when(t, s); return T[a] + k * (T[a + 1] - T[a]); }; return { end: at(burnEnd), peak: Math.max(...T), when: topOf(m), rising: stillUp(m), at }; }
/** Where a time lies between the steps of a solution: the step before it, and the share of the way to the next. */
const when = (times: number[], t: number) => { const x = Math.max(0, Math.min(times[times.length - 1] - 1e-9, t)); let a = 0, b = times.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (times[m] <= x) a = m; else b = m; } return [a, (x - times[a]) / (times[b] - times[a])] as const; };
/** What the gas gives the wall at a place of the nozzle at any time, W/m²K: the flow, and the glow of the chamber as far as the place sees it. */
function filmIn(d: MotorDesign, f: Firing) {
  const P = propOf(d), gas = gasIn(d, f), more = cloudIn(d, f).times, film = bartz(1, each(d, d.throatD), P);
  return (q: Station) => { const h = film * heatRatio(Math.max(1, q.ratio)), slow = q.before ? Math.min(1, Math.max(0, (GLOW_MACH + 0.1 - machFromArea(Math.max(1, q.ratio), P.gamma, false)) / 0.2)) : 0; return (t: number) => { const now = h * gas.p(t) ** 0.8; return slow ? now * more(now, slow) : now; }; };
}
/** What a wall of the nozzle has let into its last layer, the metal of the closure, at each of these times: J for each mm along the nozzle, all round, and for all nozzles. The heat is taken where the last layer begins. */
export function intoMetal(d: MotorDesign, f: Firing, times: number[]): (q: Station) => number[] {
  const film = filmIn(d, f), flame = propOf(d).tFlame - 273, skin = surfaceOf(d, 'closure'), n = nozzlesOf(d);
  return (q) => {
    const layers = q.layers, cells = cellsOf(layers, 48), m = layers.length - 2, at = cells.slice(0, m + 1).reduce((a, b) => a + b, 0), cell = layers[m].t / cells[m], deep = layers.slice(0, m + 1).reduce((a, l) => a + l.t, 0), r0 = q.r ?? 0, G = ((1000 * layers[m].m.k) / cell) * (r0 ? 1 + (deep - cell / 2) / r0 : 1), out = [0];
    march(layers, cells, times, film(q), f.tempC, sends(skin), flame, () => 0, (T, _, s) => { if (s) out.push(out[s - 1] + G * (T[at - 1] - T[at]) * (times[s] - times[s - 1])); }, r0); const round = 2 * Math.PI * (r0 / 1000) * n * 1e-3; return out.map((v) => v * round);
  };
}
/** Solves places of the nozzle of one motor. The metal behind the throat gets hottest late, so that place is followed for longer than the pictures need. */
function nozzleSolver(d: MotorDesign, f: Firing) {
  const P = propOf(d), gas = gasIn(d, f), film = filmIn(d, f), shown = steps(NOZZLE_GRID, 0, gas, gas.end + COOL), later = Array.from({ length: LATER }, (_, i) => gas.end + COOL + 1500 * (d.caseOd / 200) ** 2 * ((i + 1) / LATER) ** 1.5); // the time that heat takes grows as the square of the size
  return (q: Station): Run & { behind: ThroatMetal | null; into: number[]; film(t: number): number; on(times: number[]): Run & { into: number[] } } => {
    const layers = q.layers, cells = cellsOf(layers, 48), X = [0]; layers.forEach((l, j) => { const a = X[X.length - 1]; for (let i = 1; i <= cells[j]; i++) X.push(a + (l.t * i) / cells[j]); });
    const at = Array.from({ length: DEPTHS }, (_, i) => Math.max(1, X.findIndex((v) => v >= Math.min(X[X.length - 1], (60 * i) / (DEPTHS - 1)) - 1e-9))), share = at.map((j, i) => Math.min(1, ((60 * i) / (DEPTHS - 1) - X[j - 1]) / (X[j] - X[j - 1])));
    const times = q.throat ? [...shown, ...later] : shown, rows: Float32Array[] = [], node = X.length - cells[cells.length - 1], metal: Trace = { t: times, T: new Float64Array(times.length) }; let end = f.tempC; // the first node inside the last layer
    const into: number[] = [], back = layers[layers.length - 1], m0 = node - 1, wide = (x: number) => 1 + (q.r ? x / q.r : 0), dx = X[node] - X[m0], skin = surfaceOf(d, back.m === closureOf(d).heat ? 'closure' : 'cone'), outside = wide(X[X.length - 1]), heatIn = film(q);
    const count = (lost: number, last: number, top: number, out: number[]) => { const dull = sends(skin); dull(top); return (T: Float64Array, dt: number) => { // the heat that has gone into the last layer: what it holds and what it has lost, as march() counts it
      if (layers.length < 2) return void out.push(0); const c = (back.m.rho * back.m.cp * dx) / 2000; let held = 0; for (let i = m0; i + 1 < X.length; i++) held += c * (wide(X[i] + dx / 4) * (T[i] - f.tempC) + wide(X[i] + (3 * dx) / 4) * (T[i + 1] - f.tempC)); const a = last + 273, b = T_AIR + 273;
      if (dt) lost += dt * outside * (H_AIR + dull(last) * 5.67e-8 * (a * a + b * b) * (a + b)) * (T[T.length - 1] - T_AIR); last = T[T.length - 1]; out.push(held + lost); stop.lost = lost; }; }, stop = { T: new Float64Array(0), lost: 0, top: f.tempC }, tally = count(0, f.tempC, f.tempC, into);
    const rowOf = (T: Float64Array) => { const out = new Float32Array(DEPTHS); for (let i = 0; i < DEPTHS; i++) { const j = at[i]; out[i] = T[j - 1] + share[i] * (T[j] - T[j - 1]); } return out; };
    march(layers, cells, times, heatIn, f.tempC, sends(skin), P.tFlame - 273, () => 0, (T, _, s) => {
      metal.T[s] = T[node]; if (times[s] <= gas.end + 1e-9) end = T[node]; if (s >= shown.length) return;
      tally(T, s ? times[s] - times[s - 1] : 0); stop.top = Math.max(stop.top, T[T.length - 1]); if (s === shown.length - 1) stop.T = T.slice(); rows.push(rowOf(T));
    }, q.r);
    const on = (more: number[]) => { const o = { times: [shown[shown.length - 1], ...more], rows: [] as Float32Array[], into: [] as number[] }, go = count(stop.lost, stop.T[stop.T.length - 1], stop.top, o.into), dull = sends(skin), kept = stop.lost; dull(stop.top); march(layers, cells, o.times, heatIn, stop.T, dull, P.tFlame - 273, () => 0, (T, _, s) => { go(T, s ? o.times[s] - o.times[s - 1] : 0); o.rows.push(rowOf(T)); }, q.r); stop.lost = kept; return o; };
    return { times: shown, rows, into, film: heatIn, on, behind: q.throat ? { end, peak: metal.T.reduce((a, b) => Math.max(a, b)), when: topOf(metal), rising: stillUp(metal), at(t) { const [a, k] = when(times, t); return metal.T[a] + k * (metal.T[a + 1] - metal.T[a]); } } : null };
  };
}
/** The metal behind the throat alone, without the rest of the heat model: one wall of the nozzle. */
export const throatMetal = (d: MotorDesign, f: Firing, stations: Station[]): ThroatMetal | null => { const q = stations.find((s) => s.throat); return q ? nozzleSolver(d, f)(q).behind : null; };

/**
 * For a charge that changes along the way: the rows of every place, in the form that Heat has. The time of contact hangs on the place along the charge and on the angle, but a picture keeps only two
 * rings of rows (`angle`), and for each place along the charge the share of the second (it may be more than 1 or less than 0) and the highest row there. Two rings are enough for two ports, for a
 * draught, or for a place with thicker insulation; which two, and the shares, are those with the least error over the whole charge. `row`: of a time and a thickness.
 */
function ringsOf(d: MotorDesign, f: Firing, row: (t: number, thick: boolean) => number): { angle: number[]; at: (x: number) => [top: number, share: number] } {
  const c = chargeOf(d), R = caseRi(d), thick = onThick(d, f), N = 4, { S, round } = sectorOf(...c.pieces), fold = (i: number) => { const a = ((2 * Math.PI * i) / ANGLES) % (2 * S); return +Math.min(a, 2 * S - a).toFixed(9); };
  const all = Array.from({ length: ANGLES }, (_, i) => (round ? 0 : fold(i))), some = [...new Set(all)], often = some.map((a) => all.filter((v) => v === a).length); // the section repeats itself, so few angles differ
  type Ring = number[]; const rings: { from: number; to: number; of: Ring[] }[] = [];
  f.bb.cells!.forEach((q, j) => { const p = c.pieces[q.piece], r = R - (thick[j] ? d.hotInsulation! : d.insulation); if (j && q.from > f.bb.cells![j - 1].to + 1e-6) rings.push({ from: f.bb.cells![j - 1].to, to: q.from, of: Array.from({ length: N + 1 }, () => some.map(() => row(0, !!d.hotInsulation))) }); // a gap
    rings.push({ from: q.from, to: q.to, of: Array.from({ length: N + 1 }, (_, i) => { const x = q.from + ((q.to - q.from) * i) / N; return some.map((a) => row(reachIn(f, j, webAt(c, p, x, r * Math.cos(a), r * Math.sin(a))), thick[j])); }) }); });
  /** The share of ring b, against ring a, that comes nearest to a ring; and the error that is left. */
  const fit = (q: Ring, a: Ring, b: Ring): [share: number, miss: number, top: number] => { let up = 0, down = 0, top = 0, miss = 0; for (let i = 0; i < q.length; i++) { const e = b[i] - a[i]; up += often[i] * (q[i] - a[i]) * e; down += often[i] * e * e; top = Math.max(top, q[i]); } const k = down > 1e-9 ? Math.max(-1, Math.min(2, up / down)) : 0; for (let i = 0; i < q.length; i++) miss += often[i] * (Math.min(top, a[i] + k * (b[i] - a[i])) - q[i]) ** 2; return [k, miss, top]; };
  const kinds: Ring[] = []; for (const g of rings) for (const q of [g.of[0], g.of[N / 2], g.of[N]]) if (!kinds.some((k) => k.every((v, i) => Math.abs(v - q[i]) < 0.05))) kinds.push(q);
  let a = kinds[0], b = kinds[0], least = Infinity; for (let i = 0; i < kinds.length; i++) for (let j = i; j < kinds.length; j++) { let sum = 0; for (const g of rings) { for (let k = 0; k <= N && sum < least; k++) sum += fit(g.of[k], kinds[i], kinds[j])[1] * (g.to - g.from); } if (sum < least) { least = sum; a = kinds[i]; b = kinds[j]; } }
  let n = 0; return { angle: all.flatMap((v) => { const i = some.indexOf(v); return [a[i], b[i]]; }), at(x) { while (n < rings.length - 1 && x > rings[n].to) n++; while (n && x < rings[n].from) n--; const g = rings[n], u = Math.max(0, Math.min(N, ((x - g.from) / (g.to - g.from)) * N)), i = Math.min(N - 1, Math.floor(u)), [k, , top] = fit(some.map((_, m) => g.of[i][m] + (u - i) * (g.of[i + 1][m] - g.of[i][m])), a, b); return [top, k]; } };
}

export function heatOf(d: MotorDesign, f: Firing, stations: Station[], metal: Solid = STEEL): Heat {
  const solve = solver(d, f, metal), gas = gasIn(d, f), Rg = grainOd(d) / 2, L = d.grainLength, s = segmentsOf(d), size = d.caseOd / 200, plain = isPlain(d), cells = f.bb.cells ?? [], at = contacts(d, f);
  // the case: a few times of contact are solved for each thickness, and every place takes its value between two of them
  const webs = plain ? webToCase(d.port, Rg, Array.from({ length: ANGLES }, (_, i) => (2 * Math.PI * i) / ANGLES)) : [], thick = plain ? [] : onThick(d, f), last = (on: boolean) => Math.max(0, ...cells.map((q, j) => (thick[j] === on ? reachIn(f, j, q.burnout) : 0)));
  const span = (from: number, to: number) => { const lo = Math.min(from, gas.end); return { from, lo, hi: Math.max(lo + 1e-3, Math.min(gas.end, to)) }; }, usual = span(at.usual, plain ? reach(f, Math.max(...webs)) : last(false)), early = at.early === undefined ? null : span(at.early, last(true));
  const row = (t: number, thick = false) => { const { lo, hi } = thick && early ? early : usual; return ((Math.min(hi, Math.max(lo, t)) - lo) / (hi - lo)) * (TIMES - 1) + (thick && early ? 0 : TIMES); };
  const spots: Spot[] = [], runs: Run[] = [], cover = coverIn(d), add = (q: Place) => { const run: Run = { times: [], rows: [] }; spots.push(less(solve(q, run), q.out ? cover : 0)); runs.push(run); }, gone = alongTube(d, f), some = ({ from, lo, hi }: typeof usual, t: number) => { for (let i = 0; i < TIMES; i++) add({ t: t + cover, from: from === Infinity ? from : lo + ((hi - lo) * i) / (TIMES - 1), ...gone, out: t + cover - d.insulation, still: stillOf(d) }); };
  if (early) some(early, d.hotInsulation!); some(usual, d.insulation); if (!early) { spots.unshift(...spots); runs.unshift(...runs); } add(frontOf(d)); add({ t: d.insulation, from: Infinity, flow: FLOW.ends }); add(aftOf(d)); const lid = lidPlace(d); if (lid) add(lid); else runs.push(runs[RUNS]); // one thickness: nothing reads the first half
  const zoned = plain ? null : ringsOf(d, f, row), angle = Float32Array.from(zoned ? zoned.angle : webs.flatMap((y) => [row(reach(f, y)), row(reach(f, y, true))])), along = new Float32Array(4 * ALONG), x0 = -L / 2 - 10 * size, x1 = L / 2 + 40 * size, ramp = (x: number, a: number, b: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  for (let i = 0; i < ALONG; i++) {
    const x = x0 + ((x1 - x0) * i) / (ALONG - 1), u = Math.min(L, Math.max(0, x + L / 2)), v = u - Math.min(s.n - 1, Math.floor(u / (s.each + s.gap))) * (s.each + s.gap), aft = u / L;
    const y = v > s.each ? 0 : Math.min(s.ends ? s.each - v : Infinity, s.ends === 2 ? v : Infinity); // how far the flame has to come from a burning end
    along.set([...(zoned ? zoned.at(u) : [y < Rg ? row((1 - aft) * reach(f, y) + aft * reach(f, y, true)) : RUNS - 1, aft]), 1 - ramp(x, -L / 2 - 8 * size, -L / 2) + ramp(x, L / 2, L / 2 + 8 * size), ramp(x, L / 2 + 26 * size, L / 2 + 36 * size)], 4 * i);
  }
  const noz = stations.map(nozzleSolver(d, f)), intoOf = (t: number) => (q: { times: number[]; into: number[] }) => { const [a, k] = when(q.times, t); return q.into[a] + k * (q.into[a + 1] - q.into[a]); }; let far: { to: number; runs: (Run & { into: number[] })[] } | null = null;
  const write = (all: Run[], t: number, out: Float32Array) => { all.forEach((r, j) => { const [a, k] = when(r.times, t), p = r.rows[a], q = r.rows[a + 1]; for (let i = 0; i < DEPTHS; i++) out[j * DEPTHS + i] = p[i] + k * (q[i] - p[i]); }); return out; };
  const tube = spots[TIMES], hot = early ? spots[0] : undefined, ends = hotterEnd(spots[RUNS], spots[AFT]), top = Math.max(tube.peak, hot?.peak ?? 0), bond: Bond = { tube, ...(hot ? { early: hot } : {}), ends, peak: Math.max(top, ends.peak), at: ends.peak > top ? 'ends' : 'tube' };
  return {
    end: gas.end, tempC: f.tempC, bond, bondPeak: bond.peak, char: Math.max(tube.char, hot?.char ?? 0), angle, along, x0, x1,
    rowsAt: (t, out = new Float32Array(ROWS * DEPTHS)) => write(runs, t, out), nozzleAt: (t, out = new Float32Array(stations.length * DEPTHS)) => write(noz, t, out), behind: noz.find((q) => q.behind)?.behind ?? null, intoMetal: (t) => Float64Array.from(noz, intoOf(t)), films: (t) => Float64Array.from(noz, (q) => q.film(t)), flame: propOf(d).tFlame - 273, rowsEnd: Math.max(...runs.map((q) => q.times[q.times.length - 1])),
    later(to) { const from = noz[0].times[noz[0].times.length - 1]; if (!far || far.to < to) { const ts: number[] = []; for (let t = from, dt = 8; t < to; dt *= 1.18) ts.push((t = Math.min(to, t + dt))); far = { to, runs: ts.length ? noz.map((q) => q.on(ts)) : noz }; } const all = far.runs; return { nozzleAt: (t, out = new Float32Array(stations.length * DEPTHS)) => write(t <= from ? noz : all, t, out), intoMetal: (t) => Float64Array.from(t <= from ? noz : all, intoOf(t)) }; },
    lid: (t) => { const { times, rows } = runs[LID], [a, k] = when(times, t), p = rows[a][DEPTHS - 1]; return p + k * (rows[a + 1][DEPTHS - 1] - p); },
    outside(t, x, th) { // the same mix as in the shader of views.ts
      const back = (r: number) => { const [a, k] = when(runs[r].times, t), p = runs[r].rows[a][DEPTHS - 1]; return p + k * (runs[r].rows[a + 1][DEPTHS - 1] - p); }, mix = (a: number, b: number, k: number) => a + k * (b - a);
      const q = ((((th / (2 * Math.PI)) % 1) + 1) % 1) * ANGLES, i = Math.floor(q) % ANGLES, j = (i + 1) % ANGLES, e = Math.min(1, Math.max(0, (x - x0) / (x1 - x0))) * (ALONG - 1), n = Math.min(ALONG - 2, Math.floor(e)), a = (c: number) => mix(along[4 * n + c], along[4 * n + 4 + c], e - n), w = (c: number) => mix(angle[2 * i + c], angle[2 * j + c], q - Math.floor(q));
      const r = Math.min(mix(w(0), w(1), a(1)), a(0)), r0 = Math.min(RUNS - 2, Math.floor(r)); return mix(mix(mix(back(r0), back(r0 + 1), r - r0), back(x > 0 ? AFT : RUNS), a(2)), back(RUNS + 1), a(3));
    },
  };
}
