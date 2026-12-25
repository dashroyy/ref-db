// The firing as the stand wrote it down, beside the same record of the motor as it is drawn. Each is made once for a firing (some 15 ms) and kept.
// This file also turns them into lines for a plot, and holds the marks and the sentences that show where the numbers of a test report come from.
// The measured line is drawn from its readings, noise and all; the predicted one has none, because nothing is wrong with a drawing.
import { onTheStand, RIG, type Num, type Recording, type Report } from '../lib/game/record.ts';
import { P_AMB, type Firing, type MotorDesign } from '../lib/game/motor.ts';
import type { Call } from '../lib/game/contract.ts';
import type { BurnBack } from '../lib/grain.ts';
import { sayBand, type Stray } from '../lib/game/stray.ts';

export interface Stand { record: Recording; report: Report; drawn?: boolean; /** The motor reads far outside the scatter of its drawing (stray.ts). */ far?: Stray | null; /** That was set on the stand, or belongs to a sample. */ meant?: boolean } // drawn: the motor on the stand was made exactly as it is drawn
/** How a firing goes on the stand. `seed`: of the gauges; without it the record is the prediction. `outside`: MPa. */
export interface Asked { seed?: number; outside?: number }
const kept = { measured: new WeakMap<Firing, Stand>(), predicted: new WeakMap<Firing, Stand>() };
/** How many records were made: one for each firing, never one for a picture. */
export const runs = { measured: 0, predicted: 0 };
export function standOf(d: MotorDesign, f: Firing, bb: BurnBack, { seed, outside = P_AMB }: Asked = {}): Stand {
  const k = seed === undefined ? 'predicted' : 'measured', had = kept[k].get(f); if (had) return had; runs[k]++;
  const s = onTheStand(d, f, bb, { seed, outside }); kept[k].set(f, s); return s;
}
export const foreseen = (f: Firing) => kept.predicted.get(f); // only if it is there already

// ---- lines ----
export interface Line { t: ArrayLike<number>; p: ArrayLike<number>; F: ArrayLike<number> } // s, MPa at the front, kN
const lines = new WeakMap<Firing, Line>();
/** The quasi-steady answer as a line. */
export const lineOf = (f: Firing): Line => { let l = lines.get(f); if (!l) lines.set(f, (l = { t: f.frames.map((g) => g.t), p: f.frames.map((g) => g.pHead), F: f.frames.map((g) => g.F / 1000) })); return l; };
export const lastOf = (l: Line) => l.t[l.t.length - 1];
/**
 * A line as a path between two times. Where many readings fall on one step of the picture, the first, the lowest, the highest and the last of them are
 * drawn, so that the noise shows as wide as it is and nothing is smoothed away. `k`: what a value is multiplied by.
 */
export function pathOf(t: ArrayLike<number>, v: ArrayLike<number>, X: (t: number) => number, Y: (v: number) => number, from: number, to: number, k = 1, step = 0.8): string {
  let i = 0; const n = t.length; while (i < n - 1 && t[i + 1] < from) i++; const out: string[] = [], put = (j: number) => out.push(`${out.length ? 'L' : 'M'}${X(t[j]).toFixed(1)} ${Y(v[j] * k).toFixed(1)}`);
  while (i < n) { const c = Math.floor(X(t[i]) / step); let a = i, lo = i, hi = i; while (i + 1 < n && Math.floor(X(t[i + 1]) / step) === c) { i++; if (v[i] < v[lo]) lo = i; if (v[i] > v[hi]) hi = i; } for (const j of [...new Set([a, Math.min(lo, hi), Math.max(lo, hi), i])]) put(j); if (t[i] > to) break; i++; }
  return out.join('') || 'M0 0';
}
/** What the gauges show at a time: the mean of 10 ms, as a panel meter gives it, and not one reading with its noise. */
export function meterAt(r: Recording, t: number): { p: number; F: number } { const w = Math.round(0.005 * r.hz), i = Math.max(0, Math.min(r.t.length - 1, Math.round(t * r.hz))), a = Math.max(0, i - w), b = Math.min(r.t.length - 1, i + w); let p = 0, F = 0; for (let j = a; j <= b; j++) { p += r.p[j]; F += r.F[j]; } return { p: p / (b - a + 1), F: F / (b - a + 1) }; }

const gaps = new WeakMap<Stand, { t: number[]; v: number[]; most: number }>();
/** Measured − predicted, reading by reading, in % of the predicted peak. `most`: the largest gap of the main burn, which sets the scale: a small shift in time makes a far larger one where the pressure falls. */
export function gapOf(m: Stand, p: Stand) {
  let g = gaps.get(m); if (g) return g; const n = Math.min(m.record.t.length, p.record.t.length), k = 100 / p.report.peak.v, v = Array.from({ length: n }, (_, i) => k * (m.record.p[i] - p.record.p[i])), w = windowOf('main', p); let most = 0.8;
  if (w) { const mid = (w[0] + w[1]) / 2, z = Math.min(1.5 * mid, n / m.record.hz); for (let i = Math.round(0.4 * mid * m.record.hz); i < z * m.record.hz && i < n; i++) most = Math.max(most, Math.abs(v[i])); } gaps.set(m, (g = { t: m.record.t.slice(0, n), v, most })); return g;
}

// ---- parts of a trace, to look at them from near ----
export type Look = 'whole' | 'rise' | 'main' | 'tail';
export const LOOKS: [Look, string, string][] = [['whole', 'Whole', 'The whole firing'], ['rise', 'Rise', 'The start: the flame spreads and the chamber fills'], ['main', 'Main burn', 'A moment of the main burn, near enough to see the noise of the gauges'], ['tail', 'Tail-off', 'The end: the last of the charge burns and the chamber empties']];
/** The times that a part shows, s. `null` if there is no such part, as in a case that burst at ignition. */
export function windowOf(look: Look, { record: r, report: q }: Stand): [number, number] | null {
  const end = lastOf(r), a = q.rise.end, z = Number.isFinite(q.read.tWb) ? q.read.tWb : q.burst ? end : a + 0.6 * (q.read.t1 - a), w = Math.min(0.3, (z - a) / 3), m = a + 0.55 * (z - a); // z: the end of the main burn, or a guess where the trace has no knee
  return look === 'whole' ? [0, end] : look === 'rise' ? [0, Math.min(end, Math.max(0.08, 2.2 * a))] : look === 'main' ? (w > 0.03 ? [m - w / 2, m + w / 2] : null) : q.burst || !(z > a) ? null : [Math.max(a, z - 0.25 * (end - z)), end];
}
/** An axis of five even steps that holds the times from a to b and starts on a round number. Without a span, as after a burst at ignition, it is 1 long: no step would ever be wide enough. */
export function axisOf(a: number, b: number): [number, number] { if (!(b - a > 1e-9 && b - a < 1e9)) return [a, a + 1]; for (let e = 10 ** Math.floor(Math.log10((b - a) / 5)); ; e *= 10) for (const k of [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8]) { const s = k * e, from = Math.floor(a / s + 1e-9) * s; if (s * 5 >= b - a && from + 5 * s >= b - 1e-9) return [from, from + 5 * s]; } }
/** The lowest and the highest value of some lines between two times. */
export function spanOf(all: { t: ArrayLike<number>; v: ArrayLike<number>; k?: number }[], a: number, b: number): [number, number] { let lo = Infinity, hi = -Infinity; for (const { t, v, k = 1 } of all) for (let i = 0; i < t.length; i++) if (t[i] >= a && t[i] <= b) { const x = v[i] * k; if (x < lo) lo = x; if (x > hi) hi = x; } return lo <= hi ? [lo, hi] : [0, 1]; }

// ---- the constructions: how the times are read ----
export interface Mark { d?: string; at?: [number, number]; cls: string; text?: string; end?: 'start' | 'end' | 'middle' }
/** The 10% points, the two tangents and the bisector, on a pressure plot. `box`: x0, x1, y0, y1 of the plot, px, and `a`, `b` its times, s. */
export function marksOf({ read: r }: Report, X: (t: number) => number, Y: (v: number) => number, box: [number, number, number, number], a: number, b: number): Mark[] {
  const [x0, x1, y0, y1] = box, out: Mark[] = [], see = (t: number) => t >= a && t <= b, add = (m: Mark) => out.push(m), clip = (m: number, c: number, t0: number, t1: number, cls: string) => add({ d: `M${X(t0).toFixed(1)} ${Y(m * t0 + c).toFixed(1)}L${X(t1).toFixed(1)} ${Y(m * t1 + c).toFixed(1)}`, cls }), yl = Y(r.level);
  if (yl > y0 && yl < y1) { add({ d: `M${x0} ${yl.toFixed(1)}H${x1}`, cls: 'mk level' }); for (const t of [r.t0, r.t1]) if (see(t)) add({ at: [X(t), yl], cls: 'mk pt', text: '1', end: t === r.t0 ? 'start' : 'start' }); }
  if (!Number.isFinite(r.tWb)) return out;
  const long = r.t1 - r.t0, { tangent1: p, tangent2: q, corner: c, bisector: s } = r, down = (v: number) => (v - q.c) / q.m; clip(p.m, p.c, Math.max(a, r.t0 + 0.45 * (r.tWb - r.t0)), c.t + 0.09 * long, 'mk tan'); clip(q.m, q.c, down(1.22 * c.y), down(0), 'mk tan');
  add({ at: [X(c.t), Y(c.y)], cls: 'mk corner', text: '2' }); const far = 2.4 * Math.max(1e-6, (r.tWb - c.t) / (s.dt || 1e-9)), size = Math.max(0.05, Math.min(far, 0.4)); add({ d: `M${X(c.t).toFixed(1)} ${Y(c.y).toFixed(1)}L${X(c.t + size * s.dt).toFixed(1)} ${Y(c.y + size * s.dy).toFixed(1)}`, cls: 'mk bis' }); if (see(r.tWb)) add({ at: [X(r.tWb), Y(r.knee.y)], cls: 'mk pt', text: '3', end: 'end' });
  return out;
}
/**
 * What a call is scored on: the readings of the stand. A call inside the uncertainty of a reading, or inside the last digit that the page shows, counts as
 * exact, because nobody can say that it is wrong. Where the record has no answer, as after a burst, the firing itself is taken.
 */
export function readFor(c: Call, f: Firing, q: Report): { was: Call; scored: Firing } {
  const v = (n: Num, or: number) => (Number.isFinite(n.v) ? n.v : or), was = { peak: v(q.peak, f.peak), time: v(q.action, f.action), impulse: v(q.impulse, f.impulse / 1e3) }, near = (call: number, is: number, u: number, digit: number) => (Math.abs(call - is) <= Math.max(u || 0, digit) ? call : is);
  return { was, scored: { ...f, peak: near(c.peak, was.peak, q.peak.u, 0.05), action: near(c.time, was.time, q.action.u, 0.005), impulse: 1e3 * near(c.impulse, was.impulse, q.impulse.u, 0.05) } };
}
const s2 = (v: number) => v.toFixed(2), ms = (v: number) => `${(1000 * v).toFixed(0)} ms`;
/** One sentence for each construction, with the numbers of this firing. */
export function explained(q: Report): [n: string, name: string, says: string][] {
  const r = q.read, knee = Number.isFinite(r.tWb);
  return [['1', '10% marks', q.burst ? 'The case burst, so the trace has no end to mark.' : `The two points at a tenth of the peak, ${s2(r.level)} MPa: the action time runs between them, ${s2(q.action.v)} s.`],
    ['2', 'Tangents', knee ? 'One line follows the end of the main burn, the other the steepest part of the fall.' : q.burst ? 'There is no fall to lay a tangent on.' : 'This trace falls all the way, with no knee in it, so two tangents would say nothing.'],
    ['3', 'Bisector', knee ? `It halves the angle of the tangents, with time and pressure drawn to equal lengths, and meets the trace at the knee: the burn time ends there, after ${s2(q.burn.v)} s.${q.webOut.knee ? '' : ' Here the knee is not the end of the web.'}` : 'Without a knee there is no burn time.']];
}
/** Why the measured line is not the drawn one, for each part of the trace. */
export function whyApart(look: Look, m: Stand, p: Stand, third = false): string { // third: the plot of the gap is on the screen too
  const q = m.report, r = m.record, off = q.peak.v / p.report.peak.v - 1, gap = `${Math.abs(100 * off).toFixed(1)}% ${off < 0 ? 'below' : 'above'}`, noise = RIG.noise * r.range.p, cause = `the gauge is good to ±${(200 * RIG.uP).toFixed(0)}%, and ${m.drawn ? 'this motor was made exactly as drawn' : 'no motor is quite as drawn'}`, far = m.drawn ? null : m.far;
  if (look === 'rise') return `Rise: the flame takes ${ms(r.spread)} to cover the charge, and the chamber answers in ${ms(r.tau[0])}. The jolt sets the stand ringing at ${r.stand.hz[0].toFixed(0)} Hz, which only the load cell feels. The flame and the damping are game values.`;
  if (look === 'main') return `Main burn, near enough to see the gauges at work. The rough line is their noise, ${noise.toPrecision(2)} MPa for one reading (a game value). It lies beside the drawn line because ${far ? `${m.meant ? 'of what was set for this firing' : 'this motor is not like its drawing'}, far more than because of the gauge` : cause}.`;
  if (look === 'tail') return `Tail-off: the last slivers burn at a falling pressure, and then the chamber empties by blow-down, ${ms(r.tau[1])} for each fall to 37%.`;
  if (far && look === 'whole') return `The peak was read ${gap} the prediction. ${sayBand(far)} ${m.meant ? 'What was set for this firing makes the difference.' : 'So this motor is not like its drawing.'}${third ? ' The third plot shows when they part.' : ''}`;
  return `The peak was read ${gap} the prediction: ${cause}. ${third ? `The third plot shows the gap. Its roughness is the noise of the gauge. ${m.drawn ? 'Its height is the error of the calibration, which grows with the pressure.' : 'Its height is that of the calibration and of the motor, and where the pressure moves fast, a small shift in time makes it large.'}` : 'The measured line is rough from the noise of the gauge.'}`;
}
