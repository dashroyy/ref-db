// The loop of a tolerance stack (drawing/tolerance-stack): the plug goes to the far wall, and the open side has the least
// squeeze. A walk from wall to wall gives one arrow for each dimension. Then each arrow gets its tolerance: worst case and
// RSS. The O-ring controls the RSS, and one general runout fails the worst case. The seal of the page's worked example.
import { ease, lerp, r2, seg, type State } from '../explainer.ts';
import { linearStack, type Contributor } from '../stack.ts';
import { oRing, path, span, type Pt } from '../draw.ts';

export const LOOP = {
  ms: [3600, 5200, 4800, 5400],
  // the limits of the worked example, mm (the runout as an offset of the groove axis, for the general value too)
  ring: [5.2, 5.46], bore: [150, 150.063], pilot: [149.86, 149.9], root: [141.45, 141.55], runout: 0.05, general: 0.2,
  need: 0.74, // mm, the least squeeze that the example needs
  L: 52, R: 808, y0: 60, y1: 168, g0: 72, g1: 156, // the bore walls, the section and the groove
  c: 12, depth: 34, e: 3, d: 54, brk: 300, // total clearance, groove depth, offset and ring section, px
  aP: 430, aG: 446, // the axes of the pilot and of the groove
  rows: [187, 207, 227, 247, 267],
  chart: { x: 620, k: 1150, y: [314, 336, 358, 380], h: 15 }, // the nominal squeeze, px per mm, and the bars
};
const O = LOOP, { chart: C } = O;
const stackOf = (runout: number, f = 1) => {
  const about = ([lo, hi]: number[], q: number) => { const m = (lo + hi) / 2, h = ((hi - lo) / 2) * q; return { lo: m - h, hi: m + h }; };
  const rows: Contributor[] = [
    { name: 'ring', sens: 1, ...about(O.ring, 1) }, { name: 'root', sens: 0.5, ...about(O.root, f) }, { name: 'runout', sens: -1, ...about([-runout / 2, runout / 2], f) },
    { name: 'pilot', sens: 0.5, ...about(O.pilot, f) }, { name: 'bore', sens: -1, ...about(O.bore, f) },
  ];
  return linearStack(rows);
};
/** The stack as drawn, with the four machined tolerances halved, and with the general runout. */
export const lpBase = stackOf(O.runout), lpHalf = stackOf(O.runout, 0.5), lpGen = stackOf(O.general);
const mean = (v: number[]) => (v[0] + v[1]) / 2;
/** The nominal squeeze with the plug in the middle of the bore: both glands are equal. */
export const lpMid = mean(O.ring) - (mean(O.bore) - mean(O.root)) / 2;
/** The gland that closes the loop, nominal. */
export const lpGland = mean(O.bore) - mean(O.pilot) / 2 - mean(O.root) / 2;
export const lpX = (s: number) => C.x - (lpBase.nominal - s) * C.k;
/** Decimals without the binary error of a value such as 0.9885. */
export const fx = (v: number, n = 3) => (Math.round(v * 10 ** n + 1e-6) / 10 ** n).toFixed(n);

// the section: the open side is on the left
const RL = O.L + O.c + O.depth + O.e, RR = O.R - O.depth + O.e, PL = O.L + O.c, mid = (O.g0 + O.g1) / 2;
export const lpAt = { RL, RR, PL, mid };
const wave = (x: number): Pt[] => span(O.y0, O.y1, 24).map((y) => [x + 5 * Math.sin(((y - O.y0) / (O.y1 - O.y0)) * 2 * Math.PI), y]);
export const lpPlug = {
  left: path([...wave(O.brk), [PL + 7, O.y1], [PL, O.y1 - 6], [PL, O.g1], [RL, O.g1], [RL, O.g0], [PL, O.g0], [PL, O.y0]]),
  right: path([...wave(O.brk + 11), [O.R - 7, O.y1], [O.R, O.y1 - 6], [O.R, O.g1], [RR, O.g1], [RR, O.g0], [O.R, O.g0], [O.R, O.y0]]),
};
export const lpWalls = {
  left: path([[16, O.y0], [O.L - 5, O.y0], [O.L, O.y0 + 5], [O.L, O.y1], [16, O.y1]]),
  right: path([[844, O.y0], [O.R + 5, O.y0], [O.R, O.y0 + 5], [O.R, O.y1], [844, O.y1]]),
};

/** The walk: each arrow, from where to where, and when (parts of step 2). */
export const LP_WALK = [
  { k: 'gland', x0: O.L, x1: RL, a: 0.03, b: 0.13 }, { k: 'root', x0: RL, x1: O.aG, a: 0.18, b: 0.38 }, { k: 'runout', x0: O.aG, x1: O.aP, a: 0.43, b: 0.5 },
  { k: 'pilot', x0: O.aP, x1: O.R, a: 0.55, b: 0.72 }, { k: 'bore', x0: O.R, x1: O.L, a: 0.77, b: 0.95 },
];
const ORDER = ['ring', 'root', 'runout', 'pilot', 'bore'];
const part = (s: ReturnType<typeof stackOf>, n: string) => s.rows.find((r) => r.name === n)!;

const STAT = ['Push the plug: the open side has the least squeeze', 'Walk from wall to wall, one arrow for each size', 'Now give each arrow its tolerance', 'One missing runout fails a good stack'];
const HALF = 'Half the machined tolerances: little change';

export function loop(pr: number[]): State {
  const [u1 = 1, u2 = 1, u3 = 1, u4 = 1] = pr;
  const k = u4 > 0 ? 3 : u3 > 0 ? 2 : u2 > 0 ? 1 : 0;
  const push = ease(seg(u1, 0.2, 0.8)), dx = -(O.c / 2) * (1 - push);
  const hL = RL + dx - O.L, hR = O.R - (RR + dx);
  const w = (i: number) => ease(seg(u2, LP_WALK[i].a, LP_WALK[i].b));
  const arrow = (i: number) => ({ d: `M${LP_WALK[i].x0},${O.rows[i]} H${r2(lerp(LP_WALK[i].x0, LP_WALK[i].x1, w(i)))}`, opacity: r2(seg(w(i), 0.02, 0.35)) });
  // the dot goes along the arrow, and then down to the next one
  let i = LP_WALK.findIndex((q) => u2 < q.b);
  if (i < 0) i = 4;
  const from = i ? O.rows[i - 1] : O.rows[0], down = i ? ease(seg(u2, LP_WALK[i - 1].b, LP_WALK[i].a)) : 1;
  const done = LP_WALK.filter((q) => u2 >= q.b).length;
  const label = (n: number) => ({ opacity: r2(seg(u2, LP_WALK[n].b - 0.02, LP_WALK[n].b + 0.04)) });

  // step 3: each tolerance adds to the worst case, in the order of the walk
  const t3 = ORDER.map((_, n) => ease(seg(u3, 0.03 + 0.11 * n, 0.12 + 0.11 * n)));
  const chart = (s: ReturnType<typeof stackOf>, g: number[]) => {
    let x = C.x;
    return ORDER.map((n, j) => { const v = part(s, n).wcPart * C.k * g[j]; x -= v; return { x: r2(x), width: r2(Math.max(0, v - 1)) }; });
  };
  const wc = chart(lpBase, t3), wcNow = lpBase.nominal - ORDER.reduce((a, n, j) => a + part(lpBase, n).wcPart * t3[j], 0);
  const rs = ease(seg(u3, 0.66, 0.9));
  const share = (s: ReturnType<typeof stackOf>, g = 1) => {
    const full = s.rss * C.k * g, r = part(s, 'ring').varShare * full;
    return [{ x: r2(C.x - r), width: r2(Math.max(0, r - 1)) }, { x: r2(C.x - full), width: r2(Math.max(0, full - r - 1)) }];
  };
  // step 4: halve the four machined tolerances, then use the general runout
  const hv = ease(seg(u4, 0.1, 0.3)), halves = u4 > 0.08 && u4 < 0.42;
  const half = stackOf(O.runout, 1 - 0.5 * hv);
  const gn = ease(seg(u4, 0.54, 0.82)), run = lerp(O.runout, O.general, gn);
  const gen = stackOf(run), wg = chart(gen, [1, 1, 1, 1, 1]);
  const h3 = share(half), h2 = share(lpBase, rs);
  const hot = u4 >= 0.42;
  // the tolerance of an arrow: a diameter counts by its half
  const tol = (n: string) => { return `± ${fx(part(hot ? gen : halves ? half : lpBase, n).wcPart, 4)}`; };
  const now = lerp(lpMid, lpBase.nominal, push);
  const row = (o: { x: number; width: number }) => ({ x: o.x, width: o.width });
  return {
    stat: { text: k === 3 && !hot ? HALF : STAT[k] },
    rd: {
      text: k === 0 ? `nominal squeeze ${fx(now)} mm`
        : k === 1 ? (done < 5 ? `arrow ${Math.min(5, done + 1)} of 5` : `the loop is closed: ${fx(lpBase.nominal)} mm`)
        : k === 2 ? (u3 < 0.66 ? `worst case ${fx(wcNow)} mm, minimum ${O.need}` : `RSS ${fx(lpBase.nominal - lpBase.rss * rs)} mm, minimum ${O.need}`)
        : !hot ? `four tolerances halved: RSS ${fx(half.rssMin)} mm` : `runout ${fx(run, 2)}: worst case ${fx(gen.wcMin)} mm`,
    },
    plug: { transform: `translate(${r2(dx)} 0)` },
    orL: { d: oRing(O.L + hL / 2, mid, O.d, hL, 'horizontal') }, orR: { d: oRing(O.R - hR / 2, mid, O.d, hR, 'horizontal') },
    push: { opacity: r2(seg(u1, 0.05, 0.2) * (1 - seg(u2, 0, 0.1))) },
    touch: { opacity: r2(seg(u1, 0.8, 0.92)) },
    axes: { opacity: r2(seg(u2, 0, 0.12)) },
    aGl: arrow(0), aRo: arrow(1), aRu: arrow(2), aPi: arrow(3), aBo: arrow(4),
    dot: { cx: r2(down < 1 ? LP_WALK[i].x0 : lerp(LP_WALK[i].x0, LP_WALK[i].x1, w(i))), cy: r2(lerp(from, O.rows[i], down)), opacity: r2(seg(u2, 0, 0.03) * (1 - seg(u3, 0, 0.1))) },
    nGl: { ...label(0), text: u2 < 0.96 ? 'gland: not known yet' : `gland = ${fx(lpGland, 4)}` },
    nRo: label(1), nRu: label(2), nPi: label(3), nBo: label(4),
    sum: { opacity: r2(seg(u2, 0.94, 1)) },
    tO: { opacity: r2(t3[0]) },
    tRo: { opacity: r2(t3[1]), text: tol('root') },
    tRu: { opacity: r2(t3[2]), text: tol('runout'), fill: hot ? 'var(--rd-accent)' : 'var(--rd-warn)' },
    tPi: { opacity: r2(t3[3]), text: tol('pilot') }, tBo: { opacity: r2(t3[4]), text: tol('bore') },
    nom: { transform: `translate(${r2(lpX(now))} 0)` }, nomt: { text: `nominal ${fx(now)}` },
    chart: { opacity: r2(seg(u2, 0.95, 1)) },
    w0: row(wc[0]), w1: row(wc[1]), w2: row(wc[2]), w3: row(wc[3]), w4: row(wc[4]),
    wl: { opacity: r2(seg(u3, 0.55, 0.63)) },
    r0: row(h2[0]), r1: row(h2[1]), rl: { opacity: r2(seg(u3, 0.84, 0.92)) },
    row3: { opacity: r2(seg(u4, 0, 0.08)) }, h0: row(h3[0]), h1: row(h3[1]), hl: { opacity: r2(seg(u4, 0.28, 0.34)) },
    row4: { opacity: r2(seg(u4, 0.44, 0.52)) }, g0: row(wg[0]), g1: row(wg[1]), g2: row(wg[2]), g3: row(wg[3]), g4: row(wg[4]), gl: { opacity: r2(seg(u4, 0.8, 0.88)) },
    fcf: { opacity: r2(seg(u4, 0.88, 0.98)) },
  };
}
