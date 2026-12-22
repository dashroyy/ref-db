// Springs and dashpots (fundamentals/viscoelasticity): a held stretch, a hung load, the load taken off, and then a
// Prony series with one arm for each decade against the illustrative seal compound of the page. Every spring (E) and
// every dashpot (eta) of the first three steps is the same; time is in relaxation times tau = eta/E, stress in E·eps0
// and strain in sigma0/E. Closed forms; tests/ex-dashpot.test.ts checks them against src/lib/visco.ts.
import { ease, lerp, r2, seg, type State } from '../explainer.ts';
import { pronyOf, relaxation, VISCO_PRESETS, type Prony } from '../visco.ts';

export const DASHPOT = {
  ms: [5000, 5000, 5000, 6500],
  pull: 0.1, // the stretch of step 1 is applied in this time (tau)
  hold: 4, load: 2, end: 7, // the hold of step 1, the time under load, the end of step 3 (tau)
  U: 20, // px for a strain of 1
  col: [148, 430, 712],
  yC: 66, coil: 40, bar: 196, // the ceiling, the free length of a coil, the bar at rest
  ch: { x: -84, w: 188, y0: 326, y1: 398, sMax: 2.4, eMax: 3.2 },
  arms: [0.01, 0.1, 1, 10, 100], // s, one arm for each decade
  log: { x0: 500, x1: 836, y0: 72, y1: 376, a: -2, b: 3, max: 30 },
};
const D = DASHPOT;

// ---- the three models ------------------------------------------------------------------------------------------------
/** The standard linear solid of the drawing: a spring beside one arm, all of the same stiffness. */
export const DP_SLS: Prony = { eInf: 1, terms: [{ e: 1, tau: 1 }] };
/** The force in one spring-dashpot arm while a stretch of 1 is pulled in the time D.pull and then held. */
export const dpArm = (t: number) => {
  const q = D.pull;
  return t <= 0 ? 0 : t < q ? (1 - Math.exp(-t)) / q : (Math.exp(q - t) - Math.exp(-t)) / q;
};
const pulled = (t: number) => Math.min(1, Math.max(0, t / D.pull));
/** Stress of [Maxwell, Kelvin-Voigt, standard linear solid] under the pull and the hold. */
export const dpStress = (t: number): [number, number, number] => {
  const e = pulled(t), a = dpArm(t);
  return [a, e + (t > 0 && t < D.pull ? 1 / D.pull : 0), e + a];
};
/** The largest stress in the Kelvin-Voigt model: the spring and the dashpot at the end of the pull. */
export const dpPeak = 1 + 1 / D.pull;
/** Strain of the three models under a load of 1 from 0 to D.load, and after it. [total, part in the arm's spring]. */
export const dpStrain = (t: number, on: boolean) => {
  const T = D.load;
  if (on) return { mx: 1 + t, ms: 1, kv: 1 - Math.exp(-t), sl: 1 - 0.5 * Math.exp(-t / 2), sa: 0.5 * Math.exp(-t / 2) };
  const s = t - T, k = 1 - Math.exp(-T), z = 0.5 * (1 - Math.exp(-T / 2));
  return { mx: T, ms: 0, kv: k * Math.exp(-s), sl: z * Math.exp(-s / 2), sa: -z * Math.exp(-s / 2) };
};

// ---- the Prony series -------------------------------------------------------------------------------------------------
const rubber = pronyOf(VISCO_PRESETS.seal);
export const dpRubber = (t: number) => relaxation(rubber, t);
const TS = Array.from({ length: 101 }, (_, i) => 10 ** lerp(D.log.a, D.log.b, i / 100));
/** Least squares (relative error) of a long-term spring and the arms tau to the curve of the rubber. */
export function dpFit(taus: number[]): Prony {
  const n = taus.length + 1, A = Array.from({ length: n }, () => Array(n + 1).fill(0) as number[]);
  for (const t of TS) {
    const E = dpRubber(t), b = [1, ...taus.map((x) => Math.exp(-t / x))].map((v) => v / E);
    for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) A[i][j] += b[i] * b[j]; A[i][n] += b[i]; }
  }
  for (let i = 0; i < n; i++) {
    const q = A[i][i];
    for (let j = i; j <= n; j++) A[i][j] /= q;
    for (let k = 0; k < n; k++) if (k !== i) { const f = A[k][i]; for (let j = i; j <= n; j++) A[k][j] -= f * A[i][j]; }
  }
  return { eInf: A[0][n], terms: taus.map((tau, i) => ({ e: A[i + 1][n], tau })) };
}
/** The largest relative error of a series over the times of the chart. */
export const dpErr = (p: Prony) => Math.max(...TS.map((t) => Math.abs(relaxation(p, t) / dpRubber(t) - 1)));
let memo: { one: Prony; five: Prony } | undefined;
/** The best single arm (the relaxation time is found by a scan) and the five arms. */
export const dpSeries = () => {
  if (memo) return memo;
  const rms = (p: Prony) => TS.reduce((s, t) => s + (relaxation(p, t) / dpRubber(t) - 1) ** 2, 0);
  let one = dpFit([1]);
  for (let k = -40; k <= 40; k++) { const p = dpFit([10 ** (k / 20)]); if (rms(p) < rms(one)) one = p; }
  return (memo = { one, five: dpFit(D.arms) });
};

// ---- the drawing ------------------------------------------------------------------------------------------------------
const { ch: C, log: G } = D;
export const dpX = (t: number, step1: boolean) => C.x + (C.w * t) / (step1 ? D.hold : D.end);
export const dpYs = (s: number) => C.y1 - ((C.y1 - C.y0) * s) / C.sMax;
export const dpYe = (e: number) => C.y1 - ((C.y1 - C.y0) * e) / C.eMax;
export const dpLx = (lt: number) => G.x0 + ((G.x1 - G.x0) * (lt - G.a)) / (G.b - G.a);
export const dpLy = (E: number) => G.y1 - ((G.y1 - G.y0) * E) / G.max;

const move = (y: number) => `translate(0 ${r2(y)})`;
/** A coil that hangs from its top end, with the extension x (in strain units). */
const coil = (x: number) => ({ transform: `scale(1 ${r2(1 + (x * D.U) / D.coil)})` });
export const dpTime = (t: number) => (t < 0.0995 ? `${(t * 1000).toFixed(0)} ms` : t < 9.95 ? `${t.toFixed(1)} s` : `${t.toFixed(0)} s`);

const STAT = ['Hold a stretch, and watch the stress', 'Hang a load, and watch the strain', 'Take the load off: only one model does not come back', 'Real rubber needs one arm for each decade'];

export function dashpot(pr: number[]): State {
  const [u1 = 1, u2 = 1, u3 = 1, u4 = 1] = pr;
  const k = u4 > 0 ? 3 : u3 > 0 ? 2 : u2 > 0 ? 1 : 0;
  // step 1: the pull takes 0.1 tau and is shown slowly; then the hold
  const t1 = u1 < 0.2 ? D.pull * seg(u1, 0.06, 0.2) : lerp(D.pull, D.hold, seg(u1, 0.2, 0.94));
  const S = dpStress(t1), e1 = pulled(t1);
  // step 2: back to rest, then the load; step 3: the load off
  const back = 1 - ease(seg(u2, 0, 0.14)), on = u2 >= 0.24;
  const t2 = D.load * seg(u2, 0.3, 0.96), jump = ease(seg(u2, 0.24, 0.3));
  const off = ease(seg(u3, 0.04, 0.1)), t3 = lerp(D.load, D.end, seg(u3, 0.1, 0.94));
  let mx: number, ms: number, kv: number, sl: number, sa: number;
  if (k === 0) { mx = kv = sl = e1; ms = sa = S[0]; }
  else if (k === 1 && !on) { mx = kv = sl = back; ms = sa = dpStress(D.hold)[0] * back; }
  else if (k === 1) { const q = dpStrain(t2, true); mx = q.mx * jump; ms = q.ms * jump; kv = q.kv; sl = q.sl * jump; sa = q.sa * jump; }
  else {
    const a = dpStrain(D.load, true), b = dpStrain(t3, false);
    mx = lerp(a.mx, b.mx, off); ms = lerp(a.ms, b.ms, off); kv = lerp(a.kv, b.kv, off); sl = lerp(a.sl, b.sl, off); sa = lerp(a.sa, b.sa, off);
  }
  const U = D.U;
  const gone = k > 2 ? 1 - ease(seg(u4, 0, 0.08)) : 1;
  const aStress = k === 0 ? 1 : 1 - ease(seg(u2, 0, 0.1)), aStrain = k === 0 ? 0 : ease(seg(u2, 0.14, 0.24));
  const ww = k === 1 ? ease(seg(u2, 0.16, 0.24)) : k > 1 ? 1 - ease(seg(u3, 0, 0.04)) : 0;
  // the force that holds the bar, as an arrow below it
  const arrow = (s: number) => `M0,${r2(D.bar + 9 + U * e1)} V${r2(D.bar + 9 + U * e1 + Math.min(58, 24 * s))}`;
  const aOp = (s: number) => r2(k === 0 ? seg(s, 0.12, 0.3) : seg(s, 0.12, 0.3) * aStress);
  const F = k === 0 ? S : dpStress(D.hold);
  const tc = k === 1 ? t2 : k > 1 ? t3 : 0;
  const dotOp = r2(k === 0 ? seg(u1, 0, 0.04) : k === 1 ? (u2 < 0.14 ? aStress : aStrain) : 1);
  const dot = (i: 0 | 1 | 2, e: number) => (k === 0 || (k === 1 && u2 < 0.14)
    ? { cx: r2(dpX(k ? D.hold : t1, true)), cy: r2(dpYs(Math.min(C.sMax, F[i]))), opacity: dotOp }
    : { cx: r2(dpX(tc, false)), cy: r2(dpYe(e)), opacity: dotOp });
  // step 4: the clock runs over five decades, and one arm after the other lets go
  const w4 = k > 2 ? seg(u4, 0.18, 0.92) : 0, lt = lerp(G.a, G.b, w4), t4 = 10 ** lt;
  const model = k > 2 ? r2(ease(seg(u4, 0.08, 0.16))) : 0;
  // before the clock starts, every arm still carries all of the stretch
  const f = D.arms.map((tau) => Math.exp((-t4 * seg(w4, 0, 0.04)) / tau));
  const rod = (i: number) => ({ transform: move(-U * (1 - f[i])) });
  const arm = (i: number) => ({ transform: `scale(1 ${r2(1 + (f[i] * U) / D.coil)})` });
  const now = k > 2 ? { five: relaxation(dpSeries().five, t4), one: relaxation(dpSeries().one, t4), r: dpRubber(t4) } : { five: 0, one: 0, r: 0 };
  return {
    stat: { text: STAT[k] },
    rd: {
      text: k === 0 ? (t1 < D.pull ? (t1 > 0 ? `the pull: Kelvin–Voigt resists with ×${S[1].toFixed(0)}` : 'a quick pull, then hold') : `after ${t1.toFixed(1)} τ: Maxwell ${S[0].toFixed(2)}, solid ${S[2].toFixed(2)}`)
        : k === 1 ? (u2 < 0.24 ? 'start again from rest' : `${t2.toFixed(1)} τ under load: Maxwell strain ${dpStrain(t2, true).mx.toFixed(1)}`)
        : k === 2 ? `strain left: ${mx.toFixed(2)} · ${kv.toFixed(2)} · ${sl.toFixed(2)}`
        : `${dpTime(t4)}: rubber ${now.r.toFixed(1)}, five arms ${now.five.toFixed(1)}, one arm ${now.one.toFixed(1)}`,
    },
    cols: { opacity: r2(gone) },
    ms: coil(ms), mr: { transform: move(U * ms) }, mc: { transform: move(U * mx) },
    ks: coil(kv), kc: { transform: move(U * kv) },
    ss: coil(sl), sa: coil(sa), sr: { transform: move(U * sa) }, sc: { transform: move(U * sl) },
    stops: { opacity: r2(k === 0 ? ease(seg(u1, 0.18, 0.24)) : aStress) },
    fm: { d: arrow(F[0]), opacity: aOp(F[0]) }, fk: { d: arrow(F[1]), opacity: aOp(F[1]) }, fs: { d: arrow(F[2]), opacity: aOp(F[2]) },
    wm: { transform: move(U * mx), opacity: r2(ww) }, wk: { transform: move(U * kv), opacity: r2(ww) }, wsl: { transform: move(U * sl), opacity: r2(ww) },
    rest: { opacity: r2(aStrain) },
    set: { opacity: r2(k > 1 ? ease(seg(u3, 0.2, 0.32)) : 0) },
    ca: { opacity: r2(aStress) }, cb: { opacity: r2(aStrain) },
    wa: { width: r2(k === 0 ? (C.w * t1) / D.hold + 0.6 * seg(t1, 0, 0.02) : C.w + 0.6) },
    wb: { width: r2(k === 0 || !on ? 0 : Math.max(2.4 * jump, (C.w * tc) / D.end - 0.4) + (k > 1 ? 2.8 * off : 0)) },
    la: { opacity: r2(k === 0 ? ease(seg(u1, 0.6, 0.75)) : 1) },
    lb: { opacity: r2(k === 0 ? 0 : k === 1 ? ease(seg(u2, 0.65, 0.8)) : 1 - ease(seg(u3, 0, 0.1))) },
    lc: { opacity: r2(k > 1 ? ease(seg(u3, 0.35, 0.5)) : 0) },
    dm: dot(0, mx), dk: dot(1, kv), ds: dot(2, sl),
    prony: { opacity: model },
    a1: arm(0), a2: arm(1), a3: arm(2), a4: arm(3), a5: arm(4),
    b1: rod(0), b2: rod(1), b3: rod(2), b4: rod(3), b5: rod(4),
    wg: { width: r2((G.x1 - G.x0) * w4 + 0.5) },
    dg: { cx: r2(dpLx(lt)), cy: r2(dpLy(k > 2 ? now.five : 0)), opacity: r2(k > 2 ? 1 - seg(u4, 0.93, 1) : 0) },
    names: { opacity: r2(k > 2 ? ease(seg(u4, 0.8, 0.92)) : 0) },
  };
}
