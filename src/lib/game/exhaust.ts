// What comes out of the nozzle, for the picture, the numbers and the sound: how much smoke, how thick it looks, how loud the
// jet is, and the cases for the flow solver (cfd.ts) with its results packed for the graphics card.
// Units: MPa, mm, K, kg/s, m/s, dB.
import { atmosphere } from '../aeroheating.ts';
import { airLoss } from './acoustics.ts';
import { areaRatio, expansionState, machFromArea, machFromPressure, pressureRatio, throatPressureRatio, throatShare } from '../nozzle.ts';
import { FlowSolver, HEIGHT, LENGTH, SIZE, contour, type FlowCase, type FlowNumbers } from './cfd.ts';
import { gasConstant } from './heat.ts';
import { fromBand, inBand } from './radiate.ts';
import { caseRi, insulOf, nozzlesOf, propOf, thrustOf, P_AMB, type MotorDesign } from './motor.ts';

const T_AMB = 293, R_AIR = 287, RHO_AIR = 1.2;

// ---- the air outside ----
/** The air at a height in km: pressure in MPa and temperature in K, of the U.S. Standard Atmosphere 1976 (geopotential height). At 0 it is the air of the range: P_AMB and 20 °C. */
export const airAt = (km: number): { p: number; T: number } => { if (!(km > 0)) return { p: P_AMB, T: T_AMB }; const a = atmosphere(km); return { p: a.p / 1e6, T: a.T }; };
/** The temperature that goes with an outside pressure, K: that of the range at sea level, and of the same atmosphere above it, where p goes as T^5.2559 up to 11 km. */
export const airTemp = (outside: number) => (outside >= P_AMB ? T_AMB : Math.max(216.65, 288.15 * (outside / 0.101325) ** (1 / 5.2559)));

// ---- the jet as a whole ----
export interface Jet { mdot: number; speed: number; thrust: number; exitMach: number; exitRatio: number; state: ReturnType<typeof expansionState>['state']; fullD: number; fullMach: number }
/** Air thinner than this, MPa (that at about 12 km), counts as this for the size of the jet: in a vacuum a jet swells without end, and neither the picture nor the rules of the noise hold for that. */
export const THIN = 0.02;
/**
 * The jet once it has come to the pressure outside, "fully expanded": its Mach number, and its diameter in the unit of the throat, by the area that belongs to that Mach number. Neither knows the cone. A short cone
 * leaves the gas to swell outside and a long one lets the air squeeze it, and a little way down the range it is the same jet: so the length of the flame, the core of the noise and its pitch go by this (NASA SP-8072,
 * section 2.1.4, p. 12: the core goes with the fully expanded Mach number). Below the pressure that chokes the throat it is a jet of Mach 1 as wide as the throat.
 */
export function fullJet(gamma: number, throatD: number, p: number, outside = P_AMB) { const mach = machFromPressure(Math.min(Math.max(outside, THIN) / Math.max(p, 1e-9), throatPressureRatio(gamma)), gamma); return { mach, D: throatD * Math.sqrt(areaRatio(mach, gamma)) }; }
/**
 * The jet at a chamber pressure. The thrust is that of the firing (thrustOf), with what the nozzle loses, and `speed` is thrust ÷ mass flow. The exit Mach
 * number and `exitRatio`, the exit pressure against the outside, are those of a cone that flows full. `cEff` is the delivered share of c*, from a frame.
 * `fullD`, m, and `fullMach` are those of the jet once it has the pressure outside (fullJet).
 */
export function jetOf(d: MotorDesign, p: number, throatD = d.throatD, outside = P_AMB, cEff = 1): Jet {
  const P = propOf(d), At = (Math.PI * throatD ** 2) / 4, exitMach = machFromArea((d.exitD / throatD) ** 2, P.gamma), ex = expansionState(p * pressureRatio(exitMach, P.gamma), outside), mdot = (p * At * throatShare(P.gamma, p, outside)) / (P.cStar * cEff), thrust = thrustOf(d, p, throatD, outside), full = fullJet(P.gamma, throatD, p, outside);
  return { mdot, speed: mdot > 0 ? thrust / mdot : 0, thrust, exitMach, exitRatio: ex.ratio, state: ex.state, fullD: full.D / 1000, fullMach: full.mach };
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
 * diameters: most of the sound comes from one to two core lengths down the jet. All from NASA SP-8072 (NTRS 19710023719), sections 2.1.1 to 2.1.4 and fig. 11.
 * Diameter and Mach number are those of the fully expanded jet (`fullD`, `fullMach`), as section 2.1.4 has them, and not those of the exit: a wider cone on the same throat makes the same jet, so it must not
 * lower the pitch or lengthen the core. For a cone that fits the pressure the two are the same.
 * Several nozzles count as one with the throat area of all of them: they stand close together, so most of the noise comes from the flow that they join into, and the spectra of
 * groups of 4 and of 16 fall on that of a single nozzle this way (section 2.1.2 with fig. 7, and eq. 3 on p. 28). What each small jet adds at a higher pitch is left out.
 */
export function noiseOf(_d: MotorDesign, jet: Jet): Noise {
  const w = 0.005 * 0.5 * jet.thrust * jet.speed, D = Math.max(1e-6, jet.fullD); return { power: w > 0 ? 10 * Math.log10(w / 1e-12) : 0, peakHz: (0.02 * jet.speed) / D, core: 3.45 * D * (1 + 0.38 * jet.fullMach) ** 2 };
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
const pathTo = (n: Noise, dist: number, angle: number) => { const D = Math.max(1, 2 * n.core, dist), t = (angle * Math.PI) / 180, x = D * Math.cos(t) - 1.5 * n.core, y = D * Math.sin(t); return { r: Math.hypot(x, y), a: (Math.abs(Math.atan2(y, x)) * 180) / Math.PI }; };
export function loudness(n: Noise, dist: number, angle: number) {
  if (n.power <= 0) return 0; const { r, a } = pathTo(n, dist, angle); return Math.max(0, n.power - 10 * Math.log10(2 * Math.PI * r * r) + lobe(a) - 0.004 * r);
}
/** What the ear makes of a pitch against one of 1 kHz, dB: the A curve of sound level meters (IEC 61672). It takes 19 dB from 100 Hz and 50 dB from 20 Hz. */
export const aCurve = (f: number) => { const q = f * f; return 20 * Math.log10((12194 ** 2 * q * q) / ((q + 20.6 ** 2) * Math.sqrt((q + 107.7 ** 2) * (q + 737.9 ** 2)) * (q + 12194 ** 2))) + 2; };
const THIRDS = Array.from({ length: 31 }, (_, i) => 12.5 * 2 ** (i / 3)); // bands of a third of an octave, 12.5 Hz to 12.5 kHz
/**
 * Loudness as the ear weights it, dBA. The noise of a jet is a broad hump round its loudest pitch; here each octave away from it has 6 dB less on both sides (an assumed shape, of the kind of fig. 5 of SP-8072). Each
 * band of a third of an octave loses to the air what a tone of its pitch loses (ISO 9613-1), and counts as the A curve says. So a large motor, whose noise is deep, is less loud to the ear than its dB say, and far away,
 * where the air has taken the treble, even less. The limits for hearing are in dBA, and so are the words of `likened`.
 */
export function loudnessA(n: Noise, dist: number, angle: number, humidity = 50) {
  if (n.power <= 0) return 0; const { r, a } = pathTo(n, dist, angle), peak = n.peakHz * pitchTo(a); let all = 0, heard = 0;
  for (const f of THIRDS) { const x = f / peak, w = (x * x) / (1 + x * x) ** 2; all += w; heard += w * 10 ** ((aCurve(f) - airLoss(f, humidity) * r) / 10); }
  return Math.max(0, n.power - 10 * Math.log10(2 * Math.PI * r * r) + lobe(a) + 10 * Math.log10(heard / all));
}
/** The noise of a motor at a chamber pressure (MPa) and a throat (mm), and how loud it is 100 m away on its loudest side, in dB and as the ear weights it, dBA. */
export const at100 = (d: MotorDesign, p: number, throatD: number, outside = P_AMB, cEff = 1) => { const noise = noiseOf(d, jetOf(d, p, throatD, outside, cEff)); return { noise, dB: loudness(noise, 100, LOUDEST), dBA: loudnessA(noise, 100, LOUDEST) }; };
/** The limit for a day's work without ear protection, dBA. */
export const SAFE = 85;
/** From how far away it is below 85 dBA on the loudest side, m. */
export const quietFrom = (n: Noise) => { let safe = 10; while (safe < 30000 && loudnessA(n, safe, LOUDEST) > SAFE) safe *= 1.05; return safe; };
/** What a loudness is like, by the dBA that the ear gets. */
export const likened = (dBA: number) => (dBA < SAFE ? 'safe without ear protection' : dBA < 105 ? 'like a power saw' : dBA < 120 ? 'like the front of a rock concert' : dBA < 135 ? 'painful' : dBA < 150 ? 'hurts ears at once' : 'can burst an eardrum');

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

// ---- the flame ----
/** The flame ends where the share of exhaust on the axis has fallen to this: there too little is left to burn with the air. Set so that the sample motor, at its highest pressure, has the 3.1 m that its flame was drawn with before. */
export const FLAME_SHARE = 0.355;
/** The longest flame that the picture holds, in exit radii: in thin air the jet swells and would reach further than the box that it is drawn in. */
export const FLAME_MOST = 66;
/** What the picture does past the end of the solved grid, in exit radii: from there a jet widens and thins evenly (the shader of the flame has the same number). */
export const GRID_END = 37;
const reaches = new WeakMap<Float32Array, number>();
/**
 * How far the flame of a case reaches, in exit radii: to where the share of exhaust on its axis has fallen to FLAME_SHARE, read from the solved field with the rule of the picture past the end of the grid. So it is a
 * result of the jet and not of the cone: a wider cone on the same throat has the same flame in metres. Until a case is solved (`sketch`) it is 45 exit radii for a jet as wide as the exit, and goes with the fully
 * expanded diameter: what the sample has.
 */
export function reachOf(l: Level): number {
  let v = reaches.get(l.jet); if (v !== undefined) return v;
  if (!l.solved) v = 45 * Math.sqrt(areaRatio(Math.max(1, l.n.machMax), l.gamma) / areaRatio(Math.max(1, l.n.exitMach), l.gamma));
  else { const at = (a: number) => l.jet[4 * a + 3], x = (a: number) => (LENGTH * (a + 0.5)) / JET.w, end = Math.floor((GRID_END / LENGTH) * JET.w); let a = Math.ceil(JET.w / LENGTH); while (a < end && at(a) > FLAME_SHARE) a++;
    v = at(a) > FLAME_SHARE ? (GRID_END * at(end)) / FLAME_SHARE : x(a - 1) + ((x(a) - x(a - 1)) * (at(a - 1) - FLAME_SHARE)) / Math.max(1e-9, at(a - 1) - at(a)); }
  v = Math.min(FLAME_MOST, Math.max(4, v)); reaches.set(l.jet, v); return v;
}
/** The same between two solved cases, as the picture stretches them so that their first shocks meet. */
export const reachBetween = (a: Level, b: Level, k: number) => { const L = a.first + (b.first - a.first) * k; return Math.min(FLAME_MOST, (1 - k) * reachOf(a) * (L / a.first) + k * reachOf(b) * (L / b.first)); };

/** Between these temperatures at the exit, K, the second flame comes on: below the first the exhaust is too cold to catch fire in the air, from the second on it burns as a hot one does. An estimate: what lights it is not worked out here. */
export const CATCHES = [850, 1250] as const;
export interface Flame { exitT: number; after: number; bright: number; why: string }
/**
 * What there is to see of the exhaust. Most of the light of a flame is its second fire: exhaust that can still burn meets the air and burns, and the particles in it glow as hot as that fire. It lights only if the gas
 * leaves the cone hot enough (CATCHES): `after` is the share of it, from the temperature at the exit of a cone that flows full. Without it the particles glow no hotter than the gas that carries them, which is next to
 * nothing for the eye, and the more so the fewer there are. `bright` is the light of the flame against that of propellant A in the sample (its `glow`, times what the cold takes), and `why` says it in words where the flame is faint.
 */
export function flameOf(d: MotorDesign, throatD = d.throatD): Flame {
  const P = propOf(d), M = machFromArea((d.exitD / throatD) ** 2, P.gamma), exitT = P.tFlame / (1 + ((P.gamma - 1) / 2) * M * M), t = Math.min(1, Math.max(0, (exitT - CATCHES[0]) / (CATCHES[1] - CATCHES[0]))), after = t * t * (3 - 2 * t);
  const own = Math.min(1, P.ash / 0.12) * Math.exp(-23600 * (1 / Math.max(300, exitT) - 1 / 2500)), bright = P.glow * (after + (1 - after) * own), clean = P.ash <= 0.06; // own: the red light of the particles at the temperature of the gas, 1 at 2,500 K
  return { exitT, after, bright, why: after >= 0.5 ? '' : `The flame is faint: the exhaust leaves the cone at ${Math.round(exitT - 273)}\u00a0°C, too cool to burn on in the air${clean ? ', and it is clean: there are few particles in it that could glow' : '. Its particles show as smoke, not as light'}.${M > 2.2 ? ' A shorter cone would leave it hotter.' : ''}` };
}

// ---- the exhaust in the infrared camera ----
/** What the exhaust takes up and sends out between 8 and 14 µm, m² for each kg: the particles, and the gas itself. Game values: micron particles hide far less of these long waves than of light (0.9 m²/g, EXTINCT), and the band lies between the strong bands of the hot gas. */
export const BAND = { solids: 40, gas: 0.6 };
/** The emissivity of a layer of exhaust for the infrared camera: `ash` the share of particles, `rho` the density of the exhaust in it, kg/m³, `across` its thickness, m. A thin clean jet is nearly clear to the camera, and a wide smoky one is a black body. */
export const plumeEmissivity = (ash: number, rho: number, across: number) => 1 - Math.exp(-(BAND.solids * ash + BAND.gas) * rho * across);
/** The same for the graphics card: the signal of the layers along a line of sight adds up, each seen through those before it, and what is behind shows through what is left. The reading is `fromBand` of the sum (radiate.ts). */
export function plumeReads(layers: { T: number; rho: number; ds: number }[], ash: number, behind = 20): { reads: number; clear: number } {
  let s = 0, clear = 1; for (const l of layers) { const e = plumeEmissivity(ash, l.rho, l.ds); s += clear * e * inBand(l.T - 273); clear *= 1 - e; } return { reads: fromBand(s + clear * inBand(behind)), clear };
}

// ---- the heat that lifts the smoke ----
/** The heat that the motor puts into the air, W: all of it, for the speed of the jet turns to heat too as the air stops it. Mass flow × heat capacity of the gas × (flame − air). */
export const heatFlow = (d: MotorDesign, jet: Jet) => { const P = propOf(d), cp = (P.gamma * gasConstant(P)) / (P.gamma - 1); return jet.mdot * cp * Math.max(0, P.tFlame - T_AMB); };
/**
 * How fast warm smoke climbs, m/s, `t` s after the jet has slowed: Briggs's two-thirds law for a plume that the wind bends over, Δh = 1.6 F^⅓ x^⅔ ÷ u with x = u t, so that the speed is its slope, 1.07 (F ÷ (u t))^⅓.
 * F is the buoyancy of the heat flow Q, g Q ÷ (π ρ cp T) of the air, m⁴/s³. Still air counts as STILL, 3 m/s: the jet drags air down the range by itself. `share`: the part of the heat that this smoke has, against the mean;
 * smoke that the ground has cooled has little. The sample motor's cloud climbs at about 3 m/s after 5 s, that of a motor of 1 kN at a little over 1 m/s. The law holds while the motor burns; that a short burn leaves a puff, which rises more slowly, is left out.
 */
export const LIFT_MOST = 9, STILL = 3;
export const buoyancy = (Q: number) => (9.81 * Math.max(0, Q)) / (Math.PI * RHO_AIR * 1005 * T_AMB);
/** The speed of climbing `t` s after the jet has slowed, from that after 1 s: it falls with the cube root of the time, and is never more than LIFT_MOST. */
export const liftAt = (first: number, t: number) => Math.min(LIFT_MOST, first / Math.cbrt(Math.max(0.5, t)));
/** That speed after 1 s, before the limit: what a parcel of smoke takes with it. */
export const liftFirst = (Q: number, wind = 0, share = 1) => (3.2 / 3) * Math.cbrt((buoyancy(Q) * share) / Math.max(STILL, wind));
export const liftOf = (Q: number, t: number, wind = 0, share = 1) => liftAt(liftFirst(Q, wind, share), t);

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
