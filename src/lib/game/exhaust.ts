// What comes out of the nozzle, for the picture, the numbers and the sound: how much smoke, how thick it looks, how loud the
// jet is, and the cases for the flow solver (cfd.ts) with its results packed for the graphics card.
// Units: MPa, mm, K, kg/s, m/s, dB.
import { atmosphere } from '../aeroheating.ts';
import { expansionState, machFromArea, pressureRatio, throatShare } from '../nozzle.ts';
import { FlowSolver, HEIGHT, LENGTH, SIZE, contour, type FlowCase, type FlowNumbers } from './cfd.ts';
import { gasConstant } from './heat.ts';
import { caseRi, insulOf, nozzlesOf, propOf, thrustOf, P_AMB, type MotorDesign } from './motor.ts';

const T_AMB = 293, R_AIR = 287, RHO_AIR = 1.2;

// ---- the air outside ----
/** The air at a height in km: pressure in MPa and temperature in K, of the U.S. Standard Atmosphere 1976 (geopotential height). At 0 it is the air of the range: P_AMB and 20 °C. */
export const airAt = (km: number): { p: number; T: number } => { if (!(km > 0)) return { p: P_AMB, T: T_AMB }; const a = atmosphere(km); return { p: a.p / 1e6, T: a.T }; };
/** The temperature that goes with an outside pressure, K: that of the range at sea level, and of the same atmosphere above it, where p goes as T^5.2559 up to 11 km. */
export const airTemp = (outside: number) => (outside >= P_AMB ? T_AMB : Math.max(216.65, 288.15 * (outside / 0.101325) ** (1 / 5.2559)));

// ---- the jet as a whole ----
export interface Jet { mdot: number; speed: number; thrust: number; exitMach: number; exitRatio: number; state: ReturnType<typeof expansionState>['state'] }
/**
 * The jet at a chamber pressure. The thrust is that of the firing (thrustOf), with what the nozzle loses, and `speed` is thrust ÷ mass flow. The exit Mach
 * number and `exitRatio`, the exit pressure against the outside, are those of a cone that flows full. `cEff` is the delivered share of c*, from a frame.
 */
export function jetOf(d: MotorDesign, p: number, throatD = d.throatD, outside = P_AMB, cEff = 1): Jet {
  const P = propOf(d), At = (Math.PI * throatD ** 2) / 4, exitMach = machFromArea((d.exitD / throatD) ** 2, P.gamma), ex = expansionState(p * pressureRatio(exitMach, P.gamma), outside), mdot = (p * At * throatShare(P.gamma, p, outside)) / (P.cStar * cEff), thrust = thrustOf(d, p, throatD, outside);
  return { mdot, speed: mdot > 0 ? thrust / mdot : 0, thrust, exitMach, exitRatio: ex.ratio, state: ex.state };
}

// ---- smoke ----
export interface Smoke { solids: number; haze: number; soot: number; total: number; depth: number; through: number; word: string; dark: number }
const EXTINCT = { solids: 0.9, haze: 3, soot: 5 }; // m²/g, of the order of published values for micron particles, droplets and soot
/**
 * The smoke at a chamber pressure. Three parts: solid particles that the propellant leaves in the gas, droplets that form when
 * the exhaust meets humid air, and soot from the insulation that chars (`char`, mm in the whole burn, over `burnTime` s).
 * `depth` is the optical depth straight across the jet at 60 exit diameters, where a free jet has slowed to about a tenth and
 * spread to about 12 diameters; `through` is the share of light that gets through it.
 */
export function smokeOf(d: MotorDesign, jet: Jet, humidity: number, char: number, burnTime: number): Smoke {
  const P = propOf(d), wet = Math.min(1, Math.max(0, (humidity - 50) / 45)), De = d.exitD / 1000;
  const bare = 0.35 * Math.PI * 2 * (caseRi(d) / 1000) * (d.grainLength / 1000) * (char / 1000) * insulOf(d).heat.rho; // kg charred: about a third of the wall sees the flame for long
  const solids = P.ash * jet.mdot, haze = P.vapour * wet * jet.mdot, soot = jet.mdot > 0 ? (0.3 * bare) / Math.max(0.5, burnTime) : 0;
  const across = Math.max(1, 0.1 * jet.speed) * 12 * De, depth = (1000 * (EXTINCT.solids * solids + EXTINCT.haze * haze + EXTINCT.soot * soot)) / across, through = Math.exp(-depth);
  return { solids, haze, soot, total: solids + haze + soot, depth, through, dark: (EXTINCT.soot * soot) / (EXTINCT.solids * solids + EXTINCT.haze * haze + EXTINCT.soot * soot || 1), word: depth < 0.35 ? 'Almost none' : depth < 1.2 ? 'Light' : depth < 3 ? 'Heavy' : 'Dense' };
}

// ---- noise ----
export interface Noise { power: number; peakHz: number; core: number } // dB re 1 pW; Hz; m
/**
 * Half a percent of the power of the jet becomes sound, and the loudest pitch is at a Strouhal number of 0.02. `core` is the length of the supersonic core, 3.45 (1 + 0.38 M)²
 * exit diameters: most of the sound comes from one to two core lengths down the jet. All from NASA SP-8072 (NTRS 19710023719), sections 2.1.1 to 2.1.4 and fig. 11.
 * Several nozzles count as one with the exit area of all of them, `exitD`: they stand close together, so most of the noise comes from the flow that they join into, and the spectra of
 * groups of 4 and of 16 fall on that of a single nozzle this way (section 2.1.2 with fig. 7, and eq. 3 on p. 28). What each small jet adds at a higher pitch is left out.
 */
export function noiseOf(d: MotorDesign, jet: Jet): Noise {
  const w = 0.005 * 0.5 * jet.thrust * jet.speed, De = d.exitD / 1000; return { power: w > 0 ? 10 * Math.log10(w / 1e-12) : 0, peakHz: (0.02 * jet.speed) / De, core: 3.45 * De * (1 + 0.38 * jet.exitMach) ** 2 };
}
/** The direction in which a rocket is loudest, degrees from the direction of its jet: about 50° (SP-8072, fig. 9). */
export const LOUDEST = 50;
/** Sound pressure ÷ that on the loudest side, by degrees from the jet: the curve for chemical rockets in fig. 9 of SP-8072, read off the figure. Nearer to the axis than 8° one stands in the jet. */
const LOBE: [deg: number, share: number][] = [[8, 0.29], [19, 0.42], [30, 0.6], [38, 0.78], [45, 0.93], [50, 1], [58, 0.9], [62, 0.81], [73, 0.61], [88, 0.41], [92, 0.38], [119, 0.22], [148, 0.15], [180, 0.11]];
/** The lobe in dB against sound that goes the same way in all directions: 5 dB on the loudest side, where the sum over all directions gives 5.5, and 19 dB less than there behind the motor. */
export function lobe(deg: number) { let i = 1; while (i < LOBE.length - 1 && LOBE[i][0] < deg) i++; const [a, p] = LOBE[i - 1], [b, q] = LOBE[i], k = Math.min(1, Math.max(0, (deg - a) / (b - a))), dB = (v: number) => 20 * Math.log10(v); return 5 + dB(p) + k * (dB(q) - dB(p)); }
/**
 * How much higher the loudest pitch is at an angle from the jet than down the range, where the deep part of the noise goes. Measurements far from large static firings show
 * the peak at a higher pitch beside the motor than down the range. How much higher is a game value: up to 1.6 times.
 */
export const pitchTo = (deg: number) => 1 + 0.6 * Math.min(1, Math.max(0, (deg - 60) / 30));
/** Nearer to the nozzle than two core lengths the sound comes from all round, and one source says nothing: print TOO_CLOSE and not a number. */
export const tooClose = (n: Noise, dist: number) => dist < 2 * n.core;
export const TOO_CLOSE = 'too close to say';
/**
 * Loudness in dB at a distance (m) from the nozzle and an angle from the direction of the jet: loudest at about 50°, weakest behind the motor. The ground is
 * hard. The sound starts 1.5 core lengths behind the exit. Where it is `tooClose` it is the value at two core lengths, for the ear and not to be read.
 */
export function loudness(n: Noise, dist: number, angle: number) {
  if (n.power <= 0) return 0; const D = Math.max(1, 2 * n.core, dist), t = (angle * Math.PI) / 180, x = D * Math.cos(t) - 1.5 * n.core, y = D * Math.sin(t), r = Math.hypot(x, y), a = (Math.abs(Math.atan2(y, x)) * 180) / Math.PI;
  return Math.max(0, n.power - 10 * Math.log10(2 * Math.PI * r * r) + lobe(a) - 0.004 * r);
}
/** The noise of a motor at a chamber pressure (MPa) and a throat (mm), and how loud it is 100 m away on its loudest side, dB. */
export const at100 = (d: MotorDesign, p: number, throatD: number, outside = P_AMB, cEff = 1) => { const noise = noiseOf(d, jetOf(d, p, throatD, outside, cEff)); return { noise, dB: loudness(noise, 100, LOUDEST) }; };
/** From how far away it is below 85 dB on the loudest side, m. */
export const quietFrom = (n: Noise) => { let safe = 10; while (safe < 30000 && loudness(n, safe, LOUDEST) > 85) safe *= 1.05; return safe; };
export const likened = (dB: number) => (dB < 85 ? 'safe without ear protection' : dB < 105 ? 'like a power saw' : dB < 120 ? 'like the front of a rock concert' : dB < 135 ? 'painful' : dB < 150 ? 'hurts ears at once' : 'can burst an eardrum');

// ---- the cases for the flow solver ----
/** The pressures at which the flow is solved lie on one fixed row, so that firings of the same nozzle share them. */
const STEP = 1.28, row = (k: number) => STEP ** k;
/** `nozzle` is the distance from throat to exit, as drawn, and the length of the curve after the throat, mm. Several nozzles have one flow: that of a nozzle as large as all, which is √N times as long as one of them. A solved case holds for one outside pressure, so its key has it. The solver needs some air: 1 kPa is the least. */
export interface FlowJob { key: string; p: number; c: FlowCase; tc: number; rgas: number }
export function jobsFor(d: MotorDesign, peak: number, start: number, nozzle: { x: number; blend: number }, outside = P_AMB): FlowJob[] {
  const P = propOf(d), rgas = gasConstant(P), air = Math.max(1e-3, outside), key = [d.throatD, d.exitD, d.profile ? JSON.stringify(d.profile) : d.contour ? `c${d.contour}` : d.coneDeg, P.gamma, P.cStar, P.tFlame, air].join('/'), long = nozzle.x * Math.sqrt(nozzlesOf(d));
  const low = (0.42 * peak) / (jetOf(d, peak, d.throatD, air).exitRatio || 1), a = Math.log(Math.max(low, 0.12 * peak)) / Math.log(STEP), b = Math.log(peak) / Math.log(STEP), ks: number[] = [];
  for (let k = Math.ceil(a - 0.2); k <= Math.ceil(b - 0.25); k++) ks.push(k); if (!ks.length) return []; // the flow would leave the wall at every pressure
  const s = Math.log(Math.max(start, row(ks[0]))) / Math.log(STEP); ks.sort((i, j) => Math.abs(i - s) - Math.abs(j - s));
  return ks.map((k) => { const p = row(k), pa = air / p; return { key, p, tc: P.tFlame, rgas, c: { gamma: P.gamma, rt: d.throatD / 2, re: d.exitD / 2, x: long, coneDeg: d.coneDeg, ...(d.profile ? { hand: d.profile } : d.contour ? { bell: d.contour } : {}), blend: nozzle.blend, pa, rhoA: (pa * rgas * P.tFlame) / (R_AIR * airTemp(air)) } }; });
}

// ---- the results, packed ----
/** Texture sizes: the jet (length, then radius, finer near the axis) and the inside of the nozzle (the cells of the solver). */
export const JET = { w: 384, h: 64, bend: 1.6 }, NOZ = { w: SIZE.N1, h: SIZE.M1 };
/** Four values per point: Mach number, ln(pressure ÷ outside), temperature in 1000 K, share of exhaust. */
export interface Level { key: string; p: number; solved: boolean; gamma: number; rgas: number; tc: number; jet: Float32Array; noz: Float32Array; x: Float32Array; r: Float32Array; n: FlowNumbers; first: number }
const gasMix = (y: number, rgas: number) => y * rgas + (1 - y) * R_AIR;

export function pack(s: FlowSolver, j: FlowJob): Level {
  const { N1, M1, NI, NJ } = SIZE, { x: xc, r: rc } = s.centres, W = s.W, one = (n: number, o: Float32Array, q: number) => { const y = W[4][n]; o[q] = s.mach(n); o[q + 1] = Math.log(W[3][n] / j.c.pa); o[q + 2] = ((W[3][n] / W[0][n]) * j.tc * j.rgas) / gasMix(y, j.rgas) / 1000; o[q + 3] = y; };
  const noz = new Float32Array(N1 * M1 * 4); for (let i = 0; i < N1; i++) for (let k = 0; k < M1; k++) one(i * NJ + k, noz, 4 * (k * N1 + i));
  const cells = new Float32Array(NI * NJ * 4); for (let i = N1; i < NI; i++) for (let k = 0; k < NJ; k++) one(i * NJ + k, cells, 4 * (i * NJ + k));
  const jet = new Float32Array(JET.w * JET.h * 4); let i = N1;
  for (let a = 0; a < JET.w; a++) {
    const x = (LENGTH * (a + 0.5)) / JET.w; while (i < NI - 2 && xc[i + 1] < x) i++; const u = Math.min(1, Math.max(0, (x - xc[i]) / (xc[i + 1] - xc[i]))); let k = 0;
    for (let b = 0; b < JET.h; b++) { const r = HEIGHT * ((b + 0.5) / JET.h) ** JET.bend; while (k < NJ - 2 && rc[i * NJ + k + 1] < r) k++; const r0 = rc[i * NJ + k], v = Math.min(1, Math.max(0, (r - r0) / (rc[i * NJ + k + 1] - r0)));
      for (let c = 0; c < 4; c++) { const g = (ii: number, kk: number) => cells[4 * (ii * NJ + kk) + c]; jet[4 * (b * JET.w + a) + c] = (g(i, k) * (1 - v) + g(i, k + 1) * v) * (1 - u) + (g(i + 1, k) * (1 - v) + g(i + 1, k + 1) * v) * u; } }
  }
  const r = Float32Array.from({ length: N1 + 1 }, (_, q) => s.R[q * (NJ + 1) + M1]), n = s.numbers();
  return { key: j.key, p: j.p, solved: true, gamma: j.c.gamma, rgas: j.rgas, tc: j.tc, jet, noz, x: Float32Array.from(s.X.subarray(0, N1 + 1)), r, n, first: 2 * (n.peaks[0] ?? 2.5) };
}

/** A stand-in for the flame until the first case is solved: a straight jet with evenly spaced cells. Never shown as a result. */
export function sketch(j: FlowJob, jet1: Jet): Level {
  const g = j.c.gamma, Mj = Math.sqrt((2 / (g - 1)) * (j.c.pa ** (-(g - 1) / g) - 1)), L = 1.306 * 2 * Math.sqrt(Mj * Mj - 1), jet = new Float32Array(JET.w * JET.h * 4), { wall, xt, x0 } = contour(j.c), a0 = Math.log(jet1.exitRatio);
  for (let a = 0; a < JET.w; a++) for (let b = 0; b < JET.h; b++) {
    const x = (LENGTH * (a + 0.5)) / JET.w, r = HEIGHT * ((b + 0.5) / JET.h) ** JET.bend, wide = 0.1 + 0.09 * x, top = Math.max(0, 1 - x / 22), z = (r < top ? 1 : Math.exp(-(((r - top) / wide) ** 2))) * Math.min(1, 22 / x), lnp = (a0 * 0.5 + 0.9 * Math.cos((2 * Math.PI * x) / L + Math.PI)) * Math.exp(-x / 14) * Math.exp(-r * r * 1.5), M = Math.max(0, Mj * z), T = j.tc / (1 + ((g - 1) / 2) * M * M), q = 4 * (b * JET.w + a);
    jet[q] = M; jet[q + 1] = lnp; jet[q + 2] = ((z * T + (1 - z) * T_AMB) * Math.exp((lnp * (g - 1)) / g)) / 1000; jet[q + 3] = z;
  }
  const x = Float32Array.from({ length: SIZE.N1 + 1 }, (_, i) => x0 * (1 - i / SIZE.N1)), n: FlowNumbers = { steps: 0, residual: 1, mass: 1, cf: 0, exitMach: jet1.exitMach, exitP: jet1.exitRatio, cell: L / 2, peaks: [L / 4], machMax: Mj, core: 11 }; void xt;
  return { key: j.key, p: j.p, solved: false, gamma: g, rgas: j.rgas, tc: j.tc, jet, noz: new Float32Array(NOZ.w * NOZ.h * 4), x, r: x.map((v) => wall(v)), n, first: L / 2 };
}

/** The two solved cases on each side of a pressure, and the place between them. */
export function between(levels: Level[], p: number): { a: Level; b: Level; k: number } | null {
  if (!levels.length) return null; const s = [...levels].sort((a, b) => a.p - b.p); let i = 0; while (i < s.length - 1 && s[i + 1].p < p) i++; const a = s[i], b = s[Math.min(s.length - 1, i + 1)];
  return { a, b, k: a === b ? 0 : Math.min(1, Math.max(0, Math.log(p / a.p) / Math.log(b.p / a.p))) };
}

/** Runs a list of cases a little at a time. Used in the background worker, and on the page itself where there is no worker. */
export function makeRunner(done: (l: Level) => void, progress: (share: number, left: number) => void, slice: number, rest: number) {
  let queue: FlowJob[] = [], job: FlowJob | null = null, s: FlowSolver | null = null, on = false, last = '';
  const tick = () => {
    const end = performance.now() + slice;
    while (performance.now() < end) {
      if (!job) { job = queue.shift() ?? null; if (!job) { on = false; progress(1, 0); return; } if (s && last === job.key) s.again(job.c.pa, job.c.rhoA); else s = new FlowSolver(job.c); last = job.key; }
      if (s!.work()) { done(pack(s!, job)); job = null; }
    }
    progress(job ? s!.done : 1, queue.length + (job ? 1 : 0)); setTimeout(tick, rest);
  };
  return (jobs: FlowJob[]) => { queue = jobs.filter((q) => !(job && q.key === job.key && q.p === job.p)); if (job && queue.length === jobs.length) { job = null; s = null; } if (!on && (queue.length || job)) { on = true; setTimeout(tick, 0); } };
}
export { HEIGHT, LENGTH, RHO_AIR, R_AIR, T_AMB };
