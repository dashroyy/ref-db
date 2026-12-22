// The shape and the free dimension select the material index (materials/selection): a tie, a square beam, a panel, and a
// beam of fixed depth, all with the stiffness of the steel part. One number does all of it: the size ratio of a part of
// equal stiffness is (E steel / E)^q, with q = 1, 1/2, 1/3 and 1. The guideline slope is 1/q (guideline() in
// src/lib/selection.ts). E and density are typical values from src/data/materials.json, checked in the test.
import { ease, lerp, r2, seg, type State } from '../explainer.ts';
import { guideline } from '../selection.ts';

export const INDEX = {
  ms: [5200, 4600, 4600, 5400],
  /** Name in materials.json, label, E in GPa, density in g/cm³. Steel is the reference. */
  mats: [
    { db: 'D6AC (AMS 6431)', label: 'steel', E: 205, rho: 7.85 },
    { db: 'Ti-6Al-4V (Gr 5)', label: 'titanium', E: 114, rho: 4.43 },
    { db: 'Al 6061-T6', label: 'aluminium', E: 69, rho: 2.7 },
    { db: 'Mg AZ31B-H24', label: 'magnesium', E: 45, rho: 1.77 },
    { db: 'Carbon/epoxy, quasi-isotropic laminate', label: 'carbon/epoxy', E: 50, rho: 1.57 },
  ],
  q: [1, 1 / 2, 1 / 3, 1],
  // the property chart: the same length for one decade on both axes, so slope 1 is 45°
  chart: { x0: 340, y1: 306, dec: 200, rho0: 0.7, rho1: 10, E0: 20, E1: 300 },
  // the mass chart: the columns are tie, beam, panel and fixed depth
  mass: { x0: 614, y1: 306, h: 196, max: 1.2, col: [632, 682, 732, 830] },
  // the drawing, px: length, steel section side, panel width and thickness, stretch and sag of the steel part
  part: { x: 34, L: 172, a: 20, w: 82, t: 10, stretch: 8, sag: 9, yS: 142, yM: 278, r: 5.5, kx: 0.5, ky: 0.34 },
};
const K = INDEX, P = K.part, C = K.chart, M = K.mass;
const S0 = K.mats[0];

/** The size (area, thickness or width) of a part as stiff as the steel part, steel = 1. */
export const ixSize = (m: number, q: number) => (S0.E / K.mats[m].E) ** q;
/** The mass of that part, steel = 1. */
export const ixMass = (m: number, q: number) => (K.mats[m].rho / S0.rho) * ixSize(m, q);
/** The stiffness of a part of the size ratio r when the stiffness goes with size^n, steel = 1. */
export const ixStiff = (m: number, r: number, n: number) => (K.mats[m].E / S0.E) * r ** n;

export const ixX = (rho: number) => C.x0 + C.dec * Math.log10(rho / C.rho0);
export const ixY = (E: number) => C.y1 - C.dec * Math.log10(E / C.E0);
export const ixV = (m: number) => M.y1 - M.h * m;
/** The guideline through steel, from far below the plot to far above it (the drawing clips it to the plot). */
export const ixLine = (slope: number) => {
  const a = S0.rho * (6 / S0.E) ** (1 / slope), b = S0.rho * (900 / S0.E) ** (1 / slope);
  return [a, b].map((x) => [r2(ixX(x)), r2(ixY(guideline(x, S0.rho, S0.E, slope)))]);
};

/** A roller across the width: its outline, and the circle of its near end. */
function roller(x: number, y: number, dx: number, dy: number) {
  const R = P.r, h = Math.hypot(dx, dy), nx = (dy / h) * R, ny = (dx / h) * R;
  const a = [x - 0.1 * dx - 2, y + 0.1 * dy + 1.4], b = [x + dx + 2, y - dy - 1.4];
  const p = (o: number[], s: number) => `${r2(o[0] + s * nx)},${r2(o[1] + s * ny)}`;
  return `M${p(a, -1)} L${p(b, -1)} A${R},${R} 0 0 1 ${p(b, 1)} L${p(a, 1)} A${R},${R} 0 0 1 ${p(a, -1)} Z M${p(a, -1)} A${R},${R} 0 0 1 ${p(a, 1)} A${R},${R} 0 0 1 ${p(a, -1)} Z`;
}
type Box = { y: number; w: number; t: number; len: number; sag: number };
/** An outside view of a bar or a panel on two supports: the front, the top and the end face, with the sag of a load at mid-span. */
function box({ y, w, t, len, sag }: Box) {
  const N = 24, xa = P.x + 12, xb = P.x + P.L - 12, dx = w * P.kx, dy = w * P.ky;
  const f = (x: number) => {
    const z = Math.min(x - xa, xb - x) / (xb - xa); // from the nearer support; negative on the overhang
    return sag * (z < 0 ? 3 * z : 3 * z - 4 * z ** 3);
  };
  const xs = Array.from({ length: N + 1 }, (_, i) => P.x + (len * i) / N);
  const ln = (ox: number, oy: number, rev = false) => (rev ? [...xs].reverse() : xs).map((x) => `${r2(x + ox)},${r2(y + f(x) + oy)}`).join(' L');
  const e = P.x + len, ye = y + f(e);
  return {
    front: `M${ln(0, 0)} L${ln(0, t, true)} Z`,
    top: `M${ln(0, 0)} L${ln(dx, -dy, true)} Z`,
    end: `M${r2(e)},${r2(ye)} L${r2(e + dx)},${r2(ye - dy)} V${r2(ye - dy + t)} L${r2(e)},${r2(ye + t)} Z`,
    // the rollers: two below the part, and one on top at mid-span; each is a line across the width
    under: [xa, xb].map((x) => roller(x, y + t + P.r, dx, dy)).join(' '),
    nose: roller((xa + xb) / 2, y + sag - P.r, dx, dy),
    arrow: `translate(${r2((xa + xb) / 2 + dx / 2)} ${r2(y + sag - 2 * P.r - dy / 2)})`,
    pull: `translate(${r2(e + dx / 2)} ${r2(ye - dy / 2 + t / 2)})`,
  };
}

const STAT = ['A tie: light metals need more area', 'A square beam: it also gets deeper', 'A panel: stiffness goes with thickness cubed', 'Depth fixed: the gain is gone'];
const WORD = ['area', 'area', 'thickness', 'width'];

export function index(pr: number[]): State {
  const [u1 = 1, u2 = 1, u3 = 1, u4 = 1] = pr;
  const k = u4 > 0 ? 3 : u3 > 0 ? 2 : u2 > 0 ? 1 : 0;
  // what the drawing shows: 0 a pull, 1 a bend; 0 a square bar, 1 a panel
  const load = ease(seg(u1, 0.06, 0.3));
  const bend = ease(seg(u2, 0.02, 0.26));
  const flat = ease(seg(u3, 0.02, 0.3)) - ease(seg(u4, 0.02, 0.3));
  // the change of size, after the load or the shape has changed
  const g1 = ease(seg(u1, 0.4, 0.82)), g2 = ease(seg(u2, 0.38, 0.9)), g3 = ease(seg(u3, 0.4, 0.9)), g4 = ease(seg(u4, 0.42, 0.92));
  const slope = 1 + g2 + g3 - 2 * g4;
  const q = 1 / slope;
  const size = k === 0 ? lerp(1, ixSize(3, 1), g1) : ixSize(3, q);
  // the power of the size in the stiffness: 1 area, 2 square, 3 thickness, 1 width
  const n = k === 0 ? 1 : 1 + bend + ease(seg(u3, 0.02, 0.3)) - 2 * ease(seg(u4, 0.02, 0.3));
  const rel = ixStiff(3, size, n);

  // steel: a square bar or a panel. Magnesium: the square grows on both sides, the panel in thickness, the last in width.
  const wide = ease(seg(u4, 0.02, 0.3));
  const wS = lerp(P.a, P.w, flat), tS = lerp(P.a, P.t, flat);
  const sq = P.a * Math.sqrt(size);
  const wM = k < 3 ? lerp(sq, P.w, flat) : lerp(P.w, P.a * size, wide);
  const tM = k < 3 ? lerp(sq, P.t * size, flat) : lerp(P.t * size, P.a, wide);
  const pulled = load * (1 - bend), bent = bend;
  const s = box({ y: P.yS, w: wS, t: tS, len: P.L + P.stretch * pulled, sag: P.sag * bent });
  const m = box({ y: P.yM, w: wM, t: tM, len: P.L + (P.stretch * pulled) / rel, sag: (P.sag * bent) / rel });
  const nose = r2(seg(u2, 0.02, 0.2));

  // the property chart
  const [[ax, ay], [bx, by]] = ixLine(slope);
  // the mass chart: the points run from column to column with the size
  const v = g2 + g3;
  const px = M.col[0] + (M.col[1] - M.col[0]) * v;
  const on = r2(seg(u1, 0.84, 0.96));
  const f4 = r2(seg(u4, 0.3, 0.42));
  const line = (i: number) => {
    const pts = [0, 1, 2].filter((c) => c < v).map((c) => `${M.col[c]},${r2(ixV(ixMass(i, K.q[c])))}`);
    const now = v < 1 ? lerp(ixMass(i, 1), ixMass(i, 0.5), v) : lerp(ixMass(i, 0.5), ixMass(i, 1 / 3), v - 1);
    return { d: `M${[...pts, `${r2(px)},${r2(ixV(now))}`].join(' L')}`, now };
  };
  const L = K.mats.map((_, i) => line(i));
  const dot = (i: number) => ({ cx: r2(px), cy: r2(ixV(L[i].now)), opacity: on });
  const last = (i: number) => ({ cy: r2(ixV(ixMass(i, k === 3 ? q : 1 / 3))), opacity: f4 });
  const tag = (a: number) => r2(Math.max(0, 1 - Math.abs(slope - a) / 0.3));
  const turning = (k === 2 && u3 < 0.3) || (k === 3 && u4 < 0.3); // the shape changes, before the size does
  const equal = Math.abs(rel - 1) < 0.02;
  const mass = ixMass(3, 1) / ixSize(3, 1) * size;
  return {
    stat: { text: STAT[k] },
    rd: {
      text: k === 0 && u1 < 0.4 ? `same size: magnesium stretches ${(S0.E / K.mats[3].E).toFixed(1)} times more`
        : turning ? (k === 2 ? 'the width is given, the thickness is free' : 'the depth is given, the width is free')
        : `magnesium: ${size.toFixed(1)} × the ${WORD[k]}, ${mass.toFixed(2)} of the steel mass`,
    },
    head: { text: k === 0 ? `same pull${equal ? ', same stretch' : ''}` : `same load${equal ? ', same sag' : ''}` },
    mlab: { text: turning ? `magnesium: now ${k === 2 ? 'as a panel' : 'with the depth of the steel'}` : `magnesium: ${size.toFixed(1)} × the ${WORD[k]}${k === 3 ? ', same depth' : ''}` },
    wall: { opacity: r2(1 - bend) },
    ref: { opacity: r2(load * (1 - bend)) },
    ps: { transform: s.pull, opacity: r2(pulled) },
    pm: { transform: m.pull, opacity: r2(pulled) },
    us: { d: s.under, opacity: nose },
    um: { d: m.under, opacity: nose },
    fs: { d: s.front }, ts: { d: s.top }, es: { d: s.end },
    fm: { d: m.front }, tm: { d: m.top }, em: { d: m.end },
    ns: { d: s.nose, opacity: nose },
    nm: { d: m.nose, opacity: nose },
    as: { transform: s.arrow, opacity: nose },
    am: { transform: m.arrow, opacity: nose },
    dep: { opacity: r2(seg(u4, 0.24, 0.38)) },
    zone: { d: `M${ax},${ay} L${bx},${by} H${C.x0 - 60} V${ay} Z` },
    line: { x1: ax, y1: ay, x2: bx, y2: by },
    old: { opacity: r2(seg(u4, 0.8, 0.96)) },
    sa: { opacity: tag(1) }, sb: { opacity: tag(2) }, sc: { opacity: tag(3) },
    la: { d: L[0].d }, lb: { d: L[1].d }, lc: { d: L[2].d }, ld: { d: L[3].d }, le: { d: L[4].d },
    da: dot(0), db: dot(1), dc: dot(2), dd: dot(3), de: dot(4),
    ea: last(0), eb: last(1), ec: last(2), ed: last(3), ee: last(4),
    c2: { opacity: r2(seg(u2, 0.38, 0.6)) },
    c3: { opacity: r2(seg(u3, 0.4, 0.6)) },
    names: { opacity: r2(seg(u3, 0.85, 1)) },
    c4: { opacity: f4 },
  };
}
