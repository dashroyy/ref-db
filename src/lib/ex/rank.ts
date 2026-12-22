// Rank reversal in a weighted trade study (materials/trade-study): the scores are scaled from the worst to the best
// option, so a new option stretches the scales, and two options that did not change swap places. The matrix is the
// worked example of the page, for this example only. The scale ends move; the scores and totals follow from them with the
// min-max rule of src/lib/trade.ts (the test compares the two).
import { ease, lerp, r2, seg, type State } from '../explainer.ts';
import { ranking, scoreMatrix, totals, type Criterion } from '../trade.ts';

export const RANK = {
  ms: [5200, 6400, 5200, 6000],
  names: ['D6AC', 'maraging 250', 'Ti-6Al-4V ELI', 'carbon/epoxy', '4130'],
  // the last value of each criterion is the option that is added
  crit: [
    { name: 'mass index', dir: 'max', weight: 30, values: [185, 211, 187, 350, 130] },
    { name: 'damage tolerance', dir: 'max', weight: 25, values: [2, 3, 5, 2, 4] },
    { name: 'relative cost', dir: 'min', weight: 20, values: [1, 3, 4, 3.5, 0.8] },
    { name: 'heritage', dir: 'max', weight: 15, values: [5, 4, 3, 4, 5] },
    { name: 'supply risk', dir: 'min', weight: 10, values: [2, 4, 4, 3, 1] },
  ] as Criterion[],
  ruler: { x0: 176, x1: 432, y0: 98, dy: 54, h: 14 },
  bar: { x: 604, w: 196, max: 65, y0: 74, dy: 55 },
};
const K = RANK, R = K.ruler, B = K.bar;
const W = K.crit.map((c) => c.weight);
const four = K.crit.map((c) => ({ ...c, values: c.values.slice(0, 4) }));
/** Totals with four options and with five. */
export const rkT4 = totals(scoreMatrix(four), W);
export const rkT5 = totals(scoreMatrix(K.crit), W);
/** The place of each option in the list: with four options (4130 waits below them) and with five. */
const place = (t: number[]) => { const r = ranking(t); return K.names.map((_, i) => (r.includes(i) ? r.indexOf(i) : r.length)); };
export const rkP4 = place(rkT4), rkP5 = place(rkT5);

const ends = (c: Criterion, n: number) => {
  const v = c.values.slice(0, n), lo = Math.min(...v), hi = Math.max(...v);
  return c.dir === 'max' ? [lo, hi] : [hi, lo]; // worst, best
};
/** The worst and the best value of the scale of criterion k; g = 0 with four options, 1 with five. */
export const rkEnds = (k: number, g: number) => {
  const a = ends(K.crit[k], 4), b = ends(K.crit[k], 5);
  return [lerp(a[0], b[0], g), lerp(a[1], b[1], g)];
};
export const rkScore = (k: number, i: number, g: number) => {
  const [w, b] = rkEnds(k, g);
  return (K.crit[k].values[i] - w) / (b - w);
};
/** The place of a raw value on the drawing. It never changes. */
export const rkX = (k: number, v: number) => {
  const [w, b] = ends(K.crit[k], 5);
  return R.x0 + ((R.x1 - R.x0) * (v - w)) / (b - w);
};
export const rkY = (k: number) => R.y0 + R.dy * k;
export const rkDiamond = (x: number, y: number, s: number) => `M${r2(x - s)},${r2(y)} L${r2(x)},${r2(y - s)} L${r2(x + s)},${r2(y)} L${r2(x)},${r2(y + s)} Z`;
const rect = (a: number, b: number, y: number, h = R.h) => `M${r2(a)},${r2(y - h / 2)} H${r2(b)} V${r2(y + h / 2)} H${r2(a)} Z`;
/** The parts of the scales that only 4130 needs. */
export const rkAdded = K.crit.map((_, k) => {
  const [w4, b4] = rkEnds(k, 0).map((v) => rkX(k, v)), [w5, b5] = rkEnds(k, 1).map((v) => rkX(k, v));
  return w5 < w4 ? [w5, w4] : b5 > b4 ? [b4, b5] : null;
});

// the time of each criterion in step 2: 4130 arrives, then the scale stretches
const T2: [number, number][] = [[0.04, 0.4], [0.4, 0.48], [0.48, 0.7], [0.7, 0.76], [0.76, 0.98]];
const STAT = ['Each scale runs from the worst option to the best', 'One new option stretches three of the five scales', 'D6AC and carbon/epoxy change places', 'Screen first, then score the options that remain'];
const sign = (v: number) => `${v < -0.05 ? '−' : '+'}${Math.abs(v).toFixed(1)}`;

export function rank(pr: number[]): State {
  const [u1 = 1, u2 = 1, u3 = 1, u4 = 1] = pr;
  const k = u4 > 0 ? 3 : u3 > 0 ? 2 : u2 > 0 ? 1 : 0;
  const back = ease(seg(u4, 0.46, 0.68)); // the scales return
  const gone = ease(seg(u4, 0, 0.18));
  const grow = K.crit.map((_, c) => ease(seg(u1, 0.04 + 0.18 * c, 0.2 + 0.18 * c)));
  const arrive = T2.map(([a, b]) => ease(seg(u2, a, a + 0.4 * (b - a))));
  const g = T2.map(([a, b]) => ease(seg(u2, a + 0.4 * (b - a), b)) * (1 - back));

  // points = weight × score, and the totals
  const pts = (i: number) => K.crit.map((_, c) => W[c] * rkScore(c, i, i < 4 ? g[c] : 1) * (i < 4 ? grow[c] : ease(seg(u2, T2[c][0], T2[c][1]))));
  const P = K.names.map((_, i) => pts(i));
  const tot = P.map((p) => p.reduce((a, b) => a + b, 0));

  // the rulers
  const E = K.crit.map((_, c) => { const [w, b] = rkEnds(c, g[c]).map((v) => rkX(c, v)); return [w, lerp(w, b, grow[c])]; });
  const ticks = E.map(([a, b], c) => Array.from({ length: 11 }, (_, i) => `M${r2(lerp(a, b, i / 10))},${rkY(c) + R.h / 2} v${i % 5 ? -4 : -7}`).join(' ')).join(' ');
  const added = rkAdded.map((q, c) => {
    if (!q || g[c] <= 0) return '';
    const [a, b] = q, d = (b - a) * g[c];
    return c === 0 ? rect(b - d, b, rkY(c)) : rect(a, a + d, rkY(c));
  }).join(' ');
  const dia = K.crit.map((cr, c) => (arrive[c] > 0 && gone < 1 ? rkDiamond(rkX(c, cr.values[4]), rkY(c), 6 * arrive[c] * (1 - gone)) : '')).join(' ');
  // the end labels make room for the diamond of 4130
  const one = (c: number) => ({ x: r2(E[c][1] + (c && rkAdded[c] ? 4 + 7 * g[c] : 11)), opacity: r2(seg(grow[c], 0.6, 1)) });

  // the list. Step 3: D6AC passes carbon/epoxy, then 4130 goes to the top. Step 4: 4130 leaves, then the first order returns.
  const sw = ease(seg(u3, 0.04, 0.34)), up = ease(seg(u3, 0.38, 0.97));
  const down = ease(seg(u4, 0.12, 0.46)), sw4 = ease(seg(u4, 0.68, 0.86));
  const out = up * (1 - down), chg = sw * (1 - sw4);
  const at = K.names.map((_, i) => (i === 4 ? lerp(4, 0, out) : lerp(rkP4[i], rkP5[i] - 1, chg) + out));
  // the row that is passed fades while the other one is over it
  const over = (i: number, j: number) => ease(seg(Math.abs(at[i] - at[j]), 0.68, 0.97));
  const row = (i: number) => ({
    transform: `translate(0 ${r2(B.y0 + B.dy * at[i])})`,
    opacity: r2(i === 4 ? seg(u2, 0, 0.08) : over(i, 4) * (i === 3 ? over(3, 0) : 1)),
  });
  const w = (v: number) => r2((B.w * v) / B.max);
  const ghost = seg(u4, 0.86, 1);
  // the value stands clear of the mark of the total with 4130
  const val = (i: number) => ({ x: r2(B.x + lerp(w(tot[i]), i % 3 ? w(tot[i]) : Math.max(w(tot[i]), w(rkT5[i])), ease(seg(u4, 0.8, 0.86))) + 7), text: tot[i].toFixed(1) });
  const p1 = (c: number, i: number) => ({ text: P[i][c].toFixed(1) });
  return {
    stat: { text: STAT[k] },
    rd: {
      text: k === 0 ? `carbon/epoxy ${tot[3].toFixed(1)} · D6AC ${tot[0].toFixed(1)}`
        : k === 1 ? `D6AC ${sign(tot[0] - rkT4[0])} · carbon/epoxy ${sign(tot[3] - rkT4[3])}`
        : k === 2 ? 'no value of these two options changed'
        : u4 < 0.46 ? '4130 fails the must: it is too heavy' : u4 < 0.68 ? 'without 4130, the scales go back' : `${(rkT4[3] - rkT4[0]).toFixed(1)} points apart: test the weights next`,
    },
    rul: { d: E.map(([a, b], c) => rect(a, b, rkY(c))).join(' ') },
    add: { d: added || 'M0,0' },
    tic: { d: ticks },
    dia: { d: dia.trim() || 'M0,0', opacity: r2(1 - gone) },
    new: { opacity: r2(seg(u2, 0.04, 0.12)) },
    gho: { opacity: r2(ghost) },
    za: { x: r2(E[0][0] - 5 - 6 * g[0]) },
    oa: one(0), ob: one(1), oc: one(2), od: one(3), oe: one(4),
    pa: p1(0, 0), pb: p1(1, 0), pc: p1(2, 0), pd: p1(3, 0), pe: p1(4, 0), pt: { text: tot[0].toFixed(1) },
    qa: p1(0, 3), qb: p1(1, 3), qc: p1(2, 3), qd: p1(3, 3), qe: p1(4, 3), qt: { text: tot[3].toFixed(1) },
    ring: { opacity: r2(seg(u2, 0.4, 0.46) * (1 - seg(u4, 0.4, 0.48))) },
    ga: row(0), gb: row(1), gc: row(2), gd: row(3), ge: row(4),
    ba: { width: w(tot[0]) }, bb: { width: w(tot[1]) }, bc: { width: w(tot[2]) }, bd: { width: w(tot[3]) },
    be: { width: w(tot[4]), 'fill-opacity': r2(lerp(0.85, 0.12, gone)) },
    va: val(0), vb: val(1), vc: val(2), vd: val(3), ve: { ...val(4), opacity: r2(1 - gone) },
    must: { opacity: r2(gone) },
    gha: { opacity: r2(ghost) }, ghd: { opacity: r2(ghost) },
  };
}
