// The firing as a test stand records it, and the report that a test engineer makes of the record.
// fire() gives the quasi-steady answer: at each instant the gas made equals the gas that leaves. Here the chamber is one
// volume that fills and empties, the flame takes a moment to cover the charge, the stand rings, and the gauges have a small error of
// their own. The record is then reduced with the method of /verify/static-firing/ (firing.ts), and with nothing from inside the model.
// Not in it: waves in the chamber, the gas of the igniter, and any change of the zero of a gauge. It is for the one firing on the stand,
// not for batches or searches. Units: s, MPa, kN in the record; mm, kg, m/s, N in the motor.
// GAME marks an invented value, and SITE one of the worked example of /verify/static-firing/ or of its calculator.
import { chamberTime } from '../ballistics.ts';
import { constantPort, thresholdFlux } from '../erosive.ts';
import { rampOvershoot, reduceFiring, rss, runningMean, series, standFrequency, READ_WINDOW, type Trace } from '../firing.ts';
import type { BurnBack } from '../grain.ts';
import { expansionState, optimumAreaRatio, thrustCoefficient } from '../nozzle.ts';
import { spaces } from './chamber.ts';
import { massOf } from './mass.ts';
import { gapVolume } from './mount.ts';
import { P_AMB, T_REF, burnLaw, caseRi, exitLoss, grainOd, liningOd, portToThroat, propOf, thrustOf, type Firing, type Frame, type MotorDesign } from './motor.ts';
import { spaceOf } from './outline.ts';
import { MU } from './portburn.ts';
import type { Row } from './results.ts';

const disc = (D: number) => (Math.PI * D * D) / 4;

/** The test stand and its gauges. The u values are one standard deviation, as in the uncertainty tab of the site's calculator. */
export const RIG = {
  hz: 2000, // readings a second, pressure and thrust on one clock: the stand rings at 250 to 450 Hz, and that takes five readings or so in a cycle
  kCell: 500, kFrame: 300, mount: 20, // SITE: the load cell and the structure in series, kN/mm; the mount that moves with the motor, kg
  damping: 0.02, // GAME: of the critical damping
  uP: 0.005, uF: 0.005, uMass: 0.1, uThroat: 0.02, // SITE: share of the pressure and of the thrust; kg of propellant, at most (see scale); mm of throat
  uHistory: 0.15, // GAME: share of the growth of the throat area for its history. The page has 0.1, for a throat that opens with ∫p^0.8 dt. One that waits until it is hot opens later, and that is up to 0.3 of its growth (two of these)
  uWeb: 0.5, // SITE: mm of web
  scale: 0.001, // GAME: the scale fits the motor as the gauges do. It is good to this share of what the loaded motor weighs, and to uMass for a motor of 100 kg or more
  noise: 0.0015, // GAME: of the range of the gauge, on each reading
  first: 0.012, flame: 50, // GAME: the flame covers the charge in 12 ms and its length ÷ 50 m/s
};
export type Rig = typeof RIG;

/** Thrust, N, at a pressure at the nozzle (MPa), a throat diameter (mm) and an outside pressure (MPa). */
export type Thrust = (p: number, throatD: number, outside: number) => number;
/** The thrust that fire() works out for a design. */
export const thrustFor = (d: MotorDesign): Thrust => (p, D, outside) => thrustOf(d, p, D, outside);

// ---------- The chamber as one volume ----------

/** What the charge does by its own clock t: the quasi-steady answer. Each list has one entry for an instant. */
export interface Drive {
  t: number[]; p: number[]; pHead: number[]; throat: number[]; made: number[]; free: number[]; cStar: number[]; // s, MPa at the nozzle and at the front, mm, kg/s of gas made, m³ of free space, m/s as delivered
  gamma: number; n: number; rhoP: number; outside: number; // kg/m³, MPa: a vacuum is taken as 0.001 MPa, so that the chamber comes to an end
  spread: number; // s, until the flame covers the charge
  opens: number; // m² that a burst opens at the end; 0 for a motor that held
}
/** The drive of a firing. A frame that brings the gas made (mdot, kg/s), the free space (free, mm³) or the c* efficiency (cEff) is believed; else they follow from its pressure and from the shape of the chamber. */
export function driveOf(d: MotorDesign, f: Firing, outside = P_AMB, rig: Rig = RIG): Drive {
  const P = propOf(d), a = f.frames as (Frame & { mdot?: number; free?: number; cEff?: number })[], cStar = a.map((q) => P.cStar * (q.cEff || a[0].cEff || 1)), made = a.map((q, i) => q.mdot ?? (q.p * disc(q.throat)) / cStar[i]);
  // the empty chamber, up to the throat, less the propellant that is left; the ends of a dome keep their volume in spaces()
  const empty = spaces(spaceOf(d), disc(grainOd(d))).reduce((v, [l, A]) => v + l * A, gapVolume(d, liningOd(d))) * 1e-9; let V = empty - f.propMass / P.rhoP;
  const free = a.map((q, i) => { if (i) V += ((made[i] + made[i - 1]) / 2) * ((q.t - a[i - 1].t) / P.rhoP); return q.free ? q.free * 1e-9 : V; });
  const spread = rig.first + d.grainLength / 1000 / rig.flame, N = a.length - 1, t = a.map((q) => q.t), p = a.map((q) => q.p), pHead = a.map((q) => q.pHead), throat = a.map((q) => q.throat);
  // a burst at ignition or just after it: the charge goes on as in its last frame until the chamber has had the time to fill, or the case would open at a pressure that it holds easily
  const full = spread + 5 * chamberTime(free[N], disc(throat[N]) * 1e-6, cStar[N], P.gamma); if (!N || (f.burst && t[N] < full)) { for (const v of [p, pHead, throat, made, cStar]) v.push(v[N]); free.push(free[N] + (made[N] * (full - t[N])) / P.rhoP); t.push(full); }
  return { t, p, pHead, throat, made, free, cStar, gamma: P.gamma, n: P.n, rhoP: P.rhoP, outside: Math.max(1e-3, outside), spread, opens: f.burst ? disc(2 * caseRi(d)) * 1e-6 : 0 };
}

/** The chamber at each sample, k ÷ hz seconds after the first flame. */
export interface Flow {
  p: number[]; head: number[]; throat: number[]; clock: number[]; // MPa at the nozzle, MPa at the front, mm, and the time of the drive that this sample has come to, s
  gas: { made: number; out: number; left: number }; // kg: made by the charge, gone through the throat, and in the chamber at the end more than at the start
  tau: [number, number]; // s, at the start and at the end
  burst: number; // the sample at which the case opened, or -1
}
/**
 * Fill, burn and empty. The balance of one volume V of gas at one temperature, with the volume growing as the charge burns:
 *   τ·dp/dt = (1 − ρ_gas/ρ_p) · m_made·c* ÷ A_t − p,   τ = V ÷ (Γ²·c*·A_t),   ρ_gas = p ÷ (Γ·c*)²   (NASA SP-8039, eqs. 6 to 10 and 47)
 * The charge makes gas as pⁿ, and only where the flame has been: m_made = lit · m_steady(θ) · (p ÷ p_steady(θ))ⁿ. Its clock θ runs at the same
 * rate, lit · (p ÷ p_steady)ⁿ, so each part of the charge burns once. In u = p^(1−n) a step is exact while the drive is
 * constant (chamberStep of ballistics.ts), and it is taken at the middle of the step. The pressure never falls below that outside: gas made there leaves at once.
 */
export function chamber(q: Drive, hz: number): Flow {
  const { t, outside: pa, n } = q, N = t.length, end = t[N - 1], m = 1 - n, G2 = q.gamma * (2 / (q.gamma + 1)) ** ((q.gamma + 1) / (q.gamma - 1)), low = pa ** m;
  const At = q.throat.map((D) => disc(D) * 1e-6), over = q.p.map((p, i) => (p > 0 ? q.pHead[i] / p : 1)), pq = q.p.map((p) => Math.max(p, pa));
  const p: number[] = [], head: number[] = [], throat: number[] = [], clock: number[] = [], gas = { made: 0, out: 0, left: 0 }, stay = q.free.map((V, i) => chamberTime(V, At[i], q.cStar[i], q.gamma)), z = N - 1;
  let i = 0, f = 0, th = 0, P = pa, u = low, k0 = pq[0] ** -n, T = 0, burst = -1, stop = Infinity; const h = 1 / hz, on = (x: number) => { while (i < N - 2 && t[i + 1] <= x) i++; f = Math.min(1, (x - t[i]) / (t[i + 1] - t[i] || 1)); }, mix = (a: number[]) => a[i] + f * (a[i + 1] - a[i]);
  const most = Math.ceil((3 * end + 20 * q.spread + 5) * hz); // a guard only: a burn takes about as long as its frames
  for (let k = 0; k < most; k++) {
    on(th); p.push(P); head.push(P * (th < end || q.opens ? mix(over) : 1)); throat.push(mix(q.throat)); clock.push(th); if (k >= stop) break;
    const parts = Math.max(1, Math.ceil((3 * h) / stay[i])), s = h / parts;
    for (let j = 0; j < parts; j++) {
      if (th >= end) { // nothing burns any more: the blow-down. A case that burst has a second hole, as wide as the case
        if (q.opens && burst < 0) burst = k; const tau = (stay[z] * At[z]) / (At[z] + q.opens), was = P;
        P = Math.max(pa, P * Math.exp(-s / tau)); gas.out += ((was - P) * 1e6 * q.free[z]) / (G2 * q.cStar[z] ** 2); T += s; if (P <= pa * 1.0005 && stop === Infinity) stop = k + Math.ceil(0.05 * hz); continue; // 50 ms more, to show that it is over
      }
      const x = Math.min(1, (T + s / 2) / q.spread), lit = x * x * (3 - 2 * x), was = P, pn = P / u; on(Math.min(end, th + (lit * pn * k0 * s) / 2)); k0 = mix(pq) ** -n; // to the middle of the step
      const A = mix(At), c = mix(q.cStar), V = mix(q.free), RT = G2 * c * c, want = (lit * k0 * mix(q.made) * c * (1 - (P * 1e6) / (RT * q.rhoP))) / (A * 1e6), tau = V / (G2 * c * A);
      u = want + (u - want) * Math.exp((-m * s) / tau); const floor = !(u > low); if (floor) u = low; P = floor ? pa : u ** (1 / m); // on the floor exactly, or the gas below would count as a choked flow
      const go = Math.min(end - th, (lit * k0 * s * (pn + P / u)) / 2), made = go * mix(q.made); th += go; if (end - th < 1e-9) th = end; T += s; gas.made += made; gas.out += floor && was <= pa ? made : (((was + P) / 2) * 1e6 * A * s) / c;
    }
  }
  const held = (V: number, P: number, c: number) => (P * 1e6 * V) / (G2 * c * c); gas.left = held(q.free[z], P, q.cStar[z]) - held(q.free[0], pa, q.cStar[0]);
  return { p, head, throat, clock, gas, tau: [stay[0], stay[z]], burst };
}

// ---------- The stand and the gauges ----------

/** Thrust ÷ throat area from a table: it goes in nearly a straight line with the pressure, and slowly with the throat. A record asks for it 20,000 times. */
function tabled(thrust: Thrust, top: number, D0: number, D1: number, pa: number) {
  const N = 100, lo = Math.max(pa, 1e-3), k = Math.log(Math.max(1.01, (1.02 * top) / lo)) / N, ps = Array.from({ length: N + 1 }, (_, i) => lo * Math.exp(k * i)), wide = D1 - D0 > 1e-6 * D0, Ds = wide ? [D0, (D0 + D1) / 2, D1] : [D0], T = Ds.map((D) => ps.map((p) => thrust(p, D, pa) / disc(D)));
  return (p: number, D: number) => {
    if (p <= lo) return 0; const i = Math.min(N - 1, Math.floor(Math.log(p / lo) / k)), f = (p - ps[i]) / (ps[i + 1] - ps[i]), at = (j: number) => T[j][i] + f * (T[j][i + 1] - T[j][i]); if (!wide) return at(0) * disc(D);
    const x = (2 * (D - D0)) / (D1 - D0) - 1; return (at(1) + (x * (at(2) - at(0))) / 2 + (x * x * (at(2) + at(0) - 2 * at(1))) / 2) * disc(D);
  };
}
/** What the load cell reads, kN, while the motor on its mount rings on the spring of the stand: x″ + 2ζω·x′ + ω²·x = ω²·F, exact for a thrust that goes straight between two samples. `mass`: kg at a sample. */
export function onStand(F: number[], mass: (i: number) => number, hz: number, rig: Rig = RIG): number[] {
  const h = 1 / hz, z = rig.damping, K = series(rig.kCell, rig.kFrame), out = [F[0] ?? 0]; let y = out[0], v = 0, w = 0, E = 0, C = 0, S = 0, wd = 1;
  for (let i = 1; i < F.length; i++) {
    if (i % 16 === 1) { w = 2 * Math.PI * standFrequency(K, mass(i)); wd = w * Math.sqrt(1 - z * z); E = Math.exp(-z * w * h); C = Math.cos(wd * h); S = Math.sin(wd * h); } // the mass changes slowly
    const s = (F[i] - F[i - 1]) / h, lag = (2 * z * s) / w, A = y - F[i - 1] + lag, B = (v - s + z * w * A) / wd;
    y = F[i] - lag + E * (A * C + B * S); v = s + E * ((wd * B - z * w * A) * C - (z * w * B + wd * A) * S); out.push(y);
  }
  return out;
}
/** Even noise with a standard deviation of 1, two numbers at a time. The same seed always gives the same row. */
function hiss(seed: number) {
  let a = (Math.imul(seed | 0, 0x9e3779b1) ^ 0x5f356495) >>> 0, spare = NaN; const u = () => { a = (a + 0x6d2b79f5) >>> 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  return () => { if (spare === spare) { const v = spare; spare = NaN; return v; } const r = Math.sqrt(-2 * Math.log(1 - u())), q = 2 * Math.PI * u(); spare = r * Math.sin(q); return r * Math.cos(q); };
}
/** Gauges come in ranges: the smallest one with a tenth to spare above the highest reading. */
export const rangeFor = (top: number) => { if (!Number.isFinite(top)) throw new Error('no gauge for a reading that is not a number'); for (let e = -3; ; e++) for (const k of [1, 1.6, 2.5, 4, 6]) if (k * 10 ** e >= 1.1 * top) return +(k * 10 ** e).toPrecision(2); };

/** The record: time (s), pressure at the front (MPa, absolute) and thrust (kN), and what was measured beside it. */
export interface Recording extends Trace {
  hz: number; clock: number[]; // clock: the time in the frames of the firing, s, that each sample has come to, for frameAt(). It stays at the last frame while a chamber that is about to burst fills
  exact: boolean; // no gauges: no error and no noise
  taken: { mp: number; dPre: number; dPost: number }; // kg of propellant burned, and the throat before and after, mm, as weighed and measured
  range: { p: number; F: number }; // MPa and kN, of the two gauges
  scale: number; // kg, one standard deviation of the weighing of the propellant
  gas: Flow['gas']; tau: Flow['tau']; spread: number; // s: until the flame covers the charge
  stand: { hz: [number, number]; ring: number }; // Hz with the full and with the empty motor; ringing after the rise ÷ the step, by the ramp formula of the site
  burst: { t: number; p: number } | null; // s of the record, MPa at the front
}
export interface Recorded {
  seed?: number; // of the gauges: the same seed gives the same record. Without it nothing is wrong with the gauges, which is the prediction
  dry?: number; // kg, of the motor without its charge
  outside?: number; // MPa; 0 for a vacuum
  thrust?: Thrust; rig?: Rig;
}
/** Record a firing. The same motor and seed give the same record every time. */
export function record(d: MotorDesign, f: Firing, o: Recorded = {}): Recording {
  const rig = o.rig ?? RIG, hz = rig.hz, q = driveOf(d, f, o.outside, rig), pa = q.outside, w = chamber(q, hz), n = w.p.length, top = w.p.reduce((a, b) => Math.max(a, b), 0), a = q.throat[0], b = q.throat[q.throat.length - 1], of = tabled(o.thrust ?? thrustFor(d), top, a, b, pa);
  const push = w.p.map((p, i) => (w.burst >= 0 && i > w.burst ? 0 : of(p, w.throat[i]) / 1000)), motor = o.dry ?? massOf(d, f.propMass).dry, dry = motor + rig.mount, scale = Math.min(rig.uMass, rig.scale * (motor + f.propMass)), end = f.frames[f.frames.length - 1].t, made: number[] = [0], last = q.t.length - 1; for (let i = 1; i <= last; i++) made.push(made[i - 1] + ((q.made[i] + q.made[i - 1]) / 2) * (q.t[i] - q.t[i - 1]));
  let j = 0; const left = (i: number) => { const x = w.clock[i]; while (j < last - 1 && q.t[j + 1] <= x) j++; return Math.max(0, f.propMass - made[j] - ((made[j + 1] - made[j]) * (x - q.t[j])) / (q.t[j + 1] - q.t[j] || 1)); };
  const cell = onStand(push, (i) => dry + left(i), hz, rig), exact = o.seed === undefined, g = hiss(o.seed ?? 0), one = () => (exact ? 0 : g()), bp = 1 + rig.uP * one(), bF = 1 + rig.uF * one(), taken = { mp: Math.max(1e-3, f.propMass + scale * one()), dPre: a + rig.uThroat * one(), dPost: b + rig.uThroat * one() };
  const range = { p: rangeFor(w.head.reduce((x, y) => Math.max(x, y), 0)), F: rangeFor(Math.max(0.01, cell.reduce((x, y) => Math.max(x, y), 0))) }, np = rig.noise * range.p, nF = rig.noise * range.F, t = w.p.map((_, i) => i / hz), K = series(rig.kCell, rig.kFrame), full = standFrequency(K, dry + f.propMass);
  return {
    t, p: exact ? w.head : w.head.map((v) => v * bp + np * g()), F: exact ? cell : cell.map((v) => v * bF + nF * g()), hz, clock: w.clock.map((c) => Math.min(c, end)), exact, taken, range, scale, gas: w.gas, tau: w.tau, spread: q.spread,
    stand: { hz: [full, standFrequency(K, dry + left(n - 1))], ring: rampOvershoot(full, q.spread) }, burst: w.burst >= 0 ? { t: w.burst / hz, p: w.head[w.burst] } : null,
  };
}
/** The record as three columns that the firing calculator of /verify/static-firing/ reads as they are. `above`: the lines of text before them, each with a # at its start (files.ts); without them there is the one with what the calculator asks for beside the trace. The last digit is a tenth of the noise of the gauge or less, or the steps of the file would show in the trace of a small motor. */
export function csvOf(r: Recording, above = [`# propellant burned ${r.taken.mp.toFixed(3)} kg; throat before ${r.taken.dPre.toFixed(2)} mm and after ${r.taken.dPost.toFixed(2)} mm`]): string {
  const digits = (range: number) => Math.max(4, Math.ceil(-Math.log10((RIG.noise * range) / 10))), kp = digits(r.range.p), kF = digits(r.range.F), put = (v: number, k: number) => { const s = v.toFixed(k); return +s ? s : s.replace('-', ''); }; return [...above, 'time (s),pressure (MPa),thrust (kN)', ...r.t.map((t, i) => `${t.toFixed(4)},${put(r.p[i], kp)},${put(r.F[i], kF)}`)].join('\n');
}

// ---------- The report ----------

/** A result and its uncertainty: v ± u, with u two standard deviations of the measurement, in the same unit. u is 0 in a prediction. */
export interface Num { v: number; u: number }
/** The report of a firing. NaN: the record cannot say. */
export interface Report {
  read: ReturnType<typeof reduceFiring>['read']; // the marks on the trace: t0 and t1 at `level`, the knee, the two tangents, their corner and the bisector
  exact: boolean; burst: Recording['burst'];
  peak: Num; steady: number; action: Num; burn: Num; // MPa; the peak of the quasi-steady firing, which the design lines use, MPa; s, s
  integral: Num; pAction: Num; pBurn: Num; // MPa·s and MPa, over the action time; MPa over the burn time
  thrust: Num; thrustPeak: Num; impulse: Num; // kN, kN, kN·s
  isp: Num; ispVac: Num; ispStd: Num; // s: delivered; in a vacuum; at the four standard conditions
  cStar: Num; etaC: Num; cF: Num; cFideal: number; etaF: Num; // m/s; ÷ the table value; thrust coefficient; the ideal one; their ratio
  rate: Num; web: number; // mm/s at pBurn, NaN if the knee is not the end of the web; mm
  webOut: { front: number; aft: number; knee: boolean }; // s of the record at which the model has the flame at the case; is the knee within 5% of it?
  dPre: Num; dPost: Num; wear: Num; // mm, mm, mm/s of radius over the action time: the throat is measured after the firing, so the wear of the tail is in it
  mp: Num; weigh: number; // kg; two standard deviations of the scale, kg, in a prediction too
  tail: { time: number; share: number }; // burn ÷ action time, and the share of the pressure integral after the knee
  level: number; // the trace from the end of the rise to the knee stays within ± this share of its middle; NaN without a knee
  rise: { from: number; to: number; end: number }; // s: 10% and 90% of the level at the end of the rise
  port: { mach: number; flux: number; threshold: number; ratio: number; slender: number }; // at ignition: Mach number at the nozzle end, kg/m²s there and where the flow starts to feed the burning, port ÷ throat area, length ÷ diameter of the charge
  tau: [number, number]; stand: Recording['stand']; range: Recording['range'];
}
/** What a propellant test motor has to meet: NASA SP-8039, 3.3.1.2.1, p. 74. It says what makes a good measurement of a propellant, not what makes a good motor. */
export const YARDSTICKS = { level: 0.1, time: 0.87, share: 0.05, port: 6, slender: 2 };
/** The standard conditions of a specific impulse: NASA SP-8039, p. 97. 1000 psia, 14.7 psia, the area ratio that fits both, and a half-angle of 0°. */
export const STANDARD = { p: 6.895, outside: 0.1013 };

/** Impulse in a vacuum ÷ impulse at an outside pressure, instant by instant of the firing. In a vacuum the chamber would not be held at the outside pressure, so there the gas that flows sets it. */
function vacuumGain(q: Drive, thrust: Thrust) {
  let a = 0, b = 0, was = [0, 0]; q.t.forEach((t, i) => { const D = q.throat[i], flow = Math.min(q.p[i], (q.made[i] * q.cStar[i]) / disc(D)), now = [thrust(flow, D, 0), thrust(q.p[i], D, q.outside)]; if (i) { const dt = (t - q.t[i - 1]) / 2; a += (now[0] + was[0]) * dt; b += (now[1] + was[1]) * dt; } was = now; }); return b > 0 ? a / b : NaN;
}

/** The web whose end is the end of the main burn, mm. Where the port changes along the charge that is the thickest one, and in an end burner the whole length. */
export const mainWeb = (bb: BurnBack) => (!bb.cells ? bb.web : bb.portArea0 > 0 ? Math.max(...bb.cells.map((q) => q.web)) : bb.burnout);
/** When the flame first reaches the case (or the segments have burned out from their ends), at the front and at the aft end, s. NaN if the firing ends before. */
export function webTimes(f: Firing, web: number) {
  const when = (of: (g: Frame) => number) => { const i = f.frames.findIndex((g) => of(g) >= web * (1 - 1e-6)); if (i < 1) return NaN; const [a, b] = [f.frames[i - 1], f.frames[i]]; return a.t + ((web - of(a)) / (of(b) - of(a) || 1)) * (b.t - a.t); };
  const front = when((g) => g.y), aft = when((g) => g.yAft); return { front, aft, first: Math.min(front, aft) };
}

/** The report, from the record and what a test engineer knows of the motor: its drawing, its propellant and the outside pressure. */
export function reportOf(d: MotorDesign, f: Firing, bb: BurnBack, r: Recording, o: Recorded = {}): Report {
  const rig = o.rig ?? RIG, q = driveOf(d, f, o.outside, rig), pa = q.outside, P = propOf(d), { mp, dPre, dPost } = r.taken, W = mainWeb(bb), x = reduceFiring(r, { mp, dPre, dPost, web: W, de: d.exitD, g: P.gamma, pa, lambda: exitLoss(d, (2 * d.exitD ** 2) / (dPre ** 2 + dPost ** 2)) }), k = r.exact ? 0 : 2, lost = !!r.burst, num = (v: number, u: number): Num => ({ v, u: k * u * Math.abs(v) }), none: Num = { v: NaN, u: NaN }, read = lost ? { ...x.read, tWb: NaN, burnTime: NaN, knee: { t: NaN, y: NaN } } : x.read;
  const dt = 1 / r.hz, p = runningMean(r.t, r.p), at = (t: number) => Math.max(0, Math.min(p.length - 1, Math.round(t * r.hz))), w = Math.max(1, Math.floor(READ_WINDOW * r.hz)), slope = (i: number) => (p[Math.min(p.length - 1, i + w)] - p[Math.max(0, i - w)]) / (2 * w * dt);
  // a 10% point is as sure in time as the noise that is left in the running mean, over the slope of the trace there. A knee is as sure as it is sharp: ± the way from the corner of the tangents to the trace
  const quiet = (rig.noise * r.range.p) / Math.sqrt(2 * w + 1), mark = (t: number, v: number) => { const i = at(t); return quiet / Math.max(1e-6, Math.abs(p[Math.min(p.length - 1, i + v)] - p[Math.max(0, i - v)]) / (2 * v * dt)); }, uAction = Math.hypot(mark(read.t0, w), mark(read.t1, 5 * w), dt / 2), uKnee = Math.hypot(2 * quiet / Math.max(1e-6, Math.abs(read.tangent2.m)), read.corner.t - read.tWb, dt), sum = (a: number, b: number) => { let s = 0; for (let i = a + 1; i <= b; i++) s += p[i] + p[i - 1]; return (s * dt) / 2; };
  const area = (dPre ** 2 + dPost ** 2) / 2, uA = (2 * rig.uThroat) / Math.sqrt(area), uE = (rig.uHistory * Math.abs(dPost ** 2 - dPre ** 2)) / area, uM = r.scale / mp, i0 = at(read.t0), i1 = at(read.t1), iW = Number.isFinite(read.tWb) ? at(read.tWb) : i1;
  // the end of the rise: past the steepest point, the slope has fallen to 3%
  let s = i0, up = 0; for (let i = 0; i < Math.min(p.length - 1, at(read.t0 + 3 * r.spread + 20 * r.tau[0])); i++) if (slope(i) > up) { up = slope(i); s = i; } while (s < iW && slope(s) > 0.03 * up) s++; const reach = (y: number) => { let i = 0; while (i < s && p[i] < y) i++; return i * dt; };
  let hi = 0, lo = Infinity; for (let i = s; i <= iW; i++) { if (p[i] > hi) hi = p[i]; if (p[i] < lo) lo = p[i]; }
  // when the model has the flame at the case, on the clock of the record
  const when = (of: (g: Frame) => number) => { const i = f.frames.findIndex((g) => of(g) >= W * (1 - 1e-6)); if (i < 1) return NaN; const a = f.frames[i - 1], b = f.frames[i], th = a.t + ((W - of(a)) / (of(b) - of(a) || 1)) * (b.t - a.t), j = r.clock.findIndex((c) => c >= th); return j < 0 ? NaN : j * dt; }, front = when((g) => g.y), aft = when((g) => g.yAft), first = Math.min(front, aft), knee = Math.abs(read.burnTime / (first - read.t0) - 1) <= 0.05;
  const time = read.actionTime, thrust = o.thrust ?? thrustFor(d), full = expansionState(thrustCoefficient(P.gamma, x.epsAvg, x.pAction, pa).pe, pa).state !== 'separated' && x.cfIdeal > 0, std = thrustCoefficient(P.gamma, optimumAreaRatio(P.gamma, STANDARD.p, STANDARD.outside), STANDARD.p, STANDARD.outside, 1).cf, uI = rss(rig.uF, uM), isp = lost ? none : num(x.isp, uI), uCf = rss(rig.uF, rig.uP, uA, uE), uCs = rss(rig.uP, uA, uE, uM);
  const J = portToThroat(d, bb), a0 = f.frames[0], law = burnLaw(d), last = bb.cells?.[bb.cells.length - 1] ?? bb, S = last.steps[0], dh = Math.min(2 * Math.sqrt(last.portArea0 / Math.PI), S.perimeter > 0 ? (4 * last.portArea0) / S.perimeter : Infinity), whole = sum(i0, i1);
  return {
    read, exact: r.exact, burst: r.burst, peak: num(x.pMax, rig.uP), steady: f.peak, action: lost ? none : { v: read.actionTime, u: k * uAction }, burn: { v: read.burnTime, u: r.exact ? 0 : uKnee }, integral: lost ? none : num(whole, rig.uP), pAction: num(x.pAction, rig.uP), pBurn: num(x.pBurn, rig.uP), thrust: num(x.fAction, rig.uF), thrustPeak: num(x.fMax, rig.uF), impulse: num(x.impulse / 1000, rig.uF),
    isp, ispVac: lost ? none : num(x.isp * vacuumGain(q, thrust), uI), ispStd: lost || !full ? none : num((x.isp * std) / x.cfIdeal, uI), cStar: lost ? none : num(x.cStar, uCs), etaC: lost ? none : num(x.cStar / P.cStar, uCs), cF: lost || !(x.cf > 0) ? none : num(x.cf, uCf), cFideal: full ? x.cfIdeal : NaN, etaF: lost || !full || !(x.cf > 0) ? none : num(x.etaCf, uCf),
    rate: lost || !knee ? none : num(x.burnRate, rss(rig.uWeb / W, uKnee / 2 / read.burnTime)), web: W, webOut: { front, aft, knee: knee && !lost }, dPre: { v: dPre, u: k * rig.uThroat }, dPost: { v: dPost, u: k * rig.uThroat }, wear: { v: (dPost - dPre) / 2 / time, u: (k * Math.SQRT2 * rig.uThroat) / 2 / time }, mp: { v: mp, u: k * r.scale }, weigh: 2 * r.scale,
    tail: !Number.isFinite(read.tWb) ? { time: NaN, share: NaN } : { time: read.burnTime / read.actionTime, share: sum(iW, i1) / whole }, level: Number.isFinite(read.tWb) ? (hi - lo) / (hi + lo) : NaN, rise: { from: reach(0.1 * p[s]), to: reach(0.9 * p[s]), end: s * dt },
    port: J === Infinity ? { mach: 0, flux: 0, threshold: NaN, ratio: J, slender: d.grainLength / grainOd(d) } : { mach: constantPort(Math.max(1.0001, J), P.gamma).M, flux: (a0.p * 1e6) / (q.cStar[0] * J), threshold: thresholdFlux(P.rhoP, (law.a * Math.exp(P.sigmaP * (f.tempC - T_REF)) * a0.pHead ** law.n) / 1000, dh / 1000, MU), ratio: J, slender: d.grainLength / grainOd(d) }, tau: r.tau, stand: r.stand, range: r.range,
  };
}

/**
 * Fire a motor on the stand: the record and its report. `bb` is the burn-back of the design. Give a seed for the firing that was measured; leave it out
 * for the prediction, which is the same record with no error and no noise, so that a perfect prediction is met by a perfect measurement.
 */
export function onTheStand(d: MotorDesign, f: Firing, bb: BurnBack, o: Recorded = {}): { record: Recording; report: Report } { const r = record(d, f, o); return { record: r, report: reportOf(d, f, bb, r, o) }; }

/** A row of the report in the shape of the results window, with both columns: `predicted` as a plain number, `measured` with its ±. `value` is the measured one if there is a measurement. */
export interface ReportRow extends Row { predicted: string; measured: string }
const fix = (v: number, k = 1) => (Number.isFinite(v) ? v.toFixed(k).replace(/^-/, '−') : '–'), pct = (v: number, k = 0) => (Number.isFinite(v) ? `${fix(100 * v, k)}%` : '–');
/** 8.52 ± 0.08 MPa; without the ± for a prediction. A ± is never printed as nothing: a sharper one gets more digits, 8.031 ± 0.001 s. */
export const say = (n: Num, unit = '', k = 2): string => (n.u > 0 && k < 6 && !+n.u.toFixed(k) ? say(n, unit, k + 1) : Number.isFinite(n.v) ? `${fix(n.v, k)}${n.u > 0 ? ` ± ${fix(n.u, k)}` : ''}${unit && ` ${unit}`}` : '–');
/**
 * The firing report. `p`: the report of the prediction (the drawn motor, no seed). `m`: that of the motor on the stand, if it has been fired.
 * A row is marked where the two differ by more than the ±, which the gauges alone do about once in 20 firings.
 */
export function reportRows(p: Report, m?: Report): ReportRow[] {
  const x = m ?? p, page = 'verify/static-firing', cal = (u: number) => `±${pct(2 * u, 1)}`, why = x.burst ? `The case burst at ${fix(x.burst.t, 2)} s, so the record does not say.` : '';
  const row = (group: string, key: string, label: string, of: (r: Report) => string, main: ((r: Report) => Num) | null, about: string, how: string[]): ReportRow => {
    const a = main?.(p), b = m && main?.(m), off = !!a && !!b && b.u > 0 && Math.abs(b.v - a.v) > b.u; return { group, key, label, predicted: of(p), measured: m ? of(m) : '–', value: of(x), page, say: about, how: off ? [...how, 'The measurement is further from the prediction than its ±. Good gauges do that about once in 20 firings, so look for the reason in the motor.'] : how, ...(off ? { mark: 'note' as const } : {}) };
  };
  const T = 'Test report', S = 'The stand and the chamber', web = x.webOut, burnt = Number.isFinite(x.burn.v), flat = why || burnt ? '' : 'This trace has no knee: its steepest fall is less than twice as steep as its main burn. A charge in many segments with burning ends does that. It gets shorter as it burns, so the pressure falls all the way.', kg = (v: number) => fix(v, v < 10 ? 3 : 2);
  return [
    row(T, 'r-peak', 'Peak pressure', (r) => say(r.peak, 'MPa'), (r) => r.peak, 'The highest pressure at the front of the charge. It is read on a running mean over 10 ms, so that the noise of the gauge does not count.', [...(m ? [`The gauge reads up to ${m.range.p} MPa. Its calibration is good to ${cal(RIG.uP)}, and each reading carries noise of ${pct(RIG.noise, 2)} of the range (a game value). Each ± here is two standard deviations of the measurement, but for the burn time.`] : []), `The lines of an contract use the quasi-steady peak, ${fix(x.steady, 2)} MPa. The record stays a little below it, because the chamber follows the charge with a delay and some of the gas stays in the space that the charge leaves. The lines are on the safe side.`]),
    row(T, 'r-action', 'Action time', (r) => say(r.action, 's'), (r) => r.action, 'The time between the first and the last point at a tenth of the peak pressure.', [why || `From ${fix(x.read.t0, 3)} s to ${fix(x.read.t1, 3)} s, at ${fix(x.read.level, 2)} MPa.`, ...(m && !why ? ['The ± is the noise of the gauge over the slope of the trace at those two points.'] : [])]),
    row(T, 'r-burn', 'Burn time', (r) => say(r.burn, 's'), (r) => r.burn, 'The time from the first 10% point to the knee of the trace. What burns after the knee is the sliver.', [why || flat || `One tangent follows the end of the main burn and one the steepest part of the tail-off. The bisector of the angle between them meets the trace at ${fix(x.read.tWb, 2)} s.`, ...(m && burnt ? ['The ± is the time between the corner of the two tangents and the knee: a sharp knee is read better than a round one.'] : [])]),
    row(T, 'r-int', 'Pressure integral', (r) => say(r.integral, 'MPa·s'), (r) => r.integral, 'The area under the pressure trace over the action time. With the area of the throat it says how much gas has left.', [why || `${fix(x.pAction.v, 2)} MPa × ${fix(x.action.v, 2)} s.`]),
    row(T, 'r-mean', 'Mean pressure, action and burn time', (r) => `${say(r.pAction)}${Number.isFinite(r.pBurn.v) ? ` and ${say(r.pBurn)}` : ''} MPa`, (r) => r.pAction, 'The first sets how well the nozzle works. The second goes with the burn rate.', ['Both are means of the pressure at the front of the charge, absolute.']),
    row(T, 'r-thrust', 'Mean and peak thrust', (r) => `${say(r.thrust)} and ${say(r.thrustPeak)} kN`, (r) => r.thrust, 'The load cell, over the action time, and its highest reading on the same running mean as the pressure.', [`The load cell is good to ${cal(RIG.uF)}.`]),
    row(T, 'r-impulse', 'Total impulse', (r) => say(r.impulse, 'kN·s', 1), (r) => r.impulse, 'The area under the whole thrust trace. It needs only the load cell.', [x.burst ? 'Up to the burst.' : `Mean thrust × action time is ${fix(x.thrust.v * x.action.v, 1)} kN·s, and the rest comes from the tail.`]),
    row(T, 'r-isp', 'Specific impulse, delivered', (r) => say(r.isp, 's', 1), (r) => r.isp, 'Impulse ÷ weight of the propellant. It is the surest of the numbers that judge a propellant, because it needs no throat.', [why || `${fix(x.impulse.v, 1)} kN·s ÷ (${kg(x.mp.v)} kg × 9.81 m/s²). Two errors go in: thrust and the weighing (±${fix(1000 * x.weigh, 0)} g).`]),
    row(T, 'r-vac', 'Specific impulse in a vacuum', (r) => say(r.ispVac, 's', 1), (r) => r.ispVac, 'What the same firing would have given with no air outside.', [why || 'The delivered value × the thrust worked out for no outside pressure ÷ the thrust worked out for that of the stand, instant by instant.']),
    row(T, 'r-std', 'Standard specific impulse', (r) => say(r.ispStd, 's', 1), (r) => r.ispStd, 'The delivered value brought to four fixed conditions, so that two propellants can be compared. Quote it only beside the delivered one and with the motor.', [why || (Number.isFinite(x.ispStd.v) ? 'Delivered × ideal thrust coefficient at the standard conditions ÷ ideal thrust coefficient of this firing.' : 'At the mean pressure the jet does not fill the cone, so the ideal nozzle is no measure here.'), 'The conditions: a chamber at 6.895 MPa (1000 psia), 0.101 MPa outside, the area ratio that fits both, and a cone of 0° (NASA SP-8039, p. 97).', 'What the nozzle loses, and a long tail at a low pressure, stay in the number.']),
    row(T, 'r-cstar', 'c* from the trace', (r) => (Number.isFinite(r.cStar.v) ? `${say(r.cStar, 'm/s', 0)}, ${pct(r.etaC.v, 1)} of the table value` : '–'), (r) => r.cStar, 'How much pressure the propellant makes for the gas that leaves. It is as good as the history of the throat.', [why || `c* = ∫ p · A_t dt ÷ mass. The throat is measured before and after, and in between its area is taken to grow with ∫ p^0.8 dt. A throat waits until its surface is hot and opens later than that, so this reads a little high: the ± counts up to ${pct(2 * RIG.uHistory)} of its growth for it.`, 'It can read above the table value: the gauge is at the front of the charge, and the pressure there is higher than at the nozzle while the port is tight.']),
    row(T, 'r-cf', 'Thrust coefficient and nozzle efficiency', (r) => (Number.isFinite(r.cF.v) ? `${say(r.cF, '', 3)}${Number.isFinite(r.etaF.v) ? `, ${pct(r.etaF.v, 1)} of the ideal` : ''}` : '–'), (r) => r.cF, 'What the nozzle makes of the pressure on its throat.', [why || `C_F = I ÷ ∫ p · A_t dt${Number.isFinite(x.cFideal) ? `. The ideal is ${fix(x.cFideal, 3)}, for this cone at the mean pressure and the mean throat` : ''}.`, 'C_F × c* ÷ g is the specific impulse again. An error of the throat goes into the two with opposite signs, so their product is surer than either.']),
    row(T, 'r-rate', 'Burn rate', (r) => (Number.isFinite(r.rate.v) ? `${say(r.rate)} mm/s at ${fix(r.pBurn.v, 2)} MPa` : '–'), (r) => r.rate, 'Web ÷ burn time: one point of the burn law, at the mean pressure of the burn time.', [why || (!burnt ? 'This trace has no knee, so there is no burn time to divide by.' : web.knee ? `${fix(x.web)} mm ÷ ${fix(x.burn.v, 2)} s. A rate above the law of the propellant at this temperature is the mark of erosive burning.` : `The knee of this trace is not the end of the web, so web ÷ burn time is not a burn rate. In the model the flame reaches the case after ${fix(web.front - x.read.t0, 2)} s at the front and ${fix(web.aft - x.read.t0, 2)} s at the nozzle end. The knee is at ${fix(x.burn.v, 2)} s.`)]),
    row(T, 'r-throat', 'Throat, before and after', (r) => `${say(r.dPre)} and ${say(r.dPost)} mm`, (r) => r.dPost, 'Measured with the motor off the stand.', [`It wears ${say(x.wear, 'mm/s', 3)} of radius over the action time, at a mean of ${fix(x.pAction.v, 2)} MPa. The wear of the tail is in it, because the throat is measured after the firing.`]),
    row(T, 'r-tail', 'Tail-off', (r) => (Number.isFinite(r.tail.time) ? `burn ÷ action time ${fix(r.tail.time, 2)}, ${pct(r.tail.share)} of the pressure integral after the knee` : '–'), null, 'A long tail gives impulse at a low pressure, where the nozzle works badly, and it keeps the ends of the case hot.', [why || (!burnt ? 'This trace has no knee, so it does not show where the main burn ends. ' : '') + `A motor built to test a propellant must have at least ${YARDSTICKS.time} and under ${pct(YARDSTICKS.share)} (NASA SP-8039, p. 74). That makes a good measurement. It is no mark for this motor.`]),
    x.port.ratio === Infinity ? row(S, 'r-port', 'Gas in the port at ignition', () => 'no port', null, 'An end burner has no port. The gas leaves straight from the burning face, so it does not make the charge burn faster.', [`The charge is ${fix(x.port.slender, 1)} times as long as it is wide.`]) :
    row(S, 'r-port', 'Gas in the port at ignition', (r) => `Mach ${fix(r.port.mach, 2)} at the nozzle end, ${fix(r.port.flux, 0)} kg/m²s`, null, x.port.flux > x.port.threshold ? 'The gas is fast enough there to make the charge burn faster (erosive burning).' : 'The gas is too slow to change the burning.', [`Erosive burning starts at about ${fix(x.port.threshold, 0)} kg/m²s with this propellant and port.`, `Port ÷ throat area is ${fix(x.port.ratio, 1)}, and the charge is ${fix(x.port.slender, 1)} times as long as it is wide. A propellant test motor must have at least ${YARDSTICKS.port} and at most ${YARDSTICKS.slender}, and a trace that stays within ±${pct(YARDSTICKS.level)}. ${Number.isFinite(x.level) ? `This one stays within ±${pct(x.level)}` : 'This one has no knee to judge that by'}.`]),
    row(S, 'r-rise', 'Rise of the pressure', (r) => (r.rise.to > r.rise.from ? `10% to 90% in ${fix(1000 * (r.rise.to - r.rise.from), 0)} ms` : '–'), null, 'The flame has to cover the charge, and the chamber has to fill.', [`The chamber answers in ${fix(1000 * x.tau[0], 1)} ms at the start and ${fix(1000 * x.tau[1], 1)} ms at the end: the gas that it holds ÷ the gas that leaves. The same time sets how fast it empties.`, `The flame is taken to cover the charge in ${fix(1000 * RIG.first, 0)} ms and its length ÷ ${RIG.flame} m/s (game values). The igniter is left out.`]),
    row(S, 'r-stand', 'Ringing of the stand', (r) => `${fix(r.stand.hz[0], 0)} to ${fix(r.stand.hz[1], 0)} Hz`, null, 'The motor on its mount is a mass on a spring, the load cell and the structure. It rings after a quick rise, and faster as the charge burns away.', [`${RIG.kCell} and ${RIG.kFrame} kN/mm in series, with ${RIG.mount} kg of mount and ${pct(RIG.damping)} of the critical damping (a game value).`, `The ramp formula of the site gives ${pct(x.stand.ring, 1)} of the step for a thrust that rises in a straight line while the flame spreads. The record rises more softly and rings less.`]),
  ];
}
