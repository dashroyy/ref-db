// Two seals in series, one of them cut (fundamentals/criticality): a leak test from inside passes, because the good outer
// ring holds the pressure; a port between the rings makes the gauge fall. The share of joints that fly with a cut ring
// that nobody found comes from sealPair() in src/lib/risk.ts, with the values of the worked example of the page.
// Schematic section. The gauge readings are for illustration only.
import { clamp01, ease, lerp, r2, seg, type State } from '../explainer.ts';
import { oRing, type Pt } from '../draw.ts';
import { sealPair } from '../risk.ts';

export const UNTEST = {
  ms: [4200, 5600, 6000, 4600],
  // the assembly defect of each ring and the share of the defects that a leak test finds (worked example of the page)
  ex: { q: 1e-4, d: 0.01, c: 0.99, beta: 0.05 },
  of: 10000, // joints
  // the section, px: outside and bore of the case, spigot surface, groove floor, cut below
  top: 148, bore: 212, spig: 218, floor: 254, low: 318,
  x0: 64, nose: 204, end: 640, lead: 26, fl0: 648, fl1: 722, port: 402,
  g1: [262, 334] as Pt, g2: [470, 542] as Pt,
  free: 52, // free diameter of the ring section
  slide: 436, // the way of the closure into the case
  slot: 9, // depth of the cut below the bore
  fall: 1.15, // how fast the gauge falls through the cut ring
  bar: { x: 236, w: 430, max: 200 },
};
const U = UNTEST;
const h1 = U.floor - U.bore;
/** Half the width of a ring at the height h. */
export const utHalf = (h: number) => h / 2 + (Math.PI * (U.free ** 2 - h * h)) / 8 / h;
/** The centre of a squeezed ring in its groove: -1 at the wall on the chamber side, +1 at the outer wall. */
export const utAt = (g: Pt, pos: number) => {
  const a = utHalf(h1);
  return lerp(g[0] + a, g[1] - a, (pos + 1) / 2);
};
/** The height of a ring with its centre at x: free outside the case, squeezed in the bore, between the two in the lead-in. */
export const utHeight = (x: number) => lerp(h1, U.free, clamp01((x - (U.end - U.lead - 14)) / (U.lead + 14)));

/** Joints, of 10 000, that have exactly one cut ring that the test did not find. The two rings are cut independently. */
export const utHidden = (port: boolean) => U.of * sealPair({ ...U.ex, port }).hidden;

const STAT = ['Two seals, and the inner ring is cut', 'The outer ring holds, so the test passes', 'A port between the rings: the gauge falls', 'Draw the port: the cut is found before flight'];
const needle = (p: number, x: number, y: number) => `rotate(${r2(-120 + 172 * p)} ${x} ${y})`;
export const UT_DIAL = { left: [38, 78] as Pt, right: [U.port, 62] as Pt };

export function untested(pr: number[]): State {
  const [u1 = 1, u2 = 1, u3 = 1, u4 = 1] = pr;
  const k = u4 > 0 ? 3 : u3 > 0 ? 2 : u2 > 0 ? 1 : 0;
  // step 1: the closure goes in, and the inner ring is cut where it enters the bore
  const S = U.slide * (1 - ease(seg(u1, 0, 0.72)));
  // step 2: the test gas comes from inside, passes the cut and pushes the outer ring to its outer wall
  const vent = 1 - ease(seg(u3, 0, 0.14));
  const in1 = ease(seg(u2, 0.05, 0.3)) * vent;
  const mid = ease(seg(u2, 0.3, 0.58)) * vent;
  // step 3: the port appears, the test gas fills the space between the rings, and then the gauge falls
  const port = ease(seg(u3, 0.12, 0.26));
  const fill = ease(seg(u3, 0.28, 0.4));
  const s = seg(u3, 0.46, 1);
  const pPort = fill * Math.exp(-U.fall * s);
  const pos1 = lerp(lerp(0, 1, ease(seg(u2, 0.12, 0.3))), -1, ease(seg(u3, 0.32, 0.46)));
  const pos2 = lerp(0, 1, ease(seg(u2, 0.46, 0.62)));
  const c1 = utAt(U.g1, pos1) + S, c2 = utAt(U.g2, pos2) + S;
  const ha = utHeight(c1), hb = utHeight(c2);
  const cut = seg(c1, U.end - 18, U.end - 70);
  const gas2 = Math.max(mid, pPort);
  const b1 = ease(seg(u4, 0.05, 0.5)), b2 = ease(seg(u4, 0.5, 0.65));
  const n1 = utHidden(false) * b1, n2 = utHidden(true) * b2;
  const w = (n: number) => r2((U.bar.w * n) / U.bar.max);
  const flow1 = seg(u2, 0.28, 0.36) * (1 - seg(u2, 0.62, 0.72));
  const flow2 = seg(u3, 0.44, 0.5);
  return {
    stat: { text: k === 0 && cut < 0.5 ? 'The closure goes in, with two seals' : STAT[k] },
    rd: {
      text: k === 0 ? (cut < 0.5 ? 'the inner ring goes into the bore first' : S > 0 ? 'cut at the edge of the bore' : 'from outside, the joint looks good')
        : k === 1 ? (u2 < 0.7 ? `test from inside · gauge ${Math.round(100 * in1)}%` : 'gauge steady at 100% · nothing gets out')
        : k === 2 ? (u3 < 0.28 ? 'the same joint, with a port' : `test at the port · gauge ${Math.round(100 * pPort)}%`)
        : `hidden cuts with no port: ${n1.toFixed(0)}${b2 > 0 ? ` · with a port: ${n2.toFixed(0)}` : ''}`,
    },
    spigot: { transform: `translate(${r2(S)} 0)` },
    ring1: { d: oRing(c1, U.floor - ha / 2, U.free, ha) },
    ring2: { d: oRing(c2, U.floor - hb / 2, U.free, hb) },
    cut: { transform: `translate(${r2(c1)} ${r2(h1 - ha)})`, opacity: r2(cut) },
    cutgas: { opacity: r2(Math.max(gas2, in1 * seg(u2, 0.22, 0.3))) },
    lab1: { text: cut < 0.5 ? 'inner ring' : 'inner ring: cut', fill: cut < 0.5 ? 'var(--rd-ink)' : 'var(--rd-accent)' },
    lab2: { opacity: r2(seg(u1, 0.52, 0.62)) },
    out: { opacity: r2(seg(u1, 0.68, 0.78)) },
    lab3: { opacity: r2(seg(u1, 0.68, 0.78)) },
    gas1: { width: r2(Math.max(0, c1 - U.x0)), opacity: r2(in1) },
    gas2: { x: r2(c1), width: r2(c2 - c1), opacity: r2(gas2) },
    flowin: { 'stroke-dashoffset': r2(-190 * seg(u2, 0.28, 0.72)), opacity: r2(flow1) },
    flowout: { 'stroke-dashoffset': r2(-220 * s), opacity: r2(flow2) },
    left: { opacity: r2(ease(seg(u2, 0, 0.08)) * (1 - ease(seg(u3, 0.02, 0.14)))) },
    needle1: { transform: needle(in1, ...UT_DIAL.left) },
    pass: { opacity: r2(seg(u2, 0.72, 0.8) * (1 - seg(u3, 0, 0.04))) },
    port: { opacity: r2(port) },
    portgas: { opacity: r2(pPort) },
    needle2: { transform: needle(pPort, ...UT_DIAL.right) },
    fail: { opacity: r2(seg(u3, 0.7, 0.8)) },
    bars: { opacity: r2(seg(u4, 0, 0.1)) },
    bar1: { width: w(n1) },
    bar2: { width: w(n2) },
    val1: { x: r2(U.bar.x + w(n1) + 8), text: n1.toFixed(0) },
    val2: { x: r2(U.bar.x + w(n2) + 8), text: n2.toFixed(0), opacity: r2(b2) },
  };
}
