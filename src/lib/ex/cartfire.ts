// A free-standing (cartridge) charge during a firing (motor/charge-design): the bore fills before the gap and the charge
// takes the difference; a wide entry removes it; the gas and the inertia push the charge onto its aft support; the push
// falls as the bore opens, but the support must hold the last ring. The gap model, the port flow and the support load are
// in src/lib/charge.ts. Computed here, for illustration only. The gap is drawn wider than it is.
import { ease, lerp, r2, seg, type State } from '../explainer.ts';
import { boreHoop, gapFill, supportLoad } from '../charge.ts';
import { rt0 } from '../erosive.ts';
import { motorSection, path, type Pt } from '../draw.ts';

const cy = 142;
export const CARTFIRE = {
  ms: [5200, 4200, 3600, 5000],
  p: 7, tRise: 0.02, // MPa and s: the port climbs in a straight line
  a: 22, b: 60, L: 800, gap: 2, // bore radius, outside radius, length and radial gap, mm
  small: 15, wide: 300, // entry areas of the gap, mm²
  gamma: 1.2, cStar: 1540, rho: 1770, cd: 0.8,
  j0: 2.2, // port area over throat area at ignition
  accelG: 10, webEnd: 0.92, // the last ring that the drawing keeps, as a part of the web
  cy,
  tChart: { x0: 592, x1: 838, y0: 66, y1: 236, tMax: 60, pMax: 8 },
  fChart: { x0: 592, x1: 838, y0: 66, y1: 236, fMax: 8 },
  bar: { x: 196, w: 250, pMax: 8, fMax: 8 },
};
const O = CARTFIRE;
export const cfMotor = (() => {
  const ro = 74, M = motorSection({ cy, xF: 92, xA: 356, ro, wall: 5, ins: [5.6, 4.6, 8], rFwd: 18 });
  const Rg = 53, R0 = (Rg * O.a) / O.b;
  return { ...M, ro, R1: ro - 5 - 4.6, Rg, R0, x0: 88, x1: 330 };
})();

const V = Math.PI * ((O.b + O.gap) ** 2 - O.b ** 2) * O.L;
export const cfFill = (A: number) => gapFill({ p: O.p, tRise: O.tRise, V, A, cd: O.cd, gamma: O.gamma, RT: rt0(O.cStar, O.gamma) });
const FILL = [cfFill(O.small), cfFill(O.wide)];
export const cfPeak = FILL.map((r) => r.peak);
export const cfHoop = FILL.map((r) => boreHoop(O.a, O.b, r.peak, 0));
/** The pressures in the port and in the gap at the time t (ms) for a fill. */
const fillAt = (n: number, t: number) => {
  const r = FILL[n], u = Math.min(r.t.length - 1.001, (t / 1000 / r.t.at(-1)!) * (r.t.length - 1)), i = Math.floor(u);
  return { p: lerp(r.port[i], r.port[i + 1], u - i), q: lerp(r.gap[i], r.gap[i + 1], u - i) };
};
const { tChart: C, fChart: F } = O;
export const cfX = (t: number) => C.x0 + ((C.x1 - C.x0) * t) / C.tMax;
export const cfY = (p: number) => C.y1 - ((C.y1 - C.y0) * p) / C.pMax;
const trace = (n: number, k: 'port' | 'gap') => path(FILL[n].t.map((t, i): Pt => [cfX(t * 1000), cfY(FILL[n][k][i])]), false);
export const cfPaths = { port: trace(0, 'port'), small: trace(0, 'gap'), wide: trace(1, 'gap') };

/** The push on the support (N) when a part w of the web has burned. The pressure stays at p, to show the port alone. */
const At = (Math.PI * O.a ** 2) / O.j0;
export const cfLoad = (w: number) => {
  const a = lerp(O.a, O.b, w), face = Math.PI * (O.b ** 2 - a ** 2);
  return supportLoad({ pHead: O.p, portToThroat: (Math.PI * a * a) / At, gamma: O.gamma, faceArea: face, mass: face * O.L * 1e-9 * O.rho, accelG: O.accelG });
};
export const cfFx = (w: number) => F.x0 + (F.x1 - F.x0) * w;
export const cfFy = (n: number) => F.y1 - ((F.y1 - F.y0) * n) / 1000 / F.fMax;
const WS = Array.from({ length: 61 }, (_, i) => (O.webEnd * i) / 60);
export const cfTotal = path(WS.map((w): Pt => [cfFx(w), cfFy(cfLoad(w).total)]), false);
export const cfInertia = path(WS.map((w): Pt => [cfFx(w), cfFy(cfLoad(w).inertia)]), false);

const STAT = ['A tight entry: the bore fills before the gap', 'A wide entry: the gap follows the bore', 'The gas pushes the charge onto its support', 'The push falls, and the last ring needs a support'];

export function cartfire(pr: number[]): State {
  const [u1 = 1, u2 = 1, u3 = 1, u4 = 1] = pr;
  const k = u4 > 0 ? 3 : u3 > 0 ? 2 : u2 > 0 ? 1 : 0, M = cfMotor;
  // step 2 starts again from an empty motor: its first tenth lets the pressures go down
  const back = k === 1 ? 1 - ease(seg(u2, 0, 0.12)) : 1;
  const tm = k === 0 ? C.tMax * seg(u1, 0.04, 0.9) : C.tMax * seg(u2, 0.14, 0.86);
  const f = k === 0 ? fillAt(0, tm) : k === 1 ? (u2 < 0.12 ? { p: O.p * back, q: fillAt(0, C.tMax).q * back } : fillAt(1, tm)) : { p: O.p, q: O.p };
  const d = Math.max(0, f.p - f.q), hoop = boreHoop(O.a, O.b, d, 0);
  const w = O.webEnd * ease(seg(u4, 0.05, 0.9)) * (k > 2 ? 1 : 0), L = cfLoad(w);
  const R = lerp(M.R0, M.Rg, w), push = k < 2 ? 0 : k === 2 ? ease(seg(u3, 0.25, 0.75)) : 1;
  const early = k < 2 ? 1 : k === 2 ? 1 - seg(u3, 0, 0.12) : 0, late = k < 2 ? 0 : k === 2 ? seg(u3, 0.12, 0.24) : 1;
  const wide = k === 0 ? 0 : k === 1 ? ease(seg(u2, 0, 0.12)) : 1;
  const open = lerp(0.18, 0.8, wide) * (M.R1 - M.Rg);
  const ringTop = r2(cy - M.R1), ringH = r2(M.R1 - M.Rg - open);
  const pb = (v: number) => r2((O.bar.w * v) / O.bar.pMax), fb = (v: number) => r2((O.bar.w * v) / 1000 / O.bar.fMax);
  const pull = Math.min(1, d / O.p), half = (r: number, s: 1 | -1) => r2(cy + s * r);
  const charge = (s: 1 | -1) => `M${M.x0},${half(R, s)} H${M.x1} V${half(M.Rg, s)} H${M.x0} Z`;
  const nT = `${tm.toFixed(0)} ms`;
  return {
    stat: { text: STAT[k] },
    rd: {
      text: k < 2 ? (tm < 0.5 || (k === 1 && u2 < 0.12) ? 'before ignition' : `${nT} · difference ${d.toFixed(1)} MPa · hoop ${hoop.toFixed(1)} MPa`)
        : k === 2 ? `gas ${(L.gas / 1000).toFixed(1)} kN · inertia ${(L.inertia / 1000).toFixed(1)} kN at ${O.accelG} g`
        : `${Math.round(100 * w)}% of the web burned · push ${(L.total / 1000).toFixed(1)} kN`,
    },
    pgas: { opacity: r2(0.05 + 0.95 * Math.min(1, f.p / O.p)) },
    ggas: { opacity: r2(0.05 + 0.95 * Math.min(1, f.q / O.p)) },
    plume: { opacity: r2(Math.min(1, f.p / O.p)) },
    bore: { y: r2(cy - R), height: r2(2 * R) },
    ct: { d: charge(-1) }, cb: { d: charge(1) },
    hatcht: { d: charge(-1) }, hatchb: { d: charge(1) },
    front: { d: `M${M.x0},${half(R, -1)} H${M.x1} M${M.x0},${half(R, 1)} H${M.x1}`, opacity: k === 3 ? 1 : r2(seg(u1, 0.04, 0.12)) },
    rings: { d: [M.x0 + 6, M.x1 - 16].map((x) => `M${x},${ringTop} h10 v${ringH} h-10 Z M${x},${r2(2 * cy - ringTop)} h10 v${-ringH} h-10 Z`).join(' ') },
    pull: { opacity: r2(early * seg(pull, 0.02, 0.35)) },
    push: { opacity: r2(late * push * (k === 3 ? 1 - seg(u4, 0, 0.1) : 1)) },
    react: { opacity: r2(late * push) },
    early: { opacity: r2(early) }, early2: { opacity: r2(early) }, late: { opacity: r2(late) },
    pbar: { width: pb(f.p) }, qbar: { width: pb(f.q) },
    pval: { x: r2(O.bar.x + pb(f.p) + 8), text: `${f.p.toFixed(1)} MPa` },
    qval: { x: r2(O.bar.x + pb(f.q) + 8), text: `${f.q.toFixed(1)} MPa` },
    gbar: { width: fb(L.gas * push) }, ibar: { width: fb(L.inertia * push) },
    gval: { x: r2(O.bar.x + fb(L.gas * push) + 8), text: `${((L.gas / 1000) * push).toFixed(1)} kN` },
    ival: { x: r2(O.bar.x + fb(L.inertia * push) + 8), text: `${((L.inertia / 1000) * push).toFixed(1)} kN` },
    wipe: { width: r2(k === 0 ? cfX(tm) - C.x0 + 1 : C.x1 - C.x0 + 2) },
    wipe2: { width: r2(k === 0 ? 0 : k === 1 ? (u2 < 0.14 ? 0 : cfX(tm) - C.x0 + 1) : C.x1 - C.x0 + 2) },
    wlab: { opacity: r2(k === 0 ? 0 : k === 1 ? seg(u2, 0.86, 1) : 1) },
    slab: { opacity: r2(k === 0 ? seg(u1, 0.9, 1) : 1) },
    fwipe: { width: r2(k < 3 ? 0 : cfFx(w) - F.x0 + 1) },
    fdot: { cx: r2(cfFx(w)), cy: r2(cfFy(L.total * push)) },
    flab: { opacity: r2(k < 3 ? 0 : seg(u4, 0.9, 1)) },
  };
}
