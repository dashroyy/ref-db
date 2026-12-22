// One burn of a solid motor (fundamentals/how-a-solid-motor-works): the pressure settles where the gas made equals the
// gas that leaves; the surface moves back and the pressure climbs faster than the area; the web burns through; a hot
// motor sets the pressure that the hardware must hold. A plain tube grain with coated ends, and the pressure balance of
// src/lib/ballistics.ts. Computed here, for illustration only.
import { ease, lerp, r2, seg, type State } from '../explainer.ts';
import { equilibriumPressure, massOut } from '../ballistics.ts';
import { motorSection } from '../draw.ts';

const cy = 142;
export const ONEBURN = {
  ms: [3600, 5200, 3200, 3600],
  // the same propellant values as the chamber pressure tool of the page
  prop: { rhoP: 1770, a: 4.05, n: 0.35, cStar: 1540 },
  kn0: 200, // burning area over throat area at ignition
  a0: 60, b: 96, L: 800, // bore radius, outside radius and length of the grain, mm
  piK: 0.002, dT: 40, // the pressure sensitivity (per °C) and how much hotter the hot motor is
  tail: 0.12, // s, the fall of the pressure after burnout
  chart: { x0: 592, x1: 838, y0: 62, y1: 236, tMax: 6, pMax: 10 },
  bar: { x: 196, w: 330, max: 8 }, // gas flow bars, kg/s
  cy, meop: 8.6,
};
const O = ONEBURN;
/** The motor of the drawing: the bore and the web have the proportions of the grain. */
export const obMotor = (() => {
  const ro = 74, wall = 5, i1 = 4.6, R1 = ro - wall - i1, R0 = (R1 * O.a0) / O.b;
  return { ...motorSection({ cy, xF: 92, xA: 356, ro, wall, ins: [5.6, i1, 12], bore: [R0, R0], rFwd: 18 }), R0, R1, ro };
})();

/** The area ratio, and the equilibrium pressure (MPa), when the bore radius is a (mm). */
export const obArea = (a: number) => a / O.a0;
export const obP = (a: number, hot = false) => equilibriumPressure({ ...O.prop, kn: O.kn0 * obArea(a) }) * (hot ? 1 + O.piK * O.dT : 1);
/** The trace: times (s) and pressures of the burn at N + 1 bore radii. */
const N = 240;
export const obTrace = (hot = false) => {
  const a = Array.from({ length: N + 1 }, (_, i) => lerp(O.a0, O.b, i / N));
  const p = a.map((x) => obP(x, hot));
  // the burn rate follows from the gas balance: rho·Ab·r = p·At/c*
  const rate = (i: number) => (massOut({ ...O.prop, kn: 1 }, p[i]) / (O.prop.rhoP * O.kn0 * obArea(a[i]))) * 1000; // mm/s
  const t = [0];
  for (let i = 1; i <= N; i++) t.push(t[i - 1] + ((a[i] - a[i - 1]) * 2) / (rate(i) + rate(i - 1)));
  return { a, p, t };
};
const COLD = obTrace(), HOT = obTrace(true);
export const obEnd = { t: COLD.t[N], p0: COLD.p[0], p1: COLD.p[N], hot: HOT.p[N], tHot: HOT.t[N] };
/** The throat area, m². */
export const obAt = (2 * Math.PI * O.a0 * O.L * 1e-6) / O.kn0;
/** The gas that leaves, kg/s. At the balance, it equals the gas made. */
export const obFlow = (p: number) => massOut({ ...O.prop, kn: 1 }, p) * obAt;

const { chart: C } = O;
export const obX = (t: number) => C.x0 + ((C.x1 - C.x0) * t) / C.tMax;
export const obY = (p: number) => C.y1 - ((C.y1 - C.y0) * p) / C.pMax;
/** The path of a trace, from ignition to the end of the tail-off. */
export const obPath = (hot = false) => {
  const { p, t } = hot ? HOT : COLD;
  const end = t[N];
  const tail = Array.from({ length: 13 }, (_, i) => `L${r2(obX(end + (O.tail * i) / 12))},${r2(obY(p[N] * (1 - ease(i / 12))))}`).join('');
  return `M${r2(obX(0))},${r2(obY(0))} L${r2(obX(0.03))},${r2(obY(p[0]))} ${p.filter((_, i) => i % 6 === 0).map((v, i) => `L${r2(obX(Math.max(0.03, t[i * 6])))},${r2(obY(v))}`).join('')} ${tail}`;
};
const at = (t: number) => {
  let i = 1;
  while (i < N && COLD.t[i] < t) i++;
  const u = (t - COLD.t[i - 1]) / (COLD.t[i] - COLD.t[i - 1]);
  return { a: lerp(COLD.a[i - 1], COLD.a[i], u), p: lerp(COLD.p[i - 1], COLD.p[i], u) };
};

const STAT = ['Gas fills the case until as much leaves as is made', 'The surface moves back, and the pressure climbs', 'The propellant is gone, and the pressure falls', 'The hot motor sets the pressure to design for'];

export function oneburn(pr: number[]): State {
  const [u1 = 1, u2 = 1, u3 = 1, u4 = 1] = pr;
  const k = u4 > 0 ? 3 : u3 > 0 ? 2 : u2 > 0 ? 1 : 0;
  const M = obMotor;
  // step 1: the pressure rises to the balance. The gas made follows p^n and the gas out follows p.
  const rise = lerp(0.04, 1, ease(seg(u1, 0.1, 0.9)));
  const t = obEnd.t * u2 * (k > 0 ? 1 : 0);
  const now = at(t);
  const fall = 1 - ease(seg(u3, 0, 0.3)) * (k > 1 ? 1 : 0);
  const p = k === 0 ? obEnd.p0 * rise : now.p * fall;
  const out = obFlow(p);
  const made = k === 0 ? obFlow(obEnd.p0) * rise ** O.prop.n : k === 1 ? out : obFlow(obEnd.p1) * (1 - ease(seg(u3, 0, 0.12)));
  const R = lerp(M.R0, M.R1, (now.a - O.a0) / (O.b - O.a0));
  const d = R - M.R0;
  const tDot = k === 0 ? 0.03 * rise : k === 1 ? Math.max(0.03, t) : obEnd.t + O.tail * seg(u3, 0, 0.3);
  const w = (q: number) => r2((O.bar.w * q) / O.bar.max);
  const xL = M.xEnd - 700;
  const hot = seg(u4, 0.05, 0.45), meop = seg(u4, 0.5, 0.8);
  const heat = seg(u3, 0.35, 0.65);
  return {
    stat: { text: STAT[k] },
    rd: {
      text: k === 0 ? (rise > 0.985 ? `gas made = gas out at ${obEnd.p0.toFixed(1)} MPa` : `${p.toFixed(1)} MPa · more gas is made than leaves`)
        : k === 1 ? `burning area ×${obArea(now.a).toFixed(2)} · pressure ×${(now.p / obEnd.p0).toFixed(2)}`
        : k === 2 ? (u3 < 0.3 ? `burnout at ${obEnd.t.toFixed(1)} s` : 'hot gas now touches the bare insulation')
        : `${O.dT} °C hotter: ${obEnd.hot.toFixed(1)} MPa at the peak, against ${obEnd.p1.toFixed(1)}`,
    },
    burn: { d: `M${r2(M.xEnd - 292 - d)},${r2(cy - R)} H${r2(M.xEnd + 120)} V${r2(cy + R)} H${r2(M.xEnd - 292 - d)} Z` },
    burng: { d: `M${r2(M.xEnd - 292 - d)},${r2(cy - R)} H${r2(M.xEnd + 120)} V${r2(cy + R)} H${r2(M.xEnd - 292 - d)} Z` },
    front: { d: `M${r2(xL)},${r2(cy - R)} H${r2(M.xEnd + 6 + d * 0.5)} M${r2(xL)},${r2(cy + R)} H${r2(M.xEnd + 6 + d * 0.5)}`, opacity: k < 2 ? 1 : r2(1 - seg(u3, 0, 0.15)) },
    jt: { transform: `translate(0 ${r2(-d)})`, opacity: k < 2 ? r2(0.25 + 0.75 * Math.min(1, rise)) : r2(1 - seg(u3, 0, 0.15)) },
    jb: { transform: `translate(0 ${r2(d)})`, opacity: k < 2 ? r2(0.25 + 0.75 * Math.min(1, rise)) : r2(1 - seg(u3, 0, 0.15)) },
    gasb: { opacity: r2(0.12 + 0.88 * Math.min(1, p / obEnd.p1) ** 0.6) },
    gas: { opacity: r2(0.12 + 0.88 * Math.min(1, p / obEnd.p1) ** 0.6) },
    plume: { opacity: r2(Math.min(1, p / obEnd.p1) ** 0.6), d: plume(p / obEnd.p1) },
    glab: { opacity: r2(1 - seg(d, 2, 7)) },
    heat: { opacity: r2(heat) },
    made: { width: w(made) },
    out: { width: w(out) },
    mval: { x: r2(O.bar.x + w(made) + 8), text: `${made.toFixed(1)} kg/s` },
    oval: { x: r2(O.bar.x + w(out) + 8), text: `${out.toFixed(1)} kg/s` },
    wipe: { width: r2(obX(tDot) - C.x0 + 1.5), y: r2(k === 0 ? obY(p) : C.y0 - 12), height: r2(k === 0 ? C.y1 + 2 - obY(p) : C.y1 - C.y0 + 14) },
    dot: { cx: r2(obX(tDot)), cy: r2(obY(p)), opacity: r2(1 - seg(u4, 0, 0.2) * (k > 2 ? 1 : 0)) },
    hot: { opacity: r2(hot) },
    meop: { opacity: r2(meop) },
  };
}
function plume(q: number) {
  const M = obMotor, L = 14 + 34 * Math.max(0, q);
  return `M${M.xE},${r2(cy - M.rE)} L${r2(M.xE + L)},${r2(cy - M.rE - 4)} V${r2(cy + M.rE + 4)} L${M.xE},${r2(cy + M.rE)} Z`;
}
