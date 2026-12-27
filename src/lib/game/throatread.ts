// The throat as the test stand sees it: thrust ÷ (thrust coefficient × pressure) is its area at every moment of the burn. The gauge that measures it before and after the firing says how much it lost, and this says when.
// The thrust coefficient is the one of this nozzle (thrustOf), and the pressure at the nozzle is that of the gauge at the front × the ratio of the two in the calculation. So a nozzle that loses more than is worked out reads as a narrower throat.
// Each gauge has one error for the whole firing. It moves the whole line up or down and leaves its shape, so the growth is seen far better than the size.
import { P_AMB, type Firing, type MotorDesign } from './motor.ts';
import { RIG, thrustFor, type Num, type Recording, type Rig } from './record.ts';

/** s, mm; `u`: two standard deviations of the whole line, mm: the calibration of the two gauges. `start` and `end`: the means of its first and its last tenth, and `grown`: their difference, in which only the noise is left, as the jumps from point to point show it, and 2% for the calibration. */
export interface ThroatTrace { t: number[]; v: number[]; u: number; start: Num; end: Num; grown: Num }
const SPAN = 0.1; // s of readings in one point, as a running mean: the noise of the gauges goes down with its root
/** Null after a burst, and where the throat never chokes well enough to read it. `f`: the firing as it is worked out, for the pressure at the nozzle. */
export function throatByTrace(d: MotorDesign, f: Firing, r: Recording, outside = P_AMB, rig: Rig = RIG): ThroatTrace | null {
  if (r.burst || f.frames.length < 3) return null; const push = thrustFor(d), a = f.frames, n = r.t.length, step = Math.max(1, Math.round(SPAN * r.hz)), t: number[] = [], v: number[] = []; let top = 0, j = 0, D = r.taken.dPre; for (let i = 0; i < n; i += 10) top = Math.max(top, r.p[i]);
  const from = r.p.findIndex((p) => p > 0.4 * top), t0 = Math.max(r.t[Math.max(0, from)], r.spread) + 0.1; // the flame has spread and the chamber is full
  for (let i = Math.round(t0 * r.hz); i + step <= n; i += Math.max(1, step >> 1)) {
    let p = 0, F = 0; for (let k = i; k < i + step; k++) { p += r.p[k]; F += r.F[k]; } p /= step; F /= step; if (p < 0.3 * top) break; const m = i + (step >> 1), c = r.clock[Math.min(n - 1, m)]; while (j < a.length - 2 && a[j + 1].t < c) j++; const q = a[j], at = p * (q.pHead > 0 ? q.p / q.pHead : 1);
    for (let k = 0; k < 6; k++) { const F1 = push(at, D, outside) / 1000; if (!(F1 > 0)) return null; D *= Math.sqrt(F / F1); } if (!Number.isFinite(D) || D <= 0) return null; t.push(r.t[m]); v.push(D);
  }
  if (v.length < 6) return null; const k = Math.max(2, Math.round(v.length / 10)), mean = (q: number[]) => q.reduce((x, y) => x + y, 0) / q.length, s = mean(v.slice(0, k)), e = mean(v.slice(-k)), u = r.exact ? 0 : Math.hypot(2 * rig.uP, 2 * rig.uF) / 2, jump = v.slice(1).map((x, i) => (x - v[i]) ** 2), noise = r.exact ? 0 : 2 * Math.sqrt((2 * mean(jump)) / k) + 0.02 * Math.abs(e - s);
  return { t, v, u: u * s, start: { v: s, u: u * s }, end: { v: e, u: u * e }, grown: { v: e - s, u: noise } };
}
