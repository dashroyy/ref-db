// A sharp corner never converges (verify/fea-and-test): two parts with the same element size, halved five times. The
// peak at the clamped edge of the case wall settles on the exact value, because the stress there changes over a real
// length. The peak at a sharp 90° internal corner grows by the same factor at each halving, with no limit.
// Wall: edgeModel() and edgeExact() of src/lib/fea.ts. Corner: Williams' exponent, williamsLambda(), and his field.
import { ease, lerp, r2, seg, type State } from '../explainer.ts';
import { edgeExact, edgeModel, williamsLambda } from '../fea.ts';

export const CORNER = {
  ms: [4200, 5400, 5400, 4400],
  hs: [32, 16, 8, 4, 2, 1], // element sizes, mm
  // the 300 mm case of the page: pressure, mean radius, wall, modulus, Poisson's ratio
  wall: [10, 150.69, 1.377, 205000, 0.29] as [number, number, number, number, number],
  L: 192, // modelled length of the wall, mm
  px: 3.125, // px for each mm along both parts
  xc: 116, // the clamped edge and the sharp corner have the same x
  yi: 118, th: 16, grow: 16, // inner face at the clamp, drawn thickness, drawn radial growth
  yc: 296, block: 100, plate: 300, // the corner: its y, the block and the plate depth, the plate length, px
  chart: { x0: 510, x1: 838, y0: 66, y1: 372, max: 5.5, first: 526, step: 52 },
};
const O = CORNER, C = O.chart;
const [, R, t, , nu] = O.wall;
/** The length over which the edge bending dies out, mm (about 2.4·√(rt)). */
export const crZone = (Math.PI * Math.sqrt(R * t)) / (3 * (1 - nu * nu)) ** 0.25;
export const crLam = williamsLambda(270);
/** The growth of the corner peak for each halving of the elements. */
export const crStep = 2 ** (1 - crLam);
export const crExact = edgeExact(...O.wall);

// The wall model has up to 192 elements, so its results are kept after the first call.
let peaks: number[] | undefined;
/** The peak stress at the clamped edge for each mesh, MPa. */
export const crWall = () => (peaks ??= O.hs.map((h) => edgeModel(...O.wall, O.L, O.L / h).sigmaEdge));
/** The peak at the corner over the peak on the first mesh, after i halvings. */
export const crCorner = (i: number) => crStep ** i;

export const crX = (m: number) => C.first + C.step * m;
export const crY = (v: number) => C.y1 - ((C.y1 - C.y0) * v) / C.max;
/** The colour strength for a stress, as a multiple of the peak on the first mesh. The same scale serves both parts. */
export const crTone = (v: number) => {
  const x = Math.min(1, Math.max(0, Math.log(Math.max(v, 1e-6) / 0.5) / Math.log(crCorner(5) / 0.5)));
  return r2(x ** 1.35);
};

/** Williams' opening-mode field round a 90° internal corner: the largest principal stress at (x, y) mm from the
 *  corner, with x along the plate and y down into it. The free quadrant is x > 0, y < 0. Not scaled. */
export const crField = (x: number, y: number) => {
  const al = (3 * Math.PI) / 4, L = crLam, r = Math.hypot(x, y);
  // the angle from the bisector of the material, which points down and to the left
  let q = Math.atan2(y, x) - al;
  while (q < -Math.PI) q += 2 * Math.PI;
  const A = 1, B = -Math.cos((L + 1) * al) / Math.cos((L - 1) * al);
  const f = A * Math.cos((L + 1) * q) + B * Math.cos((L - 1) * q);
  const f1 = -A * (L + 1) * Math.sin((L + 1) * q) - B * (L - 1) * Math.sin((L - 1) * q);
  const f2 = -A * (L + 1) ** 2 * Math.cos((L + 1) * q) - B * (L - 1) ** 2 * Math.cos((L - 1) * q);
  const k = r ** (L - 1), sr = k * (f2 + (L + 1) * f), st = k * L * (L + 1) * f, tr = -k * L * f1;
  return (sr + st) / 2 + Math.hypot((sr - st) / 2, tr);
};
/** The mean of the field over a square element of size h with its top left corner at (x, y). */
export const crElement = (x: number, y: number, h: number, n = 4) => {
  let s = 0;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) s += crField(x + ((i + 0.5) * h) / n, y + ((j + 0.5) * h) / n);
  return s / (n * n);
};
/** The mean stress of the hottest element at the corner, for the element size h. */
export const crHot = (h: number) => Math.max(crElement(-h, 0, h), crElement(-h, -h, h), crElement(0, 0, h));

const STAT = [
  'The first finer mesh raises both peaks',
  'The wall settles on a value, the corner does not',
  'At the corner, each finer mesh gives more stress',
  'Draw the real radius, then mesh it until it settles',
];

export function corner(pr: number[]): State {
  const [u1 = 1, u2 = 1, u3 = 1, u4 = 1] = pr;
  const k = u4 > 0 ? 3 : u3 > 0 ? 2 : u2 > 0 ? 1 : 0;
  const W = crWall();
  // m = the number of halvings
  const m = ease(seg(u1, 0.35, 0.85)) + ease(seg(u2, 0.08, 0.4)) + ease(seg(u2, 0.55, 0.87)) + ease(seg(u3, 0.08, 0.4)) + ease(seg(u3, 0.5, 0.82));
  const lv = Math.floor(m + 0.02), i = Math.min(4, Math.floor(m)), q = m - i;
  const wall = lerp(W[i], W[i + 1], q) / W[0], cor = lerp(crCorner(i), crCorner(i + 1), q);
  const mesh = (n: number) => ({ opacity: r2(seg(m, n - 0.6, n - 0.05)) });
  return {
    stat: { text: STAT[k] },
    rd: {
      text: k === 3 && u4 > 0.45 ? `half the radius gives ${crStep.toFixed(2)} times the peak`
        : `${O.hs[lv]} mm elements: wall ×${(W[lv] / W[0]).toFixed(2)}, corner ×${crCorner(lv).toFixed(2)}`,
    },
    wb: mesh(1), wc: mesh(2), wd: mesh(3), we: mesh(4), wf: mesh(5),
    cb: mesh(1), cc: mesh(2), cd: mesh(3), ce: mesh(4), cf: mesh(5),
    wtag: { text: `${Math.round(W[lv])} MPa` },
    ctag: { text: `×${crCorner(lv).toFixed(2)}` },
    zone: { opacity: r2(seg(u2, 0.42, 0.55)) },
    wipe: { width: r2(crX(m) - C.x0) },
    wdot: { cx: r2(crX(m)), cy: r2(crY(wall)) },
    cdot: { cx: r2(crX(m)), cy: r2(crY(cor)) },
    exact: { opacity: r2(seg(u2, 0.87, 0.98)) },
    more: { opacity: r2(seg(u3, 0.84, 0.96)) },
    lens: { opacity: r2(seg(u4, 0.05, 0.4)) },
  };
}
