// Reading a fatigue fracture (fundamentals/fatigue): a crack starts at a scratch, grows with one beach mark for each
// block of cycles, and the rest breaks in one load at the critical depth. The growth is growthCycles() in src/lib/ndt.ts
// and the critical depth is surfaceCriticalDepth() in src/lib/lbb.ts, for a wide 4340 plate in tension. The load is the
// handling load of the bracket example of the page, zero to 500 MPa. For this example only.
import { ease, lerp, r2, seg, type State } from '../explainer.ts';
import { growthCycles } from '../ndt.ts';
import { surfaceCriticalDepth } from '../lbb.ts';

export const BEACH = {
  ms: [4600, 6800, 4000, 5000],
  sigma: 500, high: 700, // MPa: the load goes from zero to this
  t: 25, // mm, the plate
  a0: 0.25, // mm, the depth of the scratch
  ac: 0.72, // depth over half width of the crack front: at fracture, K is then highest at the deepest point
  kic: 75, uts: 1280, // 4340 in src/data/materials.json
  C: 1.35e-10, m: 2.25, // martensitic steels, PARIS_CLASSES in src/lib/proof.ts
  block: 2000, // cycles for each mark
  pulses: 5, // load cycles that step 1 shows
  // the drawing: the face and the chart have the same vertical scale
  px: 10, cx: 240, ys: 318, x0: 40, x1: 440,
  chart: { x0: 560, x1: 832, nMax: 25000 },
  lens: { y: 178, r: 72, surf: 214 },
};
const B = BEACH;
export const bcCrit = (sigma: number) => surfaceCriticalDepth(sigma, B.ac, B.t, B.kic);
export const bcEnd = bcCrit(B.sigma);
export const bcHigh = bcCrit(B.high);
/** Cycles to grow the crack from the scratch to the depth a (mm). */
export const bcN = (a: number) => growthCycles(B.a0, a, B.ac, B.t, B.sigma, B.C, B.m);
export const bcLife = bcN(bcEnd);
const STEPS = 160;
const table = Array.from({ length: STEPS + 1 }, (_, i) => {
  const a = B.a0 * (bcEnd / B.a0) ** (i / STEPS);
  return { a, N: bcN(a) };
});
/** The depth (mm) after N cycles. */
export const bcDepth = (N: number) => {
  if (N <= 0) return B.a0;
  let i = 1;
  while (i < STEPS && table[i].N < N) i++;
  const p = table[i - 1], q = table[i], u = Math.min(1, (N - p.N) / (q.N - p.N));
  return p.a * (q.a / p.a) ** u;
};
export const bcMarks = Array.from({ length: Math.floor(bcLife / B.block) }, (_, i) => bcDepth((i + 1) * B.block));
export const bcHalf = bcDepth(bcLife / 2);

export const bcX = (N: number) => B.chart.x0 + ((B.chart.x1 - B.chart.x0) * N) / B.chart.nMax;
export const bcY = (a: number) => B.ys - B.px * a;
/** The crack front at the depth a: half an ellipse on the surface of the plate. */
export const bcFront = (a: number) => {
  const h = r2(B.px * a), c = r2((B.px * a) / B.ac);
  return `M${r2(B.cx - c)},${B.ys} A${c},${h} 0 0 1 ${r2(B.cx + c)},${B.ys} Z`;
};
export const bcCurve = `M${table.filter((_, i) => i % 2 === 0).map((p) => `${r2(bcX(p.N))},${r2(bcY(p.a))}`).join(' L')}`;

const STAT = ['Slip at a scratch starts the crack', 'The crack grows, one mark for each block', 'At the critical depth, the rest breaks at once', 'The marks lead back to the scratch'];
const cyc = (n: number) => String(Math.round(n / 100) * 100).replace(/\B(?=(\d{3})+$)/g, ' ');

export function beach(pr: number[]): State {
  const [u1 = 1, u2 = 1, u3 = 1, u4 = 1] = pr;
  const k = u4 > 0 ? 3 : u3 > 0 ? 2 : u2 > 0 ? 1 : 0;
  // step 1: the load goes from zero to its peak and back; slip lines collect, and a crack starts
  const v = seg(u1, 0.06, 0.94) * B.pulses;
  const load = Math.sin(Math.PI * v) ** 2;
  const { surf } = B.lens;
  const tip = surf - 20, open = 9 + 2.5 * load, len = 34 * ease(seg(v, 1.6, B.pulses));
  // step 2: equal time for equal cycles
  const N = bcLife * u2 * (k > 0 ? 1 : 0), a = bcDepth(N);
  // step 3: the rest breaks
  const brk = ease(seg(u3, 0.22, 0.5));
  const grow = 1 + 3.2 * brk;
  const back = ease(seg(u4, 0.02, 0.35));
  const arrow = (deg: number) => {
    const c = Math.cos((deg * Math.PI) / 180), s = Math.sin((deg * Math.PI) / 180);
    const p = (q: number) => `${r2(B.cx + (q * B.px * bcEnd * c) / B.ac)},${r2(B.ys - q * B.px * bcEnd * s)}`;
    return `M${p(0.93)} L${p(lerp(0.88, 0.16, back))}`;
  };
  return {
    stat: { text: STAT[k] },
    rd: {
      text: k === 0 ? `each load cycle goes from zero to ${B.sigma} MPa`
        : k === 1 ? `${cyc(N)} cycles · crack ${a.toFixed(1)} mm deep`
        : k === 2 ? (brk < 0.5 ? `${bcEnd.toFixed(1)} mm deep: K gets to the toughness` : `the last ${(B.t - bcEnd).toFixed(1)} mm break in one load`)
        : `critical depth: ${bcEnd.toFixed(1)} mm at ${B.sigma} MPa, ${bcHigh.toFixed(1)} mm at ${B.high} MPa`,
    },
    lens: { opacity: r2(1 - seg(u2, 0, 0.05)) },
    notch: { d: `M${r2(B.cx - open)},${surf + 1} L${B.cx - 1},${tip} L${B.cx + 1},${tip} L${r2(B.cx + open)},${surf + 1} Z` },
    slipa: { opacity: r2(seg(v, 0.2, 0.7)) },
    slipb: { opacity: r2(seg(v, 1.2, 1.7)) },
    slipc: { opacity: r2(seg(v, 2.2, 2.7)) },
    start: { d: `M${B.cx},${tip + 1} l${r2(0.06 * len)},${r2(-0.35 * len)} l${r2(-0.1 * len)},${r2(-0.3 * len)} l${r2(0.05 * len)},${r2(-0.35 * len)}` },
    pulla: { x2: r2(B.cx - 92 - 34 * load), opacity: r2(0.3 + 0.7 * load) },
    pullb: { x2: r2(B.cx + 92 + 34 * load), opacity: r2(0.3 + 0.7 * load) },
    grown: { d: bcFront(a) },
    front: { d: bcFront(a) },
    wipe: { width: r2(bcX(N) - B.chart.x0 + 0.5) },
    dot: { cx: r2(bcX(N)), cy: r2(lerp(bcY(a), bcY(B.t), brk)), opacity: r2(1 - seg(u4, 0, 0.15)) },
    zones: { opacity: r2(seg(u2, 0.88, 1)) },
    half: { opacity: r2(seg(u2, 0.5, 0.54)) },
    crit: { opacity: r2(seg(u2, 0.86, 0.94)) },
    rough: { rx: r2((B.px * bcEnd * grow) / B.ac), ry: r2(B.px * bcEnd * grow) },
    roughg: { opacity: k > 1 ? 1 : 0 }, // it starts below the smooth zone, so nothing jumps
    final: { opacity: r2(seg(u3, 0.5, 0.62)) },
    snap: { y2: r2(lerp(bcY(bcEnd), bcY(B.t), brk)) },
    back: { opacity: r2(seg(u4, 0, 0.06)) },
    backa: { d: arrow(90) },
    backb: { d: arrow(34) },
    backc: { d: arrow(146) },
    high: { opacity: r2(seg(u4, 0.36, 0.5)) },
    smooth: { opacity: r2(seg(u4, 0.58, 0.72)) },
  };
}
