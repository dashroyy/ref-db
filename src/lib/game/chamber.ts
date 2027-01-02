// The inside of the chamber: how the pressure falls from the head to the nozzle, which notes the gas can ring at, and
// whether the burning feeds each note faster than it dies away. One-dimensional and linear: an estimate, not a proof
// of stability. The formulas for the notes and for the particles are those of /motor/combustion-instability/.
// At a low pressure the whole chamber can also breathe as one, and the motor burns in puffs: bulkMode, and L* with it.
import { constantPort, machOfPhi, phi } from '../erosive.ts';
import { besselJ, particleDamping, soundSpeed, transverse, TRANSVERSE } from '../instability.ts';
import { areaRatio, machFromArea, throatPressureRatio } from '../nozzle.ts';
import { gasConstant } from './heat.ts';
import type { BurnBack } from '../grain.ts';
import { portMach, propOf, P_AMB, type Frame, type MotorDesign } from './motor.ts';
import { choking, stayTime } from './portburn.ts';
export { stayTime };

type Pt = [number, number];
/** The free space from the front dome to the exit plane, mm. x is measured from the middle of the charge. */
export interface Space { dome: number; length: number; bore: number; path: Pt[]; room?: number } // depth of the dome, length of the charge, radius inside the insulation, wall of the nozzle. `room`: for a front that is no dome, the length of a piece of the whole bore that holds as much gas
/** The space in front of the charge as a length of the whole bore, mm: a round dome holds two thirds of a cylinder. */
export const roomOf = (s: Space) => s.room ?? (2 / 3) * s.dome;

const circle = (r: number) => Math.PI * r * r, wall = (path: Pt[], x: number) => { for (let i = 1; i < path.length; i++) if (x <= path[i][0]) { const [a, b] = [path[i - 1], path[i]], k = Math.max(0, (x - a[0]) / (b[0] - a[0])); return a[1] + k * (b[1] - a[1]); } return path[path.length - 1][1]; };
export const headOf = (s: Space) => -s.length / 2 - s.dome;

/**
 * A part of the port at one moment: from where to where, mm from the front of the charge, its area, mm², and its share of the gas that the charge makes. A face that burns across the whole bore, as in an
 * end burner, is a part without length, and nothing in front of it is open.
 */
export interface Bore { from: number; to: number; area: number; gas: number }
/**
 * The port of a firing at one moment, part by part: one for a charge of one shape, or else one for each length of the march and one for each gap. The gas goes by the burning area; that the charge near the
 * nozzle burns faster is left out here. Everywhere in this file it can stand in place of a single port area.
 */
export function boresAt(d: MotorDesign, bb: BurnBack, q: Frame): Bore[] {
  const L = d.grainLength, read = (steps: BurnBack['steps'], y: number) => { let a = 0, b = steps.length - 1; if (y >= steps[b].y) return steps[b]; while (b - a > 1) { const m = (a + b) >> 1; if (steps[m].y <= y) a = m; else b = m; } const k = (y - steps[a].y) / (steps[b].y - steps[a].y), mix = (u: number, v: number) => u + k * (v - u); return { portArea: mix(steps[a].portArea, steps[b].portArea), burnArea: mix(steps[a].burnArea, steps[b].burnArea) }; };
  if (!bb.cells) return [{ from: 0, to: L, area: read(bb.steps, q.y).portArea, gas: 1 }]; const now = bb.cells.map((c, j) => read(c.steps, q.webs ? q.webs[j] : q.y)), all = now.reduce((s, v) => s + v.burnArea, 0) || 1;
  if (d.port.kind === 'end') { const area = bb.caseArea, x = Math.max(0, L - now.reduce((s, v, j) => s + v.portArea * (bb.cells![j].to - bb.cells![j].from), 0) / area); return [{ from: x, to: x, area, gas: 1 }, { from: x, to: L, area, gas: 0 }]; }
  return bb.cells.flatMap((c, j) => { const was = j ? bb.cells![j - 1].to : c.from; return [...(c.from > was + 1e-6 ? [{ from: was, to: c.from, area: c.caseArea, gas: 0 }] : []), { from: c.from, to: c.to, area: now[j].portArea, gas: now[j].burnArea / all }]; });
}
const isFace = (b: Bore) => b.to <= b.from;
/** The mean area of a port, mm². */
export const meanArea = (port: number | Bore[]) => { if (typeof port === 'number') return port; const l = port.reduce((s, b) => s + b.to - b.from, 0); return l > 0 ? port.reduce((s, b) => s + b.area * (b.to - b.from), 0) / l : port[0].area; };
/**
 * The flow along a port of several parts, against the pressure at the nozzle: the momentum flux pA(1 + γM²) in each part, from the last one forwards. It stays the same along a part. At a step of the area the
 * stagnation pressure stays the same, so a gap or a groove, which the gas crosses as a jet, takes nothing. `make`: what φ(M) times that is, where all of the gas goes by.
 */
function flowOf(port: Bore[], At: number, g: number) {
  const n = port.length, end = constantPort(Math.max(1.0001, port[n - 1].area / At), g), F = new Array<number>(n), before: number[] = [], still = (M: number) => (1 + ((g - 1) / 2) * M * M) ** (g / (g - 1)); let sum = 0; for (const b of port) { before.push(sum); sum += b.gas; }
  F[n - 1] = end.totalDrop * port[n - 1].area; const make = phi(end.M, g) * F[n - 1];
  for (let i = n - 2; i >= 0; i--) { const a = port[i].area, was = port[i + 1].area, M = machOf((make * before[i + 1]) / F[i + 1], g), m = M > 1e-6 && a !== was ? machFromArea(Math.max(1, (areaRatio(M, g) * a) / was), g, false) : M; F[i] = ((F[i + 1] / was / (1 + g * M * M)) * still(M) * a * (1 + g * m * m)) / still(m); }
  return { F, before, make };
}
/** Mach number from flow ÷ momentum flux; 1 where the port chokes. */
const machOf = (f: number, g: number) => { const M = machOfPhi(f, g); return Number.isNaN(M) ? 1 : M; };
const flows = new WeakMap<Bore[], { At: number; flow: ReturnType<typeof flowOf> }>(), flowIn = (port: Bore[], At: number, g: number) => { let q = flows.get(port); if (!q || q.At !== At) flows.set(port, (q = { At, flow: flowOf(port, At, g) })); return q.flow; };

/**
 * Mach number, static pressure ÷ the pressure p of the firing (which is that at the nozzle), and temperature ÷ flame
 * temperature, at x. In the port, gas is added evenly along a constant area, or part by part; after it the flow is isentropic. `front` is the
 * pressure at the front of the charge ÷ p, from the firing if there is one, and p(1 + γM²) keeps it along the port.
 */
export function gasAt(d: MotorDesign, s: Space, portArea: number | Bore[], throatD: number, x: number, front = 0): { M: number; p: number; T: number } {
  const g = propOf(d).gamma, At = circle(throatD / 2), T = (M: number) => 1 / (1 + ((g - 1) / 2) * M * M), f = (x + s.length / 2) / s.length;
  if (typeof portArea !== 'number' && f <= 1) {
    const { F, before, make } = flowIn(portArea, At, g), k = front ? (front * portArea[0].area) / F[0] : 1, u = f * s.length, i = portArea.findIndex((b) => u <= b.to), b = portArea[i < 0 ? portArea.length - 1 : i], j = portArea.indexOf(b); if (u <= portArea[0].from) return { M: 0, p: (k * F[0]) / portArea[0].area, T: 1 };
    const M = machOf((make * (before[j] + (isFace(b) ? 1 : (u - b.from) / (b.to - b.from)) * b.gas)) / F[j], g); return { M, p: (k * F[j]) / b.area / (1 + g * M * M), T: T(M) };
  }
  const end = constantPort(Math.max(1.0001, (typeof portArea === 'number' ? portArea : portArea[portArea.length - 1].area) / At), g);
  const p0 = front || end.totalDrop; if (f <= 0) return { M: 0, p: p0, T: 1 };
  if (f <= 1) { const M = portMach(f, end.M, g); return { M, p: p0 / (1 + g * M * M), T: T(M) }; }
  let throat = s.path[0]; for (const q of s.path) if (q[1] < throat[1]) throat = q;
  const a = x < s.path[0][0] ? circle(s.bore) : circle(wall(s.path, x)), M = machFromArea(Math.max(1, a / At), g, x > throat[0]); return { M, p: T(M) ** (g / (g - 1)), T: T(M) };
}

/** Lengths and areas of the parts of the chamber that ring: the dome, the port, or each part of it, and the space before the throat. The round ends keep their volume. In front of a face that burns across the whole bore there is no gas, so the dome has no length then. */
export function spaces(s: Space, portArea: number | Bore[]): Pt[] {
  let vol = 0, x = s.length / 2, r = s.bore, low = 0; s.path.forEach((q, i) => { if (q[1] < s.path[low][1]) low = i; }); for (const [X, R] of s.path.slice(0, low + 1)) { vol += (Math.PI / 3) * (X - x) * (r * r + r * R + R * R); x = X; r = R; }
  const A = circle(s.bore); return typeof portArea === 'number' ? [[roomOf(s), A], [s.length, portArea], [vol / A, A]] : [[isFace(portArea[0]) ? 0 : roomOf(s), A], ...portArea.map((b): Pt => [b.to - b.from, b.area]), [vol / A, A]];
}

/** The n-th wave along closed tubes joined end to end. The pressure and the volume flow carry on from one tube to the next. */
export function alongModes(tubes: Pt[], count: number): { k: number; at: (x: number) => { p: number; u: number } }[] { // k: 1/mm. at(x): pressure and gas speed of the wave, 1 at the head
  const L = tubes.reduce((a, t) => a + t[0], 0), run = (k: number, x: number) => { let p = 1, q = 0, left = x, area = 1; for (const [l, A] of tubes) { const c = Math.cos(k * Math.min(l, left)), s = Math.sin(k * Math.min(l, left)); [p, q] = [p * c + (q / A) * s, -A * p * s + q * c]; area = A; if (left <= l) break; left -= l; } return { p, u: q / area }; };
  const out: { k: number; at: (x: number) => { p: number; u: number } }[] = [], end = (k: number) => run(k, L).u, step = Math.PI / L / 24; let a = step / 2, fa = end(a);
  for (let i = 0; out.length < count && i < 24 * 12 * count; i++) { const b = a + step, fb = end(b); if (fa * fb < 0) { let lo = a, hi = b; for (let j = 0; j < 40; j++) { const m = (lo + hi) / 2; if (end(m) * fa > 0) lo = m; else hi = m; } const k = (lo + hi) / 2; out.push({ k, at: (x) => run(k, Math.min(L, Math.max(0, x))) }); } a = b; fa = fb; }
  return out;
}

/** What the player can change about the estimate. */
export interface Feed { response: number; size: number } // strength of the response of the burning, 1 as estimated; size of the particles, µm
export const FEED: Feed = { response: 1, size: 4 };
/** Usual textbook values of the two-parameter response function, and the diffusivity of the solid, m²/s. The same for every propellant of the game. */
const TWO = { A: 14, B: 0.8, solid: 1.8e-7 }, GAS = { rhoP: 3000, mu: 9e-5, cmCp: 0.7, Pr: 0.6 };
/** The response at Ω = 2πf·κ/r², (r′/r) ÷ (p′/p), as a complex number: the part in step with the pressure, and the part a quarter of a turn ahead of it. At Ω = 0 it is n. */
export function responseAt(O: number, n: number): [step: number, ahead: number] {
  const m = Math.sqrt(Math.sqrt(1 + 16 * O * O)), th = Math.atan(4 * O) / 2, lr = 0.5 + 0.5 * m * Math.cos(th), li = 0.5 * m * Math.sin(th), q = lr * lr + li * li; // λ(λ − 1) = iΩ
  const re = lr + (TWO.A * lr) / q - (1 + TWO.A) + TWO.A * TWO.B, im = li - (TWO.A * li) / q, k = (n * TWO.A * TWO.B) / (re * re + im * im); return [k * re, -k * im];
}
/** The part of the change of burn rate that is in step with the pressure, at f Hz for a burn rate r in mm/s. */
export const responseOf = (f: number, r: number, n: number): number => responseAt((2 * Math.PI * f * TWO.solid) / (r / 1000) ** 2, n)[0];

export type ModeKey = '1L' | '2L' | '3L' | '1T' | '2T' | '1R';
export const MODES: [ModeKey, string][] = [['1L', 'First along the chamber'], ['2L', 'Second along the chamber'], ['3L', 'Third along the chamber'], ['1T', 'First side to side'], ['2T', 'Second side to side'], ['1R', 'First in and out']];
export interface Mode { key: ModeKey; f: number; gain: number; nozzle: number; turning: number; particles: number; rate: number; response: number; alpha: number; m: number; along: (x: number) => number }
/**
 * The notes of the chamber at one moment of the burn, with the rate at which each would grow (1/s, below 0 it dies out).
 * Energy balance of a small wave, each term with the shape of the wave: fed by the burning surface, γR/2τ; lost through
 * a short nozzle, (γ + 1)/2τ for an even tube; lost in turning the new gas, 1/2τ; and lost to the particles. τ is the time
 * that the gas stays. The waves across the port lose nothing at the nozzle here. Cavities, slots, vortices and the
 * walls are left out, and a star port counts as a round one of the same area.
 * Where the port changes along the way every part of it is a tube of its own and feeds the wave with the gas that it makes. A wave across stays in the widest place that is at least as long as it is
 * wide (roomIn), because the narrower ones beside it ring higher. A face that burns across the bore feeds the wave at its own pressure, and its gas has no turn to make.
 */
export function modesAt(d: MotorDesign, s: Space, now: { p: number; throat: number; portArea: number | Bore[]; rate?: number }, feed: Feed = FEED): Mode[] {
  const P = propOf(d), g = P.gamma, R = gasConstant(P), a = soundSpeed(g, P.tFlame, 8.314462618 / R), port = typeof now.portArea === 'number' ? null : now.portArea, tubes = spaces(s, now.portArea), ends = tubes.length - 1, l0 = tubes[0][0], l2 = tubes[ends][0], l1 = tubes.slice(1, ends).reduce((q, t) => q + t[0], 0), V = tubes.reduce((v, [l, A]) => v + l * A, 0);
  const tau = stayTime(V, circle(now.throat / 2), P.cStar, g), r = now.rate ?? P.a * now.p ** P.n, load = P.ash / (1 - P.ash), room = port && roomIn(port), D = 2 * Math.sqrt((room ? room.area : meanArea(now.portArea)) / Math.PI);
  const done = (key: ModeKey, f: number, alpha: number, m: number, surface: number, out: number, turn: number, along: (x: number) => number): Mode => {
    const response = feed.response * responseOf(f, r, P.n), gain = (g * response * surface) / (2 * tau), nozzle = ((g + 1) * out) / (4 * tau), turning = turn / (2 * tau), particles = load * particleDamping({ f, dUm: feed.size, g, ...GAS }).alphaPerCm;
    return { key, f, gain, nozzle, turning, particles, rate: gain - nozzle - turning - particles, response, alpha, m, along };
  };
  // from a place on the axis to the same share of the tube that stands for it
  const from = headOf(s), to = s.length / 2, end = s.path.reduce((q, v) => (v[1] < q[1] ? v : q))[0], place = (x: number) => (x < -to ? ((x - from) / s.dome) * l0 : x < to ? l0 + Math.max(0, x + to - (port ? port[0].from : 0)) : l0 + l1 + (Math.min(1, (x - to) / (end - to)) * l2));
  const along = alongModes(tubes, 3).map((w, i) => {
    let vol = 0, sur = 0, tur = 0, x0 = 0; tubes.forEach(([l, A], j) => { const gas = !j || j === ends ? 0 : port ? port[j - 1].gas : 1, N = port && gas ? Math.max(6, Math.ceil(40 / port.length)) : 40; for (let q = 0; q < N; q++) { const v = w.at(x0 + ((q + 0.5) * l) / N); vol += (v.p * v.p * l * A) / N; if (gas) { sur += (gas * v.p * v.p) / N; tur += (gas * v.u * v.u) / N; } } x0 += l; });
    vol /= V; const last = w.at(l0 + l1 + l2).p, top = Math.max(1, Math.abs(last), ...Array.from({ length: 30 }, (_, q) => Math.abs(w.at(((l0 + l1 + l2) * q) / 29).p)));
    return done(`${i + 1}L` as ModeKey, (a * 1000 * w.k) / (2 * Math.PI), 0, 0, sur / vol, (last * last) / vol, tur / vol, (x) => (x > end ? 0 : w.at(place(x)).p / top));
  });
  const across = TRANSVERSE.filter((t) => t.key !== '3T').map((t) => { const wall = 1 / (1 - (t.m / t.alpha) ** 2); return done(t.key as ModeKey, transverse(t.alpha, a, D), t.alpha, t.m, room ? room.wall * wall + room.face : wall, 0, 0, (x) => (room ? x + to >= room.from && x + to <= room.to : Math.abs(x) <= to) ? 1 : 0); });
  return [...along, across.find((v) => v.key === '1T')!, across.find((v) => v.key === '2T')!, across.find((v) => v.key === '1R')!];
}
/**
 * The widest place of a port in which a wave across can stay: at least as long as it is wide, with parts down to 0.9 of its width. Grooves and gaps are too short. If no place is long enough it is the whole port.
 * `wall` and `face`: the gas that is made there, along the port and at a face across it, against what an even port of the same volume would make there.
 */
function roomIn(port: Bore[]): { from: number; to: number; area: number; wall: number; face: number } {
  const all = port.reduce((s, b) => s + b.area * (b.to - b.from), 0), of = (q: Bore[], area: number) => { const v = q.reduce((s, b) => s + b.area * (b.to - b.from), 0), k = v > 0 && all > 0 ? all / v : 1, sum = (face: boolean) => k * q.reduce((s, b) => s + (isFace(b) === face ? b.gas : 0), 0); return { from: q[0].from, to: q[q.length - 1].to, area, wall: sum(false), face: sum(true) }; };
  for (const w of [...port].sort((a, b) => b.area - a.area)) { const i = port.indexOf(w), ok = (j: number) => port[j].area >= 0.81 * w.area; let l = i, r = i; while (l > 0 && ok(l - 1)) l--; while (r < port.length - 1 && ok(r + 1)) r++; if (port[r].to - port[l].from >= 2 * Math.sqrt(w.area / Math.PI)) return of(port.slice(l, r + 1), w.area); }
  return of(port, meanArea(port));
}
/** Where the response first comes to 1: Ω there, and the stay time on the edge as a multiple of κ/r². Null if it never does. */
export function bulkEdge(n: number, response = 1): { O: number; tau: number } | null {
  const over = (O: number) => response * responseAt(O, n)[0] >= 1; if (over(1e-9)) return { O: 0, tau: Infinity }; // it answers a slow change with more gas than the throat takes: no chamber is large enough
  let lo = 0, hi = 0.01; while (!over(hi)) { lo = hi; hi *= 1.02; if (hi > 200) return null; }
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (over(m)) hi = m; else lo = m; } return { O: hi, tau: (response * responseAt(hi, n)[1]) / hi };
}
/** margin: stay time ÷ the least one that keeps the burning steady; below 1 the motor burns in puffs, `f` of them in a second. lStar and lStarNeeded: free volume ÷ throat area, in m, as it is and as it has to be. `choked` is false where the balance does not hold. */
export interface Bulk { margin: number; f: number; lStar: number; lStarNeeded: number; stay: number; choked: boolean } // stay: ms
/**
 * The bulk mode: the whole chamber at one pressure, which rises and falls as one. Gas made less gas let out is what the chamber stores, so a small change
 * that grows as e^(st) has τ·s = R(s) − 1, with τ the time that the gas stays and R the response of the burning. On the edge of steady burning s = iω: the
 * part of R in step is 1 there, which gives Ω₀, and τ is the part ahead ÷ ω. The least L* goes as r^−2, so as p^−2n. Linear, with gas that stays as hot
 * as it is, only while the throat chokes, and with the same invented response for every propellant: a trend. It does not say if a motor goes out for good.
 * `now` is that of modesAt; `free` is the free volume of a frame, mm³, and without it the one of `spaces` counts. Look at the whole burn: the least margin is
 * usually in the tail, just before the throat stops choking, where the pressure is low, and not at ignition, where the volume is small.
 */
export function bulkMode(d: MotorDesign, s: Space, now: { p: number; throat: number; portArea: number | Bore[]; rate?: number; free?: number; outside?: number }, feed: Feed = FEED): Bulk {
  const P = propOf(d), At = circle(now.throat / 2), V = now.free ?? spaces(s, now.portArea).reduce((v, [l, A]) => v + l * A, 0), tau = stayTime(V, At, P.cStar, P.gamma), slow = TWO.solid / ((now.rate ?? P.a * now.p ** P.n) / 1000) ** 2, edge = bulkEdge(P.n, feed.response), least = edge ? edge.tau * slow : 0; // slow: κ/r², s
  return { margin: least > 0 ? tau / least : Infinity, f: edge ? edge.O / slow / (2 * Math.PI) : 0, lStar: V / At / 1000, lStarNeeded: least * choking(P.gamma) * P.cStar, stay: 1000 * tau, choked: now.p * throatPressureRatio(P.gamma) >= (now.outside ?? P_AMB) };
}
/** The pressure of a wave across the port at a share ρ of its radius, 1 at its highest. */
export const acrossAt = (mode: Pick<Mode, 'm' | 'alpha'>, rho: number) => (mode.alpha ? besselJ(mode.m, mode.alpha * rho, 40) / (mode.m ? besselJ(mode.m, mode.alpha, 40) : 1) : 1);
