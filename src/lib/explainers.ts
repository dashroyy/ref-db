// The state functions of the explainer animations (Explainer.astro, src/lib/explainer.ts). Each one turns the
// progress of its stages into SVG attributes, keyed by the data-k attribute of each element. All the geometry is
// schematic. The random grain and atom positions use a fixed seed, so the server and the browser draw the same picture.

import { attrs, clamp01, ease, lerp, r2, seg, type State } from './explainer.ts';
import { decay, fromSI, gas as lkGasOf, P_ATM, toSI, viscousDiameter, viscousQ } from './leak.ts';
import { grainAt, webOf, type Grain } from './massprops.ts';
import { CLOSURE_HOLES, datumShift, patternCheck } from './datums.ts';
import { arrheniusFit, kelvin, meanKineticTemperature } from './ageing.ts';
import { gaussianFilter, makeProfile, roughnessParams } from './surface.ts';
import { normalQuantile, sampleStats, toleranceFactor } from './allowables.ts';
import { decisionRisk } from './gauging.ts';
import { richardson } from './fea.ts';
import { meopBuildUp, type MeopInputs } from './propellant.ts';
import { plasticTable, rambergOsgoodStress } from './feacards.ts';
import { EXAMPLE_FIRING, rampOvershoot, series, standFrequency, syntheticFiring } from './firing.ts';
import { areaPressureRatio, burnWithFlaws, crackMargin, criticalCrack, openingStress, mechanicalBoreStrain, type Flaw, type FlawBurn } from './grainflaws.ts';
import { transverseShrinkage, vGrooveArea } from './weld.ts';
import { bondMargin, grainEnd } from './bondline.ts';
import { radialGrowth, seatWallFor, squeezeAtPressure } from './sealing.ts';
import { halfSineResponse, shockSpectrum } from './handling.ts';
import { axialGrowth, mismatchForce, thrust, tubeStiffness } from './loadpath.ts';
import { G0, asdAt, resolveProfile, trans2 } from './vibration.ts';
import { secantLoadAt, section, secantStress, type Section } from './handcalc.ts';
import { oRing } from './draw.ts';
// the newer animations have a file of their own
import { oneburn } from './ex/oneburn.ts';
import { cartfire } from './ex/cartfire.ts';
import { chargespring } from './ex/chargespring.ts';
import { skirt } from './ex/skirt.ts';
import { geodesic } from './ex/geodesic.ts';
import { loop } from './ex/loop.ts';
import { beach } from './ex/beach.ts';
import { rank } from './ex/rank.ts';
import { thermwave } from './ex/thermwave.ts';
import { datumdof } from './ex/datumdof.ts';
import { dashpot } from './ex/dashpot.ts';
import { corner } from './ex/corner.ts';
import { index } from './ex/index.ts';
import { untested } from './ex/untested.ts';
import { burnback } from './ex/burnback.ts';

export { attrs };

const rng = (seed: number) => () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
};
const frac = (x: number) => x - Math.floor(x);
/** The stage that the progress list is in: the last stage that has started. */
export const stageOf = (p: number[]) => {
  let k = 0;
  p.forEach((u, i) => {
    if (u > 0) k = i;
  });
  return k;
};

// ---------------------------------------------------------------------------------------------------------------------
// 1. Why a cylinder splits along its length (motor/case-sizing)
// ---------------------------------------------------------------------------------------------------------------------
export const CYL = {
  ms: [2400, 2200, 2400, 2400],
  body: 'M130,95 L390,95 A70,70 0 0 1 390,235 L130,235 A70,70 0 0 1 130,95 Z',
  cy: 165,
  el: { x: 200, half: 13, hoop: 42 },
  dome: { x: 420, half: 13 },
  crack: { x: 318, len: 60, open: 8 },
  dial: { x: 650, y: 108, r: 58 },
  bar: { x: 540, w: 260 },
};

/** The pressure as a fraction of the burst pressure. Burst is when the hoop stress gets to the strength. */
export const cylPressure = ([u1 = 1, , u3 = 1]: number[]) => 0.55 * ease(u1) + 0.45 * ease(u3);

export function cylinder(p: number[]): State {
  const [, u2 = 1, u3 = 1, u4 = 1] = p;
  const { cy, el, dome, crack, dial, bar } = CYL;
  const pr = cylPressure(p);
  const h = el.hoop * pr; // the hoop arrows
  const a = h / 2; // the axial arrows, and the dome arrows in both directions
  const th = Math.PI * (1 - pr);
  const L = crack.len * ease(seg(u4, 0, 0.6));
  const o = crack.open * ease(seg(u4, 0.35, 1));
  const hit = u3 > 0.97;
  const arc = Math.PI * dial.r;
  const pct = Math.round(100 * pr);
  return {
    needle: { x2: r2(dial.x + (dial.r - 10) * Math.cos(th)), y2: r2(dial.y - (dial.r - 10) * Math.sin(th)) },
    parc: { 'stroke-dasharray': `${r2(arc * pr)} ${r2(arc)}` },
    pval: { text: `${pct} % of burst` },
    hbar: { width: r2(bar.w * pr) },
    abar: { width: r2((bar.w / 2) * pr) },
    hval: { text: `σh = ${pct} % of the strength` },
    aval: { text: `σa = ${Math.round(pct / 2)} % of the strength` },
    slim: { stroke: hit ? 'var(--rd-accent)' : 'var(--rd-muted)' },
    slab: { fill: hit ? 'var(--rd-accent)' : 'var(--rd-muted)' },
    arrows: { opacity: pr > 0.03 ? 1 : 0 },
    eh1: { y2: r2(cy - el.half - h) },
    eh2: { y2: r2(cy + el.half + h) },
    ea1: { x2: r2(el.x - el.half - a) },
    ea2: { x2: r2(el.x + el.half + a) },
    ed1: { y2: r2(cy - dome.half - a) },
    ed2: { y2: r2(cy + dome.half + a) },
    ed3: { x2: r2(dome.x - dome.half - a) },
    ed4: { x2: r2(dome.x + dome.half + a) },
    elab: { opacity: r2(seg(u2, 0, 0.6)) },
    hl: { opacity: r2(Math.sin(Math.PI * clamp01(u2))) },
    crack: {
      d: `M${r2(crack.x - L)},${cy} Q${crack.x},${r2(cy - o)} ${r2(crack.x + L)},${cy} Q${crack.x},${r2(cy + o)} ${r2(crack.x - L)},${cy} Z`,
      opacity: L > 0.5 ? 1 : 0,
    },
    clab: { opacity: r2(seg(u4, 0.55, 1)) },
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// 2. Peripheral coarse grain (materials/specification)
// ---------------------------------------------------------------------------------------------------------------------
const pcgGeometry = () => {
  const R = rng(11);
  // the coarse grains: one row of large cells from the surface (y 90) down to an irregular front
  const xs: number[] = [432];
  while (xs[xs.length - 1] < 846) xs.push(xs[xs.length - 1] + 46 + 30 * R());
  const top = xs.map((x) => r2(x + (R() - 0.5) * 10));
  const bot = xs.map((x) => r2(x + (R() - 0.5) * 24));
  const dep = xs.map(() => r2(126 + 16 * R()));
  const cells = xs.slice(0, -1).map((_, i) => {
    const mx = r2((bot[i] + bot[i + 1]) / 2);
    const my = r2((dep[i] + dep[i + 1]) / 2 + 5 * (R() - 0.3));
    return { d: `M${top[i]},90 L${top[i + 1]},90 L${bot[i + 1]},${dep[i + 1]} L${mx},${my} L${bot[i]},${dep[i]} Z`, op: r2(0.14 + 0.22 * R()), my };
  });
  const front = xs
    .map((_, i) => `${bot[i]},${dep[i]}${i < cells.length ? ` ${r2((bot[i] + bot[i + 1]) / 2)},${cells[i].my}` : ''}`)
    .join(' ');
  const deepest = Math.max(...dep, ...cells.map((c) => c.my));
  // the fine, fibrous core: rows of long, thin grains
  const fib: { x1: number; x2: number; y: number }[] = [];
  for (let y = 94; y <= 296; y += 8) {
    let x = 440 - 40 * R();
    while (x < 840) {
      const len = 26 + 40 * R();
      fib.push({ x1: r2(x), x2: r2(x + len), y });
      x += len + 6 + 8 * R();
    }
  }
  // the coarse ring on the etched slice: radial grain boundaries
  const ring = Array.from({ length: 14 }, (_, i) => r2(((i + 0.6 * R()) / 14) * 2 * Math.PI));
  return { cells, front, deepest, fib, ring };
};
const PG = pcgGeometry();

export const PCG = {
  ms: [2800, 2800, 2600, 2400],
  ...PG,
  stock: Math.ceil(PG.deepest) + 10, // the machined surface: deeper than the deepest coarse grain
};

export function pcg(p: number[]): State {
  const [u1 = 1, u2 = 1, u3 = 1, u4 = 1] = p;
  const e1 = ease(u1);
  const ramX = 46 + 54 * e1;
  const barLen = 138 * e1;
  const det = ease(seg(u1, 0.35, 0.85));
  const heat = Math.sin(Math.PI * clamp01(u2));
  const grow = ease(u2);
  const cut = ease(u3);
  const toolX = lerp(850, 430, cut);
  const fin = ease(seg(u4, 0, 0.6));
  const off = ease(seg(u2, 0, 0.2)); // the bar is cut off, and the press goes into the background
  return {
    stat: { text: ['Extrusion: the skin shears hard', 'Heat treatment: coarse grains grow in the skin', 'Machining removes the skin', 'Check the depth on a slice'][stageOf(p)] },
    press: { opacity: r2(1 - 0.75 * off), transform: `translate(${r2(-14 * off)} 0)` },
    rod: { width: r2(ramX - 20) },
    ram: { x: r2(ramX) },
    billet: { x: r2(ramX + 20), width: r2(230 - ramX) },
    pat: { patternTransform: `translate(${r2(ramX - 46)} 0)` },
    bar: { transform: `translate(${r2(barLen - 138)} 0)` },
    barlab: { opacity: r2(seg(u1, 0.5, 1)) },
    skin: { opacity: r2(1 - cut) },
    skinW: { opacity: r2(0.9 * e1 * (1 - grow)) },
    skinP: { opacity: r2(0.9 * grow) },
    barfin: { opacity: r2(cut) },
    furn: { opacity: r2(0.3 * heat) },
    furnlab: { opacity: r2(heat) },
    det: { opacity: r2(det) },
    reveal: { height: r2((PCG.deepest - 86) * grow) },
    shear: { opacity: r2(1 - ease(seg(u2, 0.25, 0.9))) },
    shearlab: { opacity: r2(det * (1 - ease(seg(u2, 0, 0.45)))) },
    pcglab: { opacity: r2(ease(seg(u2, 0.5, 1)) * (1 - ease(seg(u3, 0, 0.3)))) },
    dheat: { opacity: r2(0.16 * heat) },
    cutR: { x: r2(toolX), width: r2(Math.max(0, 840 - toolX)) },
    newS: { x1: r2(Math.min(840, toolX)) },
    tool: { transform: `translate(${r2(toolX)} 0)`, opacity: u3 > 0 && u3 < 1 ? 1 : 0 },
    ghost: { opacity: r2(fin) },
    finlab: { opacity: r2(ease(seg(u4, 0.4, 1))) },
    slice: { opacity: r2(fin) },
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// 3. Hydrogen embrittlement and the bake (materials/coatings)
// ---------------------------------------------------------------------------------------------------------------------
// A plated bolt with its head at the left. The notch is the thread root at the face of the nut: the first loaded thread.
// x0 and x1: the shank, from the face of the head to the end. top and bot: the root line. skin: the surface. nut: its face.
const HB_BAR = { x0: 100, x1: 350, cy: 160, d: 76, skin: 38, top: 131, bot: 189, cx: 275, tip: 131, xt: 200, pitch: 15, nut: 271 };
const hbCrack = [
  [0, 131],
  [5, 143],
  [-3, 155],
  [4, 167],
  [-2, 179],
  [0, 189],
] as const;
/** The thread between the roots a and b, on the top (s = -1) or the bottom (s = 1) of the bolt. */
const hbThread = (a: number, b: number, s: 1 | -1): string[] => {
  const { cy, skin, xt, pitch, bot } = HB_BAR, pts: string[] = [];
  for (let k = a; k <= b; k++) {
    pts.push(`${xt + k * pitch},${cy + s * (bot - cy)}`);
    if (k < b) pts.push(`${xt + (k + 0.5) * pitch},${cy + s * skin}`);
  }
  return pts;
};
/** The head and the shank, from the top end of the shank around the head to the bottom end. */
const hbHead = (): string[] => {
  const { x0, cy, d, skin, xt } = HB_BAR, h = 0.85 * d, c = 0.14 * d, x = x0 - 50;
  return [[xt, -skin], [x0, -skin], [x0, -h], [x + c, -h], [x, -h + 2 * c], [x, h - 2 * c], [x + c, h], [x0, h], [x0, skin], [xt, skin]].map(([px, dy]) => `${r2(px)},${r2(cy + dy)}`);
};
const hbAtoms = () => {
  const R = rng(5);
  const { x0, x1, top, bot, cx, cy, skin } = HB_BAR;
  return Array.from({ length: 28 }, (_, i) => {
    const up = i % 5 < 3; // three of five atoms come in at the top face
    const x = x0 + 12 + (x1 - x0 - 24) * R();
    const d = 6 + 20 * R();
    const p0 = { x, y: up ? cy - skin - 6 - 12 * R() : cy + skin + 6 + 12 * R() };
    const p1 = { x: x + (R() - 0.5) * 10, y: up ? top + d : bot - d };
    const th = Math.PI * (0.12 + 0.76 * R());
    const rr = 5 + 16 * R();
    const p3 = { x: cx + rr * Math.cos(th), y: HB_BAR.tip + 2 + rr * Math.sin(th) };
    return { p0, p1, out: up ? -42 : 42, p3, ph: R(), stays: i < 3 };
  });
};
const HB_ATOMS = hbAtoms();
const hbLen = hbCrack.slice(1).reduce((s, [x, y], i) => s + Math.hypot(x - hbCrack[i][0], y - hbCrack[i][1]), 0);

export const HBAKE = {
  ms: [3000, 2800, 2600, 2600],
  bar: HB_BAR,
  atoms: HB_ATOMS.length,
  crackLen: r2(hbLen),
  /** The outline of the intact bolt. */
  outline: () => `M${[...hbThread(0, 10, -1).reverse(), ...hbHead(), ...hbThread(0, 10, 1)].join(' L')} Z`,
  /** The two halves of the bolt that cracks, split along the crack path. */
  halves: () => {
    const crack = hbCrack.map(([dx, y]) => `${HB_BAR.cx + dx},${y}`);
    const l = [...hbThread(0, 5, -1).reverse(), ...hbHead(), ...hbThread(0, 5, 1)];
    const r = [...hbThread(5, 10, -1), ...hbThread(5, 10, 1).reverse()];
    return {
      left: `M${[...l, ...[...crack].reverse()].join(' L')} Z`,
      right: `M${[...r, ...[...crack].reverse()].join(' L')} Z`,
      leftPlate: `M${l.join(' L')}`,
      rightPlate: `M${r.join(' L')}`,
      crack: `M${crack.join(' L')}`,
    };
  },
};

const HB_TEXT = {
  a: ['hydrogen goes in', 'the hydrogen goes out', 'almost no hydrogen is left', 'Baked: no crack'],
  b: ['hydrogen goes in', 'the hydrogen stays', 'hydrogen moves to the thread root', 'Not baked: cracked, later'],
  stat: ['Plating puts hydrogen into the steel', 'The bake drives it out of bolt A', 'Tightened: a load that stays on', 'Bolt B breaks, with no added load'],
};

export function hbake(p: number[]): State {
  const [u1 = 1, u2 = 1, u3 = 1, u4 = 1] = p;
  // the result shows when the crack has grown, not when its stage starts
  const k = stageOf(p) === 3 && u4 < 0.5 ? 2 : stageOf(p);
  const B = 430;
  const { cx } = HB_BAR;
  const inn = ease(seg(u1, 0.3, 1));
  const show = seg(u1, 0, 0.25);
  const bakeOut = ease(seg(u2, 0.1, 0.9));
  const gather = ease(seg(u3, 0.35, 1));
  const grow = ease(seg(u4, 0, 0.6));
  const gap = 10 * ease(seg(u4, 0.6, 1));
  const rig = r2(ease(seg(u3, 0, 0.2)));
  const load = ease(seg(u3, 0.2, 0.35));
  const s: State = {
    stat: { text: HB_TEXT.stat[stageOf(p)] },
    rd: { text: ['in the plating bath', 'in the oven, for hours', u3 < 0.35 ? 'the nut is tightened' : 'hours later', 'hours or days later'][stageOf(p)] },
    platl: { opacity: r2(seg(u1, 0.4, 0.6) * (1 - seg(u2, 0, 0.2))) },
    rigA: { opacity: rig },
    rigB: { opacity: rig },
    nutB: { opacity: rig, transform: `translate(${r2(gap / 2)} 0)` },
    bathA: { opacity: r2(0.16 * seg(u1, 0, 0.15) * (1 - seg(u1, 0.8, 1))) },
    bathB: { opacity: r2(0.16 * seg(u1, 0, 0.15) * (1 - seg(u1, 0.8, 1))) },
    bathlab: { opacity: r2(seg(u1, 0, 0.15) * (1 - seg(u1, 0.8, 1))) },
    plateA: { 'stroke-width': r2(5 * ease(seg(u1, 0, 0.6))) },
    plateBL: { 'stroke-width': r2(5 * ease(seg(u1, 0, 0.6))) },
    plateBR: { 'stroke-width': r2(5 * ease(seg(u1, 0, 0.6))) },
    heat: { opacity: r2(0.32 * Math.sin(Math.PI * clamp01(u2))) },
    heatlab: { opacity: r2(Math.sin(Math.PI * clamp01(u2))) },
    glowA: { opacity: r2(0.55 * gather) },
    glowB: { opacity: r2(0.55 * gather) },
    // the joint pushes on the head and on the nut, until bolt B breaks
    loadA: { opacity: r2(load) },
    loadB: { opacity: r2(load * (1 - seg(u4, 0.6, 0.75))) },
    halfL: { transform: `translate(${r2(-gap / 2)} 0)` },
    halfR: { transform: `translate(${r2(gap / 2)} 0)` },
    // one fill while the part is whole, two when it has come apart (two touching fills show a seam)
    wholeB: { opacity: gap > 0.01 ? 0 : 1 },
    fillL: { opacity: gap > 0.01 ? 1 : 0 },
    fillR: { opacity: gap > 0.01 ? 1 : 0 },
    crack: {
      'stroke-dasharray': `${r2(HBAKE.crackLen * grow)} ${r2(HBAKE.crackLen + 10)}`,
      opacity: grow > 0 ? r2(1 - ease(seg(u4, 0.62, 0.8))) : 0,
    },
    statA: { text: HB_TEXT.a[k], fill: k === 3 ? 'var(--rd-ok)' : 'var(--rd-ink)' },
    statB: { text: HB_TEXT.b[k], fill: k === 3 ? 'var(--rd-accent)' : 'var(--rd-ink)' },
  };
  HB_ATOMS.forEach((a, i) => {
    // panel A: in, then out with the bake (three stay)
    let x = lerp(a.p0.x, a.p1.x, inn);
    let y = lerp(a.p0.y, a.p1.y, inn);
    let op = show;
    if (!a.stays) {
      y += a.out * bakeOut;
      op *= 1 - ease(seg(u2, 0.35, 0.9));
    }
    s[`ha${i}`] = { cx: r2(x), cy: r2(y), opacity: r2(op) };
    // panel B: in, about in place while it waits, then to the notch root under load
    const j = 2.2 * Math.sin(Math.PI * clamp01(u2));
    x = lerp(a.p0.x, a.p1.x, inn) + j * Math.sin(2 * Math.PI * (3 * u2 + a.ph));
    y = lerp(a.p0.y, a.p1.y, inn) + j * Math.cos(2 * Math.PI * (3 * u2 + a.ph));
    x = lerp(x, a.p3.x, gather);
    y = lerp(y, a.p3.y, gather);
    x += (x < cx ? -1 : 1) * (gap / 2);
    s[`hb${i}`] = { cx: r2(x + B), cy: r2(y), opacity: r2(show) };
  });
  return s;
}

// ---------------------------------------------------------------------------------------------------------------------
// 4. Leak before break, or burst (verify/leak-before-break)
// ---------------------------------------------------------------------------------------------------------------------
// The face of the crack: the wall is 100 units thick (y 120 outside to 220 inside). The crack grows by a Paris law
// with m = 3, so at a constant rate of cycles the growth rate increases with the depth.
const LB_A0 = 12;
const LB_K = Math.sqrt(100 / LB_A0) - 1;
/** The crack depth (0 to 100) after the fraction tau of the cycles to breakthrough. */
export const lbDepth = (tau: number) => 100 / (Math.sqrt(100 / LB_A0) - LB_K * tau) ** 2;
/** The half-length of the crack: it becomes more semicircular as it grows, and longer near the back face. */
export const lbHalf = (a: number) => 26 + 0.8 * (a - LB_A0) + 40 * Math.max(0, (a - 70) / 30) ** 2;
const LB_CRIT = 55; // the critical depth in the low-toughness wall
/** The fraction of the cycles at which the crack in the low-toughness wall gets to its critical size. */
export const LB_TAU_B = (Math.sqrt(100 / LB_A0) - Math.sqrt(100 / LB_CRIT)) / LB_K;
const LB_N = 2000;
const LB_MARKS = [0.15, 0.3, 0.45, 0.6, 0.75, 0.9];

/** A crack shape on the inner surface (y 220): depth a, half-length c, and a flat top of half-length cOut. */
export const lbShape = (cx: number, a: number, c: number, cOut = 0) => {
  const k = 0.5523;
  const y = 220 - a;
  return (
    `M${r2(cx - c)},220 C${r2(cx - c)},${r2(220 - k * a)} ${r2(cx - cOut - k * (c - cOut))},${r2(y)} ${r2(cx - cOut)},${r2(y)} ` +
    `L${r2(cx + cOut)},${r2(y)} C${r2(cx + cOut + k * (c - cOut))},${r2(y)} ${r2(cx + c)},${r2(220 - k * a)} ${r2(cx + c)},220 Z`
  );
};

export const LBB = {
  ms: [1800, 3800, 2800, 2800],
  cxA: 225,
  cxB: 645,
  crit: { a: LB_CRIT, c: r2(lbHalf(LB_CRIT)) },
  marks: LB_MARKS.map((tau) => ({ tau, a: r2(lbDepth(tau)), c: r2(lbHalf(lbDepth(tau))) })),
  through: r2(0.75 * lbHalf(100)),
  critLen: 150,
  puffs: [
    { dx: -10, ph: 0, r: 5 },
    { dx: 8, ph: 0.25, r: 6.5 },
    { dx: -2, ph: 0.5, r: 4.5 },
    { dx: 12, ph: 0.75, r: 5.5 },
  ],
};

export function lbb(p: number[]): State {
  const [u1 = 1, u2 = 1, u3 = 1, u4 = 1] = p;
  const { cxA, cxB } = LBB;
  const flaw = ease(u1);
  const tau = LB_TAU_B * u2 + (1 - LB_TAU_B) * u3; // panel A
  const tauB = LB_TAU_B * u2; // panel B, until it bursts
  const aA = u2 > 0 ? lbDepth(tau) : LB_A0 * flaw;
  const cA = u2 > 0 ? lbHalf(aA) : lbHalf(LB_A0) * flaw;
  const cOut = LBB.through * ease(seg(u4, 0, 0.35));
  const ff = ease(seg(u3, 0, 0.35)); // fast fracture in panel B
  const aB0 = u2 > 0 ? lbDepth(tauB) : LB_A0 * flaw;
  const cB0 = u2 > 0 ? lbHalf(aB0) : lbHalf(LB_A0) * flaw;
  const aB = lerp(aB0, 170, ff);
  const cB = lerp(cB0, 240, ff);
  const presA = 1 - 0.85 * ease(seg(u4, 0.25, 1));
  const presB = 1 - ease(seg(u3, 0.05, 0.2));
  const s: State = {
    stat: { text: ['The same small flaw in two walls', 'Each cycle grows it', 'B: critical below the surface', 'A: through the wall, and stable'][stageOf(p)] },
    loc: { opacity: r2(1 - seg(u3, 0.6, 0.95)) },
    crackA: { d: lbShape(cxA, Math.min(aA, 100), cA, cOut), opacity: flaw > 0.01 ? 1 : 0 },
    crackB: { d: lbShape(cxB, Math.min(aB0, 100), cB0), opacity: flaw > 0.01 ? 1 : 0 },
    ffB: { d: lbShape(cxB, aB, cB), opacity: ff > 0 ? 1 : 0 },
    flawlab: { opacity: r2(seg(u1, 0.4, 1) * (1 - seg(u2, 0, 0.2))) },
    critB: { opacity: r2(1 - seg(u3, 0, 0.2)) },
    burst: { opacity: r2(seg(u3, 0.2, 0.5)) },
    leak: { opacity: r2(seg(u4, 0.3, 0.7)) },
    bracket: { opacity: r2(seg(u4, 0.4, 0.8)) },
    presA: { width: r2(120 * presA) },
    presB: { width: r2(120 * presB) },
    nA: { text: `${Math.round(LB_N * tau)} cycles` },
    nB: { text: `${Math.round(LB_N * tauB)} cycles` },
  };
  LB_MARKS.forEach((m, i) => {
    s[`mA${i}`] = { opacity: tau >= m ? 0.6 : 0 };
    s[`mB${i}`] = { opacity: tauB >= m ? 0.6 : 0 };
  });
  LBB.puffs.forEach((f, i) => {
    const z = frac(1.6 * u4 + f.ph);
    s[`puff${i}`] = { cy: r2(116 - 54 * z), opacity: r2(seg(u4, 0.3, 0.45) * (1 - z) * 0.8) };
  });
  return s;
}

// ---------------------------------------------------------------------------------------------------------------------
// 5. Preload and the joint diagram (joints/bolted-joints)
// ---------------------------------------------------------------------------------------------------------------------
// Forces in units of the preload Fi. The load factor and the loads are for this example only.
const BJ_PHI = 0.2;
const BJ_P1 = 0.8; // the working load
const BJ_POVER = 1.5; // the overload, above the separation load
/** The bolt force and the clamp force at a preload s (0 to 1 of Fi) and an external load P. */
export const boltForces = (s: number, P: number, phi = BJ_PHI) => {
  const sep = s / (1 - phi);
  return P < sep ? { fb: s + phi * P, fc: s - (1 - phi) * P, open: false } : { fb: P, fc: 0, open: true };
};
const BJ_D = { ox: 480, oy: 312, sx: 200, sy: 140 }; // the joint diagram: origin, px per bolt stretch at Fi, px per Fi
export const BOLT = {
  ms: [2400, 2400, 3200, 2800],
  phi: BJ_PHI,
  p1: BJ_P1,
  pover: BJ_POVER,
  psep: 1 / (1 - BJ_PHI),
  // the bolt in the section, px: its diameter, where the thread starts, and its end
  d: 40,
  thread: 172,
  end: 244,
  diagram: BJ_D,
  /** The width of a force bar (the track is 300 px for 1.6 Fi). */
  barW: (f: number) => r2((300 * f) / 1.6),
};
/** The external load and the preload at each moment. */
export const boltLoad = ([u1 = 1, u2 = 1, u3 = 1, u4 = 1]: number[]) => {
  const s = ease(u1);
  let P = 0;
  if (u4 > 0) P = lerp(BJ_P1, BJ_POVER, ease(u4));
  else if (u3 > 0) P = (BJ_P1 * (1 + Math.cos(4 * Math.PI * u3))) / 2;
  else P = BJ_P1 * ease(u2);
  return { s, P };
};
const BJ_TEXT = ['Tightening', 'Working load', 'Load cycles', 'Joint open'];

export function bolt(p: number[]): State {
  const [, , u3 = 1, u4 = 1] = p;
  const { s, P } = boltLoad(p);
  const { fb, fc, open } = boltForces(s, P);
  const { ox, oy, sx, sy } = BJ_D;
  const k = stageOf(p);
  // the gap in the section, exaggerated
  const g = open ? Math.min(8, (8 * (P - s / (1 - BJ_PHI))) / (BJ_POVER - 1 / (1 - BJ_PHI))) : 0;
  const lp = (36 * P) / BJ_POVER;
  // the diagram: the preload point A and the zero point B of the clamped parts, scaled by the preload while tightening
  const xA = ox + sx * s;
  const yA = oy - sy * s;
  const xB = ox + sx * s * (1 + BJ_PHI / (1 - BJ_PHI));
  const x = ox + sx * fb; // the bolt stretch is proportional to the bolt force
  const yb = oy - sy * fb;
  const yc = oy - sy * fc;
  const range = seg(u3, 0, 0.3);
  return {
    top: { transform: `translate(0 ${r2(-g / 2)})` },
    bot: { transform: `translate(0 ${r2(g / 2)})` },
    shankBase: { y: r2(120 - g / 2), height: r2(BOLT.thread - 120 + g) },
    shank: { y: r2(120 - g / 2), height: r2(BOLT.thread - 120 + g), 'fill-opacity': r2(0.1 + (0.75 * fb) / 1.6) },
    thr: { 'fill-opacity': r2(0.1 + (0.75 * fb) / 1.6) },
    cmpLab: { y: r2(145 - g / 2), opacity: r2(seg(fc, 0, 0.3)) }, // no clamp force, no compression
    conesT: { 'fill-opacity': r2(0.68 * Math.max(0, fc)) },
    conesB: { 'fill-opacity': r2(0.68 * Math.max(0, fc)) },
    parr: { opacity: r2(seg(P, 0.03, 0.2)) },
    pa1: { y1: r2(120 - g / 2), y2: r2(120 - g / 2 - lp) },
    pa2: { y1: r2(120 - g / 2), y2: r2(120 - g / 2 - lp) },
    pa3: { y1: r2(200 + g / 2), y2: r2(200 + g / 2 + lp) },
    pa4: { y1: r2(200 + g / 2), y2: r2(200 + g / 2 + lp) },
    pt1: { y: r2(120 - g / 2 - lp + 4) },
    pt2: { y: r2(200 + g / 2 + lp + 4) },
    fbBar: { width: BOLT.barW(fb) },
    fcBar: { width: BOLT.barW(Math.max(0, fc)) },
    fbLab: { text: fb.toFixed(2) },
    fcLab: { text: Math.max(0, fc).toFixed(2) },
    stat: { text: k === 3 && !open ? 'Overload' : BJ_TEXT[k], fill: open && k === 3 ? 'var(--rd-accent)' : 'var(--rd-muted)' },
    // the diagram
    triB: { x2: r2(xA), y2: r2(yA), opacity: s > 0.01 ? 1 : 0 },
    triM: { x1: r2(xA), y1: r2(yA), x2: r2(xB), y2: oy, opacity: s > 0.01 ? 1 : 0 },
    fiLine: { x2: r2(Math.max(xA, x) + 6), y1: r2(yA), y2: r2(yA), opacity: s > 0.01 ? 1 : 0 },
    fiLab: { y: r2(yA + 4), opacity: r2(seg(s, 0.9, 1)) }, // the force is Fi only when the bolt is tight
    ext: { opacity: r2(seg(s, 0.9, 1)) },
    boltLab: { opacity: r2(seg(s, 0.9, 1)) }, // at the end of the dashed line
    partLab: { opacity: r2(seg(s, 0.7, 1)) },
    tenLab: { opacity: r2(seg(fb, 0, 0.3)) }, // no bolt force, no tension
    ptB: { cx: r2(x), cy: r2(yb), opacity: s > 0.01 ? 1 : 0 },
    ptC: { cx: r2(x), cy: r2(yc), opacity: s > 0.01 ? 1 : 0 },
    pSeg: { x1: r2(x), x2: r2(x), y1: r2(yc), y2: r2(yb), opacity: P > 0.03 ? 1 : 0 },
    pLab: { x: r2(x + 8), y: r2((yb + yc) / 2 + 4), opacity: P > 0.15 ? 1 : 0 },
    rangeB: { opacity: r2(range) },
    rangeC: { opacity: r2(range) },
    sepLab: { opacity: open && k === 3 ? 1 : 0 },
    openLab: { opacity: r2(seg(u4, 0.6, 1)) },
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// 6. O-ring squeeze, pressure and extrusion (seals/o-ring-design)
// ---------------------------------------------------------------------------------------------------------------------
/** The gamma function (Lanczos approximation), for the area of a superellipse. */
export const gamma = (z: number): number => {
  if (z < 0.5) return Math.PI / (Math.sin(Math.PI * z) * gamma(1 - z));
  const c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  const x0 = z - 1;
  let a = c[0];
  const t = x0 + 7.5;
  for (let i = 1; i < 9; i++) a += c[i] / (x0 + i);
  return Math.sqrt(2 * Math.PI) * t ** (x0 + 0.5) * Math.exp(-t) * a;
};
/** The area of one half (x >= 0) of a superellipse with semi-axes a, b and exponent n, divided by a b. */
export const kappa = (n: number) => (2 * gamma(1 + 1 / n) ** 2) / gamma(1 + 2 / n);

export const OR = {
  ms: [2400, 2600, 2600, 3200],
  r: 50, // the free section radius
  bottom: 180, // the groove bottom
  land: 106, // the top of the piston lands
  left: 130, // the groove wall on the pressure side
  wall: 260, // the wall on the low-pressure side (the back-up ring is beyond it in panel B)
  B: 440, // the offset of panel B
  cut: [0.25, 0.75], // the moments in stage 4 when the closing gap cuts a piece from ring A
};
/** The pressure (0 to 1) and the bottom of the housing at each moment. */
export const oringLoad = ([u1 = 1, u2 = 1, u3 = 1, u4 = 1]: number[]) => {
  let pr = 0;
  if (u4 > 0) pr = 0.6 + 0.4 * Math.cos(4 * Math.PI * u4);
  else if (u3 > 0) pr = 0.5 + 0.5 * ease(u3);
  else pr = 0.5 * ease(u2);
  const yb = u2 > 0 ? 100 - 5 * pr : lerp(70, 100, ease(u1));
  return { pr, yb, push: ease(u2) };
};
/** The section of the ring: a superellipse with a flatter right side when the pressure pushes it to the wall. */
export const oringShape = (yb: number, push: number) => {
  const { r, bottom, wall, left } = OR;
  const g = bottom - yb;
  const b = Math.min(r, g / 2);
  const cy = bottom - b;
  const sq = clamp01((2 * r - g) / (0.4 * r)); // 1 at a squeeze of 20%
  const nL = 2 + 0.6 * sq;
  const nR = nL + 1.4 * push;
  const area = Math.PI * r * r;
  const aSym = area / (b * 2 * kappa(nL));
  const aR = lerp(aSym, 0.9 * aSym, push);
  const aL = (area / b - aR * kappa(nR)) / kappa(nL);
  const cx = lerp((left + wall) / 2, wall - aR, push);
  const pts: [number, number][] = [];
  for (let i = 0; i < 160; i++) {
    const th = (2 * Math.PI * i) / 160;
    const c = Math.cos(th);
    const s = Math.sin(th);
    const n = c >= 0 ? nR : nL;
    const a = c >= 0 ? aR : aL;
    pts.push([cx + a * Math.sign(c) * Math.abs(c) ** (2 / n), cy + b * Math.sign(s) * Math.abs(s) ** (2 / n)]);
  }
  return { pts, cx, cy, b, aL, aR, nL, nR, squeeze: Math.max(0, (2 * r - g) / (2 * r)), leftX: cx - aL };
};
/** The area of a polygon (shoelace). */
export const polyArea = (pts: [number, number][]) =>
  Math.abs(pts.reduce((s, [x, y], i) => {
    const [x2, y2] = pts[(i + 1) % pts.length];
    return s + x * y2 - x2 * y;
  }, 0)) / 2;
const ptsPath = (pts: [number, number][], dx = 0) => `M${pts.map(([x, y]) => `${r2(x + dx)},${r2(y)}`).join(' L')} Z`;

/** The pressure fluid: the clearance on the pressure side and the groove up to the ring. */
const fluid = (yb: number, sh: { pts: [number, number][]; cx: number }, dx: number) => {
  const { left, bottom, land } = OR;
  // the left contour of the ring, from the housing down to the bottom of the groove
  const side = sh.pts.filter(([x]) => x < sh.cx - 0.01).sort((a, b) => a[1] - b[1]);
  return [
    [20, yb],
    [sh.cx, yb],
    ...side,
    [sh.cx, bottom],
    [left, bottom],
    [left, land],
    [20, land],
  ]
    .map(([a, b]) => `${r2(a + dx)},${r2(b)}`)
    .join(' ');
};

export function oring(p: number[]): State {
  const [, , u3 = 1, u4 = 1] = p;
  const { pr, yb, push } = oringLoad(p);
  const sh = oringShape(yb, push);
  const { B, wall, land, cut } = OR;
  const k = stageOf(p);
  const c = land - yb; // the clearance gap
  // panel A: the rubber flows into the gap at high pressure; the closing gap cuts it twice in stage 4
  const L = u3 > 0 ? 24 * clamp01((pr - 0.55) / 0.45) : 0;
  // the rubber also fills the corner of the groove below the gap
  const tongue = L > 0.5
    ? `M${wall - 34},${r2(yb)} L${r2(wall + L - c / 2)},${r2(yb)} Q${r2(wall + L)},${r2(yb)} ${r2(wall + L)},${r2(yb + c / 2)} Q${r2(wall + L)},${land} ${r2(wall + L - c / 2)},${land} L${wall + 2},${land} Q${wall},${land} ${wall},${land + 2} L${wall},${r2(land + 18 * Math.min(1, L / 8))} L${wall - 34},${r2(land + 18 * Math.min(1, L / 8))} Z`
    : 'M0,0 Z';
  const cuts = cut.filter((m) => u4 >= m).length;
  const sqStress = 0.4 * (sh.squeeze / 0.2);
  const contact = sqStress + pr;
  const s: State = {
    hsgA: { height: r2(yb - 40) },
    hsgB: { height: r2(yb - 40) },
    ringA: { d: ptsPath(sh.pts) },
    rimA: { d: ptsPath(sh.pts) + (L > 0.5 ? ` ${tongue}` : '') },
    ringB: { d: ptsPath(sh.pts, B) },
    tongue: { d: tongue },
    notch: {
      points: `${r2(wall - 11 * cuts)},${r2(yb)} ${r2(wall - 6 * cuts)},${r2(yb + 2.5 * cuts)} ${wall - 2},${r2(yb + 2 * cuts)} ${r2(wall + 3 * cuts)},${r2(yb + 3.5 * cuts)} ${r2(wall + 4 * cuts)},${r2(yb)}`,
      opacity: cuts ? 1 : 0,
    },
    // after the second cut: past the ring, through the notch and along the gap
    leak: { opacity: r2(ease(seg(u4, cut[1] + 0.05, 0.92))) },
    leakP: { d: `M${r2(sh.leftX + 6)},${r2(yb + 3)} L${r2(sh.cx)},${r2(yb + 1.5)} H${wall} L${wall + 12},${r2((yb + land) / 2)} H396` },
    tkA: { x1: r2(20 + (200 * pr) / 1.5), x2: r2(20 + (200 * pr) / 1.5), opacity: pr > 0.05 ? 1 : 0 },
    tkB: { x1: r2(20 + B + (200 * pr) / 1.5), x2: r2(20 + B + (200 * pr) / 1.5), opacity: pr > 0.05 ? 1 : 0 },
    bur: { y: r2(yb), height: r2(180 - yb) },
    fluidA: { points: fluid(yb, sh, 0), opacity: r2(0.45 * clamp01(pr / 0.3)) },
    fluidB: { points: fluid(yb, sh, B), opacity: r2(0.45 * clamp01(pr / 0.3)) },
    parrA: { y1: r2((yb + land) / 2), y2: r2((yb + land) / 2), opacity: pr > 0.05 ? 1 : 0 },
    parrB: { y1: r2((yb + land) / 2), y2: r2((yb + land) / 2), opacity: pr > 0.05 ? 1 : 0 },
    prA: { width: r2((200 * pr) / 1.5) },
    prB: { width: r2((200 * pr) / 1.5) },
    csA: { width: r2((200 * contact) / 1.5) },
    csB: { width: r2((200 * contact) / 1.5) },
    sqLab: { text: `squeeze ${Math.round(100 * sh.squeeze)}%`, opacity: sh.squeeze > 0.01 ? 1 : 0 },
    statA: { text: cuts ? 'Nibbled: it will leak' : (k === 2 && L > 2) || k === 3 ? 'Extruding into the gap' : '', fill: 'var(--rd-accent)' },
    statB: { text: k >= 2 ? 'Sealed' : '', fill: 'var(--rd-ok)' },
  };
  cut.forEach((m, i) => {
    // a cut piece moves out along the gap and stays there
    const v = ease(seg(u4, m, m + 0.15));
    s[`flake${i}`] = {
      cx: r2(lerp(wall + 6, 300 + 34 * i, v)),
      cy: r2((yb + land) / 2),
      ry: r2(Math.max(2, c / 2 - 1)),
      opacity: u4 >= m ? 1 : 0,
    };
  });
  return s;
}
// ---------------------------------------------------------------------------------------------------------------------
// 7. A galvanic cell at a joint, and how to stop it (materials/galvanic)
// ---------------------------------------------------------------------------------------------------------------------
const GV_MS = [2000, 3000, 3000, 2600];
/** The integral of the smoothstep from 0 to x (x from 0 to 1). */
const S1 = (x: number) => x ** 3 - x ** 4 / 2;
/** The integral of ease(seg(v, a, b)) for v from 0 to u. */
const easeInt = (u: number, a: number, b: number) => (b - a) * S1(seg(u, a, b)) + Math.max(0, u - b);
/** The corrosion current (relative) at each moment: 0 dry, 1 with a small film, 4 with four times the wet cathode. */
export const galvCurrent = ([, u2 = 1, u3 = 1, u4 = 1]: number[]) => {
  if (u4 > 0) return 4 * (1 - ease(seg(u4, 0.15, 0.55)));
  if (u3 > 0) return 1 + 3 * ease(u3);
  return ease(seg(u2, 0, 0.35));
};
/** The charge so far: the integral of the current over the time, in current x ms. */
export const galvCharge = ([, u2 = 1, u3 = 1, u4 = 1]: number[]) =>
  GV_MS[1] * easeInt(u2, 0, 0.35) + GV_MS[2] * (u3 + 3 * S1(u3)) + GV_MS[3] * 4 * (u4 - easeInt(u4, 0.15, 0.55));
const GV_QMAX = galvCharge([1, 1, 1, 1]);
export const GALV = {
  ms: GV_MS,
  qmax: GV_QMAX,
  join: 420, // the contact between the two plates
  top: 150, // the top surface of the plates
  pit: 392, // the centre of the attack on the aluminium
  electrons: 10,
  ions: 5,
  oh: 6,
};
const GV_TEXT = ['Dry: no cell', 'Wet: the cell works', 'More wet steel: more current', 'Sealed: no current'];
/** A point at the fraction f along a polyline. */
const along = (pts: [number, number][], f: number): [number, number] => {
  const lens = pts.slice(1).map(([x, y], i) => Math.hypot(x - pts[i][0], y - pts[i][1]));
  let d = f * lens.reduce((a, b) => a + b, 0);
  for (let i = 0; i < lens.length; i++) {
    if (d <= lens[i] || i === lens.length - 1) {
      const t = lens[i] ? Math.min(1, d / lens[i]) : 0;
      return [lerp(pts[i][0], pts[i + 1][0], t), lerp(pts[i][1], pts[i + 1][1], t)];
    }
    d -= lens[i];
  }
  return pts[pts.length - 1];
};

export function galv(p: number[]): State {
  const [, u2 = 1, u3 = 1, u4 = 1] = p;
  const { join, top, pit } = GALV;
  const I = galvCurrent(p);
  const Q = galvCharge(p);
  const q = Q / GV_QMAX;
  const k = stageOf(p) === 3 && u4 < 0.55 ? 2 : stageOf(p);
  const film = ease(seg(u2, 0, 0.35));
  const wl = 70 * film;
  const wr = 70 * film + 270 * ease(u3);
  const h = 16 * film;
  const seal = ease(seg(u4, 0, 0.5));
  const pw = 4 + 20 * q;
  const pd = 22 * q;
  const xc = join + Math.max(30, wr / 2);
  const path: [number, number][] = [
    [pit, top + 16],
    [pit, top + 46],
    [xc, top + 46],
    [xc, top + 16],
  ];
  const phase = Q / 1000;
  const on = r2(clamp01(2 * I));
  const s: State = {
    film: {
      d: `M${r2(join - wl)},${top} C${r2(join - wl + 14)},${r2(top - h)} ${r2(join + wr - 14)},${r2(top - h)} ${r2(join + wr)},${top} Z`,
      opacity: film > 0.01 ? 1 : 0,
    },
    pitBase: { d: `M${r2(pit - pw)},${top} A${r2(pw)},${r2(Math.max(0.1, pd))} 0 0 0 ${r2(pit + pw)},${top} Z`, opacity: q > 0.002 ? 1 : 0 },
    seal: {
      d: `M${r2(join - 86 * seal)},${top} C${r2(join - 60 * seal)},${r2(top - 34 * seal)} ${r2(join + 60 * seal)},${r2(top - 34 * seal)} ${r2(join + 86 * seal)},${top} Z`,
      opacity: seal > 0.01 ? 1 : 0,
    },
    curBar: { width: r2((220 * I) / 4) },
    lossBar: { width: r2(220 * q) },
    stat: { text: GV_TEXT[k], fill: k === 3 ? 'var(--rd-ok)' : k === 0 ? 'var(--rd-muted)' : 'var(--rd-accent)' },
    anLab: { opacity: r2(film * (1 - seal)) },
    caLab: { opacity: r2(film * (1 - seal)), x: r2(Math.min(640, Math.max(560, join + wr * 0.55))) },
    sealLab: { opacity: r2(seg(u4, 0.3, 0.6)) },
    eLab: { opacity: on },
  };
  for (let i = 0; i < GALV.electrons; i++) {
    const [x, y] = along(path, frac(phase + i / GALV.electrons));
    s[`e${i}`] = { cx: r2(x), cy: r2(y), opacity: on };
  }
  for (let j = 0; j < GALV.ions; j++) {
    const f = frac(0.7 * phase + j / GALV.ions);
    s[`ion${j}`] = { cx: r2(pit - 10 + 5 * j), cy: r2(top - 3 - 12 * f), opacity: r2(on * (1 - f) * (1 - seal)) };
  }
  for (let j = 0; j < GALV.oh; j++) {
    const f = frac(0.5 * phase + j / GALV.oh);
    s[`oh${j}`] = {
      cx: r2(join + 14 + (Math.max(56, wr) - 24) * ((j + 0.5) / GALV.oh)),
      cy: r2(top - 3 - 9 * f),
      opacity: r2(on * (1 - f)),
    };
  }
  return s;
}

// ---------------------------------------------------------------------------------------------------------------------
// 8. Bonus tolerance at MMC (drawing/gdt): the numbers of the worked example on that page
// ---------------------------------------------------------------------------------------------------------------------
const MM_PHI = Math.atan2(0.21, 0.18);
const MM_E = Math.hypot(0.18, 0.21);
export const MMC = {
  ms: [2800, 2600, 2600, 2600],
  t: 0.5,
  mmc: 11.0,
  lmc: 11.2,
  vc: 10.5,
  left: { cx: 210, cy: 182, r0: 84, k: 130 }, // clearances x 130 px/mm about a 11.0 hole drawn 84 px in radius
  right: { cx: 640, cy: 182, k: 300 }, // the position zone at 300 px/mm
};
/** The hole size, and the offset of its axis from true position (radius e at the angle phi), at each moment. */
export const mmcAt = ([u1 = 1, u2 = 1, u3 = 1, u4 = 1]: number[]) => {
  let d = MMC.mmc;
  let e = MM_E;
  let phi = MM_PHI;
  if (u4 > 0) d = lerp(11.0, 11.15, ease(u4));
  else if (u3 > 0) {
    d = lerp(11.2, 11.0, ease(u3));
    e = lerp(0.35, MM_E, ease(u3));
  } else if (u2 > 0) {
    d = lerp(11.0, 11.2, ease(u2));
    e = (d - MMC.vc) / 2;
  } else {
    e = 0.25 * ease(seg(u1, 0, 0.3));
    phi = MM_PHI + 2 * Math.PI * ease(seg(u1, 0.3, 1));
  }
  const allowed = MMC.t + (d - MMC.mmc);
  return { d, e, phi, dx: e * Math.cos(phi), dy: e * Math.sin(phi), allowed, measured: 2 * e, ok: 2 * e <= allowed + 1e-9 };
};

export function mmc(p: number[]): State {
  const { d, dx, dy, allowed, measured, ok } = mmcAt(p);
  const { left: L, right: R } = MMC;
  const hx = L.cx + L.k * dx;
  const hy = L.cy - L.k * dy;
  const ax = R.cx + R.k * dx;
  const ay = R.cy - R.k * dy;
  const col = ok ? 'var(--rd-ok)' : 'var(--rd-accent)';
  return {
    hole: { cx: r2(hx), cy: r2(hy), r: r2(L.r0 + L.k * (d / 2 - 5.5)) },
    hAxis: { transform: `translate(${r2(hx)} ${r2(hy)})` },
    pin: { fill: col },
    zone: { r: r2((R.k * allowed) / 2) },
    clV: { y1: r2(R.cy - (R.k * allowed) / 2) }, // the centre line stops at the zone, below its label
    axis: { cx: r2(ax), cy: r2(ay), fill: col },
    vec: { x2: r2(ax), y2: r2(ay) },
    holeLab: { text: `hole ⌀${d.toFixed(2)}` },
    zoneLab: { text: `permitted ⌀${allowed.toFixed(2)}`, y: r2(R.cy - (R.k * allowed) / 2 - 8) },
    readout: { text: `bonus ${(d - MMC.mmc).toFixed(2)}  ·  axis ⌀${measured.toFixed(3)}` },
    verdict: { text: ok ? 'CONFORMS' : 'REJECT', fill: col },
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// 9. Char, erosion and soak-back (motor/insulation): one-dimensional conduction, nondimensional
// ---------------------------------------------------------------------------------------------------------------------
// The insulation is 1 thick with a diffusivity of 1. During the burn the surface is at 1 and erodes at v. After
// burnout the face radiates (linearised, hs). The bondline node carries the capacity of a thin case (cc) and loses heat
// to the outside (hb). Temperatures are fractions of the surface rise. Solved once, on first use.
export const INS = {
  ms: [2400, 3000, 3000, 3600],
  N: 40,
  v: 0.8,
  tb: 0.06,
  tEnd: 1.0,
  thp: 0.36, // the pyrolysis level: (450 - 20) / (1200 - 20) in the worked example
  hs: 3,
  hb: 0.4,
  cc: 0.25,
  times: [0, 0.015, 0.06, 0.2, 1.0], // the physical time at the start of each stage, and the end
  sec: { x0: 90, x1: 380, gas: 40, case: 410 }, // the section: insulation from x0 to x1, case to `case`
  prof: { top: 62, bot: 172 }, // the profile chart over the section: temperature 1 at top, 0 at bot
  plot: { x0: 480, x1: 830, y0: 276, y1: 70, tMax: 1.0, thMax: 0.15 }, // the bondline history
};
type InsModel = { t: number[]; th: Float32Array[]; mx: Float32Array[]; bond: number[]; peak: { t: number; th: number } };
let insCache: InsModel | null = null;
export const insulModel = (): InsModel => {
  if (insCache) return insCache;
  const { N, v, tb, tEnd, hs, hb, cc } = INS;
  const dx = 1 / N;
  const dt = 0.4 * dx * dx;
  let th = new Float64Array(N + 1);
  let nt = new Float64Array(N + 1);
  const mx = new Float64Array(N + 1);
  const out: InsModel = { t: [], th: [], mx: [], bond: [], peak: { t: 0, th: 0 } };
  const save = (t: number) => {
    out.t.push(t);
    out.th.push(Float32Array.from(th));
    out.mx.push(Float32Array.from(mx));
    out.bond.push(th[N]);
    if (th[N] > out.peak.th) out.peak = { t, th: th[N] };
  };
  const gap = (t: number) => (t < tb ? 0.001 : t < 0.2 ? 0.0025 : 0.01);
  let t = 0;
  let last = 0;
  save(0);
  while (t < tEnd - 1e-12) {
    const js = Math.min(N - 1, Math.floor((v * Math.min(t, tb)) / dx));
    for (let j = js + 1; j < N; j++) nt[j] = th[j] + (dt * (th[j - 1] - 2 * th[j] + th[j + 1])) / (dx * dx);
    nt[N] = th[N] + (dt * ((th[N - 1] - th[N]) / dx - hb * th[N])) / (dx / 2 + cc);
    if (t < tb) for (let j = 0; j <= js; j++) nt[j] = 1;
    else {
      nt[js] = th[js] + (dt * ((th[js + 1] - th[js]) / dx - hs * th[js])) / (dx / 2);
      for (let j = 0; j < js; j++) nt[j] = 0;
    }
    [th, nt] = [nt, th];
    t += dt;
    for (let j = js; j <= N; j++) if (th[j] > mx[j]) mx[j] = th[j];
    if (t - last >= gap(last) - 1e-12) {
      save(t);
      last = t;
    }
  }
  insCache = out;
  return out;
};
/** The physical time at each moment of the animation. */
export const insulTime = (p: number[]) => {
  const k = stageOf(p);
  return lerp(INS.times[k], INS.times[k + 1], p[k] ?? 1);
};
/** The temperatures, the largest temperatures so far and the bondline temperature at the time t (interpolated). */
export const insulAt = (t: number) => {
  const m = insulModel();
  let i = 0;
  while (i < m.t.length - 2 && m.t[i + 1] < t) i++;
  const w = clamp01((t - m.t[i]) / (m.t[i + 1] - m.t[i]));
  const mix = (a: Float32Array, b: Float32Array) => Array.from(a, (x, j) => x + (b[j] - x) * w);
  return { th: mix(m.th[i], m.th[i + 1]), mx: mix(m.mx[i], m.mx[i + 1]), bond: lerp(m.bond[i], m.bond[i + 1], w), i };
};
/** The depth of the char front: the deepest point that got hotter than the pyrolysis level. */
export const charDepth = (mx: number[]) => {
  let x = 0;
  for (let j = 0; j < mx.length - 1; j++) {
    if (mx[j] >= INS.thp && mx[j + 1] < INS.thp) x = (j + (mx[j] - INS.thp) / (mx[j] - mx[j + 1])) / INS.N;
    else if (mx[j + 1] >= INS.thp) x = (j + 1) / INS.N;
  }
  return x;
};
export const insulLimit = () => r2(insulModel().peak.th * 1.15 * 1000) / 1000;
const INS_TEXT = ['Ignition', 'Burning: the surface erodes', 'Burnout: the heat goes both ways', 'Soak-back'];

export function insul(p: number[]): State {
  const { sec, prof, plot, tb, v } = INS;
  const t = insulTime(p);
  const { th, mx, bond } = insulAt(t);
  const m = insulModel();
  const X = (x: number) => sec.x0 + (sec.x1 - sec.x0) * x;
  const Yp = (q: number) => prof.bot - (prof.bot - prof.top) * q;
  const PX = (tt: number) => plot.x0 + ((plot.x1 - plot.x0) * tt) / plot.tMax;
  const PY = (q: number) => plot.y0 - ((plot.y0 - plot.y1) * q) / plot.thMax;
  const s = v * Math.min(t, tb); // the eroded depth
  const xc = Math.max(s, charDepth(mx));
  const burning = t < tb;
  // the profile from the current surface to the bondline
  const js = Math.floor(s * INS.N);
  const pts = [`${r2(X(s))},${r2(Yp(burning ? 1 : th[Math.min(js, INS.N)]))}`];
  for (let j = js + 1; j <= INS.N; j++) pts.push(`${r2(X(j / INS.N))},${r2(Yp(th[j]))}`);
  // the bondline history up to t
  const hist = [`${r2(PX(0))},${r2(PY(0))}`];
  for (let i = 1; i < m.t.length && m.t[i] <= t; i++) hist.push(`${r2(PX(m.t[i]))},${r2(PY(m.bond[i]))}`);
  hist.push(`${r2(PX(t))},${r2(PY(bond))}`);
  const k = stageOf(p);
  const after = t > m.peak.t + 0.02;
  return {
    flame: { opacity: r2(burning ? 1 : 1 - clamp01((t - tb) / 0.02)) },
    gasR: { width: r2(X(s) - sec.gas) },
    voidR: { width: r2(X(s) - sec.gas) },
    char: { x: r2(X(s)), width: r2(Math.max(0, X(xc) - X(s))) },
    front: { x1: r2(X(xc)), x2: r2(X(xc)), opacity: xc > s + 0.005 ? 1 : 0 },
    // the link to the profile: shown while the front is where the wall is at the pyrolysis temperature now
    link: { transform: `translate(${r2(X(xc))} 0)`, opacity: r2(xc > s + 0.005 ? 1 - clamp01((xc - charDepth(th) - 0.01) / 0.03) : 0) },
    gasT: { text: burning ? 'hot gas' : 'no flame' },
    charT: { x: r2((X(s) + X(xc)) / 2), opacity: r2(clamp01((X(xc) - X(s) - 26) / 10)) },
    prof: { points: pts.join(' ') },
    hist: { points: hist.join(' ') },
    dot: { cx: r2(PX(t)), cy: r2(PY(bond)) },
    peak: { opacity: after ? 1 : 0 },
    stat: { text: INS_TEXT[k] },
    bondLab: { text: `bondline ${Math.round(bond * 1000) / 10}% of the surface rise` },
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// 10. A sine sweep through a resonance (verify/random-vibration)
// ---------------------------------------------------------------------------------------------------------------------
/** The absolute transmissibility of a base-excited single mode at the frequency ratio r. */
export const transmissibility = (r: number, zeta: number) =>
  Math.sqrt((1 + (2 * zeta * r) ** 2) / ((1 - r * r) ** 2 + (2 * zeta * r) ** 2));
/** The phase lag of the response behind the base. */
export const phaseLag = (r: number, zeta: number) => Math.atan2(2 * zeta * r ** 3, 1 - r * r + (2 * zeta * r) ** 2);
export const VIB = {
  ms: [2200, 3200, 3200, 3600],
  sweep: [
    [0.1, 0.5],
    [0.5, 1.0],
    [1.0, 3.0],
    [0.1, 3.0],
  ] as const,
  zeta: [0.05, 0.05, 0.05, 1 / 6], // Q = 10, then Q = 3
  Y: 2.6, // the base amplitude, px
  plot: { x0: 400, x1: 830, y0: 286, y1: 58, rMax: 3, lo: -1, hi: Math.log10(20) },
  rest: 130, // the top of the part at rest: at resonance the part stays clear of the damper body
};
const vbX = (r: number) => VIB.plot.x0 + ((VIB.plot.x1 - VIB.plot.x0) * r) / VIB.plot.rMax;
const vbY = (T: number) => VIB.plot.y0 - ((VIB.plot.y0 - VIB.plot.y1) * (Math.log10(T) - VIB.plot.lo)) / (VIB.plot.hi - VIB.plot.lo);
export const vibPlot = { X: vbX, Y: vbY };
const vbCurve = (zeta: number, r1: number) => {
  const pts: string[] = [];
  for (let r = 0.1; r < r1; r += 0.01) pts.push(`${r2(vbX(r))},${r2(vbY(transmissibility(r, zeta)))}`);
  pts.push(`${r2(vbX(r1))},${r2(vbY(transmissibility(r1, zeta)))}`);
  return pts.join(' ');
};
/** The frequency ratio, the damping and the phase of the drawn oscillation at each moment. */
export const vibAt = (p: number[]) => {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const [r0, r1] = VIB.sweep[k];
  const r = lerp(r0, r1, u);
  // the drawn oscillation: 0.8 Hz plus 1.2 Hz for each unit of r, integrated over the linear sweep of each stage
  let cyc = 0;
  VIB.sweep.forEach(([a, b], i) => {
    const w = p[i] ?? 0;
    cyc += (VIB.ms[i] / 1000) * (0.8 * w + 1.2 * (a * w + ((b - a) * w * w) / 2));
  });
  return { k, r, zeta: VIB.zeta[k], psi: 2 * Math.PI * cyc };
};
const VB_TEXT = ['Below resonance: moves with the base', 'At resonance: Q times the input', 'Above √2 × resonance: isolated', 'Q = 3: lower and wider'];
const zigzag = (x: number, y0: number, y1: number) => {
  const n = 8;
  const pts = [`${x},${r2(y0)}`];
  for (let i = 1; i < n; i++) pts.push(`${x + (i % 2 ? -10 : 10)},${r2(lerp(y0, y1, i / n))}`);
  pts.push(`${x},${r2(y1)}`);
  return pts.join(' ');
};

export function vib(p: number[]): State {
  const { k, r, zeta, psi } = vibAt(p);
  const T = transmissibility(r, zeta);
  const lag = phaseLag(r, zeta);
  const yb = VIB.Y * Math.sin(psi); // the base, up is positive
  const x = T * VIB.Y * Math.sin(psi - lag);
  const top = VIB.rest - x; // the top of the part
  const bot = top + 40;
  const baseTop = 262 - yb;
  const [, , u3 = 1] = p;
  return {
    base: { y: r2(baseTop) },
    part: { y: r2(top) },
    partLab: { y: r2(top + 25) },
    spring: { points: zigzag(140, baseTop, bot) },
    cyl: { y: r2(baseTop - 62) },
    rod: { y1: r2(bot), y2: r2(bot + 61) },
    pis: { y: r2(bot + 58) },
    env: { y1: r2(VIB.rest + 20 - T * VIB.Y), y2: r2(VIB.rest + 20 + T * VIB.Y) },
    curveA: { points: vbCurve(0.05, k < 3 ? Math.max(0.1, r) : 3) },
    curveB: { points: k === 3 ? vbCurve(1 / 6, Math.max(0.1, r)) : '', opacity: k === 3 ? 1 : 0 },
    cur: { cx: r2(vbX(r)), cy: r2(vbY(T)), fill: k === 3 ? 'var(--rd-blue)' : 'var(--rd-accent)' },
    iso: { opacity: r2(k > 2 ? 1 : k === 2 ? seg(u3, 0.25, 0.6) : 0) },
    q10: { opacity: k >= 2 || (k === 1 && r > 0.98) ? 1 : 0 },
    q3: { opacity: k === 3 ? r2(seg(r, 2.5, 2.8)) : 0 },
    rLab: { text: r.toFixed(2) },
    tLab: { text: `response ÷ input = ${T >= 10 ? T.toFixed(1) : T.toFixed(2)}` },
    stat: { text: k === 2 && r < Math.SQRT2 ? 'Above resonance: the response falls' : VB_TEXT[k] },
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// 11. Why a shaken nut turns back (joints/locking-and-retention)
// ---------------------------------------------------------------------------------------------------------------------
// After the sideways load is increased to 1.3 times the slip load, the preload falls as x = 1.3 - 0.3 e^(k n): each
// loss lowers the slip load, so the slip and the loss rate grow. k is set so that 8% of the preload is left at the end.
export const LOOSE = {
  ms: [2400, 3200, 3000, 3000],
  k: Math.log((1.3 - 0.08) / 0.3),
  start: 0.2, // the cycle count where the sideways load goes above the slip load
  nMax: 1.2,
  theta: 70, // the rotation, in degrees, that releases all the preload (illustration)
  cx: 200, // the bolt axis in the drawing
  // the bolt and its holes, px: at the largest slip (16) the tilted bolt has 1 px of clearance left at the interface
  joint: { d: 34, hole: 52, yTop: 146, yMid: 190, yBot: 234 },
  plot: { x0: 470, x1: 830, y0: 270, y1: 80 },
};
/** The fraction of the preload that is left after n (normalised) cycles of the slipping joint. */
export const preloadLeft = (n: number) => (n <= LOOSE.start ? 1 : Math.max(0, 1.3 - 0.3 * Math.exp(LOOSE.k * (n - LOOSE.start))));
const lpX = (n: number) => LOOSE.plot.x0 + ((LOOSE.plot.x1 - LOOSE.plot.x0) * n) / LOOSE.nMax;
const lpY = (x: number) => LOOSE.plot.y0 - (LOOSE.plot.y0 - LOOSE.plot.y1) * x;
export const loosePlot = { X: lpX, Y: lpY };
/** The cycle count, the preload left, the slip amplitude (px) and the nut rotation (degrees) at each moment. */
export const looseAt = (p: number[]) => {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const n = k === 0 ? 0.2 * u : k === 1 ? 0.2 + 0.5 * u : k === 2 ? 0.7 + 0.5 * u : LOOSE.nMax;
  const x = k === 3 ? 1 : preloadLeft(n);
  const b = 1 / 1.3;
  const amp = k === 0 || k === 3 ? 0.8 : Math.min(16, (4 * (1 - b * x)) / (1 - b));
  return { k, n, x, amp, theta: k === 3 ? 0 : LOOSE.theta * (1 - x) };
};
const LOOSE_TEXT = ['Below the slip load', 'Slipping: the nut turns back', 'Runaway', 'A dowel stops the slip'];

export function loose(p: number[]): State {
  const { k, n, x, amp, theta } = looseAt(p);
  const elapsed = LOOSE.ms.reduce((s, m, i) => s + m * (p[i] ?? 0), 0);
  const dx = amp * Math.sin((2 * Math.PI * 2.4 * elapsed) / 1000);
  const { cx, joint: jt } = LOOSE;
  const ptsA: string[] = [];
  const nA = k === 3 ? LOOSE.nMax : n;
  for (let m = 0; m < nA; m += 0.01) ptsA.push(`${r2(lpX(m))},${r2(lpY(preloadLeft(m)))}`);
  ptsA.push(`${r2(lpX(nA))},${r2(lpY(preloadLeft(nA)))}`);
  const u4 = p[3] ?? 0;
  return {
    top: { transform: `translate(${r2(dx)} 0)` },
    shank: { points: [[cx + dx - jt.d / 2, jt.yTop], [cx + dx + jt.d / 2, jt.yTop], [cx + jt.d / 2, jt.yBot], [cx - jt.d / 2, jt.yBot]].map(([x, y]) => `${r2(x)},${y}`).join(' ') },
    stripe: { x1: r2(cx + 8 + 21 * Math.sin((theta * Math.PI) / 180)), x2: r2(cx + 8 + 21 * Math.sin((theta * Math.PI) / 180)) },
    turnLab: { opacity: theta > 4 ? 1 : 0 },
    curveA: { points: ptsA.join(' ') },
    curveB: { points: k === 3 ? `${r2(lpX(0))},${r2(lpY(1))} ${r2(lpX(LOOSE.nMax * u4))},${r2(lpY(1))}` : '', opacity: k === 3 ? 1 : 0 },
    dowel: { opacity: k === 3 ? 1 : 0 },
    legA: { opacity: r2(seg(nA, 0.45, 0.65)) },
    legB: { opacity: k === 3 ? 1 : 0 },
    stat: { text: LOOSE_TEXT[k] },
    fLab: { text: `preload ${Math.round(100 * x)}%` },
    tLab: { text: `nut turned back ${Math.round(theta)}°` },
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// 12. Why a thin cylinder buckles early (verify/shell-buckling)
// ---------------------------------------------------------------------------------------------------------------------
// Schematic load paths: load / classical load against end-shortening (1 at the classical load).
const SH_PEAK = 0.66; // the collapse load of the shell with a small dent (schematic)
/** The SP-8007 knockdown for axial compression of an unstiffened cylinder. */
export const knockdown = (rt: number) => 1 - 0.901 * (1 - Math.exp(-Math.sqrt(rt) / 16));
export const SHELL = {
  ms: [2600, 2400, 3000, 2800],
  peak: SH_PEAK,
  gamma: knockdown(100),
  plot: { x0: 470, x1: 830, y0: 270, y1: 70, sMax: 1.7, pMax: 1.1 },
  // px: the drawn cylinder. Its axis, its radius, the centres of its ends, the half-height of the end ellipses, and the
  // length at which the buckled wall is drawn
  draw: { cx: 200, r: 80, top: 84, bot: 256, ry: 13.9, len: 156 },
  // test results for illustration: collapse loads of real shells, all above the knockdown
  tests: [0.63, 0.71, 0.66, 0.79, 0.74, 0.69, 0.86, 0.61, 0.77, 0.68, 0.82, 0.72],
};
const shX = (s: number) => SHELL.plot.x0 + ((SHELL.plot.x1 - SHELL.plot.x0) * s) / SHELL.plot.sMax;
const shY = (q: number) => SHELL.plot.y0 - ((SHELL.plot.y0 - SHELL.plot.y1) * q) / SHELL.plot.pMax;
export const shellPlot = { X: shX, Y: shY };
/** The perfect shell: straight to 1, a sudden drop, then a low post-buckling path. f from 0 to 1 along it. */
const perfectPath = (f: number): [number, number] => {
  if (f <= 0.6) return [f / 0.6, f / 0.6];
  if (f <= 0.75) return [lerp(1, 1.06, (f - 0.6) / 0.15), lerp(1, 0.32, (f - 0.6) / 0.15)];
  return [lerp(1.06, 1.7, (f - 0.75) / 0.25), lerp(0.32, 0.36, (f - 0.75) / 0.25)];
};
/** The shell with a dent: it softens, collapses at SH_PEAK, then drops to the same low path. */
const dentPath = (f: number): [number, number] => {
  if (f <= 0.6) {
    const l = (SH_PEAK * f) / 0.6;
    return [l * (1 + 0.35 * (l / SH_PEAK) ** 4), l];
  }
  const s0 = SH_PEAK * 1.35;
  if (f <= 0.75) return [lerp(s0, s0 + 0.06, (f - 0.6) / 0.15), lerp(SH_PEAK, 0.3, (f - 0.6) / 0.15)];
  return [lerp(s0 + 0.06, 1.7, (f - 0.75) / 0.25), lerp(0.3, 0.36, (f - 0.75) / 0.25)];
};
const trace = (path: (f: number) => [number, number], f1: number) => {
  const pts: string[] = [];
  for (let f = 0; f < f1; f += 0.005) {
    const [s, q] = path(f);
    pts.push(`${r2(shX(s))},${r2(shY(q))}`);
  }
  const [s, q] = path(f1);
  pts.push(`${r2(shX(s))},${r2(shY(q))}`);
  return pts.join(' ');
};
export const shellAt = (p: number[]) => {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  // f along the perfect path in stages 1-2, along the dent path in stage 3
  const fP = k === 0 ? 0.6 * u : k === 1 ? 0.6 + 0.25 * u : 0.85;
  const fD = k === 2 ? 0.85 * u : k === 3 ? 0.85 : 0;
  const [s, q] = k >= 2 ? dentPath(fD) : perfectPath(fP);
  return { k, fP, fD, s, q, buckled: k >= 2 ? fD > 0.62 : fP > 0.62 };
};
const SH_TEXT = ['Perfect shell', 'Buckled', 'Real shell with a small dent', 'Design with a knockdown'];

export function shell(p: number[]): State {
  const { k, fP, fD, s, q, buckled } = shellAt(p);
  const { cx, r, top, bot, ry, len } = SHELL.draw;
  const short = 14 * Math.min(1.2, s); // the drawn end-shortening, px
  const fit = (bot - top - short) / len;
  const arrow = 10 + 26 * q;
  const u4 = p[3] ?? 0;
  const s0: State = {};
  [0, 1, 2].forEach((i) => {
    s0[`aT${i}`] = { y1: r2(68 - arrow) };
    s0[`aB${i}`] = { y1: r2(272 + arrow) };
  });
  return {
    ...s0,
    curveP: { points: trace(perfectPath, Math.max(0.001, fP)) },
    curveD: { points: k >= 2 ? trace(dentPath, Math.max(0.001, fD)) : '', opacity: k >= 2 ? 1 : 0 },
    dot: { cx: r2(shX(s)), cy: r2(shY(q)), fill: k >= 2 ? 'var(--rd-blue)' : 'var(--rd-accent)' },
    capTop: { transform: `translate(0 ${r2(short)})` },
    wall: { d: `M${cx - r},${r2(top + short)} V${bot} A${r},${ry} 0 0 0 ${cx + r},${bot} V${r2(top + short)} Z`, opacity: buckled ? 0 : 1 },
    arrows: { transform: `translate(0 ${r2(short)})` },
    // the buckled wall keeps its foot and follows the top end
    buckles: { opacity: buckled ? 1 : 0, transform: `translate(0 ${r2(bot * (1 - fit))}) scale(1 ${Math.round(fit * 1e4) / 1e4})` },
    labP: { opacity: k >= 1 ? 1 : 0 },
    labD: { opacity: r2(clamp01((fD - 0.45) / 0.1)) },
    dent: { opacity: k >= 2 ? 1 : 0 },
    tests: { opacity: r2(seg(u4, 0, 0.4)) },
    kd: { opacity: r2(seg(u4, 0.3, 0.7)) },
    stat: { text: SH_TEXT[k] },
    qLab: { text: q.toFixed(2) },
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// 13. A warm seal follows the joint, a cold seal does not (fundamentals/viscoelasticity)
// ---------------------------------------------------------------------------------------------------------------------
// Recovery after release, r(t) = 1 - exp(-(t / tau)^beta): a schematic curve tuned to the worked example on that page
// (63% after 0.1 s at 40 °C, 6.4% at 0 °C, where all processes are approximately 32,000 times slower).
export const REC = {
  ms: [2000, 2600, 3400, 3400],
  beta: Math.log(-Math.log(1 - 0.064)) / Math.log(0.1 / (0.1 * 32000)),
  tauWarm: 0.1,
  tauCold: 0.1 * 32000,
  H0: 90, // the free height of the O-ring, px
  Hs: 67.5, // squeezed: the depth of the groove, when the two faces touch
  open: 11.25, // the joint opening: half of the squeeze
  base: 240, // the floor of the groove
  w: 240, // the width of a joint panel
  groove: [56, 184], // the walls of the groove, from the left edge of the panel
  top: 44, // the thickness of the upper part
  logs: [-5, -3, 0, 3], // log10 of the time at the start of stages 2, 3, 4 and at the end
  plot: { x0: 590, x1: 836, y0: 270, y1: 84 },
  panels: [20, 280], // the left edge of the warm and the cold panel
};
export const recovery = (t: number, tau: number) => 1 - Math.exp(-((t / tau) ** REC.beta));
/** The time after release (s) at which the recovery gets to the fraction f. */
export const recoveryTime = (f: number, tau: number) => tau * (-Math.log(1 - f)) ** (1 / REC.beta);
const rcX = (lt: number) => REC.plot.x0 + ((REC.plot.x1 - REC.plot.x0) * (lt - REC.logs[0])) / (REC.logs[3] - REC.logs[0]);
const rcY = (r: number) => REC.plot.y0 - (REC.plot.y0 - REC.plot.y1) * r;
export const recPlot = { X: rcX, Y: rcY };
const rcCurve = (tau: number, lt1: number) => {
  const pts: string[] = [];
  for (let lt = REC.logs[0]; lt < lt1; lt += 0.05) pts.push(`${r2(rcX(lt))},${r2(rcY(recovery(10 ** lt, tau)))}`);
  pts.push(`${r2(rcX(lt1))},${r2(rcY(recovery(10 ** lt1, tau)))}`);
  return pts.join(' ');
};
/** The gap above the floor, the opening progress and log10 of the time since release at each moment. */
export const recAt = (p: number[]) => {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const { H0, Hs, open, logs } = REC;
  if (k === 0) return { k, gap: lerp(H0 + 8, Hs, ease(u)), lt: null as number | null };
  const lt = lerp(logs[k - 1], logs[k], u);
  const gap = Hs + open * (k === 1 ? ease(u) : 1);
  return { k, gap, lt };
};
/** The height of the seal in the gap, with the time constant tau: it cannot be higher than the gap. */
export const recSeal = (gap: number, lt: number | null, tau: number) =>
  Math.min(gap, lt === null ? REC.H0 : REC.Hs + recovery(10 ** lt, tau) * (REC.H0 - REC.Hs));
const REC_TEXT = ['Both seals squeezed', 'The joint opens', 'Warm follows, cold lags', 'Too late for the cold seal'];
const rcTime = (t: number) => (t < 1e-3 ? `${Math.round(t * 1e6)} µs` : t < 1 ? `${Math.round(t * 1e3)} ms` : t < 100 ? `${Math.round(t)} s` : `${Math.round(t / 60)} min`);

export function recov(p: number[]): State {
  const { k, gap, lt } = recAt(p);
  const { H0, Hs, base, w, groove, top } = REC;
  const s: State = {
    stat: { text: REC_TEXT[k] },
    rd: { text: lt === null ? 'before the joint opens' : `${rcTime(10 ** lt)} after the joint starts to open` },
    cursor: { x1: r2(rcX(lt ?? REC.logs[0])), x2: r2(rcX(lt ?? REC.logs[0])), opacity: lt === null ? 0 : 1 },
    cW: { points: lt === null ? '' : rcCurve(REC.tauWarm, lt) },
    cC: { points: lt === null ? '' : rcCurve(REC.tauCold, lt) },
  };
  [REC.tauWarm, REC.tauCold].forEach((tau, i) => {
    const key = i ? 'C' : 'W';
    const ox = REC.panels[i];
    const r = lt === null ? 0 : recovery(10 ** lt, tau);
    const h = recSeal(gap, lt, tau);
    const leak = lt !== null && gap - h > 1.5;
    const reached = lt !== null && lt >= Math.log10(recoveryTime(0.5, tau));
    // the ring lies against the wall away from the pressure
    const flat = Math.max(0, (Math.PI * (H0 * H0 - h * h)) / 4 / h), cx = ox + groove[1] - (h + flat) / 2;
    const yP = r2(base - gap), yF = base - Hs;
    s[`seal${key}`] = { d: oRing(cx, base - h / 2, H0, h) };
    s[`plate${key}`] = { transform: `translate(0 ${r2(base - gap - top)})` };
    // the gas: in the joint and in the groove before the ring, and past the ring while there is a gap over it
    s[`gin${key}`] = { d: `M${ox},${yP} H${r2(cx)} V${base} H${ox + groove[0]} V${yF} H${ox} Z`, opacity: k === 0 ? 0 : k === 1 ? r2(seg(p[1], 0, 0.15)) : 1 };
    s[`gout${key}`] = { d: `M${r2(cx)},${yP} H${ox + w} V${yF} H${ox + groove[1]} V${base} H${r2(cx)} Z`, opacity: lt === null ? 0 : r2(clamp01((gap - h) / 1.5)) };
    s[`gas${key}`] = { opacity: lt === null ? 0 : r2(clamp01((gap - h - 1) / 3)), transform: `translate(0 ${r2(base - h - (gap - h) / 2)})` };
    s[`rec${key}`] = { text: `recovered ${Math.round(100 * r)}%` };
    s[`st${key}`] = gap > H0 ? { text: 'before assembly', fill: 'var(--rd-muted)' } : { text: leak ? 'gap: gas gets past' : 'sealing', fill: leak ? 'var(--rd-accent)' : 'var(--rd-ok)' };
    s[`mk${key}`] = { opacity: reached ? 1 : 0 };
  });
  return s;
}

// ---------------------------------------------------------------------------------------------------------------------
// 14. Over- and underexpansion, and separation (motor/nozzle): schematic plume shapes
// ---------------------------------------------------------------------------------------------------------------------
export const PLUME = {
  ms: [2400, 2800, 2800, 3400],
  cy: 156,
  xc: 84, // the start of the entrance
  xt: 150, // the throat
  xe: 330, // the exit plane
  x1: 840,
  rc: 70, // the chamber half-height, px
  rt: 22, // the throat half-height, px
  re: 66, // the exit half-height, px
  pe: 0.55, // the exit pressure, in units of the sea-level pressure: more than 0.4, so the flow stays on the wall
  peLow: 0.12, // the exit pressure at low chamber pressure (ignition, tail-off)
};
/** The gas-side half-height of the nozzle at x: a rounded entrance, a throat arc and a cone. The wall and the gas use it. */
export const plumeR = (x: number) => {
  const { xc, xt, xe, rc, rt, re } = PLUME;
  if (x <= xc) return rc;
  if (x <= xt) return rt + ((rc - rt) * (1 + Math.cos((Math.PI * (x - xc)) / (xt - xc)))) / 2;
  const arc = (d: number) => Math.sqrt(d * d + 400) - 20;
  return rt + ((re - rt) * arc(x - xt)) / arc(xe - xt);
};
const plWall = (x: number) => PLUME.cy - plumeR(x);
export const plumeAt = (p: number[]) => {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  let pa = 1;
  if (k === 1) pa = lerp(1, PLUME.pe, ease(u));
  else if (k === 2) pa = lerp(PLUME.pe, 0.16, ease(u));
  // step 4 goes back to sea level first, and then the flow leaves the wall
  else if (k === 3) pa = lerp(0.16, 1, ease(seg(u, 0, 0.14)));
  const pe = k === 3 ? lerp(PLUME.pe, PLUME.peLow, ease(seg(u, 0, 0.14))) : PLUME.pe;
  const sep = k === 3 ? ease(seg(u, 0.14, 0.3)) : 0;
  return { k, pa, pe, R: pe / pa, sep };
};
const PL_TEXT = ['Sea level: overexpanded', 'Climb: the two pressures become equal', 'High altitude: underexpanded', 'Low chamber pressure at sea level: the flow separates'];
/** The half-width of the plume at x for the pressure ratio R = pe / pa, starting from the half-width w0. */
const plumeW = (x: number, R: number, w0: number) => {
  const L = 150;
  const d = x - PLUME.xe;
  const g = Math.sin(Math.PI * frac(d / L)) * Math.exp(-d / 700);
  const A = R < 1 ? -0.55 * (1 - R) : 0.5 * Math.min(1, (R - 1) / 2.5);
  return w0 * (1 + A * g);
};

export function plume(p: number[]): State {
  const { k, pa, pe, R, sep } = plumeAt(p);
  const { cy, xt, xe, x1, re } = PLUME;
  const elapsed = PLUME.ms.reduce((s, m, i) => s + m * (p[i] ?? 0), 0) / 1000;
  const psi = 2 * Math.PI * 1.3 * elapsed;
  // the separation points on the top and the bottom wall (fraction along the cone), unsteady and not symmetrical
  const sT = lerp(1, 0.6 + 0.12 * Math.sin(psi), sep);
  const sB = lerp(1, 0.6 - 0.12 * Math.sin(psi + 0.7), sep);
  const xT = xt + sT * (xe - xt);
  const xB = xt + sB * (xe - xt);
  const yT = plWall(xT);
  const yB = 2 * cy - plWall(xB);
  // the jet keeps its width from the separation point to the exit
  const wT = cy - yT - 4 * sep;
  const wB = yB - cy - 4 * sep;
  const wall = Array.from({ length: 30 }, (_, i) => 40 + 10 * i).filter((x) => x < xe);
  const up = [...wall.filter((x) => x < xT - 1).map((x) => `${x},${r2(plWall(x))}`), `${r2(xT)},${r2(yT)}`, `${xe},${r2(cy - wT)}`];
  const lo: string[] = [];
  for (let x = xe + 10; x <= x1; x += 10) {
    up.push(`${x},${r2(cy - plumeW(x, R, wT))}`);
    lo.push(`${x},${r2(cy + plumeW(x, R, wB))}`);
  }
  lo.reverse();
  lo.push(`${xe},${r2(cy + wB)}`, `${r2(xB)},${r2(yB)}`, ...wall.filter((x) => x < xB - 1).reverse().map((x) => `${x},${r2(2 * cy - plWall(x))}`));
  const s: State = {
    gas: { points: [...up, ...lo].join(' ') },
    stat: { text: PL_TEXT[k] },
    rLab: { text: R.toFixed(2) },
    paBar: { width: r2(160 * pa) },
    peTick: { transform: `translate(${r2(680 + 160 * pe)} 0)` },
    sepLab: { opacity: r2(sep) },
    sepLead: { x2: r2(xT + 5), y2: r2(yT), opacity: r2(sep) },
    sepT: { cx: r2(xT), cy: r2(yT), opacity: r2(sep) },
    sepB: { cx: r2(xB), cy: r2(yB), opacity: r2(sep) },
  };
  // shock cells: strong in an overexpanded plume, faint in an underexpanded one, none when the pressures match. They
  // are at the narrow parts of the plume.
  for (let i = 0; i < 3; i++) {
    const xc = xe + 150 * (i + (R < 1 ? 0.5 : 1));
    const w = Math.min(wT, wB) * 0.75 * (1 - 0.55 * Math.max(0, 1 - R) * Math.exp(-(xc - xe) / 700));
    const op = (R < 1 ? 0.55 * Math.min(1, 2 * (1 - R)) : 0.4 * Math.min(1, 3 * (R - 1)) * Math.exp(-(R - 1) / 6)) * Math.exp(-i / 2);
    s[`dia${i}`] = { points: `${r2(xc - 57)},${cy} ${r2(xc)},${r2(cy - w)} ${r2(xc + 57)},${cy} ${r2(xc)},${r2(cy + w)}`, opacity: r2(op) };
  }
  // the side load points toward the side that separates first
  const dir = sT < sB ? -1 : 1;
  const mag = 14 + 130 * Math.abs(sT - sB);
  const y0 = cy + dir * 74;
  s.side = { y1: r2(y0), y2: r2(y0 + dir * mag), opacity: r2(sep) };
  s.sideLab = { y: r2(y0 + (dir * mag) / 2 + 4), opacity: r2(sep) };
  return s;
}

// ---------------------------------------------------------------------------------------------------------------------
// 15. Mean stress and the Goodman line (fundamentals/fatigue)
// ---------------------------------------------------------------------------------------------------------------------
// Stresses in units of the ultimate strength. Se = 0.5 Sut is for this example only.
export const GOOD = {
  ms: [2400, 2800, 2800, 3000],
  se: 0.5,
  sa: 0.3,
  res: 0.2, // the compressive residual stress from shot peening
  trace: { x0: 60, x1: 400, y0: 200, k: 160 },
  dia: { x0: 480, x1: 830, y0: 270, y1: 60, aMax: 0.6 },
};
/** The Goodman equivalent fully reversed amplitude (stresses in units of Sut). */
export const goodmanAmp = (sa: number, sm: number) => sa / (1 - sm);
export const goodAt = (p: number[]) => {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  let sm = 0;
  if (k === 1) sm = 0.25 * ease(u);
  else if (k === 2) sm = lerp(0.25, 0.45, ease(u));
  else if (k === 3) sm = lerp(0.45, 0.45 - GOOD.res, ease(u));
  const sar = goodmanAmp(GOOD.sa, sm);
  return { k, sm, sar, ok: sar <= GOOD.se + 1e-9 };
};
const gdX = (sm: number) => GOOD.dia.x0 + (GOOD.dia.x1 - GOOD.dia.x0) * sm;
const gdY = (sa: number) => GOOD.dia.y0 - ((GOOD.dia.y0 - GOOD.dia.y1) * sa) / GOOD.dia.aMax;
export const goodPlot = { X: gdX, Y: gdY };
const GD_TEXT = ['Fully reversed', 'Add a tensile mean stress', 'Over the line: finite life', 'Shot peened: back inside'];

export function goodman(p: number[]): State {
  const { k, sm, sar, ok } = goodAt(p);
  const tr = GOOD.trace;
  const sa = GOOD.sa;
  const elapsed = GOOD.ms.reduce((s, m, i) => s + m * (p[i] ?? 0), 0) / 1000;
  const pts: string[] = [];
  for (let x = tr.x0; x <= tr.x1; x += 3) {
    const t = (x - tr.x0) / (tr.x1 - tr.x0);
    pts.push(`${x},${r2(tr.y0 - tr.k * (sm + sa * Math.sin(2 * Math.PI * (2.5 * t - 0.6 * elapsed))))}`);
  }
  const col = ok ? 'var(--rd-ok)' : 'var(--rd-accent)';
  const u4 = p[3] ?? 0;
  return {
    wave: { points: pts.join(' '), stroke: col },
    mean: { y1: r2(tr.y0 - tr.k * sm), y2: r2(tr.y0 - tr.k * sm) },
    hi: { y1: r2(tr.y0 - tr.k * (sm + sa)), y2: r2(tr.y0 - tr.k * (sm + sa)) },
    lo: { y1: r2(tr.y0 - tr.k * (sm - sa)), y2: r2(tr.y0 - tr.k * (sm - sa)) },
    // near a mean of zero the label goes up, clear of the word "time" at the end of the axis
    meanLab: { y: r2(tr.y0 - tr.k * sm - 6 - 12 * (1 - clamp01((tr.k * Math.abs(sm)) / 14))) },
    pt: { cx: r2(gdX(sm)), cy: r2(gdY(sa)), fill: col },
    trail: { x2: r2(gdX(Math.max(sm, k === 3 ? 0.45 : sm))) },
    peen: { opacity: k === 3 ? r2(seg(u4, 0, 0.3)) : 0 },
    stat: { text: k === 3 && !ok ? 'Shot peening lowers the mean' : GD_TEXT[k], fill: !ok ? 'var(--rd-accent)' : 'var(--rd-muted)' },
    vals: { text: `σm = ${sm.toFixed(2)}  ·  σa = ${sa.toFixed(2)}  (× Sut)` },
    eq: { text: `σar = σa / (1 − σm/Sut) = ${sar.toFixed(2)}`, fill: col },
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// 16. Sling angles, and the hook above the centre of gravity (verify/handling-and-transport)
// ---------------------------------------------------------------------------------------------------------------------
export const LIFT = {
  ms: [2400, 2800, 2800, 3200],
  lx: [200, 360], // the lift points
  ly: 236, // the top of the motor, where the lift points are
  hookX: 280,
  beamY: 140,
  motor: { x0: 70, x1: 490, y0: 236, y1: 292 },
  cgShift: 12, // px aft of the middle, stage 4
};
const lfHookY = (beta: number) => LIFT.ly - 80 * Math.tan((beta * Math.PI) / 180);
export const liftAt = (p: number[]) => {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  let beta = 90; // the leg angle from the horizontal
  let spread = 1; // the spreader beam, 1 = in place
  let top = 0; // 0: the legs end at the beam, 1: at the hook
  let cg = 0;
  let tilt = 0;
  if (k === 1) {
    top = ease(seg(u, 0.1, 1)); // the spreader gets shorter until the legs meet at the hook
    spread = 1 - ease(seg(u, 0.75, 0.95));
    beta = 60;
  } else if (k >= 2) {
    spread = 0;
    top = 1;
    beta = k === 2 ? lerp(60, 30, ease(u)) : 30;
  }
  if (k === 3) {
    cg = LIFT.cgShift * ease(seg(u, 0, 0.3));
    const dy = LIFT.ly + 28 - lfHookY(30); // the hook to the centre line of the motor
    tilt = (Math.atan2(cg, dy) * 180) / Math.PI * ease(seg(u, 0.2, 1));
  }
  // the legs as drawn: from the lift points to the beam ends or to the hook
  const hookY = lfHookY(beta);
  const ends = LIFT.lx.map((x) => [lerp(x, LIFT.hookX, top), lerp(LIFT.beamY, hookY, top)] as [number, number]);
  const ang = Math.atan2(LIFT.ly - ends[0][1], ends[0][0] - LIFT.lx[0]); // the angle of a leg from the horizontal
  const T = 1 / Math.sin(ang);
  const push = Math.cos(ang) / Math.sin(ang);
  // The motor tilts with its slings, so the legs are at β − tilt (forward) and β + tilt (aft) from the horizontal.
  // Balance at the hook: Tf·cos(β − tilt) = Ta·cos(β + tilt), and the two vertical parts add up to the weight, 2 Q.
  const t = (tilt * Math.PI) / 180;
  const Tf = tilt ? (2 * Math.cos(ang + t)) / Math.sin(2 * ang) : T;
  const Ta = tilt ? (2 * Math.cos(ang - t)) / Math.sin(2 * ang) : T;
  return { k, u, beta, spread, top, cg, tilt, hookY, ends, ang: (ang * 180) / Math.PI, T, push, Tf, Ta };
};
const LF_TEXT = ['Spreader beam', 'No spreader: legs at 60°', 'Legs at 30°', 'Centre of gravity aft: the motor tilts'];

export function lift(p: number[]): State {
  const { k, u, spread, top, cg, tilt, hookY, ends, ang, push, Tf, Ta } = liftAt(p);
  const hook = [LIFT.hookX, lerp(60, hookY, top)];
  const leg = (i: 0 | 1) => ({ points: [hook, ends[i], [LIFT.lx[i], LIFT.ly]].map(([x, y]) => `${r2(x)},${r2(y)}`).join(' ') });
  // the lift points after the tilt about the hook, for the angles from the horizontal
  const t = (tilt * Math.PI) / 180;
  const at = LIFT.lx.map((x) => [
    LIFT.hookX + (x - LIFT.hookX) * Math.cos(t) - (LIFT.ly - hookY) * Math.sin(t),
    hookY + (x - LIFT.hookX) * Math.sin(t) + (LIFT.ly - hookY) * Math.cos(t),
  ]);
  const aF = ang - tilt, aA = ang + tilt; // degrees
  const mid = (i: 0 | 1, up: number) => ({ x: r2((at[i][0] + LIFT.hookX) / 2 + (i ? 14 : -14)), y: r2((at[i][1] + hookY) / 2 - up) });
  const two = k === 3 ? ease(seg(u, 0.1, 0.3)) : 0; // one bar for the two legs changes to a bar for each leg
  const angle = top > 0.5 ? r2(seg(top, 0.5, 0.8)) : 0;
  const [xa, ya] = at[1], ra = (aA * Math.PI) / 180;
  const tail = `M${r2(xa - 34)},${r2(ya)} A34,34 0 0 1 ${r2(xa - 34 * Math.cos(ra))},${r2(ya - 34 * Math.sin(ra))}`;
  return {
    rig: { transform: `rotate(${r2(tilt)} ${LIFT.hookX} ${r2(hookY)})` },
    legL: leg(0),
    legR: leg(1),
    beam: { opacity: r2(spread) },
    bar: { x: r2(ends[0][0] - 6), y: r2(ends[0][1] - 5), width: r2(ends[1][0] - ends[0][0] + 12) },
    beamLab: { opacity: k === 0 ? 1 : k === 1 ? r2(1 - seg(u, 0, 0.12)) : 0 },
    hook: { transform: `translate(${r2(hook[0])} ${r2(hook[1])})` },
    cgMark: { transform: `translate(${r2(280 + cg)} 264)` },
    arc: { d: `${arcPath(at[0][0], r2(at[0][1]), 34, aF)} M${r2(at[0][0])},${r2(at[0][1])} h46`, opacity: angle },
    betaLab: { ...mid(0, 6), text: `${two > 0 ? '' : 'β = '}${Math.round(aF)}°`, opacity: angle },
    arcA: { d: `${tail} M${r2(at[1][0])},${r2(at[1][1])} h-46`, opacity: r2(two) },
    aftLab: { ...mid(1, 6), text: `${Math.round(aA)}°`, opacity: r2(two) },
    plumb: { y1: r2(hookY + 10), y2: 326, opacity: r2(k === 3 ? seg(u, 0.75, 1) : 0) },
    tBar: { width: r2(100 * Ta) },
    pBar: { width: r2(100 * push) },
    fBar: { width: r2(100 * Tf) },
    tLab: { text: `${two > 0 ? 'aft leg' : 'leg tension'} T = ${Ta.toFixed(2)} Q` },
    pLab: { text: `push together = ${push.toFixed(2)} Q` },
    fLab: { text: `forward leg T = ${Tf.toFixed(2)} Q` },
    pushG: { opacity: r2(1 - seg(two, 0, 0.45)) },
    fwdG: { opacity: r2(seg(two, 0.5, 1)) },
    stat: { text: LF_TEXT[k] },
    tiltLab: { text: `tilt ${Math.round(tilt)}°`, opacity: tilt > 0.5 ? 1 : 0 },
  };
}
/** An arc at (x, y) of radius r from the horizontal (to the right) up to the angle a (degrees). */
const arcPath = (x: number, y: number, r: number, a: number) => {
  const t = (a * Math.PI) / 180;
  return `M${r2(x + r)},${y} A${r},${r} 0 0 0 ${r2(x + r * Math.cos(t))},${r2(y - r * Math.sin(t))}`;
};

// ---------------------------------------------------------------------------------------------------------------------
// 17. Taylor's principle (drawing/gauging): a bent shaft with good local sizes
// ---------------------------------------------------------------------------------------------------------------------
export const TAYLOR = {
  ms: [4000, 4000, 4000, 4000],
  x0: 90,
  x1: 570,
  cy: 180,
  r: 42, // the shaft radius as drawn: every local size is the same, and in the limits
  bow: 20, // the bend at mid-length, exaggerated
  ringL: 460, // the GO ring: about the full length of the mating part
  shortL: 64, // a GO ring that is too short
  clear: 1.5, // the radial clearance of the GO ring on the shaft
  wall: 20, // the wall of the ring as drawn
  mic: [150, 270, 390, 510], // the two-point measurement positions
  snap: 134, // the NOGO position on the straight shaft
  slide: 92, // how far the full ring goes past the end of the straight shaft
  dx: [0, 0, 178, -60], // the shaft moves in the frame, so that the long ring fits
};
/** The centreline of the shaft (down is positive) for a bend of `bow` px. */
const tyC = (x: number, bow: number) => TAYLOR.cy + bow * Math.sin(Math.PI * clamp01((x - TAYLOR.x0) / (TAYLOR.x1 - TAYLOR.x0)));
/**
 * A stiff ring of the length L with its left end at xr. It can tilt, so it lies along the chord of the shaft under it.
 * spread: what is left of the bend across the chord, which the clearance of the bore must take up. y: the height of
 * the ring axis at xr. deep: where the shaft is furthest from the chord.
 */
export const ringSpread = (xr: number, bow: number, L = TAYLOR.ringL) => {
  const { x0, x1, cy } = TAYLOR;
  const a = Math.max(x0, xr);
  const b = Math.min(x1, xr + L);
  const end = (bow * Math.PI) / (x1 - x0); // the slope at the ends of the shaft
  if (b - a < 1) {
    // off the shaft: the ring turns to the slope of the end as it comes near
    const near = xr + L < x0 + 1 ? clamp01(1 - (x0 - xr - L) / 50) : clamp01(1 - (xr - x1) / 50);
    const slope = (xr + L < x0 + 1 ? end : -end) * near;
    return { spread: 0, slope, y: cy + slope * (xr - (xr + L < x0 + 1 ? x0 : x1)), deep: a };
  }
  const slope = (tyC(b, bow) - tyC(a, bow)) / (b - a);
  let far = 0;
  let deep = a;
  for (let x = a; x <= b; x += 1) {
    const e = tyC(x, bow) - tyC(a, bow) - slope * (x - a);
    if (e > far) {
      far = e;
      deep = x;
    }
  }
  return { spread: far, slope, y: tyC(a, bow) + far / 2 + slope * (xr - a), deep };
};
const stopCache = new Map<string, number>();
/** The furthest left-end position that a GO ring gets to on a shaft with the bend `bow` (kept, as it is searched). */
export const ringStop = (bow: number, L = TAYLOR.ringL) => {
  const key = `${Math.round(bow * 100)}/${L}`;
  const known = stopCache.get(key);
  if (known !== undefined) return known;
  const end = TAYLOR.x1 + 14;
  let stop = end;
  for (let xr = TAYLOR.x0 - L; xr <= end; xr += 0.5) {
    if (ringSpread(xr, bow, L).spread > 2 * TAYLOR.clear) {
      stop = xr;
      break;
    }
  }
  stopCache.set(key, stop);
  return stop;
};
export const taylorAt = (p: number[]) => {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const { x0, ringL, shortL, dx, mic, slide } = TAYLOR;
  const bow = k === 3 ? TAYLOR.bow * (1 - ease(seg(u, 0.08, 0.28))) : TAYLOR.bow;
  const move = k > 1 ? lerp(dx[k - 1], dx[k], ease(seg(u, 0, k === 2 ? 0.2 : 0.28))) : 0;
  const from = x0 - ringL - 120;
  const jamAt = ringStop(TAYLOR.bow);
  let xr = from;
  if (k === 2) xr = lerp(from, jamAt, ease(seg(u, 0.12, 0.72)));
  else if (k === 3) xr = u < 0.1 ? lerp(jamAt, from, ease(seg(u, 0, 0.1))) : lerp(from, x0 + slide, ease(seg(u, 0.3, 0.72)));
  const xs = lerp(x0 - shortL - 24, ringStop(TAYLOR.bow, shortL), ease(seg(u, 0.05, 0.85)));
  // the micrometer: at each place it closes on the shaft, then it opens and moves on
  const i = Math.min(3, Math.floor(4 * u));
  const v = clamp01(4 * u - i);
  const xm = i === 0 ? mic[0] : lerp(mic[i - 1], mic[i], ease(seg(v, 0, 0.35)));
  const open = u >= 1 ? 0 : 1 - seg(v, 0.35, 0.55) + seg(v, 0.92, 1);
  const read = k > 0 ? 4 : i + (v > 0.55 ? 1 : 0);
  return { k, u, bow, move, xr, xs, xm, open, read, jam: k === 2 && u > 0.72, nogo: k === 3 ? ease(seg(u, 0.76, 0.9)) : 0 };
};

export function taylor(p: number[]): State {
  const { k, u, bow, move, xr, xs, xm, open, read, jam, nogo } = taylorAt(p);
  const { x0, x1, cy, r, ringL, shortL, clear, snap } = TAYLOR;
  // a strip of the shaft between two heights, as fractions of the radius
  const strip = (lo: number, hi: number) => {
    const a: string[] = [];
    const b: string[] = [];
    for (let x = x0; x <= x1; x += 12) {
      const c = tyC(x, bow);
      a.push(`${x},${r2(c + lo * r)}`);
      b.push(`${x},${r2(c + hi * r)}`);
    }
    return { points: [...a, ...b.reverse()].join(' ') };
  };
  const deg = (slope: number) => r2((Math.atan(slope) * 180) / Math.PI);
  const long = ringSpread(xr, bow);
  const short = ringSpread(xs, bow, shortL);
  const lt = { transform: `translate(${r2(xr)} ${r2(long.y)}) rotate(${deg(long.slope)})`, opacity: k > 1 ? 1 : 0 };
  const st = { transform: `translate(${r2(xs)} ${r2(short.y)}) rotate(${deg(short.slope)})`, opacity: k === 1 ? 1 : 0 };
  const mt = `translate(${r2(xm)} ${r2(tyC(xm, bow))}) rotate(${deg((tyC(xm + 1, bow) - tyC(xm - 1, bow)) / 2)})`;
  // the three contacts of the long ring: the end of the shaft, the mouth of the ring, and between them
  const bore = (x: number, s: 1 | -1) => r2(long.y + long.slope * (x - xr) + s * (r + clear));
  const hit = (x: number, s: 1 | -1) => ({ cx: r2(x), cy: bore(x, s), opacity: jam ? 1 : 0 });
  const mouth = Math.min(x1, xr + ringL);
  const spindle = { transform: `translate(0 ${r2(-9 * open)})` };
  const stop = `translate(${r2(40 * (1 - nogo))} 0)`;
  const passed = k === 1 && u > 0.85;
  const done = k === 3 && u > 0.9;
  const say = passed
    ? ['THE BAD SHAFT PASSES', 'a short ring follows the bend', 706, 'accent']
    : jam
      ? ['REJECT', 'a ring as long as the fit stops', 660, 'accent']
      : done
        ? ['ACCEPT', 'the GO passes, the NOGO stops', 352, 'ok']
        : ['', '', 660, 'ok'];
  return {
    view: { transform: `translate(${r2(move)} 0)` },
    shaft: strip(-1, 1),
    light: strip(-0.6, -0.25),
    shade: strip(0.3, 1),
    dark: strip(0.68, 1),
    mic: { transform: mt, opacity: k === 0 ? 1 : 0 },
    micF: { transform: mt, opacity: k === 0 ? 1 : 0 },
    micS: spindle,
    endS: spindle,
    endMic: { opacity: k === 0 ? 1 : 0 },
    endNogo: { opacity: r2(k === 3 ? seg(u, 0.7, 0.78) : 0) },
    endStop: { transform: stop },
    endTouch: { opacity: done ? 1 : 0 },
    endView: { opacity: r2(k === 0 ? 1 : k === 3 ? seg(u, 0.7, 0.78) : 0) },
    endLab: { text: k === 0 ? (read ? `${read} measured, ${read} in the limits` : '4 sizes to measure') : 'NOGO: stops on two points' },
    ok1: { opacity: k === 0 && read > 0 ? 1 : 0 },
    ok2: { opacity: k === 0 && read > 1 ? 1 : 0 },
    ok3: { opacity: k === 0 && read > 2 ? 1 : 0 },
    ok4: { opacity: k === 0 && read > 3 ? 1 : 0 },
    ringB: lt,
    ringF: lt,
    shortB: st,
    shortF: st,
    env: { opacity: k === 2 ? r2(seg(u, 0.72, 0.85)) : 0 },
    envLab: { opacity: k === 2 ? r2(seg(u, 0.72, 0.85)) : 0 },
    hit1: hit(x0 + 7, -1),
    hit2: hit(long.deep, 1),
    hit3: hit(mouth - 7, -1),
    ringLab: { x: k === 2 ? 170 : 352, text: k > 1 ? 'GO ring, as long as the fit' : '', opacity: k === 2 ? r2(seg(u, 0.4, 0.6)) : k === 3 ? r2(seg(u, 0.5, 0.7)) : 0 },
    snap: { transform: `translate(${snap} ${cy})`, opacity: r2(k === 3 ? seg(u, 0.72, 0.82) : 0) },
    verdict: { x: say[2], text: say[0], fill: `var(--rd-${say[3]})` },
    why: { x: say[2], text: say[1] },
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// 18. Acoustic modes of a motor (motor/combustion-instability)
// ---------------------------------------------------------------------------------------------------------------------
export const MODES = {
  ms: [3000, 3000, 2800, 3600],
  a: 1100, // the speed of sound, m/s
  L: 1.5, // the acoustic length, m
  pxPerM: 600, // the port diameter as drawn in the end view
  band: [1200, 2500], // where the propellant responds most, Hz (illustration)
  side: { x0: 50, x1: 370, cy: 168, ro: 66, ri: 58 }, // the ends of the acoustic length, the case and the grain outside, px
  cross: { cx: 640, cy: 146, R: 98 },
  fax: { x0: 480, x1: 830, y: 284 },
};
/** The port diameter as drawn (px) at each moment: it grows as the grain burns. */
export const portPx = ([, , u3 = 1, u4 = 1]: number[]) => (u4 > 0 ? lerp(140, 175, ease(u4)) : u3 > 0 ? lerp(60, 140, ease(u3)) : 60);
export const f1L = () => MODES.a / (2 * MODES.L);
export const f1T = (dPx: number) => (1.84 * MODES.a) / (Math.PI * (dPx / MODES.pxPerM));
const fX = (f: number) => MODES.fax.x0 + ((MODES.fax.x1 - MODES.fax.x0) * (Math.log10(f) - 2)) / (Math.log10(20000) - 2);
export const modesPlot = { X: fX };
const fmtF = (f: number) => (f >= 1000 ? `${(f / 1000).toFixed(1)} kHz` : `${Math.round(f)} Hz`);
const MD_TEXT = ['1L: along the chamber', '1T: around the port', 'The port burns out', '1T in the response band'];

export function modes(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const elapsed = MODES.ms.reduce((s, m, i) => s + m * (p[i] ?? 0), 0) / 1000;
  const psiL = 2 * Math.PI * 1.0 * elapsed;
  const psiT = 2 * Math.PI * 0.6 * elapsed;
  const D = portPx(p);
  const fT = f1T(D);
  const inBand = fT <= MODES.band[1];
  const ampL = k === 0 ? ease(seg(u, 0, 0.2)) : k === 1 ? lerp(1, 0.2, ease(seg(u, 0, 0.2))) : 0.2;
  let ampT = 0;
  if (k === 1) ampT = 0.6 * ease(seg(u, 0, 0.3));
  else if (k === 2) ampT = 0.6;
  else if (k === 3) ampT = inBand ? 0.6 + 0.4 * clamp01((MODES.band[1] - fT) / 300) : 0.6;
  const { side } = MODES;
  const H = 0.55 * D; // the port height in the side view
  const vL = Math.cos(psiL) * ampL; // the pressure at the head end
  return {
    grT: { y: side.cy - side.ri, height: r2(side.ri - H / 2) },
    grB: { y: r2(side.cy + H / 2), height: r2(side.ri - H / 2) },
    waveP: { opacity: r2(Math.max(0, vL)) },
    waveN: { opacity: r2(Math.max(0, -vL)) },
    portEnd: { r: r2(D / 2) },
    waveT: { r: r2(D / 2), opacity: r2(ampT) },
    gradT: { gradientTransform: `rotate(${r2(((psiT * 180) / Math.PI) % 360)} 0.5 0.5)` },
    tMark: { transform: `translate(${r2(fX(fT))} 0)` },
    tLab: { text: `1T ${fmtF(fT)}` },
    dLab: { text: `port ⌀ ${(D / MODES.pxPerM).toFixed(2)} m` },
    stat: { text: MD_TEXT[k] },
    grow: { opacity: k === 3 && inBand ? 1 : 0 },
  };
}
/** The radial shape of the 1T pressure, J1(1.841 x) ÷ J1(1.841), with x = r/R: zero at the centre and 1 at the wall. */
export const modeT = (x: number) => {
  const j1 = (z: number) => {
    let t = z / 2;
    let sum = t;
    for (let m = 1; m < 12; m++) sum += t *= (-z * z) / (4 * m * (m + 1));
    return sum;
  };
  return j1(1.841 * x) / j1(1.841);
};

// ---------------------------------------------------------------------------------------------------------------------
// 19. Why a cold grain cracks at the bore (motor/propellant-grain)
// ---------------------------------------------------------------------------------------------------------------------
// The two formulas of the page. The inputs are for this example only; the allowable comes from the propellant data.
export const COOL = {
  ms: [2000, 3000, 2800, 3400],
  ap: 1e-4,
  ac: 1.2e-5,
  tCure: 50,
  tCold: -30,
  eCase: 0.0042, // the hoop strain of the case at the firing pressure
  eZ: 0.001,
  pK: 0.0023, // p / K of the propellant
  allow: 0.11,
  cross: { cx: 210, cy: 172, b: 120, case: 128 }, // the outside of the grain is the inside of the case
  bars: { x0: 500, w: 300, max: 0.16 },
};
export const coolStrain = (m: number, dT: number) => 1.5 * (COOL.ap - COOL.ac) * Math.abs(dT) * (m * m - 1);
export const ignStrain = (m: number) => m * m * COOL.eCase + ((m * m - 1) / 2) * (COOL.eZ + COOL.pK);
export const coolAt = (p: number[]) => {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const T = k === 0 ? COOL.tCure : k === 1 ? lerp(COOL.tCure, COOL.tCold, ease(u)) : COOL.tCold;
  const m = k <= 1 ? 2 : k === 2 ? lerp(2, 3, ease(u)) : 3;
  const cool = coolStrain(m, T - COOL.tCure);
  const ign = k === 3 ? ignStrain(m) * ease(seg(u, 0, 0.5)) : 0;
  return { k, T, m, cool, ign, total: cool + ign, crack: cool + ign > COOL.allow };
};
const CL_TEXT = ['Cure: no strain', 'Cool to storage', 'A smaller bore', 'Cold firing'];

export function cool(p: number[]): State {
  const { k, T, m, cool: ec, ign, total, crack } = coolAt(p);
  const { cross, bars } = COOL;
  const a = (cross.b / m) * (1 + 2.5 * total);
  const ratio = total / COOL.allow;
  const col = ratio >= 1 ? 'var(--rd-accent)' : ratio > 0.6 ? 'var(--rd-warn)' : 'var(--rd-ok)';
  const bw = (e: number) => r2((bars.w * e) / bars.max);
  return {
    bore: { r: r2(a), stroke: col },
    bore0: { r: r2(cross.b / m), opacity: r2(clamp01(total / 0.01)) },
    cureLab: { opacity: r2(clamp01(total / 0.01)) },
    crack: { opacity: crack ? 1 : 0, transform: `translate(${cross.cx} ${cross.cy}) scale(${r2(a / 40)})` },
    therm: { y: r2(250 - ((T + 40) / 100) * 150), height: r2(((T + 40) / 100) * 150) },
    tLab: { text: `${T < -0.5 ? '−' : ''}${Math.abs(Math.round(T))} °C` },
    mLab: { text: `m = b/a = ${m.toFixed(1)}` },
    bCool: { width: bw(ec) },
    bIgn: { x: r2(bars.x0 + (bars.w * ec) / bars.max), width: bw(ign) },
    vCool: { text: `cool-down ${(100 * ec).toFixed(1)}%` },
    // each value is below its part of the bar
    vIgn: { text: `ignition ${(100 * ign).toFixed(1)}%`, x: r2(bars.x0 + Math.max(122, (bars.w * ec) / bars.max)), opacity: r2(clamp01(ign / 0.005)) },
    vTot: { text: `total ${(100 * total).toFixed(1)}%`, fill: col },
    stat: { text: crack ? 'Cold firing: the bore cracks' : CL_TEXT[k] },
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// 20. What a pass of the proof test says about cracks (verify/proof-testing): the critical depth falls as the pressure
// rises
// ---------------------------------------------------------------------------------------------------------------------
// The proof test is the acceptance test of each case (SMC-S-006: NDE, proof and leak check). A pass also rules out any
// crack deeper than the critical depth at proof. The life analysis of a motor case starts from the crack that NDE can
// miss. The stresses, the toughness, the proof factor, the NDE depth and the life are the worked example of the page
// (for this example only).
export const PROOF = {
  ms: [4400, 2800, 4000, 4400],
  K: 70, // MPa√m, warm
  Y: 1.12,
  sMeop: 1094, // the hoop stress at MEOP, MPa
  R: 1.1, // the proof factor of the worked example
  cold: 0.8, // the toughness on a cold day, as a fraction of the warm toughness
  ndt: 1.27, // mm: the crack that the NDE method of the example finds with 90 % probability at 95 % confidence
  life: 105, // pressurisations from the proof limit to the critical depth at MEOP (the worked example of the page)
  x0: 80,
  x1: 700,
  y0: 316, // the depth axis: 0 mm
  ky: 120, // px per mm
  aMax: 1.6,
  qy0: 108, // the pressure strip: no pressure
  kq: 50, // px per MEOP
  tl: { ramp: 0.3, hold: 0.42, rel: 0.5, sv0: 0.56, sv1: 0.7 },
};
/** The critical crack depth (mm) at the stress s (MPa), for the toughness K (MPa√m): (1/π)(K/Yσ)². */
export const critDepth = (K: number, s: number) => (1000 / Math.PI) * (K / (PROOF.Y * s)) ** 2;
/** The pressure, as a fraction of MEOP, along the time axis of the plot (tau from 0 to 1). */
export const proofQ = (tau: number) => {
  const { ramp, hold, rel, sv0, sv1 } = PROOF.tl;
  if (tau <= 0) return 0;
  if (tau < ramp) return PROOF.R * (1 - (1 - tau / ramp) ** 2);
  if (tau < hold) return PROOF.R;
  if (tau < rel) return PROOF.R * (1 - (tau - hold) / (rel - hold));
  if (tau < sv0) return 0;
  if (tau < sv1) return 1 - (1 - (tau - sv0) / (sv1 - sv0)) ** 2;
  return 1;
};
/** The critical depth (mm) along the time axis. The proof test is warm; kS is the toughness ratio in service. */
export const proofCeil = (tau: number, kS = 1) => {
  const q = proofQ(tau);
  if (q <= 0) return Infinity;
  return critDepth(PROOF.K * (tau >= PROOF.tl.rel ? kS : 1), PROOF.sMeop * q);
};
/** Where on the time axis a crack of depth a (mm) fails: in the proof ramp, in the service ramp, or never. */
export const proofFail = (a: number, kS = 1) => {
  const { ramp, sv0, sv1 } = PROOF.tl;
  const qf = Math.sqrt(critDepth(PROOF.K, PROOF.sMeop) / a); // the pressure (× MEOP) at which it fails, warm
  if (qf <= PROOF.R) return ramp * (1 - Math.sqrt(1 - qf / PROOF.R));
  if (kS * qf <= 1) return sv0 + (sv1 - sv0) * (1 - Math.sqrt(1 - kS * qf));
  return Infinity;
};
export const proofAt = (p: number[]) => {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const { rel } = PROOF.tl;
  let tau = 1;
  let kS = 1;
  if (k === 0) tau = 0.36 * u;
  else if (k === 1) tau = lerp(0.36, rel, u);
  else if (k === 2) tau = lerp(rel, 1, u);
  else if (u < 0.15) tau = lerp(1, rel, ease(u / 0.15)); // go back to the end of the proof test
  else {
    tau = lerp(rel, 1, (u - 0.15) / 0.85); // and put the same cases into service on a cold day
    kS = PROOF.cold;
  }
  return { k, u, tau, kS };
};
const prX = (tau: number) => PROOF.x0 + (PROOF.x1 - PROOF.x0) * tau;
const prY = (a: number) => PROOF.y0 - PROOF.ky * a;
const prQY = (q: number) => PROOF.qy0 - PROOF.kq * q;
export const proofPlot = { X: prX, Y: prY, QY: prQY };
// the time samples of the curves: close together where the pressure or the critical depth changes quickly
const PR_TAUS = (() => {
  const out: number[] = [];
  const run = (a: number, b: number, d: number) => {
    for (let i = 0; a + i * d < b - 1e-9; i++) out.push(a + i * d);
  };
  run(0, 0.14, 0.01);
  run(0.14, 0.3, 0.0016);
  run(0.3, 0.42, 0.06);
  run(0.42, 0.45, 0.002);
  run(0.45, 0.56, 0.0275);
  run(0.56, 0.7, 0.0014);
  run(0.7, 1, 0.1);
  out.push(1);
  return out;
})();
const PR_TEXT = ['The acceptance test of the case', 'What a pass rules out', 'In service: the starting crack', 'A cold day: lower toughness'];

export function proof(p: number[]): State {
  const { k, u, tau, kS } = proofAt(p);
  const { aMax, ndt, life } = PROOF;
  const aS = critDepth(PROOF.K, PROOF.R * PROOF.sMeop);
  const aC = critDepth(PROOF.K * PROOF.cold, PROOF.sMeop);
  const top = prY(aMax);
  const taus = PR_TAUS.filter((t) => t < tau);
  taus.push(tau);
  const pres: string[] = [];
  const fill: string[] = [`M${prX(0)},${top}`];
  const line: string[] = [];
  let open = false;
  for (const t of taus) {
    const x = r2(prX(t));
    pres.push(`${x},${r2(prQY(proofQ(t)))}`);
    const c = proofCeil(t, kS);
    if (c < aMax) {
      if (!open) fill.push(`L${x},${top}`);
      fill.push(`L${x},${r2(prY(c))}`);
      line.push(`${open ? 'L' : 'M'}${x},${r2(prY(c))}`);
      open = true;
    } else if (open) {
      fill.push(`L${x},${top}`);
      open = false;
    }
  }
  fill.push(`L${r2(prX(tau))},${top} Z`);
  const warm = k === 3 ? r2(seg(u, 0.15, 0.3)) : 0;
  const s: State = {
    pres: { d: `M${pres.join(' L')}` },
    ceilFill: { d: fill.join(' ') },
    ceilLine: { d: line.length ? line.join(' ') : 'M0,0' },
    proofLab: { opacity: r2(clamp01((tau - 0.26) / 0.04)) },
    meopLab: { opacity: r2(clamp01((tau - 0.66) / 0.04)) },
    screen: { opacity: k === 0 ? 0 : k === 1 ? r2(seg(u, 0.1, 0.4)) : 1 },
    critLab: { opacity: k === 2 ? r2(clamp01((tau - 0.66) / 0.04)) : warm, text: k === 3 ? '1.04 warm' : '1.04 critical' },
    warm: { opacity: warm },
    coldLab: { opacity: k === 3 && kS < 1 ? r2(clamp01((tau - 0.64) / 0.06)) : 0 },
    room: { opacity: k === 2 ? r2(seg(u, 0.75, 0.95)) : 0 },
    ndeMark: { opacity: k === 2 ? r2(seg(u, 0.75, 0.95)) : 0 },
    stat: { text: PR_TEXT[k] },
    count: {
      text:
        k === 0
          ? tau < 0.3
            ? `proof test: ${proofQ(tau).toFixed(2)} × MEOP`
            : 'the case held proof: no leak, no deformation'
          : k === 1
            ? `a pass rules out any crack deeper than ${aS.toFixed(2)} mm`
            : k === 2
              ? `from NDE (${ndt.toFixed(2)} mm): no life · from the proof limit: ≈ ${life} pressurisations`
              : `cold: ${aC.toFixed(2)} mm critical, below the ${aS.toFixed(2)} mm proof limit`,
    },
  };
  return s;
}

// ---------------------------------------------------------------------------------------------------------------------
// 21. Why a net of fibres goes to 54.7° (motor/composite-cases): netting analysis
// ---------------------------------------------------------------------------------------------------------------------
// Ideal nets: the fibres do not stretch and there is no resin. The 30° angle is for illustration only.
export const NET = {
  ms: [3800, 2800, 3400, 3000],
  a0: 30,
  magic: (Math.atan(Math.SQRT2) * 180) / Math.PI, // 54.74°: tan²α = 2
  cx: 205,
  rows: [92, 184, 272],
  L0: 300, // a 30° net as drawn: its length and diameter
  D0: 44,
  starts: 6, // the fibre starts in each direction
  bar: { x0: 560, k: 88, h: 14 },
  hoopT: 3, // the thickness of the hoop layer as drawn, px
  stripe: 6, // the spacing of the hoop windings as drawn, px
};
/** The hoop load that a net of helicals at α carries, as a multiple of the axial load: tan²α. A cylinder needs 2. */
export const netRatio = (aDeg: number) => Math.tan((aDeg * Math.PI) / 180) ** 2;
/** The length and the diameter of the 30° net when its angle is α. The fibres do not stretch: L ∝ cos α, D ∝ sin α. */
export const netSize = (aDeg: number) => {
  const a = (aDeg * Math.PI) / 180;
  const a0 = (NET.a0 * Math.PI) / 180;
  return { L: (NET.L0 * Math.cos(a)) / Math.cos(a0), D: (NET.D0 * Math.sin(a)) / Math.sin(a0) };
};
/** The front half of the helicals of a tube in side view: one path for +α and one for −α. */
export const netPaths = (cy: number, L: number, D: number, aDeg: number) => {
  const a = (aDeg * Math.PI) / 180;
  const R = D / 2;
  const pitch = (Math.PI * D) / Math.tan(a); // the axial advance of one turn
  const xl = NET.cx - L / 2;
  const xr = NET.cx + L / 2;
  const step = pitch / NET.starts;
  return [1, -1].map((dir) => {
    const segs: string[] = [];
    for (let m = -2; xl + m * step <= xr + pitch / 4; m++) {
      const xc = xl + m * step; // where this fibre crosses the centreline of the front face
      const tA = (dir * 2 * Math.PI * (xl - xc)) / pitch;
      const tB = (dir * 2 * Math.PI * (xr - xc)) / pitch;
      const lo = Math.max(-Math.PI / 2, Math.min(tA, tB));
      const hi = Math.min(Math.PI / 2, Math.max(tA, tB));
      if (hi - lo < 1e-6) continue;
      const pts: string[] = [];
      for (let i = 0; i <= 8; i++) {
        const th = lo + ((hi - lo) * i) / 8;
        pts.push(`${r2(xc + (dir * pitch * th) / (2 * Math.PI))},${r2(cy - R * Math.sin(th))}`);
      }
      segs.push(`M${pts.join(' L')}`);
    }
    return segs.join(' ');
  });
};
export const netAt = (p: number[]) => {
  const k = stageOf(p);
  const [u1 = 0, u2 = 0, u3 = 0, u4 = 0] = p;
  return {
    k,
    aA: lerp(NET.a0, NET.magic, ease(seg(u1, 0.15, 1))),
    pA: ease(seg(u1, 0, 0.25)),
    pB: ease(seg(u2, 0, 0.35)),
    hoop: ease(seg(u3, 0.1, 1)), // the hoop layer wound on tube C, in two passes
    pC: ease(seg(u4, 0, 0.35)),
  };
};
const NT_TEXT = ['The 30° net gets shorter and fatter', 'The 54.7° net does not move', 'The boss sets 30°: add hoops', 'With hoops, the case keeps its shape'];
const ntTube = (cy: number, L: number, D: number) => ({ x: r2(NET.cx - L / 2), y: r2(cy - D / 2), width: r2(L), height: r2(D) });

export function net(p: number[]): State {
  const { k, aA, pA, pB, hoop, pC } = netAt(p);
  const { rows, bar, cx, L0, D0, hoopT, stripe } = NET;
  const A = netSize(aA);
  const B = netSize(NET.magic);
  const [aP, aM] = netPaths(rows[0], A.L, A.D, aA);
  const [bP, bM] = netPaths(rows[1], B.L, B.D, NET.magic);
  const [cP, cM] = netPaths(rows[2], L0, D0, NET.a0);
  // the α mark on tube A, at a crossing on the centreline near the middle
  const pitchA = (Math.PI * A.D) / Math.tan((aA * Math.PI) / 180);
  const xa = cx - A.L / 2 + (4 * pitchA) / NET.starts;
  const ta = (aA * Math.PI) / 360;
  // the hoop layer of tube C: two passes of the carriage, the second between the windings of the first
  const xl = cx - L0 / 2;
  const xr = cx + L0 / 2;
  const car = hoop < 0.5 ? lerp(xl, xr, hoop / 0.5) : lerp(xr, xl, (hoop - 0.5) / 0.5);
  const t = hoopT * hoop;
  const yT = r2(rows[2] - D0 / 2 - t);
  const yB = r2(rows[2] + D0 / 2 + t);
  const pass1: string[] = [];
  const pass2: string[] = [];
  for (let x = xl + stripe / 4; x < xr; x += stripe) {
    if (hoop > 0 && (hoop >= 0.5 || x <= car)) pass1.push(`M${r2(x)},${yT} V${yB}`);
    const x2 = x + stripe / 2;
    if (hoop > 0.5 && x2 < xr && x2 >= car) pass2.push(`M${r2(x2)},${yT} V${yB}`);
  }
  const hel = netRatio(NET.a0);
  const rA = netRatio(aA);
  const hoopPart = (2 - hel) * hoop;
  const tint = (q: number) => ({ 'fill-opacity': r2(0.03 + 0.13 * q) });
  return {
    stat: { text: NT_TEXT[k] },
    ghostA: { opacity: pA > 0 ? 1 : 0 },
    bodyA: ntTube(rows[0], A.L, A.D),
    tintA: { ...ntTube(rows[0], A.L, A.D), ...tint(pA) },
    netAp: { d: aP },
    netAm: { d: aM },
    outA: ntTube(rows[0], A.L, A.D),
    axA: { x1: r2(cx - A.L / 2 - 10), x2: r2(cx + A.L / 2 + 10) },
    angA: { d: `M${r2(xa + 18)},${rows[0]} A18,18 0 0 0 ${r2(xa + 18 * Math.cos(2 * ta))},${r2(rows[0] - 18 * Math.sin(2 * ta))}` },
    angLab: { x: r2(xa + 25 * Math.cos(ta)), y: r2(rows[0] - 25 * Math.sin(ta) + 4) },
    tintB: { ...ntTube(rows[1], B.L, B.D), ...tint(pB) },
    netBp: { d: bP },
    netBm: { d: bM },
    tintC: { ...ntTube(rows[2], L0, D0), ...tint(pC) },
    netCp: { d: cP },
    netCm: { d: cM },
    hoop1: { d: pass1.length ? pass1.join(' ') : 'M0,0' },
    hoop2: { d: pass2.length ? pass2.join(' ') : 'M0,0' },
    outC: { x: r2(xl), y: yT, width: L0, height: r2(D0 + 2 * t) },
    carriage: { transform: `translate(${r2(car)} ${r2(yT)})`, opacity: k === 2 && hoop > 0 && hoop < 1 ? 1 : 0 },
    barA: { width: r2(Math.min(3, rA) * bar.k) },
    valA: { x: r2(bar.x0 + Math.min(3, rA) * bar.k + 6), text: rA.toFixed(2) },
    subA: { text: `α = ${aA.toFixed(1)}°${aA > NET.magic - 0.05 ? ': shorter, fatter' : ''}` },
    subB: { text: pB > 0.95 ? 'pressurised: no change' : 'α = 54.7°' },
    barC2: { width: r2(hoopPart * bar.k) },
    valC: { x: r2(bar.x0 + (hel + hoopPart) * bar.k + 6), text: hoop > 0 ? `${hel.toFixed(2)} + ${hoopPart.toFixed(2)}` : hel.toFixed(2) },
    subC: { text: hoop === 0 ? 'helicals only' : pC > 0.95 ? 'pressurised: no change' : '+ hoops at 90°' },
  };
}
/** The outline of tube A before the pressure, drawn dashed. */
export const netGhost = { x: NET.cx - NET.L0 / 2, y: NET.rows[0] - NET.D0 / 2, width: NET.L0, height: NET.D0 };

// ---------------------------------------------------------------------------------------------------------------------
// 22. The thermal cycle of a weld and its heat-affected zone (make/welding)
// ---------------------------------------------------------------------------------------------------------------------
// A point heat source that moves over a thick plate (Rosenthal). The conductivity follows the (6700 − 5 T0) term of the
// EN 1011-2 thick-plate equation, so the cooling times agree with that equation. The inputs are for illustration only.
export const WELD = {
  ms: [4400, 4200, 2800, 3800],
  Q: 1.5e6, // the heat input, J/m (1.5 kJ/mm)
  v: 0.004, // the travel speed, m/s
  rc: 5e6, // the heat capacity of steel per volume, J/(m³·K)
  Tm: 1500,
  Tcg: 1100,
  Ac3: 850,
  Ac1: 720,
  T0: 20,
  Tpre: 200,
  pts: [7.1, 8.3, 9.35], // mm from the weld line
  ang: 60, // the points sit on a ray at this angle below the surface, degrees
  plan: { x0: 30, x1: 390, cy: 94, h: 46, xMin: -45, k: 4.6 },
  sec: { cx: 210, cy: 188, k: 12, rMax: 12, rings: 40 },
  plot: { x0: 480, x1: 830, y0: 290, y1: 50, tMin: -4, tMax: 30, TMax: 1700 },
};
const wdK = (T0: number) => 1e6 / (2 * Math.PI * (6700 - 5 * T0));
const wdLam = (T0: number) => (WELD.v * WELD.rc) / (2 * wdK(T0)); // v / 2a
/** The temperature (°C) on the surface at r (m) from the weld line, where the arc has gone xi (m) past the point (xi < 0). */
export const weldT = (xi: number, r: number, T0: number) => {
  const R = Math.max(Math.hypot(xi, r), 1e-6);
  return T0 + ((WELD.Q * WELD.v) / (2 * Math.PI * wdK(T0) * R)) * Math.exp(-wdLam(T0) * (xi + R));
};
/** The thermal cycle at section A–A, rMm from the weld line, t seconds after the arc passes it. */
export const weldCycle = (t: number, rMm: number, T0: number) => weldT(-WELD.v * t, rMm / 1000, T0);
/** The curve of the peaks, parametrised by the distance R from the arc at the peak. */
const wdPeakR = (R: number, T0: number) => {
  const lam = wdLam(T0);
  const s = (lam * R * R) / (1 + lam * R); // how far the arc is past the point at the peak
  return {
    r: Math.sqrt(Math.max(0, R * R - s * s)),
    T: T0 + ((WELD.Q * WELD.v) / (2 * Math.PI * wdK(T0) * R)) * Math.exp(-lam * (R - s)),
    t: s / WELD.v,
  };
};
/** The peak temperature (°C) at rMm from the weld line, and when it occurs (s after the arc passes). */
export const weldPeak = (rMm: number, T0: number) => {
  const r = rMm / 1000;
  let lo = r;
  let hi = 1;
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2;
    if (wdPeakR(m, T0).r < r) lo = m;
    else hi = m;
  }
  return wdPeakR((lo + hi) / 2, T0);
};
/** The distance (mm) from the weld line at which the peak temperature is Tp: the edge of a band. */
export const weldRadius = (Tp: number, T0: number) => {
  let lo = 1e-6;
  let hi = 1;
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2;
    if (wdPeakR(m, T0).T > Tp) lo = m;
    else hi = m;
  }
  return wdPeakR((lo + hi) / 2, T0).r * 1000;
};
/** When the cycle at rMm falls through T after its peak (s), or NaN if it never gets to T. */
export const weldCross = (rMm: number, T: number, T0: number) => {
  const pk = weldPeak(rMm, T0);
  if (pk.T <= T) return NaN;
  let lo = pk.t;
  let hi = 400;
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2;
    if (weldCycle(m, rMm, T0) > T) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
};
/** The EN 1011-2 cooling time for thick plate (F3 = 1), s: the equation on the page. */
export const t85en = (Qkj: number, T0: number) => (6700 - 5 * T0) * Qkj * (1 / (500 - T0) - 1 / (800 - T0));
/** The outline of the isotherm Ti on the surface, in px about the arc, in the top view (the plate starts at 20 °C). */
export const weldIso = (Ti: number) => {
  const T0 = WELD.T0;
  const lam = wdLam(T0);
  const c = ((Ti - T0) * 2 * Math.PI * wdK(T0)) / (WELD.Q * WELD.v);
  let lo = 1e-7;
  let hi = 1 / c;
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2; // the front tip: 2 lam R + ln(cR) = 0
    if (2 * lam * m + Math.log(c * m) < 0) lo = m;
    else hi = m;
  }
  const Rf = (lo + hi) / 2;
  const k = WELD.plan.k * 1000;
  const up: string[] = [];
  const dn: string[] = [];
  for (let i = 0; i <= 40; i++) {
    const R = Rf + (1 / c - Rf) * ((1 - Math.cos((Math.PI * i) / 40)) / 2);
    const xi = -R - Math.log(c * R) / lam;
    const y = Math.sqrt(Math.max(0, R * R - xi * xi));
    up.push(`${r2(xi * k)},${r2(-y * k)}`);
    dn.push(`${r2(xi * k)},${r2(y * k)}`);
  }
  return `M${up.join(' L')} L${dn.reverse().join(' L')} Z`;
};
/** A half ring below the surface of the section, between r0 and r1 (px). */
export const halfRing = (r0: number, r1: number) => {
  const { cx, cy } = WELD.sec;
  const a = `M${r2(cx - r1)},${cy} A${r2(r1)},${r2(r1)} 0 0 0 ${r2(cx + r1)},${cy}`;
  return r0 <= 0 ? `${a} Z` : `${a} L${r2(cx + r0)},${cy} A${r2(r0)},${r2(r0)} 0 0 1 ${r2(cx - r0)},${cy} Z`;
};
const wdX = (t: number) => WELD.plot.x0 + ((WELD.plot.x1 - WELD.plot.x0) * (t - WELD.plot.tMin)) / (WELD.plot.tMax - WELD.plot.tMin);
const wdY = (T: number) => WELD.plot.y0 - ((WELD.plot.y0 - WELD.plot.y1) * T) / WELD.plot.TMax;
const wdPX = (xMm: number) => WELD.plan.x0 + (xMm - WELD.plan.xMin) * WELD.plan.k;
export const weldPlot = { X: wdX, Y: wdY, PX: wdPX };
/** The thermal cycles of the three points, drawn up to the time tEnd. */
export const weldCurve = (rMm: number, T0: number, tEnd: number) => {
  const pts: string[] = [];
  for (let t = WELD.plot.tMin; t < tEnd; t += 0.2) pts.push(`${r2(wdX(t))},${r2(wdY(weldCycle(t, rMm, T0)))}`);
  pts.push(`${r2(wdX(tEnd))},${r2(wdY(weldCycle(tEnd, rMm, T0)))}`);
  return `M${pts.join(' L')}`;
};
export const weldAt = (p: number[]) => {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const t = k === 0 ? lerp(WELD.plot.tMin, 6, u) : k === 1 ? lerp(6, WELD.plot.tMax, u) : WELD.plot.tMax;
  const T0 = k === 3 ? lerp(WELD.T0, WELD.Tpre, ease(seg(u, 0, 0.8))) : WELD.T0;
  const bands = k >= 2 ? (k === 2 ? ease(seg(u, 0, 0.5)) : 1) : 0;
  return { k, u, t, T0, bands };
};
const WD_TEXT = ['The arc moves along the joint', 'Each point gets one thermal cycle', 'The peak sets the band', 'Preheat: slower cooling'];

export function weld(p: number[]): State {
  const { k, u, t, T0, bands } = weldAt(p);
  const { plan, sec, pts } = WELD;
  const xArc = wdPX(WELD.v * t * 1000);
  const rf = weldRadius(WELD.Tm, T0);
  const ring = (rMm: number) => rMm * sec.k;
  const r1100 = weldRadius(WELD.Tcg, T0);
  const r3 = weldRadius(WELD.Ac3, T0);
  const r1 = weldRadius(WELD.Ac1, T0);
  const solid = clamp01((t - 2) / 3); // the weld metal has frozen behind the arc
  const t8 = weldCross(pts[0], 800, T0);
  const t5 = weldCross(pts[0], 500, T0);
  const s: State = {
    stat: { text: WD_TEXT[k] },
    bead: { width: r2(Math.max(0, Math.min(plan.x1, xArc) - plan.x0)), y: r2(plan.cy - rf * plan.k), height: r2(2 * rf * plan.k) },
    iso: { transform: `translate(${r2(xArc)} ${plan.cy})` },
    arc: { transform: `translate(${r2(xArc)} ${plan.cy})`, opacity: xArc < plan.x1 - 2 ? 1 : 0 },
    preTint: { 'fill-opacity': r2((0.85 * (T0 - WELD.T0)) / (WELD.Tm - WELD.T0)) },
    secTint: { 'fill-opacity': r2((0.85 * (T0 - WELD.T0)) / (WELD.Tm - WELD.T0)) },
    cap: { opacity: r2(clamp01(t / 1.5)), d: `M${r2(sec.cx - ring(rf))},${sec.cy} Q${sec.cx},${sec.cy - 30} ${r2(sec.cx + ring(rf))},${sec.cy} Z` },
    fz: { d: halfRing(0, ring(rf)), 'fill-opacity': r2(0.28 * solid) },
    wmLab: { opacity: r2(solid) },
    bCG: { d: halfRing(ring(rf), ring(r1100)), opacity: r2(bands) },
    bFG: { d: halfRing(ring(r1100), ring(r3)), opacity: r2(bands) },
    bIC: { d: halfRing(ring(r3), ring(r1)), opacity: r2(bands) },
    thr: { opacity: r2(bands) },
    pLab: { text: `plate at ${Math.round(T0)} °C` },
    bG: { opacity: r2(Number.isFinite(t5) ? clamp01((t - t5) / 1.2) : 0) },
    b8: { x1: r2(wdX(t8)), x2: r2(wdX(t8)), y1: r2(wdY(800)) },
    b5: { x1: r2(wdX(t5)), x2: r2(wdX(t5)), y1: r2(wdY(500)) },
    bh: { x1: r2(wdX(t8)), x2: r2(wdX(t5)) },
    bLab: { x: r2((wdX(t8) + wdX(t5)) / 2), text: `t8/5 = ${(t5 - t8).toFixed(1)} s` },
  };
  // the glow of the section: the stops of a radial gradient, one for each step of the distance from the weld line
  for (let i = 0; i <= sec.rings; i++) {
    const T = weldCycle(t, (i * sec.rMax) / sec.rings, T0);
    s[`gs${i}`] = { 'stop-opacity': r2(0.85 * clamp01((T - T0) / (WELD.Tm - T0))) };
  }
  pts.forEach((r, i) => {
    const pk = weldPeak(r, T0);
    s[`c${i}`] = { d: weldCurve(r, T0, t) };
    s[`g${i}`] = { opacity: k === 3 ? r2(seg(u, 0, 0.2)) : 0 };
    s[`k${i}`] = { transform: `translate(${r2(wdX(pk.t))} ${r2(wdY(pk.T))})`, opacity: t >= pk.t ? 1 : 0 };
  });
  return s;
}

// ---------------------------------------------------------------------------------------------------------------------
// 23. How a quench leaves residual stress, and why machining one face bends the part (materials/residual-stress)
// ---------------------------------------------------------------------------------------------------------------------
// A 50 mm plate of a heat-treatable aluminium alloy, quenched from 480 °C into water. One-dimensional conduction through
// the thickness, and an elastic–plastic alloy whose yield strength falls with temperature, with a little kinematic
// hardening. The plate stays flat, so the strain along it is the same at all depths, and the stresses balance. The
// stress is the same in the two directions along the plate. Typical values, for illustration only. Solved once, on
// first use. The machining is done after ageing, when the alloy is strong, so the stresses balance again elastically.
export const QUENCH = {
  ms: [3800, 5000, 3400, 3600],
  h: 25, // half the thickness, mm
  T0: 480, // the solution treatment, °C
  Tw: 20, // the water, °C
  k: 160, // W/(m·K)
  rhoc: 2.69e6, // J/(m³·K)
  htc: 15000, // W/(m²·K)
  alpha: 24e-6, // 1/K
  nu: 0.33,
  H: 500, // the kinematic hardening, MPa
  sy: [10, 200, 1.5], // the yield strength of the as-quenched alloy at 480 °C and at 20 °C (MPa), and the exponent
  n: 40, // nodes across half the thickness
  tEnd: 120, // s
  t1: 0.6, // the end of stage 1, s
  cut: 10, // mm machined off each face
  len: 500, // the length of the plate, mm
  bowX: 5, // the bow is drawn this many times larger
  plate: { x0: 34, x1: 304, y0: 74, k: 3.2 }, // the side view: k px for each mm through the thickness
  plot: { x0: 384, x1: 724, sMax: 250 }, // the stress axis, ±sMax MPa
};
type QuenchModel = { t: number[]; T: Float32Array[]; s: Float32Array[]; y: Int8Array[] };
let qnCache: QuenchModel | null = null;
/** The yield strength (MPa) of the as-quenched alloy at T (°C). */
export const quenchYield = (T: number) => {
  const [hot, rt, e] = QUENCH.sy;
  return hot + (rt - hot) * Math.max(0, (QUENCH.T0 - T) / (QUENCH.T0 - QUENCH.Tw)) ** e;
};
/** The biaxial modulus E/(1 − ν), MPa, at T (°C). */
const qnE = (T: number) => (72000 - 50 * (T - 20)) / (1 - QUENCH.nu);
export const quenchModel = (): QuenchModel => {
  if (qnCache) return qnCache;
  const { n, h, T0, Tw, k, rhoc, htc, alpha, H, tEnd } = QUENCH;
  const dy = h / 1000 / n;
  const a = k / rhoc;
  const Bi = (htc * dy) / k;
  const T = new Float64Array(n + 1).fill(T0);
  const ep = new Float64Array(n + 1); // the plastic strain along the plate
  const X = new Float64Array(n + 1); // the back stress
  const E = new Float64Array(n + 1);
  const th = new Float64Array(n + 1);
  const lim = new Float64Array(n + 1);
  const A = new Float64Array(n + 1);
  const B = new Float64Array(n + 1);
  const C = new Float64Array(n + 1);
  const R = new Float64Array(n + 1);
  const w = Array.from({ length: n + 1 }, (_, i) => (i === 0 || i === n ? 0.5 : 1) / n);
  const out: QuenchModel = { t: [0], T: [Float32Array.from(T)], s: [new Float32Array(n + 1)], y: [new Int8Array(n + 1)] };
  // the stress at node i for the strain e along the plate: the stress, the plastic increment and the tangent
  const node = (i: number, e: number): [number, number, number] => {
    const tr = E[i] * (e - th[i] - ep[i]);
    const f = Math.abs(tr - X[i]) - lim[i];
    if (f <= 0) return [tr, 0, E[i]];
    const d = (Math.sign(tr - X[i]) * f) / (E[i] + H);
    return [tr - E[i] * d, d, (E[i] * H) / (E[i] + H)];
  };
  const force = (e: number): [number, number] => {
    let F = 0;
    let dF = 0;
    for (let i = 0; i <= n; i++) {
      const [s, , tg] = node(i, e);
      F += w[i] * s;
      dF += w[i] * tg;
    }
    return [F, dF];
  };
  let t = 0;
  let e0 = 0;
  while (t < tEnd - 1e-9) {
    const dt = t < 2 ? 0.01 : t < 10 ? 0.02 : t < 40 ? 0.05 : 0.2;
    const Fo = (a * dt) / (dy * dy);
    // implicit conduction: the mid-plane is a plane of symmetry, and the surface loses heat to the water
    for (let i = 0; i <= n; i++) {
      A[i] = i === 0 ? 0 : i === n ? -2 * Fo : -Fo;
      C[i] = i === 0 ? -2 * Fo : i === n ? 0 : -Fo;
      B[i] = 1 + 2 * Fo + (i === n ? 2 * Fo * Bi : 0);
      R[i] = T[i] + (i === n ? 2 * Fo * Bi * Tw : 0);
    }
    for (let i = 1; i <= n; i++) {
      const m = A[i] / B[i - 1];
      B[i] -= m * C[i - 1];
      R[i] -= m * R[i - 1];
    }
    T[n] = R[n] / B[n];
    for (let i = n - 1; i >= 0; i--) T[i] = (R[i] - C[i] * T[i + 1]) / B[i];
    t += dt;
    for (let i = 0; i <= n; i++) {
      E[i] = qnE(T[i]);
      th[i] = alpha * (T[i] - T0);
      lim[i] = quenchYield(T[i]);
    }
    // the strain along the plate that makes the net force zero: Newton, and bisection if Newton does not converge
    let ok = false;
    for (let it = 0; it < 30 && !ok; it++) {
      const [F, dF] = force(e0);
      if (Math.abs(F) < 1e-9) ok = true;
      else e0 -= F / dF;
    }
    if (!ok) {
      let lo = -0.05;
      let hi = 0.05;
      for (let it = 0; it < 80; it++) {
        const mid = (lo + hi) / 2;
        if (force(mid)[0] > 0) hi = mid;
        else lo = mid;
      }
      e0 = (lo + hi) / 2;
    }
    const s = new Float32Array(n + 1);
    const y = new Int8Array(n + 1);
    for (let i = 0; i <= n; i++) {
      const [si, d] = node(i, e0);
      ep[i] += d;
      X[i] += H * d;
      s[i] = si;
      y[i] = d > 0 ? 1 : d < 0 ? -1 : 0;
    }
    out.t.push(t);
    out.T.push(Float32Array.from(T));
    out.s.push(s);
    out.y.push(y);
  }
  qnCache = out;
  return out;
};
/** The temperatures (°C), the stresses (MPa) and the layers that yield now (+1 tension, −1 compression), from the
 * mid-plane (index 0) to the surface (index n), at the time t (s). */
export const quenchAt = (t: number) => {
  const m = quenchModel();
  let lo = 0;
  let hi = m.t.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (m.t[mid] <= t) lo = mid;
    else hi = mid;
  }
  const w = clamp01((t - m.t[lo]) / (m.t[hi] - m.t[lo]));
  const mix = (a: Float32Array, b: Float32Array) => Array.from(a, (x, j) => x + (b[j] - x) * w);
  return { T: mix(m.T[lo], m.T[hi]), s: mix(m.s[lo], m.s[hi]), y: Array.from(m.y[w < 0.5 ? lo : hi]) };
};
/** The plate after dTop and dBot (mm) are machined off its faces: the stresses balance again, with a bend. z is the
 * depth from the original top face (mm), kz the change of strain with depth (1/mm) and bow the sag at the middle (mm,
 * positive when the top face becomes concave). */
export const quenchCut = (dTop: number, dBot: number) => {
  const { n, h, len } = QUENCH;
  const m = quenchModel();
  const last = m.s[m.s.length - 1];
  const sAt = (z: number) => {
    const u = (Math.abs(z - h) / h) * n;
    const i = Math.min(n - 1, Math.floor(u));
    return last[i] + (last[i + 1] - last[i]) * (u - i);
  };
  const z0 = dTop;
  const z1 = 2 * h - dBot;
  const tr = z1 - z0;
  const zc = (z0 + z1) / 2;
  const N = 200;
  let F = 0;
  let M = 0;
  for (let j = 0; j <= N; j++) {
    const z = z0 + (tr * j) / N;
    const wt = ((j === 0 || j === N ? 0.5 : 1) * tr) / N;
    F += wt * sAt(z);
    M += wt * sAt(z) * (z - zc);
  }
  const Er = qnE(QUENCH.Tw);
  const e = -F / (Er * tr);
  const kz = (-12 * M) / (Er * tr ** 3);
  return { z0, z1, kz, bow: (kz * len * len) / 8, s: (z: number) => sAt(z) + Er * (e + kz * (z - zc)) };
};
export const quenchStage = (p: number[]) => {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const { t1, tEnd, cut } = QUENCH;
  const t = k === 0 ? t1 * u : k === 1 ? t1 * (tEnd / t1) ** u : tEnd;
  const dTop = k < 2 ? 0 : k === 2 ? cut * ease(u) : cut;
  const dBot = k < 3 ? 0 : cut * ease(u);
  return { k, u, t, dTop, dBot };
};
type QnRow = { z: number; s: number; lim: number; y: number };
/** The stress profile from the top face to the bottom face at the moment of the animation, the bow and the
 * temperatures from the mid-plane to the surface. */
export const quenchProfile = (p: number[]) => {
  const { k, t, dTop, dBot } = quenchStage(p);
  const { n, h, Tw } = QUENCH;
  const rows: QnRow[] = [];
  let bow = 0;
  let T: number[];
  if (k < 2) {
    const at = quenchAt(t);
    T = at.T;
    for (let i = 0; i <= 2 * n; i++) {
      const j = Math.abs(n - i);
      rows.push({ z: (i * h) / n, s: at.s[j], lim: quenchYield(at.T[j]), y: at.y[j] });
    }
  } else {
    const c = quenchCut(dTop, dBot);
    bow = c.bow;
    T = new Array(n + 1).fill(Tw);
    for (let i = 0; i <= 2 * n; i++) {
      const z = c.z0 + ((c.z1 - c.z0) * i) / (2 * n);
      rows.push({ z, s: c.s(z), lim: quenchYield(Tw), y: 0 });
    }
  }
  return { rows, bow, T };
};
const qnX = (s: number) => {
  const { x0, x1, sMax } = QUENCH.plot;
  return (x0 + x1) / 2 + ((x1 - x0) / 2) * (s / sMax);
};
const qnY = (z: number) => QUENCH.plate.y0 + QUENCH.plate.k * z;
export const quenchPlot = { X: qnX, Y: qnY };
/** The profile at the end of the quench, through the full thickness, as a path. */
export const quenchGhost = () => {
  const { n, h } = QUENCH;
  const m = quenchModel();
  const last = m.s[m.s.length - 1];
  const pts: string[] = [];
  for (let i = 0; i <= 2 * n; i++) pts.push(`${r2(qnX(last[Math.abs(n - i)]))},${r2(qnY((i * h) / n))}`);
  return `M${pts.join(' L')}`;
};
const QN_TEXT = ['Quench: the surfaces cool first', 'The core cools: the stresses reverse', 'Machine the top face', 'Machine the bottom face'];
const QN_PLATE = ['50 mm plate, from 480 °C into water', '50 mm plate, from 480 °C into water', '10 mm machined off the top face', '10 mm machined off each face'];
const qnSign = (v: number) => {
  const r = Math.round(v);
  return `${r > 0 ? '+' : r < 0 ? '−' : ''}${Math.abs(r)}`;
};
const qnTime = (t: number) => (t < 1 ? t.toFixed(2) : t < 10 ? t.toFixed(1) : t.toFixed(0));

export function quench(p: number[]): State {
  const { k, u, t } = quenchStage(p);
  const { n, h, plate, bowX, len, Tw, T0 } = QUENCH;
  const { rows, bow, T } = quenchProfile(p);
  const P = (s: number, z: number) => `${r2(qnX(s))},${r2(qnY(z))}`;
  const line = (f: (q: QnRow) => number) => rows.map((q) => P(f(q), q.z)).join(' L');
  const z0 = rows[0].z;
  const z1 = rows[rows.length - 1].z;
  const fill = (f: (q: QnRow) => number) => `M${P(0, z0)} L${line(f)} L${P(0, z1)} Z`;
  // the layers that yield now, as runs along the profile
  const runs = (sign: number) => {
    const out: string[] = [];
    let cur: string[] = [];
    for (const q of rows) {
      if (q.y === sign) cur.push(P(q.s, q.z));
      else {
        if (cur.length > 1) out.push(`M${cur.join(' L')}`);
        cur = [];
      }
    }
    if (cur.length > 1) out.push(`M${cur.join(' L')}`);
    return out.join(' ');
  };
  // the side view: the plate that is left, bent by the bow (the ends stay, the middle sags)
  const xc = (plate.x0 + plate.x1) / 2;
  const half = (plate.x1 - plate.x0) / 2;
  const sag = bow * plate.k * bowX;
  const edge = (z: number, back: boolean) => {
    const xs = Array.from({ length: 21 }, (_, i) => plate.x0 + ((plate.x1 - plate.x0) * i) / 20);
    return (back ? xs.reverse() : xs).map((x) => `${r2(x)},${r2(qnY(z) + sag * (1 - ((x - xc) / half) ** 2))}`).join(' L');
  };
  const shape = `M${edge(z0, false)} L${edge(z1, true)} Z`;
  const env = k < 2 ? 1 : 0;
  const last = rows[rows.length - 1];
  const s: State = {
    stat: { text: QN_TEXT[k] },
    rd: { text: k < 2 ? `t = ${qnTime(t)} s · surface ${Math.round(T[n])} °C · middle ${Math.round(T[0])} °C` : `bow ${(Math.round(bow * 10) / 10 + 0).toFixed(1)} mm over ${len} mm` },
    pLab: { text: QN_PLATE[k] },
    plate: { d: shape },
    heat: { d: shape },
    edge: { d: shape },
    orig: { opacity: k >= 2 ? 1 : 0 },
    water: { opacity: k === 0 ? 1 : k === 1 ? r2(1 - seg(u, 0.8, 1)) : 0 },
    sig: { d: `M${line((q) => q.s)}` },
    sPos: { d: fill((q) => Math.max(0, q.s)) },
    sNeg: { d: fill((q) => Math.min(0, q.s)) },
    yPos: { d: `M${line((q) => q.lim)}`, opacity: env },
    yNeg: { d: `M${line((q) => -q.lim)}`, opacity: env },
    yKey: { opacity: env },
    ylT: { d: runs(1) },
    ylC: { d: runs(-1) },
    ghost: { opacity: k >= 2 ? 1 : 0 },
    lA: { y: r2(qnY(z0) + 4), text: `${k < 2 ? 'surface' : 'top'} ${qnSign(rows[0].s)} MPa` },
    lB: k < 2 ? { y: r2(qnY(h) + 4), text: `middle ${qnSign(rows[n].s)} MPa` } : { y: r2(qnY(z1) + 4), text: `bottom ${qnSign(last.s)} MPa` },
    // the leaders from the two labels to the curve, and the layers that the cuts take away
    ldA: { x1: r2(qnX(rows[0].s)), y1: r2(qnY(z0)), y2: r2(qnY(z0)) },
    ldB: k < 2 ? { x1: r2(qnX(rows[n].s)), y1: r2(qnY(h)), y2: r2(qnY(h)) } : { x1: r2(qnX(last.s)), y1: r2(qnY(z1)), y2: r2(qnY(z1)) },
    cutT: { height: r2(qnY(z0) - plate.y0) },
    cutB: { y: r2(qnY(z1)), height: r2(qnY(2 * h) - qnY(z1)) },
    cutTL: { opacity: k < 2 ? 0 : r2(seg(z0, 6, 10)) },
    cutBL: { opacity: k < 3 ? 0 : r2(seg(2 * h - z1, 9, 10)) },
  };
  // the temperature through the thickness: the stops of a gradient from the top face (0) to the bottom face (40)
  for (let i = 0; i <= 40; i++) {
    const Ti = T[(Math.abs(20 - i) * n) / 20];
    s[`gs${i}`] = { 'stop-opacity': r2(0.85 * clamp01((Ti - Tw) / (T0 - Tw))) };
  }
  return s;
}

// ---------------------------------------------------------------------------------------------------------------------
// 24. Rainflow counting is the memory of the metal (fundamentals/duty-cycle)
// ---------------------------------------------------------------------------------------------------------------------
// A schematic load history. The strain at the root of a notch follows the load, and the metal follows the Masing rule
// with memory: each branch starts at the last reversal and doubles the cyclic curve (here tanh, with an elastic slope
// and a saturation stress of 1). When the strain gets back to the reversal before the last one, that loop closes and the
// metal continues on the earlier branch. The block repeats, so the history starts at the lowest point of its stable
// loop.
export const RAIN = {
  ms: [5600, 5600, 3400, 4200],
  hist: [0, 7, 3, 10, 4, 7.5, 0],
  e0: -2, // the strain at load 0
  ek: 0.4, // the strain for each unit of load
  m: [3, 8],
  hp: { x0: 60, x1: 400, y0: 168, y1: 58 }, // load against time: load 0 at y0, load 10 at y1
  ss: { cx: 646, cy: 176, kx: 66, ky: 116 }, // stress against strain
  rows: { y: 228, dy: 22, bar: 252, w: 150 },
};
type RainPt = { tau: number; L: number; e: number; s: number };
type RainCyc = { tau: number; a: number; b: number; range: number; i0: number; i1: number };
type RainModel = { pts: RainPt[]; cyc: RainCyc[]; times: number[] };
let rnCache: RainModel | null = null;
const rnE = (L: number) => RAIN.e0 + RAIN.ek * L;
/** The stress at the lowest point of the stable loop of the block. */
const rnStart = () => -Math.tanh((rnE(Math.max(...RAIN.hist)) - rnE(Math.min(...RAIN.hist))) / 2);
/** The stress–strain path along the history (ten samples for each unit of load), and the cycles in the order that
 * their loops close: the load range, the two reversals, and the samples from the first reversal to the closure. */
export const rainModel = (): RainModel => {
  if (rnCache) return rnCache;
  const { hist } = RAIN;
  const pts: RainPt[] = [];
  const cyc: RainCyc[] = [];
  const times = [0];
  const st: { e: number; s: number; L: number; i: number }[] = [];
  const s0 = rnStart();
  st.push({ e: rnE(hist[0]), s: s0, L: hist[0], i: 0 });
  pts.push({ tau: 0, L: hist[0], e: rnE(hist[0]), s: s0 });
  let tau = 0;
  for (let b = 0; b < hist.length - 1; b++) {
    const L0 = hist[b];
    const L1 = hist[b + 1];
    const dir = Math.sign(L1 - L0);
    if (b > 0) {
      const q = pts[pts.length - 1];
      st.push({ e: q.e, s: q.s, L: L0, i: pts.length - 1 });
    }
    const N = Math.round(Math.abs(L1 - L0) * 10);
    for (let j = 1; j <= N; j++) {
      const L = L0 + ((L1 - L0) * j) / N;
      const e = rnE(L);
      const at = tau + Math.abs(L - L0);
      let closed = 0;
      while (st.length >= 2) {
        const prev = st[st.length - 2];
        if (dir > 0 ? e < prev.e - 1e-9 : e > prev.e + 1e-9) break;
        const top = st[st.length - 1];
        st.length -= 2;
        cyc.push({ tau: at, a: prev.L, b: top.L, range: Math.abs(top.L - prev.L), i0: prev.i, i1: pts.length });
        closed = prev.s;
      }
      const r = st[st.length - 1];
      pts.push({ tau: at, L, e, s: r ? r.s + dir * 2 * Math.tanh(Math.abs(e - r.e) / 2) : closed });
    }
    tau += Math.abs(L1 - L0);
    times.push(tau);
  }
  rnCache = { pts, cyc, times };
  return rnCache;
};
/** The share of the damage of each rainflow cycle for an S–N slope m, and the damage of simple range counting (each
 * rise and fall a half cycle) as a fraction of the rainflow damage. */
export const rainDamage = (m: number) => {
  const { cyc } = rainModel();
  const d = cyc.map((c) => c.range ** m);
  const total = d.reduce((a, b) => a + b, 0);
  const h = RAIN.hist;
  let simple = 0;
  for (let i = 0; i < h.length - 1; i++) simple += 0.5 * Math.abs(h[i + 1] - h[i]) ** m;
  return { share: d.map((x) => x / total), ratio: simple / total };
};
const rnHX = (tau: number) => {
  const { times } = rainModel();
  return RAIN.hp.x0 + ((RAIN.hp.x1 - RAIN.hp.x0) * tau) / times[times.length - 1];
};
const rnHY = (L: number) => RAIN.hp.y0 - ((RAIN.hp.y0 - RAIN.hp.y1) * L) / 10;
const rnSX = (e: number) => RAIN.ss.cx + RAIN.ss.kx * e;
const rnSY = (s: number) => RAIN.ss.cy - RAIN.ss.ky * s;
export const rainPlot = { HX: rnHX, HY: rnHY, SX: rnSX, SY: rnSY };
/** The stress–strain path of the samples i0 to i1, and the same samples on the history. */
export const rainPath = (i0: number, i1: number) =>
  `M${rainModel().pts.slice(i0, i1 + 1).map((q) => `${r2(rnSX(q.e))},${r2(rnSY(q.s))}`).join(' L')}`;
export const rainHist = (i0: number, i1: number) =>
  `M${rainModel().pts.slice(i0, i1 + 1).map((q) => `${r2(rnHX(q.tau))},${r2(rnHY(q.L))}`).join(' L')}`;
/** The large loop without the small reversals: up from the lowest point, then down from the highest point. */
export const rainGhost = () => {
  const lo = rnE(Math.min(...RAIN.hist));
  const hi = rnE(Math.max(...RAIN.hist));
  const s0 = rnStart();
  const up: string[] = [];
  const dn: string[] = [];
  for (let i = 0; i <= 60; i++) {
    const e = lo + ((hi - lo) * i) / 60;
    up.push(`${r2(rnSX(e))},${r2(rnSY(s0 + 2 * Math.tanh((e - lo) / 2)))}`);
    dn.push(`${r2(rnSX(e))},${r2(rnSY(-s0 - 2 * Math.tanh((hi - e) / 2)))}`);
  }
  return `M${up.join(' L')} L${dn.reverse().join(' L')} Z`;
};
export const rainAt = (p: number[]) => {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const { times } = rainModel();
  const end = times[times.length - 1];
  const tau = k === 0 ? lerp(0, times[3], u) : k === 1 ? lerp(times[3], end, u) : end;
  return { k, u, tau };
};
const RN_TEXT = ['Up, with a small reversal', 'Down, with a second reversal', 'The damage of each cycle', 'Pairing neighbours loses the large cycle'];

export function rain(p: number[]): State {
  const { k, u, tau } = rainAt(p);
  const { pts, cyc, times } = rainModel();
  const { hist, rows } = RAIN;
  // the samples up to tau, and the point at tau
  let i = 0;
  while (i < pts.length - 1 && pts[i + 1].tau <= tau + 1e-9) i++;
  const q0 = pts[i];
  const q1 = pts[Math.min(i + 1, pts.length - 1)];
  const w = q1.tau > q0.tau ? clamp01((tau - q0.tau) / (q1.tau - q0.tau)) : 0;
  const L = lerp(q0.L, q1.L, w);
  const e = lerp(q0.e, q1.e, w);
  const sv = lerp(q0.s, q1.s, w);
  const ss = pts.slice(0, i + 1).map((q) => `${r2(rnSX(q.e))},${r2(rnSY(q.s))}`);
  ss.push(`${r2(rnSX(e))},${r2(rnSY(sv))}`);
  const hs = [`${r2(rnHX(0))},${r2(rnHY(hist[0]))}`];
  for (let j = 1; j < hist.length && times[j] <= tau + 1e-9; j++) hs.push(`${r2(rnHX(times[j]))},${r2(rnHY(hist[j]))}`);
  hs.push(`${r2(rnHX(tau))},${r2(rnHY(L))}`);
  const d3 = rainDamage(RAIN.m[0]);
  const bars = k === 2 ? ease(seg(u, 0.1, 0.7)) : k === 3 ? 1 : 0;
  const nb = k === 3 ? ease(seg(u, 0, 0.5)) : 0;
  const nbW = rows.w * d3.ratio * nb;
  const s: State = {
    stat: { text: RN_TEXT[k] },
    hTr: { d: `M${hs.join(' L')}` },
    hDot: { cx: r2(rnHX(tau)), cy: r2(rnHY(L)) },
    ssTr: { d: `M${ss.join(' L')}` },
    ssDot: { cx: r2(rnSX(e)), cy: r2(rnSY(sv)) },
    barH: { opacity: r2(bars) },
    lgd: { opacity: k < 2 ? 1 : k === 2 ? r2(1 - seg(u, 0, 0.12)) : 0 }, // no dashed path is left when the large loop is closed
    nb: { opacity: r2(nb) },
    nbRow: { opacity: r2(nb) },
    rfRow: { opacity: r2(nb) },
    rfBar: { width: r2(rows.w * nb) },
    rfVal: { x: r2(rows.bar + rows.w * nb + 6), opacity: r2(nb) },
    nbBar: { width: r2(nbW) },
    nbVal: { x: r2(rows.bar + nbW + 6), text: `${Math.round(100 * d3.ratio)}%`, opacity: r2(nb) },
  };
  cyc.forEach((c, j) => {
    const on = tau >= c.tau - 1e-9 ? 1 : 0;
    const wb = rows.w * d3.share[j] * bars;
    s[`lp${j}`] = { opacity: on };
    s[`hc${j}`] = { opacity: on };
    s[`row${j}`] = { opacity: on };
    s[`bar${j}`] = { width: r2(wb) };
    s[`bv${j}`] = { x: r2(rows.bar + wb + 6), text: `${Math.round(100 * d3.share[j])}%`, opacity: r2(bars) };
  });
  return s;
}

// ---------------------------------------------------------------------------------------------------------------------
// 25. Shear lag: why a longer bond does not help (joints/differential-expansion)
// ---------------------------------------------------------------------------------------------------------------------
// The bonded overlap of the page's worked example: a carbon/epoxy skirt on the steel case wall, cooled from 20 to
// −40 °C. One-dimensional shear lag (Volkersen), solved along the overlap so that the skirt can taper:
// N'' = (G/ta)·(S(x)·N + Δα·ΔT), with S = 1/(E1·t1(x)) + 1/(E2·t2) and N = 0 at the two ends. N is the force in the
// skirt for each mm of width, and the shear in the adhesive is τ = N'.
export const LAG = {
  ms: [3600, 3800, 3400, 3800],
  E1: 50000, // the carbon/epoxy skirt, quasi-isotropic, MPa
  t1: 3, // mm
  E2: 205000, // the D6AC case wall, MPa
  t2: 1.37, // mm
  dAlpha: (2 - 12.3) * 1e-6, // the skirt less the case, 1/K
  dT: -60, // from 20 to −40 °C
  G: 800, // the epoxy, MPa
  ta: [0.2, 0.4], // the bondline, mm
  L: [50, 100], // the overlap, mm
  taper: { len: 20, tip: 0.5 }, // mm: a 1:8 taper
  n: 800,
  jt: { cx: 345, k: 5, top: 140, ks: 10, ka: 70 }, // px per mm along; the top of the steel; px per mm through the parts, and through the adhesive
  plot: { y0: 270, k: 5 }, // the zero line of the shear, and px per MPa
  bars: { x0: 690, w: 120, y: 84, dy: 46 },
  amp: 50, // the shear of the adhesive is drawn this many times larger
  hatch: 2.5, // mm between the lines in the adhesive
};
/** The skirt thickness (mm) at x (mm from the middle), for an overlap L and a taper to tip at the two ends. */
export const lagThick = (x: number, L: number, tip: number) => {
  const d = L / 2 - Math.abs(x);
  return d < LAG.taper.len ? tip + ((LAG.t1 - tip) * Math.max(0, d)) / LAG.taper.len : LAG.t1;
};
/** The shear in the adhesive (MPa) along the overlap, x in mm from the middle. */
export const lagSolve = (L: number, ta: number, tip: number, dT: number = LAG.dT) => {
  const { E1, E2, t2, G, n, dAlpha } = LAG;
  const h = L / n;
  const kk = G / ta;
  const x = Array.from({ length: n + 1 }, (_, i) => -L / 2 + i * h);
  const S = x.map((xi) => 1 / (E1 * lagThick(xi, L, tip)) + 1 / (E2 * t2));
  // the nodes 1 to n − 1: (N[i−1] − 2N[i] + N[i+1])/h² − k·S·N[i] = k·Δα·ΔT, with N[0] = N[n] = 0
  const m = n - 1;
  const b = new Float64Array(m);
  const r = new Float64Array(m);
  const c = 1 / (h * h);
  for (let j = 0; j < m; j++) {
    b[j] = -2 * c - kk * S[j + 1];
    r[j] = kk * dAlpha * dT;
  }
  for (let j = 1; j < m; j++) {
    const f = c / b[j - 1];
    b[j] -= f * c;
    r[j] -= f * r[j - 1];
  }
  const N = new Float64Array(n + 1);
  N[m] = r[m - 1] / b[m - 1];
  for (let j = m - 2; j >= 0; j--) N[j + 1] = (r[j] - c * N[j + 2]) / b[j];
  const tau = x.map((_, i) =>
    i === 0 ? (-3 * N[0] + 4 * N[1] - N[2]) / (2 * h) : i === n ? (3 * N[n] - 4 * N[n - 1] + N[n - 2]) / (2 * h) : (N[i + 1] - N[i - 1]) / (2 * h),
  );
  let peak = 0;
  for (const v of tau) peak = Math.max(peak, Math.abs(v));
  return { x, tau, peak };
};
/** The shear-lag parameter β (1/mm) of the uniform overlap; most of the shear is within 3/β of each end. */
export const lagBeta = (ta: number) => Math.sqrt((LAG.G / ta) * (1 / (LAG.E1 * LAG.t1) + 1 / (LAG.E2 * LAG.t2)));
export const lagAt = (p: number[]) => {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const e = ease(u);
  const dT = k === 0 ? LAG.dT * e : LAG.dT;
  const L = k === 0 ? LAG.L[0] : k === 1 ? lerp(LAG.L[0], LAG.L[1], e) : LAG.L[1];
  const ta = k < 2 ? LAG.ta[0] : k === 2 ? lerp(LAG.ta[0], LAG.ta[1], e) : LAG.ta[1];
  const tip = k < 3 ? LAG.t1 : lerp(LAG.t1, LAG.taper.tip, e);
  return { k, u, dT, L, ta, tip };
};
const lgX = (x: number) => LAG.jt.cx + LAG.jt.k * x;
const lgY = (tau: number) => LAG.plot.y0 - LAG.plot.k * tau;
export const lagPlot = { X: lgX, Y: lgY };
const lgCurve = (sol: ReturnType<typeof lagSolve>) =>
  `M${sol.x.filter((_, i) => i % 4 === 0).map((x, j) => `${r2(lgX(x))},${r2(lgY(sol.tau[4 * j]))}`).join(' L')}`;
let lgCache: { peaks: number[]; curves: string[] } | null = null;
/** The peaks and the shear curves at the end of each stage. */
export const lagEnds = () => {
  if (lgCache) return lgCache;
  const sols = ([[50, 0.2, LAG.t1], [100, 0.2, LAG.t1], [100, 0.4, LAG.t1], [100, 0.4, LAG.taper.tip]] as const).map(([L, ta, tip]) => lagSolve(L, ta, tip));
  lgCache = { peaks: sols.map((s) => s.peak), curves: sols.map(lgCurve) };
  return lgCache;
};
const LG_TEXT = ['Cool the joint', 'A longer overlap', 'A thicker bondline', 'Tapered ends'];

export function lag(p: number[]): State {
  const { k, u, dT, L, ta, tip } = lagAt(p);
  const { jt, bars, amp, hatch, G, taper, n } = LAG;
  const sol = lagSolve(L, ta, tip, dT);
  const ends = lagEnds();
  const taPx = ta * jt.ka;
  const yA = jt.top - taPx; // the top of the adhesive, where the skirt sits
  const xl = -L / 2;
  const xr = L / 2;
  const top = (x: number) => yA - lagThick(x, L, tip) * jt.ks;
  const skirt = [xl, xl + taper.len, xr - taper.len, xr].map((x) => `${r2(lgX(x))},${r2(top(x))}`);
  const tauAt = (x: number) => {
    const f = ((x - xl) / L) * n;
    const i = Math.min(n - 1, Math.max(0, Math.floor(f)));
    return sol.tau[i] + (sol.tau[i + 1] - sol.tau[i]) * (f - i);
  };
  const zone = 3 / lagBeta(ta);
  const zoneOn = k === 0 ? 0 : k === 1 ? r2(seg(u, 0.3, 0.8)) : k === 2 ? 1 : r2(1 - seg(u, 0, 0.2)); // 3/β holds for a skirt with no taper
  const T = Math.round(20 + dT);
  const s: State = {
    stat: { text: LG_TEXT[k] },
    tLab: { text: `joint at ${T < 0 ? '−' : ''}${Math.abs(T)} °C` },
    steel: { x: r2(lgX(xl)), width: r2(L * jt.k) },
    steelH: { x: r2(lgX(xl)), width: r2(L * jt.k) },
    ply: { transform: `translate(0 ${r2(yA)})` },
    skirt: { d: `M${r2(lgX(xl))},${r2(yA)} L${skirt.join(' L')} L${r2(lgX(xr))},${r2(yA)} Z` },
    adh: { x: r2(lgX(xl)), width: r2(L * jt.k), y: r2(yA), height: r2(taPx) },
    adhG: { transform: `translate(${r2(lgX(xr) + 9)} ${r2(yA + taPx / 2 - 3)})` },
    adhLab: { text: `${ta.toFixed(1)} mm` },
    tau: { d: lgCurve(sol) },
    ghost: { d: k > 0 ? ends.curves[k - 1] : '', opacity: k > 0 ? 1 : 0 },
    pkR: { x: r2(lgX(xr) + 7), y: r2(lgY(sol.peak) + 5), text: sol.peak.toFixed(1), opacity: r2(seg(sol.peak, 1.4, 3)) },
    pkL: { x: r2(lgX(xl) - 7), y: r2(lgY(-sol.peak) + 5), text: `−${sol.peak.toFixed(1)}`, opacity: r2(seg(sol.peak, 1.4, 3)) },
    zL: { x: r2(lgX(xl)), width: r2(zone * jt.k), opacity: zoneOn },
    zR: { x: r2(lgX(xr - zone)), width: r2(zone * jt.k), opacity: zoneOn },
    zLab: { transform: `translate(${r2(lgX(xr - zone / 2))} 0)`, opacity: zoneOn },
    zLabT: { text: `${Math.round(zone)} mm` },
  };
  s.skirtC = { d: s.skirt.d };
  for (let j = 0; j <= 40; j++) {
    const x = -50 + j * hatch;
    const inside = Math.abs(x) < L / 2 - 0.3;
    const g = inside ? tauAt(x) / G : 0;
    s[`h${j}`] = { x1: r2(lgX(x)), x2: r2(lgX(x) + g * taPx * amp), y1: jt.top, y2: r2(yA), opacity: inside ? 1 : 0 };
  }
  ends.peaks.forEach((pk, j) => {
    const v = k > j ? pk : k === j ? sol.peak : 0;
    const w = (bars.w * v) / ends.peaks[0];
    s[`row${j}`] = { opacity: k > j ? 1 : k === j ? r2(seg(u, 0, 0.12)) : 0 };
    s[`bar${j}`] = { width: r2(w) };
    s[`bv${j}`] = { x: r2(bars.x0 + w + 6), text: v.toFixed(1) };
  });
  return s;
}

// ---------------------------------------------------------------------------------------------------------------------
// 26. Why a thin wall needs a land at a stiff ring, and why cases have domes (fundamentals/hand-calcs)
// ---------------------------------------------------------------------------------------------------------------------
// The 300 mm case wall at MEOP: r = 150 mm, t = 1.37 mm, D6AC. Thin-shell theory of an axisymmetric cylinder with closed
// ends, D·w'''' + (E·t/r²)·w = p·(1 − ν/2): a free wall grows by pr²/(Et)·(1 − ν/2). A stiff ring is a clamped edge: no
// growth and no rotation. A land is a thicker length next to the ring, solved with the wall as one 6 × 6 system. A
// hemispherical dome of the same thickness meets the cylinder halfway (Geckeler), with no edge moment. The stresses are
// the von Mises stresses at the inner and the outer surface.
export const EDGE = {
  ms: [3200, 4400, 4200, 4400],
  E: 205000, // MPa
  nu: 0.3,
  p: 10, // MPa
  r: 150, // mm
  t: 1.37, // mm
  Fty: 1450, // MPa
  land: { t: 3.5, L: 35 }, // mm
  xMax: 120, // mm of wall in the picture
  wall: { x0: 150, k: 4, y0: 118, ty: 6, amp: 40, dome: 80 }, // px per mm along; the mid-surface; px per mm of thickness; px per mm of growth; px, the radius of the dome as drawn
  plot: { y0: 300, k: 0.06 }, // the stress axis: px per MPa
};
export type EdgeField = (x: number) => { w: number[]; t: number };
const egD = (t: number) => (EDGE.E * t ** 3) / (12 * (1 - EDGE.nu ** 2));
const egB = (t: number) => (3 * (1 - EDGE.nu ** 2)) ** 0.25 / Math.sqrt(EDGE.r * t);
/** The free radial growth (mm) of a closed cylinder of wall t (mm) at the pressure p (MPa). */
export const edgeGrowth = (t: number, p = EDGE.p) => ((p * EDGE.r ** 2) / (EDGE.E * t)) * (1 - EDGE.nu / 2);
/** e^(−b·s)·(cos b·s, sin b·s), or e^(b·(s − L))·(cos b·s, sin b·s), with their first three derivatives. */
const egBasis = (b: number, s: number, grow: boolean, L = 0): [number[], number[]] => {
  const e = grow ? Math.exp(b * (s - L)) : Math.exp(-b * s);
  const c = Math.cos(b * s);
  const sn = Math.sin(b * s);
  const k = grow ? 1 : -1; // the exponent is (k + i)·b
  const f1: number[] = [];
  const f2: number[] = [];
  let re = 1;
  let im = 0;
  for (let n = 0; n < 4; n++) {
    f1.push(e * (re * c - im * sn));
    f2.push(e * (re * sn + im * c));
    [re, im] = [(re * k - im) * b, (re + im * k) * b];
  }
  return [f1, f2];
};
const egSolve = (A: number[][], b: number[]) => {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let piv = c;
    for (let i = c + 1; i < n; i++) if (Math.abs(M[i][c]) > Math.abs(M[piv][c])) piv = i;
    [M[c], M[piv]] = [M[piv], M[c]];
    for (let i = c + 1; i < n; i++) {
      const f = M[i][c] / M[c][c];
      for (let j = c; j <= n; j++) M[i][j] -= f * M[c][j];
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let s = M[i][n];
    for (let j = i + 1; j < n; j++) s -= M[i][j] * x[j];
    x[i] = s / M[i][i];
  }
  return x;
};
/** The wall held by a rigid ring at x = 0, with a land of thickness t1 over the length L next to the ring. With
 * t1 = t, it is the plain wall clamped at the ring. */
export const edgeRing = (t1: number, L = EDGE.land.L, p = EDGE.p): EdgeField => {
  const t2 = EDGE.t;
  const [b1, b2, D1, D2, w1, w2] = [egB(t1), egB(t2), egD(t1), egD(t2), edgeGrowth(t1, p), edgeGrowth(t2, p)];
  const rows: number[][] = [];
  const rhs: number[] = [];
  // at the ring: no growth, no rotation
  const [d0a, d0b] = egBasis(b1, 0, false);
  const [g0a, g0b] = egBasis(b1, 0, true, L);
  for (const n of [0, 1]) {
    rows.push([d0a[n], d0b[n], g0a[n], g0b[n], 0, 0]);
    rhs.push(n === 0 ? -w1 : 0);
  }
  // at the end of the land: the same growth, rotation, moment and shear on the two sides
  const [dLa, dLb] = egBasis(b1, L, false);
  const [gLa, gLb] = egBasis(b1, L, true, L);
  const [wa, wb] = egBasis(b2, 0, false);
  for (const n of [0, 1, 2, 3]) {
    const s1 = n >= 2 ? D1 : 1;
    const s2 = n >= 2 ? D2 : 1;
    rows.push([s1 * dLa[n], s1 * dLb[n], s1 * gLa[n], s1 * gLb[n], -s2 * wa[n], -s2 * wb[n]]);
    rhs.push(n === 0 ? w2 - w1 : 0);
  }
  const c = egSolve(rows, rhs);
  return (x) => {
    if (x <= L) {
      const [da, db] = egBasis(b1, x, false);
      const [ga, gb] = egBasis(b1, x, true, L);
      return { w: [0, 1, 2, 3].map((n) => (n === 0 ? w1 : 0) + c[0] * da[n] + c[1] * db[n] + c[2] * ga[n] + c[3] * gb[n]), t: t1 };
    }
    const [da, db] = egBasis(b2, x - L, false);
    return { w: [0, 1, 2, 3].map((n) => (n === 0 ? w2 : 0) + c[4] * da[n] + c[5] * db[n]), t: t2 };
  };
};
/** The cylinder closed by a hemispherical dome of the same wall: each takes half of the difference in growth. */
export const edgeDome = (p = EDGE.p): EdgeField => {
  const t = EDGE.t;
  const b = egB(t);
  const w0 = edgeGrowth(t, p);
  const C = (p * EDGE.r ** 2) / (4 * EDGE.E * t);
  return (x) => {
    const [da] = egBasis(b, x, false);
    return { w: [0, 1, 2, 3].map((n) => (n === 0 ? w0 : 0) - C * da[n]), t };
  };
};
/** The free radial growth of a dome edge of the same wall: pr²(1 − ν)/(2Et). */
export const edgeDomeGrowth = (p = EDGE.p) => ((p * EDGE.r ** 2) / (2 * EDGE.E * EDGE.t)) * (1 - EDGE.nu);
/** How far (mm) the dome is inside its place at the joint, at the distance s (mm) along the dome: the same edge bending as
 * in the cylinder, with the other sign (Geckeler), so that the two walls have one slope at the joint. */
export const edgeDomeIn = (s: number, p = EDGE.p) => {
  const b = egB(EDGE.t);
  return ((p * EDGE.r ** 2) / (4 * EDGE.E * EDGE.t)) * (1 - Math.exp(-b * s) * Math.cos(b * s));
};
/** The von Mises stress (MPa) at the inner and the outer surface at x (mm), the growth and the wall. */
export const edgeStress = (f: EdgeField, x: number, p = EDGE.p) => {
  const { w, t } = f(x);
  const { E, nu, r } = EDGE;
  const sx = (p * r) / (2 * t);
  const sb = (6 * -egD(t) * w[2]) / (t * t);
  const sth = (E * w[0]) / r + nu * sx;
  const vm = (a: number, h: number) => Math.sqrt(a * a - a * h + h * h);
  return { inner: vm(sx - sb, sth - nu * sb), outer: vm(sx + sb, sth + nu * sb), w: w[0], t };
};
/** The largest surface stress along the wall shown: its value and where. */
export const edgePeak = (f: EdgeField, p = EDGE.p) => {
  let best = { s: 0, x: 0 };
  for (let x = 0; x <= EDGE.xMax + 1e-9; x += 0.25) {
    const q = edgeStress(f, x, p);
    const s = Math.max(q.inner, q.outer);
    if (s > best.s + 1e-9) best = { s, x };
  }
  return best;
};
const egFree = (p: number): EdgeField => () => ({ w: [edgeGrowth(EDGE.t, p), 0, 0, 0], t: EDGE.t });
const egBlend = (fa: EdgeField, fb: EdgeField, e: number): EdgeField => (x) => {
  const a = fa(x);
  const b = fb(x);
  return { w: a.w.map((v, n) => v + (b.w[n] - v) * e), t: a.t + (b.t - a.t) * e };
};
export const edgeAt = (p: number[]) => {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const e = ease(u);
  const pr = k === 0 ? EDGE.p * e : EDGE.p;
  const f =
    k === 0
      ? egFree(pr)
      : k === 1
        ? egBlend(egFree(pr), edgeRing(EDGE.t), e)
        : k === 2
          ? edgeRing(lerp(EDGE.t, EDGE.land.t, e))
          : egBlend(edgeRing(EDGE.land.t), edgeDome(), e);
  return { k, u, e, pr, f };
};
const egX = (x: number) => EDGE.wall.x0 + EDGE.wall.k * x;
const egY = (s: number) => EDGE.plot.y0 - EDGE.plot.k * s;
export const edgePlot = { X: egX, Y: egY };
const EG_TEXT = ['Pressurise a free cylinder', 'A stiff ring holds the end', 'Thicken the wall at a land', 'Close it with a dome instead'];

export function edge(p: number[]): State {
  const { k, u, e, pr, f } = edgeAt(p);
  const { wall, xMax } = EDGE;
  const inn: string[] = [];
  const out: string[] = [];
  const top: string[] = [];
  const bot: string[] = [];
  let pk = { s: 0, x: 0 };
  for (let x = 0; x <= xMax + 1e-9; x += 0.5) {
    const q = edgeStress(f, x, pr);
    inn.push(`${r2(egX(x))},${r2(egY(q.inner))}`);
    out.push(`${r2(egX(x))},${r2(egY(q.outer))}`);
    const ym = wall.y0 - q.w * wall.amp;
    const th = (q.t * wall.ty) / 2;
    top.push(`${r2(egX(x))},${r2(ym - th)}`);
    bot.push(`${r2(egX(x))},${r2(ym + th)}`);
    const s = Math.max(q.inner, q.outer);
    if (s > pk.s + 1e-9) pk = { s, x };
  }
  const { w: [w0], t: t0 } = f(0);
  // the dome from the joint (0°) to 76°: near the joint it bends as the cylinder does, at the scales of the cylinder
  const domeArc = (side: number, d0: number) =>
    Array.from({ length: 49 }, (_, i) => {
      const th = ((d0 + ((76 - d0) * i) / 48) * Math.PI) / 180;
      const R = wall.dome + (side * t0 * wall.ty) / 2 - (k === 3 ? e : 0) * wall.amp * edgeDomeIn((wall.dome * th) / wall.k);
      return `${r2(egX(0) - R * Math.sin(th))},${r2(wall.y0 + wall.dome - R * Math.cos(th))}`;
    });
  return {
    stat: { text: EG_TEXT[k] },
    domeO: { d: `M${domeArc(1, 0).join(' L')} L${domeArc(-1, 0).reverse().join(' L')}` },
    domeF: { d: `M${domeArc(1, -0.5).join(' L')} L${domeArc(-1, -0.5).reverse().join(' L')} Z` },
    rd: { text: `p = ${pr.toFixed(1)} MPa · peak ${Math.round(pk.s)} MPa` },
    // the outline first (the two surfaces and the right end), because the fill turns the list of the lower points
    wallO: { d: `M${top.join(' L')} L${bot[bot.length - 1]} M${bot.join(' L')}` },
    wall: { d: `M${top.join(' L')} L${bot.reverse().join(' L')} Z` },
    press: { opacity: r2(pr / EDGE.p), transform: `translate(0 ${r2(-edgeGrowth(EDGE.t, pr) * wall.amp)})` },
    ring: { opacity: k === 0 ? 0 : k === 1 ? r2(seg(u, 0, 0.3)) : k === 2 ? 1 : r2(1 - ease(seg(u, 0, 0.45))) },
    dome: { opacity: k === 3 ? r2(ease(seg(u, 0.4, 0.85))) : 0, transform: `translate(0 ${r2(-w0 * wall.amp)})` },
    landLab: { opacity: k === 2 ? r2(seg(u, 0.3, 0.7)) : k === 3 ? r2(1 - e) : 0 },
    zone: { opacity: k === 1 ? r2(seg(u, 0.5, 0.9)) : 0 },
    sIn: { d: `M${inn.join(' L')}` },
    sOut: { d: `M${out.join(' L')}` },
    pkDot: { cx: r2(egX(pk.x)), cy: r2(egY(pk.s)) },
    pkLab: { x: r2(egX(pk.x) + 8), y: r2(egY(pk.s) - 7), text: `${Math.round(pk.s)} MPa` },
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// 27. Pressure decay: most of the signal is temperature (make/leak-testing)
// ---------------------------------------------------------------------------------------------------------------------
// The worked example of the page: 12 cm³ (the space between the aft closure seals, 2 cm³, and the port, the line and
// the gauge, 10 cm³), nitrogen at 700 kPa gauge, a gauge resolution
// of 20 Pa and a thermometer resolution of 0.02 K. After the fill the gas is 6 K warmer than the part and cools with a
// time constant of 60 s (for illustration only). In the hold the gas cools 0.05 K in 600 s and keeps that drift, and
// the seals leak so that the pressure falls 150 Pa in the first 600 s, as on the page. decay() of src/lib/leak.ts gives
// the leak rate and its uncertainty.
export const LEAK = {
  ms: [3800, 3800, 4400, 4400],
  V: 12e-6, // m³
  pAbs: 700e3 + P_ATM, // Pa
  T: 293.15, // K
  hold: 600, // s
  long: 1980, // s: 33 minutes
  soak: 600, // s
  heat: 6, // K, the gas just after the fill
  tau: 60, // s
  cool: 0.05, // K of cooling in the first 600 s of the hold
  drop: 150, // Pa in the first 600 s of the hold
  resP: 20, // Pa
  resT: 0.02, // K
  allow: 1e-5, // std cm³/s
  plot: { x0: 76, x1: 556, y0: 66, y1: 286, pTop: 150, pBot: -250 },
  bars: { x0: 624, w: 216, max: 3.5, y: 100, dy: 56 },
};
const lkPerK = () => LEAK.pAbs / LEAK.T; // Pa for each K of the gas
const lkTail = (t: number) => LEAK.heat * Math.exp(-(t + LEAK.soak) / LEAK.tau);
const lkDrift = () => (LEAK.cool - (lkTail(0) - lkTail(LEAK.hold))) / LEAK.hold; // K/s
const lkStd = P_ATM * 1e-6; // Pa·m³/s for each std cm³/s
/** The gas temperature (K) relative to the start of the hold, at t (s; negative during the soak). */
export const leakGas = (t: number) => lkTail(t) - lkTail(0) - lkDrift() * t;
/** The true leak, Pa·m³/s: the part of the 150 Pa that the cooling does not explain. */
export const leakTrue = () => ((LEAK.drop - lkPerK() * LEAK.cool) * LEAK.V) / LEAK.hold;
/** The pressure (Pa) relative to the start of the hold: from the gas temperature, from the leak, and the sum. */
export const leakP = (t: number) => {
  const thermal = lkPerK() * leakGas(t);
  const leak = (-leakTrue() * t) / LEAK.V;
  return { thermal, leak, total: thermal + leak };
};
/** The pressure (Pa) that a leak at the allowable rate takes away in the time t. */
export const leakAllowDrop = (t: number) => (LEAK.allow * lkStd * t) / LEAK.V;
/** The result after a hold of t (s), in std cm³/s: decay() with the readings of the gauge and the thermometer. */
export const leakResult = (t: number) => {
  const r = decay({ V: LEAK.V, pAbs: LEAK.pAbs, t, dp: -leakP(t).total, dT: -leakGas(t), T: LEAK.T, resP: LEAK.resP, resT: LEAK.resT });
  return { raw: r.Qraw / lkStd, q: r.Q / lkStd, dq: r.dQ / lkStd, dpUnc: r.dpUnc };
};
export const leakAt = (p: number[]) => {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const { soak, hold, long } = LEAK;
  const t = k === 0 ? lerp(-soak, 0, u) : k === 1 ? lerp(0, hold, u) : k === 2 ? hold : lerp(hold, long, ease(u));
  return { k, u, t, tMax: Math.max(hold, t) };
};
const lkY = (dp: number) => {
  const { y0, y1, pTop, pBot } = LEAK.plot;
  return y0 + ((pTop - Math.max(-1000, Math.min(1000, dp))) / (pTop - pBot)) * (y1 - y0);
};
const lkX = (t: number, tMax: number) => LEAK.plot.x0 + ((t + LEAK.soak) / (tMax + LEAK.soak)) * (LEAK.plot.x1 - LEAK.plot.x0);
const lkB = (q: number) => LEAK.bars.x0 + (Math.max(0, Math.min(LEAK.bars.max, q * 1e5)) * LEAK.bars.w) / LEAK.bars.max;
export const leakPlot = { X: lkX, Y: lkY, B: lkB };
export const LEAK_TICKS = [-10, -5, 0, 5, 10, 15, 20, 25, 30]; // minutes
const LK_TEXT = ['Fill, then soak', 'Hold for 10 minutes', 'Correct for the gas temperature', 'Hold for 33 minutes'];
const lkSign = (v: number, dp = 0) => `${v < 0 && Math.abs(v) >= 0.5 * 10 ** -dp ? '−' : v > 0 && Math.abs(v) >= 0.5 * 10 ** -dp ? '+' : ''}${Math.abs(v).toFixed(dp)}`;

export function leak(p: number[]): State {
  const { k, u, t, tMax } = leakAt(p);
  const { soak, hold, bars } = LEAK;
  const X = (tt: number) => lkX(tt, tMax);
  const path = (f: (tt: number) => number, t0: number, t1: number) => {
    if (t1 <= t0) return '';
    const n = Math.max(2, Math.ceil((t1 - t0) / 5));
    const pts: string[] = [];
    for (let i = 0; i <= n; i++) {
      const tt = t0 + ((t1 - t0) * i) / n;
      pts.push(`${r2(X(tt))},${r2(lkY(f(tt)))}`);
    }
    return `M${pts.join(' L')}`;
  };
  const now = leakP(t);
  const parts = k < 2 ? 0 : k === 2 ? r2(seg(u, 0, 0.5)) : 1;
  const low = k < 3 || u < 0.6;
  const lowY = lkY(leakP(0.62 * Math.max(0, t)).total) + 18;
  const r10 = leakResult(hold);
  const rNow = leakResult(Math.max(hold, t));
  const eb = (q: number, dq: number, y: number) => `M${r2(lkB(q - dq))},${y - 5} L${r2(lkB(q - dq))},${y + 5} M${r2(lkB(q - dq))},${y} L${r2(lkB(q + dq))},${y} M${r2(lkB(q + dq))},${y - 5} L${r2(lkB(q + dq))},${y + 5}`;
  const yRow = (j: number) => bars.y + j * bars.dy;
  const verdict = (q: number, dq: number) => (q - dq > LEAK.allow ? ['reject', 'var(--rd-accent)'] : q + dq < LEAK.allow ? ['pass', 'var(--rd-ok)'] : ['inconclusive', 'var(--rd-warn)']);
  const v1 = verdict(r10.q, r10.dq);
  const v2 = verdict(rNow.q, rNow.dq);
  const lkUnc = r10.dpUnc;
  const s: State = {
    stat: { text: LK_TEXT[k] },
    rd: { text: `${lkSign(t / 60, 1)} min · Δp ${lkSign(now.total)} Pa · gas ${lkSign(leakGas(t), 3)} K` },
    total: { d: path((tt) => leakP(tt).total, -soak, t) },
    // the part of the measured fall that the gas temperature explains: the band between the measured curve and the leak
    band: {
      d: t > 0 ? `${path((tt) => leakP(tt).total, 0, t)} L${path((tt) => leakP(tt).leak, 0, t).slice(1).split(' L').reverse().join(' L')} Z` : '',
      opacity: parts,
    },
    // the label is below the curve while the band is thin, and in the band when the band is thick
    bandLab: {
      x: r2(low ? X(0.62 * t) - 6 : X(t) - 14),
      y: r2(low ? lowY : Math.min(LEAK.plot.y1 - 8, (lkY(now.total) + lkY(now.leak)) / 2 + 4)),
      text: `gas cooling ${Math.round(-now.thermal)} Pa`,
      opacity: k < 3 ? parts : low ? r2(1 - seg(u, 0.42, 0.5)) : r2(seg(u, 0.68, 0.76)),
    },
    bandLd: {
      d: `M${r2(X(0.62 * t) - 4)},${r2(lowY - 5)} L${r2(X(0.7 * t))},${r2(lkY(0.6 * leakP(0.7 * t).total + 0.4 * leakP(0.7 * t).leak))}`,
      opacity: !low ? 0 : k < 3 ? parts : r2(1 - seg(u, 0.42, 0.5)),
    },
    leakL: { d: path((tt) => leakP(tt).leak, 0, Math.max(0, t)), opacity: parts },
    allowL: { d: path((tt) => -leakAllowDrop(tt), 0, tMax), opacity: k === 0 ? 0 : k === 1 ? r2(seg(u, 0, 0.3)) : 1 },
    err: {
      d: `M${r2(X(t)) - 5},${r2(lkY(now.leak + lkUnc))} L${r2(X(t)) + 5},${r2(lkY(now.leak + lkUnc))} M${r2(X(t))},${r2(lkY(now.leak + lkUnc))} L${r2(X(t))},${r2(lkY(now.leak - lkUnc))} M${r2(X(t)) - 5},${r2(lkY(now.leak - lkUnc))} L${r2(X(t)) + 5},${r2(lkY(now.leak - lkUnc))}`,
      opacity: k < 2 ? 0 : k === 2 ? r2(seg(u, 0.4, 0.8)) : 1,
    },
    // the dot goes out where the curve leaves the chart
    dot: { cx: r2(X(t)), cy: r2(lkY(now.total)), opacity: r2(1 - clamp01(Math.max(LEAK.plot.y0 - lkY(now.total), lkY(now.total) - LEAK.plot.y1) / 6)) },
    hold0: { x1: r2(X(0)), x2: r2(X(0)) },
    soakLab: { x: r2(X(-soak) + 6) },
    holdLab: { x: r2((X(0) + X(tMax)) / 2) },
    fill: { opacity: k === 0 ? r2(1 - seg(u, 0.6, 1)) : 0 },
    // the results
    row0: { opacity: k === 1 ? r2(seg(u, 0.85, 1)) : k > 1 ? 1 : 0 },
    b0: { width: r2(lkB(r10.raw) - bars.x0) },
    row1: { opacity: k === 2 ? r2(seg(u, 0.4, 0.8)) : k > 2 ? 1 : 0 },
    b1: { width: r2(lkB(r10.q) - bars.x0) },
    e1: { d: eb(r10.q, r10.dq, yRow(1)) },
    v1: { text: v1[0], fill: v1[1] },
    row2: { opacity: k === 3 ? r2(seg(u, 0, 0.15)) : 0 },
    l2: { text: `corrected, ${Math.round(Math.max(hold, t) / 60)} min` },
    b2: { width: r2(lkB(rNow.q) - bars.x0) },
    e2: { d: eb(rNow.q, rNow.dq, yRow(2)) },
    v2: { text: v2[0], fill: v2[1] },
  };
  LEAK_TICKS.forEach((m, j) => {
    s[`tk${j}`] = { x: r2(X(m * 60)), opacity: m * 60 <= tMax + 1e-6 ? 1 : 0 };
  });
  return s;
}

// ---------------------------------------------------------------------------------------------------------------------
// 28. Hardenability: carbon sets the hardness, alloying sets the depth (fundamentals/metallurgy)
// ---------------------------------------------------------------------------------------------------------------------
// A long round bar, quenched from 850 °C, with one-dimensional radial conduction. The change to ferrite and pearlite (or
// bainite) follows the additivity rule on one isothermal C-curve, log τ = log τn + ((T − 550)/100)², between A1 and Ms:
// it starts when ∫dt/τ = 1 and is complete one decade later. What has not changed at Ms becomes martensite,
// 35 + 50·C = 55 HRC for 0.4 % C. 4340 has the same carbon and a C-curve 17 times later. Schematic values, for
// illustration only.
export const HARDEN = {
  ms: [3800, 4800, 4800, 4400],
  T0: 850, // °C
  Tq: 40, // °C, the quench
  A1: 727,
  Ms: 300,
  Tn: 550, // the nose of the C-curve
  w: 100, // °C for one decade of the C-curve
  k: 25, // W/(m·K)
  rhoc: 4.68e6, // J/(m³·K)
  N: 20, // nodes across the radius
  hrcM: 55, // the martensite of 0.4 % C
  steel: [
    { name: '0.4% carbon steel', tn: 1.5, soft: 20 }, // τ at the nose, s; HRC of ferrite and pearlite
    { name: '4340', tn: 25, soft: 35 }, // HRC of bainite
  ],
  quench: [
    { name: 'water', h: 4000 }, // W/(m²·K)
    { name: 'oil', h: 800 },
  ],
  cases: [
    { s: 0, q: 0, d: 12 }, // the centre passes before the drawn start curve
    { s: 0, q: 0, d: 50 },
    { s: 1, q: 1, d: 50 },
  ],
  dMax: 160,
  disc: { cx: 150, cy: 194, k: 0.72 }, // px of radius for each mm of diameter
  dia: { x0: 334, x1: 610, y0: 292, y1: 64, lt0: -1, lt1: 4, TMax: 900 }, // to 10⁴ s, so that the names at the curve ends stay in the frame
  prof: { x0: 668, x1: 836, y0: 292, y1: 80, h0: 15, h1: 60 },
};
// t, Ts and Tc: the time steps and the surface and centre temperatures; T and I: all the nodes at each step, only for a
// bar whose quench the animation plays (full); f and hrc: the final fraction and hardness at each node
type HardenBar = { t: number[]; Ts: number[]; Tc: number[]; T: Float32Array[]; I: Float32Array[]; f: number[]; hrc: number[]; tEnd: number };
const hdCache = new Map<string, HardenBar>();
const hdTau = (T: number, tn: number) => (T >= HARDEN.A1 || T <= HARDEN.Ms ? Infinity : tn * 10 ** (((T - HARDEN.Tn) / HARDEN.w) ** 2));
/** The fraction changed to the softer products for an additivity integral I: none below 1, all of it at 10. */
export const hardenFrac = (I: number) => (I < 1 ? 0 : Math.min(1, Math.log10(I)));
/** The quench of a bar of diameter d (mm), steel s, quench q: the temperatures and the additivity integrals from the
 * centre (index 0) to the surface (index N) at each time step, and the final fraction and hardness at each node. */
export const hardenBar = (d: number, s: number, q: number, full = false): HardenBar => {
  const key = `${d}|${s}|${q}|${full}`;
  const hit = hdCache.get(key);
  if (hit) return hit;
  const { N, T0, Tq, Ms, k, rhoc, hrcM } = HARDEN;
  const { tn, soft } = HARDEN.steel[s];
  const h = HARDEN.quench[q].h;
  const a = k / rhoc;
  const dr = d / 2000 / N;
  const T = new Float64Array(N + 1).fill(T0);
  const I = new Float64Array(N + 1);
  const IMs = new Float64Array(N + 1).fill(-1);
  const A = new Float64Array(N + 1);
  const B = new Float64Array(N + 1);
  const C = new Float64Array(N + 1);
  const R = new Float64Array(N + 1);
  const Tn = new Float64Array(N + 1);
  const out: HardenBar = { t: [0], Ts: [T0], Tc: [T0], T: [], I: [], f: [], hrc: [], tEnd: 0 };
  if (full) {
    out.T.push(Float32Array.from(T));
    out.I.push(new Float32Array(N + 1));
  }
  let t = 0;
  let dt = 0.005;
  while (t < 5000 && (T[0] > Ms - 60 || IMs.some((v) => v < 0))) {
    // implicit radial conduction: the axis is a line of symmetry, the surface loses heat to the quench
    for (let i = 0; i <= N; i++) {
      const r = i * dr;
      if (i === 0) {
        const c = (4 * a * dt) / (dr * dr);
        [A[i], B[i], C[i], R[i]] = [0, 1 + c, -c, T[i]];
      } else if (i === N) {
        const rm = r - dr / 2;
        const vol = (r * r - rm * rm) / 2;
        const c = (a * dt * rm) / (dr * vol);
        const hb = (h * dt * r) / (rhoc * vol);
        [A[i], B[i], C[i], R[i]] = [-c, 1 + c + hb, 0, T[i] + hb * Tq];
      } else {
        const cp = (a * dt * (r + dr / 2)) / (dr * r * dr);
        const cm = (a * dt * (r - dr / 2)) / (dr * r * dr);
        [A[i], B[i], C[i], R[i]] = [-cm, 1 + cp + cm, -cp, T[i]];
      }
    }
    for (let i = 1; i <= N; i++) {
      const m = A[i] / B[i - 1];
      B[i] -= m * C[i - 1];
      R[i] -= m * R[i - 1];
    }
    Tn[N] = R[N] / B[N];
    for (let i = N - 1; i >= 0; i--) Tn[i] = (R[i] - C[i] * Tn[i + 1]) / B[i];
    for (let i = 0; i <= N; i++) {
      const ta = hdTau((T[i] + Tn[i]) / 2, tn);
      if (Number.isFinite(ta)) I[i] += dt / ta;
      if (IMs[i] < 0 && Tn[i] <= Ms) IMs[i] = I[i];
    }
    T.set(Tn);
    t += dt;
    out.t.push(t);
    out.Ts.push(T[N]);
    out.Tc.push(T[0]);
    if (full) {
      out.T.push(Float32Array.from(T));
      out.I.push(Float32Array.from(I));
    }
    dt = Math.min(dt * 1.02, 1);
  }
  out.f = Array.from(IMs, (v, i) => hardenFrac(v < 0 ? I[i] : v));
  out.hrc = out.f.map((x) => x * soft + (1 - x) * hrcM);
  out.tEnd = t;
  hdCache.set(key, out);
  return out;
};
const hdAt = (bar: HardenBar, t: number) => {
  const N = HARDEN.N;
  // a bar without the full record is shown at its end: all of it is below Ms
  if (!bar.T.length) return { T: Array.from({ length: N + 1 }, (_, i) => lerp(bar.Tc[bar.Tc.length - 1], bar.Ts[bar.Ts.length - 1], i / N)), I: [] as number[] };
  if (t <= 0) return { T: Array.from(bar.T[0]), I: Array.from(bar.I[0]) };
  let lo = 0;
  let hi = bar.t.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (bar.t[mid] <= t) lo = mid;
    else hi = mid;
  }
  const w = clamp01((t - bar.t[lo]) / (bar.t[hi] - bar.t[lo]));
  const mix = (a: Float32Array, b: Float32Array) => Array.from(a, (x, j) => x + (b[j] - x) * w);
  return { T: mix(bar.T[lo], bar.T[hi]), I: mix(bar.I[lo], bar.I[hi]) };
};
let hdCct: { start: [number, number][]; finish: [number, number][] } | null = null;
/** The start (∫dt/τ = 1) and the end (= 10) of the change on continuous cooling, T = Tq + (T0 − Tq)·e^(−t/θ), for
 * τn = 1 s, as (log10 t, T). A steel with τn has the same curves, moved by log10 τn. */
export const hardenCct = () => {
  if (hdCct) return hdCct;
  const { T0, Tq, Ms } = HARDEN;
  const start: [number, number][] = [];
  const finish: [number, number][] = [];
  for (let lt = -1.5; lt <= 5 + 1e-9; lt += 0.04) {
    const th = 10 ** lt;
    const dt = th / 400;
    let I = 0;
    let t = 0;
    let T = T0;
    let started = false;
    while (T > Ms) {
      t += dt;
      const Tn = Tq + (T0 - Tq) * Math.exp(-t / th);
      const ta = hdTau((T + Tn) / 2, 1);
      if (Number.isFinite(ta)) I += dt / ta;
      T = Tn;
      if (!started && I >= 1) {
        start.push([Math.log10(t), T]);
        started = true;
      }
      if (I >= 10) {
        finish.push([Math.log10(t), T]);
        break;
      }
    }
  }
  hdCct = { start, finish };
  return hdCct;
};
export const hardenAt = (p: number[]) => {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const { cases, steel, dMax } = HARDEN;
  if (k < 3) {
    const c = cases[k];
    const prev = cases[Math.max(0, k - 1)];
    const set = k === 0 ? 0 : 0.2; // the first part of stages 2 and 3 changes the bar or the steel
    const g = k === 0 ? 1 : ease(seg(u, 0, set));
    const qu = k === 0 ? u : seg(u, set, 1);
    const bar = hardenBar(c.d, c.s, c.q, true);
    const t = qu <= 0 ? 0 : 10 ** lerp(-1, Math.log10(bar.tEnd), qu);
    const ltn = lerp(Math.log10(steel[prev.s].tn), Math.log10(steel[c.s].tn), g);
    return { k, u, d: Math.round(lerp(prev.d, c.d, g)), ltn, s: c.s, q: c.q, t, bar };
  }
  const d = Math.round(lerp(cases[2].d, dMax, ease(u)));
  const bar = hardenBar(d, 1, 1);
  return { k, u, d, ltn: Math.log10(steel[1].tn), s: 1, q: 1, t: bar.tEnd, bar };
};
const hdX = (lt: number) => {
  const { x0, x1, lt0, lt1 } = HARDEN.dia;
  return x0 + ((lt - lt0) / (lt1 - lt0)) * (x1 - x0);
};
const hdY = (T: number) => HARDEN.dia.y0 - ((HARDEN.dia.y0 - HARDEN.dia.y1) * T) / HARDEN.dia.TMax;
const hpX = (rr: number) => HARDEN.prof.x0 + rr * (HARDEN.prof.x1 - HARDEN.prof.x0);
const hpY = (hrc: number) => HARDEN.prof.y0 - ((HARDEN.prof.y0 - HARDEN.prof.y1) * (hrc - HARDEN.prof.h0)) / (HARDEN.prof.h1 - HARDEN.prof.h0);
export const hardenPlot = { X: hdX, Y: hdY, PX: hpX, PY: hpY };
const hdCurve = (pts: [number, number][], shift: number) =>
  pts.length ? `M${pts.map(([lt, T]) => `${r2(hdX(lt + shift))},${r2(hdY(T))}`).join(' L')}` : '';
/** The final hardness through a bar as a path, from the centre to the surface. */
export const hardenProfile = (bar: HardenBar) => `M${bar.hrc.map((h, i) => `${r2(hpX(i / HARDEN.N))},${r2(hpY(h))}`).join(' L')}`;
const HD_TEXT = ['A thin bar of carbon steel', 'A thick bar of the same steel', '4340, quenched in oil', 'A larger 4340 bar'];

export function harden(p: number[]): State {
  const { k, d, ltn, s: si, q, t, bar } = hardenAt(p);
  const { N, Ms, T0, steel, quench, cases, dia } = HARDEN;
  const at = hdAt(bar, t);
  const cct = hardenCct();
  const done = t >= bar.tEnd - 1e-9;
  // the cooling curves of the centre and the surface on the log time axis, up to t
  const curve = (Tx: number[], now: number) => {
    if (t < 0.1) return '';
    const pts: string[] = [];
    let last = -9;
    for (let j = 1; j < bar.t.length && bar.t[j] <= t; j++) {
      const lt = Math.log10(bar.t[j]);
      if (lt >= dia.lt0 && lt - last >= 0.02) {
        pts.push(`${r2(hdX(lt))},${r2(hdY(Tx[j]))}`);
        last = lt;
      }
    }
    pts.push(`${r2(hdX(Math.log10(t)))},${r2(hdY(now))}`);
    return `M${pts.join(' L')}`;
  };
  // the hardness of the layers that have gone below Ms, from the surface in
  let jMin = N + 1;
  while (jMin > 0 && at.T[jMin - 1] <= Ms) jMin--;
  const prof = jMin <= N ? `M${bar.hrc.slice(jMin).map((h, i) => `${r2(hpX((jMin + i) / N))},${r2(hpY(h))}`).reverse().join(' L')}` : '';
  const prev = cases[Math.max(0, k - 1)];
  const before = k < 3 ? hardenBar(prev.d, prev.s, prev.q) : hardenBar(cases[2].d, 1, 1);
  // the temperature of a C-curve where it leaves the diagram at the right
  const cctAt = (pts: [number, number][]) => {
    const i = pts.findIndex(([lt]) => lt + ltn >= dia.lt1);
    if (i < 1) return pts[i < 0 ? pts.length - 1 : 0][1];
    const [[l0, T0a], [l1, T1a]] = [pts[i - 1], pts[i]];
    return lerp(T0a, T1a, (dia.lt1 - ltn - l0) / (l1 - l0));
  };
  const ySt = hdY(cctAt(cct.start));
  const xDot = hdX(Math.log10(Math.max(t, 0.1)));
  const s: State = {
    stat: { text: HD_TEXT[k] },
    rd: { text: `${d} mm bar, ${steel[si].name}, ${quench[q].name}${t > 0 && !done ? ` · ${t < 10 ? t.toFixed(1) : Math.round(t)} s` : ''}` },
    disc: { transform: `translate(${HARDEN.disc.cx} ${HARDEN.disc.cy}) scale(${r2((d * HARDEN.disc.k) / 100)})` },
    cStart: { d: hdCurve(cct.start, ltn) },
    cEnd: { d: hdCurve(cct.finish, ltn) },
    surf: { d: curve(bar.Ts, at.T[N]) },
    cen: { d: curve(bar.Tc, at.T[0]) },
    surfDot: { cx: r2(hdX(Math.log10(Math.max(t, 0.1)))), cy: r2(hdY(at.T[N])), opacity: t >= 0.1 ? 1 : 0 },
    cenDot: { cx: r2(hdX(Math.log10(Math.max(t, 0.1)))), cy: r2(hdY(at.T[0])), opacity: t >= 0.1 ? 1 : 0 },
    prof: { d: prof },
    ghost: { d: k > 0 ? hardenProfile(before) : '', opacity: k > 0 ? 1 : 0 },
    ghostT: { y: r2(hpY(before.hrc[0]) + 15), opacity: k > 0 ? 1 : 0 },
    // the names of the curves at their ends, and of the cooling curves at their moving points
    startT: { y: r2(ySt - 1) },
    endT: { y: r2(Math.max(ySt + 13, hdY(cctAt(cct.finish)) + 6)) },
    // (the centre at the level of its point, and the surface below it, also for a thin bar, where the points almost meet)
    surfT: { x: r2(xDot + 8), y: r2(Math.max(hdY(at.T[N]) + 14, hdY(at.T[0]) + 18)), opacity: t >= 0.1 ? 1 : 0 },
    cenT: { x: r2(xDot + 8), y: r2(hdY(at.T[0]) + 4), opacity: t >= 0.1 ? 1 : 0 },
    hc: { text: `centre ${Math.round(bar.hrc[0])} HRC · surface ${Math.round(bar.hrc[N])} HRC`, opacity: done ? 1 : 0 },
  };
  // the end view of the bar: hot austenite, martensite and the softer products at each radius
  for (let i = 0; i <= N; i++) {
    const T = at.T[i];
    const below = T <= Ms;
    const soft = below ? bar.f[i] : hardenFrac(at.I[i]);
    const mart = below ? 1 - bar.f[i] : 0;
    s[`hg${i}`] = { 'stop-opacity': below ? 0 : r2(0.85 * clamp01((T - 200) / (T0 - 200)) * (1 - soft)) };
    s[`hm${i}`] = { 'stop-opacity': r2(0.8 * mart) };
    s[`hs${i}`] = { 'stop-opacity': r2(0.8 * soft) };
  }
  return s;
}

// ---------------------------------------------------------------------------------------------------------------------
// 29. Why a flat head puts its knuckle in compression (motor/case-sizing)
// ---------------------------------------------------------------------------------------------------------------------
// Membrane theory of an ellipsoidal head of semi-axes a (the radius of the cylinder) and b (the depth). At the angle φ of
// the normal from the axis, Q = a²·sin²φ + b²·cos²φ, R2 = a²/√Q and R2/R1 = Q/b²: σφ = p·R2/2t and
// σθ = (p·R2/t)·(1 − Q/2b²). The 300 mm case at MEOP, with the wall of the cylinder in the head too. The radial growth is
// r·(σθ − ν·σφ)/E; the cylinder grows pa²/Et·(1 − ν/2).
export const HEAD = {
  ms: [3200, 4200, 4200, 4600],
  a: 150, // mm
  t: 1.37, // mm
  p: 10, // MPa
  E: 205000, // MPa
  nu: 0.3,
  k: [1, Math.SQRT2, 2], // a/b: a hemisphere, √2:1 and 2:1
  draw: { xj: 250, ya: 276, s: 1.1, xEnd: 420, rib: 0.026, amp: 16.5 }, // px per mm; px of ribbon per MPa; px per mm of growth
  plot: { x0: 506, x1: 756, xc: 836, y0: 172, k: 0.085 }, // crown to equator over x0–x1, then the cylinder to xc; px per MPa
};
/** The membrane stresses (MPa) of a head with a/b = k at the normal angle φ (rad), with the radius r of that point and
 * its height z above the equator (mm). */
export const headAt = (k: number, phi: number, p = HEAD.p) => {
  const { a, t } = HEAD;
  const b = a / k;
  const sn = Math.sin(phi);
  const cs = Math.cos(phi);
  const Q = a * a * sn * sn + b * b * cs * cs;
  const R2 = (a * a) / Math.sqrt(Q);
  return { sphi: (p * R2) / (2 * t), sth: ((p * R2) / t) * (1 - Q / (2 * b * b)), r: R2 * sn, z: (b * b * cs) / Math.sqrt(Q) };
};
/** The axial growth (mm, out of the vessel) of the head relative to its equator, at n + 1 equal steps of φ from the crown
 * (index 0) to the equator: duz = (εφ·ds + cosφ·dur)/sinφ, integrated from the equator, with ds = R1·dφ. */
export const headAxial = (k: number, n = 60, p = HEAD.p) => {
  const b = HEAD.a / k;
  const dphi = Math.PI / 2 / n;
  const uz = new Array<number>(n + 1).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    const phi = (i + 0.5) * dphi;
    const [sn, cs] = [Math.sin(phi), Math.cos(phi)];
    const h = headAt(k, phi, p);
    const R1 = ((h.r / sn) * b * b) / (HEAD.a ** 2 * sn * sn + b * b * cs * cs);
    const dur = headGrowth(k, i * dphi, p) - headGrowth(k, (i + 1) * dphi, p);
    uz[i] = uz[i + 1] + (((h.sphi - HEAD.nu * h.sth) / HEAD.E) * R1 * dphi + cs * dur) / sn;
  }
  return uz;
};
/** The radial growth (mm) of the head at φ, and of the cylinder. */
export const headGrowth = (k: number, phi: number, p = HEAD.p) => {
  const h = headAt(k, phi, p);
  return (h.r * (h.sth - HEAD.nu * h.sphi)) / HEAD.E;
};
export const headCylGrowth = (p = HEAD.p) => ((p * HEAD.a ** 2) / (HEAD.E * HEAD.t)) * (1 - HEAD.nu / 2);
export const headStage = (p: number[]) => {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const e = ease(u);
  const ks = HEAD.k;
  return {
    k,
    u,
    pr: k === 0 ? HEAD.p * e : HEAD.p,
    kk: k === 0 ? ks[0] : k === 1 ? lerp(ks[0], ks[1], e) : k === 2 ? lerp(ks[1], ks[2], e) : ks[2],
    grow: k === 3 ? e : 0,
  };
};
const hhX = (phi: number) => HEAD.plot.x0 + (phi / (Math.PI / 2)) * (HEAD.plot.x1 - HEAD.plot.x0);
const hhY = (s: number) => HEAD.plot.y0 - HEAD.plot.k * s;
export const headPlot = { X: hhX, Y: hhY };
const HH_TEXT = ['Pressurise a hemispherical head', 'Make the head flatter', 'A 2:1 head', 'How the two parts grow'];
const hhSign = (v: number) => `${Math.round(v) < 0 ? '−' : Math.round(v) > 0 ? '+' : ''}${Math.abs(Math.round(v))}`;

export function head(p: number[]): State {
  const { k, pr, kk, grow } = headStage(p);
  const { draw, plot, a, t, nu, E } = HEAD;
  const n = 60;
  const uz = headAxial(kk, n, pr);
  const wall: string[] = [];
  const pos: string[] = [];
  const neg: string[] = [];
  const hoop: string[] = [];
  const mer: string[] = [];
  const grown: string[] = [];
  const sth: number[] = [];
  for (let i = 0; i <= n; i++) {
    const phi = (i / n) * (Math.PI / 2);
    const h = headAt(kk, phi, pr);
    const X = draw.xj - h.z * draw.s;
    const Y = draw.ya - h.r * draw.s;
    // the ribbon of hoop stress, out of the wall for tension and into it for compression
    const nx = -Math.cos(phi);
    const ny = -Math.sin(phi);
    const tp = Math.max(0, h.sth) * draw.rib;
    const tn = Math.min(0, h.sth) * draw.rib;
    wall.push(`${r2(X)},${r2(Y)}`);
    pos.push(`${r2(X + nx * tp)},${r2(Y + ny * tp)}`);
    neg.push(`${r2(X + nx * tn)},${r2(Y + ny * tn)}`);
    hoop.push(`${r2(hhX(phi))},${r2(hhY(h.sth))}`);
    mer.push(`${r2(hhX(phi))},${r2(hhY(h.sphi))}`);
    grown.push(`${r2(X - uz[i] * draw.amp * grow)},${r2(Y - ((h.r * (h.sth - nu * h.sphi)) / E) * draw.amp * grow)}`);
    sth.push(h.sth);
  }
  const sc = (pr * a) / t; // the hoop stress of the cylinder
  const yCyl = draw.ya - a * draw.s;
  const crown = sth[0];
  const eq = sth[n];
  // where the hoop stress of the head turns compressive, and the zone below zero in the plot
  let zone = '';
  const iNeg = sth.findIndex((v) => v < 0);
  if (iNeg > 0) {
    const f = sth[iNeg - 1] / (sth[iNeg - 1] - sth[iNeg]);
    const phi0 = ((iNeg - 1 + f) / n) * (Math.PI / 2);
    zone = `M${r2(hhX(phi0))},${plot.y0} L${hoop.slice(iNeg).join(' L')} L${r2(hhX(Math.PI / 2))},${plot.y0} Z`;
  }
  const wEq = headGrowth(kk, Math.PI / 2, pr);
  const wCyl = headCylGrowth(pr);
  const yEqG = yCyl - wEq * draw.amp * grow;
  const yCylG = yCyl - wCyl * draw.amp * grow;
  return {
    stat: { text: HH_TEXT[k] },
    rd: { text: `a/b = ${kk.toFixed(2)} · crown ${hhSign(crown)} MPa · equator ${hhSign(eq)} MPa` },
    wall: { d: `M${wall.join(' L')}` },
    ribP: { d: `M${wall.join(' L')} L${pos.reverse().join(' L')} Z` },
    ribN: { d: `M${wall.join(' L')} L${neg.reverse().join(' L')} Z` },
    cylRib: { y: r2(yCyl - sc * draw.rib), height: r2(sc * draw.rib) },
    hoop: { d: `M${hoop.join(' L')} L${r2(hhX(Math.PI / 2))},${r2(hhY(sc))} L${plot.xc},${r2(hhY(sc))}` },
    mer: { d: `M${mer.join(' L')} L${plot.xc},${r2(hhY(sc / 2))}` },
    zone: { d: zone },
    gHead: { d: `M${grown.join(' L')}`, opacity: r2(grow) },
    gCyl: { y1: r2(yCylG), y2: r2(yCylG), opacity: r2(grow) },
    gap: {
      d: `M${draw.xj + 10},${r2(yEqG)} L${draw.xj + 16},${r2(yEqG)} L${draw.xj + 16},${r2(yCylG)} L${draw.xj + 10},${r2(yCylG)}`,
      opacity: r2(seg(grow, 0.3, 1)),
    },
    keyG: { opacity: r2(grow) },
    gapLab: { y: r2(yCyl + 18), text: `gap ${(wCyl - wEq).toFixed(2)} mm`, opacity: r2(seg(grow, 0.3, 1)) },
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// 30. A bore off the axis: the lateral offset of the CG peaks at web burnout (motor/mass-properties)
// ---------------------------------------------------------------------------------------------------------------------
// The worked example of the page: the 300 mm motor (26.61 kg inert), a 50 kg payload on the axis, and the tube grain
// (R = 150 mm, bore 100 mm, L = 1000 mm, 1770 kg/m³) with its bore 0.5 mm off the axis (illustrative). grainAt() of
// src/lib/massprops.ts gives the propellant and its centroid exactly, before and after the web burns through.
export const SLIVER = {
  ms: [3000, 4600, 4600, 4200],
  grain: { kind: 'radial', R: 150, a0: 50, L: 1000, x0: 75, rho: 1770, e: 0.5 } as Grain,
  inert: 26.61, // kg: the motor at burnout
  payload: 50, // kg
  limit: 1.0, // mm: the lateral offset allowed for the vehicle, for this example only
  zoom: 95, // % burned: the plot zooms to the end of the burn from here
  sec: { cx: 150, cy: 188, k: 0.733, ex: 20, cg: 9 }, // px per mm; the bore offset drawn ex times larger; px per mm of CG offset
  plot: { x0: 352, x1: 826, y0: 282, y1: 74, yMax: 2.5 },
};
/** The propellant (kg) and its centroid (mm), and the lateral offsets (mm) of the motor and of the vehicle, after a web
 * y (mm) has burned. */
export const sliverAt = (y: number) => {
  const g = grainAt(SLIVER.grain, y);
  const gy = g.y ?? 0;
  return { m: g.m, gy, motor: (g.m * gy) / (g.m + SLIVER.inert), vehicle: (g.m * gy) / (g.m + SLIVER.inert + SLIVER.payload) };
};
/** The web (mm) at which the given percentage of the propellant has burned, before the web burns through. */
const slvWebAt = (pct: number) => {
  const { R, a0 } = SLIVER.grain;
  return Math.sqrt(R * R - (1 - pct / 100) * (R * R - a0 * a0)) - a0;
};
type SliverPt = { y: number; f: number; motor: number; vehicle: number };
let slvCache: SliverPt[] | null = null;
/** The offsets through the burn, with more points near the end, and the web-through point exactly. */
export const sliverCurve = () => {
  if (slvCache) return slvCache;
  const { web, burnout } = webOf(SLIVER.grain);
  const m0 = sliverAt(0).m;
  const ys = new Set<number>([web, burnout]);
  for (let i = 0; i <= 300; i++) ys.add((burnout * i) / 300);
  for (let i = 0; i <= 300; i++) ys.add(slvWebAt(90) + ((burnout - slvWebAt(90)) * i) / 300);
  slvCache = [...ys]
    .sort((x, z) => x - z)
    .map((y) => {
      const s = sliverAt(y);
      return { y, f: 100 * (1 - s.m / m0), motor: s.motor, vehicle: s.vehicle };
    });
  return slvCache;
};
export const sliverStage = (p: number[]) => {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const { web, burnout } = webOf(SLIVER.grain);
  const yz = slvWebAt(SLIVER.zoom);
  const y = k === 0 ? 0 : k === 1 ? lerp(0, yz, u) : k === 2 ? lerp(yz, web, u) : lerp(web, burnout, u);
  const fMin = k < 2 ? 0 : k === 2 ? SLIVER.zoom * ease(seg(u, 0, 0.4)) : SLIVER.zoom;
  return { k, u, y, fMin };
};
const slX = (f: number, fMin: number) => SLIVER.plot.x0 + ((f - fMin) / (100 - fMin)) * (SLIVER.plot.x1 - SLIVER.plot.x0);
const slY = (v: number) => SLIVER.plot.y0 - ((SLIVER.plot.y0 - SLIVER.plot.y1) * Math.abs(v)) / SLIVER.plot.yMax;
export const sliverPlot = { X: slX, Y: slY };
export const SLIVER_TICKS = [0, 25, 50, 75, 100, 95, 96, 97, 98, 99];
const SL_TEXT = ['A bore 0.5 mm off the axis', 'The bore burns open', 'The web burns through', 'The sliver burns away'];
/** The bore as drawn: its offset is ex times larger, and its radius is mapped so that it touches the case at the web. */
const slBore = (y: number) => {
  const { R, a0, e } = SLIVER.grain;
  const ed = e * SLIVER.sec.ex;
  const a = a0 + y;
  return a <= R - e ? R - ed - (R - e - a) * ((R - ed - a0) / (R - e - a0)) : R - ed + (a - (R - e)) * SLIVER.sec.ex;
};

export function sliver(p: number[]): State {
  const { k, y, fMin } = sliverStage(p);
  const { sec, plot, grain } = SLIVER;
  const now = sliverAt(y);
  const pts = sliverCurve().filter((q) => q.y <= y + 1e-9);
  const m0 = sliverAt(0).m;
  const f = 100 * (1 - now.m / m0);
  const line = (sel: (q: SliverPt) => number, last: number) =>
    `M${pts.map((q) => `${r2(slX(q.f, fMin))},${r2(slY(sel(q)))}`).join(' L')} L${r2(slX(f, fMin))},${r2(slY(last))}`;
  const web = webOf(grain).web;
  const atWeb = sliverAt(web);
  const fWeb = 100 * (1 - atWeb.m / m0);
  const yEnd = y < web ? now : atWeb;
  const s: State = {
    stat: { text: SL_TEXT[k] },
    rd: { text: `${f.toFixed(2)}% burned · motor ${Math.abs(now.motor).toFixed(3)} mm · vehicle ${Math.abs(now.vehicle).toFixed(3)} mm` },
    bore: { cx: r2(sec.cx + grain.e * sec.ex * sec.k), r: r2(Math.max(0, slBore(y)) * sec.k) },
    boreGas: { cx: r2(sec.cx + grain.e * sec.ex * sec.k), r: r2(Math.max(0, slBore(y)) * sec.k) },
    cg: { transform: `translate(${r2(sec.cx + now.motor * sec.cg)} ${sec.cy})` },
    cgLab: { x: r2(sec.cx + now.motor * sec.cg), text: `CG ${Math.abs(now.motor).toFixed(2)} mm off` },
    propLab: { opacity: r2(clamp01(now.m / 0.3)) },
    // the names of the curves go with their live ends to the end of the web, and stay there while the sliver burns
    mLab: { x: r2(slX(Math.min(f, fWeb), fMin) + 8), y: r2(Math.min(slY(yEnd.motor) - 3, slY(yEnd.vehicle) - 15)) },
    // "vehicle" goes below its line before the curve of the motor comes down through its first position
    vLab: { x: r2(Math.min(806, slX(Math.min(f, fWeb), fMin) + 5) - (k === 3 ? 60 * ease(seg(p[3], 0, 0.15)) : 0)), y: r2(slY(yEnd.vehicle) - 1 + (k === 3 ? 18 * ease(seg(p[3], 0, 0.15)) : 0)) },
    pc: { cx: r2(sec.cx + now.gy * sec.k), opacity: y >= web - 1e-9 && now.m > 0.005 ? 1 : 0 },
    pcLab: { x: r2(sec.cx + Math.max(now.gy * sec.k, 58 - grain.R * sec.k)), text: `sliver ${now.m.toFixed(2)} kg`, opacity: y >= web - 1e-9 && now.m > 0.05 ? 1 : 0 },
    offLab: { opacity: k === 0 ? 1 : 0 },
    motor: { d: line((q) => q.motor, now.motor) },
    vehicle: { d: line((q) => q.vehicle, now.vehicle) },
    peak: { cx: r2(slX(fWeb, fMin)), cy: r2(slY(atWeb.motor)), opacity: y >= web - 1e-9 ? 1 : 0 },
    peakLab: { x: r2(slX(fWeb, fMin) - 8), y: r2(slY(atWeb.motor) - 8), opacity: y >= web - 1e-9 ? 1 : 0 },
  };
  SLIVER_TICKS.forEach((v, j) => {
    const x = slX(v, fMin);
    const fine = v >= 95 && v < 100;
    const show = x >= plot.x0 - 1 && x <= plot.x1 + 1 && (v === 100 || (fine ? fMin > 80 : fMin < 50));
    // a hidden tick stays inside the plot, so that no text is ever outside the drawing
    s[`tk${j}`] = { x: r2(show ? x : Math.min(plot.x1, Math.max(plot.x0, x))), opacity: show ? 1 : 0 };
  });
  return s;
}

// ---------------------------------------------------------------------------------------------------------------------
// 31. Datum shift at MMB: the whole pattern moves (drawing/datums-and-position)
// ---------------------------------------------------------------------------------------------------------------------
// The worked example of the page: 30 holes, ⌀11.0–11.2, with position ⌀0.5 at MMC to A, B at MMB, C. The pilot B
// measures ⌀255.83 against its MMB of ⌀255.92, so the pattern may move ⌀0.09 as a whole. patternCheck() of
// src/lib/datums.ts finds the best move. On the target, each hole's deviation is divided by the radius of its own zone,
// so that every zone is the same circle.
export const SHIFT = {
  ms: [3600, 3800, 4400, 4400],
  mmc: 11.0,
  tol: 0.5,
  pilot: { mmc: 255.9, perp: 0.02, actual: 255.83 },
  bore: 256.0, // the smallest case bore, illustrative
  part: { cx: 160, cy: 188, rf: 126, rb: 108, rh: 5, rp: 70, k: 250 }, // the end view, px; px per mm of shift
  target: { cx: 620, cy: 190, R: 116 }, // the zone of each hole, as one circle
};
/** The room for the pattern to move: the diametral datum shift of the pilot at MMB. */
export const shiftRoom = () => datumShift(SHIFT.pilot.mmc, SHIFT.pilot.perp, SHIFT.pilot.actual);
let shCache: ReturnType<typeof patternCheck> | null = null;
export const shiftResult = () => {
  if (!shCache) shCache = patternCheck({ holes: CLOSURE_HOLES, mmc: SHIFT.mmc, tol: SHIFT.tol, bonus: true, shift: shiftRoom() });
  return shCache;
};
/** The position of a hole on the target after the pattern moves by (sx, sy): its deviation over the radius of its zone. */
export const shiftDot = (i: number, sx: number, sy: number) => {
  const h = CLOSURE_HOLES[i];
  const rz = (SHIFT.tol + Math.max(0, h.size - SHIFT.mmc)) / 2;
  return { nx: (h.dx - sx) / rz, ny: (h.dy - sy) / rz };
};
export const shiftStage = (p: number[]) => {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  return {
    k,
    u,
    m: k < 2 ? 0 : k === 2 ? ease(seg(u, 0.1, 0.9)) : 1,
    room: k === 0 ? 0 : k === 1 ? r2(seg(u, 0, 0.4)) : 1,
    bore: k === 3 ? r2(seg(u, 0, 0.4)) : 0,
  };
};
const DS_TEXT = ['The CMM holds the pattern to the pilot', 'Datum B is at MMB', 'Move the pattern as a whole', 'Check the assembly'];
const shNum = (v: number) => `${v < -0.0005 ? '−' : ''}${Math.abs(v).toFixed(3)}`;
export const SHIFT_NAMED = [7, 9, 26]; // holes 8, 10 and 27: outside their zones in the fixed frame

export function shift(p: number[]): State {
  const { k, m, room, bore } = shiftStage(p);
  const res = shiftResult();
  const sx = res.shifted.s[0] * m;
  const sy = res.shifted.s[1] * m;
  const { part, target } = SHIFT;
  let worst = 0;
  let out = 0;
  const trail: string[] = [];
  const s: State = {};
  CLOSURE_HOLES.forEach((_, i) => {
    const d = shiftDot(i, sx, sy);
    const r = Math.hypot(d.nx, d.ny);
    worst = Math.max(worst, r);
    const bad = r > 1 + 1e-9;
    if (bad) out++;
    const x = target.cx + d.nx * target.R;
    const y = target.cy - d.ny * target.R;
    const d0 = shiftDot(i, 0, 0);
    if (m > 0) trail.push(`M${r2(target.cx + d0.nx * target.R)},${r2(target.cy - d0.ny * target.R)} L${r2(x)},${r2(y)}`);
    s[`d${i}`] = { cx: r2(x), cy: r2(y), fill: bad ? 'var(--rd-accent)' : 'var(--rd-ok)' };
    s[`fh${i}`] = { opacity: bad ? 1 : 0 };
    if (SHIFT_NAMED.includes(i)) s[`lb${i}`] = { x: r2(x + 8), y: r2(y + (i === 7 ? -6 : i === 9 ? 14 : 4)) };
  });
  s.stat = { text: DS_TEXT[k] };
  s.rd = {
    text:
      m > 0
        ? `the part moves (${shNum(-sx)}, ${shNum(-sy)}) mm · ${out} of 30 outside · worst ${Math.round(100 * worst)} %`
        : `held to the axis of the pilot · ${out} of 30 outside · worst ${Math.round(100 * worst)} %`,
  };
  // the frame shifts by s on the part, so in the gauge the part moves by −s: the dots, the end view and the readout show −s
  s.part = { transform: `translate(${r2(-sx * part.k)} ${r2(sy * part.k)})` };
  s.room = { opacity: room };
  s.roomT = { opacity: room };
  s.bore = { opacity: bore };
  s.trail = { d: trail.join(' '), opacity: m > 0 ? 1 : 0 };
  return s;
}

// ---------------------------------------------------------------------------------------------------------------------
// 32. The average temperature is the wrong average: the mean kinetic temperature (verify/storage-ageing)
// ---------------------------------------------------------------------------------------------------------------------
// The worked example of the page: the illustrative seal tests give E_a with arrheniusFit() of src/lib/ageing.ts, and the
// hot store is read each 3 hours over a typical day. Each reading holds for its 3 hours, as in the MKT formula. The rate
// of ageing is exp[(E_a/R)(1/T_mean − 1/T)]: the rate against a store held at the mean of the readings.
export const MKT = {
  ms: [3600, 4400, 4600, 4600],
  log: [12, 18, 24, 31, 38, 29, 21, 15], // °C, for the 3 hours from 00:00, 03:00, ...
  tests: [
    { t: 80, life: 1400 },
    { t: 100, life: 330 },
    { t: 120, life: 90 },
  ],
  temp: { x0: 64, x1: 504, y0: 160, y1: 50, tMin: 10, tMax: 40 }, // px; °C
  rate: { y0: 296, k: 21 }, // px; px per unit of rate
  cum: { x0: 640, x1: 830, y0: 296, y1: 80, max: 2 }, // px; days held at the mean
};
export type MktModel = {
  ea: number;
  mean: number;
  mkt: number;
  rates: number[];
  total: number;
  hotCold: number;
  lifeMean: number;
  lifeMkt: number;
};
let mkCache: MktModel | null = null;
/** E_a from the tests; the mean and the MKT of the log; the rate of each reading against the rate at the mean; the
 * ageing of one day, in days held at the mean; the rate at the hottest reading over the rate at the coldest; and the
 * life (years) at the mean and at the MKT. */
export const mktModel = (): MktModel => {
  if (mkCache) return mkCache;
  const fit = arrheniusFit(MKT.tests);
  const { log } = MKT;
  const mean = log.reduce((a, b) => a + b, 0) / log.length;
  const rel = (c: number) => Math.exp(fit.B * (1 / kelvin(mean) - 1 / kelvin(c)));
  const rates = log.map(rel);
  const year = 24 * 365.25;
  const tMkt = meanKineticTemperature(fit.eaKJ, log);
  mkCache = {
    ea: fit.eaKJ,
    mean,
    mkt: tMkt,
    rates,
    total: rates.reduce((a, b) => a + b, 0) / rates.length,
    hotCold: rel(Math.max(...log)) / rel(Math.min(...log)),
    lifeMean: fit.lifeAt(mean) / year,
    lifeMkt: fit.lifeAt(tMkt) / year,
  };
  return mkCache;
};
/** The ageing (in days held at the mean) from 00:00 to the hour h. */
export const mktAgeing = (h: number) =>
  mktModel().rates.reduce((a, r, i) => a + (r * Math.max(0, Math.min(3, h - 3 * i))) / 24, 0);
const mkX = (h: number) => MKT.temp.x0 + (h / 24) * (MKT.temp.x1 - MKT.temp.x0);
const mkTY = (c: number) =>
  MKT.temp.y0 - ((c - MKT.temp.tMin) / (MKT.temp.tMax - MKT.temp.tMin)) * (MKT.temp.y0 - MKT.temp.y1);
const mkRY = (v: number) => MKT.rate.y0 - v * MKT.rate.k;
const mkCX = (h: number) => MKT.cum.x0 + (h / 24) * (MKT.cum.x1 - MKT.cum.x0);
const mkCY = (a: number) => MKT.cum.y0 - (a / MKT.cum.max) * (MKT.cum.y0 - MKT.cum.y1);
export const mktPlot = { X: mkX, TY: mkTY, RY: mkRY, CX: mkCX, CY: mkCY };
/** The temperature as drawn: each reading at the middle of its 3 hours, joined by straight lines. */
const mkPts = (): [number, number][] => {
  const { log } = MKT;
  const wrap = (log[log.length - 1] + log[0]) / 2;
  return [[0, wrap], ...log.map((c, i): [number, number] => [3 * i + 1.5, c]), [24, wrap]];
};
const mkTempAt = (h: number) => {
  const pts = mkPts();
  for (let i = 1; i < pts.length; i++) {
    if (h <= pts[i][0]) {
      const [h0, c0] = pts[i - 1];
      const [h1, c1] = pts[i];
      return c0 + ((c1 - c0) * (h - h0)) / (h1 - h0);
    }
  }
  return pts[pts.length - 1][1];
};
const mkTempPath = (tau: number) => {
  const pts = mkPts().filter(([h]) => h < tau);
  return `M${[...pts, [tau, mkTempAt(tau)]].map(([h, c]) => `${r2(mkX(h))},${r2(mkTY(c))}`).join(' L')}`;
};
const mkCumPath = (tau: number, f: (h: number) => number) => {
  const hs = [0, 3, 6, 9, 12, 15, 18, 21].filter((h) => h < tau);
  return `M${[...hs, tau].map((h) => `${r2(mkCX(h))},${r2(mkCY(f(h)))}`).join(' L')}`;
};
const MK_TEXT = [
  'A store that changes each day',
  'The rate of ageing is exponential',
  'The same mean, held constant, ages less',
  'The MKT ages as much as the real store',
];

export function mkt(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const m = mktModel();
  const { temp, rate, log } = MKT;
  const tau0 = k === 0 ? 24 * seg(u, 0, 0.85) : 24;
  const tau2 = k < 2 ? 0 : k === 2 ? 24 * seg(u, 0.05, 0.9) : 24;
  const lift = k < 3 ? 0 : ease(seg(u, 0.05, 0.55)); // the constant store goes from the mean to the MKT
  const cMkt = lerp(m.mean, m.mkt, lift);
  const rMkt = lerp(1, m.total, lift);
  const showMean = k === 0 ? r2(seg(u, 0.85, 1)) : 1;
  const done3 = k === 3 ? r2(seg(u, 0.55, 0.7)) : 0;
  const hotI = log.indexOf(Math.max(...log));
  const coldI = log.indexOf(Math.min(...log));
  let rd = '';
  if (k === 0) rd = tau0 < 24 ? `${tau0.toFixed(1)} h · ${mkTempAt(tau0).toFixed(1)} °C` : `mean of the readings ${m.mean.toFixed(1)} °C`;
  else if (k === 1) rd = `1 h at ${log[hotI]} °C ages as much as ${Math.round(m.hotCold)} h at ${log[coldI]} °C`;
  else if (k === 2)
    rd = tau2 < 24
      ? `real store ${mktAgeing(tau2).toFixed(2)} · held at ${m.mean.toFixed(1)} °C ${(tau2 / 24).toFixed(2)}`
      : `one day: ${m.total.toFixed(2)} days of the mean store, ${Math.round(100 * (m.total - 1))} % more`;
  else rd = `MKT ${m.mkt.toFixed(1)} °C · life ${m.lifeMkt.toFixed(1)} years, not ${m.lifeMean.toFixed(1)}`;
  const curOn = (k === 0 && tau0 > 0 && tau0 < 24) || (k === 2 && tau2 > 0 && tau2 < 24);
  const curX = mkX(k === 2 ? tau2 : tau0);
  const s: State = {
    stat: { text: MK_TEXT[k] },
    rd: { text: rd },
    tLine: { d: mkTempPath(tau0) },
    meanLine: { opacity: showMean },
    meanLab: { opacity: showMean },
    mktLine: { y1: r2(mkTY(cMkt)), y2: r2(mkTY(cMkt)), opacity: k === 3 ? 1 : 0 },
    mktLab: { y: r2(mkTY(m.mkt) - 5), opacity: done3 },
    cur: { x1: r2(curX), x2: r2(curX), y1: k === 2 ? r2(mkRY(4.6)) : temp.y1, y2: k === 2 ? rate.y0 : temp.y0, opacity: curOn ? 1 : 0 },
    r1Line: { opacity: k >= 1 ? 1 : 0 },
    r1Lab: { opacity: k >= 1 ? 1 : 0 },
    rMLine: { y1: r2(mkRY(rMkt)), y2: r2(mkRY(rMkt)), opacity: k === 3 ? 1 : 0 },
    rMLab: { y: r2(mkRY(m.total) - 5), opacity: done3 },
    cumReal: { d: mkCumPath(tau2, mktAgeing) },
    cumMean: { d: mkCumPath(tau2, (h) => h / 24) },
    cumMkt: { d: `M${mkCX(0)},${mkCY(0)} L${mkCX(24)},${r2(mkCY(rMkt))}`, opacity: k === 3 ? 1 : 0 },
    headR: { cx: r2(mkCX(tau2)), cy: r2(mkCY(mktAgeing(tau2))), opacity: k === 2 && tau2 > 0 && tau2 < 24 ? 1 : 0 },
    headM: { cx: r2(mkCX(tau2)), cy: r2(mkCY(tau2 / 24)), opacity: k === 2 && tau2 > 0 && tau2 < 24 ? 1 : 0 },
    endR: { opacity: tau2 >= 24 ? 1 : 0 },
    endM: { opacity: tau2 >= 24 ? 1 : 0 },
    lgMkt: { opacity: k === 3 ? 1 : 0 },
  };
  log.forEach((c, i) => {
    s[`td${i}`] = { opacity: r2(clamp01((tau0 - (3 * i + 1.5)) / 0.6)) };
    const grow = k === 0 ? 0 : k === 1 ? ease(seg(u, 0.07 * i, 0.07 * i + 0.4)) : 1;
    const h = m.rates[i] * grow * rate.k;
    s[`rb${i}`] = { y: r2(rate.y0 - h), height: r2(h) };
  });
  const lab = (i: number) => (k === 0 ? 0 : k === 1 ? r2(seg(u, 0.07 * i + 0.4, 0.07 * i + 0.5)) : 1);
  s.hotLab = { opacity: lab(hotI) };
  s.coldLab = { opacity: lab(coldI) };
  return s;
}

// ---------------------------------------------------------------------------------------------------------------------
// 33. Ra does not see a radial scratch on a seal face (drawing/surface-finish)
// ---------------------------------------------------------------------------------------------------------------------
// A 5 mm square of a face-seal land, finish-faced with the feed (0.08 mm/rev) and the 0.8 mm nose radius of the worked
// example, so the lay is circular. makeProfile(), gaussianFilter() and roughnessParams() of src/lib/surface.ts give the
// roughness profiles over 4 mm with a 0.8 mm cutoff: across the lay (the radial trace), and along the lay across a
// radial scratch, 5 µm deep and 0.06 mm wide (illustrative). In the square, up is radially outward.
export const LAY = {
  ms: [4400, 4000, 4600, 4600],
  feed: 0.08, // mm/rev
  nose: 0.8, // mm
  lc: 0.8, // mm: the cutoff
  dx: 0.0005, // mm
  len: 4, // mm: the evaluation length
  limit: 0.4, // µm: Ra max on the drawing
  scratch: { depth: 5, width: 0.06, at: 3.0 }, // µm; mm; mm from the left edge of the square
  along: { rq: 0.04, corr: 0.02, at: 2.5 }, // µm; mm; mm from the inner edge: the trace along the lay
  radialAt: 1.6, // mm from the left edge: the radial trace
  band: [1.6, 3.4] as [number, number], // mm from the inner edge: the contact of the O-ring
  sq: { x0: 40, y0: 296, k: 46, mm: 5 }, // px: the left edge and the inner edge of the square; px per mm
  tr: { x0: 340, x1: 830, yA: 112, yB: 190, kz: 21 }, // px: the traces; px per µm of height
};
export type LayTrace = { z: number[]; Ra: number; Rt: number };
let lyCache: { across: LayTrace; along: LayTrace; scratched: LayTrace } | null = null;
const lyTrace = (raw: Float64Array): LayTrace => {
  const { dx, lc } = LAY;
  const r = gaussianFilter(raw, dx, lc).roughness;
  const q = roughnessParams(r, dx, lc);
  const n = 800;
  return { z: Array.from({ length: n + 1 }, (_, i) => r[Math.round((i / n) * (r.length - 1))]), Ra: q.Ra, Rt: q.Rt };
};
/** The three roughness profiles, each sampled at 801 points over the evaluation length, with their Ra and Rt (µm). */
export const layModel = () => {
  if (lyCache) return lyCache;
  const { dx, lc, len, feed, nose, along, scratch, sq } = LAY;
  const length = len + 2 * lc;
  const across = makeProfile({ kind: 'turned', feed, nose, length, dx, seed: 1 });
  const base = makeProfile({ kind: 'ground', rq: along.rq, corr: along.corr, length, dx, seed: 4 });
  // the trace along the lay starts (sq.mm − len)/2 from the left edge, after one cutoff of run-up
  const xs = lc + scratch.at - (sq.mm - len) / 2;
  const cut = Float64Array.from(base, (v, i) => {
    const w = Math.abs(i * dx - xs) / (scratch.width / 2);
    return v - (w < 1 ? scratch.depth * (1 - w * w) : 0);
  });
  lyCache = { across: lyTrace(across), along: lyTrace(base), scratched: lyTrace(cut) };
  return lyCache;
};
const lyX = (mm: number) => LAY.sq.x0 + mm * LAY.sq.k;
const lyY = (mm: number) => LAY.sq.y0 - mm * LAY.sq.k;
const lyTX = (f: number) => LAY.tr.x0 + f * (LAY.tr.x1 - LAY.tr.x0);
export const layPlot = { X: lyX, Y: lyY, TX: lyTX };
/** The trace drawn up to the fraction f of its length. */
const lyPath = (z: number[], y0: number, f: number) => {
  const n = z.length - 1;
  const j = Math.floor(f * n);
  const pts: string[] = [];
  for (let i = 0; i <= j; i++) pts.push(`${r2(lyTX(i / n))},${r2(y0 - z[i] * LAY.tr.kz)}`);
  if (j < n && f * n > j) {
    const t = f * n - j;
    pts.push(`${r2(lyTX(f))},${r2(y0 - lerp(z[j], z[j + 1], t) * LAY.tr.kz)}`);
  }
  return `M${pts.join(' L')}`;
};
const LY_TEXT = ['Across the lay', 'The lay runs around the seal', 'A radial scratch', 'Only a trace along the lay crosses it'];
export const LAY_DOTS = 8;

export function lay(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const md = layModel();
  const { tr, band, scratch, along, radialAt, sq, limit, len } = LAY;
  const fA = k === 0 ? seg(u, 0, 0.85) : 1;
  const fB = k < 3 ? 0 : seg(u, 0, 0.75);
  const off = (sq.mm - len) / 2;
  const grow = k < 2 ? 0 : k === 2 ? ease(seg(u, 0, 0.35)) : 1;
  const ra = md.across.Ra.toFixed(2);
  const rt = md.across.Rt.toFixed(1);
  let rd = '';
  if (k === 0) rd = fA < 1 ? `radial trace · ${(len * fA).toFixed(1)} mm` : `Ra ${ra} µm · Rt ${rt} µm · limit Ra ${limit}: pass`;
  else if (k === 1) rd = 'no valley crosses the O-ring: no path to the outside';
  else if (k === 2) rd = `radial trace: Ra ${ra} µm, pass · the scratch is a path across the seal`;
  else
    rd = fB < 1
      ? `trace along the lay · ${(len * fB).toFixed(1)} mm`
      : `along the lay: Ra ${md.scratched.Ra.toFixed(2)} µm · Rt ${md.scratched.Rt.toFixed(1)} µm`;
  const styOn = (k === 0 && fA < 1) || (k === 3 && fB > 0 && fB < 1);
  const sty = k === 3 ? [lyX(off + len * fB), lyY(along.at)] : [lyX(radialAt), lyY(off + len * fA)];
  const s: State = {
    stat: { text: LY_TEXT[k] },
    rd: { text: rd },
    trA: { d: lyPath(md.across.z, tr.yA, fA) },
    trALab: { opacity: fA >= 1 ? 1 : 0 },
    trB: { d: lyPath(md.scratched.z, tr.yB, fB), opacity: k === 3 ? 1 : 0 },
    trBName: { opacity: k === 3 ? 1 : 0 },
    trBLab: { opacity: fB >= 1 ? 1 : 0 },
    rTrace: { y2: r2(lyY(off + len * fA)) },
    aTrace: { x2: r2(lyX(off + len * fB)), opacity: k === 3 ? 1 : 0 },
    aName: { opacity: k === 3 ? 1 : 0 },
    stylus: { transform: `translate(${r2(sty[0])} ${r2(sty[1])})`, opacity: styOn ? 1 : 0 },
    scr: { y2: r2(lyY(sq.mm * grow)), opacity: k >= 2 ? 1 : 0 },
    scrLab: { opacity: k >= 2 ? r2(seg(grow, 0.8, 1)) : 0 },
  };
  for (let i = 0; i < LAY_DOTS; i++) {
    let x = lyX(0.3 + 0.62 * i);
    let y = lyY(0.1);
    let o = 0;
    if (k === 1) {
      // into the valleys inside the O-ring, then along them: the ridges under the O-ring stop the gas
      const rise = ease(seg(u, 0.04 * i, 0.04 * i + 0.45));
      y = lyY(lerp(0.1, band[0] - 0.14, rise));
      x += (i % 2 ? 1 : -1) * 12 * ease(seg(u, 0.55, 1));
      o = r2(seg(u, 0.04 * i, 0.04 * i + 0.1));
    } else if (k >= 2) {
      const flow = k === 2 ? 1.2 * seg(u, 0.38, 1) : 1.2 + 1.2 * u;
      if (k === 2 && u < 0.38) {
        // still in the valleys until the scratch is there
        x += (i % 2 ? 1 : -1) * 12;
        y = lyY(band[0] - 0.14);
        o = r2(1 - seg(u, 0.28, 0.36));
      } else {
        const ph = frac(i / LAY_DOTS + flow);
        x = lyX(scratch.at);
        y = lyY(0.05 + (sq.mm - 0.1) * ph);
        o = r2(Math.min(1, ph / 0.08, (1 - ph) / 0.08) * (k === 2 ? seg(u, 0.38, 0.48) : 1));
      }
    }
    s[`gd${i}`] = { cx: r2(x), cy: r2(y), opacity: clamp01(o) };
  }
  return s;
}

// ---------------------------------------------------------------------------------------------------------------------
// 34. A strain gauge reads the mean over its grid (verify/test-correlation)
// ---------------------------------------------------------------------------------------------------------------------
// The land of the 300 mm case next to a stiff ring (section 26: a 3.5 mm land over 35 mm, then the 1.37 mm wall), per
// MPa of pressure. edgeRing() gives the growth and its derivatives. The axial strain on the outer surface is the
// membrane strain plus the bending strain. A gauge reads the mean of that strain over its grid (Simpson's rule); the
// test is taken to have no other errors.
export const GRID = {
  ms: [3600, 4200, 5200, 4600],
  xMax: 30, // mm of the land in the picture
  gap: 1.0, // mm from the ring to the start of the grid: the fillet and the carrier
  long: 6.4, // mm
  short: 3.2, // mm
  move: 2.0, // mm
  plan: { x0: 120, x1: 800, y0: 66, y1: 122 }, // px: the outer surface, seen from outside
  plot: { y0: 300, y1: 160, vMin: -260, vMax: 40 }, // px; µε per MPa
};
let ggField: EdgeField | null = null;
const ggF = () => (ggField ??= edgeRing(EDGE.land.t, EDGE.land.L, 1));
/** The axial strain (µε per MPa of pressure) on the outer surface, x mm from the ring. */
export const gridStrain = (x: number) => {
  const { w, t } = ggF()(x);
  const { E, nu, r } = EDGE;
  const sx = r / (2 * t);
  const sb = (6 * -egD(t) * w[2]) / (t * t);
  const sth = (E * w[0]) / r + nu * sx;
  return ((sx + sb - nu * (sth + nu * sb)) / E) * 1e6;
};
/** The reading of a gauge with its grid from a to b (mm): the mean of the strain over the grid. */
export const gridRead = (a: number, b: number) => {
  const n = 200;
  let s = 0;
  for (let i = 0; i <= n; i++) s += (i === 0 || i === n ? 1 : i % 2 ? 4 : 2) * gridStrain(a + ((b - a) * i) / n);
  return s / (3 * n);
};
const ggX = (x: number) => GRID.plan.x0 + (x / GRID.xMax) * (GRID.plan.x1 - GRID.plan.x0);
const ggY = (v: number) =>
  GRID.plot.y0 - ((v - GRID.plot.vMin) / (GRID.plot.vMax - GRID.plot.vMin)) * (GRID.plot.y0 - GRID.plot.y1);
export const gridPlot = { X: ggX, Y: ggY };
/** A strain as drawn: a whole number with a true minus sign. */
export const ggNum = (v: number) => {
  const n = Math.round(v);
  return n < 0 ? `−${-n}` : `${n}`;
};
/** Where the grid is: its start (mm from the ring) and its length. */
export const gridStage = (p: number[]) => {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const { gap, long, short, move } = GRID;
  let a = gap;
  let L = long;
  if (k === 2) {
    const m1 = ease(seg(u, 0, 0.4));
    const m2 = ease(seg(u, 0.55, 0.95));
    a = lerp(gap + move * m1, gap, m2);
    L = lerp(long, short, m2);
  } else if (k === 3) {
    L = lerp(short, long, ease(seg(u, 0, 0.3)));
  }
  return { k, u, a, L };
};
const GG_TEXT = ['The strain next to a stiff ring', 'A gauge reads its mean', 'In a gradient, the place and the size count', 'Read the model in the same way'];

export function grid(p: number[]): State {
  const { k, u, a, L } = gridStage(p);
  const { xMax } = GRID;
  const b = a + L;
  const xs = k === 0 ? xMax * seg(u, 0, 0.85) : xMax;
  const n = Math.max(1, Math.round(xs / 0.2));
  const curve = `M${Array.from({ length: n + 1 }, (_, i) => {
    const x = (xs * i) / n;
    return `${r2(ggX(x))},${r2(ggY(gridStrain(x)))}`;
  }).join(' L')}`;
  const peak = gridStrain(0);
  const read = gridRead(a, b);
  const area = `M${r2(ggX(a))},${r2(ggY(0))} L${Array.from({ length: 41 }, (_, i) => {
    const x = a + (L * i) / 40;
    return `${r2(ggX(x))},${r2(ggY(gridStrain(x)))}`;
  }).join(' L')} L${r2(ggX(b))},${r2(ggY(0))} Z`;
  const gOn = k >= 1 ? (k === 1 ? r2(seg(u, 0, 0.2)) : 1) : 0;
  const aOn = k >= 1 ? (k === 1 ? r2(seg(u, 0.25, 0.5)) : 1) : 0;
  const slide = k === 3 ? ease(seg(u, 0.35, 0.8)) : 0;
  const mx = lerp(0, (a + b) / 2, slide);
  const mv = lerp(peak, read, slide);
  // the serpentine grid along the axis
  const rows = 6;
  const ys = Array.from({ length: rows }, (_, j) => 82 + j * 4.8);
  const serp = ys
    .map((y, j) => (j % 2 ? `${r2(ggX(b))},${r2(y)} L${r2(ggX(a))},${r2(y)}` : `${r2(ggX(a))},${r2(y)} L${r2(ggX(b))},${r2(y)}`))
    .join(' L');
  let rd = '';
  if (k === 0) rd = `model peak ${ggNum(peak)} µε per MPa, at the ring`;
  else if (k < 3)
    rd = `${L.toFixed(1)} mm grid at ${a.toFixed(1)}–${b.toFixed(1)} mm · reads ${ggNum(read)} · test/model ${(read / peak).toFixed(2)}`;
  else
    rd = slide < 1
      ? `gauge ${ggNum(read)} · model ${ggNum(mv)} · test/model ${(read / mv).toFixed(2)}`
      : `gauge ${ggNum(read)} · model over the grid ${ggNum(read)} · test/model 1.00`;
  return {
    stat: { text: GG_TEXT[k] },
    rd: { text: rd },
    curve: { d: curve },
    pk: { cx: r2(ggX(mx)), cy: r2(ggY(mv)), opacity: k === 0 ? r2(seg(u, 0, 0.1)) : 1 },
    pkLab: {
      x: r2(ggX(0) + 8),
      y: r2(ggY(peak) + 16),
      text: `model peak ${ggNum(peak)}`,
      opacity: k === 0 ? r2(seg(u, 0, 0.1)) : k === 3 ? r2(1 - seg(slide, 0, 0.3)) : 1,
    },
    modLab: {
      x: r2(ggX(b) + 6),
      y: r2(ggY(read) + 18),
      text: `model over the grid ${ggNum(read)}`,
      opacity: k === 3 ? r2(seg(slide, 0.7, 1)) : 0,
    },
    car: { x: r2(ggX(a - 0.7)), width: r2(ggX(b + 0.7) - ggX(a - 0.7)), opacity: gOn },
    serp: { d: `M${serp}`, opacity: gOn },
    gLab: { x: r2(ggX((a + b) / 2)), text: `${L.toFixed(1)} mm grid`, opacity: gOn },
    // the ends of the grid, down to the curve
    gL: { x1: r2(ggX(a)), x2: r2(ggX(a)), y2: r2(ggY(gridStrain(a))), opacity: aOn },
    gR: { x1: r2(ggX(b)), x2: r2(ggX(b)), y2: r2(ggY(gridStrain(b))), opacity: aOn },
    area: { d: area, opacity: aOn },
    avg: { x1: r2(ggX(a)), x2: r2(ggX(b)), y1: r2(ggY(read)), y2: r2(ggY(read)), opacity: aOn },
    avgLab: { x: r2(ggX(b) + 6), y: r2(ggY(read) + 4), text: `gauge reads ${ggNum(read)}`, opacity: aOn },
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// Shared by sections 35 and 37: normal random numbers and dots drawn as one path.
// ---------------------------------------------------------------------------------------------------------------------
/** A standard normal number from two uniform ones (Box–Muller). */
const boxMuller = (r: () => number) => {
  const u = Math.max(1e-12, r());
  const v = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};
/** Many small circles as one path, so that a set of dots is one element. */
const circlesPath = (pts: [number, number][], rad: number) =>
  pts.map(([x, y]) => `M${r2(x - rad)},${r2(y)} a${rad},${rad} 0 1,0 ${2 * rad},0 a${rad},${rad} 0 1,0 ${-2 * rad},0`).join(' ');

// ---------------------------------------------------------------------------------------------------------------------
// 35. What 95 % confidence means: B-basis values from 5 and from 30 tests (materials/allowables)
// ---------------------------------------------------------------------------------------------------------------------
// The worked example of the page, taken as the true population for illustration only: normal, mean 460 MPa, standard
// deviation 9 MPa, so 90 % of it is above 448.5 MPa. Twenty programmes of 5 tests and twenty of 30, drawn with a fixed
// seed. Each gives a B-basis value x̄ − k·s, with k from toleranceFactor() and x̄ and s from sampleStats() of
// src/lib/allowables.ts.
export const ALLOW = {
  ms: [4600, 5000, 5200, 4400],
  mu: 460, // MPa
  sd: 9, // MPa
  n: [5, 30],
  runs: 20,
  seeds: [1029, 2029],
  ax: { x0: 70, x1: 630, v0: 395, v1: 495 }, // px; MPa
  bell: { y0: 92, h: 46 }, // px: the base line and the height of the population curve
  rows: { y0: 118, dy: 9.3 }, // px
  dot: 1.7, // px
};
export type AllowRun = { xs: number[]; mean: number; sd: number; basis: number };
export type AllowSet = { n: number; k: number; runs: AllowRun[]; meanBasis: number; above: number; expect: number };
/** Γ(x) for x = 1/2, 1, 3/2, 2, ... */
const halfGamma = (x: number): number => (x === 1 ? 1 : x === 0.5 ? Math.sqrt(Math.PI) : (x - 1) * halfGamma(x - 1));
/** The mean of s over σ for samples of n from a normal population (c4). */
export const alC4 = (n: number) => Math.sqrt(2 / (n - 1)) * (halfGamma(n / 2) / halfGamma((n - 1) / 2));
let alCache: { p10: number; sets: AllowSet[] } | null = null;
/** The true 10th percentile, and for 5 and 30 tests: k, the programmes, the mean of their basis values, how many are
 * above the true value, and the expected basis value μ − k·c4·σ. */
export const allowModel = () => {
  if (alCache) return alCache;
  const { mu, sd, n, runs, seeds } = ALLOW;
  const p10 = mu + normalQuantile(0.1) * sd;
  const sets = n.map((nn, j) => {
    const r = rng(seeds[j]);
    const k = toleranceFactor(nn, 0.9);
    const rs = Array.from({ length: runs }, () => {
      const xs = Array.from({ length: nn }, () => mu + sd * boxMuller(r));
      const st = sampleStats(xs);
      return { xs, mean: st.mean, sd: st.sd, basis: st.mean - k * st.sd };
    });
    return {
      n: nn,
      k,
      runs: rs,
      meanBasis: rs.reduce((a, q) => a + q.basis, 0) / runs,
      above: rs.filter((q) => q.basis > p10).length,
      expect: mu - k * alC4(nn) * sd,
    };
  });
  alCache = { p10, sets };
  return alCache;
};
const alX = (v: number) => ALLOW.ax.x0 + ((v - ALLOW.ax.v0) / (ALLOW.ax.v1 - ALLOW.ax.v0)) * (ALLOW.ax.x1 - ALLOW.ax.x0);
const alRowY = (i: number) => ALLOW.rows.y0 + i * ALLOW.rows.dy;
export const allowPlot = { X: alX, rowY: alRowY };
/** The coupons of one programme as dots on its row. */
export const allowDots = (xs: number[], i: number) => circlesPath(xs.map((x): [number, number] => [alX(x), alRowY(i)]), ALLOW.dot);
const AL_TEXT = ['One programme of five tests', 'Twenty programmes of five tests', 'Twenty programmes of thirty tests', 'More tests buy allowable'];

export function allow(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const { p10, sets } = allowModel();
  const [s5, s30] = sets;
  const a0 = s5.runs[0];
  const s: State = { stat: { text: AL_TEXT[k] } };
  let shown = 0;
  let above = 0;
  let sum = 0;
  for (let i = 0; i < ALLOW.runs; i++) {
    const a = s5.runs[i];
    const b = s30.runs[i];
    const first = i === 0 && k === 0;
    const vis5 = i === 0 ? 1 : k === 0 ? 0 : k === 1 ? (u >= 0.03 + 0.045 * (i - 1) ? 1 : 0) : 1;
    const m = k < 2 ? 0 : k === 2 ? ease(seg(u, 0.03 * i, 0.03 * i + 0.3)) : 1; // from 5 tests to 30
    const nShow = first ? a.xs.filter((_, j) => u >= 0.06 + 0.09 * j).length : a.xs.length;
    s[`cA${i}`] = { d: allowDots(a.xs.slice(0, nShow), i), opacity: r2(vis5 * (1 - m)) };
    s[`cB${i}`] = { opacity: r2(m) };
    const pos = first ? lerp(a.mean, a.basis, ease(seg(u, 0.5, 0.85))) : lerp(a.basis, b.basis, m);
    const on = first ? (u >= 0.5 ? 1 : 0) : vis5;
    const hot = pos > p10;
    s[`mk${i}`] = { x1: r2(alX(pos)), x2: r2(alX(pos)), stroke: hot ? 'var(--rd-hot)' : 'var(--rd-blue)', opacity: on };
    s[`gh${i}`] = { opacity: r2(0.6 * m) };
    if (on && !(first && u < 0.85)) {
      shown++;
      if (hot) above++;
      sum += pos;
    }
  }
  const ks0 = lerp(a0.mean, a0.basis, k === 0 ? ease(seg(u, 0.5, 0.85)) : 1);
  const ksOn = k === 0 && u >= 0.5 ? 1 : 0;
  s.xb = { opacity: k === 0 && u >= 0.45 ? 1 : 0 };
  s.ks = { x2: r2(alX(ks0)), opacity: ksOn };
  s.ksLab = { opacity: ksOn };
  const end5 = k > 1 || (k === 1 && u >= 0.9) ? 1 : 0;
  const end30 = k > 2 || (k === 2 && u >= 0.9) ? 1 : 0;
  s.p5 = { opacity: end5 };
  s.p30 = { opacity: end30 };
  const gain = k === 3 ? r2(seg(u, 0.05, 0.4)) : 0;
  s.mn5 = { opacity: gain };
  s.mn30 = { opacity: gain };
  s.pGain = { opacity: k === 3 ? r2(seg(u, 0.35, 0.6)) : 0 };
  let rd = '';
  if (k === 0) {
    if (u < 0.45) rd = `programme 1: ${a0.xs.filter((_, j) => u >= 0.06 + 0.09 * j).length} of 5 tests`;
    else if (u < 0.85) rd = `x̄ ${a0.mean.toFixed(1)} MPa · s ${a0.sd.toFixed(1)} MPa`;
    else rd = `B-basis = x̄ − ${s5.k.toFixed(2)} s = ${a0.basis.toFixed(1)} MPa`;
  } else if (k < 3) {
    rd = `${shown} programmes · ${above} above ${p10.toFixed(1)} · mean basis ${(sum / Math.max(1, shown)).toFixed(1)} MPa`;
  } else {
    rd = `mean basis ${s5.meanBasis.toFixed(1)} → ${s30.meanBasis.toFixed(1)} MPa with 25 more tests`;
  }
  s.rd = { text: rd };
  return s;
}

// ---------------------------------------------------------------------------------------------------------------------
// 36. Over-ageing: the precipitates are cut, then bowed round (fundamentals/metallurgy)
// ---------------------------------------------------------------------------------------------------------------------
// A schematic model of an age-hardening aluminium alloy. The precipitates form with a time constant tau and coarsen as
// r³ = r0³ + kc·t. The stress to cut them grows as √(f·r); the stress to bow round them (Orowan) falls as √f / r. The
// strength is σ0 plus the smaller of the two, with the change-over rounded. Strength in % of the peak; time in hours at
// the ageing temperature. The numbers only set the shape.
export const OVER = {
  ms: [3400, 4800, 4600, 5400],
  tau: 2, // h
  r0: 1, // nm
  kc: 0.756, // nm³/h: puts the peak near 24 h
  rc: 3, // nm: the size where cutting and bowing need the same stress
  q: 4, // the rounding of the change-over
  s0: 30, // % of the peak: the strength of the solid solution
  t0: 0.01, // h: the start of the time axis, just after the quench
  tUnder: 3, // h
  s73: 87, // % of the peak: where T73 sits on the curve
  win: { x0: 20, x1: 360, top: 70, bot: 290, row: 176 }, // px: the slip plane and the row of precipitates
  sites: 48,
  plot: { x0: 446, x1: 836, y0: 290, y1: 70, l0: -2, l1: 3, vMax: 116 }, // px; log10 h; %
};
const ovF = (t: number) => 1 - Math.exp(-t / OVER.tau);
const ovR = (t: number) => Math.cbrt(OVER.r0 ** 3 + OVER.kc * t);
const ovRaw = (t: number) => {
  const f = ovF(t);
  const r = ovR(t);
  return { cut: Math.sqrt(f * r), oro: (OVER.rc ** 1.5 * Math.sqrt(f)) / r };
};
const ovComb = (a: number, b: number) => (a > 0 && b > 0 ? (a ** -OVER.q + b ** -OVER.q) ** (-1 / OVER.q) : 0);
let ovCache: { A: number; tPeak: number; t73: number; K: number } | null = null;
/** The scale of the strength, the time of the peak, the time of T73, and the scale of the number of particles drawn. */
export const overModel = () => {
  if (ovCache) return ovCache;
  let best = 0;
  let tPeak = 1;
  for (let l = -2; l <= 3.5; l += 0.0005) {
    const w = ovRaw(10 ** l);
    const d = ovComb(w.cut, w.oro);
    if (d > best) {
      best = d;
      tPeak = 10 ** l;
    }
  }
  const A = (100 - OVER.s0) / best;
  const S = (t: number) => {
    const w = ovRaw(t);
    return OVER.s0 + A * ovComb(w.cut, w.oro);
  };
  let lo = Math.log10(tPeak);
  let hi = 4;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (S(10 ** mid) > OVER.s73) lo = mid;
    else hi = mid;
  }
  ovCache = { A, tPeak, t73: 10 ** lo, K: (7 * ovR(tPeak)) / ovF(tPeak) };
  return ovCache;
};
/** The state of the alloy after t hours: precipitate fraction and radius, and the strength (% of the peak) with the
 * stress to cut and the stress to bow round, each as σ0 plus its own part. */
export const overAt = (t: number) => {
  const { A } = overModel();
  const w = ovRaw(t);
  const d = A * ovComb(w.cut, w.oro);
  return { f: ovF(t), r: ovR(t), s: OVER.s0 + d, cut: OVER.s0 + A * w.cut, oro: OVER.s0 + A * w.oro, d, dCut: A * w.cut, dOro: A * w.oro };
};
type OvSite = { x: number; sz: number; rank: number };
let ovSites: OvSite[] | null = null;
/** The places for precipitates along the row. Each new rank goes far from the ones before, so that the first N are
 * spread along the row for any N; the large ones have the low ranks, so the small ones go first as they coarsen. */
export const overSites = () => {
  if (ovSites) return ovSites;
  const r = rng(121);
  const { x0, x1 } = OVER.win;
  const n = OVER.sites;
  const w = (x1 - x0) / n;
  const xs = Array.from({ length: n }, (_, j) => x0 + (j + 0.5 + 0.6 * (r() - 0.5)) * w);
  const order: number[] = [Math.floor(n * (0.3 + 0.4 * r()))];
  while (order.length < n) {
    let bj = -1;
    let bd = -1;
    for (let j = 0; j < n; j++) {
      if (order.includes(j)) continue;
      const dist = Math.min(xs[j] - x0, x1 - xs[j], ...order.map((o) => Math.abs(xs[o] - xs[j]))) * (0.92 + 0.16 * r());
      if (dist > bd) {
        bd = dist;
        bj = j;
      }
    }
    order.push(bj);
  }
  ovSites = xs.map((x, j) => {
    const rank = order.indexOf(j);
    return { x, rank, sz: 1.2 - (0.4 * rank) / (n - 1) + 0.08 * (r() - 0.5) };
  });
  return ovSites;
};
const OV_HOLD = 0.65; // the sweep where the bow is complete, just before the dislocation passes the row
/** The time and the sweep of the dislocation (0 to 1, or −1 when there is none) in each stage. A first dislocation
 * passes the row. A second one follows and stays bowed at the row, so that a paused frame shows the mechanism. on is
 * the opacity of the line, and pass is 2 when the row has the marks of the first dislocation. */
export const overStage = (p: number[]) => {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const { tPeak, t73 } = overModel();
  const lt = (a: number, b: number, v: number) => 10 ** lerp(Math.log10(a), Math.log10(b), v);
  const t = k === 0 ? OVER.t0 : lt([0, OVER.t0, OVER.tUnder, tPeak][k], [0, OVER.tUnder, tPeak, t73][k], ease(seg(u, 0.06, 0.36)));
  if (k > 0 && u < 0.38) return { k, u, t, sweep: u < 0.06 ? OV_HOLD : -1, pass: u < 0.06 ? 2 : 0, on: 1 - seg(u, 0, 0.06) };
  const a = k === 0 ? 0.05 : 0.38;
  if (u < 0.7) return { k, u, t, sweep: seg(u, a, 0.7), pass: 1, on: 1 };
  return { k, u, t, sweep: OV_HOLD * seg(u, 0.72, 0.98), pass: 2, on: 1 };
};
const ovX = (t: number) =>
  OVER.plot.x0 + ((Math.log10(t) - OVER.plot.l0) / (OVER.plot.l1 - OVER.plot.l0)) * (OVER.plot.x1 - OVER.plot.x0);
const ovY = (v: number) => OVER.plot.y0 - (v / OVER.plot.vMax) * (OVER.plot.y0 - OVER.plot.y1);
export const overPlot = { X: ovX, Y: ovY };
/** A curve against log time, from t0 to tb. */
export const overCurve = (sel: (t: number) => number, ta = OVER.t0, tb = 10 ** OVER.plot.l1) => {
  const n = Math.max(2, Math.round(160 * (Math.log10(tb) - Math.log10(ta)) / (OVER.plot.l1 - OVER.plot.l0)));
  return `M${Array.from({ length: n + 1 }, (_, i) => {
    const t = 10 ** lerp(Math.log10(ta), Math.log10(tb), i / n);
    return `${r2(ovX(t))},${r2(ovY(Math.min(OVER.plot.vMax + 5, sel(t))))}`;
  }).join(' L')}`;
};
/** The precipitates seen at time t: radius in px and how much each is there (0 to 1). */
export const overParticles = (t: number) => {
  const { K } = overModel();
  const a = overAt(t);
  const nVis = (K * a.f) / a.r;
  return overSites().map((q) => {
    const v = clamp01(nVis - q.rank);
    return { x: q.x, v, rp: (2.2 + 2 * a.r) * q.sz * Math.min(1, 2 * v) };
  });
};
const OV_TEXT = ['Quenched', 'Fine precipitates are cut', 'The peak: T6', 'Over-aged: they are bowed round'];

export function overage(p: number[]): State {
  const { k, t, sweep, pass, on } = overStage(p);
  const { x0, x1, top, bot, row } = OVER.win;
  let yl = row; // the line at the left edge
  const a = overAt(t);
  const parts = overParticles(t);
  const pins = parts.filter((q) => q.v > 0.5);
  const lbar = (x1 - x0) / Math.max(1, pins.length);
  const rho = a.dOro > 0 ? clamp01(a.d / a.dOro) : 0; // the passing stress over the bowing stress
  const bypass = a.dCut > a.dOro;
  const R = lbar / (2 * Math.max(rho, 0.05));
  // the bow is drawn 2.5 times deeper than it is, up to a half circle, so that the shallow bows of the cut stage show
  const hMax = (c: number) => Math.min(c / 2, 2.5 * (c >= 2 * R ? c / 2 : R - Math.sqrt(R * R - (c * c) / 4)));
  const wrap = (rp: number) => rp + (pass === 2 ? 7 : 2); // the radius of the line round a precipitate
  let line = '';
  let lineOn = on;
  let released = pass === 2; // the marks that the first dislocation leaves
  const flat = (y: number) => {
    yl = y;
    return `M${x0},${r2(y)} L${x1},${r2(y)}`;
  };
  if (sweep < 0) {
    line = flat(bot + 6);
    lineOn = 0;
  } else if (pins.length === 0) line = flat(lerp(bot + 6, top - 50, ease(sweep)));
  else if (sweep < 0.3) line = flat(lerp(bot + 6, row + (bypass ? Math.max(...pins.map((q) => wrap(q.rp))) : 0), ease(sweep / 0.3)));
  else if (sweep <= OV_HOLD) {
    const beta = ease((sweep - 0.3) / (OV_HOLD - 0.3));
    // cut: the line goes through each precipitate. Bowed round: it touches the near side, then wraps round it up to the
    // row, outside an earlier loop, and it never goes through the precipitate.
    const w0 = bypass ? Math.max(...pins.map((q) => wrap(q.rp))) : 0;
    const [sn, cs] = [Math.sin((beta * Math.PI) / 2), Math.cos((beta * Math.PI) / 2)];
    const xs = [{ x: x0, w: w0, dx: 0 }, ...pins.map((q) => ({ x: q.x, w: bypass ? lerp(w0, wrap(q.rp), beta) : 0, dx: 1 })), { x: x1, w: w0, dx: 0 }];
    yl = row + w0 * cs;
    line = `M${x0},${r2(yl)}`;
    for (let i = 1; i < xs.length; i++) {
      const y = r2(row + xs[i].w * cs);
      const dx = xs[i].dx * xs[i].w * sn;
      const c = xs[i].x - dx - xs[i - 1].x - xs[i - 1].dx * xs[i - 1].w * sn;
      const h = beta * hMax(c);
      const end = `${r2(xs[i].x - dx)},${y}`;
      if (h < 0.3) line += ` L${end}`;
      else {
        const ra = (c * c) / 4 / (2 * h) + h / 2;
        line += ` A${r2(ra)},${r2(ra)} 0 0 1 ${end}`;
      }
      if (dx > 0.3) line += ` A${r2(xs[i].w)},${r2(xs[i].w)} 0 0 0 ${r2(xs[i].x + dx)},${y}`;
    }
  } else {
    released = true;
    line = flat(lerp(row - Math.min(hMax(lbar), lbar / 2), top - 10, ease((sweep - OV_HOLD) / (1 - OV_HOLD))));
  }
  const s: State = {
    stat: { text: OV_TEXT[k] },
    disl: { d: line, opacity: r2(lineOn) },
    dislL: { transform: `translate(0 ${r2(yl)})`, opacity: r2(released && pass === 1 ? lineOn * (1 - seg(sweep, OV_HOLD, OV_HOLD + 0.04)) : lineOn * seg(yl, top, top + 20)) },
    ptL: { opacity: r2(pins.length > 1 ? (sweep < 0 ? seg(p[k] ?? 1, 0.3, 0.36) : pass === 2 && on === 1 ? seg(sweep, 0.28, 0.34) : pass === 1 ? 1 - seg(sweep, 0, 0.05) : on) : 0) },
    lpL: { opacity: r2(k === 3 && pass === 2 && on === 1 ? seg(sweep, 0.28, 0.34) : 0) },
    tau: { y2: r2(bot - 1.7 * a.s) },
    curve: { d: overCurve((tt) => overAt(tt).s, OVER.t0, Math.max(OVER.t0 * 1.0001, t)) },
    cutC: { opacity: k >= 1 ? (k === 1 ? r2(seg(p[1] ?? 0, 0.5, 0.7)) : 1) : 0 },
    oroC: { opacity: k >= 2 ? (k === 2 ? r2(seg(p[2] ?? 0, 0.45, 0.65)) : 1) : 0 },
    lgCut: { opacity: k >= 1 ? (k === 1 ? r2(seg(p[1] ?? 0, 0.5, 0.7)) : 1) : 0 },
    lgOro: { opacity: k >= 2 ? (k === 2 ? r2(seg(p[2] ?? 0, 0.45, 0.65)) : 1) : 0 },
    dot: { cx: r2(ovX(t)), cy: r2(ovY(a.s)) },
    cur: { x1: r2(ovX(t)), x2: r2(ovX(t)) }, // the mark on the time axis
    labU: { opacity: k >= 1 && (k > 1 || (p[1] ?? 0) >= 0.45) ? 1 : 0 },
    labP: { opacity: k >= 2 && (k > 2 || (p[2] ?? 0) >= 0.4) ? 1 : 0 },
    lab73: { opacity: k === 3 && (p[3] ?? 0) >= 0.35 ? 1 : 0 },
  };
  const tText = t < 1 ? t.toFixed(2) : t < 10 ? t.toFixed(1) : t.toFixed(0);
  const mech = sweep < 0 || pins.length === 0 ? '' : bypass ? ' · bowed round' : ' · cut';
  s.rd = { text: k === 0 ? `quenched · strength ${Math.round(a.s)}% of the peak` : `${tText} h · strength ${Math.round(a.s)}% of the peak${mech}` };
  parts.forEach((q, j) => {
    const mark = released && q.v > 0.5 && on === 1;
    const e = 0.75 * q.rp;
    s[`pt${j}`] = { r: r2(Math.max(0, q.rp)), opacity: r2(clamp01(4 * (q.v - 0.5))) }; // seen when it holds the line
    s[`sh${j}`] = { x1: r2(q.x - e), y1: r2(row + e), x2: r2(q.x + e), y2: r2(row - e), opacity: mark && !bypass ? 1 : 0 };
    s[`lp${j}`] = { r: r2(q.rp + 2.5), opacity: mark && bypass ? 1 : 0 };
  });
  return s;
}

// ---------------------------------------------------------------------------------------------------------------------
// 37. Guard bands: which bores are accepted, and which should have been (drawing/gauging)
// ---------------------------------------------------------------------------------------------------------------------
// The ⌀150 H8 seal bore of the worked example: 0 to 63 µm over 150.000 mm, measured with u_c = 2.64 µm (U = 5.3 µm).
// The process (standard deviation 9 µm) has drifted to 50 µm, for illustration only; at the end it is centred at
// 31.5 µm, the value of the example. Four hundred bores drawn with a fixed seed: each has a true size and a measured
// size. decisionRisk() of src/lib/gauging.ts gives the exact risks.
export const GUARD = {
  ms: [4600, 4400, 4600, 5000],
  lsl: 0, // µm
  usl: 63, // µm
  uc: 2.64, // µm
  sd: 9, // µm
  drift: 50, // µm
  centre: 31.5, // µm
  n: 400,
  seed: 13,
  plot: { x0: 70, x1: 310, y0: 300, y1: 60, v0: -5, v1: 85 }, // px; µm
  cell: { xs: [560, 700, 840], ys: [92, 176, 260] }, // px: the edges of the decision table
};
let gbCache: { z: number[]; e: number[] } | null = null;
const gbDraws = () => {
  if (gbCache) return gbCache;
  const r = rng(GUARD.seed);
  const z = Array.from({ length: GUARD.n }, () => boxMuller(r));
  const e = Array.from({ length: GUARD.n }, () => boxMuller(r));
  gbCache = { z, e };
  return gbCache;
};
/** The bores of a process with this mean: true and measured sizes (µm). */
export const guardParts = (mean: number) => {
  const { z, e } = gbDraws();
  return z.map((zi, i) => {
    const x = mean + GUARD.sd * zi;
    return { x, y: x + GUARD.uc * e[i] };
  });
};
/** The counts of the four outcomes for the first `shown` bores, and the exact risks. */
export const guardCount = (mean: number, lo: number, hi: number, shown = GUARD.n) => {
  const c = { okA: 0, fr: 0, fa: 0, badR: 0, bad: 0 };
  guardParts(mean)
    .slice(0, shown)
    .forEach(({ x, y }) => {
      const good = x >= GUARD.lsl && x <= GUARD.usl;
      const acc = y >= lo && y <= hi;
      if (!good) c.bad++;
      if (good && acc) c.okA++;
      else if (good) c.fr++;
      else if (acc) c.fa++;
      else c.badR++;
    });
  const risk = decisionRisk({ lsl: GUARD.lsl, usl: GUARD.usl, lo, hi, mean, sd: GUARD.sd, uc: GUARD.uc });
  return { ...c, risk };
};
const gbX = (v: number) => GUARD.plot.x0 + ((v - GUARD.plot.v0) / (GUARD.plot.v1 - GUARD.plot.v0)) * (GUARD.plot.x1 - GUARD.plot.x0);
const gbY = (v: number) => GUARD.plot.y0 - ((v - GUARD.plot.v0) / (GUARD.plot.v1 - GUARD.plot.v0)) * (GUARD.plot.y0 - GUARD.plot.y1);
export const guardPlot = { X: gbX, Y: gbY };
/** A probability as text: ppm when it is small. */
export const gbRisk = (q: number) => (q < 0.001 ? `${Math.round(q * 1e6)} ppm` : `${(100 * q).toFixed(2)}%`);
export const guardStage = (p: number[]) => {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const U = 2 * GUARD.uc;
  let mean = GUARD.drift;
  let g = 0;
  let shown = GUARD.n;
  let cls = 1;
  if (k === 0) {
    shown = Math.round(GUARD.n * seg(u, 0.05, 0.85));
    cls = 0;
  } else if (k === 1) cls = r2(seg(u, 0.15, 0.4));
  else if (k === 2) g = ease(seg(u, 0.1, 0.6));
  else {
    g = 1;
    mean = lerp(GUARD.drift, GUARD.centre, ease(seg(u, 0.1, 0.7)));
  }
  return { k, u, mean, g, lo: GUARD.lsl + g * U, hi: GUARD.usl - g * U, shown, cls };
};
const GB_TEXT = ['Each bore has a true and a measured size', 'Simple acceptance', 'Guarded acceptance', 'A centred process makes the rule cheap'];

export function guard(p: number[]): State {
  const { k, u, mean, lo, hi, shown, cls } = guardStage(p);
  const parts = guardParts(mean).slice(0, shown);
  const groups: Record<string, [number, number][]> = { dNew: [], dOk: [], dRej: [], dFa: [], dFr: [] };
  parts.forEach(({ x, y }) => {
    const pt: [number, number] = [gbX(x), gbY(y)];
    if (cls === 0) {
      groups.dNew.push(pt);
      return;
    }
    const good = x >= GUARD.lsl && x <= GUARD.usl;
    const acc = y >= lo && y <= hi;
    (good ? (acc ? groups.dOk : groups.dFr) : acc ? groups.dFa : groups.dRej).push(pt);
  });
  const c = guardCount(mean, lo, hi, shown);
  const lines = k === 0 ? 0 : k === 1 ? r2(seg(u, 0, 0.15)) : 1;
  const table = k === 0 ? 0 : k === 1 ? r2(seg(u, 0.35, 0.5)) : 1;
  const { pfa, pfr, pOut } = c.risk;
  const s: State = {
    stat: { text: GB_TEXT[k] },
    dNew: { d: circlesPath(groups.dNew, 1.6), opacity: r2(1 - cls) },
    dOk: { d: circlesPath(groups.dOk, 1.6), opacity: cls },
    dRej: { d: circlesPath(groups.dRej, 1.6), opacity: cls },
    dFa: { d: circlesPath(groups.dFa, 2.8), opacity: cls },
    dFr: { d: circlesPath(groups.dFr, 2.6), opacity: cls },
    accHi: { y1: r2(gbY(hi)), y2: r2(gbY(hi)), opacity: lines },
    accLo: { y1: r2(gbY(lo)), y2: r2(gbY(lo)), opacity: lines },
    hiLab: { y: r2(gbY(hi) + 4), text: `accept up to ${hi.toFixed(1)}`, opacity: lines },
    loLab: { y: r2(gbY(lo) + 4), text: `from ${lo.toFixed(1)}`, opacity: lines },
    tbl: { opacity: table },
    nOk: { text: String(c.okA), opacity: table },
    nFr: { text: String(c.fr), opacity: table },
    nFa: { text: String(c.fa), opacity: table },
    nRej: { text: String(c.badR), opacity: table },
    qOk: { text: gbRisk(1 - pOut - pfr), opacity: table },
    qFr: { text: gbRisk(pfr), opacity: table },
    qFa: { text: gbRisk(pfa), opacity: table },
    qRej: { text: gbRisk(Math.max(0, pOut - pfa)), opacity: table },
  };
  let rd = '';
  if (k === 0) rd = `${shown} bores · ${c.bad} out of tolerance`;
  else if (k === 1) rd = `simple acceptance · ${c.fa} bad bores accepted · ${c.fr} good bores rejected`;
  else if (k === 2) rd = `guarded by ${(GUARD.usl - hi).toFixed(1)} µm · ${c.fa} bad accepted · ${c.fr} good rejected`;
  else rd = `process at ${mean.toFixed(1)} µm · false accept ${gbRisk(pfa)} · false reject ${gbRisk(pfr)}`;
  s.rd = { text: rd };
  return s;
}

// ---------------------------------------------------------------------------------------------------------------------
// 38. A hot motor pushes harder for a shorter time (motor/propellant)
// ---------------------------------------------------------------------------------------------------------------------
// The MEOP worked example of the page, with meopBuildUp() of src/lib/propellant.ts: 8.8 MPa nominal peak at 20 °C,
// n = 0.35, σp = 0.13 %/K, a firing range of −40 to +60 °C, and the variations of the example. At constant Kn, a change
// of temperature scales the pressure by exp(πK ΔT) and the time by its inverse, so every trace has the same ∫p dt.
// The shape of the trace and the 10 s burn are for illustration only.
export const HOTCOLD = {
  ms: [3600, 4000, 4400, 4400],
  inp: { pNom: 8.8, tRef: 20, tHot: 60, tCold: -40, n: 0.35, sigmaP: 0.0013, rateVar: 0.03, abVar: 0.01, atVar: 0.01, other: 0 } as MeopInputs,
  tb: 10, // s: the nominal action time, for illustration only
  plot: { x0: 70, x1: 690, y0: 290, y1: 56, tMax: 12, pMax: 11 },
};
let hcCache: ReturnType<typeof meopBuildUp> | null = null;
/** The MEOP build-up of the worked example (the page's calculator does the same). */
export const hotColdModel = () => (hcCache ??= meopBuildUp(HOTCOLD.inp));
/** The nominal trace, a fraction of the nominal peak, at the fraction tau of the nominal action time. */
export const hcShape = (tau: number) => {
  if (tau <= 0 || tau >= 1) return 0;
  const base = 8.2 / 8.8;
  if (tau < 0.02) return base * (tau / 0.02) ** 0.6;
  if (tau < 0.92) return base + (0.6 / 8.8) * Math.sin((Math.PI * (tau - 0.02)) / 0.9);
  return base * (1 - (tau - 0.92) / 0.08) ** 1.6;
};
/** The pressure (MPa) of a motor at the temperature T at the time t (s). */
export const hcPressure = (T: number, t: number) => {
  const { inp, tb } = HOTCOLD;
  const f = Math.exp(hotColdModel().piK * (T - inp.tRef));
  return inp.pNom * f * hcShape((t * f) / tb);
};
/** The burn of a motor at T: its peak pressure, its action time and its ∫p dt (MPa·s). */
export const hcBurn = (T: number) => {
  const { inp, tb } = HOTCOLD;
  const f = Math.exp(hotColdModel().piK * (T - inp.tRef));
  let area = 0;
  const n = 2000;
  for (let i = 0; i < n; i++) area += hcShape((i + 0.5) / n) / n;
  return { peak: inp.pNom * f * hcShape(0.47), time: tb / f, impulse: inp.pNom * tb * area };
};
const hcX = (t: number) => HOTCOLD.plot.x0 + (t / HOTCOLD.plot.tMax) * (HOTCOLD.plot.x1 - HOTCOLD.plot.x0);
const hcY = (p: number) => HOTCOLD.plot.y0 - (p / HOTCOLD.plot.pMax) * (HOTCOLD.plot.y0 - HOTCOLD.plot.y1);
export const hotColdPlot = { X: hcX, Y: hcY };
/** A trace drawn up to the time t (scaled in pressure by k), as a path, and its area to the axis. */
const hcTrace = (T: number, t: number, k = 1) => {
  const pts: string[] = [];
  const n = 240;
  for (let i = 0; i <= n; i++) {
    const ti = (t * i) / n;
    pts.push(`${r2(hcX(ti))},${r2(hcY(k * hcPressure(T, ti)))}`);
  }
  return { line: `M${pts.join(' L')}`, area: `M${r2(hcX(0))},${r2(hcY(0))} L${pts.join(' L')} L${r2(hcX(t))},${r2(hcY(0))} Z` };
};
const HC_TEXT = ['The nominal motor, 20 °C', 'A hot motor, +60 °C', 'A cold motor, −40 °C', 'MEOP comes from the hot motor'];

export function hotcold(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const m = hotColdModel();
  const { inp, plot } = HOTCOLD;
  const hot = hcBurn(inp.tHot);
  const cold = hcBurn(inp.tCold);
  const nom = hcBurn(inp.tRef);
  // each trace stops at its own burn time
  const run = (stage: number, end: number) => (k < stage ? 0 : k === stage ? Math.min(end, plot.tMax * seg(u, 0, 0.9)) : end);
  const tN = run(0, nom.time);
  const tH = run(1, hot.time);
  const tC = run(2, cold.time);
  const trN = hcTrace(inp.tRef, tN);
  const trH = hcTrace(inp.tHot, tH);
  const trC = hcTrace(inp.tCold, tC);
  const meopOn = k === 3 ? r2(seg(u, 0.1, 0.4)) : 0;
  const minOn = k === 3 ? r2(seg(u, 0.5, 0.8)) : 0;
  const hotShare = (m.pHot - inp.pNom) / (m.meop - inp.pNom);
  let rd = '';
  if (k === 0) rd = tN < nom.time ? `${tN.toFixed(1)} s · ${hcPressure(inp.tRef, tN).toFixed(2)} MPa` : `peak ${nom.peak.toFixed(2)} MPa · ${nom.time.toFixed(1)} s`;
  else if (k === 1) rd = `hot: peak ${m.pHot.toFixed(2)} MPa, ${(100 * (1 - m.burnTimeHot)).toFixed(1)}% shorter`;
  else if (k === 2) rd = `cold: peak ${m.pCold.toFixed(2)} MPa, ${(100 * (m.burnTimeCold - 1)).toFixed(1)}% longer · same ∫p dt`;
  else rd = `MEOP ${m.meop.toFixed(2)} MPa · the hot day is ${Math.round(100 * hotShare)}% of the margin`;
  return {
    stat: { text: HC_TEXT[k] },
    rd: { text: rd },
    nomLine: { d: trN.line },
    hotLine: { d: trH.line, opacity: k >= 1 ? 1 : 0 },
    coldLine: { d: trC.line, opacity: k >= 2 ? 1 : 0 },
    hotArea: { d: trH.area, opacity: k === 2 ? r2(0.5 * seg(u, 0.85, 1)) : 0 },
    coldArea: { d: trC.area, opacity: k === 2 ? r2(0.5 * seg(u, 0.85, 1)) : 0 },
    sameLab: { opacity: k === 2 ? r2(seg(u, 0.9, 1)) : 0 },
    meop: { opacity: meopOn },
    meopLab: { opacity: meopOn },
    band: { opacity: meopOn },
    // the cold motor on the low side of the variations: its peak is the lowest of the range
    minLine: { d: hcTrace(inp.tCold, cold.time, 1 - m.rssLo).line, opacity: minOn },
    minLab: { opacity: minOn },
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// 39. The Kaiser and the Felicity effects: what acoustic emission hears in a composite case (motor/composite-cases)
// ---------------------------------------------------------------------------------------------------------------------
// Two proof cycles of a wound case, with the acoustic emission of a sound case and of a damaged one. The sound case is
// quiet on the second load until the previous maximum (Kaiser). The damaged case starts to emit at 80 % of it (a
// Felicity ratio of 0.80), and it keeps emitting in the hold. The loads, the hit rates and the ratio are for
// illustration only: the criteria come from the programme and its qualified AE procedure.
export const FEL = {
  ms: [4200, 3800, 4200, 3800],
  onset1: 0.55, // the load (fraction of proof) at which the first load starts to make noise
  felicity: 0.8, // the Felicity ratio of the damaged case
  tl: { up1: 0.25, hold1: 0.33, down1: 0.42, up2: 0.5, top2: 0.75, end: 1 }, // the load sequence along the time axis
  plot: { x0: 110, x1: 690, qy0: 124, qy1: 56, good: 200, bad: 286, amp: 46 },
};
/** The load, as a fraction of the proof pressure, along the time axis (tau from 0 to 1). */
export const felLoad = (tau: number) => {
  const { up1, hold1, down1, up2, top2 } = FEL.tl;
  if (tau <= 0) return 0;
  if (tau < up1) return tau / up1;
  if (tau < hold1) return 1;
  if (tau < down1) return 1 - (tau - hold1) / (down1 - hold1);
  if (tau < up2) return 0;
  if (tau < top2) return (tau - up2) / (top2 - up2);
  return 1;
};
/** The rate of hits (per unit of tau) of a case: sound or damaged. Load rising above the onset makes noise; a sound
 * case falls quiet in a hold, and on a second load until its previous maximum (Kaiser). */
export const felRate = (tau: number, damaged: boolean) => {
  const { up1, hold1, up2, top2 } = FEL.tl;
  const q = felLoad(tau);
  if (tau < up1) return q > FEL.onset1 ? 900 * (q - FEL.onset1) : 0;
  if (tau < hold1) return 400 * Math.exp(-(tau - up1) / 0.015) + (damaged ? 90 : 0);
  if (tau < up2) return 0;
  if (tau < top2) {
    const start = damaged ? FEL.felicity : 1;
    return q > start ? 1400 * (q - start) : 0;
  }
  return damaged ? 220 : 0;
};
type Hit = { tau: number; amp: number };
let felCache: { good: Hit[]; bad: Hit[] } | null = null;
/** The hits of each case: the times where the integral of the rate passes a whole number, with a random amplitude. */
export const felHits = () => {
  if (felCache) return felCache;
  const make = (damaged: boolean, seed: number) => {
    const rnd = rng(seed);
    const out: Hit[] = [];
    let acc = 0;
    let was = 0;
    const n = 4000;
    for (let i = 0; i < n; i++) {
      const tau = (i + 0.5) / n;
      const rate = felRate(tau, damaged);
      // the first hit comes when the noise starts, so the onset of the noise is the onset of the hits
      if (was === 0 && rate > 0) acc = Math.max(acc, 0.9999);
      was = rate;
      acc += rate / n;
      while (acc >= 1) {
        acc -= 1;
        out.push({ tau, amp: 0.35 + 0.65 * rnd() ** 1.7 });
      }
    }
    return out;
  };
  felCache = { good: make(false, 21), bad: make(true, 22) };
  return felCache;
};
/** The first hit of the second load, as a fraction of the previous maximum: the Felicity ratio (1 = Kaiser). */
export const felRatio = (damaged: boolean) => {
  const hits = (damaged ? felHits().bad : felHits().good).filter((h) => h.tau > FEL.tl.up2);
  return hits.length ? felLoad(hits[0].tau) : 1;
};
const feX = (tau: number) => FEL.plot.x0 + tau * (FEL.plot.x1 - FEL.plot.x0);
const feQY = (q: number) => FEL.plot.qy0 - q * (FEL.plot.qy0 - FEL.plot.qy1);
export const felPlot = { X: feX, QY: feQY };
const feHitsPath = (hits: Hit[], row: number, upTo: number) =>
  hits
    .filter((h) => h.tau <= upTo)
    .map((h) => `M${r2(feX(h.tau))},${row} V${r2(row - h.amp * FEL.plot.amp)}`)
    .join(' ') || `M${feX(0)},${row}`;
const FE_TEXT = ['The first load makes noise', 'Load it again: the Kaiser effect', 'A damaged case: the Felicity effect', 'Noise in the hold'];

export function felicity(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const { tl } = FEL;
  const hits = felHits();
  // the sound case plays through the two loads; then the damaged case plays through them again
  const tG = k === 0 ? tl.hold1 * u : k === 1 ? lerp(tl.hold1, tl.end, u) : tl.end;
  const tB = k < 2 ? 0 : k === 2 ? lerp(0, tl.top2, u) : lerp(tl.top2, tl.end, u);
  const cursor = k < 2 ? tG : tB;
  const pres: string[] = [];
  for (let i = 0; i <= 200; i++) {
    const t = (cursor * i) / 200;
    pres.push(`${r2(feX(t))},${r2(feQY(felLoad(t)))}`);
  }
  const ratio = felRatio(true);
  const nG = hits.good.filter((h) => h.tau <= tG).length;
  const nB = hits.bad.filter((h) => h.tau <= tB).length;
  const holdB = hits.bad.filter((h) => h.tau > tl.top2 && h.tau <= tB).length;
  let rd = '';
  if (k === 0) rd = `load ${Math.round(100 * felLoad(tG))}% of proof · ${nG} hits`;
  else if (k === 1) rd = tG < tl.top2 ? `reload ${Math.round(100 * felLoad(tG))}% · quiet` : `quiet to the previous maximum: Felicity ratio ≥ 1.00`;
  else if (k === 2) rd = tB < tl.up2 + ratio * (tl.top2 - tl.up2) ? `damaged case · ${nB} hits` : `noise from ${Math.round(100 * ratio)}%: Felicity ratio ${ratio.toFixed(2)}`;
  else rd = `hold at proof: ${holdB} more hits from the damaged case, none from the sound one`;
  const fOn = k >= 2 && tB >= tl.up2 + ratio * (tl.top2 - tl.up2) ? 1 : 0;
  return {
    stat: { text: FE_TEXT[k] },
    rd: { text: rd },
    pres: { d: `M${pres.join(' L')}` },
    cur: { x1: r2(feX(cursor)), x2: r2(feX(cursor)), opacity: (k < 2 ? tG : tB) > 0 && (k < 2 ? tG : tB) < tl.end ? 1 : 0 },
    goodHits: { d: feHitsPath(hits.good, FEL.plot.good, tG) },
    badHits: { d: feHitsPath(hits.bad, FEL.plot.bad, tB) },
    badRow: { opacity: k >= 2 ? 1 : 0.35 },
    kaiser: { opacity: k === 1 ? r2(seg(u, 0.85, 1)) : k > 1 ? 1 : 0 },
    fel: { opacity: fOn },
    felLab: { opacity: fOn },
    hold: { opacity: k === 3 ? r2(seg(u, 0.5, 0.8)) : 0 },
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// 40. A leak check between two seals pushes the primary seal the wrong way (seals/sealing-strategy)
// ---------------------------------------------------------------------------------------------------------------------
// A radial joint with two O-rings and a leak-check port between them, in section; schematic. The test pressure in the
// space between the seals pushes the primary ring toward the chamber, onto the incorrect wall of its groove. After the
// port is plugged, the ring stays there. At ignition, the chamber pressure must move it across the groove before it can
// press it into the gap on the far side.
export const PORT = {
  ms: [2600, 4200, 3200, 5000],
  gapY: 150, // the bore of the outer part (the top of the gap)
  spigotY: 157, // the top of the spigot (the bottom of the gap)
  depth: 44, // px: the groove depth below the spigot surface
  g1: [196, 286] as [number, number], // the primary groove (x of its walls)
  g2: [446, 536] as [number, number], // the secondary groove
  port: 366, // x of the port
  r: 21, // px: half the height of the squeezed section
  a: 27, // px: half its width
  x0: 40,
  x1: 716,
};
/** The section of a squeezed ring: a superellipse, flatter on the side that is pressed against a wall. */
const ptRing = (cx: number, cy: number, a: number, b: number, flatL: number, flatR: number) => {
  const pts: string[] = [];
  for (let i = 0; i < 64; i++) {
    const th = (2 * Math.PI * i) / 64;
    const c = Math.cos(th);
    const s = Math.sin(th);
    const n = 2.4 + 2.6 * (c >= 0 ? flatR : flatL);
    pts.push(`${r2(cx + a * Math.sign(c) * Math.abs(c) ** (2 / n))},${r2(cy + b * Math.sign(s) * Math.abs(s) ** (2 / n))}`);
  }
  return `M${pts.join(' L')} Z`;
};
/** The place of a ring in its groove: −1 against the chamber-side wall, 0 in the middle, +1 against the far wall. */
export const portRing = (g: [number, number], pos: number) => {
  const { a } = PORT;
  const mid = (g[0] + g[1]) / 2;
  const room = (g[1] - g[0]) / 2 - a;
  return { cx: mid + pos * room, flatL: clamp01(-pos), flatR: clamp01(pos) };
};
export const portStage = (p: number[]) => {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  // the place of each ring, the test gas between the seals, the plug, and the chamber gas
  let pos1 = 0;
  let pos2 = 0;
  let test = 0;
  let plug = 0;
  let hot = 0;
  let blow = 0;
  if (k === 1) {
    test = ease(seg(u, 0, 0.35));
    pos1 = -ease(seg(u, 0.3, 0.7));
    pos2 = ease(seg(u, 0.3, 0.7));
  } else if (k === 2) {
    test = 1 - ease(seg(u, 0, 0.4));
    plug = ease(seg(u, 0.4, 0.7));
    pos1 = -1;
    pos2 = lerp(1, 0.6, ease(seg(u, 0, 0.5)));
  } else if (k === 3) {
    plug = 1;
    hot = ease(seg(u, 0, 0.2));
    pos1 = lerp(-1, 1, ease(seg(u, 0.2, 0.75)));
    pos2 = 0.6;
    blow = seg(u, 0.22, 0.32) * (1 - seg(u, 0.6, 0.75));
  }
  return { k, u, pos1, pos2, test, plug, hot, blow };
};
const PT_TEXT = ['Assembled', 'Leak check from the port', 'Port vented and plugged', 'Ignition'];

export function port(p: number[]): State {
  const { k, u, pos1, pos2, test, plug, hot, blow } = portStage(p);
  const { gapY, depth, g1, g2, r, a } = PORT;
  const cy = gapY + r;
  const r1 = portRing(g1, pos1);
  const r2_ = portRing(g2, pos2);
  const cavL = r1.cx + a * 0.6;
  const cavR = r2_.cx - a * 0.6;
  let rd = '';
  if (k === 0) rd = 'each ring squeezed, near the middle of its groove';
  else if (k === 1) rd = 'the test gas pushes the primary toward the chamber: the wrong wall';
  else if (k === 2) rd = 'the primary stays on the wrong wall';
  else rd = u < 0.75 ? 'the chamber pressure pushes the primary across its groove' : 'the primary is pressed into the gap: it seals';
  return {
    stat: { text: PT_TEXT[k] },
    rd: { text: rd },
    ring1: { d: ptRing(r1.cx, cy, a, r, r1.flatL, r1.flatR) },
    ring2: { d: ptRing(r2_.cx, cy, a, r, r2_.flatL, r2_.flatR) },
    // the test gas: the gap between the rings, and the part of each groove on the side of the space between them
    testGas: {
      d: `M${r2(cavL)},${gapY} H${r2(cavR)} V${PORT.spigotY} H${r2(cavL)} Z M${r2(r1.cx + a * 0.7)},${PORT.spigotY} H${g1[1]} V${gapY + depth} H${r2(r1.cx + a * 0.7)} Z M${g2[0]},${PORT.spigotY} H${r2(r2_.cx - a * 0.7)} V${gapY + depth} H${g2[0]} Z`,
      opacity: r2(0.55 * test),
    },
    portGas: { opacity: r2(0.55 * test) },
    plug: { opacity: r2(plug) },
    hotGas: { opacity: r2(0.6 * hot) },
    hotFront: { d: `M${PORT.x0},${gapY} L${r2(r1.cx - a * 0.7)},${gapY} L${r2(r1.cx - a * 0.7)},${gapY + depth} L${g1[0]},${gapY + depth} L${g1[0]},${PORT.spigotY} L${PORT.x0},${PORT.spigotY} Z`, opacity: r2(0.6 * hot) },
    blow: { opacity: r2(blow), transform: `translate(${r2(r1.cx + a + 6 + 30 * blow)} ${gapY + 3})` },
    wrong: { opacity: k === 2 ? r2(seg(u, 0.5, 0.8)) : k === 3 ? r2(1 - seg(u, 0.2, 0.35)) : 0 },
    arrows: { opacity: k === 1 ? r2(seg(u, 0.3, 0.5) * (1 - seg(u, 0.9, 1))) : 0 },
    // at ignition: the push of the chamber gas, in the groove behind the primary ring
    push: {
      d: `M${g1[0] + 4},${gapY + depth - 12} H${r2(r1.cx - a - 4)} m-6,-5 l6,5 l-6,5`,
      opacity: k === 3 ? r2(clamp01((r1.cx - a - g1[0] - 14) / 8)) : 0,
    },
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// 41. True stress: the section shrinks, so the material card needs true values (verify/fea-cards)
// ---------------------------------------------------------------------------------------------------------------------
// The D6AC example of the page: E = 205 GPa, Fty = 1450, Ftu = 1520 MPa and 5 % uniform elongation, with the
// Ramberg–Osgood fit and the plastic table of plasticTable() in src/lib/feacards.ts. Up to necking, σt = σ(1 + ε). After
// necking the load falls; the curve after it and the true stress in the neck are schematic.
export const TRUESS = {
  ms: [3400, 4200, 4200, 4400],
  E: 205000,
  Fty: 1450,
  Ftu: 1520,
  eu: 0.05,
  ef: 0.085, // engineering strain at fracture, for illustration only
  sF: 1380, // engineering stress at fracture, for illustration only
  neckTop: 1720, // true stress in the neck at fracture, for illustration only
  plot: { x0: 300, x1: 690, y0: 290, y1: 60, eMax: 0.09, sMin: 1150, sMax: 1750 },
  bar: { cx: 135, cy: 175, len: 130, w: 34, k: 6 }, // the specimen: gauge length and width (px); strain drawn k times larger
};
let tsCache: ReturnType<typeof plasticTable> | null = null;
/** The fit and the table of the page: n, the uniform plastic strain, and the rows of true stress and true plastic strain. */
export const trueModel = () => (tsCache ??= plasticTable(TRUESS.E, TRUESS.Fty, TRUESS.Ftu, TRUESS.eu, 8)!);
/** The engineering stress at an engineering strain e: the fit to necking, then a schematic fall to fracture. */
export const tsEng = (e: number) => {
  const { E, Fty, Ftu, eu, ef, sF } = TRUESS;
  if (e <= eu) return rambergOsgoodStress(E, Fty, trueModel().n, e);
  return Ftu - (Ftu - sF) * clamp01((e - eu) / (ef - eu)) ** 1.6;
};
/** The true stress: σ(1 + ε) to necking (exact); in the neck after it, schematic. */
export const tsTrue = (e: number) => {
  const { eu, ef, Ftu, neckTop } = TRUESS;
  if (e <= eu) return tsEng(e) * (1 + e);
  return Ftu * (1 + eu) + (neckTop - Ftu * (1 + eu)) * clamp01((e - eu) / (ef - eu)) ** 0.8;
};
const tsX = (e: number) => TRUESS.plot.x0 + (e / TRUESS.plot.eMax) * (TRUESS.plot.x1 - TRUESS.plot.x0);
const tsY = (s: number) =>
  TRUESS.plot.y0 - ((s - TRUESS.plot.sMin) / (TRUESS.plot.sMax - TRUESS.plot.sMin)) * (TRUESS.plot.y0 - TRUESS.plot.y1);
export const truePlot = { X: tsX, Y: tsY };
/** A curve up to the strain e, as a path; only the part above the bottom of the plot. */
const tsCurve = (f: (e: number) => number, e: number, from = 0) => {
  const pts: string[] = [];
  const n = 160;
  for (let i = 0; i <= n; i++) {
    const ei = from + ((e - from) * i) / n;
    const s = f(ei);
    if (s >= TRUESS.plot.sMin) pts.push(`${r2(tsX(ei))},${r2(tsY(s))}`);
  }
  return pts.length > 1 ? `M${pts.join(' L')}` : `M${tsX(0)},${TRUESS.plot.y0}`;
};
/** The outline of the specimen at the strain e: longer, thinner, and after necking a local neck at its middle. */
const tsBar = (e: number) => {
  const { cx, cy, len, w, k } = TRUESS.bar;
  const L = len * (1 + k * e);
  const neck = e > TRUESS.eu ? clamp01((e - TRUESS.eu) / (TRUESS.ef - TRUESS.eu)) : 0;
  const half = (x: number) => {
    // uniform thinning (constant volume, round bar), and a neck that deepens at the middle
    const u = (w / 2) / Math.sqrt(1 + Math.min(e, TRUESS.eu) * k / 2);
    return u * (1 - 0.42 * neck * Math.exp(-((x / (0.12 * L)) ** 2)));
  };
  const xs = Array.from({ length: 41 }, (_, i) => -L / 2 + (L * i) / 40);
  const top = xs.map((x) => `${r2(cx + x)},${r2(cy - half(x))}`);
  const bot = xs.reverse().map((x) => `${r2(cx + x)},${r2(cy + half(x))}`);
  return { d: `M${top.join(' L')} L${bot.join(' L')} Z`, L };
};
const TS_TEXT = ['Elastic, then yield', 'Uniform plastic strain: the section shrinks', 'Necking: the load falls', 'The material card'];

export function truess(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const m = trueModel();
  const { eu, ef, E, Fty } = TRUESS;
  const eYield = Fty / E + 0.002;
  const e = k === 0 ? eYield * ease(u) : k === 1 ? lerp(eYield, eu, ease(u)) : k === 2 ? lerp(eu, ef, ease(u)) : ef;
  const bar = tsBar(e);
  const last = m.table[m.table.length - 1];
  const first = m.table[0];
  let rd = '';
  if (k < 2) rd = `ε ${(100 * e).toFixed(2)}% · engineering ${tsEng(e).toFixed(0)} · true ${tsTrue(e).toFixed(0)} MPa`;
  else if (k === 2) rd = e < eu + 1e-6 ? `necking at ${(100 * eu).toFixed(0)}%: ${TRUESS.Ftu} against ${last.trueStress.toFixed(0)} MPa` : `the load falls; the true stress in the neck still rises`;
  else rd = `card: ${first.trueStress.toFixed(0)} MPa at 0 to ${last.trueStress.toFixed(0)} MPa at ${(100 * last.truePlastic).toFixed(2)}% plastic`;
  const s: State = {
    stat: { text: TS_TEXT[k] },
    rd: { text: rd },
    bar: { d: bar.d },
    engCurve: { d: tsCurve(tsEng, e) },
    trueCurve: { d: tsCurve(tsTrue, Math.min(e, eu)) },
    neckCurve: { d: e > eu ? tsCurve(tsTrue, e, eu) : `M${r2(tsX(eu))},${r2(tsY(tsTrue(eu)))}`, opacity: e > eu ? 1 : 0 },
    // the dots show only inside the plotted range of stress (the elastic line starts below it)
    engDot: { cx: r2(tsX(e)), cy: r2(tsY(tsEng(e))), opacity: tsEng(e) >= TRUESS.plot.sMin ? 1 : 0 },
    trueDot: { cx: r2(tsX(e)), cy: r2(tsY(tsTrue(e))), opacity: (k < 2 || e <= eu) && tsTrue(e) >= TRUESS.plot.sMin ? 1 : 0 },
    gapLab: { opacity: k === 1 ? r2(seg(u, 0.85, 1)) : k > 1 ? 1 : 0 },
    neckLab: { opacity: k === 2 ? r2(seg(u, 0.3, 0.6)) : k > 2 ? 1 : 0 },
    solver: { opacity: k === 3 ? r2(seg(u, 0.1, 0.4)) : 0 },
    card: { opacity: k === 3 ? r2(seg(u, 0.4, 0.7)) : 0 },
    lenLab: { text: `gauge length +${(100 * e).toFixed(1)}%` },
  };
  return s;
}

// ---------------------------------------------------------------------------------------------------------------------
// 42. What the load cell reads: the stand rings, and a vertical stand weighs the motor (verify/static-firing)
// ---------------------------------------------------------------------------------------------------------------------
// The worked example of the page: a 500 kN/mm load cell and a 300 kN/mm structure in series, 141.8 kg of motor and a
// 20 kg mount, 115.2 kg of propellant, and the synthetic firing of syntheticFiring() in src/lib/firing.ts. The ringing
// after a linear rise of duration tr is |sin(π fn tr)|/(π fn tr) of the step; the response drawn here is the exact one of
// an undamped mass on a spring, as that formula assumes. A real stand has some damping, so its ringing decays.
export const STAND = {
  ms: [3200, 4600, 4400, 4200],
  kCell: 500,
  kStruct: 300, // kN/mm
  mMotor: 141.8,
  mMount: 20,
  tr: 0.12, // s: the rise of the motor
  trFast: 0.01, // s: a fast rise, for comparison
  zeta: 0, // undamped, as the formula of the page
  zoom: { x0: 250, x1: 520, y0: 290, y1: 70, tMax: 0.2, fMax: 26 }, // the ignition, zoomed
  burn: { x0: 580, x1: 840, y0: 290, y1: 70, tMax: 16, fMin: -3, fMax: 26 }, // the whole firing; below zero after burnout
  // px: the motor that fires nozzle up. Its axis, its forward end, the top of the base, the movement drawn at the step
  // of the thrust, and the section (see motorSection in draw.ts)
  rig: { cx: 70, y: 232, base: 264, move: 10, m: { ro: 30, xF: 19, xA: 91 }, bore: 9, prop: [6, 87], rProp: 27 },
};
let stCache: { t: number[]; F: number[]; burned: number[]; mass: number; Fmax: number; step: number } | null = null;
/** The synthetic firing without noise: thrust (kN) and the propellant burned (kg) at each sample, from the pressure. */
export const standFiring = () => {
  if (stCache) return stCache;
  const sf = syntheticFiring({ ...EXAMPLE_FIRING, noise: 0 });
  const { t, p, F } = sf.trace;
  // the mass burned follows the integral of the pressure (the throat changes a little; illustration)
  const cum: number[] = [0];
  for (let i = 1; i < t.length; i++) cum.push(cum[i - 1] + ((p[i] + p[i - 1]) / 2) * (t[i] - t[i - 1]));
  const tot = cum[cum.length - 1];
  const step = F[t.findIndex((x) => x >= 0.12)];
  stCache = { t, F, burned: cum.map((c) => (sf.mass * c) / tot), mass: sf.mass, Fmax: Math.max(...F), step };
  return stCache;
};
export const standK = () => series(STAND.kCell, STAND.kStruct);
export const standFn = (burned = 0) => standFrequency(standK(), STAND.mMotor + STAND.mMount - burned);
/** The force in the load cell during and after a linear rise of duration tr to the force F1, at the time t: the exact
 * response of a mass on a spring (damping ζ), at the natural frequency of ignition. */
export const standRing = (t: number, tr: number, F1: number) => {
  const w = 2 * Math.PI * standFn(0);
  const z = STAND.zeta;
  const wd = w * Math.sqrt(1 - z * z);
  // the response to a ramp of slope F1/tr, minus the same ramp delayed by tr
  const ramp = (x: number) => {
    if (x <= 0) return 0;
    const e = Math.exp(-z * w * x);
    return x - (2 * z) / w + e * (((2 * z) / w) * Math.cos(wd * x) - ((1 - 2 * z * z) / wd) * Math.sin(wd * x));
  };
  return (F1 / tr) * (ramp(t) - ramp(t - tr));
};
const srZX = (t: number) => STAND.zoom.x0 + (t / STAND.zoom.tMax) * (STAND.zoom.x1 - STAND.zoom.x0);
const srZY = (f: number) => STAND.zoom.y0 - (f / STAND.zoom.fMax) * (STAND.zoom.y0 - STAND.zoom.y1);
const srBX = (t: number) => STAND.burn.x0 + (t / STAND.burn.tMax) * (STAND.burn.x1 - STAND.burn.x0);
const srBY = (f: number) =>
  STAND.burn.y0 - ((f - STAND.burn.fMin) / (STAND.burn.fMax - STAND.burn.fMin)) * (STAND.burn.y0 - STAND.burn.y1);
export const standPlot = { ZX: srZX, ZY: srZY, BX: srBX, BY: srBY };
const ST_TEXT = ['The stand is a mass on a spring', 'A fast rise makes it ring', 'A vertical stand weighs the motor', 'Correct it, and calibrate in place'];

export function stand(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const fir = standFiring();
  const { zoom, tr, trFast } = STAND;
  const g = 9.80665e-3; // kN per kg
  // the ignition panel: the two rises, drawn up to the time tz
  const tz = k === 0 ? 0 : k === 1 ? zoom.tMax * seg(u, 0, 0.9) : zoom.tMax;
  const ring = (rise: number) => {
    const pts: string[] = [];
    const n = 400;
    for (let i = 0; i <= n; i++) {
      const t = (tz * i) / n;
      pts.push(`${r2(srZX(t))},${r2(srZY(standRing(t, rise, fir.step)))}`);
    }
    return `M${pts.join(' L')}`;
  };
  // the whole firing: thrust, the vertical reading (thrust less the weight burned), and the corrected reading
  const tb = k < 2 ? 0 : k === 2 ? STAND.burn.tMax * seg(u, 0, 0.9) : STAND.burn.tMax;
  const thrust: string[] = [];
  const vert: string[] = [];
  for (let i = 0; i < fir.t.length; i += 4) {
    if (fir.t[i] > tb) break;
    thrust.push(`${r2(srBX(fir.t[i]))},${r2(srBY(fir.F[i]))}`);
    vert.push(`${r2(srBX(fir.t[i]))},${r2(srBY(fir.F[i] - fir.burned[i] * g))}`);
  }
  const ok = thrust.length > 1;
  // the rig: the load on the cell moves the motor down, the web burns back, and the weight of the propellant falls
  const { rig } = STAND;
  const at = Math.max(0, fir.t.findIndex((t) => t > tb) === -1 ? fir.t.length - 1 : fir.t.findIndex((t) => t > tb) - 1);
  const mb = k < 2 ? 0 : fir.burned[at]; // kg burned
  const push = k === 1 ? (standRing(tz, trFast, fir.step) / fir.step) * (1 - ease(seg(u, 0.91, 1))) : k === 2 ? fir.F[at] / fir.step : 0;
  const dy = rig.move * (push - (mb * g) / fir.step);
  const yMount = rig.y + 6 + dy;
  const rb = Math.sqrt(rig.bore ** 2 + (mb / fir.mass) * (rig.rProp ** 2 - rig.bore ** 2));
  const coil = Array.from({ length: 6 }, (_, i) => `${i % 2 ? 114 : 102},${r2(lerp(yMount + 3, rig.base - 3, (i + 0.5) / 6))}`).join(' L');
  const wEnd = fir.mass * g;
  const fast = rampOvershoot(standFn(0), trFast);
  const slow = rampOvershoot(standFn(0), tr);
  let rd = '';
  if (k === 0) rd = `${(standK()).toFixed(1)} kN/mm · ${(STAND.mMotor + STAND.mMount).toFixed(1)} kg · fn ${standFn(0).toFixed(0)} Hz, ${standFn(fir.mass).toFixed(0)} Hz at burnout`;
  else if (k === 1) rd = `ringing: ${(100 * fast).toFixed(1)}% of the step for a ${trFast * 1000} ms rise, ${(100 * slow).toFixed(1)}% for ${tr * 1000} ms`;
  else if (k === 2) rd = `the weight falls by ${wEnd.toFixed(2)} kN: ${((100 * wEnd) / fir.Fmax).toFixed(1)}% of the peak thrust`;
  else rd = 'corrected reading = thrust, as accurate as the mass history';
  return {
    stat: { text: ST_TEXT[k] },
    rd: { text: rd },
    motor: { transform: `translate(0 ${r2(dy)})` },
    cell: { y: r2(yMount), height: r2(rig.base - yMount) },
    spring: { d: `M108,${r2(yMount)} V${r2(yMount + 3)} L${coil} L108,${rig.base - 3} V${rig.base}` },
    plume: { opacity: r2(clamp01(push)) },
    gas: { opacity: r2(0.6 * clamp01(push)) },
    mass: { text: `${(STAND.mMotor + STAND.mMount - mb).toFixed(1)} kg` },
    prop: { d: [-1, 1].map((s) => `M${rig.prop[0]},${r2(s * rb)} H${rig.prop[1]} V${s * rig.rProp} H${rig.prop[0]} Z`).join(' '), opacity: mb < fir.mass - 1e-6 ? 1 : 0 },
    fnV: { text: `${standFn(mb).toFixed(0)} Hz` },
    weight: { opacity: k < 2 ? 0 : k === 2 ? r2(ease(seg(u, 0, 0.06))) : 1 },
    wArr: { y2: r2(152 + 54 * (1 - mb / fir.mass)), opacity: r2(clamp01((1 - mb / fir.mass) / 0.1)) },
    wTxt: { text: `${((fir.mass - mb) * g).toFixed(2)} kN` },
    zoomAx: { opacity: k === 0 ? 0.25 : k === 1 ? r2(lerp(0.25, 1, ease(seg(u, 0, 0.06)))) : 1 },
    burnAx: { opacity: k < 2 ? 0.25 : k === 2 ? r2(lerp(0.25, 1, ease(seg(u, 0, 0.06)))) : 1 },
    fastLine: { d: ring(trFast), opacity: k >= 1 ? 1 : 0 },
    slowLine: { d: ring(tr), opacity: k >= 1 ? 1 : 0 },
    fastLab: { opacity: k >= 1 && tz >= 0.05 ? 1 : 0 },
    slowLab: { opacity: k >= 1 && tz >= 0.15 ? 1 : 0 },
    thrustLine: { d: ok ? `M${thrust.join(' L')}` : `M${srBX(0)},${srBY(0)}`, opacity: k >= 2 ? 1 : 0 },
    vertLine: { d: ok ? `M${vert.join(' L')}` : `M${srBX(0)},${srBY(0)}`, opacity: k === 2 ? 1 : k === 3 ? r2(1 - 0.4 * seg(u, 0.2, 0.6)) : 0 },
    wLab: { opacity: k === 2 ? r2(seg(u, 0.85, 1)) : k === 3 ? 1 : 0 },
    thrLab: { opacity: k === 2 ? r2(seg(u, 0.85, 1)) : k === 3 ? r2(1 - seg(u, 0.35, 0.5)) : 0 },
    corrLab: { opacity: k === 3 ? r2(seg(u, 0.5, 0.8)) : 0 },
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// 43. Voids, a crack and an unbond: the flaw that looks worst is not the one that matters (make/grain-flaws)
// ---------------------------------------------------------------------------------------------------------------------
// The worked example of the page: the 300 mm tube grain (bore 100, OD 300, length 1000 mm) with the propellant of the
// grain page, and its three radiographic findings (illustrative): ten 5 mm voids 30 mm below the bore, a crack at the
// bore 5 mm deep and 100 mm long, and an unbond at the aft end, 50 mm long all round and open to the aft end face.
// burnWithFlaws() of src/lib/grainflaws.ts gives the pressures and the exposures. Each column is a piece of the cross
// section, opened flat: the bore at the top, the case at the bottom.
export const FLAWS = {
  ms: [4600, 4200, 4600, 4000],
  tube: { a0: 50, b: 150, L: 1000 },
  prop: { rhoP: 1770, a: 4.05, n: 0.35, cStar: 1540 },
  pk: 8.8,
  voids: { kind: 'void', d: 5, depth: 30, count: 10 } as Flaw,
  crack: { kind: 'crack', c: 5, l: 100 } as Flaw,
  unbond: { kind: 'unbond', l: 50, arc: 360, open: true } as Flaw,
  // the crack opens with the mechanical strains C/a² (bore strain less case strain), as the Grain flaws tool computes them
  crackMS: crackMargin(5, criticalCrack(openingStress(3.6, mechanicalBoreStrain(0.104, -0.0012, 50, 150), 40, mechanicalBoreStrain(0.057, 0.0045, 50, 150)), 40, 1000), 1.5),
  allowExposure: 1, // s, for this example only
  cols: [92, 350, 608], // the left of each column
  w: 232, // px
  top: 72, // the bore
  k: 2.1, // px per mm of web
  hold: [97, 40, 60], // the web (mm) at which each column stops: the bumps at the case, the trough ahead, the slice gone
};
let fwCache: { none: FlawBurn; voids: FlawBurn; crack: FlawBurn; unbond: FlawBurn } | null = null;
export const flawsModel = () => {
  if (fwCache) return fwCache;
  const { tube, prop, pk, voids, crack, unbond } = FLAWS;
  fwCache = {
    none: burnWithFlaws(tube, prop, pk, []),
    voids: burnWithFlaws(tube, prop, pk, [voids]),
    crack: burnWithFlaws(tube, prop, pk, [crack]),
    unbond: burnWithFlaws(tube, prop, pk, [unbond]),
  };
  return fwCache;
};
const fwY = (mm: number) => FLAWS.top + FLAWS.k * mm;
/** The web burned in each column at this moment: its own step burns it from 0 to its stop, and it stays there. */
export const flawsWeb = (p: number[]) => {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  return FLAWS.hold.map((h, i) => (k < i ? 0 : k === i ? h * ease(Math.min(1, u / 0.85)) : h));
};
const webOfTube = (t: { a0: number; b: number }) => t.b - t.a0;
/** The voids of the example: their number, and the rise in pressure when the front opens them. */
export const flawsVoids = () => {
  const v = FLAWS.voids.kind === 'void' ? FLAWS.voids : { d: 5, depth: 30, count: 1 };
  const n = v.count ?? 1;
  const open = v.depth - v.d / 2;
  const dA = n * Math.PI * v.d * v.d;
  const A = 2 * Math.PI * (FLAWS.tube.a0 + open) * FLAWS.tube.L;
  return { n, d: v.d, depth: v.depth, open, dA, share: dA / A, rise: areaPressureRatio(dA, A, FLAWS.prop.n) - 1 };
};
const FW_TEXT = ['Voids: a bump that rides on the front', 'A crack at the bore: little area', 'An unbond at the aft end: open to the port', 'Set the limits by zone and by effect'];

export function flaws(p: number[]): State {
  const k = stageOf(p);
  const m = flawsModel();
  const [wv, wc, wu] = flawsWeb(p);
  const { cols, w, top, k: kk, crack } = FLAWS;
  const vd = flawsVoids();
  const web = webOfTube(FLAWS.tube);
  const bottom = fwY(web);
  const cc = crack.kind === 'crack' ? crack.c : 5;
  // the void column: the burned region down to the front, with the bump of each void once the front has reached it
  const vx = [0.25, 0.75].map((f) => cols[0] + f * w);
  const R = wv < vd.open ? 0 : vd.d / 2 + (wv - vd.open); // the radius of the burning sphere, mm
  const front = (x0: number, y: number) => `M${x0},${r2(y)} L${x0 + w},${r2(y)}`;
  // a front that is `burned` deep, with round bumps: circles of the radius r (mm) round a point at the depth `at`
  const bumps = (x0: number, xs: number[], burned: number, at: number, r: number) =>
    `M${Array.from({ length: w + 1 }, (_, i) => {
      const d = Math.min(...xs.map((x) => Math.abs(x0 + i - x))) / kk;
      return `${x0 + i},${r2(Math.min(fwY(d < r ? Math.max(burned, at + Math.sqrt(r * r - d * d)) : burned), bottom))}`;
    }).join(' L')}`;
  const vFront = bumps(cols[0], vx, wv, vd.depth, R);
  // the half-width (px) of the insulation that a bump has reached
  const spot = kk * Math.sqrt(Math.max(0, R * R - (web - vd.depth) ** 2));
  const burned = (x0: number, line: string) => `M${x0},${top} L${x0 + w},${top} L${line.replace(/^M/, '').split(' L').reverse().join(' L')} Z`;
  // the crack column: every point within wc of the bore or of the crack has burned, so the trough is a circle round the
  // tip of the crack, and it leads the front by c
  const cFront = wc > 0 ? bumps(cols[1], [cols[1] + w / 2], wc, cc, wc) : front(cols[1], top);
  // the unbond column: a second front that burns up from the case, from ignition, until the slice has gone
  const uLowMm = Math.min(web / 2, wu); // how far each surface has burned in; they meet at half the web
  const uMeet = wu >= web / 2;
  const uLine = front(cols[2], fwY(uLowMm));
  const pct = (a: number, b: number) => 100 * (a / b - 1);
  let rd = '';
  if (k === 0) rd = `pressure +${(100 * vd.rise).toFixed(2)}% · insulation behind them exposed ${m.voids.exposure[0].toFixed(2)} s`;
  else if (k === 1) rd = `pressure +${pct(m.crack.ign, m.crack.ign0).toFixed(2)}% · it grows at a cold ignition: MS ${lkSign(FLAWS.crackMS, 2)}`;
  else if (k === 2) rd = `ignition ${m.unbond.ign0.toFixed(2)} → ${m.unbond.ign.toFixed(2)} MPa · insulation ${m.unbond.exposure[0].toFixed(1)} s, sized for ${FLAWS.allowExposure} s`;
  else rd = 'voids: accept · crack: reject (structure) · unbond: reject (insulation)';
  const s: State = {
    stat: { text: FW_TEXT[k] },
    rd: { text: rd },
    vFront: { d: vFront },
    vBurn: { d: burned(cols[0], vFront) },
    cFront: { d: cFront, opacity: k >= 1 ? 1 : 0 },
    cBurn: { d: burned(cols[1], cFront), opacity: k >= 1 ? 1 : 0 },
    uFront: { d: uLine, opacity: k >= 2 && !uMeet ? 1 : 0 },
    uBurn: { d: burned(cols[2], uLine), opacity: k >= 2 ? 1 : 0 },
    uLow: { y: r2(fwY(web - uLowMm) - (uMeet ? 1 : 0)), height: r2(uLowMm * kk + (uMeet ? 1 : 0)), opacity: k >= 2 ? 1 : 0 },
    uLowFront: { y1: r2(fwY(web - uLowMm)), y2: r2(fwY(web - uLowMm)), opacity: k >= 2 && !uMeet ? 1 : 0 },
    uIns: { opacity: k >= 2 ? 1 : 0 },
    vIns: { d: vx.map((x) => `M${r2(x - spot)},${bottom} h${r2(2 * spot)} v12 h${r2(-2 * spot)} Z`).join(' '), opacity: spot > 0 ? 1 : 0 },
    cIns: { opacity: wc >= web - cc ? 1 : 0 },
    slice: { opacity: k >= 2 && uMeet ? 1 : 0 },
    verdicts: { opacity: k === 3 ? r2(seg(p[3] ?? 0, 0.2, 0.5)) : 0 },
  };
  vx.forEach((_, i) => {
    s[`void${i}`] = { opacity: wv < vd.open ? 1 : 0 };
  });
  return s;
}

// ---------------------------------------------------------------------------------------------------------------------
// 47. One torque, a band of preloads (joints/bolted-joints)
// ---------------------------------------------------------------------------------------------------------------------
// The aft closure of the worked example: 30 M10 class 12.9 bolts through a 24 mm steel grip (16 mm of shank), 60 N·m,
// a lubricant with μ = 0.12, a 15 mm bearing face and an 11 mm hole. The torque formula is the one of torquePreload() in
// src/lib/bolts.ts, written out here so that this bundle does not load the material and thread data; the M10 sizes and
// the load factor Φ (boltStiffness and memberStiffness, 205 GPa) are copied, and tests/explainer.test.ts checks them
// against that library. For illustration, the friction of each bolt (thread and head) and the torque of the wrench
// scatter, drawn with a fixed seed: μ = 0.12 ± 0.01 and ±2 % (one standard deviation). The ±25 % band, the load and the
// factors are the page's, for this example only.
export const TORQ = {
  ms: [3800, 4200, 4600, 4600],
  n: 30,
  T: 60, // N·m
  mu: 0.12,
  muSd: 0.01,
  tSd: 0.02,
  muDry: 0.14, // dry steel, from the friction values of the page
  dw: 15, // mm
  dh: 11, // mm
  thread: { d: 10, P: 1.5, d2: 9.0257215, As: 57.9895969 }, // M10 × 1.5, mm and mm²
  phi: 0.1471, // the load factor of the joint: 24 mm grip, 16 mm shank, steel
  meop: 10, // MPa
  seal: 260, // mm
  yieldS: 1100, // MPa: 12.9
  band: 0.25,
  factors: { sep: 1.2, yld: 1.1, fit: 1.15 },
  seed: 3,
  plot: { x0: 70, x1: 560, y0: 300, k: 3.5 }, // px; px per kN
  split: { x: 668, y0: 286, h: 190, w: 40 }, // px: the bar of the torque split, full at 60 N·m
};
export type TorqModel = {
  nom: number;
  split: { pitch: number; thread: number; head: number };
  bolts: { mt: number; mh: number; tf: number }[];
  phi: number;
  P: number;
  lo: number;
  hi: number;
  sepMin: number;
  yldMax: number;
  msSep: number;
  msYld: number;
};
let tqCache: TorqModel | null = null;
/** Torque (N·mm) to preload (N): T = F·[P/2π + μt·d2/(2 cos 30°) + μb·(dw + dh)/4], and how the torque divides. */
export const tqPreload = (T: number, mt: number, mh: number) => {
  const { thread: t, dw, dh } = TORQ;
  const pitch = t.P / (2 * Math.PI);
  const thr = (mt * t.d2) / (2 * Math.cos(Math.PI / 6));
  const head = (mh * (dw + dh)) / 4;
  const sum = pitch + thr + head;
  return { F: T / sum, split: { pitch: pitch / sum, thread: thr / sum, head: head / sum } };
};
export const torqModel = (): TorqModel => {
  if (tqCache) return tqCache;
  const t = TORQ.thread;
  const { T, mu, muSd, tSd, phi, meop, seal, yieldS, band, factors } = TORQ;
  const nominal = tqPreload(T * 1000, mu, mu);
  const r = rng(TORQ.seed);
  const clip = (v: number) => Math.min(mu + 3 * muSd, Math.max(mu - 3 * muSd, v));
  // bolt 1 is the nominal bolt of the worked example; the other 29 scatter
  const bolts = Array.from({ length: TORQ.n }, (_, i) => {
    const mt = clip(mu + muSd * boxMuller(r));
    const mh = clip(mu + muSd * boxMuller(r));
    const tf = 1 + tSd * boxMuller(r);
    return i === 0 ? { mt: mu, mh: mu, tf: 1 } : { mt, mh, tf };
  });
  const P = (meop * Math.PI * (seal / 2) ** 2) / TORQ.n / 1000; // kN for each bolt
  const nom = nominal.F / 1000;
  const lo = nom * (1 - band);
  const hi = nom * (1 + band);
  const fy = (yieldS * t.As) / 1000;
  const fLoad = factors.yld * factors.fit * P;
  tqCache = {
    nom,
    split: nominal.split,
    bolts,
    phi,
    P,
    lo,
    hi,
    sepMin: factors.sep * P * (1 - phi),
    yldMax: fy - phi * fLoad,
    msSep: lo / (1 - phi) / (factors.sep * P) - 1,
    msYld: fy / (hi + phi * fLoad) - 1,
  };
  return tqCache;
};
/** The preload (kN) of bolt i at the fraction f of the torque, with the friction raised by dmu. */
export const torqF = (i: number, f = 1, dmu = 0) => {
  const b = torqModel().bolts[i];
  return tqPreload(TORQ.T * 1000 * f * b.tf, b.mt + dmu, b.mh + dmu).F / 1000;
};
const tqX = (i: number) => TORQ.plot.x0 + ((i + 0.5) * (TORQ.plot.x1 - TORQ.plot.x0)) / TORQ.n;
const tqY = (v: number) => TORQ.plot.y0 - v * TORQ.plot.k;
export const torqPlot = { X: tqX, Y: tqY };
const TQ_TEXT = ['One bolt, 60 N·m', 'Thirty bolts, thirty frictions', 'The design uses both ends of the band', 'Change the friction and every bolt moves'];

export function torq(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const md = torqModel();
  const { split, plot } = TORQ;
  const f0 = k === 0 ? ease(seg(u, 0.05, 0.8)) : 1; // the torque on bolt 1
  const fAll = k === 0 ? 0 : k === 1 ? ease(seg(u, 0.05, 0.75)) : 1; // the torque on the others
  const dmu = k === 3 ? (TORQ.muDry - TORQ.mu) * ease(seg(u, 0.1, 0.6)) : 0;
  const s: State = { stat: { text: TQ_TEXT[k] } };
  const Fs: number[] = [];
  for (let i = 0; i < TORQ.n; i++) {
    const f = i === 0 ? f0 : fAll;
    const F = torqF(i, f, dmu);
    if (f > 0) Fs.push(F);
    const h = f > 0 ? F * plot.k : 0;
    s[`b${i}`] = { y: r2(plot.y0 - h), height: r2(h), fill: F < md.lo && f >= 1 ? 'var(--rd-hot)' : i === 0 ? 'var(--rd-accent)' : 'var(--rd-blue)' };
  }
  const tNow = TORQ.T * f0;
  const hs = split.h * f0;
  s.spP = { y: r2(split.y0 - hs * md.split.pitch), height: r2(hs * md.split.pitch) };
  s.spT = { y: r2(split.y0 - hs * (md.split.pitch + md.split.thread)), height: r2(hs * md.split.thread) };
  s.spH = { y: r2(split.y0 - hs), height: r2(hs * md.split.head) };
  s.spLab = { opacity: k === 0 ? r2(seg(u, 0.8, 0.95)) : 1 };
  s.tqLab = { text: `${tNow.toFixed(0)} N·m` };
  const bandOn = k >= 2 ? (k === 2 ? r2(seg(u, 0.05, 0.3)) : 1) : 0;
  s.band = { opacity: bandOn };
  s.bandLab = { opacity: bandOn };
  s.sepLine = { opacity: k >= 2 ? (k === 2 ? r2(seg(u, 0.3, 0.55)) : 1) : 0 };
  s.yldLine = { opacity: k >= 2 ? (k === 2 ? r2(seg(u, 0.55, 0.8)) : 1) : 0 };
  s.nomLine = { opacity: k >= 1 ? 1 : r2(seg(u, 0.8, 0.95)) };
  s.wasTops = { opacity: k === 3 ? r2(seg(u, 0.05, 0.2)) : 0 };
  const lo = Fs.length ? Math.min(...Fs) : 0;
  const hi = Fs.length ? Math.max(...Fs) : 0;
  let rd = '';
  if (k === 0) rd = `bolt 1 · ${tNow.toFixed(0)} N·m · ${torqF(0, f0).toFixed(1)} kN`;
  else if (k === 1) {
    // while the others are tightened, bolt 1 is already at full torque: give the range of the others
    const rest = Fs.slice(1);
    rd =
      fAll < 1
        ? `bolts 2 to 30 at ${(TORQ.T * fAll).toFixed(0)} N·m · ${(rest.length ? Math.min(...rest) : 0).toFixed(1)} to ${(rest.length ? Math.max(...rest) : 0).toFixed(1)} kN`
        : `30 bolts at ${TORQ.T} N·m · ${lo.toFixed(1)} to ${hi.toFixed(1)} kN`;
  }
  else if (k === 2) rd = `band ${md.lo.toFixed(1)} to ${md.hi.toFixed(1)} kN · separation MS +${md.msSep.toFixed(2)} · yield MS +${md.msYld.toFixed(2)}`;
  else rd = `μ ${(TORQ.mu + dmu).toFixed(3)} · ${lo.toFixed(1)} to ${hi.toFixed(1)} kN at the same 60 N·m`;
  s.rd = { text: rd };
  return s;
}

// ---------------------------------------------------------------------------------------------------------------------
// 48. A girth weld shortens the case (make/welding)
// ---------------------------------------------------------------------------------------------------------------------
// The worked example of the page: the heavyweight test case, a 15CDV6 tube with a 12 mm wall, joined to each forged
// weld-neck flange by a single-V girth weld from the outside: 60°, a 2 mm gap and a 1.5 mm root face. vGrooveArea() and
// transverseShrinkage() (Blodgett) of src/lib/weld.ts give the weld area and the shrinkage. The section is to scale
// (8 px per mm), so the shrinkage is drawn as it is.
export const GIRTH = {
  ms: [3400, 4600, 4800, 4400],
  t: 12, // mm
  angle: 60, // °
  gap: 2, // mm
  rootFace: 1.5, // mm
  welds: 2,
  passes: 6,
  k: 8, // px per mm
  sec: { xc: 290, yIn: 252, x0: 30, x1: 556 }, // px: the groove centre, the inner surface, the ends of the section
  whole: { x0: 620, x1: 840, y: 142, h: 40 }, // px: the whole case, drawn small
};
let gwCache: { aw: number; s: number } | null = null;
export const girthModel = () => {
  if (gwCache) return gwCache;
  const { t, angle, gap, rootFace } = GIRTH;
  const aw = vGrooveArea(t, angle, gap, rootFace);
  gwCache = { aw, s: transverseShrinkage(aw, t, gap) };
  return gwCache;
};
/** The x of the left and the right bevel at the height y (px), with the right part moved left by dx (px). */
const gwEdges = (y: number, dx = 0) => {
  const { xc, yIn } = GIRTH.sec;
  const { k, gap, rootFace, angle } = GIRTH;
  const yRoot = yIn - rootFace * k;
  const half = (gap / 2) * k + Math.max(0, yRoot - y) * Math.tan((angle * Math.PI) / 360);
  return [xc - half, xc + half - dx];
};
export const girthEdges = gwEdges;
/** The bead i (0 is the root), of which the fraction f is in the groove. The tops are round, and the right side has moved
 *  by dx (px). */
const gwBead = (i: number, f: number, dx: number) => {
  const { yIn } = GIRTH.sec;
  const { t, k, passes, rootFace } = GIRTH;
  const yRoot = yIn - rootFace * k;
  const at = (j: number) => yIn - (t * k * j) / passes; // the edges of the top of the bead below j
  const bulge = (j: number) => (j === 0 ? 0 : j === passes ? 2.5 * k : 7);
  const top = i + f;
  const y0 = at(i);
  const y1 = at(top);
  const b1 = lerp(bulge(i), bulge(i + 1), f);
  const [l0, q0] = gwEdges(y0, dx);
  const [l1, q1] = gwEdges(y1, dx);
  const [lr, qr] = gwEdges(yRoot, dx);
  const corner = y0 > yRoot && y1 < yRoot;
  return `M${r2(l0)},${r2(y0)}${corner ? ` L${r2(lr)},${yRoot}` : ''} L${r2(l1)},${r2(y1)} Q${r2((l1 + q1) / 2)},${r2(y1 - b1)} ${r2(q1)},${r2(y1)}${corner ? ` L${r2(qr)},${yRoot}` : ''} L${r2(q0)},${r2(y0)} Q${r2((l0 + q0) / 2)},${r2(y0 - bulge(i))} ${r2(l0)},${r2(y0)} Z`;
};
/** The flange side of the joint, moved left by dx (px). */
export const girthHub = (dx: number) => {
  const { yIn, x1 } = GIRTH.sec;
  const { k, t, rootFace } = GIRTH;
  const yOut = yIn - t * k;
  const yRoot = yIn - rootFace * k;
  const fl = x1 - 34; // the flange rises here
  // the neck gets thicker toward the flange, with a fillet at the corner
  return `M${r2(gwEdges(yOut, dx)[1])},${yOut} L${r2(fl - 86 - dx)},${yOut} L${r2(fl - 8 - dx)},${yOut - 18} Q${r2(fl - dx)},${yOut - 20} ${r2(fl - dx)},${yOut - 29} L${r2(fl - dx)},${yOut - 60} L${r2(x1 - dx)},${yOut - 60} L${r2(x1 - dx)},${yIn} L${r2(gwEdges(yIn, dx)[1])},${yIn} L${r2(gwEdges(yRoot, dx)[1])},${yRoot} Z`;
};
const GW_TEXT = ['Fit-up', 'Welding', 'The weld shrinks as it cools', 'Plan the length before you cut'];

export function girth(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const { aw, s } = girthModel();
  const fillF = k === 0 ? 0 : k === 1 ? seg(u, 0.05, 0.9) : 1; // the fraction of the groove that is full
  const cool = k < 2 ? 0 : k === 2 ? ease(seg(u, 0.1, 0.8)) : 1;
  const dx = s * GIRTH.k * cool;
  const pass = Math.min(GIRTH.passes, Math.ceil(fillF * GIRTH.passes - 1e-9));
  const heat = k === 1 ? 1 : k === 2 ? 1 - cool : 0;
  const st: State = {
    stat: { text: GW_TEXT[k] },
    hub: { d: girthHub(dx) },
    hubH: { d: girthHub(dx) },
    gapDim: { opacity: k === 0 ? 1 : 0 },
    ghost: { opacity: k >= 2 ? r2(seg(k === 2 ? u : 1, 0.05, 0.2)) : 0 },
    arrows: { opacity: k === 2 ? r2(seg(u, 0.05, 0.2) * (1 - seg(u, 0.85, 1))) : 0 },
    sDim: { opacity: k >= 2 ? r2(seg(k === 2 ? u : 1, 0.75, 0.9)) : 0 },
    wholeR: { transform: `translate(${r2(-4 * cool)} 0)` },
    wholeL: { transform: `translate(${r2(4 * cool)} 0)` },
    wholeT: { x: r2(GIRTH.whole.x0 + 30 + 4 * cool), width: r2(GIRTH.whole.x1 - GIRTH.whole.x0 - 60 - 8 * cool) },
    weldL: { opacity: r2(fillF > 0 ? heat : 0) },
    weldR: { opacity: r2(fillF > 0 ? heat : 0) },
    lenDim: { x1: r2(GIRTH.whole.x0 + 4 * cool), x2: r2(GIRTH.whole.x1 - 4 * cool) }, // the arrow goes with the flanges
    lenLab: { text: cool > 0 ?`${(GIRTH.welds * s * cool).toFixed(1)} mm shorter` : 'the length as cut', opacity: 1 },
    faces: { opacity: k === 3 ? r2(seg(u, 0.2, 0.45)) : 0 },
    plan: { opacity: k === 3 ? r2(seg(u, 0.45, 0.7)) : 0 },
  };
  // the bead that goes in is hot, and the beads below it are already cooler
  for (let i = 0; i < GIRTH.passes; i++) {
    const v = fillF * GIRTH.passes - i;
    const f = clamp01(v);
    const d = gwBead(i, Math.max(f, 0.001), dx);
    st[`bead${i}`] = { d, opacity: f > 0 ? 1 : 0 };
    st[`heat${i}`] = { d, opacity: r2(f > 0 ? heat * lerp(1, 0.35, ease(clamp01(v - 1))) : 0) };
  }
  let rd = '';
  if (k === 0) rd = `${GIRTH.angle}° single-V · gap ${GIRTH.gap} mm · groove ${aw.toFixed(0)} mm²`;
  else if (k === 1) rd = fillF < 1 ? `pass ${Math.max(1, pass)} of ${GIRTH.passes}` : `${GIRTH.passes} passes · groove ${aw.toFixed(0)} mm²`;
  else if (k === 2) rd = `shrinkage ${(s * cool).toFixed(2)} of ${s.toFixed(1)} mm`;
  else rd = `two girth welds: ${(GIRTH.welds * s).toFixed(1)} mm shorter · cut the tube long`;
  st.rd = { text: rd };
  return st;
}

// ---------------------------------------------------------------------------------------------------------------------
// 49. Radiography sees a planar flaw only along the beam (make/ndt)
// ---------------------------------------------------------------------------------------------------------------------
// The girth weld of the welding page: a 12 mm wall and a 60° single-V, so each side wall is 30° from the normal. A lack
// of fusion lies on the side wall: 3 mm high and open by 0.1 mm (for illustration only). A ray that crosses the flaw
// goes through min(a / cos φ, w / sin φ) of gap, where φ is the angle between the beam and the flaw. The page gives the
// sensitivity of radiography as about 2 % of the thickness; a flaw shows when its gap is at least that. A simple
// contrast criterion: real detection also depends on the unsharpness and the width of the image.
export const RAYS = {
  ms: [3600, 4800, 4600, 4600],
  t: 12, // mm
  bevel: 30, // ° from the normal
  gap: 2, // mm
  rootFace: 1.5, // mm
  a: 3, // mm: the height of the lack of fusion
  w: 0.1, // mm: its opening
  wTight: 0.01, // mm: a tight crack
  sens: 0.02, // of the wall
  sec: { xc: 230, yTop: 112, k: 12, x0: 40, x1: 420 }, // px: the groove centre, the outer surface, px per mm
  film: { y: 292, h: 12 },
  plot: { x0: 492, x1: 832, y0: 292, y1: 76, phiMax: 40, cMax: 28 }, // px; °; % of the wall
};
/** The gap (mm) that a ray crosses in a planar flaw of height a and opening w, at φ (°) to the beam. */
export const raysPath = (phi: number, w = RAYS.w, a = RAYS.a) => {
  const ph = (Math.abs(phi) * Math.PI) / 180;
  return Math.min(a / Math.cos(ph), w / Math.max(1e-9, Math.sin(ph)));
};
/** The contrast as % of the wall. */
export const raysContrast = (phi: number, w = RAYS.w) => (100 * raysPath(phi, w)) / RAYS.t;
/** The angle (°) at which a flaw of opening w falls to the sensitivity. */
export const raysLimit = (w = RAYS.w) => (Math.asin(Math.min(1, w / (RAYS.sens * RAYS.t))) * 180) / Math.PI;
const ryPX = (phi: number) => RAYS.plot.x0 + (phi / RAYS.plot.phiMax) * (RAYS.plot.x1 - RAYS.plot.x0);
const ryPY = (c: number) => RAYS.plot.y0 - (Math.min(c, RAYS.plot.cMax) / RAYS.plot.cMax) * (RAYS.plot.y0 - RAYS.plot.y1);
export const raysPlot = { X: ryPX, Y: ryPY };
/** A contrast curve from 0 to φmax for the opening w. */
export const raysCurve = (w: number) =>
  `M${Array.from({ length: 161 }, (_, i) => {
    const phi = (RAYS.plot.phiMax * i) / 160;
    return `${r2(ryPX(phi))},${r2(ryPY(raysContrast(phi, w)))}`;
  }).join(' L')}`;
/** The flaw on the left (side −1) or the right (side +1) side wall: its centre and its two ends (px). */
export const raysFlaw = (side: -1 | 1) => {
  const { xc, yTop, k } = RAYS.sec;
  const yIn = yTop + RAYS.t * k;
  const yRoot = yIn - RAYS.rootFace * k;
  const tan = Math.tan((RAYS.bevel * Math.PI) / 180);
  const bevelX = (y: number) => xc + side * ((RAYS.gap / 2) * k + (yRoot - y) * tan);
  const yc = yTop + 0.55 * (yRoot - yTop);
  const dy = ((RAYS.a / 2) * Math.cos((RAYS.bevel * Math.PI) / 180)) * k;
  return { cx: bevelX(yc), cy: yc, x1: bevelX(yc - dy), y1: yc - dy, x2: bevelX(yc + dy), y2: yc + dy };
};
export const raysStage = (p: number[]) => {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const b = RAYS.bevel;
  if (k === 0) return { k, u, beta: b, w: RAYS.w, side: -1 as const };
  if (k === 1) return { k, u, beta: lerp(b, 0, ease(seg(u, 0.05, 0.85))), w: RAYS.w, side: -1 as const };
  // a tight crack on the same side wall: the beam swings across it, and it shows only near the side wall
  if (k === 2) return { k, u, beta: lerp(0, b + 3, ease(seg(u, 0.05, 0.9))), w: RAYS.wTight, side: -1 as const };
  // a second exposure along the other side wall finds the lack of fusion there
  const beta = lerp(b + 3, -b, ease(seg(u, 0.1, 0.7)));
  return beta < 0 ? { k, u, beta, w: RAYS.w, side: 1 as const } : { k, u, beta, w: RAYS.wTight, side: -1 as const };
};
const RY_TEXT = ['The beam along the flaw', 'Turn the beam to the normal', 'A tight crack has a smaller window', 'Aim the method at the flaw'];

export function rays(p: number[]): State {
  const { k, u, beta, w, side } = raysStage(p);
  const { sec, film, bevel } = RAYS;
  const fl = raysFlaw(side);
  const phi = Math.abs(beta + side * bevel); // the left side wall runs along a beam at +30°, the right at −30°
  const c = raysContrast(phi, w);
  const seen = c >= 100 * RAYS.sens;
  const tb = Math.tan((beta * Math.PI) / 180);
  const yA = sec.yTop - 46;
  const yB = film.y;
  const s: State = { stat: { text: RY_TEXT[k] } };
  for (let j = 0; j < 9; j++) {
    const x = fl.cx + (j - 4) * 18;
    s[`ray${j}`] = { x1: r2(x + (yA - fl.cy) * tb), y1: yA, x2: r2(x + (yB - fl.cy) * tb), y2: yB };
  }
  // the image of the flaw on the film: where the rays through it land, and how dark it is
  const fx1 = fl.x1 + (yB - fl.y1) * tb;
  const fx2 = fl.x2 + (yB - fl.y2) * tb;
  const mid = (fx1 + fx2) / 2;
  const wpx = Math.max(2, Math.abs(fx2 - fx1));
  s.shadow = { x: r2(mid - wpx / 2), width: r2(wpx), opacity: r2(seen ? Math.min(1, 0.25 + c / 25) : 0.12 * Math.min(1, c / 2)) };
  s.flawL = { opacity: side === -1 ? 1 : 0.35, 'stroke-width': k === 2 || (k === 3 && side === -1) ? 2.2 : 3.4 };
  s.flawR = { opacity: k === 3 ? (side === 1 ? 1 : r2(seg(u, 0.05, 0.3))) : 0 };
  s.seen = { text: seen ? 'seen' : 'not seen', x: r2(Math.min(RAYS.sec.x1 - 30, Math.max(RAYS.sec.x0 + 30, mid))), fill: seen ? 'var(--rd-ok)' : 'var(--rd-hot)' };
  s.pt = { cx: r2(ryPX(Math.min(phi, RAYS.plot.phiMax))), cy: r2(ryPY(c)), fill: w === RAYS.wTight ? 'var(--rd-blue)' : 'var(--rd-accent)' };
  s.tight = { opacity: k >= 2 ? (k === 2 ? r2(seg(u, 0, 0.15)) : 1) : 0 };
  s.tightLab = { opacity: s.tight.opacity };
  s.lim = { x1: r2(ryPX(raysLimit(w))), x2: r2(ryPX(raysLimit(w))) };
  s.limT = { x: r2(ryPX(raysLimit(w)) + 5), text: `${raysLimit(w).toFixed(w === RAYS.wTight ? 1 : 0)}°` };
  s.rd = { text: `beam ${Math.abs(beta).toFixed(0)}° from the normal · ${phi.toFixed(1)}° to the flaw · ${c.toFixed(1)}% of the wall: ${seen ? 'seen' : 'not seen'}` };
  return s;
}

// ---------------------------------------------------------------------------------------------------------------------
// 50. The first thread carries the most, and a longer nut does not change that (joints/threads)
// ---------------------------------------------------------------------------------------------------------------------
// A spring model of a bolt in a nut, of the kind that Sopwith (1948) solved: the bolt and the nut are elastic bars,
// joined at each thread by a spring. Between threads i and i + 1 the bolt carries F − S(i) in tension and the nut carries
// it in compression, with S(i) the load on threads 1 to i, so the deflection of the threads falls away from the joint
// face: δ(i + 1) = δ(i) − β²·(F − S(i)). The loads are in units of c, the load at which one thread yields, and the
// deflections in units of c/k, with k the stiffness of one thread. β² is set so that the first of seven threads carries
// 38 %, as in the tests on a steel bolt and nut that Shigley gives (38, 25 and 18 % on the first three threads, and none
// on the seventh). Each thread is elastic, then perfectly plastic at c, so the threads strip together at N·c: the uniform
// shear of the stripping formula of the page. For illustration only.
export const SHARE = {
  ms: [4200, 4800, 4400, 5200],
  n0: 7,
  n1: 12,
  b2: 0.2309, // β²: 38.0 % on the first of seven threads
  Fs: 2, // the load in service, c
  dF: 0.5, // the load cycle in service, c
  cycles: 3,
  nx: 170, // px: the joint face of the nut
  pitch: 46, // px
  by: 192, // px: the base of the bars
  h: 110, // px for a load of c
  bw: 24, // px: the width of a bar
  yPitch: 241, // px: the pitch line of the thread
  play: 5, // px: the play of the thread, all on the flank that carries nothing
  arrow: 22, // px: the length of the arrow of a load of c
};
/** An arrow from the bolt to the loaded flank of thread i, as long as the load f of the thread (units of c). */
const shArrow = (i: number, f: number) => {
  const { yPitch: y, pitch, arrow } = SHARE;
  const L = arrow * f, hd = Math.min(8, 0.75 * L), a = Math.min(5, 0.6 * L), t = a * 0.4, x = thrX(i) + pitch / 4;
  const q = (dx: number, dy: number) => `${r2(x + dx)},${r2(y + dy)}`;
  return `M${q(0, 0)} L${q(hd, -a)} L${q(hd, -t)} L${q(L, -t)} L${q(L, t)} L${q(hd, t)} L${q(hd, a)} Z`;
};
export type ThreadLoads = { f: number[]; d: number[] };
/** The loads (units of c) and the deflections (units of c/k) of n threads under the bolt load F, each yielding at cap. */
export function threadLoads(n: number, F: number, cap = Infinity): ThreadLoads {
  const Fc = Math.min(F, n * cap * (1 - 1e-5));
  const run = (d1: number) => {
    const f: number[] = [];
    const d: number[] = [];
    let di = d1;
    let S = 0;
    for (let i = 0; i < n; i++) {
      const fi = Math.min(Math.max(di, 0), cap);
      f.push(fi);
      d.push(Math.max(di, 0));
      S += fi;
      di -= SHARE.b2 * (Fc - S);
    }
    return { f, d, S };
  };
  let lo = 0;
  let hi = (1 + SHARE.b2 * n) * Fc + 1;
  for (let it = 0; it < 60; it++) {
    const m = (lo + hi) / 2;
    if (run(m).S > Fc) hi = m;
    else lo = m;
  }
  const { f, d } = run((lo + hi) / 2);
  return { f, d };
}
const thrX = (i: number) => SHARE.nx + (i + 0.5) * SHARE.pitch;
export const sharePlot = { X: thrX };
const THS_TEXT = ['The first thread carries the most', 'Each load cycle goes through the first thread', 'A longer nut does not unload it', 'At stripping, all the threads share'];
const shPct = (x: number) => (x >= 0.0995 ? (100 * x).toFixed(0) : (100 * x).toFixed(1));

export function share(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const { n0, n1, Fs, dF, cycles, by, h } = SHARE;
  let F = Fs; // the bolt load, c
  if (k === 0) F = Fs * ease(seg(u, 0.05, 0.6));
  else if (k === 1) F = Fs + (dF * (1 - Math.cos(2 * Math.PI * cycles * seg(u, 0.05, 0.95)))) / 2;
  else if (k === 3) F = lerp(Fs, n1, ease(seg(u, 0.08, 0.92)));
  const v = k < 2 ? 0 : k === 2 ? ease(seg(u, 0.1, 0.6)) : 1; // 0: seven threads, 1: twelve
  const yielding = k === 3;
  const a = threadLoads(n0, F);
  const b = threadLoads(n1, F, yielding ? 1 : Infinity);
  const s: State = { stat: { text: THS_TEXT[k] } };
  let ny = 0;
  let f0 = 0;
  for (let i = 0; i < n1; i++) {
    const f = lerp(i < n0 ? a.f[i] : 0, b.f[i], v);
    if (i === 0) f0 = f;
    const yld = yielding && b.f[i] >= 0.999;
    if (yld) ny++;
    const on = i < n0 ? 1 : v;
    const H = f * h;
    s[`bar${i}`] = { y: r2(by - H), height: r2(H), fill: yld ? 'var(--rd-accent)' : 'var(--rd-blue)', opacity: r2(on) };
    s[`lab${i}`] = { text: F > 0 ? `${shPct(f / F)}%` : '', y: r2(by - H - 6), opacity: r2(F > 0.05 ? on : 0) };
    s[`rung${i}`] = { d: shArrow(i, f), fill: yld ? 'var(--rd-accent)' : 'var(--rd-blue)', opacity: r2(on) };
  }
  s.nutB = { opacity: r2(v) };
  const w = k === 1 ? (F - Fs) / dF : 0;
  s.glow = { opacity: r2(k === 0 ? 0 : k === 1 ? 0.25 + 0.75 * w : 0.5) };
  s.glowLab = { opacity: r2(k === 0 ? 0 : k === 1 ? seg(u, 0.05, 0.25) : 1) };
  s.cap = { opacity: r2(k === 3 ? seg(u, 0, 0.12) : 0) };
  const u7 = threadLoads(n0, 1).f;
  let rd = '';
  if (k === 0) rd = `thread 1: ${(100 * u7[0]).toFixed(1)}% of the load · thread 7: ${(100 * u7[6]).toFixed(1)}%`;
  else if (k === 1) rd = `each cycle: ${(100 * u7[0]).toFixed(0)}% to thread 1, ${(100 * u7[6]).toFixed(1)}% to thread 7`;
  else if (k === 2) rd = `${Math.round(lerp(n0, n1, v))} threads · thread 1: ${((100 * f0) / F).toFixed(1)}% of the load`;
  else rd = `load ${((100 * F) / n1).toFixed(0)}% of the stripping load · ${ny} of ${n1} threads yielded`;
  s.rd = { text: rd };
  return s;
}

// ---------------------------------------------------------------------------------------------------------------------
// 51. A stress-relief flap lets the end of the grain move (motor/bondlines)
// ---------------------------------------------------------------------------------------------------------------------
// The worked example of the page: the 300 mm HTPB grain (bore 100 mm, 980 mm long), stress-free at 60 °C and cooled to
// −40 °C, with grainEnd() and bondMargin() of src/lib/bondline.ts. The criteria are the example's, for this example only:
// a bond strength of 0.6 MPa in tension and 0.5 MPa in shear, a factor of 1.5, and a concentration of 3 where the bond
// ends at the edge of the grain. Two half sections of the aft end, in the shapes of BondFlap.astro: on the left the bond
// runs to the end of the grain, on the right the propellant is bonded to a flap. The movement of the end is linear in the
// temperature drop, as in the model of the page. The movement and the gap are drawn about three times larger.
export const FLAP = {
  ms: [4400, 3800, 4400, 4600],
  T0: 60, // °C: stress-free
  T1: -40, // °C: the coldest
  grain: { a: 50, b: 150, L: 980, E: 3.6, alphaP: 100e-6, alphaC: 12.3e-6, h: 3, Gb: 1.5 },
  kt: 3,
  st: 0.6, // MPa
  ss: 0.5, // MPa
  sf: 1.5,
  U: 14, // local px: the end movement at −40 °C (3.55 mm at 1.35 px/mm, three times larger)
  G: 12, // local px: the gap at the tip of the flap at −40 °C
  s: 1.2, // the scale of the half sections
  left: [-104, -6.4], // px: the translation of each half section
  right: [316, -6.4],
  t0: 0.05, // the root and the tip of the flap, on the curve of the dome
  t1: 0.62,
  TH: 6, // local px: the thickness of the flap
  N: 20,
  XL: 120, // local px: the left edge of a half section
  bore: 204,
  ramp: 196,
};
// the inner surface of the dome insulation, as in BondFlap.astro: a quadratic from the end of the cylinder to the boss
const FQ = [
  [236, 76],
  [324, 80],
  [372, 192],
];
const fqb = (t: number) => [0, 1].map((j) => (1 - t) ** 2 * FQ[0][j] + 2 * (1 - t) * t * FQ[1][j] + t * t * FQ[2][j]);
/** A point at the distance d inside the dome insulation, at the parameter t of its curve (local px). */
const foff = (t: number, d: number) => {
  const dx = 2 * (1 - t) * (FQ[1][0] - FQ[0][0]) + 2 * t * (FQ[2][0] - FQ[1][0]);
  const dy = 2 * (1 - t) * (FQ[1][1] - FQ[0][1]) + 2 * t * (FQ[2][1] - FQ[1][1]);
  const l = Math.hypot(dx, dy);
  const b = fqb(t);
  return [b[0] - (dy / l) * d, b[1] + (dx / l) * d];
};
export const flapPoint = foff;
const fpt = (q: number[]) => `${r2(q[0])},${r2(q[1])}`;
const flTs = (a: number, b: number) => Array.from({ length: FLAP.N + 1 }, (_, i) => a + ((b - a) * i) / FLAP.N);
/** The paths that do not move: the case, the insulation, the root of the flap, and the liner of the left section. */
export const flapStatic = {
  caseUp: `M${FLAP.XL},60 L236,60 Q338,62 392,188 L404,188 L404,234 L386,234 L386,196 Q330,68 236,67 L${FLAP.XL},67 Z`,
  insul: `M${FLAP.XL},67 L236,67 Q330,68 386,196 L372,196 Q324,80 236,76 L${FLAP.XL},76 Z`,
  ramp: `M${FLAP.ramp},74 L${flTs(0, FLAP.t0).map((t) => fpt(foff(t, -2))).join(' L')} L${fpt(foff(FLAP.t0, FLAP.TH))} L${FLAP.ramp},77 Z`,
  linerL: `M${FLAP.XL},77 L236,77 L${flTs(0, FLAP.t1)
    .map((t) => fpt(foff(t, 1)))
    .join(' L')}`,
};
export type FlapModel = { eps: number; uEnd: number; len: number; sigma: number; tau: number; msCyl: number; msT: number; msS: number };
let flCache: FlapModel | null = null;
export const flapModel = (): FlapModel => {
  if (flCache) return flCache;
  const g = grainEnd({ ...FLAP.grain, dT: FLAP.T1 - FLAP.T0 });
  flCache = {
    eps: Math.abs(g.eps),
    uEnd: g.uEnd,
    len: g.len,
    sigma: g.sigmaR,
    tau: g.tauEnd,
    msCyl: bondMargin(g.sigmaR, 1, FLAP.st, FLAP.sf),
    msT: bondMargin(g.sigmaR, FLAP.kt, FLAP.st, FLAP.sf),
    msS: bondMargin(g.tauEnd, FLAP.kt, FLAP.ss, FLAP.sf),
  };
  return flCache;
};
const degC = (T: number) => {
  const r = Math.round(T);
  return `${r < 0 ? '−' : ''}${Math.abs(r)} °C`;
};
const FL_TEXT = ['Cooled, the grain shrinks more than the case', 'It passes in the cylinder, fails at the end', 'A flap lets the end of the grain move', 'Size the flap, and check it cold'];

export function flap(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const m = flapModel();
  const { t0, t1, TH, N, XL, bore, ramp } = FLAP;
  const cool = (w: number) => ease(seg(w, 0.1, 0.85));
  const fL = k === 0 ? cool(u) : 1; // the left motor: 0 at 60 °C, 1 at −40 °C
  const fR = k < 2 ? 0 : k === 2 ? cool(u) : 1;
  const foot0 = foff(t1, TH)[0] - 46; // where the end face meets the bore, free of stress
  // left: the bond runs to the end of the grain, so the end face turns about the edge of the bond
  const term = foff(t1, 2);
  const footL = [foot0 - FLAP.U * fL, bore];
  const propL = `M${XL},78 L${flTs(0, t1)
    .map((t) => fpt(foff(t, 2)))
    .join(' L')} L${fpt(footL)} L${XL},${bore} Z`;
  // right: the flap opens about its root, and the end of the grain moves with it
  const G = FLAP.G * fR;
  const ts = flTs(t0, t1);
  const gapAt = (t: number) => (G * (t - t0)) / (t1 - t0);
  const out = ts.map((t) => foff(t, gapAt(t)));
  const inn = ts.map((t) => foff(t, gapAt(t) + TH));
  const footR = [foot0 - FLAP.U * fR, bore];
  const gapD = `M${ts.map((t) => fpt(fqb(t))).join(' L')} L${[...out].reverse().map(fpt).join(' L')} Z`;
  const gasOn = k === 3 ? ease(seg(u, 0.05, 0.35)) : 0;
  const s: State = {
    stat: { text: FL_TEXT[k] },
    panelL: { opacity: r2(k === 3 ? 1 - 0.55 * ease(seg(u, 0, 0.3)) : 1) },
    panelR: { opacity: r2(k < 2 ? 0.4 : k === 2 ? 0.4 + 0.6 * ease(seg(u, 0, 0.12)) : 1) },
    tL: { text: degC(lerp(FLAP.T0, FLAP.T1, fL)) },
    tR: { text: degC(lerp(FLAP.T0, FLAP.T1, fR)) },
    propL: { d: propL },
    endL: { d: `M${fpt(term)} L${fpt(footL)}` },
    glowL: { r: r2(3 + 7 * fL), opacity: r2(0.15 + 0.7 * fL) },
    shrinkL: { opacity: r2(k === 0 ? seg(u, 0.15, 0.35) : 1) },
    cylLab: { opacity: r2(k === 1 ? seg(u, 0.05, 0.25) : k > 1 ? 1 : 0) },
    endLab: { opacity: r2(k === 1 ? seg(u, 0.3, 0.5) : k > 1 ? 1 : 0) },
    propR: { d: `M${XL},78 L${ramp},78 L${inn.map(fpt).join(' L')} L${fpt(footR)} L${XL},${bore} Z` },
    flapR: { d: `M${out.map(fpt).join(' L')} L${[...inn].reverse().map(fpt).join(' L')}` }, // open at the root: one piece with the ramp
    gapR: { d: gapD, opacity: fR > 0.02 ? 1 : 0 },
    gasR: { d: gapD, opacity: r2(0.85 * gasOn) },
    linerR: { d: `M${XL},77 L${ramp},77 L${inn.map(fpt).join(' L')}` },
    endR: { d: `M${fpt(inn[N])} L${fpt(footR)}` },
    shrinkR: { opacity: r2(k === 2 ? seg(u, 0.15, 0.35) : k > 2 ? 1 : 0) },
    root: { opacity: r2(k === 2 ? seg(u, 0.6, 0.8) : k > 2 ? 1 : 0) },
    rootLab: { opacity: r2(k === 2 ? seg(u, 0.65, 0.85) : k > 2 ? 1 : 0) },
    gasLab: { opacity: r2(gasOn) },
  };
  let rd = '';
  if (k === 0) rd = `${degC(lerp(FLAP.T0, FLAP.T1, fL))} · the end of the grain moves ${(m.uEnd * fL).toFixed(2)} mm`;
  else if (k === 1) rd = `−40 °C · end of the bond: MS ${lkSign(m.msT, 2)} tension, ${lkSign(m.msS, 2)} shear`;
  else if (k === 2) rd = `${degC(lerp(FLAP.T0, FLAP.T1, fR))} · the flap opens, and the bond ends in rubber`;
  else rd = 'ignition: gas fills the gap';
  s.rd = { text: rd };
  return s;
}

// ---------------------------------------------------------------------------------------------------------------------
// 52. The seal sets the thickness of the joint ring, not the strength (motor/closures)
// ---------------------------------------------------------------------------------------------------------------------
// The worked example of seals/sealing-strategy: the aft closure of the 300 mm D6AC case seals on a radial O-ring with a
// 5.33 mm section and a minimum squeeze of 10.7 % (cold, after compression set). MEOP is 10 MPa, and the spigot grows by
// 0.02 mm. The case grows by radialGrowth() of src/lib/sealing.ts, the squeeze is squeezeAtPressure(), and the wall that
// keeps the 10 % minimum of the example is seatWallFor(). The gland and the walls are drawn to scale, at 9 px/mm; the
// width of the groove and the clearance at the land are illustrative.
export const SEAT = {
  ms: [4800, 4800, 4800, 4400],
  meop: 10, // MPa
  r: 150, // mm
  E: 205000, // MPa
  nu: 0.3,
  cs: 5.33, // mm: the section of the ring
  smin: 0.107,
  mate: 0.02, // mm: the growth of the spigot at MEOP
  floor: 0.1,
  membrane: 1.37, // mm
  mid: 10, // mm
  ring: 16.5, // mm: the forging
  px: 9, // px per mm
  gx: [190, 253.9], // px: the walls of the groove, 7.1 mm apart
  yg: 296, // px: the bottom of the groove
  clear: 0.25, // mm: the clearance at the land
  plot: { x0: 480, x1: 830, y0: 290, y1: 78, sMax: 12 },
};
/** The walls of the first three steps: the membrane, a 10 mm joint ring, and the wall that keeps the minimum squeeze. */
export const seatWalls = () => [SEAT.membrane, SEAT.mid, seatWallFor(SEAT.meop, SEAT.r, SEAT.E, SEAT.nu, SEAT.cs, SEAT.smin, SEAT.floor, SEAT.mate)];
/** How far the gland opens (mm) at the pressure p (MPa) with the wall t (mm): the case grows, and the spigot a little. */
export const seatGap = (p: number, t: number) => radialGrowth(p, SEAT.r, t, SEAT.E, SEAT.nu) - (SEAT.mate * p) / SEAT.meop;
export const seatSqueeze = (p: number, t: number) => squeezeAtPressure(SEAT.cs, SEAT.smin, seatGap(p, t));
/** The pressure (MPa) at which the squeeze is gone. */
export const seatZero = (t: number) => (SEAT.cs * SEAT.smin * SEAT.meop) / seatGap(SEAT.meop, t);
const seX = (pr: number) => SEAT.plot.x0 + (pr / SEAT.meop) * (SEAT.plot.x1 - SEAT.plot.x0);
const seY = (pc: number) => SEAT.plot.y0 - (pc / SEAT.plot.sMax) * (SEAT.plot.y0 - SEAT.plot.y1);
export const seatPlot = { X: seX, Y: seY };
const SE_TEXT = ['A bore seal in the membrane leaks', 'A 10 mm joint ring: not enough', 'The wall that keeps 10% at MEOP', 'The seal sets the thickness, not the strength'];
const seHoop = (t: number) => (SEAT.meop * SEAT.r) / t;
const seWall = (t: number) => (t < 2 ? t.toFixed(2) : Math.abs(t - Math.round(t)) < 1e-9 ? String(Math.round(t)) : t.toFixed(1));

export function seat(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const walls = seatWalls();
  const { meop, px, gx, yg, cs, smin, floor } = SEAT;
  let t = walls[0];
  let P = 0;
  let up = 0; // the pressure on the line of this step
  if (k === 0) {
    up = meop * ease(seg(u, 0.1, 0.9));
    P = up;
  } else if (k < 3) {
    up = meop * ease(seg(u, 0.34, 0.92));
    P = meop * (1 - ease(seg(u, 0, 0.12))) + up;
    t = lerp(walls[k - 1], walls[k], ease(seg(u, 0.14, 0.32)));
  } else {
    P = meop;
    t = lerp(walls[2], SEAT.ring, ease(seg(u, 0.05, 0.3)));
  }
  const gap = seatGap(P, t);
  const sq = seatSqueeze(P, t);
  const Yb0 = yg - cs * (1 - smin) * px;
  const Yb = Yb0 - gap * px; // the bore of the case moves out
  const Yland = Yb0 + SEAT.clear * px;
  const hm = Math.min(cs, cs * (1 - smin) + gap); // mm: the height of the ring section
  const ry = (hm * px) / 2;
  const rx = ((cs * cs) / hm) * (px / 2);
  const cx = gx[1] - rx - 0.6;
  const leakOn = clamp01(-sq * 200);
  const leakY = (Yb + yg - 2 * ry) / 2;
  const s: State = {
    stat: { text: SE_TEXT[k] },
    wall: { y: r2(Yb - t * px), height: r2(t * px) },
    wallLab: { text: k < 3 ? `case wall ${seWall(t)} mm` : `joint ring ${t.toFixed(1)} mm: ${seHoop(t).toFixed(0)} MPa at MEOP`, y: r2(Yb - t * px - 7) },
    ring: { cx: r2(cx), cy: r2(yg - ry), rx: r2(rx), ry: r2(ry) },
    gas: {
      d: `M30,${r2(Yb)} L${r2(cx)},${r2(Yb)} L${r2(cx)},${yg} L${gx[0]},${yg} L${gx[0]},${r2(Yland)} L30,${r2(Yland)} Z`,
      opacity: r2(P > 0.01 ? 0.25 + (0.45 * P) / meop : 0),
    },
    leak: { x1: r2(cx - rx), y1: r2(leakY), y2: r2(leakY), opacity: r2(leakOn) },
    leakLab: { y: r2(leakY + 4), opacity: r2(leakOn) },
    sqLab: { text: sq > 0 ? `squeeze ${(100 * sq).toFixed(1)}%` : 'no squeeze', fill: sq >= floor - 1e-6 ? 'var(--rd-ink)' : 'var(--rd-accent)' },
    dot: {
      cx: r2(seX(P)),
      cy: r2(seY(100 * Math.max(sq, 0))),
      fill: sq <= 0 ? 'var(--rd-hot)' : sq >= floor - 1e-6 ? 'var(--rd-ok)' : 'var(--rd-accent)',
    },
  };
  const ends = [seatZero(walls[0]), meop, meop];
  const pc = (pr: number, j: number) => 100 * seatSqueeze(pr, walls[j]);
  for (let j = 0; j < 3; j++) {
    const to = j < k || k === 3 ? ends[j] : j === k ? Math.min(up, ends[j]) : 0;
    s[`line${j}`] = { d: `M${r2(seX(0))},${r2(seY(pc(0, j)))} L${r2(seX(to))},${r2(seY(pc(to, j)))}` };
    s[`lab${j}`] = { opacity: r2(j < k || k === 3 ? 1 : j === k ? clamp01((up - (ends[j] - 0.6)) / 0.6) : 0) };
  }
  s.zero = { opacity: k > 0 || up >= ends[0] ? 1 : 0 };
  s.lab0a = { text: k < 3 ? `${seWall(walls[0])} mm wall:` : `${seWall(walls[0])} mm: ${seHoop(walls[0]).toFixed(0)} MPa` };
  s.lab1.text = k < 3 ? `${seWall(walls[1])} mm: ${pc(meop, 1).toFixed(1)}%` : `${seWall(walls[1])} mm: ${pc(meop, 1).toFixed(1)}% · ${seHoop(walls[1]).toFixed(0)} MPa`;
  s.lab2.text = k < 3 ? `${seWall(walls[2])} mm: ${pc(meop, 2).toFixed(1)}%` : `${seWall(walls[2])} mm: ${pc(meop, 2).toFixed(1)}% · ${seHoop(walls[2]).toFixed(0)} MPa`;
  s.rd = {
    text:
      k < 3
        ? `${seWall(t)} mm wall · ${P.toFixed(1)} MPa · the gland opens ${gap.toFixed(3)} mm · ${sq > 0 ? `squeeze ${(100 * sq).toFixed(1)}%` : 'no squeeze'}`
        : `at MEOP: membrane ${seHoop(walls[0]).toFixed(0)} MPa · joint ring ${seHoop(SEAT.ring).toFixed(0)} MPa`,
  };
  return s;
}

// ---------------------------------------------------------------------------------------------------------------------
// 53. A throat insert goes into tension on its cold side (motor/nozzle)
// ---------------------------------------------------------------------------------------------------------------------
// The throat insert of the illustrative 50 mm throat of the 300 mm motor's nozzle, as a long cylinder of bulk graphite
// with a 20 mm wall. The gas heats the bore at 2800 °C with h = 20 kW/m²·K, for illustration only, for the 8.7 s burn of
// the nozzle example. The outside is adiabatic, against an insulating backup. The properties are constant: those of
// "Bulk graphite (ATJ)" in src/data/materials.json (tests/explainer.test.ts checks them), with ν = 0.2. The hoop runs along
// the grain, so the expansion and the strength are both those along the grain (WANL-TME-956, mean expansion from 20 to
// 1090 °C; the library has one value without a direction). `acrossGrain` has both for a block that is cut the wrong way. Implicit
// finite volumes in r. The stresses are those of a long cylinder with free ends (Timoshenko and Goodier): at a surface,
// the hoop stress is Eα/(1 − ν) times the mean temperature less the temperature there.
export const INSERT = {
  ms: [4400, 5400, 5000, 4800],
  a: 25, // mm: the bore
  b: 45, // mm: the outside
  k: 95, // W/m·K
  rho: 1750, // kg/m³
  cp: 1000, // J/kg·K: a warm mean value (the library has 710 at room temperature)
  E: 11000, // MPa
  alpha: 3.1e-6, // 1/K: along the grain
  nu: 0.2,
  ft: 27, // MPa: the tensile strength along the grain
  acrossGrain: { alpha: 4.3e-6, ft: 20 },
  h: 20000, // W/m²·K
  Tg: 2800, // °C
  T0: 20, // °C
  tb: 8.7, // s
  dt: 0.01, // s
  n: 41, // nodes through the wall
  t1: 0.3, // s: the end of the first step
  ring: { cx: 150, cy: 196, s: 2, back: 55 }, // px, px, px per mm, mm (the outside of the backup)
  stops: 11,
  X: { p0: 382, p1: 574, h0: 652, h1: 844 }, // px: across the wall (bore to outside), and against time (0 to 8.7 s)
  YT: { y0: 176, y1: 66, max: 3000 }, // px: the temperature row, 0 to 3000 °C
  YS: { y0: 340, y1: 216, min: -90, max: 40 }, // px: the stress row, −90 to +40 MPa
};
export interface InsertRun {
  r: number[]; // m
  T: number[][]; // °C through the wall, at each step of dt
  sa: number[]; // MPa: the hoop stress at the bore
  sb: number[]; // MPa: the hoop stress at the outside
  mean: number[]; // °C: the mean temperature of the section
  peak: { i: number; t: number; s: number }; // the highest tension at the outside
}
let insertCache: InsertRun | null = null;
const insertMean = (T: number[], r: number[]) => {
  let I = 0;
  for (let i = 1; i < r.length; i++) I += 0.5 * (T[i] * r[i] + T[i - 1] * r[i - 1]) * (r[i] - r[i - 1]);
  return (2 * I) / (r[r.length - 1] ** 2 - r[0] ** 2);
};
/** The hoop stress (MPa) through the wall of a long cylinder with free ends, for the temperatures T (°C) at the radii r (m). */
export function insertHoop(T: number[], r: number[]) {
  const n = r.length;
  const A = r[0];
  const B = r[n - 1];
  const K = (INSERT.E * INSERT.alpha) / (1 - INSERT.nu);
  const I = [0];
  for (let i = 1; i < n; i++) I.push(I[i - 1] + 0.5 * (T[i] * r[i] + T[i - 1] * r[i - 1]) * (r[i] - r[i - 1]));
  return r.map((x, i) => (K / (x * x)) * (((x * x + A * A) / (B * B - A * A)) * I[n - 1] + I[i] - T[i] * x * x));
}
/** The heat-up of the insert in the burn (cached): implicit finite volumes, the gas at the bore, an adiabatic outside. */
export function insertModel(): InsertRun {
  if (insertCache) return insertCache;
  const { a, b, k, rho, cp, h, Tg, T0, tb, dt, n } = INSERT;
  const A = a / 1000;
  const B = b / 1000;
  const dr = (B - A) / (n - 1);
  const r = Array.from({ length: n }, (_, i) => A + i * dr);
  const fl = r.map((x, i) => (i === 0 ? A : x - dr / 2));
  const fr = r.map((x, i) => (i === n - 1 ? B : x + dr / 2));
  const C = r.map((_, i) => (rho * cp * (fr[i] ** 2 - fl[i] ** 2)) / 2 / dt);
  const gl = fl.map((x, i) => (i > 0 ? (k * x) / dr : 0));
  const gr = fr.map((x, i) => (i < n - 1 ? (k * x) / dr : 0));
  let T = r.map(() => T0);
  const run: InsertRun = { r, T: [T], sa: [0], sb: [0], mean: [T0], peak: { i: 0, t: 0, s: 0 } };
  const c = new Array<number>(n);
  const d = new Array<number>(n);
  const steps = Math.round(tb / dt);
  for (let s = 1; s <= steps; s++) {
    // −gl·T[i−1] + (C + gl + gr)·T[i] − gr·T[i+1] = C·T_old, with h·A·(Tg − T) into the bore: the Thomas algorithm
    for (let i = 0; i < n; i++) {
      const bi = C[i] + gl[i] + gr[i] + (i === 0 ? h * A : 0);
      const di = C[i] * T[i] + (i === 0 ? h * A * Tg : 0);
      const m = i === 0 ? bi : bi + gl[i] * c[i - 1];
      c[i] = -gr[i] / m;
      d[i] = i === 0 ? di / m : (di + gl[i] * d[i - 1]) / m;
    }
    const Tn = new Array<number>(n);
    Tn[n - 1] = d[n - 1];
    for (let i = n - 2; i >= 0; i--) Tn[i] = d[i] - c[i] * Tn[i + 1];
    T = Tn;
    const sg = insertHoop(T, r);
    run.T.push(T);
    run.sa.push(sg[0]);
    run.sb.push(sg[n - 1]);
    run.mean.push(insertMean(T, r));
    if (sg[n - 1] > run.peak.s) run.peak = { i: s, t: s * dt, s: sg[n - 1] };
  }
  return (insertCache = run);
}
/** The insert at the time t (s): the temperatures and the hoop stresses through the wall, between two steps. */
export function insertAt(t: number) {
  const m = insertModel();
  const f = Math.min(Math.max(t / INSERT.dt, 0), m.T.length - 1);
  const i = Math.floor(f);
  const j = Math.min(i + 1, m.T.length - 1);
  const w = f - i;
  const T = m.T[i].map((v, q) => v + (m.T[j][q] - v) * w);
  return { T, sg: insertHoop(T, m.r), mean: insertMean(T, m.r) };
}
/** The radius (mm) at which the hoop stress changes from compression to tension. */
export function insertZero(sg: number[], r: number[]) {
  const j = sg.findIndex((v) => v > 0);
  if (j < 0) return 1000 * r[r.length - 1];
  if (j === 0) return 1000 * r[0];
  return 1000 * (r[j - 1] + ((r[j] - r[j - 1]) * -sg[j - 1]) / (sg[j] - sg[j - 1]));
}
const tiPX = (rmm: number) => INSERT.X.p0 + ((rmm - INSERT.a) / (INSERT.b - INSERT.a)) * (INSERT.X.p1 - INSERT.X.p0);
const tiHX = (t: number) => INSERT.X.h0 + (t / INSERT.tb) * (INSERT.X.h1 - INSERT.X.h0);
const tiTY = (T: number) => INSERT.YT.y0 - (T / INSERT.YT.max) * (INSERT.YT.y0 - INSERT.YT.y1);
const tiSY = (sg: number) => INSERT.YS.y0 - ((sg - INSERT.YS.min) / (INSERT.YS.max - INSERT.YS.min)) * (INSERT.YS.y0 - INSERT.YS.y1);
export const insertPlot = { PX: tiPX, HX: tiHX, TY: tiTY, SY: tiSY };
/** An annulus between the radii r0 and r1 (px) about (cx, cy), drawn with fill-rule evenodd. */
export const tiAnnulus = (cx: number, cy: number, r0: number, r1: number) => {
  if (r1 - r0 < 0.05) return 'M0,0';
  const c = (r: number) => `M${r2(cx + r)},${cy} A${r2(r)},${r2(r)} 0 1 0 ${r2(cx - r)},${cy} A${r2(r)},${r2(r)} 0 1 0 ${r2(cx + r)},${cy} Z`;
  return `${c(r1)} ${c(r0)}`;
};
const tiHist = (arr: number[], t: number, Y: (v: number) => number, now: number) => {
  const iEnd = Math.floor(t / INSERT.dt + 1e-9);
  const pts: string[] = [];
  for (let i = 0; i <= iEnd; i += 5) pts.push(`${r2(tiHX(i * INSERT.dt))},${r2(Y(arr[i]))}`);
  pts.push(`${r2(tiHX(t))},${r2(Y(now))}`);
  return `M${pts.join(' L')}`;
};
const TI_TEXT = ['At ignition, the bore heats first', 'The cold outside goes into tension', 'The peak passes in seconds', 'Hold the insert, so that a crack does not matter'];

export function insert(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const m = insertModel();
  const { t1, tb, Tg, T0, ft, ring, stops, b } = INSERT;
  const tp = m.peak.t;
  const t = k === 0 ? t1 * seg(u, 0.04, 0.96) : k === 1 ? lerp(t1, tp, seg(u, 0.04, 0.9)) : k === 2 ? lerp(tp, tb, seg(u, 0.04, 0.9)) : tb;
  const now = insertAt(t);
  const n = m.r.length;
  const Ta = now.T[0];
  const Tb = now.T[n - 1];
  const sa = now.sg[0];
  const sb = now.sg[n - 1];
  const worst = t < tp ? sb : m.peak.s; // the most tension that the outside has had so far
  const r0 = insertZero(now.sg, m.r);
  const hold = k === 3 ? ease(seg(u, 0.1, 0.45)) : 0;
  const crack = clamp01((worst / ft - 0.55) / 0.1); // the place where a crack would start: it shows before the peak, which is 70% of the strength
  const s: State = {
    stat: { text: TI_TEXT[k] },
    gas: { opacity: r2(0.7 * clamp01(t / 0.05)) },
    tz: { d: tiAnnulus(ring.cx, ring.cy, r0 * ring.s, b * ring.s), opacity: r2(0.45 * clamp01(sb / ft)) },
    tzLab: { opacity: r2(clamp01((sb - 4) / 4)) },
    crack: { opacity: r2(crack) },
    crackLab: { opacity: r2(crack) },
    hold: { opacity: r2(hold) },
    holdLab: { opacity: r2(hold) },
    tLine: { d: `M${m.r.map((x, i) => `${r2(tiPX(1000 * x))},${r2(tiTY(now.T[i]))}`).join(' L')}` },
    tMean: { y1: r2(tiTY(now.mean)), y2: r2(tiTY(now.mean)) },
    tMeanLab: { y: r2(tiTY(now.mean) - 5) },
    gapT: { y1: r2(tiTY(Tb)), y2: r2(tiTY(now.mean)) },
    tLabA: { text: `${Ta.toFixed(0)} °C`, y: r2(tiTY(Ta) - 8) },
    tLabB: { text: `${Tb.toFixed(0)} °C`, y: r2(tiTY(Tb) + 4) },
    sLine: { d: `M${m.r.map((x, i) => `${r2(tiPX(1000 * x))},${r2(tiSY(now.sg[i]))}`).join(' L')}` },
    dA: { cy: r2(tiSY(sa)) },
    dB: { cy: r2(tiSY(sb)) },
    // below its dot, but not into the labels under the plot
    labA: { text: lkSign(sa, 0), y: r2(Math.min(tiSY(sa) + 16, INSERT.YS.y0)) },
    labB: { text: lkSign(sb, 1), y: r2(tiSY(sb) + 4) },
    hTa: { d: tiHist(m.T.map((T) => T[0]), t, tiTY, Ta) },
    hTb: { d: tiHist(m.T.map((T) => T[n - 1]), t, tiTY, Tb) },
    hSa: { d: tiHist(m.sa, t, tiSY, sa) },
    hSb: { d: tiHist(m.sb, t, tiSY, sb) },
    hdTa: { cx: r2(tiHX(t)), cy: r2(tiTY(Ta)) },
    hdTb: { cx: r2(tiHX(t)), cy: r2(tiTY(Tb)) },
    hdSa: { cx: r2(tiHX(t)), cy: r2(tiSY(sa)) },
    hdSb: { cx: r2(tiHX(t)), cy: r2(tiSY(sb)) },
    hCur: { x1: r2(tiHX(t)), x2: r2(tiHX(t)) },
    hPk: { opacity: t >= tp - 1e-9 ? 1 : 0 },
    hPkLab: { opacity: t >= tp - 1e-9 ? 1 : 0 },
    rd: {
      text:
        k < 3
          ? `${t.toFixed(2)} s · bore ${Ta.toFixed(0)} °C, ${lkSign(sa, 0)} MPa · outside ${Tb.toFixed(0)} °C, ${lkSign(sb, 1)} MPa`
          : `the outside: ${m.peak.s.toFixed(1)} MPa at ${tp.toFixed(2)} s, ${((100 * m.peak.s) / ft).toFixed(0)}% of the strength`,
    },
  };
  for (let i = 0; i < stops; i++) {
    const T = now.T[Math.round((i * (n - 1)) / (stops - 1))];
    s[`ti${i}`] = { 'stop-opacity': r2(0.9 * clamp01((T - T0) / (Tg - T0))) };
  }
  return s;
}

// ---------------------------------------------------------------------------------------------------------------------
// 54. A projected tolerance zone puts the zone where the bolt is (drawing/gdt)
// ---------------------------------------------------------------------------------------------------------------------
// The worked example of drawing/gdt: M10 bolts (F) through ⌀11.0 holes at MMC (H) in the 24 mm closure (P), into threads
// in the case flange with 15 mm of engagement (D). Each part gets a position zone of ⌀0.5 (T). A threaded hole that
// tilts across its zone over D moves the bolt by T(1 + 2P/D)/2 at the top of the closure, so without a projected zone
// the threaded holes get only (H − F − T)/(1 + 2P/D). The section is to scale at 5 px/mm, with the sideways errors and
// the clearance drawn 5 times larger. The plot of the axis is at 100 px/mm sideways, at the same heights.
export const PTZ = {
  ms: [4400, 5600, 6400, 4800],
  F: 10, // mm: the bolt
  H: 11, // mm: the clearance hole at MMC
  T: 0.5, // mm: each position zone
  P: 24, // mm: the closure, and the height of the projected zone
  D: 15, // mm: the thread engagement
  s: 5, // px per mm
  k: 5, // the sideways errors and the clearance are drawn k times larger
  xc: 196, // px: true position in the section
  face: 205, // px: the joint face
  head: 6.4, // mm
  af: 16, // mm: across the flats of the head
  left: 40, // px
  right: 352, // px
  below: 6, // mm of flange below the thread
  plot: { xc: 672, kx: 100 }, // px, px per mm
};
/** The tolerance of the threaded holes without a projected zone: (H − F − T1)/(1 + 2P/D). */
export const ptzNoP = () => (PTZ.H - PTZ.F - PTZ.T) / (1 + (2 * PTZ.P) / PTZ.D);
/** How far (mm) the bolt axis is off at the top of the closure, for a threaded hole that tilts across a zone of ⌀t. */
export const ptzTop = (t: number) => (t / 2) * (1 + (2 * PTZ.P) / PTZ.D);
/** The height (mm) above the joint face at which that bolt touches a closure hole at true position. */
export const ptzTouch = () => ((PTZ.H - PTZ.F) / 2 - PTZ.T / 2) / (PTZ.T / PTZ.D);
const pzY = (Y: number) => PTZ.face - PTZ.s * Y;
const pzSX = (X: number) => PTZ.xc + PTZ.k * PTZ.s * X;
const pzPX = (X: number) => PTZ.plot.xc + PTZ.plot.kx * X;
export const ptzPlot = { Y: pzY, SX: pzSX, PX: pzPX };
const PZ_TEXT = ['The threaded hole passes at its own depth', 'The bolt carries the tilt up through the closure', 'A projected zone controls the axis where the bolt is', 'Put Ⓟ and the height of the mating part on the drawing'];

/** The parts of the line X = X0 + slope·Y, for Y from y0 to y1, that are more than lim from c (as [Ya, Yb] pairs). */
const pzOut = (X0: number, slope: number, c: number, lim: number, y0: number, y1: number) => {
  const res: [number, number][] = [];
  for (const sgn of [1, -1]) {
    // sgn·(X0 + slope·Y − c) > lim
    const g0 = sgn * (X0 + slope * y0 - c) - lim;
    const g1 = sgn * (X0 + slope * y1 - c) - lim;
    if (g0 <= 0 && g1 <= 0) continue;
    if (g0 > 0 && g1 > 0) res.push([y0, y1]);
    else {
      const yc = y0 + ((y1 - y0) * -g0) / (g1 - g0);
      res.push(g0 > 0 ? [y0, yc] : [yc, y1]);
    }
  }
  return res.filter(([ya, yb]) => yb - ya > 1e-6);
};

export function ptz(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const { T, P, D, F, H, s: sc, k: kk, head, left, right } = PTZ;
  const half = (H - F) / 2; // mm: the room on each side of the bolt in a closure hole at MMC
  const m1 = T / D; // the tilt across the zone over the thread
  const T2 = ptzNoP();
  let X0 = T / 2;
  let slope = m1;
  let Xh = 0;
  let clos = 1;
  let top = P;
  let zT = 1;
  let zP = 0;
  let band = 1;
  let noP = 0;
  let fcf = 0;
  let pass = 0;
  let boltOn = 1;
  let headOn = 1;
  if (k === 0) {
    const v = ease(seg(u, 0.12, 0.55));
    X0 = (T / 2) * v;
    slope = m1 * v;
    clos = 0;
    top = 0;
    zT = ease(seg(u, 0, 0.12));
    band = 0;
    pass = ease(seg(u, 0.6, 0.72));
    boltOn = 0;
    headOn = 0;
  } else if (k === 1) {
    clos = ease(seg(u, 0, 0.16));
    boltOn = ease(seg(u, 0.12, 0.2));
    top = P * ease(seg(u, 0.2, 0.72));
    headOn = ease(seg(u, 0.72, 0.8));
    band = ease(seg(u, 0.1, 0.2));
  } else if (k === 2) {
    zT = 1 - ease(seg(u, 0, 0.2));
    zP = ease(seg(u, 0.05, 0.25));
    slope = m1 * (1 - ease(seg(u, 0.36, 0.64)));
    Xh = -(T / 2) * ease(seg(u, 0.72, 0.94));
  } else {
    zT = 0;
    zP = 1;
    slope = 0;
    Xh = -T / 2;
    fcf = ease(seg(u, 0, 0.25));
    noP = ease(seg(u, 0.35, 0.6));
  }
  const X = (Y: number) => X0 + slope * Y;
  const Ye = k === 0 ? 0 : Math.max(0, top);
  const Yd = -D;
  // the section: the closure with its hole, the flange with the thread, and the bolt along the axis of the thread
  const hw = (kk * sc * (H - F)) / 2 + (sc * F) / 2; // px: the drawn half width of the clearance hole
  const bw = (sc * F) / 2; // px: the half width of the bolt
  const wl = pzSX(Xh) - hw;
  const wr = pzSX(Xh) + hw;
  const cl = `M${left},${pzY(P)} L${r2(wl)},${pzY(P)} L${r2(wl)},${pzY(0)} L${left},${pzY(0)} Z M${r2(wr)},${pzY(P)} L${right},${pzY(P)} L${right},${pzY(0)} L${r2(wr)},${pzY(0)} Z`;
  // the tapped hole and the bolt are drawn upright round x = 0: this moves each height sideways onto the tilted axis
  const tilt = `matrix(1 0 ${Math.round(-kk * slope * 1e5) / 1e5} 1 ${r2(pzSX(X(0)) + kk * slope * pzY(0))} 0)`;
  const yCut = pzY(headOn > 0 ? P + head + 4 : Ye); // the bolt comes up to this height
  // where the bolt overlaps the wall of the closure hole
  const yc = Math.min(Ye, P);
  const parts = k === 0 ? [] : pzOut(X0, slope, Xh, half, 0, yc);
  const clash = parts
    .map(([ya, yb]) => {
      const onRight = X0 + slope * ((ya + yb) / 2) > Xh;
      const w = onRight ? wr : wl;
      const e = (Y: number) => pzSX(X(Y)) + (onRight ? bw : -bw);
      return `M${r2(w)},${r2(pzY(ya))} L${r2(e(ya))},${r2(pzY(ya))} L${r2(e(yb))},${r2(pzY(yb))} L${r2(w)},${r2(pzY(yb))} Z`;
    })
    .join(' ');
  const clashOn = parts.length ? clos : 0;
  // the plot of the axis: the parts outside the room in the hole (step 2) or outside the projected zone (steps 3, 4)
  const outs = k === 0 ? [] : k === 1 ? pzOut(X0, slope, Xh, half, 0, Ye) : pzOut(X0, slope, 0, T / 2, 0, Ye);
  const o = outs[0];
  const topX = X(Ye);
  const s: State = {
    stat: { text: PZ_TEXT[k] },
    clG: { opacity: r2(clos) },
    cl: { d: cl },
    clH: { d: cl },
    hole: { transform: tilt },
    cut: { y: r2(yCut), height: r2(pzY(Yd) + 2 - yCut) },
    bolt: { transform: tilt, opacity: r2(boltOn) },
    boltHead: { transform: tilt, opacity: r2(headOn) },
    axS: { x1: r2(pzSX(X(Yd))), y1: pzY(Yd), x2: r2(pzSX(X(Ye))), y2: r2(pzY(Ye)) },
    zST: { opacity: r2(0.4 * zT) },
    zSP: { opacity: r2(0.4 * zP) },
    clash: { d: clash || 'M0,0', opacity: r2(clashOn) },
    clashLab: { opacity: r2(clashOn * clamp01(k === 1 ? (top - 12) / 4 : 1)) },
    passLab: { opacity: r2(k === 0 ? pass : 0) },
    pzT: { opacity: r2(0.35 * zT) },
    pzP: { opacity: r2(0.35 * zP) },
    pzN: { opacity: r2(0.55 * noP) },
    pzNLab: { opacity: r2(noP) },
    zLabT: { opacity: r2(zT) },
    zLabP: { opacity: r2(zP) },
    bandL: { x1: r2(pzPX(Xh - half)), x2: r2(pzPX(Xh - half)), opacity: r2(band) },
    bandR: { x1: r2(pzPX(Xh + half)), x2: r2(pzPX(Xh + half)), opacity: r2(band) },
    bandLab: { opacity: r2(band) },
    axP: { x1: r2(pzPX(X(Yd))), y1: pzY(Yd), x2: r2(pzPX(topX)), y2: r2(pzY(Ye)) },
    axOut: o ? { x1: r2(pzPX(X(o[0]))), y1: r2(pzY(o[0])), x2: r2(pzPX(X(o[1]))), y2: r2(pzY(o[1])), opacity: 1 } : { x1: 0, y1: 0, x2: 0, y2: 0, opacity: 0 },
    topDot: { cx: r2(pzPX(topX)), cy: r2(pzY(Ye)), opacity: k === 0 ? 0 : r2(clamp01(top / 2)) },
    topLab: { text: `${topX.toFixed(2)} mm`, x: r2(Math.max(pzPX(topX), pzPX(Xh + half)) + 9), y: r2(pzY(Ye) + 14), opacity: k === 0 ? 0 : r2(clamp01(top / 2)) },
    fcf: { opacity: r2(fcf) },
    rd: {
      text:
        k === 0
          ? `axis at the thread end ${lkSign(X(Yd), 2)} mm, at the face ${lkSign(X(0), 2)} mm · zone ±${(T / 2).toFixed(2)}`
          : k === 1
            ? `at ${Ye.toFixed(1)} mm: axis ${X(Ye).toFixed(2)} mm off · room in the hole ±${half.toFixed(2)}`
            : k === 2
              ? `at the top: axis ${X(P).toFixed(2)} mm, hole ${lkSign(Xh, 2)} mm · zone ±${(T / 2).toFixed(2)}`
              : `⌀${T.toFixed(1)} Ⓜ Ⓟ ${P} · without Ⓟ: ⌀${T2.toFixed(2)} or ⌀${(F + T + T * (1 + (2 * P) / D)).toFixed(1)} holes`,
    },
  };
  return s;
}

// ---------------------------------------------------------------------------------------------------------------------
// 55. A part on a mount feels more than the motor (verify/handling-and-transport)
// ---------------------------------------------------------------------------------------------------------------------
// The drop of fundamentals/duty-cycle: a half-sine pulse of 58.3 g for 10 ms. Three parts on the motor, each a mass on a
// spring with no damping: a stiff part at 1000 Hz, the part of the worked example at 80 Hz (100 g limit) and a part on a
// soft mount at 20 Hz. Their motion is integrated by RK4, as in halfSineResponse() of src/lib/handling.ts, which gives
// the peaks; the spectrum is shockSpectrum(). The travel of each part on its mount is drawn at 2 px/mm.
export const PSHOCK = {
  ms: [4600, 5600, 5600, 5800],
  A: 58.3, // g
  tau: 0.01, // s
  limit: 100, // g: the part at 80 Hz
  zeta: 0.05,
  fn: [1000, 80, 20], // Hz
  px: [86, 170, 254], // px: the parts
  rest: [22, 44, 80], // px: the mounts at rest
  coils: [2, 4, 7],
  blk: { w: 44, h: 26 },
  caseY: 262, // px: the top of the motor case
  disp: 2, // px per mm of travel
  tMax: 0.04, // s
  nT: 400,
  tp: { x0: 356, x1: 584, y0: 300, y1: 66, gMin: -100, gMax: 120 },
  sp: { x0: 640, x1: 836, f0: 10, f1: 2000 },
};
export interface ShockTrace {
  a: number[]; // the absolute acceleration of the part, in pulses (multiply by A for g), at nT + 1 times
  z: number[]; // the travel on the mount for a pulse of 1 m/s² (multiply by A·g for m), at the same times
  tPeak: number; // s
  travel: number; // mm: the largest travel on the mount in the window
}
let pshockCache: {
  traces: ShockTrace[];
  peaks: number[];
  damped: number;
  iso: number;
  srs0: { f: number; r: number }[];
  srs5: { f: number; r: number }[];
} | null = null;
function pshockTrace(fn: number): ShockTrace {
  const { A, tau, tMax, nT } = PSHOCK;
  const w = 2 * Math.PI * fn;
  const sub = Math.ceil(tMax / nT / Math.min(tau / 400, 1 / (fn * 200)));
  const dt = tMax / nT / sub;
  const base = (t: number) => (t < tau ? Math.sin((Math.PI * t) / tau) : 0);
  const f = (t: number, z: number) => -base(t) - w * w * z;
  let z = 0;
  let v = 0;
  const a = [0];
  const zs = [0];
  let peak = 0;
  let tPeak = 0;
  let travel = 0;
  for (let i = 1; i <= nT; i++) {
    for (let j = 0; j < sub; j++) {
      const t = ((i - 1) * sub + j) * dt;
      const k1z = v, k1v = f(t, z);
      const k2z = v + 0.5 * dt * k1v, k2v = f(t + 0.5 * dt, z + 0.5 * dt * k1z);
      const k3z = v + 0.5 * dt * k2v, k3v = f(t + 0.5 * dt, z + 0.5 * dt * k2z);
      const k4z = v + dt * k3v, k4v = f(t + dt, z + dt * k3z);
      z += (dt / 6) * (k1z + 2 * k2z + 2 * k3z + k4z);
      v += (dt / 6) * (k1v + 2 * k2v + 2 * k3v + k4v);
      travel = Math.max(travel, Math.abs(z));
    }
    const acc = -w * w * z;
    a.push(acc);
    zs.push(z);
    if (Math.abs(acc) > peak) {
      peak = Math.abs(acc);
      tPeak = (i * tMax) / nT;
    }
  }
  return { a, z: zs, tPeak, travel: travel * A * 9.80665 * 1000 };
}
/** The three parts, their peaks, the 80 Hz part with damping, where the mount starts to isolate, and the spectrum. */
export function pshockModel() {
  if (pshockCache) return pshockCache;
  const { fn, tau, zeta, sp } = PSHOCK;
  let lo = 1;
  let hi = 80;
  for (let i = 0; i < 50; i++) {
    const mid = Math.sqrt(lo * hi);
    if (halfSineResponse(mid, tau, 0) < 1) lo = mid;
    else hi = mid;
  }
  return (pshockCache = {
    traces: fn.map(pshockTrace),
    peaks: fn.map((f) => halfSineResponse(f, tau, 0)),
    damped: halfSineResponse(fn[1], tau, zeta),
    iso: Math.sqrt(lo * hi),
    srs0: shockSpectrum(tau, 0, sp.f0, sp.f1, 48),
    srs5: shockSpectrum(tau, zeta, sp.f0, sp.f1, 48),
  });
}
const psTX = (t: number) => PSHOCK.tp.x0 + (t / PSHOCK.tMax) * (PSHOCK.tp.x1 - PSHOCK.tp.x0);
const psGY = (g: number) => PSHOCK.tp.y0 - ((g - PSHOCK.tp.gMin) / (PSHOCK.tp.gMax - PSHOCK.tp.gMin)) * (PSHOCK.tp.y0 - PSHOCK.tp.y1);
const psFX = (f: number) => PSHOCK.sp.x0 + (Math.log10(f / PSHOCK.sp.f0) / Math.log10(PSHOCK.sp.f1 / PSHOCK.sp.f0)) * (PSHOCK.sp.x1 - PSHOCK.sp.x0);
export const pshockPlot = { TX: psTX, GY: psGY, FX: psFX };
/** A coil spring from the case at y0 up to the block at y1, as a zigzag of the given number of coils. */
export const psSpring = (x: number, y0: number, y1: number, coils: number, w = 9) => {
  const lead = 4;
  const n = coils * 2;
  const h = (y0 - y1 - 2 * lead) / n;
  let d = `M${x},${r2(y0)} L${x},${r2(y0 - lead)}`;
  for (let i = 0; i < n; i++) d += ` L${r2(x + (i % 2 === 0 ? w : -w))},${r2(y0 - lead - h * (i + 0.5))}`;
  return `${d} L${x},${r2(y1 + lead)} L${x},${r2(y1)}`;
};
/** The spectrum as a path, drawn up to the fraction u of its points from the low frequencies. */
export const psCurve = (pts: { f: number; r: number }[], u = 1) => {
  const nUp = Math.max(1, Math.round(u * pts.length));
  return `M${pts
    .slice(0, nUp)
    .map((q) => `${r2(psFX(q.f))},${r2(psGY(PSHOCK.A * q.r))}`)
    .join(' L')}`;
};
const PS_TEXT = ['A stiff part feels the pulse of the motor', 'A part at 80 Hz feels 1.77 times the pulse', 'A soft mount isolates, but the part moves', 'Check each part at its own frequency'];

export function pshock(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const M = pshockModel();
  const { A, tau, tMax, nT, fn, px, rest, coils, blk, caseY, disp, limit } = PSHOCK;
  const i = k < 3 ? Math.round(seg(u, 0.05, 0.9) * nT) : nT;
  const t = (i * tMax) / nT;
  const base = t < tau ? Math.sin((Math.PI * t) / tau) : 0;
  const s: State = { stat: { text: PS_TEXT[k] }, kick: { 'fill-opacity': r2(k < 3 ? 0.35 + 0.5 * base : 0.35) } };
  // at the start of each step the parts come back to rest, from where the drop of the step before left them
  const back = k === 0 ? 0 : 1 - ease(seg(u, 0, k < 3 ? 0.05 : 0.15));
  for (let j = 0; j < 3; j++) {
    const tr = M.traces[j];
    // every part moves in every drop; in the last step they come to rest
    const zz = k < 3 && u >= 0.05 ? tr.z[i] : tr.z[nT] * back;
    const dz = -zz * A * 9.80665 * 1000 * disp;
    const yb = caseY - rest[j] - blk.h + dz;
    s[`blk${j}`] = { y: r2(yb) };
    s[`spr${j}`] = { d: psSpring(px[j], caseY, yb + blk.h, coils[j]) };
    let pk = 0;
    if (j < k || k === 3 || (j === k && t >= tr.tPeak)) pk = M.peaks[j];
    else if (j === k) for (let q = 0; q <= i; q++) pk = Math.max(pk, Math.abs(tr.a[q]));
    s[`pk${j}`] = { text: `${(A * pk).toFixed(0)} g`, opacity: j <= k ? 1 : 0, fill: j === 1 && A * pk > limit ? 'var(--rd-accent)' : 'var(--rd-ink)' };
    const upto = j < k || k === 3 ? nT : j === k ? i : -1;
    const step = j === 0 ? 1 : 2;
    let d = 'M0,0';
    if (upto >= 0) {
      const pts: string[] = [];
      for (let q = 0; q <= upto; q += step) pts.push(`${r2(psTX((q * tMax) / nT))},${r2(psGY(A * tr.a[q]))}`);
      if (upto % step) pts.push(`${r2(psTX((upto * tMax) / nT))},${r2(psGY(A * tr.a[upto]))}`);
      d = `M${pts.join(' L')}`;
    }
    s[`tr${j}`] = { d, opacity: upto < 0 ? 0 : j === k || k === 3 ? 1 : 0.35 };
    s[`sp${j}`] = { opacity: j < k || k === 3 || (j === k && t >= tr.tPeak) ? 1 : 0 };
  }
  const tp = Math.min(k < 3 ? t : tMax, tau);
  const pulse: string[] = [];
  for (let q = 0; q <= 40; q++) {
    const tq = (q / 40) * tp;
    pulse.push(`${r2(psTX(tq))},${r2(psGY(A * Math.sin((Math.PI * tq) / tau)))}`);
  }
  if (k === 3 || t > tau) pulse.push(`${r2(psTX(k < 3 ? t : tMax))},${r2(psGY(0))}`);
  s.pulse = { d: `M${pulse.join(' L')}` };
  const act = Math.min(k, 2);
  s.cur = { x1: r2(psTX(t)), x2: r2(psTX(t)), opacity: k < 3 ? 1 : 0 };
  s.dot = { cx: r2(psTX(t)), cy: r2(psGY(A * M.traces[act].a[i])), opacity: k < 3 ? 1 : 0 };
  const late = k === 3 ? ease(seg(u, 0.5, 0.7)) : 0;
  s.srs0 = { d: psCurve(M.srs0, k === 3 ? ease(seg(u, 0.05, 0.5)) : 0), opacity: k === 3 ? 1 : 0 };
  s.srs5 = { opacity: r2(late) };
  s.dmp = { opacity: r2(late) };
  s.dmpLab = { opacity: r2(late) };
  s.iso = { opacity: r2(k === 3 ? ease(seg(u, 0.7, 0.88)) : 0) };
  s.isoLab = { opacity: r2(k === 3 ? ease(seg(u, 0.7, 0.88)) : 0) };
  s.rd = {
    text:
      k < 3
        ? `${(1000 * t).toFixed(1)} ms · motor ${(A * base).toFixed(1)} g · part at ${fn[k]} Hz: ${lkSign(A * M.traces[k].a[i], 1)} g`
        : `part at ${fn[1]} Hz: ${(A * M.peaks[1]).toFixed(0)} g with no damping, ${(A * M.damped).toFixed(0)} g with ${(100 * PSHOCK.zeta).toFixed(0)}%`,
  };
  return s;
}

// ---------------------------------------------------------------------------------------------------------------------
// 56. A motor fixed at both skirts fights its airframe (joints/load-paths)
// ---------------------------------------------------------------------------------------------------------------------
// Item 7 of the worked example of the load-paths page: the 300 mm D6AC case, 1000 mm between its skirts, also fixed at
// its aft skirt to an aluminium airframe tube. At MEOP the case grows 1.12 mm; at −40 °C the aluminium has also shrunk
// 0.68 mm more than the steel. The case and the tube are two springs in series against the mismatch, as in
// mismatchForce() of src/lib/loadpath.ts. The drawing is schematic: the axial movements are drawn at 24 px/mm, 60 times
// the 0.4 px/mm of the drawing.
export const SLIP = {
  ms: [4400, 5600, 6800, 6400],
  p: 10, // MPa: MEOP
  steel: { E: 205000, nu: 0.29, D: 301.377, r: 150, t: 1.377 }, // the case: the mean diameter for the stiffness, 150 mm for the growth
  alu: { E: 71700, D: 330, t: 2 }, // the airframe tube: 148.7 kN/mm, as in the calculator
  L: 1000, // mm between the skirts
  cold: 0.684, // mm: at −40 °C the aluminium has shrunk this much more than the steel
  tAsm: 20,
  tCold: -40,
  cf: 1.5, // the thrust coefficient and the throat (mm) of the page
  dt: 50,
  cap: 120000, // N: the capacity of the aft attachment, for this example only
  fu: 1.25, // the ultimate factor, for this example only
  travel: 2, // mm: the slip joint
  cy: 178,
  xF: 118, // px: the forward ring
  xA: 518, // px: the aft ring, 1000 mm at 0.4 px/mm
  rc: 56, // px: the case
  ra: 84, // px: the inside of the airframe
  wa: 7, // px: the wall of the airframe
  ax0: 36,
  ax1: 604,
  D: 24, // px per mm of axial movement
  bar: { x: 690, w: 48, y0: 296, y1: 96, fMax: 200000 },
};
/** The stiffnesses, the growth and the forces of the worked example, with the functions of the calculator. */
export function slipModel() {
  const { p, L, cold, steel: s, alu: a } = SLIP;
  const kC = tubeStiffness(s.E, s.D, s.t, L);
  const kA = tubeStiffness(a.E, a.D, a.t, L);
  const grow = axialGrowth(p, s.r, s.t, s.E, s.nu, L);
  const F = (d: number) => mismatchForce(d, { k: kC }, { k: kA });
  return { kC, kA, kS: (kC * kA) / (kC + kA), grow, warm: F(grow), coldOnly: F(cold), coldMeop: F(grow + cold), thrust: thrust(SLIP.cf, p, SLIP.dt) };
}
/** The margin of the aft attachment against the factored force. */
export const slipMS = (f: number) => SLIP.cap / (SLIP.fu * f) - 1;
/** Two joined ends: the case end, free to grow gc, and the tube end, free to move ga, meet at u (mm, aft positive). */
export const slipJoin = (gc: number, ga: number) => {
  const { kC, kA } = slipModel();
  const u = (kC * gc + kA * ga) / (kC + kA);
  return { u, f: kC * (gc - u) };
};
const r4 = (x: number) => Math.round(x * 1e4) / 1e4;
/** Stretches a group along x about the forward ring, so that the aft ring moves by m mm. */
const slStretch = (m: number) => {
  const e = (m * SLIP.D) / (SLIP.xA - SLIP.xF);
  return `matrix(${r4(1 + e)} 0 0 1 ${r4(-SLIP.xF * e)} 0)`;
};
const slFy = (f: number) => SLIP.bar.y0 - (f / SLIP.bar.fMax) * (SLIP.bar.y0 - SLIP.bar.y1);
export const slipPlot = { Fy: slFy, stretch: slStretch };
const SLP_TEXT = ['One attachment: the case grows freely', 'Two attachments: the growth becomes a force', 'Cold: the airframe shrinks, the force grows', 'Fix one end and let the other slide'];

export function slip(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const M = slipModel();
  const { p: pMax, cold, tAsm, tCold, D, travel, bar, fu, cap } = SLIP;
  let pp = 0; // the pressure, as a fraction of MEOP
  let cc = 0; // the cold, as a fraction of the 60 °C
  let fixed = false; // the aft skirt is bolted to the airframe
  let brk = 0; // the bolted bracket, drawn
  let slot = 0; // the slip joint, drawn
  if (k === 0) pp = ease(seg(u, 0.12, 0.8));
  else if (k === 1) {
    pp = u < 0.25 ? 1 - ease(seg(u, 0, 0.14)) : ease(seg(u, 0.36, 0.86));
    brk = ease(seg(u, 0.16, 0.3));
    fixed = u >= 0.16;
  } else if (k === 2) {
    pp = u < 0.25 ? 1 - ease(seg(u, 0, 0.12)) : ease(seg(u, 0.52, 0.9));
    cc = ease(seg(u, 0.16, 0.46));
    brk = 1;
    fixed = true;
  } else {
    const back = 1 - ease(seg(u, 0, 0.14));
    pp = u < 0.25 ? back : ease(seg(u, 0.62, 0.92));
    cc = u < 0.25 ? back : ease(seg(u, 0.36, 0.58));
    slot = ease(seg(u, 0.16, 0.3));
    brk = 1 - slot;
    fixed = u < 0.16;
  }
  const gc = M.grow * pp;
  const ga = -cold * cc;
  const j = fixed ? slipJoin(gc, ga) : { u: 0, f: 0 };
  const uc = fixed ? j.u : gc; // the aft end of the case
  const ua = fixed ? j.u : ga; // the aft bracket of the airframe
  const f = Math.max(0, j.f);
  const T = tAsm + (tCold - tAsm) * cc;
  const pr = pMax * pp;
  const kN = (x: number) => `${(x / 1000).toFixed(0)} kN`;
  let rd: string;
  if (k === 0) rd = `${pr.toFixed(1)} MPa · the aft skirt moves ${lkSign(gc, 2)} mm · no force`;
  else if (k === 1) rd = u >= 0.86 ? `MEOP: ${kN(f)} in each attachment · MS ${lkSign(slipMS(f), 2)}` : `${pr.toFixed(1)} MPa · ${fixed ? `${kN(f)} in each attachment` : 'no force'}`;
  else if (k === 2)
    rd = u >= 0.9 ? `${degC(tCold)}, MEOP: mismatch ${(M.grow + cold).toFixed(2)} mm · ${kN(f)} · MS ${lkSign(slipMS(f), 2)}` : `${degC(T)} · ${pr.toFixed(1)} MPa · ${kN(f)}`;
  else rd = fixed ? `${degC(T)} · ${pr.toFixed(1)} MPa · ${kN(f)}` : `${degC(T)} · ${pr.toFixed(1)} MPa · it slides ${(uc - ua).toFixed(2)} of ${travel} mm · no force`;
  const aft = k === 0 || (k === 1 && !fixed) ? 'aft skirt: free' : k === 3 && !fixed ? 'aft skirt: slides' : 'aft skirt: fixed';
  return {
    stat: { text: SLP_TEXT[k] },
    rd: { text: rd },
    caseG: { transform: slStretch(uc) },
    gas: { 'fill-opacity': r2(0.1 + 0.6 * pp) },
    gasT: { text: `chamber gas, ${pr.toFixed(1)} MPa` },
    airG: { transform: slStretch(ua) },
    walls: { 'fill-opacity': r2(0.26 + 0.4 * cc) },
    brk: { opacity: r2(brk) },
    slot: { opacity: r2(slot) },
    aftLab: { text: aft },
    mkC: { transform: `translate(${r2(uc * D)} 0)` },
    mkA: { transform: `translate(${r2(ua * D)} 0)` },
    fb: { y: r2(slFy(f)), height: r2(bar.y0 - slFy(f)), fill: f > cap / fu ? 'var(--rd-accent)' : 'var(--rd-ok)' },
    fv: { text: kN(f), y: r2(slFy(f) - 6) },
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// 57. A soft potting that cannot shrink is not soft (materials/silicone-and-pu)
// ---------------------------------------------------------------------------------------------------------------------
// The worked example of the silicone-and-pu page: a 6061-T6 junction box potted at 25 °C and cooled to −40 °C. With a
// free surface the stress is biaxial, E/(1 − ν)·Δα·ΔT; filled to the lid it is hydrostatic, 3K·Δα·ΔT, as in
// pottingStress() of src/lib/elastomers.ts. That module brings the material library with it, so the two classes are
// copied here and tested against it.
export const POTBOX = {
  ms: [4800, 5200, 6800, 5600],
  tCure: 25,
  tCold: -40,
  aHousing: 23.6e-6, // 6061-T6 of the material library
  si: { E: 2, K: 1000, nu: 0.49, cte: 280e-6 }, // the addition-cure silicone
  ep: { E: 3000, K: 3300, nu: 0.35, cte: 60e-6 }, // the epoxy
  strength: [3, 10], // MPa: what the silicone can carry
  box: { x0: 96, x1: 400, yLid: 92, yFloor: 294, wall: 12 },
  level: 150, // px: the free surface at 25 °C
  sink: 18, // px: how far the middle of the silicone surface sinks at −40 °C, drawn larger
  chart: { x0: 520, x1: 846, sMin: 0.01, sMax: 300, rows: [116, 176, 236], h: 16 },
  thermo: { x: 423, y0: 262, y1: 118, tLo: -50, tHi: 30 },
};
type Potting = { E: number; K: number; nu: number; cte: number };
/** The stress on the parts with a free surface (biaxial), tension positive when the potting is colder than its cure. */
export const potFree = (m: Potting, t: number) => (m.E / (1 - m.nu)) * (POTBOX.aHousing - m.cte) * (t - POTBOX.tCure);
/** The hydrostatic tension in a potting that fills the box to the lid. */
export const potConfined = (m: Potting, t: number) => -3 * m.K * (m.cte - POTBOX.aHousing) * (t - POTBOX.tCure);
/** The temperature at which the confined silicone gets to the stress s. */
export const potTempAt = (s: number) => POTBOX.tCure - s / (3 * POTBOX.si.K * (POTBOX.si.cte - POTBOX.aHousing));
const pbX = (s: number) => {
  const { x0, x1, sMin, sMax } = POTBOX.chart;
  return x0 + (Math.log10(Math.max(s, sMin) / sMin) / Math.log10(sMax / sMin)) * (x1 - x0);
};
const pbTy = (t: number) => {
  const { y0, y1, tLo, tHi } = POTBOX.thermo;
  return y0 - ((t - tLo) / (tHi - tLo)) * (y0 - y1);
};
export const potPlot = { X: pbX, Ty: pbTy };
const pbFmt = (s: number) => (s < 0.0005 ? '0' : s < 0.1 ? s.toFixed(3) : s < 1 ? s.toFixed(2) : s < 20 ? s.toFixed(1) : s.toFixed(0));
/** The potting up to the level L, with the middle of a free surface s px lower. */
export const pbPot = (L: number, s: number) => {
  const { x0, x1, yFloor, wall } = POTBOX.box;
  const a = x0 + wall;
  const b = x1 - wall;
  return `M${a},${yFloor - wall} L${a},${r2(L)} Q${(a + b) / 2},${r2(L + 2 * s)} ${b},${r2(L)} L${b},${yFloor - wall} Z`;
};
const PB_TEXT = ['A soft potting with a free surface: almost no stress', 'A rigid potting loads the parts', 'Filled to the lid, the silicone cannot shrink', 'Give the potting room to shrink'];

export function potbox(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const { tCure, tCold, si, ep, strength, level, sink, box, chart } = POTBOX;
  const lidY = box.yLid + box.wall;
  let cool = 0; // the cooling, from 25 to −40 °C
  let mat = 'si';
  let fill = 0; // 0: a free surface; 1: filled to the lid
  let dip = 1; // the potting fades while one unit is changed for the next
  let gone = 0; // the tears of step 3 fade when the next unit comes in
  const swap = (at: number) => (Math.abs(u - at) < 0.04 ? Math.abs(u - at) / 0.04 : 1);
  if (k === 0) cool = ease(seg(u, 0.12, 0.85));
  else if (k === 1) {
    cool = u < 0.15 ? 1 - ease(seg(u, 0, 0.08)) : ease(seg(u, 0.2, 0.85));
    mat = u < 0.11 ? 'si' : 'ep';
    dip = swap(0.11);
  } else if (k === 2) {
    cool = u < 0.25 ? 1 - ease(seg(u, 0, 0.08)) : ease(seg(u, 0.28, 0.9));
    mat = u < 0.11 ? 'ep' : 'si';
    dip = swap(0.11);
    fill = ease(seg(u, 0.14, 0.24));
  } else {
    cool = u < 0.25 ? 1 - ease(seg(u, 0, 0.08)) : ease(seg(u, 0.3, 0.88));
    dip = swap(0.11);
    fill = u < 0.11 ? 1 : 1 - ease(seg(u, 0.12, 0.24));
    gone = ease(seg(u, 0.04, 0.11));
  }
  const T = tCure + (tCold - tCure) * cool;
  const m = mat === 'si' ? si : ep;
  const confined = (k === 2 && u >= 0.24) || (k === 3 && u < 0.11);
  const sFree = potFree(m, T);
  const sConf = potConfined(si, T);
  // the three bars: silicone free, epoxy free, silicone filled to the lid
  const fin = [potFree(si, tCold), potFree(ep, tCold), potConfined(si, tCold)];
  const val = [k === 0 ? sFree : fin[0], k < 1 ? 0 : k === 1 ? (mat === 'ep' ? sFree : 0) : fin[1], k < 2 ? 0 : k === 2 ? (confined ? sConf : 0) : fin[2]];
  const tear = k === 2 && confined ? clamp01((sConf - strength[0]) / (strength[1] - strength[0])) : k === 3 ? 1 - gone : 0;
  const tint = k === 2 && confined ? 0.32 * clamp01(sConf / strength[1]) : k === 3 ? 0.32 * (1 - gone) : 0;
  const glow = k === 1 && mat === 'ep' ? 0.55 * clamp01(sFree / fin[1]) : k === 2 ? 0.55 * (1 - ease(seg(u, 0, 0.1))) : 0;
  const crack = k === 1 ? ease(seg(u, 0.86, 0.95)) : k === 2 ? 1 - ease(seg(u, 0, 0.08)) : 0;
  const L = level + (lidY - level) * fill;
  const s = sink * cool * ((m.cte - POTBOX.aHousing) / (si.cte - POTBOX.aHousing)) * (1 - fill);
  let rd: string;
  if (k === 0) rd = `${degC(T)} · silicone, free surface: ${pbFmt(sFree)} MPa`;
  else if (k === 1) rd = mat === 'si' ? `${degC(T)} · the next unit: epoxy` : `${degC(T)} · epoxy, free surface: ${pbFmt(sFree)} MPa on the parts`;
  else if (k === 2) rd = confined ? `${degC(T)} · filled to the lid: ${pbFmt(sConf)} MPa of tension` : `${degC(T)} · the next unit: silicone, filled to the lid`;
  else rd = confined ? `${degC(T)} · the next unit: an air space under the lid` : `${degC(T)} · silicone with an air space: ${pbFmt(potFree(si, T))} MPa`;
  const s0: State = {
    stat: { text: PB_TEXT[k] },
    rd: { text: rd },
    pot: { d: pbPot(L, s), fill: mat === 'si' ? 'var(--rd-blue)' : 'var(--rd-warn)', 'fill-opacity': r2((mat === 'si' ? 0.3 : 0.42) * dip) },
    potLab: { text: mat === 'si' ? 'silicone' : 'epoxy', opacity: r2(dip) },
    airLab: { text: k === 3 ? 'air space: room to shrink' : 'air space', opacity: r2(clamp01(1 - fill * 3)) },
    lvl: { opacity: r2(0.6 * clamp01(1 - fill * 3)) }, // the level at the cure, while there is a free surface
    tens: { opacity: r2(tint) },
    peel: { height: r2(4 * tear) },
    v0: { rx: r2(10 * tear), ry: r2(6 * tear), opacity: tear > 0 ? 1 : 0 },
    v1: { rx: r2(7 * tear), ry: r2(4.5 * tear), opacity: tear > 0 ? 1 : 0 },
    tearLab: { opacity: r2(ease(clamp01(tear * 4))) },
    glow: { opacity: r2(glow) },
    crk: { opacity: r2(crack) },
    merc: { y: r2(pbTy(T)), height: r2(POTBOX.thermo.y0 + 4 - pbTy(T)) },
  };
  const active = k === 3 ? 0 : k;
  for (let i = 0; i < 3; i++) {
    const w = val[i] > chart.sMin ? pbX(val[i]) - chart.x0 : 0;
    s0[`b${i}`] = { width: r2(w) };
    s0[`bv${i}`] = { text: `${pbFmt(Math.max(val[i], 0))} MPa`, x: r2(chart.x0 + w + 6), opacity: w > 0 ? 1 : 0 };
    s0[`rl${i}`] = { fill: i === active ? 'var(--rd-ink)' : 'var(--rd-muted)' };
  }
  return s0;
}

// ---------------------------------------------------------------------------------------------------------------------
// 58. What HIP closes in a powder-bed part, and what it does not (make/process-and-am)
// ---------------------------------------------------------------------------------------------------------------------
// A section 1.2 mm wide under the as-built surface of a powder-bed part. The HIP cycle (2 h at 920 °C and 100 MPa of
// argon), the CT limit (5.2 µm), the β-anneal (10 min at 1035 °C in a vacuum) and the largest pore (53.3 µm as built,
// 18.6 µm after the anneal) are those of Tammas-Williams et al., Scripta Materialia 122 (2016) 72–76. A gas pore
// shrinks in the HIP until its argon is at the HIP pressure (the ideal gas law, with the argon trapped at 1 bar in the
// melt), and grows back to 0.35 of its as-built size. The other pores and these two assumptions are for illustration.
export const HIP = {
  ms: [4800, 6800, 6400, 7000],
  pHip: 100, // MPa
  tHip: 920, // °C
  p0: 0.1, // MPa: the argon trapped in the melt
  tMelt: 1650, // °C
  ct: 5.2, // µm: the smallest pore that the CT sees
  back: 0.35, // the diameter after the anneal, over the as-built diameter
  S: 0.4, // px per µm
  x0: 24, // px: the left edge of the section
  y0: 84, // px: the nominal surface
  w: 1200, // µm
  h: 470, // µm
  gas: [
    { x: 290, y: 230, d: 53 },
    { x: 790, y: 330, d: 38 },
    { x: 520, y: 400, d: 26 },
    { x: 1040, y: 200, d: 12 },
    { x: 140, y: 390, d: 9 },
  ],
  lof: [
    { x: 600, y: 165, w: 150, h: 30 },
    { x: 1010, y: 410, w: 110, h: 22 },
  ],
  open: { x: 905, y: 75, d: 45 }, // the pore with a crack to the surface
  cut: 130, // µm: the machining stock of the last step
  chart: { x0: 588, x1: 824, y0: 268, y1: 70, tMax: 1400, pMax: 140 },
  // the process as [time from 0 to 1, °C, MPa]: the HIP and then the anneal (A), or the anneal and then the HIP (B)
  A: [
    [0, 20, 0],
    [0.12, 920, 100],
    [0.32, 920, 100],
    [0.44, 20, 0],
    [0.56, 20, 0],
    [0.78, 1035, 0],
    [0.81, 1035, 0],
    [0.95, 20, 0],
  ],
  B: [
    [0, 20, 0],
    [0.22, 1035, 0],
    [0.25, 1035, 0],
    [0.39, 20, 0],
    [0.56, 20, 0],
    [0.68, 920, 100],
    [0.88, 920, 100],
    [1, 20, 0],
  ],
};
/** The diameter ratio of a gas pore after the HIP: its argon goes from 1 bar in the melt to the HIP pressure. */
export const hipRatio = () => Math.cbrt((HIP.p0 * (HIP.tHip + 273.15)) / (HIP.pHip * (HIP.tMelt + 273.15)));
/** The diameter of a gas pore: squeezed by the HIP (fraction sq), then grown back by the anneal (fraction gb). */
export const hipGasD = (d0: number, sq: number, gb: number) => d0 + (d0 * hipRatio() - d0) * sq + (d0 * HIP.back - d0 * hipRatio()) * gb;
/** The temperature and the pressure of a process at the time t (0 to 1). */
export const hipAt = (path: number[][], t: number) => {
  for (let i = 1; i < path.length; i++) {
    if (t <= path[i][0]) {
      const [t0, T0, p0] = path[i - 1];
      const [t1, T1, p1] = path[i];
      const w = t1 > t0 ? (t - t0) / (t1 - t0) : 1;
      return { T: T0 + (T1 - T0) * w, p: p0 + (p1 - p0) * w };
    }
  }
  const l = path[path.length - 1];
  return { T: l[1], p: l[2] };
};
const hipX = (t: number) => HIP.chart.x0 + t * (HIP.chart.x1 - HIP.chart.x0);
const hpTy = (T: number) => HIP.chart.y0 - (T / HIP.chart.tMax) * (HIP.chart.y0 - HIP.chart.y1);
const hpPy = (p: number) => HIP.chart.y0 - (p / HIP.chart.pMax) * (HIP.chart.y0 - HIP.chart.y1);
const hpPx = (x: number) => HIP.x0 + x * HIP.S;
const hpPyS = (y: number) => HIP.y0 + y * HIP.S;
/** A process as two paths, temperature and pressure, with a gap between its two operations. */
export const hipTrace = (path: number[][]) => {
  const run = (pts: number[][], v: (q: number[]) => number) => `M${pts.map((q) => `${r2(hipX(q[0]))},${r2(v(q))}`).join(' L')}`;
  const a = path.slice(0, 4);
  const b = path.slice(4);
  const T = `${run(a, (q) => hpTy(q[1]))} ${run(b, (q) => hpTy(q[1]))}`;
  const hipPart = a.some((q) => q[2] > 0) ? a : b;
  return { T, p: run(hipPart, (q) => hpPy(q[2])) };
};
/** A lack-of-fusion flaw as a flat, uneven outline, closed to the fraction c. */
export const hipFlaw = (f: { x: number; y: number; w: number; h: number }, c: number) => {
  const cx = hpPx(f.x);
  const cy = hpPyS(f.y);
  const hw = (f.w * HIP.S) / 2;
  const hh = ((f.h * HIP.S) / 2) * (1 - c);
  const up = [0.55, 1, 0.7, 0.9, 0.5];
  const dn = [0.6, 0.85, 1, 0.65, 0.45];
  const pts: string[] = [`${r2(cx - hw)},${r2(cy)}`];
  for (let i = 0; i < 5; i++) pts.push(`${r2(cx - hw + ((i + 0.5) * 2 * hw) / 5)},${r2(cy - hh * up[i])}`);
  pts.push(`${r2(cx + hw)},${r2(cy)}`);
  for (let i = 4; i >= 0; i--) pts.push(`${r2(cx - hw + ((i + 0.5) * 2 * hw) / 5)},${r2(cy + hh * dn[i])}`);
  return `M${pts.join(' L')} Z`;
};
export const hipPlot = { X: hipX, Ty: hpTy, Py: hpPy, px: hpPx, py: hpPyS };
const HP_TEXT = ['As built: gas pores, flaws and a pore open to the surface', 'HIP closes the pores inside', 'A hotter anneal brings the gas pores back', 'Heat treat before the HIP, and machine after it'];
const hpUm = (d: number) => `${d < 10 ? d.toFixed(1) : d.toFixed(0)} µm`;

export function hip(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const { gas, lof, open, ct, S, cut, A, B } = HIP;
  let sq = 0; // the HIP squeeze of the gas pores
  let gb = 0; // the anneal growth of the gas pores
  let cl = 0; // the closure of the flaws
  let scan = 1; // how far the CT scan has gone, as a fraction of the width
  let path = A;
  let t = -1; // the time on the process chart, while it runs
  let mach = 0; // how far the machining has gone
  let dip = 1; // the pores fade while one part is changed for the next
  if (k === 0) scan = ease(seg(u, 0.08, 0.78));
  else if (k === 1) {
    t = 0.44 * seg(u, 0.05, 0.9);
    sq = ease(seg(t, 0.06, 0.3));
    cl = ease(seg(t, 0.06, 0.26));
  } else if (k === 2) {
    t = 0.56 + 0.39 * seg(u, 0.05, 0.9);
    sq = 1;
    cl = 1;
    gb = ease(seg(t, 0.75, 0.82)); // while the part is hotter than about 900 °C
  } else {
    dip = u < 0.12 ? Math.abs(u - 0.06) / 0.06 : 1;
    if (u < 0.06) {
      sq = 1;
      cl = 1;
      gb = 1;
    } else {
      path = B;
      t = seg(u, 0.14, 0.6);
      sq = ease(seg(t, 0.62, 0.86));
      cl = ease(seg(t, 0.62, 0.84));
    }
    mach = ease(seg(u, 0.64, 0.92));
  }
  const now = t >= 0 ? hipAt(path, t) : { T: 20, p: 0 };
  const scanX = HIP.x0 + scan * HIP.w * S;
  const cutX = HIP.x0 + mach * HIP.w * S;
  const seen = (x: number) => k > 0 || hpPx(x) <= scanX + 0.01;
  let n = 0;
  const s: State = { stat: { text: HP_TEXT[k] } };
  gas.forEach((g, i) => {
    const d = hipGasD(g.d, sq, gb);
    const vis = d >= ct && seen(g.x);
    if (vis) n++;
    s[`g${i}`] = { r: r2(Math.max((d * S) / 2, 0.9)), stroke: vis ? 'var(--rd-accent)' : 'var(--rd-muted)' };
  });
  lof.forEach((f, i) => {
    const vis = cl < 0.5 && seen(f.x);
    if (vis) n++;
    s[`l${i}`] = { d: hipFlaw(f, cl), stroke: vis ? 'var(--rd-accent)' : 'var(--rd-muted)' };
  });
  const openCut = cutX > hpPx(open.x + open.d / 2);
  const openVis = seen(open.x) && !openCut;
  if (openVis) n++;
  s.ps = { stroke: openVis ? 'var(--rd-accent)' : 'var(--rd-muted)' };
  s.pores = { opacity: r2(dip) };
  const g0 = gas[0];
  const d0 = hipGasD(g0.d, sq, gb);
  s.gLab = { text: hpUm(d0), x: r2(hpPx(g0.x) + Math.max((d0 * S) / 2, 0.9) + 4), opacity: r2(k === 0 ? (seen(g0.x) ? 1 : 0) : dip) };
  s.scan = { x1: r2(scanX), x2: r2(scanX), opacity: k === 0 && u > 0.08 && u < 0.8 ? 1 : 0 };
  s.arIn = { opacity: r2(clamp01(now.p / 40) * (1 - mach)) };
  s.cutOff = { width: r2(cutX - HIP.x0 + 4 * mach) };
  s.cutLine = { x2: r2(cutX), opacity: mach > 0 ? 1 : 0 };
  s.tool = { transform: `translate(${r2(cutX - HIP.x0)} 0)`, opacity: mach > 0 && mach < 1 ? 1 : 0 };
  const hide = (x: number) => r2(1 - clamp01((cutX - x) / 40));
  s.surfLab = { opacity: hide(HIP.x0) };
  s.openLab = { opacity: hide(hpPx(open.x) - 40) };
  s.openLead = { opacity: hide(hpPx(open.x) - 40) };
  s.machLab = { opacity: r2(ease(seg(u, 0.92, 1)) * (k === 3 ? 1 : 0)) };
  // the process of the first part goes, then that of the new part comes: their labels never show together
  const showA = k === 3 ? 1 - ease(seg(u, 0, 0.06)) : 1;
  const showB = k === 3 ? ease(seg(u, 0.06, 0.12)) : 0;
  s.tA = { opacity: r2(showA) };
  s.pA = { opacity: r2(showA) };
  s.lbA = { opacity: r2(showA) };
  s.tB = { opacity: r2(showB) };
  s.pB = { opacity: r2(showB) };
  s.lbB = { opacity: r2(showB) };
  const running = t >= 0 && (k < 3 || (u > 0.12 && u < 0.62));
  // the cursor stops at the temperature, under the labels of the chart
  s.cur = { x1: r2(hipX(Math.max(t, 0))), x2: r2(hipX(Math.max(t, 0))), y1: r2(hpTy(now.T)), opacity: running ? 1 : 0 };
  s.dot = { cx: r2(hipX(Math.max(t, 0))), cy: r2(hpTy(now.T)), opacity: running ? 1 : 0 };
  let rd: string;
  const T = `${Math.round(now.T)} °C`;
  const env = now.p > 0.5 ? ` · ${now.p.toFixed(0)} MPa argon` : now.T > 25 ? ' · vacuum' : '';
  const pores = (c: number) => `${c} ${c === 1 ? 'pore' : 'pores'}`;
  if (k === 0) rd = scan < 1 ? `CT scan: ${pores(n)} of ${ct} µm or more` : `CT sees ${pores(n)} · the largest is ${g0.d} µm`;
  else if (k < 3) rd = `${T}${env} · CT sees ${n} · the ${g0.d} µm pore: ${hpUm(d0)}`;
  else if (mach >= 1) rd = `${cut} µm machined off · CT sees ${pores(n)}`;
  else if (mach > 0) rd = `machining ${cut} µm off the surface · CT sees ${pores(n)}`;
  else rd = u < 0.12 ? 'a new part: anneal, HIP, then machine' : `${T}${env} · CT sees ${n}`;
  s.rd = { text: rd };
  return s;
}

// ---------------------------------------------------------------------------------------------------------------------
// 59. Micrometres of settling take preload, and a short bolt loses the most (joints/bolted-joints)
// ---------------------------------------------------------------------------------------------------------------------
// The aft closure of the bolted-joints page: M10 class 12.9 bolts through a 24 mm steel grip with 16 mm of plain shank,
// tightened to 60 N·m with μ = 0.12. After assembly the high points of the contact faces flatten more. VDI 2230 Part 1
// (2015), table 5, gives for machined faces (Rz 10 to 40 µm) under an axial load 3 µm in the thread, 3 µm under the
// head and under the nut, and 2 µm at each inner interface. The preload falls by F_Z = f_Z·k_b·k_m/(k_b + k_m). The
// torque and stiffness formulas are those of torquePreload(), boltStiffness() and memberStiffness() in src/lib/bolts.ts,
// written out so that this bundle does not load the thread and material data; tests/explainer.test.ts checks them
// against that library. The long M10 (72 mm grip) and the M6 cover bolt (8 mm grip, 12.5 N·m) are for illustration.
export const SETTLE = {
  ms: [4400, 6000, 5600, 5600],
  E: 205000, // MPa: steel bolts and parts
  mu: 0.12, // in the thread and under the head
  fz: [3, 2, 3, 3], // µm: under the head, at the joint face, under the nut, in the thread
  joints: [
    { d: 10, P: 1.5, grip: 72, shank: 64, dw: 15, dh: 11, T: 60 },
    { d: 10, P: 1.5, grip: 24, shank: 16, dw: 15, dh: 11, T: 60 },
    { d: 6, P: 1, grip: 8, shank: 2, dw: 10, dh: 6.6, T: 12.5 },
  ],
  load: (10 * Math.PI * 130 ** 2) / 30, // N: MEOP on the seal diameter, shared by the 30 bolts
  band: 0.25, // the preload scatter of the worked example
  kSep: 1.2, // the separation factor of the worked example
  // the first load cycles: start, end, and the share of the settling that each one causes
  cycles: [
    [0.08, 0.3, 0.6],
    [0.36, 0.58, 0.28],
    [0.64, 0.86, 0.12],
  ],
  // the drawing: the section at 4.5 px per mm, the magnified joint face (px), the joint diagram (px per µm and per kN),
  // the bars of stretch (px per µm) and the bar of the minimum preload (px per kN)
  bx: 90,
  sj: 4.5,
  yTop: 70,
  rough: { x0: 112, x1: 244, yc: 293, A: 9, gap: 3, tight: 5, set: 3 },
  dia: { x0: 300, y0: 286, sx: 1.75, sy: 5.6 },
  bars: { x0: 566, s: 0.95, y: [104, 152, 200], h: 13 },
  bud: { x0: 566, s: 7, y: 268, h: 13 },
};
type SettleJoint = (typeof SETTLE.joints)[number];
const embD2 = (j: SettleJoint) => j.d - 0.649519 * j.P;
const embD3 = (j: SettleJoint) => j.d - 1.226869 * j.P;
/** Bolt stiffness (N/mm): head, shank, threaded length in the grip, engaged thread and nut, as boltStiffness(). */
export const settleKb = (j: SettleJoint) => {
  const Ad = (Math.PI / 4) * j.d ** 2;
  const A3 = (Math.PI / 4) * embD3(j) ** 2;
  const ls = Math.min(Math.max(j.shank, 0), j.grip);
  const lt = j.grip - ls;
  return SETTLE.E / ((0.5 * j.d) / Ad + ls / Ad + lt / A3 + (0.5 * j.d) / A3 + (0.4 * j.d) / Ad);
};
/** Stiffness of the clamped parts (N/mm): two 30° cones from the bearing faces, as memberStiffness(). */
export const settleKm = (j: SettleJoint) => {
  const ta = Math.tan(Math.PI / 6);
  const ratio = ((j.grip * ta + j.dw - j.d) * (j.dw + j.d)) / ((j.grip * ta + j.dw + j.d) * (j.dw - j.d));
  return (Math.PI * SETTLE.E * j.d * ta) / (2 * Math.log(ratio));
};
/** Preload (N) for the torque, as torquePreload() with the same friction in the thread and under the head. */
export const settlePreload = (j: SettleJoint) => {
  const sum = j.P / (2 * Math.PI) + (SETTLE.mu * embD2(j)) / (2 * Math.cos(Math.PI / 6)) + (SETTLE.mu * (j.dw + j.dh)) / 4;
  return (j.T * 1000) / sum;
};
export type SettleModel = {
  fz: number;
  joints: { kb: number; km: number; ks: number; F: number; sb: number; sp: number; stretch: number; loss: number; share: number }[];
  phi: number;
  lo: number;
  need: number;
  msBefore: number;
  msAfter: number;
};
let embCache: SettleModel | null = null;
/** The three joints with the same settling, and the separation margin of the closure before and after it. */
export const settleModel = (): SettleModel => {
  if (embCache) return embCache;
  const fz = SETTLE.fz.reduce((a, b) => a + b, 0);
  const joints = SETTLE.joints.map((j) => {
    const kb = settleKb(j);
    const km = settleKm(j);
    const ks = (kb * km) / (kb + km);
    const F = settlePreload(j);
    const loss = (fz / 1000) * ks;
    return { kb, km, ks, F, sb: (1000 * F) / kb, sp: (1000 * F) / km, stretch: (1000 * F) / ks, loss, share: loss / F };
  });
  const c = joints[1];
  const phi = c.kb / (c.kb + c.km);
  const lo = c.F * (1 - SETTLE.band);
  const need = SETTLE.kSep * (1 - phi) * SETTLE.load;
  embCache = { fz, joints, phi, lo, need, msBefore: lo / need - 1, msAfter: (lo - c.loss) / need - 1 };
  return embCache;
};
/** The faces of the closure section in px: under the head, the joint face, under the nut, and the end of the nut. */
export const settleFaces = () => {
  const { yTop, sj } = SETTLE;
  const yH = yTop + 6.4 * sj; // an M10 hexagon head is 6.4 mm high
  const yJ = yH + 12 * sj;
  const yN = yJ + 12 * sj;
  return { yH, yJ, yN, yNut: yN + 8.4 * sj }; // an M10 nut is 8.4 mm high
};
// the high points of the two faces, as fractions of their height
const EMB_UP = [0.15, 0.9, 0.2, 0.55, 0.1, 1, 0.3, 0.7, 0.05, 0.6, 0.25, 0.95, 0.15, 0.5, 0.3, 0.8, 0.1];
const EMB_DN = [0.3, 0.6, 0.1, 1, 0.2, 0.5, 0.15, 0.85, 0.3, 0.4, 0.05, 0.75, 0.2, 0.95, 0.1, 0.55, 0.25];
/** The magnified joint face: the upper and the lower part h px from the contact line, high points cut flat on it. */
export const settleRough = (h: number) => {
  const { x0, x1, yc, A } = SETTLE.rough;
  const n = EMB_UP.length - 1;
  const xs = EMB_UP.map((_, i) => r2(x0 + ((x1 - x0) * i) / n));
  const up = EMB_UP.map((r, i) => `${xs[i]},${r2(Math.min(yc - h + A * r, yc))}`).reverse();
  const dn = EMB_DN.map((r, i) => `${xs[i]},${r2(Math.max(yc + h - A * r, yc))}`).reverse();
  return { u: `M${x0},${yc - 26} H${x1} L${up.join(' L')} Z`, l: `M${x0},${yc + 26} H${x1} L${dn.join(' L')} Z` };
};
const embX = (um: number) => SETTLE.dia.x0 + um * SETTLE.dia.sx;
const embY = (kN: number) => SETTLE.dia.y0 - kN * SETTLE.dia.sy;
/** The joint diagram of joint i at the preload F (N): the apex on the bolt line, and the foot of the line of the parts. */
export const settleTri = (i: number, F: number) => {
  const j = settleModel().joints[i];
  return { ax: embX((1000 * F) / j.kb), ay: embY(F / 1000), fx: embX((1000 * F) / j.ks) };
};
export const settlePlot = { X: embX, Y: embY };
const embPct = (v: number) => `${(100 * v).toFixed(1)} %`;
const embKN = (n: number) => (n / 1000).toFixed(1);
const EMB_TEXT = ['Tighten: the wrench makes up for the first flattening', 'After assembly, the high points flatten 11 µm more', 'The loss is a length: a short bolt loses the most', 'Count the faces, and put the loss in the margin'];

export function settle(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const M = settleModel();
  const c = M.joints[1];
  const m6 = M.joints[2];
  const tight = k === 0 ? ease(seg(u, 0.08, 0.72)) : 1;
  let set = k === 0 ? 0 : 1;
  let pull = 0;
  if (k === 1) {
    set = SETTLE.cycles.reduce((a, [t0, t1, w]) => a + w * ease(seg(u, t0, t1)), 0);
    pull = Math.min(1, SETTLE.cycles.reduce((a, [t0, t1]) => a + Math.sin(Math.PI * seg(u, t0, t1)), 0));
  }
  const F = c.F * tight - c.loss * set;
  const now = settleTri(1, F);
  const old = settleTri(1, c.F);
  const lab = k === 0 ? 0 : k === 1 ? ease(seg(u, 0, 0.08)) : 1;
  const grow = k < 2 ? 0 : k === 2 ? ease(seg(u, 0.06, 0.4)) : 1;
  const cut = k < 2 ? 0 : k === 2 ? ease(seg(u, 0.48, 0.78)) : 1;
  const bcut = k < 3 ? 0 : ease(seg(u, 0.36, 0.7));
  const R = SETTLE.rough;
  const rough = settleRough(R.A + R.gap - R.tight * tight - R.set * set);
  const s: State = { stat: { text: EMB_TEXT[k] } };
  s.rU = { d: rough.u };
  s.rL = { d: rough.l };
  s.hf = { opacity: r2(lab) };
  for (let i = 0; i < 4; i++) s[`lb${i}`] = { opacity: r2(lab) };
  s.bolt = { 'fill-opacity': r2((0.55 * Math.max(F, 0)) / c.F) };
  s.cone = { 'fill-opacity': r2((0.45 * Math.max(F, 0)) / c.F) };
  s.pull = { opacity: r2(pull) };
  // the joint diagram: the bolt line up to the apex, and the line of the parts down to its foot
  const on = tight > 0.01 ? 1 : 0;
  s.dB = { x2: r2(now.ax), y2: r2(now.ay), opacity: on };
  s.dM = { x1: r2(now.ax), y1: r2(now.ay), x2: r2(now.fx), opacity: on };
  s.apex = { cx: r2(now.ax), cy: r2(now.ay), opacity: on };
  s.fv = { x: r2(now.ax - 8), y: r2(now.ay - 6), opacity: r2(clamp01(4 * tight)), text: `${embKN(F)} kN` };
  s.lbD = { opacity: r2(k === 0 ? ease(seg(u, 0.72, 0.82)) : 1) }; // the names of the lines, once the apex has passed them
  const shown = r2(clamp01(3 * set));
  s.ghost = { opacity: r2(0.7 * shown) };
  const y0 = SETTLE.dia.y0;
  s.gap = { d: `M${r2(now.fx)},${y0 + 5} v5 H${r2(old.fx)} v-5`, opacity: shown };
  s.gapT = { opacity: shown, text: `${(M.fz * set).toFixed(0)} µm` };
  // the bars: the stretch of each joint at its preload, and the same settling cut off its end
  s.bars = { opacity: r2(k < 2 ? 0 : k === 2 ? ease(seg(u, 0, 0.08)) : 1) };
  const B = SETTLE.bars;
  M.joints.forEach((j, i) => {
    const wb = j.sb * B.s * grow;
    s[`bw${i}`] = { width: r2(wb) };
    s[`bm${i}`] = { x: r2(B.x0 + wb), width: r2(j.sp * B.s * grow) };
    s[`bc${i}`] = { x: r2(B.x0 + (j.stretch - M.fz * cut) * B.s), width: r2(M.fz * B.s * cut) };
    s[`bt${i}`] = { opacity: r2(cut) };
  });
  // the minimum preload of the closure, before and after the settling
  const D = SETTLE.bud;
  const lo = M.lo - c.loss * bcut;
  s.bud = { opacity: r2(k < 3 ? 0 : ease(seg(u, 0.04, 0.24))) };
  s.budB = { width: r2((lo * D.s) / 1000) };
  s.budC = { x: r2(D.x0 + (lo * D.s) / 1000), width: r2((c.loss * bcut * D.s) / 1000) };
  s.budT = { text: `${embKN(lo)} kN` };
  const T = SETTLE.joints[1].T;
  let rd: string;
  if (k === 0) rd = u >= 0.72 ? `${T} N·m · ${embKN(c.F)} kN · stretch ${c.sb.toFixed(0)} + ${c.sp.toFixed(0)} µm` : `${(T * tight).toFixed(0)} N·m · ${embKN(F)} kN`;
  else if (k === 1) rd = u >= 0.86 ? `${M.fz} µm settled · ${embKN(F)} kN · −${embKN(c.loss)} kN, ${embPct(c.share)}` : `${(M.fz * set).toFixed(1)} µm settled · ${embKN(F)} kN`;
  else if (k === 2) rd = cut >= 1 ? `M6, ${SETTLE.joints[2].grip} mm grip: ${M.fz} of ${m6.stretch.toFixed(0)} µm · −${embKN(m6.loss)} kN, ${embPct(m6.share)}` : `the same ${M.fz} µm in three joints`;
  else rd = `closure: minimum preload ${embKN(lo)} kN · separation MS ${lkSign(lo / M.need - 1, 2)}`;
  s.rd = { text: rd };
  return s;
}

// ---------------------------------------------------------------------------------------------------------------------
// 60. An Almen strip gives the intensity, and the part needs its own coverage (materials/residual-stress)
// ---------------------------------------------------------------------------------------------------------------------
// An Almen A strip (SAE J442: 76.2 × 19.05 × 1.29 mm of SAE 1070 at 44–50 HRC) is peened on one face while it is held
// flat on its holder. Released, it bows, and the gauge reads the arc height over its four balls, 31.75 mm apart. Strips
// peened for 2 to 32 s give the saturation curve. The saturation time T is the earliest time at which twice the time
// adds no more than 10 % of arc height (SAE J443), and the arc height at T is the intensity. The curve
// h = a·(1 − 10^(−t/T)) adds exactly 10 % from T to 2T. The coverage of the part follows the Avrami law
// C = 1 − exp(−k·t), and SAE J2277 calls about 98 % full coverage. The curve, the times and the coverage of the part
// are for illustration only: a part harder than the strip dents less and takes longer to cover.
export const ALMEN = {
  ms: [4800, 6000, 8400, 7400],
  T: 8, // s: the saturation time of this example
  a: 0.25 / 0.9, // mm: the arc height that the curve approaches, so that the intensity at T is 0.25 mm
  times: [2, 4, 8, 16, 32], // s: the exposure of each strip
  c98: 20, // s: the time to 98 % coverage of the part
  strip: { x0: 50, x1: 301, y: 199, len: 76.2 }, // px, and the length of the strip in mm
  span: 31.75, // mm: between the balls of the gauge
  bow: 25, // px for each mm of arc height
  dial: { x: 175.5, y: 231, r: 15 },
  chart: { x0: 420, sx: 11.5, y0: 270, sy: 666.7, cy: 200, tMax: 34 }, // px per s, per mm and per unit of coverage
  patch: { x: 60, y: 72, k: 1.6, w: 120, h: 72, r: 12, n: 120 }, // a patch of the part, drawn 1.6 times larger
};
/** The arc height (mm) of a strip peened for t s. */
export const almenArc = (t: number) => ALMEN.a * (1 - 10 ** (-t / ALMEN.T));
/** The coverage of the part after t s: 98 % at c98. */
export const almenCover = (t: number) => 1 - 50 ** (-t / ALMEN.c98);
/** The strip bowed to the arc height h (mm): a parabola that is h·bow px above the line of the balls at the centre. */
export const almenStrip = (h: number) => {
  const { x0, x1, y, len } = ALMEN.strip;
  const rise = h * ALMEN.bow;
  const end = rise * (len / ALMEN.span) ** 2; // the ends drop (L/s)² times the rise below the centre
  const yc = y - rise;
  return `M${x0},${r2(yc + end)} Q${r2((x0 + x1) / 2)},${r2(yc - end)} ${x1},${r2(yc + end)}`;
};
const almX = (t: number) => ALMEN.chart.x0 + t * ALMEN.chart.sx;
const almY = (h: number) => ALMEN.chart.y0 - h * ALMEN.chart.sy;
const almC = (c: number) => ALMEN.chart.y0 - c * ALMEN.chart.cy;
export const almenPlot = { X: almX, Y: almY, C: almC };
/** A curve of the chart from 0 to t1 s; y(t) gives its height in px. */
export const almenCurve = (y: (t: number) => number, t1: number) => {
  const n = Math.max(2, Math.ceil(t1 * 3));
  const pts = Array.from({ length: n + 1 }, (_, i) => `${r2(almX((t1 * i) / n))},${r2(y((t1 * i) / n))}`);
  return `M${pts.join(' L')}`;
};
let alDents: { x: number; y: number }[] | null = null;
/** The dents on the patch of the part, in random places (a fixed seed), in the order that the shot makes them. */
const almenDents = () => {
  if (alDents) return alDents;
  const r = rng(2277);
  const { w, h, r: d, n } = ALMEN.patch;
  alDents = Array.from({ length: n }, () => ({ x: r2(-d + r() * (w + 2 * d)), y: r2(-d + r() * (h + 2 * d)) }));
  return alDents;
};
/** The dents after t s. Random dents of area a cover 1 − exp(−n·a/A) of an area A, so n follows the coverage. */
export const almenDentCount = (t: number) => {
  const { w, h, r, n } = ALMEN.patch;
  const per = (Math.PI * r * r) / ((w + 2 * r) * (h + 2 * r));
  return Math.min(n, Math.round(-Math.log(1 - almenCover(t)) / per));
};
/** The first m dents as one path of circles. */
export const almenDentPath = (m: number) => {
  const r = ALMEN.patch.r;
  const d = almenDents().slice(0, m).map((q) => `M${r2(q.x - r)},${q.y} a${r},${r} 0 1,0 ${2 * r},0 a${r},${r} 0 1,0 ${-2 * r},0`);
  return d.length ? d.join(' ') : 'M0,0';
};
// the shot: where each ball spreads to at the strip, and its phase in the stream
export const AL_SHOT = Array.from({ length: 12 }, (_, i) => ({ ph: frac(i * 0.618034), dx: -110 + (220 * ((i * 5) % 12)) / 11 }));
const ALM_TEXT = ['Peen an Almen strip held flat on its holder', 'Release it: the peened face has stretched, so it bows', 'Twice the time adds only 10 %: the strip is saturated', 'The strip gives the intensity; the part needs coverage'];
const alMm = (h: number) => `${h.toFixed(3)} mm`;

export function almen(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const { times, T, c98, dial, strip } = ALMEN;
  const s: State = { stat: { text: ALM_TEXT[k] } };
  const expo = k === 0 ? ease(seg(u, 0.05, 0.92)) : 1; // the shot on the first strip
  let hStrip = 0; // mm: the bow of the strip on the drawing
  let hDial = 0; // mm: what the dial reads
  let stripOp = 1;
  let held = k === 0 ? 1 : 0;
  let block = k === 0 ? 1 : 0;
  let gauge = k === 0 ? 0 : 1;
  let left = 1;
  const pts = [0, 0, 0, 0, 0];
  let tCurve = 0;
  let con = 0;
  let tc = 0; // s: the time on the part
  let rd: string;
  if (k === 0) rd = expo >= 1 ? `${times[1]} s of shot · the strip is held flat` : `${(times[1] * expo).toFixed(1)} s of shot · the strip is held flat`;
  else if (k === 1) {
    held = 1 - ease(seg(u, 0.04, 0.18));
    hStrip = almenArc(times[1]) * ease(seg(u, 0.2, 0.42));
    block = 1 - ease(seg(u, 0.22, 0.4));
    gauge = ease(seg(u, 0.4, 0.54));
    hDial = almenArc(times[1]) * ease(seg(u, 0.52, 0.64));
    pts[1] = ease(seg(u, 0.66, 0.8));
    rd = u < 0.52 ? 'released: the strip bows' : `arc height ${alMm(hDial)} after ${times[1]} s`;
  } else if (k === 2) {
    // a new strip for each time: 2, 8, 16 and 32 s; each one goes on the gauge in place of the last
    const order = [0, 2, 3, 4];
    pts[1] = 1;
    hStrip = almenArc(times[1]);
    hDial = hStrip;
    let cur = -1;
    order.forEach((ix, j) => {
      const w = seg(u, 0.02 + 0.13 * j, 0.14 + 0.13 * j);
      if (w <= 0) return;
      cur = ix;
      const prev = almenArc(times[j === 0 ? 1 : order[j - 1]]);
      const next = almenArc(times[ix]);
      hStrip = w < 0.25 ? prev : next;
      stripOp = 1 - 0.9 * Math.sin(Math.PI * seg(w, 0, 0.5));
      hDial = lerp(prev, next, ease(seg(w, 0.25, 0.6)));
      pts[ix] = ease(seg(w, 0.65, 0.95));
    });
    tCurve = ALMEN.chart.tMax * ease(seg(u, 0.56, 0.72));
    con = ease(seg(u, 0.74, 0.88));
    const hT = almenArc(T);
    const h2 = almenArc(2 * T);
    if (con >= 1) rd = `T = ${T} s: ${hT.toFixed(2)} mm A · twice the time: ${h2.toFixed(3)} mm (+${(100 * (h2 / hT - 1)).toFixed(0)} %)`;
    else if (tCurve > 0) rd = 'the arc height levels off';
    else rd = `strip at ${times[cur < 0 ? 1 : cur]} s: arc height ${alMm(hDial)}`;
  } else {
    pts.fill(1);
    tCurve = ALMEN.chart.tMax;
    con = 1;
    hStrip = almenArc(times[4]);
    hDial = hStrip;
    left = 1 - ease(seg(u, 0, 0.08)); // out before the part comes in
    tc = c98 * seg(u, 0.16, 0.72);
    const pc = (t: number) => Math.round(100 * almenCover(t));
    rd = tc >= c98 ? `the part: ${pc(T)} % covered at ${T} s, ${pc(c98)} % at ${c98} s` : `the part after ${tc.toFixed(0)} s: ${pc(tc)} % covered`;
  }
  // the strip, the shot and the gauge
  s.left = { opacity: r2(left) };
  s.shot = { opacity: r2(k === 0 ? Math.min(seg(u, 0.02, 0.08), 1 - seg(u, 0.9, 0.96)) : 0) };
  AL_SHOT.forEach((q, i) => {
    const f = k === 0 ? frac(u * 9 + q.ph) : q.ph;
    s[`sd${i}`] = { cx: r2(dial.x + q.dx * f), cy: r2(88 + f * 106) };
  });
  const path = almenStrip(hStrip);
  s.strip = { d: path, opacity: r2(stripOp) };
  s.skin = { d: path, opacity: r2(0.9 * expo * stripOp) };
  s.scr = { opacity: r2(held) };
  s.blk = { opacity: r2(block) };
  s.gau = { opacity: r2(gauge) };
  const rise = hStrip * ALMEN.bow;
  s.plg = { y: r2(strip.y + 3 - rise), height: r2(6 + rise) };
  s.needle = { transform: `rotate(${r2(-120 + 800 * hDial)} ${dial.x} ${dial.y})` };
  s.dialT = { text: alMm(hDial) };
  // the chart
  pts.forEach((v, i) => (s[`pt${i}`] = { opacity: r2(v) }));
  s.curve = { d: almenCurve((t) => almY(almenArc(t)), tCurve), opacity: tCurve > 0 ? 1 : 0 };
  s.tline = { opacity: r2(con) };
  s.iLab = { opacity: r2(con) };
  const cov = k === 3 ? ease(seg(u, 0.1, 0.2)) : 0;
  s.covG = { opacity: r2(cov) };
  s.cov = { d: almenCurve((t) => almC(almenCover(t)), tc) };
  s.cv8 = { opacity: r2(ease(seg(tc, T, T + 1.5))) };
  s.cv20 = { opacity: r2(ease(seg(tc, c98 - 0.01, c98))) };
  s.cvDot = { cx: r2(almX(tc)), cy: r2(almC(almenCover(tc))), opacity: k === 3 && tc > 0 && tc < c98 ? 1 : 0 };
  // the part, and the note on the drawing
  s.patch = { opacity: r2(cov) };
  s.dents = { d: almenDentPath(almenDentCount(tc)) };
  s.note = { opacity: r2(k === 3 ? ease(seg(u, 0.76, 0.92)) : 0) };
  s.rd = { text: rd };
  return s;
}

// ---------------------------------------------------------------------------------------------------------------------
// 61. A hard-mounted unit is over-tested at its resonance, and force limiting takes that out (verify/random-vibration)
// ---------------------------------------------------------------------------------------------------------------------
// The 4 kg unit of the random-vibration page on its bracket (150 Hz, Q = 10), with the 6.79 Grms profile of that page.
// On a shaker the interface follows the specification at every frequency. In flight the unit sits on a skirt that can
// move: here 10 kg at 150 Hz with Q = 10, for illustration only. At the resonance of the unit the skirt moves less, as
// a vibration absorber does (NASA-HDBK-7004C, 1.3). The flight noise at the base of the skirt is set so that the
// interface peaks at the specification, which envelopes them. The force limit is the semi-empirical one of
// NASA-HDBK-7004C (5.3), S_FF = C²·M0²·S_AA up to f0 and ×(f0/f)² above it, with C² from the simple
// two-degree-of-freedom method of its appendix B for m2/m1 = 0.4. The controller notches the input where the force
// would go above the limit.
export const FLIM = {
  ms: [6400, 6400, 5600, 7400],
  m2: 4, // kg: the unit
  f0: 150, // Hz: the unit on its bracket
  Q: 10,
  m1: 10, // kg: the skirt that carries it in flight, for illustration only
  f1: 150, // Hz
  Q1: 10,
  // the profile of the page as its calculator reads it: +3 dB/oct from 20 Hz, 0.04 g²/Hz from 80 to 500 Hz, −3 dB/oct
  spec: resolveProfile([
    { f: 20, value: 3, kind: 'slope' },
    { f: 80, value: 0.04, kind: 'asd' },
    { f: 500, value: 0.04, kind: 'asd' },
    { f: 2000, value: -3, kind: 'slope' },
  ]).points,
  allow: 2000, // N: the mount allowable of the page
  fs: 1.25, // the factor of safety of the page
  // the charts: log frequency from 50 to 500 Hz; acceleration from 10⁻⁵ to 0.1 g²/Hz; force from 0.1 to 10⁴ N²/Hz
  px: { x0: 360, w: 470, f0: 50, f1: 500 },
  pa: { y0: 58, dec: 25, top: -1, min: 1e-5 },
  pf: { y0: 198, dec: 24, top: 4, min: 0.1 },
  // the drawings: px of motion for 0.04 g²/Hz at the frequency of the cursor, and the largest motion drawn
  amp: 3,
  cap: 14,
  test: { x: 105, unit: 165, base: 252 },
  flight: { x: 265, unit: 165, skirt: 240, base: 296 },
};
type FlC = [number, number];
const flMul = (a: FlC, b: FlC): FlC => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
const flDiv = (a: FlC, b: FlC): FlC => {
  const d = b[0] * b[0] + b[1] * b[1];
  return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d];
};
const flAbs2 = (a: FlC) => a[0] * a[0] + a[1] * a[1];
const flArg = (a: FlC) => Math.atan2(a[1], a[0]);
/** The unit on its bracket: its acceleration over that of the interface, as a complex number. */
export const flimT = (f: number): FlC => {
  const r = f / FLIM.f0;
  return flDiv([1, r / FLIM.Q], [1 - r * r, r / FLIM.Q]);
};
/** In flight: the acceleration of the interface over that of the base of the skirt, with the unit on the skirt. */
export const flimA = (f: number): FlC => {
  const { m1, m2, f1, Q1 } = FLIM;
  const w = 2 * Math.PI * f;
  const w1 = 2 * Math.PI * f1;
  const k1 = m1 * w1 * w1;
  const c1 = (m1 * w1) / Q1;
  const mt = flMul([m2, 0], flimT(f));
  return flDiv([k1, w * c1], [k1 - w * w * (m1 + mt[0]), w * c1 - w * w * mt[1]]);
};
/** C² of the simple two-degree-of-freedom method (NASA-HDBK-7004C, appendix B): the force at the lower coupled mode. */
export const flimC2 = (mr: number, Q: number) => {
  const q = 1 + mr / 2 - Math.sqrt(mr + (mr * mr) / 4); // (ω/ω0)² of the lower coupled mode
  return (1 + q / (Q * Q)) / ((1 - q) ** 2 + q / (Q * Q));
};
type FlFn = (f: number) => number;
export type FlimModel = {
  W: number;
  c2: number;
  fn: { spec: FlFn; acc: FlFn; notched: FlFn; test: FlFn; flight: FlFn; limit: FlFn; lim: FlFn };
  dip: { f: number; db: number };
  modes: number[];
  peakTest: { f: number; F: number };
  peakFlight: { f: number; F: number };
  notch: { f: number; db: number; lo: number; hi: number };
  rms: { test: number; flight: number; lim: number };
  g: { test: number; flight: number; lim: number };
  grms: { spec: number; notched: number; acc: number };
  ms: { test: number; lim: number };
};
let fmCache: FlimModel | null = null;
/** The hard-mounted test, the flight and the force-limited test, from 20 to 2000 Hz on 4000 log steps. */
export const flimModel = (): FlimModel => {
  if (fmCache) return fmCache;
  const { m1, m2, f0, Q, allow, fs } = FLIM;
  const fq = Array.from({ length: 4001 }, (_, i) => 20 * 100 ** (i / 4000));
  const W = 0.04 / Math.max(...fq.map((f) => flAbs2(flimA(f))));
  const c2 = flimC2(m2 / m1, Q);
  const mg2 = (m2 * G0) ** 2;
  const spec = (f: number) => asdAt(FLIM.spec, f);
  const acc = (f: number) => flAbs2(flimA(f)) * W;
  const test = (f: number) => mg2 * trans2(f, f0, Q) * spec(f);
  const flight = (f: number) => mg2 * trans2(f, f0, Q) * acc(f);
  const limit = (f: number) => c2 * mg2 * spec(f) * (f < f0 ? 1 : (f0 / f) ** 2);
  const notched = (f: number) => Math.min(spec(f), limit(f) / (mg2 * trans2(f, f0, Q)));
  const lim = (f: number) => mg2 * trans2(f, f0, Q) * notched(f);
  const area = (g: FlFn) => fq.slice(1).reduce((a, f, i) => a + 0.5 * (g(f) + g(fq[i])) * (f - fq[i]), 0);
  // the frequency where g is largest (or smallest, with sign −1) between lo and hi
  const best = (g: FlFn, lo = 20, hi = 2000, sign = 1) => fq.filter((f) => f >= lo && f <= hi).reduce((b, f) => (sign * g(f) > sign * g(b) ? f : b));
  const fDip = best(acc, 100, 200, -1);
  const fT = best(test);
  const fF = best(flight);
  const depth = (f: number) => spec(f) / notched(f);
  const fN = best(depth);
  const cut = fq.filter((f) => notched(f) < spec(f) * (1 - 1e-9));
  const rms = { test: Math.sqrt(area(test)), flight: Math.sqrt(area(flight)), lim: Math.sqrt(area(lim)) };
  const g = { test: rms.test / (m2 * G0), flight: rms.flight / (m2 * G0), lim: rms.lim / (m2 * G0) };
  fmCache = {
    W,
    c2,
    fn: { spec, acc, notched, test, flight, limit, lim },
    dip: { f: fDip, db: 10 * Math.log10(spec(fDip) / acc(fDip)) },
    modes: [best(acc, 60, 140), best(acc, 160, 300)],
    peakTest: { f: fT, F: test(fT) },
    peakFlight: { f: fF, F: flight(fF) },
    notch: { f: fN, db: 10 * Math.log10(depth(fN)), lo: cut[0], hi: cut[cut.length - 1] },
    rms,
    g,
    grms: { spec: Math.sqrt(area(spec)), notched: Math.sqrt(area(notched)), acc: Math.sqrt(area(acc)) },
    ms: { test: allow / (fs * 3 * rms.test) - 1, lim: allow / (fs * 3 * rms.lim) - 1 },
  };
  return fmCache;
};
const flX = (f: number) => FLIM.px.x0 + (FLIM.px.w * Math.log10(f / FLIM.px.f0)) / Math.log10(FLIM.px.f1 / FLIM.px.f0);
// no clamp at the bottom of a chart: the clip paths of the component cut the curves there
const flYa = (a: number) => FLIM.pa.y0 + FLIM.pa.dec * (FLIM.pa.top - Math.log10(a));
const flYf = (F: number) => FLIM.pf.y0 + FLIM.pf.dec * (FLIM.pf.top - Math.log10(F));
/** The frequency at a fraction of the axis, from 50 to 500 Hz. */
const flF = (x: number) => FLIM.px.f0 * (FLIM.px.f1 / FLIM.px.f0) ** clamp01(x);
export const flimPlot = { X: flX, Ya: flYa, Yf: flYf };
/** A curve of a chart from 50 to 500 Hz, as a path. */
export const flimPath = (g: FlFn, y: (v: number) => number, n = 240) => `M${Array.from({ length: n + 1 }, (_, i) => `${r2(flX(flF(i / n)))},${r2(y(g(flF(i / n))))}`).join(' L')}`;
/** A spring from the height yb up to the height yt, as a zigzag. */
export const flimSpring = (x: number, yb: number, yt: number) => {
  const a = yb - 5;
  const b = yt + 5;
  const z = Array.from({ length: 6 }, (_, i) => `L${r2(x + (i % 2 ? -8 : 8))},${r2(a + ((b - a) * (i + 0.5)) / 6)}`);
  return `M${x},${r2(yb)} L${x},${r2(a)} ${z.join(' ')} L${x},${r2(b)} L${x},${r2(yt)}`;
};
const FLM_TEXT = ['On a shaker, the unit cannot push the base back', 'In flight, the unit pushes the skirt back', 'At the resonance, the test is 13.5 dB over flight', 'Measure the force at the base, and limit it'];
const flNum = (v: number) => (v >= 100 ? v.toFixed(0) : v >= 1 ? v.toFixed(1) : v.toPrecision(2));

export function flimit(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const M = flimModel();
  const { f0, amp, cap, px, test: TS, flight: FS } = FLIM;
  const s: State = { stat: { text: FLM_TEXT[k] } };
  // the cursor sweeps 50 to 500 Hz in steps 1 and 2, comes back to f0 in step 3, and stays there
  const sw = k < 2 ? clamp01((u - 0.06) / 0.8) : 1;
  const x0 = Math.log10(f0 / px.f0) / Math.log10(px.f1 / px.f0);
  const f = k < 2 ? flF(sw) : k === 2 ? flF(lerp(1, x0, ease(seg(u, 0, 0.2)))) : f0;
  const c4 = k < 3 ? 0 : clamp01((u - 0.16) / 0.5);
  s.c1w = { width: r2(k === 0 ? sw * px.w : px.w) };
  s.c2w = { width: r2(k < 1 ? 0 : k === 1 ? sw * px.w : px.w) };
  s.c4w = { width: r2(c4 * px.w) };
  s.lgT = { opacity: r2(k === 0 ? ease(seg(u, 0, 0.08)) : 1) };
  s.lgF = { opacity: r2(k < 1 ? 0 : k === 1 ? ease(seg(u, 0, 0.08)) : 1) };
  s.lgL = { opacity: r2(k < 3 ? 0 : ease(seg(u, 0.1, 0.2))) };
  const { fn } = M;
  const top = k === 1 ? fn.acc : k === 3 ? fn.notched : fn.spec;
  const bot = k === 1 ? fn.flight : k === 3 ? fn.lim : fn.test;
  s.cur = { transform: `translate(${r2(flX(f))} 0)` };
  // a dot goes out where its curve leaves the chart
  const inC = (v: number, min: number) => r2(clamp01(Math.log10(v / min) / 0.15));
  s.cdT = { cx: r2(flX(f)), cy: r2(flYa(top(f))), opacity: inC(top(f), FLIM.pa.min) };
  s.cdB = { cx: r2(flX(f)), cy: r2(flYf(bot(f))), opacity: inC(bot(f), FLIM.pf.min) };
  s.cmp = { opacity: r2(k === 2 ? ease(seg(u, 0.24, 0.4)) : k === 3 ? 1 - ease(seg(u, 0, 0.12)) : 0) };
  s.gaugeF = { opacity: r2(k < 3 ? 0 : ease(seg(u, 0, 0.12))) };
  s.gaugeL = { opacity: r2(k < 3 ? 0 : ease(seg(u, 0, 0.12))) };
  // the two drawings move at the frequency of the cursor, slowed down: px of motion from the PSD at that frequency
  const env = Math.min(1, 10 * u, 10 * (1 - u));
  const ph = 2 * Math.PI * 12 * u;
  const mv = (psd: number) => Math.min(cap, amp * Math.sqrt(psd / 0.04));
  const t2 = flimT(f);
  const a1 = flimA(f);
  const gain = Math.sqrt(flAbs2(t2));
  const input = k === 3 ? lerp(fn.spec(f), fn.notched(f), ease(seg(u, 0.16, 0.66))) : fn.spec(f);
  const tb = mv(input);
  const sk = mv(fn.acc(f));
  const dt = env * tb * Math.sin(ph);
  const du = env * Math.min(cap, tb * gain) * Math.sin(ph + flArg(t2));
  const ds = env * sk * Math.sin(ph + flArg(a1));
  const dv = env * Math.min(cap, sk * gain) * Math.sin(ph + flArg(a1) + flArg(t2));
  s.tTbl = { transform: `translate(0 ${r2(dt)})` };
  s.tUnit = { transform: `translate(0 ${r2(du)})` };
  s.tSpr = { d: flimSpring(TS.x, TS.base + dt, TS.unit + 40 + du) };
  s.fSk = { transform: `translate(0 ${r2(ds)})` };
  s.fUnit = { transform: `translate(0 ${r2(dv)})` };
  s.fSpr1 = { d: flimSpring(FS.x, FS.base, FS.skirt + 16 + ds) };
  s.fSpr2 = { d: flimSpring(FS.x, FS.skirt + ds, FS.unit + 40 + dv) };
  let rd: string;
  if (k === 0) rd = sw < 1 ? `${f.toFixed(0)} Hz · force on the unit ${flNum(fn.test(f))} N²/Hz` : `hard mount: unit ${M.g.test.toFixed(2)} g rms · 3σ force ${(3 * M.rms.test).toFixed(0)} N`;
  else if (k === 1) rd = sw < 1 ? `${f.toFixed(0)} Hz · force on the unit ${flNum(fn.flight(f))} N²/Hz` : `flight: the skirt dips ${M.dip.db.toFixed(0)} dB at ${f0} Hz · unit ${M.g.flight.toFixed(2)} g rms`;
  else if (k === 2) rd = `peak force PSD: ${M.peakTest.F.toFixed(0)} against ${M.peakFlight.F.toFixed(0)} N²/Hz · ×${(M.peakTest.F / M.peakFlight.F).toFixed(0)}`;
  else rd = c4 < 1 ? `force gauges · C² = ${M.c2.toFixed(2)} for m2/m1 = ${FLIM.m2 / FLIM.m1}` : `force limited: ${M.notch.db.toFixed(1)} dB notch · unit ${M.g.lim.toFixed(2)} g rms · 3σ ${(3 * M.rms.lim).toFixed(0)} N`;
  s.rd = { text: rd };
  return s;
}

// ---------------------------------------------------------------------------------------------------------------------
// 62. The stress in a crooked rod grows faster than the load, so the factor goes on the load (verify/margin-policy)
// ---------------------------------------------------------------------------------------------------------------------
// The thrust rod of the hand-calcs page: a ⌀25 × 2.5 mm S355 tube, 600 mm from pin to pin (E = 205 GPa, yield
// 355 MPa). It carries 29 452 N at limit, and the yield factor of safety is 1.10. As on that page, the secant formula
// gives the peak stress, with the crookedness e as the eccentricity of the thrust: σ = P/A·(1 + e·c/r²·sec(kL/2)),
// k = √(P/EI). The middle of the rod is e·sec(kL/2) from the line of the thrust. More bow gives more moment, and more
// moment gives more bow, so the stress grows faster than the load.
const CR_S = section('tube', 25, 2.5) as Section;
export const CROOK = {
  ms: [5200, 6000, 8800, 10400],
  P: 29452, // N: the limit load
  fy: 1.1, // the yield factor of safety
  L: 600, // mm
  E: 205000, // MPa
  Fty: 355, // MPa
  e: [0.6, 1.2, 2.4], // mm: L/1000, L/500 and L/250
  rod: { x0: 50, x1: 330, y: 100, k: 12 }, // px, and px of bow for each mm
  chart: { x0: 430, sx: 6.6, y0: 280, sy: 0.55, top: 400 }, // px for each kN and each MPa, and the top of the chart in MPa
};
/** The peak stress (MPa) in the middle of the rod, for the thrust P (N) and the crookedness e (mm). */
export const crookStress = (P: number, e: number) => secantStress(P, CR_S, CROOK.L, 1, CROOK.E, e);
/** How far (mm) the middle of the rod is from the line of the thrust. */
export const crookBow = (P: number, e: number) => e / Math.cos((CROOK.L / 2) * Math.sqrt(P / (CROOK.E * CR_S.I)));
/** The Euler load (N) of the rod. */
export const crookEuler = () => (Math.PI * Math.PI * CROOK.E * CR_S.I) / (CROOK.L * CROOK.L);
const crLoads = new Map<string, number>();
/** The thrust (N) that puts the peak stress at sig (MPa). */
export const crookLoadAt = (e: number, sig = CROOK.Fty) => {
  const key = `${e}|${sig}`;
  const hit = crLoads.get(key);
  if (hit !== undefined) return hit;
  const P = secantLoadAt(CR_S, CROOK.L, 1, CROOK.E, e, sig);
  crLoads.set(key, P);
  return P;
};
/** The margin of safety on the load: the thrust at first yield over the factored limit load, less 1. */
export const crookMS = (e: number) => crookLoadAt(e) / (CROOK.fy * CROOK.P) - 1;
/** The margin with the factor on the stress at the limit load. It is correct only if the stress is linear in the load. */
export const crookStressMS = (e: number) => CROOK.Fty / (CROOK.fy * crookStress(CROOK.P, e)) - 1;
const crX = (P: number) => CROOK.chart.x0 + (CROOK.chart.sx * P) / 1000;
const crY = (sig: number) => CROOK.chart.y0 - CROOK.chart.sy * sig;
export const crookPlot = { X: crX, Y: crY };
/** The peak stress against the thrust for the crookedness e, from 0 to P1 (N), and no higher than the top of the chart. */
export const crookCurve = (e: number, P1: number) => {
  const end = Math.max(0, Math.min(P1, crookLoadAt(e, CROOK.chart.top)));
  const n = Math.max(2, Math.ceil(end / 400));
  const pts = Array.from({ length: n + 1 }, (_, i) => `${r2(crX((end * i) / n))},${r2(crY(crookStress((end * i) / n, e)))}`);
  return `M${pts.join(' L')}`;
};
/** The rod, with its middle b px from the line of the thrust: a parabola through the two pins. */
export const crookRod = (b: number) => {
  const { x0, x1, y } = CROOK.rod;
  return `M${x0},${y} Q${r2((x0 + x1) / 2)},${r2(y + 2 * b)} ${x1},${y}`;
};
/** A margin of safety with its sign, to two decimals. */
export const crookSigned = (v: number) => `${v < 0 ? '−' : '+'}${Math.abs(v).toFixed(2)}`;
const crKN = (P: number) => (P / 1000).toFixed(1);
const CR_TEXT = [
  'Load the crooked rod to its limit load',
  `Multiply the stress by the factor: MS ${crookSigned(crookStressMS(CROOK.e[0]))}`,
  `Multiply the load instead: MS ${crookSigned(crookMS(CROOK.e[0]))}`,
  'The margin depends on how straight the rod is',
];

export function crook(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const { P, fy, Fty, e: es, rod, chart } = CROOK;
  const Pf = fy * P;
  const Py = crookLoadAt(es[0]);
  const top = (e: number) => crookLoadAt(e, chart.top);
  const sA = crookStress(P, es[0]);
  const s: State = { stat: { text: CR_TEXT[k] } };
  let load = P; // N: the thrust on the rod
  let e = es[0]; // mm
  let c0 = P; // N: how far the curve for L/1000 is drawn
  let ptA = 1;
  let linLen = 0;
  let late = 1; // the marks of steps 1 to 3, which go in step 4
  let ptB = 0;
  let brS = 0;
  let brL = 0;
  let ptD = 0;
  let fl = 0;
  let c1 = 0;
  let c2 = 0;
  const rows = [0, 0, 0];
  let sect = 1;
  let note = 0;
  let rd: string;
  if (k === 0) {
    load = P * ease(seg(u, 0.08, 0.8));
    c0 = load;
    ptA = ease(seg(u, 0.8, 0.92));
    rd = ptA > 0 ? `limit load ${crKN(P)} kN · peak stress ${sA.toFixed(1)} MPa` : `${crKN(load)} kN · peak stress ${crookStress(load, e).toFixed(0)} MPa`;
  } else if (k === 1) {
    linLen = ease(seg(u, 0.05, 0.4));
    ptB = ease(seg(u, 0.4, 0.52));
    brS = ease(seg(u, 0.6, 0.76));
    const sB = fy * sA;
    rd = ptB > 0 ? `${fy.toFixed(2)} × ${sA.toFixed(1)} = ${sB.toFixed(1)} MPa · ${Fty}/${sB.toFixed(1)} − 1 = ${crookSigned(Fty / sB - 1)}` : 'dashed: the stress in proportion to the load';
  } else if (k === 2) {
    linLen = 1;
    ptB = 1;
    brS = 1;
    const a = ease(seg(u, 0.04, 0.2));
    const b = ease(seg(u, 0.34, 0.72));
    load = b > 0 ? lerp(Pf, Py, b) : lerp(P, Pf, a);
    c0 = u < 0.86 ? load : lerp(Py, top(es[0]), ease(seg(u, 0.86, 0.97)));
    ptD = ease(seg(u, 0.72, 0.8));
    brL = ease(seg(u, 0.76, 0.88));
    const sF = crookStress(Pf, e);
    if (b >= 1) rd = `first yield at ${crKN(Py)} kN · ${crKN(Py)}/${crKN(Pf)} − 1 = ${crookSigned(crookMS(e))}`;
    else if (b > 0 || a < 1) rd = `${crKN(load)} kN · peak stress ${crookStress(load, e).toFixed(0)} MPa`;
    else rd = `${crKN(Pf)} kN: ${sF.toFixed(1)} MPa · ${Fty}/${sF.toFixed(1)} − 1 = ${crookSigned(Fty / sF - 1)}`;
  } else {
    load = Pf;
    c0 = top(es[0]);
    linLen = 1;
    late = 1 - ease(seg(u, 0, 0.08));
    ptB = late;
    brS = late;
    brL = late;
    ptD = 1;
    fl = ease(seg(u, 0.04, 0.12));
    rows[0] = ease(seg(u, 0.06, 0.14));
    // the rod gets less straight, L/500 and then L/250, and goes back to L/1000 with the note on the drawing
    const g1 = ease(seg(u, 0.14, 0.28));
    const g2 = ease(seg(u, 0.42, 0.56));
    const g3 = ease(seg(u, 0.78, 0.88));
    e = g3 > 0 ? lerp(es[2], es[0], g3) : g2 > 0 ? lerp(es[1], es[2], g2) : lerp(es[0], es[1], g1);
    c1 = seg(u, 0.14, 0.34);
    c2 = seg(u, 0.42, 0.62);
    rows[1] = ease(seg(u, 0.34, 0.4));
    rows[2] = ease(seg(u, 0.62, 0.68));
    sect = 1 - ease(seg(u, 0.7, 0.78));
    note = ease(seg(u, 0.78, 0.9));
    const row = (i: number) => `L/${Math.round(CROOK.L / es[i])} (${es[i]} mm): first yield at ${crKN(crookLoadAt(es[i]))} kN · MS ${crookSigned(crookMS(es[i]))}`;
    const moving = (g1 > 0 && g1 < 1) || (g2 > 0 && g2 < 1) || (g3 > 0 && g3 < 1);
    if (moving) rd = `${e.toFixed(2)} mm out of straight · ${crookStress(load, e).toFixed(0)} MPa at ${crKN(load)} kN`;
    else if (g3 >= 1) rd = `straightness ⌀${es[0]} on the drawing · MS ${crookSigned(crookMS(es[0]))}`;
    else rd = row(g2 >= 1 ? 2 : g1 >= 1 ? 1 : 0);
  }
  // the rod
  const sig = crookStress(load, e);
  const bow = crookBow(load, e);
  const bp = bow * rod.k;
  s.rod = { d: crookRod(bp) };
  s.dim = { y2: r2(rod.y + bp) };
  s.dimT = { y: r2(rod.y + bp + 22), text: `bow ${bow.toFixed(2)} mm` };
  s.pk = { cy: r2(rod.y + bp - 3.5) };
  const yl = ease(seg(sig, Fty - 6, Fty));
  s.yld = { cy: r2(rod.y + bp - 3.5), opacity: r2(yl) };
  s.yldT = { y: r2(rod.y + bp - 9), opacity: r2(yl) };
  s.pT = { text: `P = ${crKN(load)} kN` };
  s.sect = { opacity: r2(sect) };
  s.note = { opacity: r2(note) };
  // the chart
  s.cur = { cx: r2(crX(load)), cy: r2(crY(Math.min(sig, chart.top))) };
  s.c0 = { d: crookCurve(es[0], c0), opacity: c0 > 0 ? 1 : 0 };
  s.c1 = { d: crookCurve(es[1], c1 * top(es[1])), opacity: c1 > 0 ? 1 : 0 };
  s.c2 = { d: crookCurve(es[2], c2 * top(es[2])), opacity: c2 > 0 ? 1 : 0 };
  const Pl = (chart.top / sA) * P * linLen; // N: the end of the dashed line
  s.lin = { x2: r2(crX(Pl)), y2: r2(crY((sA * Pl) / P)), opacity: r2(linLen > 0 ? late : 0) };
  s.ptA = { opacity: r2(ptA) };
  s.ptAT = { opacity: r2(Math.min(ptA, late)) };
  s.ptB = { opacity: r2(ptB) };
  s.brS = { opacity: r2(brS) };
  s.brL = { opacity: r2(brL) };
  s.ptD = { opacity: r2(ptD) };
  s.fl = { opacity: r2(fl) };
  rows.forEach((v, i) => (s[`row${i}`] = { opacity: r2(v) }));
  s.rd = { text: rd };
  return s;
}

// ---------------------------------------------------------------------------------------------------------------------
// 63. A pressed-in bush cracks a 7075-T651 lug in damp air, with no load (materials/specification)
// ---------------------------------------------------------------------------------------------------------------------
// A lug machined from thick 7075-T651 plate, with its bore across the plate, so that at 3 and 9 o'clock the hoop
// stress of the fit acts through the thickness: the short-transverse (ST) direction. A steel bush (⌀20 × ⌀14) goes into
// the ⌀20 bore with an H7/s6 fit, 0.014 to 0.048 mm of interference. The thick-cylinder (Lamé) equations, with the lug
// taken as a ring of 40 mm OD, give the hoop stress at the bore. The test points are the short-transverse C-rings of
// Helfrich (Kaiser Aluminum for NASA MSFC, 1967): 3.5 % NaCl by alternate immersion for 90 days, nine rings at each
// stress. The three 7075-T7351 rings that cracked at 50 ksi were found only with a microscope after the test.
export const SCC = {
  ms: [6000, 6200, 7800, 9000],
  fit: [0.014, 0.048], // mm: the interference of ⌀20 H7/s6
  R: 10, // mm: the bore of the lug
  Ro: 20, // mm: the outside of the lug, as a ring
  Ri: 7, // mm: the bore of the bush
  Eal: 71700, // MPa
  nuAl: 0.33,
  Est: 200000, // MPa
  nuSt: 0.29,
  ksi: 6.894757, // MPa
  t651: [[50, 9], [40, 9], [30, 9], [20, 9], [15, 9], [10, 9], [5, 0]] as [number, number][], // ksi, and the rings of 9 that cracked
  t7351: [[50, 3], [45, 0], [40, 0], [35, 0], [30, 0]] as [number, number][],
  lug: { cx: 215, cy: 150, k: 3.2 }, // px, and px for each mm
  chart: { x0: 480, x1: 830, y0: 280, sy: 0.6, top: 360, a: 600, b: 740 }, // px, px for each MPa, and the two columns
};
/** The fit pressure and the hoop stress at the bore of the lug (MPa), for a diametral interference d (mm). */
export const sccFit = (d: number) => {
  const { R, Ro, Ri, Eal, nuAl, Est, nuSt } = SCC;
  const ao = (Ro * Ro + R * R) / (Ro * Ro - R * R);
  const ai = (R * R + Ri * Ri) / (R * R - Ri * Ri);
  const p = d / 2 / (R * ((ao + nuAl) / Eal + (ai - nuSt) / Est));
  return { p, hoop: p * ao };
};
/** The hoop stress at the radius r (mm), as a fraction of the stress at the bore. */
export const sccHoopRatio = (r: number) => (1 + (SCC.Ro * SCC.Ro) / (r * r)) / (1 + (SCC.Ro * SCC.Ro) / (SCC.R * SCC.R));
const sccY = (mpa: number) => SCC.chart.y0 - SCC.chart.sy * mpa;
export const sccPlot = { Y: sccY };
// the cracks, in px from the bore along the grain boundary: at 3 o'clock through to the edge, at 9 o'clock into the lug
const SC_CRACK: [number, number][][] = [
  [[0, 0], [5, 0], [6, 1.6], [12, 1.6], [13, 0.2], [19, 0.2], [20, -1.4], [26, -1.4], [27, 0], [32, 0]],
  [[0, 0], [-6, 0], [-7, -1.5], [-13, -1.5], [-14, 0.3], [-20, 0.3]],
];
/** The two cracks, grown to the fraction f of their length, as one path. */
export const sccCrack = (f: number) => {
  const { cx, cy, k } = SCC.lug;
  return SC_CRACK.map((pts, j) => {
    const x0 = cx + (j === 0 ? 1 : -1) * SCC.R * k;
    const end = Math.abs(pts[pts.length - 1][0]) * clamp01(f);
    const out: string[] = [];
    for (let i = 0; i < pts.length; i++) {
      const [x, y] = pts[i];
      if (Math.abs(x) <= end) {
        out.push(`${r2(x0 + x)},${r2(cy + y)}`);
        continue;
      }
      const [xp, yp] = pts[i - 1];
      const t = (end - Math.abs(xp)) / (Math.abs(x) - Math.abs(xp));
      out.push(`${r2(x0 + xp + (x - xp) * t)},${r2(cy + yp + (y - yp) * t)}`);
      break;
    }
    return `M${out.join(' L')}`;
  }).join(' ');
};
const SC_TEXT = ['Press a steel bush into a 7075-T651 lug', 'Damp air and no load: a crack grows', 'The test data: the fit stress is enough', 'Use 7075-T7351, and say so on the drawing'];

export function scc(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const { fit, t651, t7351, ksi } = SCC;
  const lo = sccFit(fit[0]).hoop;
  const hi = sccFit(fit[1]).hoop;
  const s: State = { stat: { text: SC_TEXT[k] } };
  let bush = 1;
  let halo = 1;
  let band = 1;
  let crack = 0;
  let crackOp = 1;
  let damp = 0;
  let a = 0; // the T651 points shown, 0 to 7
  let b = 0; // the T7351 points shown, 0 to 5
  let colB = 0;
  let mat = 0; // 0: T651, 1: T7351. The old label goes out before the new one comes in, so that they do not overlap.
  let note = 0;
  let rd: string;
  const pt = (temper: string, q: [number, number]) => `${temper} at ${(q[0] * ksi).toFixed(0)} MPa: ${q[1] === 0 ? 'none' : q[1]} of 9 cracked`;
  if (k === 0) {
    bush = ease(seg(u, 0.05, 0.3));
    halo = ease(seg(u, 0.35, 0.6));
    band = ease(seg(u, 0.62, 0.8));
    rd = halo > 0 ? `hoop stress at the bore: ${lo.toFixed(0)} to ${hi.toFixed(0)} MPa, in ST` : `⌀20 H7/s6: ${fit[0]} to ${fit[1]} mm of interference`;
  } else if (k === 1) {
    damp = ease(seg(u, 0.02, 0.14));
    crack = ease(seg(u, 0.18, 0.9));
    rd = crack >= 1 ? 'no load: the crack has gone through the lug' : 'no load · the crack grows along the grain boundaries';
  } else if (k === 2) {
    damp = 1;
    crack = 1;
    a = t651.length * seg(u, 0.06, 0.8);
    const i = Math.min(t651.length - 1, Math.floor(a));
    rd = u >= 0.86 ? `T651: 9 of 9 cracked at ${(t651[5][0] * ksi).toFixed(0)} MPa, none at ${(t651[6][0] * ksi).toFixed(0)} MPa` : a > 0 ? pt('T651', t651[i]) : 'C-rings of 7075-T651, stressed in ST';
  } else {
    damp = 1 - ease(seg(u, 0.52, 0.62));
    crack = 1;
    crackOp = 1 - ease(seg(u, 0.52, 0.62));
    a = t651.length;
    colB = ease(seg(u, 0, 0.08));
    b = t7351.length * seg(u, 0.06, 0.46);
    mat = seg(u, 0.52, 0.62);
    note = ease(seg(u, 0.7, 0.86));
    const i = Math.min(t7351.length - 1, Math.floor(b));
    const lo7 = t7351[t7351.length - 1][0] * ksi;
    const hi7 = t7351[1][0] * ksi;
    rd = b >= t7351.length ? `T7351: none of 9 cracked at ${lo7.toFixed(0)} to ${hi7.toFixed(0)} MPa` : b > 0 ? pt('T7351', t7351[i]) : 'C-rings of 7075-T7351, in the same test';
  }
  s.bush = { opacity: r2(bush) };
  s.halo = { opacity: r2(halo) };
  s.hoop = { opacity: r2(halo) };
  s.band = { opacity: r2(band) };
  s.crack = { d: sccCrack(crack), opacity: r2(crack > 0 ? crackOp : 0) };
  s.damp = { opacity: r2(damp) };
  t651.forEach((_, i) => (s[`pa${i}`] = { opacity: r2(ease(seg(a, i, i + 0.6))) }));
  t7351.forEach((_, i) => (s[`pb${i}`] = { opacity: r2(ease(seg(b, i, i + 0.6))) }));
  s.colB = { opacity: r2(colB) };
  s.mat0 = { opacity: r2(1 - ease(clamp01(2 * mat))) };
  s.mat1 = { opacity: r2(ease(clamp01(2 * mat - 1))) };
  s.note = { opacity: r2(note) };
  s.rd = { text: rd };
  return s;
}

// ---------------------------------------------------------------------------------------------------------------------
// 64. A shrink-fitted ring that is not hot enough grips before it is home (drawing/fits-and-limits)
// ---------------------------------------------------------------------------------------------------------------------
// The aluminium skirt ring of the differential-expansion page (⌀310 bore, 330 OD, 30 mm long) on the steel attach ring
// (⌀310 seat, 290 bore), with an H7/s6 fit: up to 0.202 mm of interference. The ring is heated and pushed on at
// 6 mm/s. Two lumps, the ring and the seat of the steel ring, each at one temperature. On the length that is on the
// seat, the heat crosses the air gap g with a conductance of k_air/g + 2 W/m²K, and the ring also loses 10 W/m²K to
// the air. The radial gap is (D·(α_Al·ΔT_ring − α_St·ΔT_steel) − 0.202 mm)/2, and the ring grips when it gets to zero.
// The model and its times are for illustration only.
export const HOTFIT = {
  ms: [6000, 7400, 9600, 7000],
  D: 310, // mm
  len: 30, // mm: the length of the ring
  od: 330, // mm: the outside of the ring
  id: 290, // mm: the bore of the steel ring
  aAl: 23.4e-6, // 1/K
  aSt: 12.3e-6, // 1/K
  dMax: 0.202, // mm: the interference at the tight end of ⌀310 H7/s6
  heat: [35, 75], // K above the steel ring
  v: 4, // mm/s: the push, by hand
  rough: 0.004, // mm: the roughness of the two faces, as more air in the gap. It keeps the conductance finite when the gap closes
  // px: the start of the seat, the leading face of the ring before the push, the seat line, px for each mm of the
  // parts, px for each µm of the gap, and the wall of the ring
  draw: { seat: 180, start: 170, y: 142, k: 5, g: 0.2, h: 50 },
  chart: { x0: 480, sx: 5, y0: 270, sy: 1.1 }, // px for each s and each µm
};
export type HotRun = { g0: number; tGrip: number; xGrip: number; t: number[]; g: number[]; x: number[]; ta: number[]; ts: number[] };
const hfRuns = new Map<string, HotRun>();
/**
 * Heats the ring dT above the steel ring and pushes it on at v (mm/s). Every 0.05 s until the ring grips: the radial
 * gap (µm), the length on the seat (mm), and the two temperatures (K above the room).
 */
export const hotfitRun = (dT: number, v = HOTFIT.v): HotRun => {
  const key = `${dT}|${v}`;
  const hit = hfRuns.get(key);
  if (hit) return hit;
  const { D, len, od, id, aAl, aSt, dMax, rough } = HOTFIT;
  const m = 1e-3; // m for each mm
  const cAl = 2810 * 960 * (Math.PI / 4) * (od * od - D * D) * len * m * m * m; // J/K
  const cSt = 7850 * 460 * (Math.PI / 4) * (D * D - id * id) * len * m * m * m;
  const area = Math.PI * D * len * m * m; // m²: the bore of the ring
  const air = (Math.PI * od * len + (Math.PI / 2) * (od * od - D * D)) * m * m; // m²: the ring in the air
  const gap = (ta: number, ts: number) => (D * (aAl * ta - aSt * ts) - dMax) / 2; // mm
  const dt = 0.002;
  let ta = dT;
  let ts = 0;
  let x = 0;
  let t = 0;
  const r: HotRun = { g0: 1000 * gap(ta, ts), tGrip: 0, xGrip: 0, t: [], g: [], x: [], ta: [], ts: [] };
  for (let i = 0; ; i++) {
    const g = gap(ta, ts);
    if (i % 25 === 0 || g <= 0) {
      r.t.push(t);
      r.g.push(1000 * Math.max(g, 0));
      r.x.push(x);
      r.ta.push(ta);
      r.ts.push(ts);
    }
    if (g <= 0 || t > 300) break;
    const q = (0.027 / ((g + rough) * m) + 2) * area * Math.min(1, x / len) * (ta - ts); // W: through the air in the gap
    ta -= ((q + 10 * air * ta) * dt) / cAl;
    ts += (q * dt) / cSt;
    x = Math.min(len, x + v * dt);
    t += dt;
  }
  r.tGrip = t;
  r.xGrip = x;
  hfRuns.set(key, r);
  return r;
};
/** A run at the time t (s), between its samples. After the grip, the ring stays where it is. */
export const hotfitAt = (r: HotRun, t: number) => {
  const n = r.t.length;
  const j = Math.max(0, Math.min(n - 2, Math.floor(t / 0.05)));
  const f = clamp01((t - r.t[j]) / (r.t[j + 1] - r.t[j]));
  const at = (a: number[]) => (t >= r.tGrip ? a[n - 1] : lerp(a[j], a[j + 1], f));
  return { g: at(r.g), x: at(r.x), ta: at(r.ta), ts: at(r.ts) };
};
const hfX = (t: number) => HOTFIT.chart.x0 + HOTFIT.chart.sx * t;
const hfY = (g: number) => HOTFIT.chart.y0 - HOTFIT.chart.sy * g;
export const hotfitPlot = { X: hfX, Y: hfY };
/** The radial gap of a run against the time, from 0 to t1 s, as a path. */
export const hotfitCurve = (r: HotRun, t1: number) => {
  const end = Math.max(0, Math.min(t1, r.tGrip));
  const n = Math.max(2, Math.ceil(end / 0.25));
  const pts = Array.from({ length: n + 1 }, (_, i) => `${r2(hfX((end * i) / n))},${r2(hfY(hotfitAt(r, (end * i) / n).g))}`);
  return `M${pts.join(' L')}`;
};
/** The radial gap (µm) of a ring dT above a cold steel ring. Below zero, the bore is too small. */
export const hotfitGap = (dT: number) => (1000 * (HOTFIT.D * HOTFIT.aAl * dT - HOTFIT.dMax)) / 2;
const HF_TEXT = ['Heat the ring 35 K above the steel ring', 'Push it on: it grips before it is home', 'Heat it 75 K: a minute before it grips', 'Give the temperature and the method'];
const hfGapText = (g: number) => (g >= 0 ? `gap ${g.toFixed(0)} µm a side` : `${(-g).toFixed(0)} µm too small a side`);

export function hotfit(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const { heat, draw, len, D, aAl } = HOTFIT;
  const r35 = hotfitRun(heat[0]);
  const r75 = hotfitRun(heat[1]);
  const tHome = len / HOTFIT.v;
  const s: State = { stat: { text: HF_TEXT[k] } };
  let ta = 0; // K: the ring
  let ts = 0; // K: the steel ring
  let g = 0; // µm: the radial gap
  let x = 0; // mm: the ring on the seat
  let face = draw.start; // px: the leading face of the ring
  let ringOp = 1;
  let t35 = 0; // s: how far the curves are drawn
  let t75 = 0;
  let grip = 0;
  let short = 0;
  let g35 = 0;
  let g75 = 0;
  let lb35 = 0;
  let lb75 = 0;
  let note = 0;
  let rd: string;
  if (k === 0) {
    ta = heat[0] * ease(seg(u, 0.1, 0.75));
    g = hotfitGap(ta);
    rd = u >= 0.75 ? `+${heat[0]} K: the bore grows ${(D * aAl * heat[0]).toFixed(3)} mm · ${hfGapText(g)}` : `ring +${ta.toFixed(0)} K · ${hfGapText(g)}`;
  } else if (k === 1) {
    t35 = r35.tGrip * seg(u, 0.1, 0.74);
    const st = hotfitAt(r35, t35);
    ta = st.ta;
    ts = st.ts;
    g = st.g;
    x = st.x;
    face = lerp(draw.start, draw.seat, ease(seg(u, 0.02, 0.1))) + x * draw.k;
    grip = t35 >= r35.tGrip ? 1 : 0;
    g35 = ease(seg(u, 0.74, 0.8));
    lb35 = ease(seg(u, 0.1, 0.16));
    short = ease(seg(u, 0.8, 0.9));
    rd = grip ? `gripped at ${r35.tGrip.toFixed(1)} s, ${r35.xGrip.toFixed(1)} of ${len} mm on: ${(len - r35.xGrip).toFixed(1)} mm short` : t35 > 0 ? `${t35.toFixed(1)} s · ${x.toFixed(1)} mm on · gap ${g.toFixed(0)} µm` : `+${heat[0]} K · ${hfGapText(g)}`;
  } else if (k === 2) {
    t35 = r35.tGrip;
    g35 = 1;
    lb35 = 1;
    if (u < 0.05) {
      // the ring that gripped short goes
      const st = hotfitAt(r35, r35.tGrip);
      ta = st.ta;
      ts = st.ts;
      x = st.x;
      face = draw.seat + x * draw.k;
      ringOp = 1 - ease(seg(u, 0, 0.05));
      grip = 1;
      short = ringOp;
      rd = 'the next ring';
    } else if (u < 0.3) {
      // a new ring at room temperature, heated to 75 K and brought to the seat
      ringOp = ease(seg(u, 0.05, 0.1));
      ta = heat[1] * ease(seg(u, 0.1, 0.26));
      g = hotfitGap(ta);
      face = lerp(draw.start, draw.seat, ease(seg(u, 0.27, 0.3)));
      rd = `the next ring +${ta.toFixed(0)} K · ${hfGapText(g)}`;
    } else {
      t75 = u < 0.48 ? tHome * seg(u, 0.3, 0.48) : lerp(tHome, r75.tGrip, seg(u, 0.48, 0.9));
      const st = hotfitAt(r75, t75);
      ta = st.ta;
      ts = st.ts;
      g = st.g;
      x = st.x;
      face = draw.seat + x * draw.k;
      grip = t75 >= r75.tGrip ? 1 : 0;
      lb75 = ease(seg(u, 0.3, 0.36));
      g75 = ease(seg(u, 0.9, 0.96));
      if (grip) rd = `home at ${tHome.toFixed(1)} s · grips at ${r75.tGrip.toFixed(1)} s`;
      else if (x >= len) rd = `home · ${t75.toFixed(0)} s · gap ${g.toFixed(0)} µm`;
      else rd = `${t75.toFixed(1)} s · ${x.toFixed(1)} mm on · gap ${g.toFixed(0)} µm`;
    }
  } else {
    t35 = r35.tGrip;
    t75 = r75.tGrip;
    g35 = 1;
    g75 = 1;
    lb35 = 1;
    lb75 = 1;
    const st = hotfitAt(r75, r75.tGrip);
    ta = st.ta;
    ts = st.ts;
    x = st.x;
    face = draw.seat + x * draw.k;
    grip = 1;
    note = ease(seg(u, 0.1, 0.3));
    rd = `${heat[0]} K: grips at ${r35.tGrip.toFixed(1)} s · ${heat[1]} K: grips at ${r75.tGrip.toFixed(0)} s`;
  }
  const gp = g * draw.g; // px
  s.ring = { transform: `translate(${r2(face - len * draw.k)} ${r2(draw.y - gp - draw.h)})`, opacity: r2(ringOp) };
  s.ringHot = { opacity: r2(0.6 * clamp01(ta / heat[1])) };
  s.ringT = { text: `aluminium ring +${ta.toFixed(0)} K` };
  s.gapT = { text: grip ? 'gripped: no gap' : g >= 0 ? hfGapText(g) : `${(-g).toFixed(0)} µm too small` };
  s.steelHot = { opacity: r2(0.6 * clamp01(ts / heat[1])) };
  s.grip = { x2: r2(Math.max(draw.seat, face)), opacity: r2(grip * ringOp) };
  s.short = { opacity: r2(short) };
  s.c35 = { d: hotfitCurve(r35, t35), opacity: t35 > 0 ? 1 : 0 };
  s.c75 = { d: hotfitCurve(r75, t75), opacity: t75 > 0 ? 1 : 0 };
  s.g35 = { opacity: r2(g35) };
  s.g75 = { opacity: r2(g75) };
  s.lb35 = { opacity: r2(lb35) };
  s.lb75 = { opacity: r2(lb75) };
  s.note = { opacity: r2(note) };
  s.rd = { text: rd };
  return s;
}

// ---------------------------------------------------------------------------------------------------------------------
// FlangePry (prying). One M10 bolt of the aft closure on the bolted-joints page, on a 30 mm strip of steel flange (one
// bolt pitch). The case wall pulls the flange at x = 0 with the load T for each bolt, and keeps the flange square to it
// (slope zero there). The bolt is b = 15 mm from the wall, and the edge is a = 12 mm further out. The flange is an Euler
// beam on springs that push but do not pull: the clamped material, with the km of the page spread along the face. The
// closure is taken as rigid. The bolt is a spring of the kb of the page, tightened to the minimum preload of the page.
// With a rigid flange the model gives the concentric result of the page: Φ = 0.147, and the face opens at 32.1 kN. The
// two flanges are for illustration only.
export const FLANGE = {
  ms: [7000, 8000, 8500, 8500],
  b: 15, // mm: wall to bolt
  a: 12, // mm: bolt to edge
  w: 30, // mm: the strip, one bolt pitch
  E: 200000, // MPa: steel
  kb: 362000, // N/mm: the bolt (the page)
  km: 2097000, // N/mm: the clamped parts (the page)
  phi: 0.147, // the concentric load factor of the page
  Fp: 27400, // N: the minimum preload of the page
  t: [8, 24], // mm: the thin and the thick flange
  meop: 17.7, // kN for each bolt at MEOP
  sep: 21.2, // kN: 1.2 × MEOP, the separation load of the page
  ult: 25.4, // kN: the factored ultimate load of the page
  n: 54, // beam elements of 0.5 mm
  // px: the inner face of the wall, the face of the closure, px for each mm, the deflections drawn mag times larger,
  // and the wall
  draw: { x0: 120, yc: 250, s: 6, mag: 50, wall: 18 },
  chart: { x0: 496, sx: 10, y0: 312, sy: 17, b0: 26 }, // px for each kN; the bolt-load axis starts at b0 kN
};
/** Solves a banded system in place (half-bandwidth m, each row stored as 2m + 1 values), with no pivoting. */
const bandSolve = (A: Float64Array, F: Float64Array, N: number, m: number) => {
  const W = 2 * m + 1;
  for (let c = 0; c < N; c++) {
    const piv = A[c * W + m];
    const last = Math.min(N - 1, c + m);
    for (let r = c + 1; r <= last; r++) {
      const f = A[r * W + c - r + m] / piv;
      if (f === 0) continue;
      for (let k = c; k <= last; k++) A[r * W + k - r + m] -= f * A[c * W + k - c + m];
      F[r] -= f * F[c];
    }
  }
  const x = new Float64Array(N);
  for (let r = N - 1; r >= 0; r--) {
    let s = F[r];
    const last = Math.min(N - 1, r + m);
    for (let k = r + 1; k <= last; k++) s -= A[r * W + k - r + m] * x[k];
    x[r] = s / A[r * W + m];
  }
  return x;
};
export type PryAt = {
  T: number; // N: the load from the wall
  B: number; // N: the bolt load
  Q: number; // N: all the contact force on the face (B − T)
  v: number[]; // mm: the lift of the face at each node; below zero, the face presses into the clamped material
  p: number[]; // N/mm: the contact pressure at each node
  open: number; // mm: the length of the face that is open from the wall
};
type FlangeModel = { t: number; h: number; j: number; at: (T: number) => PryAt };
const flangeModels = new Map<number, FlangeModel>();
/** The flange of thickness t (mm), with the bolt tightened to the minimum preload. at(T) gives the state at T newtons. */
export const flangeModel = (t: number): FlangeModel => {
  const hit = flangeModels.get(t);
  if (hit) return hit;
  const { a, b, w, E, kb, km, Fp, n } = FLANGE;
  const L = a + b;
  const h = L / n;
  const j = Math.round(b / h);
  const N = 2 * (n + 1); // the lift and the slope at each node
  const m = 3;
  const W = 2 * m + 1;
  const kf = km / L; // N/mm for each mm of face
  const c = (E * w * t ** 3) / 12 / h ** 3;
  const ke = [
    [12, 6 * h, -12, 6 * h],
    [6 * h, 4 * h * h, -6 * h, 2 * h * h],
    [-12, -6 * h, 12, -6 * h],
    [6 * h, 2 * h * h, -6 * h, 4 * h * h],
  ];
  const base = new Float64Array(N * W);
  for (let e = 0; e < n; e++) for (let r = 0; r < 4; r++) for (let q = 0; q < 4; q++) base[(2 * e + r) * W + q - r + m] += c * ke[r][q];
  base[2 * j * W + m] += kb;
  const trib = (i: number) => (i === 0 || i === n ? h / 2 : h);
  const solve = (T: number, dp: number, act: boolean[]) => {
    const A = base.slice();
    const F = new Float64Array(N);
    for (let i = 0; i <= n; i++) if (act[i]) A[2 * i * W + m] += kf * trib(i);
    F[0] = T;
    F[2 * j] = -kb * dp;
    for (let d = -m; d <= m; d++) {
      const q = 1 + d;
      if (q < 0 || q >= N) continue;
      A[W + d + m] = 0; // row 1
      A[q * W + 1 - q + m] = 0; // column 1
    }
    A[W + m] = 1; // the slope at the wall is zero
    return bandSolve(A, F, N, m);
  };
  // the springs that pull let go, and the face that goes into the closure touches; again until nothing changes
  const contact = (T: number, dp: number) => {
    const act = new Array<boolean>(n + 1).fill(true);
    let u = solve(T, dp, act);
    for (let it = 0; it < 80; it++) {
      let changed = false;
      for (let i = 0; i <= n; i++) {
        const v = u[2 * i];
        if (act[i] && v > 1e-12) {
          act[i] = false;
          changed = true;
        } else if (!act[i] && v < -1e-12) {
          act[i] = true;
          changed = true;
        }
      }
      if (!changed) break;
      u = solve(T, dp, act);
    }
    return { u, act };
  };
  const dp = Fp / (kb * (contact(0, 1).u[2 * j] + 1)); // mm: the stretch in the bolt that gives the preload
  const at = (T: number): PryAt => {
    const { u, act } = contact(T, dp);
    const v = Array.from({ length: n + 1 }, (_, i) => u[2 * i]);
    const p = v.map((x, i) => (act[i] ? -kf * x : 0));
    const first = act.indexOf(true);
    const B = kb * (u[2 * j] + dp);
    return { T, B, Q: B - T, v, p, open: first < 0 ? L : first * h };
  };
  const model = { t, h, j, at };
  flangeModels.set(t, model);
  return model;
};
export type FlangeRun = { T: number[]; B: number[]; heel: number; past: number };
const flangeRuns = new Map<number, FlangeRun>();
/**
 * The bolt load (kN) against the load T (kN), every 0.2 kN from 0 to 26 kN. Also the loads (kN) at which the face opens
 * at the wall (heel) and at which the gap gets past the bolt (past).
 */
export const flangeRun = (t: number): FlangeRun => {
  const hit = flangeRuns.get(t);
  if (hit) return hit;
  const mdl = flangeModel(t);
  const T: number[] = [];
  const B: number[] = [];
  for (let i = 0; i <= 130; i++) {
    T.push(i / 5);
    B.push(mdl.at(i * 200).B / 1000);
  }
  const find = (test: (s: PryAt) => boolean) => {
    let lo = 0;
    let hi = 60000; // N
    if (!test(mdl.at(hi))) return Infinity;
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2;
      if (test(mdl.at(mid))) hi = mid;
      else lo = mid;
    }
    return hi / 1000;
  };
  const run = { T, B, heel: find((s) => s.open > 0), past: find((s) => s.open > FLANGE.b + 1e-9) };
  flangeRuns.set(t, run);
  return run;
};
/** The bolt load (kN) of a run at the load T (kN), between its samples. */
export const flangeB = (r: FlangeRun, T: number) => {
  const i = Math.max(0, Math.min(r.T.length - 2, Math.floor(T * 5)));
  return lerp(r.B[i], r.B[i + 1], clamp01((T - r.T[i]) * 5));
};
const pfX = (T: number) => FLANGE.chart.x0 + FLANGE.chart.sx * T;
const pfY = (B: number) => FLANGE.chart.y0 - FLANGE.chart.sy * (B - FLANGE.chart.b0);
export const flangePlot = { X: pfX, Y: pfY };
/** The bolt load of a run against the load, from 0 to T1 kN, as a path. */
export const flangeCurve = (r: FlangeRun, T1: number) => {
  const pts: string[] = [];
  for (let i = 0; i < r.T.length && r.T[i] < T1; i++) pts.push(`${r2(pfX(r.T[i]))},${r2(pfY(r.B[i]))}`);
  pts.push(`${r2(pfX(T1))},${r2(pfY(flangeB(r, T1)))}`);
  return `M${pts.join(' L')}`;
};
const PF_TEXT = ['The load lifts the wall side first', 'At MEOP the wall side is open', 'Past the bolt, the flange is a lever', 'A thick flange stays shut'];

export function prying(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const { meop, ult, b, draw, phi, Fp } = FLANGE;
  const [tThin, tThick] = FLANGE.t;
  const thin = flangeRun(tThin);
  const thick = flangeRun(tThick);
  const s: State = { stat: { text: PF_TEXT[k] } };
  let t = tThin;
  let T = 0; // kN
  let show = 1; // the flange that is drawn
  let thinEnd = 0; // kN: how far the curves are drawn
  let thickEnd = 0;
  let thickOn = 0;
  if (k === 0) {
    T = thin.heel * ease(seg(u, 0.1, 0.85));
    thinEnd = T;
  } else if (k === 1) {
    T = lerp(thin.heel, meop, ease(seg(u, 0.05, 0.85)));
    thinEnd = T;
  } else if (k === 2) {
    T = lerp(meop, ult, ease(seg(u, 0.05, 0.85)));
    thinEnd = T;
  } else {
    thinEnd = ult;
    thickOn = ease(seg(u, 0.12, 0.2));
    if (u < 0.12) {
      T = ult;
      show = 1 - ease(seg(u, 0.02, 0.12));
    } else {
      t = tThick;
      show = thickOn;
      T = ult * ease(seg(u, 0.2, 0.85));
      thickEnd = T;
    }
  }
  const mdl = flangeModel(t);
  const st = mdl.at(T * 1000);
  const B = st.B / 1000;
  const Q = st.Q / 1000;
  const { x0, yc, s: sc, mag, wall } = draw;
  const n = st.v.length - 1;
  const xs = st.v.map((_, i) => x0 + i * mdl.h * sc);
  const bot = st.v.map((v) => yc - mag * sc * Math.max(0, v)); // px: the face
  const top = bot.map((y) => y - t * sc);
  const pts = (ys: number[]) => xs.map((x, i) => `${r2(x)},${r2(ys[i])}`);
  const iw = Math.round(3 / mdl.h); // the node under the outer face of the wall
  // the case wall and the flange are one part, with an 11 mm clearance hole for the bolt
  s.flange = s.flangeH = { d: `M${x0},40 H${x0 + wall} L${pts(top).slice(iw).join(' L')} L${pts(bot).reverse().join(' L')} Z`, opacity: r2(show) };
  const jh = Math.round(5.5 / mdl.h);
  s.bore = { d: `M${pts(top).slice(mdl.j - jh, mdl.j + jh + 1).join(' L')} L${pts(bot).slice(mdl.j - jh, mdl.j + jh + 1).reverse().join(' L')} Z`, opacity: r2(show) };
  // the bolt: the head turns with the flange under it
  const xb = x0 + b * sc;
  const yb = top[mdl.j];
  const slope = (top[mdl.j + 1] - top[mdl.j - 1]) / (2 * mdl.h * sc);
  s.head = { transform: `translate(${r2(xb)} ${r2(yb)}) rotate(${r2((Math.atan(slope) * 180) / Math.PI)})`, opacity: r2(show) };
  // the shank is upright in the thread, and it bends to stay square to the head
  const side = (e: number) =>
    [0, 1, 2, 3, 4, 5, 6].map((q) => {
      const w = q / 6, len = yc - yb, th = Math.atan(slope) * (3 * w * w - 2 * w);
      return `${r2(xb + len * slope * (w ** 3 - w * w) + e * 5 * sc * Math.cos(th))},${r2(yc - len * w + e * 5 * sc * Math.sin(th))}`;
    });
  s.shank = { d: `M${side(-1).join(' L')} L${side(1).reverse().join(' L')} Z`, opacity: r2(show) };
  s.boltT = { y: r2(yb - 47 - 48 * Math.abs(Math.sin(Math.atan(slope)))), text: `bolt ${B.toFixed(1)} kN`, opacity: r2(show) };
  const kp = 0.012; // px for each N/mm of contact pressure
  const pr = xs.map((x, i) => `${r2(x)},${r2(yc + Math.min(44, kp * st.p[i]))}`);
  s.press = { d: `M${r2(xs[0])},${yc} L${pr.join(' L')} L${r2(xs[n])},${yc} Z`, opacity: r2(show) };
  const gapOn = st.open > 0 ? 1 : 0;
  s.gapLine = { x2: r2(x0 + st.open * sc), opacity: r2(show * gapOn) };
  s.gapT = { text: `gap ${(1000 * Math.max(0, st.v[0])).toFixed(0)} µm`, opacity: r2(show * gapOn) };
  const lever = st.open > b ? 1 : 0;
  s.qArrow = { opacity: r2(show * lever) };
  s.qT = { text: `Q ${Q.toFixed(1)} kN`, opacity: r2(show * lever) };
  s.flT = { y: r2(top[n] + 14), text: `${t} mm flange`, opacity: r2(show) };
  // the chart
  s.cThin = { d: flangeCurve(thin, thinEnd), opacity: thinEnd > 0 ? 1 : 0 };
  s.cThick = { d: flangeCurve(thick, thickEnd), opacity: thickEnd > 0 ? 1 : 0 };
  s.dot = { cx: r2(pfX(T)), cy: r2(pfY(B)), fill: t === tThin ? 'var(--rd-accent)' : 'var(--rd-blue)', opacity: r2(show) };
  s.heelThin = { opacity: thinEnd >= thin.heel ? 1 : 0 };
  s.pastThin = { opacity: thinEnd >= thin.past ? 1 : 0 };
  s.heelThick = { opacity: thickEnd >= thick.heel ? 1 : 0 };
  s.lgThick = { opacity: r2(thickOn) };
  s.lgThin = { opacity: r2(seg(thinEnd, thin.heel, 2 * thin.heel)) }; // the name comes with the curve
  const conc = (Fp / 1000 + phi * T).toFixed(1);
  const gap = `gap ${(1000 * Math.max(0, st.v[0])).toFixed(0)} µm`;
  let rd: string;
  if (k === 0) rd = T >= thin.heel - 1e-6 ? `${T.toFixed(1)} kN: the wall side opens · bolt ${B.toFixed(1)} kN` : `T ${T.toFixed(1)} kN · bolt ${B.toFixed(1)} kN`;
  else if (k === 1) rd = `T ${T.toFixed(1)} kN · ${gap}, ${st.open.toFixed(1)} of ${b} mm to the bolt`;
  else if (k === 2) rd = lever ? `T ${T.toFixed(1)} kN · bolt ${B.toFixed(1)} kN, concentric ${conc} · Q ${Q.toFixed(1)} kN` : `T ${T.toFixed(1)} kN · bolt ${B.toFixed(1)} kN · ${gap}`;
  else if (t === tThin) rd = `${ult} kN · ${tThin} mm flange: bolt ${B.toFixed(1)} kN`;
  else rd = T >= thick.heel ? `${tThick} mm flange: shut to ${thick.heel.toFixed(1)} kN · bolt ${B.toFixed(1)} kN` : `${tThick} mm flange · T ${T.toFixed(1)} kN · bolt ${B.toFixed(1)} kN · shut`;
  s.rd = { text: rd };
  return s;
}

// ---------------------------------------------------------------------------------------------------------------------
// HiddenImpact. C. C. Poe, NASA-TM-102678 (1990): impacts on 36 mm thick graphite/epoxy cylinders that represent the
// filament-wound case of the Space Shuttle. A hard hemisphere of radius R in Hertz contact: the contact radius is
// rc = π·R·pc/n0 with n0 = 4.52 GPa, the force F = π·rc²·pc, the approach δ = rc²/R and the energy (2/5)·F·δ, where pc
// is the average contact pressure. Love's solution gives the stresses on the axis (ν = 0.3), and the damage is where the
// shear is above 228 MPa (Poe's value, which gives an upper bound to the depth). Damage starts below the surface at
// pc = 490 MPa, and it shows on the surface above pc = 705 MPa (Poe's tests). The width of the damage is drawn as 1.6
// times its depth, as in Poe's calculations. The dent is drawn for illustration only.
export const POE = {
  ms: [7500, 9000, 9500, 7500],
  n0: 4520, // MPa
  tu: 228, // MPa: the shear strength through the wall
  nu: 0.3,
  pVis: 705, // MPa: above this, the damage shows on the surface
  D: [25.4, 12.7], // mm: the two hemispheres
  protect: 123, // J: Poe's limit for a factor of safety of 1.4
  loss: [30, 10], // %: the most strength that damage with no mark took in Poe's tests, for each hemisphere
  // px: the axis, the surface, px for each mm, the mm of wall shown below the surface and on each side
  draw: { xc: 180, ys: 150, s: 8, deep: 16, half: 20, lift: 60 },
  tau: { x0: 360, sx: 32 }, // px: the axis of the shear plot, and px for each unit of shear ÷ strength
  map: { x0: 500, x1: 830, eMax: 300, rows: [122, 198], h: 22, axis: 262 },
};
/** The largest shear on the axis under a Hertz contact, ÷ the peak pressure, at the depth z × the contact radius. */
export const hitTau = (z: number) => {
  const zz = Math.max(z, 1e-9);
  const sz = -1 / (1 + zz * zz);
  const sr = -(1 + POE.nu) * (1 - zz * Math.atan(1 / zz)) + 1 / (2 * (1 + zz * zz));
  return (sr - sz) / 2;
};
export const hitPeak = (() => {
  let z0 = 0;
  let t0 = 0;
  for (let z = 0; z <= 2; z += 0.0005) {
    const t = hitTau(z);
    if (t > t0) {
      t0 = t;
      z0 = z;
    }
  }
  return { z: z0, tau: t0 };
})();
/** Hertz contact of a hard hemisphere of radius R (mm) at the average pressure pc (MPa): mm, N, mm and J. */
export const hitContact = (R: number, pc: number) => {
  const rc = (Math.PI * R * pc) / POE.n0;
  const F = Math.PI * rc * rc * pc;
  const d = (rc * rc) / R;
  return { rc, F, d, E: (0.4 * F * d) / 1000 };
};
/** The average contact pressure (MPa) for the energy E (J): the energy goes as pc⁵. */
export const hitPc = (R: number, E: number) => (E > 0 ? Math.pow(E / hitContact(R, 1).E, 1 / 5) : 0);
/** The pressure (MPa) at which damage starts below the surface. */
export const hitStart = () => POE.tu / (1.5 * hitPeak.tau);
/** The damage on the axis, as the depths ÷ the contact radius where the shear is above the strength; or null. */
export const hitBand = (pc: number): [number, number] | null => {
  if (!(pc > 0)) return null;
  const r = POE.tu / (1.5 * pc);
  if (r > hitPeak.tau) return null;
  const root = (lo: number, hi: number, rising: boolean) => {
    for (let i = 0; i < 50; i++) {
      const mid = (lo + hi) / 2;
      if (hitTau(mid) >= r === rising) hi = mid;
      else lo = mid;
    }
    return (lo + hi) / 2;
  };
  return [root(0, hitPeak.z, true), root(hitPeak.z, 20, false)];
};
const hiX = (E: number) => POE.map.x0 + ((POE.map.x1 - POE.map.x0) * Math.log10(Math.max(E, 1))) / Math.log10(POE.map.eMax);
export const hitPlot = { X: hiX };
/** The hemisphere: its outline with its lowest point at y (px). */
const tupPath = (R: number, y: number) => {
  const r = R * POE.draw.s;
  const { xc } = POE.draw;
  const cy = y - r;
  // the cylindrical shank goes up to a break line at y = 44; the lifted large hemisphere is cut by the same line
  const yb = 44;
  const w = cy >= yb ? r : Math.sqrt(r * r - (yb - cy) ** 2);
  const ya = Math.max(cy, yb);
  return `M${r2(xc - w)},${yb} L${r2(xc - w)},${r2(ya)} A${r2(r)},${r2(r)} 0 0 0 ${r2(xc + w)},${r2(ya)} L${r2(xc + w)},${yb} Q${r2(xc + w / 2)},${yb - 8} ${xc},${yb} T${r2(xc - w)},${yb} Z`;
};
const HI_TEXT = ['The largest shear is below the surface', 'Damage that you cannot see', 'A smaller hemisphere leaves a mark', 'Protect the case and record each knock'];

export function impact(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const { D, pVis, draw, tau, map } = POE;
  const R0 = D[0] / 2;
  const R1 = D[1] / 2;
  const e0 = hitContact(R0, hitStart()).E; // J: damage starts, 25.4 mm
  const eVis = hitContact(R0, pVis).E; // J: the damage shows, 25.4 mm
  const s: State = { stat: { text: HI_TEXT[k] } };
  let R = R0;
  let E = 0; // J
  let down = 0; // 0: the hemisphere is up, 1: it touches
  let elastic = 1; // the elastic dent goes when the hemisphere comes off
  let tupOp = 1;
  let dmgOp = 1;
  let row = 0;
  let prot = 0;
  let after = 0; // the hemisphere is off, and the surface is shown
  if (k === 0) {
    down = ease(seg(u, 0.02, 0.12));
    E = e0 * ease(seg(u, 0.12, 0.85));
  } else if (k === 1) {
    E = lerp(e0, eVis, ease(seg(u, 0.04, 0.68)));
    elastic = 1 - ease(seg(u, 0.72, 0.84));
    down = 1 - ease(seg(u, 0.74, 0.9));
    after = ease(seg(u, 0.86, 0.94));
  } else {
    R = R1;
    row = 1;
    if (k === 2 && u < 0.1) {
      // the first hemisphere and its damage go
      R = R0;
      row = 0;
      E = eVis;
      elastic = 0;
      tupOp = 1 - ease(seg(u, 0, 0.08));
      dmgOp = tupOp;
      after = tupOp;
    } else if (k === 2) {
      tupOp = ease(seg(u, 0.1, 0.14));
      down = ease(seg(u, 0.14, 0.22));
      E = eVis * ease(seg(u, 0.22, 0.75));
      elastic = 1 - ease(seg(u, 0.78, 0.88));
      down *= 1 - ease(seg(u, 0.8, 0.92));
      after = ease(seg(u, 0.9, 0.96));
    } else {
      E = eVis;
      elastic = 0;
      after = 1;
      prot = ease(seg(u, 0.1, 0.25));
    }
  }
  const pc = hitPc(R, E);
  const c = hitContact(R, pc);
  const band = hitBand(pc);
  const { xc, ys, s: sc, deep, half, lift } = draw;
  // the dent that stays: only above the pressure at which the damage shows (drawn for illustration only)
  const dent = pc > pVis + 1 ? Math.min(1.2, (1.5 * (pc - pVis)) / pVis) : 0; // mm
  const rDent = Math.max(c.rc, 0.01);
  const sink = (r: number) => {
    let w = 0;
    if (c.rc > 0 && elastic > 0) {
      const a = c.rc;
      w += elastic * (r <= a ? c.d - (r * r) / (2 * R) : (c.d / Math.PI) * ((2 - (r * r) / (a * a)) * Math.asin(a / r) + Math.sqrt((r * r) / (a * a) - 1)));
    }
    if (dent > 0 && r < rDent) w += dent * (1 - (r * r) / (rDent * rDent));
    return w;
  };
  const surf: string[] = [];
  for (let i = 0; i <= 80; i++) {
    const x = -half + (2 * half * i) / 80; // mm
    surf.push(`${r2(xc + x * sc)},${r2(ys + sc * sink(Math.abs(x)))}`);
  }
  const yBot = ys + deep * sc;
  s.wall = { d: `M${surf.join(' L')} L${r2(xc + half * sc)},${r2(yBot)} L${r2(xc - half * sc)},${r2(yBot)} Z` };
  const yTup = down > 0 ? lerp(ys - lift, ys + sc * elastic * c.d, down) : ys - lift;
  s.tup = { d: tupPath(R, yTup), opacity: r2(tupOp) };
  // the damage: on the axis from z1 to z2 below the surface, 1.6 times as wide as it is deep
  if (band) {
    const z1 = band[0] * c.rc;
    const z2 = band[1] * c.rc;
    s.dmg = { cx: xc, cy: r2(ys + (sc * (z1 + z2)) / 2), rx: r2(0.8 * z2 * sc), ry: r2((sc * (z2 - z1)) / 2), opacity: r2(dmgOp) };
    s.dmgT = { y: r2(ys + z2 * sc + 14), opacity: r2(dmgOp) };
  } else {
    s.dmg = { cx: xc, cy: ys, rx: 0, ry: 0, opacity: 0 };
    s.dmgT = { y: ys + 14, opacity: 0 };
  }
  // the shear on the axis ÷ the strength, against the depth
  const tp: string[] = [];
  for (let i = 0; i <= 64; i++) {
    const z = (deep * i) / 64; // mm
    const v = c.rc > 0 ? (hitTau(z / c.rc) * 1.5 * pc) / POE.tu : 0;
    tp.push(`${r2(tau.x0 + Math.min(2.7, v) * tau.sx)},${r2(ys + z * sc)}`);
  }
  s.tauC = { d: `M${tp.join(' L')}`, opacity: r2(tupOp) };
  s.surfT = { text: dent > 0 ? 'a dent: you can see it' : 'no mark on the surface', opacity: r2(after * (band ? 1 : 0) * dmgOp) };
  // the energy map
  const yRow = map.rows[row];
  s.mk = { x1: r2(hiX(E)), x2: r2(hiX(E)), y1: yRow - 6, y2: yRow + map.h + 6, opacity: E > 0 ? r2(tupOp) : 0 };
  s.prot = { opacity: r2(prot) };
  const z = !band ? 'no damage' : (band[1] - band[0]) * c.rc < 0.05 ? `damage starts ${(band[0] * c.rc).toFixed(1)} mm deep` : `damage ${(band[0] * c.rc).toFixed(1)}–${(band[1] * c.rc).toFixed(1)} mm deep`;
  let rd: string;
  if (k === 3) rd = `⌀${D[row]} mm: ${z} at ${E.toFixed(0)} J`;
  else if (k === 2 && u < 0.1) rd = `next: a ⌀${D[1]} mm hemisphere`;
  else if (E <= 0) rd = `⌀${D[row]} mm hemisphere`;
  else if (after > 0.5) rd = `⌀${D[row]} mm, ${E.toFixed(0)} J: ${z} · ${dent > 0 ? 'a dent' : 'no mark'}`;
  else rd = `${E < 10 ? E.toFixed(1) : E.toFixed(0)} J · ${(c.F / 1000).toFixed(1)} kN · pc ${pc.toFixed(0)} MPa · ${z}`;
  s.rd = { text: rd };
  return s;
}

// ---------------------------------------------------------------------------------------------------------------------
// RolledThread. VDI 2230 Part 1 (2015), as given in the FVA-Workbench documentation: the endurance limit of the stress
// amplitude (on the stress area) of a bolt rolled before heat treatment is σASV = 0.85·(150/d + 45) MPa, with d in mm.
// For a bolt rolled after heat treatment it is σASG = (2 − FSm/F0.2min)·σASV, where FSm is the mean bolt load and
// F0.2min is the minimum yield load. The bolt is the M10 class 12.9 bolt of the aft closure on the bolted-joints page:
// 36.5 kN of preload, Φ = 0.147 in the steel closure and 0.33 in the aluminium closure, and P = 17.7 kN at each
// pressurisation. The thread profile and the compressive layer are drawn for illustration only.
export const ROLL = {
  ms: [9000, 7000, 8500, 7500],
  d: 10, // mm
  As: 58.0, // mm²: the stress area
  Fy: 63.8, // kN: the minimum yield load, 1100 MPa × 58.0 mm²
  Fp: 36.5, // kN: the nominal preload
  P: 17.7, // kN: the load on each bolt at MEOP
  phi: [0.147, 0.33], // the steel and the aluminium closure
  x: [0.3, 1], // the mean load ÷ the yield load, on the chart
  // px: the axes of the two threads, the bottom of the root, half the width shown, the depth of the thread, the root
  // radius, the pitch, the depth of the layer in compression and the lift of the die
  draw: { cx: [125, 335], yr: 232, half: 95, depth: 92, r: 25, pitch: 150, layer: 22, lift: 60 },
  chart: { x0: 520, x1: 820, y0: 270, sy: 2 }, // px; px for each MPa
};
/** VDI 2230: the endurance limit (MPa) of a bolt rolled before heat treatment. */
export const rollSV = (d: number) => 0.85 * (150 / d + 45);
/** VDI 2230: the endurance limit (MPa) of a bolt rolled after heat treatment, at the mean load x × the yield load. */
export const rollSG = (d: number, x: number) => (2 - x) * rollSV(d);
/** The closure (0: steel, 1: aluminium): the stress amplitude (MPa), and the mean load ÷ the yield load. */
export const rollClosure = (i: number) => {
  const dF = ROLL.phi[i] * ROLL.P; // kN
  return { amp: (1000 * dF) / (2 * ROLL.As), x: (ROLL.Fp + dF / 2) / ROLL.Fy };
};
const rtX = (x: number) => ROLL.chart.x0 + ((ROLL.chart.x1 - ROLL.chart.x0) * (x - ROLL.x[0])) / (ROLL.x[1] - ROLL.x[0]);
const rtY = (sa: number) => ROLL.chart.y0 - ROLL.chart.sy * sa;
export const rollPlot = { X: rtX, Y: rtY };
/** The thread surface (an open path, left to right) of the thread on the axis cx: flank, crest, flank, root, and back. */
export const rollProfile = (cx: number) => {
  const { yr, half, depth, r, pitch } = ROLL.draw;
  const tx = r * Math.cos(Math.PI / 6);
  const ty = r * Math.sin(Math.PI / 6);
  const run = (depth - ty) * Math.tan(Math.PI / 6); // px: the flank, across
  const c1 = tx + run; // the crest starts
  const c2 = pitch - c1; // the crest ends
  const yc = yr - depth;
  const ye = yc + (half - c2) / Math.tan(Math.PI / 6);
  const P = (x: number, y: number) => `${r2(x)},${r2(y)}`;
  return `M${P(cx - half, ye)} L${P(cx - c2, yc)} L${P(cx - c1, yc)} L${P(cx - tx, yr - ty)} A${r},${r} 0 0 0 ${P(cx + tx, yr - ty)} L${P(cx + c1, yc)} L${P(cx + c2, yc)} L${P(cx + half, ye)}`;
};
/** The die: a tooth that fills the root, on a block over the crests (for the thread on the axis cx, seated). */
export const rollDie = (cx: number) => {
  const { yr, depth, r } = ROLL.draw;
  const tx = r * Math.cos(Math.PI / 6);
  const ty = r * Math.sin(Math.PI / 6);
  const c1 = tx + (depth - ty) * Math.tan(Math.PI / 6);
  const yc = yr - depth;
  const P = (x: number, y: number) => `${r2(x)},${r2(y)}`;
  return `M${P(cx - c1, yc)} L${P(cx - tx, yr - ty)} A${r},${r} 0 0 0 ${P(cx + tx, yr - ty)} L${P(cx + c1, yc)} L${P(cx + 88, yc)} L${P(cx + 88, yc - 38)} L${P(cx - 88, yc - 38)} L${P(cx - 88, yc)} Z`;
};
const RT_TEXT = ['Rolling leaves the root in compression', 'The compression raises the endurance limit', 'The preload takes the gain back', 'Write the order on the drawing'];

export function rolled(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const { d, draw } = ROLL;
  const sv = rollSV(d);
  const alu = rollClosure(1);
  const s: State = { stat: { text: RT_TEXT[k] } };
  let dieA = 0; // 1: the die is in the root
  let dieB = 0;
  let dieOp = 0;
  let hotA = 0;
  let hotB = 0;
  let layA = 0;
  let layB = 0;
  let svOn = 0;
  let sgOn = 0;
  let x = ROLL.x[0]; // the mean load ÷ the yield load
  let load = 0;
  let mk = 0;
  let pts = 0;
  let note = 0;
  let rd: string;
  if (k === 0) {
    dieOp = 1 - ease(seg(u, 0.9, 0.98));
    // A: rolled, then heat treated
    dieA = ease(seg(u, 0.08, 0.2)) * (1 - ease(seg(u, 0.28, 0.38)));
    hotA = ease(seg(u, 0.45, 0.55)) * (1 - ease(seg(u, 0.68, 0.78)));
    layA = ease(seg(u, 0.18, 0.28)) * (1 - ease(seg(u, 0.55, 0.7)));
    // B: heat treated, then rolled
    hotB = ease(seg(u, 0.08, 0.18)) * (1 - ease(seg(u, 0.28, 0.38)));
    dieB = ease(seg(u, 0.45, 0.57)) * (1 - ease(seg(u, 0.65, 0.75)));
    layB = ease(seg(u, 0.55, 0.65));
    if (u < 0.4) rd = 'A: rolling · B: heat treatment';
    else if (u < 0.8) rd = 'A: heat treatment · B: rolling';
    else rd = 'A: no compression left · B: compression at the root';
  } else if (k === 1) {
    layB = 1;
    svOn = ease(seg(u, 0.1, 0.35));
    sgOn = ease(seg(u, 0.45, 0.7));
    mk = ease(seg(u, 0.75, 0.85));
    rd = u < 0.45 ? `M${d}, A: ${sv.toFixed(0)} MPa` : `M${d}, A: ${sv.toFixed(0)} MPa · B: ${rollSG(d, x).toFixed(0)} MPa at ${(100 * x).toFixed(0)}% of yield`;
  } else if (k === 2) {
    svOn = 1;
    sgOn = 1;
    mk = 1;
    x = lerp(ROLL.x[0], ROLL.x[1], ease(seg(u, 0.08, 0.85)));
    load = ease(seg(u, 0, 0.08));
    layB = (1 - x) / (1 - ROLL.x[0]);
    rd = `mean load ${(100 * x).toFixed(0)}% of yield · B ${rollSG(d, x).toFixed(0)} MPa, ${(2 - x).toFixed(2)} × A`;
  } else {
    svOn = 1;
    sgOn = 1;
    mk = 1;
    load = 1;
    x = alu.x;
    layB = (1 - x) / (1 - ROLL.x[0]);
    pts = ease(seg(u, 0.1, 0.25));
    note = ease(seg(u, 0.35, 0.5));
    rd = `aluminium closure ±${alu.amp.toFixed(0)} MPa: A ${(sv / alu.amp).toFixed(2)} ×, B ${(rollSG(d, x) / alu.amp).toFixed(2)} ×`;
  }
  const { lift } = draw;
  // each die shows only while its bolt is rolled, so that it does not hang over the furnace of that bolt
  const opA = k === 0 ? dieOp * (1 - ease(seg(u, 0.4, 0.47))) : 0;
  const opB = k === 0 ? dieOp * ease(seg(u, 0.36, 0.44)) : 0;
  s.dieA = { transform: `translate(0 ${r2(-lift * (1 - dieA))})`, opacity: r2(opA) };
  s.dieB = { transform: `translate(0 ${r2(-lift * (1 - dieB))})`, opacity: r2(opB) };
  s.hotA = { opacity: r2(0.55 * hotA) };
  s.hotB = { opacity: r2(0.55 * hotB) };
  s.hotAT = { opacity: r2(hotA) };
  s.hotBT = { opacity: r2(hotB) };
  s.layA = { opacity: r2(clamp01(layA)) };
  s.layB = { opacity: r2(clamp01(layB)) };
  s.layAT = { text: layA > 0.05 ? 'in compression' : 'no compression', opacity: k === 0 && u < 0.2 ? 0 : 1 };
  s.layBT = { text: layB > 0.05 ? 'in compression' : 'no compression', opacity: k === 0 && u < 0.6 ? 0 : 1 };
  const len = 20 + 30 * x; // px: the arrows of the mean load
  for (const [key, cx] of [['A', draw.cx[0]], ['B', draw.cx[1]]] as const) {
    s[`ld${key}`] = { d: `M${r2(cx - 36 - len)},290 H${cx - 36} M${cx + 36},290 H${r2(cx + 36 + len)}`, opacity: r2(load) };
  }
  s.ldAT = { opacity: r2(load) };
  s.ldBT = { opacity: r2(load) };
  s.sv = { opacity: r2(svOn) };
  s.sg = { opacity: r2(sgOn) };
  s.svT = { opacity: r2(svOn) };
  s.sgT = { opacity: r2(sgOn) };
  s.mkSG = { cx: r2(rtX(x)), cy: r2(rtY(rollSG(d, x))), opacity: r2(mk) };
  s.mkSV = { cx: r2(rtX(x)), cy: r2(rtY(sv)), opacity: k === 3 ? 0 : r2(mk) }; // in the last step the aluminium closure is there
  s.mkGain = { x1: r2(rtX(x)), x2: r2(rtX(x)), y1: r2(rtY(rollSG(d, x)) + 5), y2: r2(rtY(sv) - 5), opacity: r2(mk) };
  s.pts = { opacity: r2(pts) };
  s.note = { opacity: r2(note) };
  s.rd = { text: rd };
  return s;
}

// ---------------------------------------------------------------------------------------------------------------------
// 68. A powder-bed part is flat on its plate, and it curls when it is cut off (make/process-and-am)
// ---------------------------------------------------------------------------------------------------------------------
// PlateCurl. A model for illustration only. Each layer joins the part at the strain of the part below it, and then it
// shrinks by the same misfit ε* as it cools. The bolts hold the plate and the part flat, but let them shorten. Layer j,
// as it cools by the fraction f, adds the strain −f·t/(Hb + (j + 1)·t) to all the material below it and takes the
// stress f plus that strain (stresses ÷ E·ε*, heights ÷ the height of the part). Cut free, the part keeps only the
// stress that is not a force or a moment, and it bends with κ = 12·M (÷ ε*/H). In the real process the heat of each
// new layer also yields the layers below it (the temperature-gradient mechanism), and the top is near the yield
// strength. The curl is drawn so that the free end rises ten times what NIST measured on its AM-Bench 2018 bridge, as
// built: 75 mm long, cut from the plate by EDM except at one end, 1.276 mm in IN625 and 1.168 mm in 15-5 PH at the
// first ridge.
export const CURL = {
  ms: [10500, 6500, 9000, 10000],
  n: 10, // layers drawn: each one stands for many real layers
  hb: 0.625, // the thickness of the plate ÷ the height of the part, as drawn
  relief: 0.15, // the stress that the stress relief leaves: for illustration only
  nist: [1.276, 1.168], // mm
  len: 75, // mm: the NIST bridge
  // px: the part from x0 to x1 with its end block to xa, the bottom of the part, its height, the plate from px0 to px1
  // and its thickness, and the stress plot: its zero line and px for E·ε*
  draw: { x0: 70, x1: 450, xa: 110, yb: 226, hp: 104, px0: 30, px1: 490, hb: 65, sx: 690, ss: 130 },
};
/** The stress (÷ E·ε*) in each layer and in the plate, with `done` layers cooled and layer `done` cooled by f. */
export function curlBuild(done: number, f = 0) {
  const { n, hb } = CURL;
  const t = 1 / n;
  const layers: number[] = new Array(n).fill(0);
  let plate = 0;
  const cool = (j: number, g: number) => {
    if (g <= 0 || j >= n) return;
    const de = (-g * t) / (hb + (j + 1) * t);
    for (let i = 0; i < j; i++) layers[i] += de;
    plate += de;
    layers[j] += g + de;
  };
  for (let j = 0; j < Math.min(done, n); j++) cool(j, 1);
  cool(done, f);
  return { layers, plate };
}
/** Cut free: the part loses the force N and the moment M of its stress (÷ E·ε*·H and E·ε*·H²), and it bends with
 *  κ = 12·M, in units of ε* ÷ H. at(z, i) is the stress that is left at the height z (÷ H), in layer i. */
export function curlFree(layers: number[]) {
  const t = 1 / layers.length;
  let N = 0;
  let M = 0;
  layers.forEach((sg, i) => {
    N += sg * t;
    M += sg * t * ((i + 0.5) * t - 0.5);
  });
  return { N, M, kappa: 12 * M, at: (z: number, i: number) => layers[i] - N - 12 * M * (z - 0.5) };
}
/** The curvature in px⁻¹ for each unit of κ: the full stress lifts the free end ten times the NIST deflection. */
export const curlScale = () => {
  const { n, nist, len, draw } = CURL;
  const rise = 10 * ((nist[0] + nist[1]) / 2) * ((draw.x1 - draw.x0) / len); // px
  return (2 * rise) / ((draw.x1 - draw.xa) ** 2 * curlFree(curlBuild(n).layers).kappa);
};
const CU_TEXT = ['Each layer shrinks on a colder base', 'The plate holds the part flat', 'Cut free, the part curls up', 'Stress relieve on the plate, then cut'];

export function curl(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const { n, relief, nist, draw } = CURL;
  const { x0, x1, xa, yb, hp, hb, sx, ss } = draw;
  const s: State = { stat: { text: CU_TEXT[k] } };
  const lh = hp / n; // px: one layer
  let done = n; // the layers that have cooled
  let f = 0; // how far the next layer has cooled
  let scan = 1; // how far the laser is across the next layer
  let making = false; // a layer is being made
  let hot = 0;
  let shr = 0;
  let flat = 0;
  let cut = 0; // the cut, from the free end (0) to the end block (1)
  let wire = 0;
  let r = 1; // the stress that is left
  let furnace = 0;
  let partOp = 1;
  let note = 0;
  let rd: string;
  if (k === 0) {
    const v = seg(u, 0.02, 0.94) * n;
    const j = Math.floor(v);
    if (j < n) {
      const w = v - j;
      making = true;
      done = j;
      scan = clamp01(w / 0.45);
      f = ease(seg(w, 0.5, 0.95));
      hot = w < 0.45 ? 1 : 1 - f;
      shr = ease(seg(w, 0.47, 0.57)) * (1 - ease(seg(w, 0.9, 1)));
      rd = `layer ${j + 1} of ${n}: ${w < 0.45 ? 'the laser melts it' : 'it cools and shrinks'}`;
    } else rd = 'the top in tension, the plate in compression';
  } else if (k === 1) {
    flat = ease(seg(u, 0.1, 0.3));
    rd = 'on the plate: flat, and the stress is still in it';
  } else if (k === 2) {
    flat = 1 - ease(seg(u, 0, 0.08));
    wire = ease(seg(u, 0.06, 0.12)) * (1 - ease(seg(u, 0.86, 0.94)));
    cut = ease(seg(u, 0.12, 0.84));
    rd = u < 0.86 ? 'EDM cut: the free end rises' : `drawn 10 × larger · NIST: ${nist[1].toFixed(2)} to ${nist[0].toFixed(2)} mm`;
  } else if (u < 0.035) {
    // the curled part goes, and the next part comes, as built
    cut = 1;
    partOp = 1 - ease(seg(u, 0, 0.035));
    rd = 'the next part, as built';
  } else {
    partOp = ease(seg(u, 0.035, 0.07));
    furnace = ease(seg(u, 0.1, 0.18)) * (1 - ease(seg(u, 0.44, 0.52)));
    r = lerp(1, relief, ease(seg(u, 0.18, 0.44)));
    wire = ease(seg(u, 0.52, 0.56)) * (1 - ease(seg(u, 0.84, 0.9)));
    cut = ease(seg(u, 0.56, 0.84));
    note = ease(seg(u, 0.88, 0.97));
    rd = u < 0.1 ? 'the next part, as built' : u < 0.5 ? 'stress relief on the plate: the stress relaxes' : 'then cut: nearly flat, drawn 10 × larger';
  }
  const built = making ? done + (scan >= 1 ? 1 : 0) : n;
  const { layers, plate } = curlBuild(done, f);
  const free = curlFree(layers);
  const kp = curlScale() * free.kappa * r; // px⁻¹
  const xc = x1 - cut * (x1 - xa); // the cut front
  const lift = (x: number) => (x > xc ? 0.5 * kp * (x - xc) ** 2 : 0);
  const xs: number[] = [];
  for (let x = x0; x <= x1 + 0.01; x += 10) xs.push(x);
  const P = (x: number, y: number) => `${r2(x)},${r2(y)}`;
  const line = (m: number) => xs.map((x) => P(x, yb - lift(x) - m * lh));
  s.part = built > 0 ? { d: `M${line(0).join(' L')} L${line(built).reverse().join(' L')} Z`, opacity: r2(partOp) } : { d: 'M0,0', opacity: 0 };
  const pl: string[] = [];
  for (let m = 1; m < built; m++) pl.push(`M${line(m).join(' L')}`);
  s.plies = { d: pl.length ? pl.join(' ') : 'M0,0', opacity: r2(partOp) };
  // the layer that is being made: hot, then it cools and shrinks
  const yNew = yb - (done + 1) * lh;
  s.hot = { y: r2(yNew), width: r2((x1 - x0) * scan), opacity: r2(0.9 * hot) };
  const xL = x0 + (x1 - x0) * scan;
  const las = making && scan < 1 ? 1 : 0;
  s.laser = { d: `M${r2(xL)},40 L${r2(xL)},${r2(yNew)}`, opacity: las };
  s.spot = { cx: r2(xL), cy: r2(yNew), opacity: las };
  s.laserT = { x: r2(xL + 6), opacity: las };
  const yS = r2(yb - (done + 0.5) * lh);
  s.shrL = { d: `M${x0 - 22},${yS} H${x0 - 5}`, opacity: r2(shr) };
  s.shrR = { d: `M${x1 + 22},${yS} H${x1 + 5}`, opacity: r2(shr) };
  // the loose powder at each side, level with the layer that is being made. It goes when the build ends.
  const yP = r2(making ? yNew : yb - hp);
  const powder = k === 0 ? 1 : k === 1 ? 1 - ease(seg(u, 0, 0.1)) : 0;
  s.powder = { d: `M${draw.px0},${yP} H${x0} V${yb} H${draw.px0} Z M${x1},${yP} H${draw.px1} V${yb} H${x1} Z`, opacity: r2(powder) };
  s.powderT = { y: r2(yb - (yb - yP) / 2 + 4), opacity: r2(powder) };
  s.flat = { opacity: r2(flat) };
  s.flatT = { opacity: r2(flat) };
  s.wire = { cx: r2(xc), opacity: r2(wire) };
  s.wireT = { x: r2(xc), opacity: r2(wire) };
  s.furnace = { opacity: r2(furnace) };
  s.note = { opacity: r2(note) };
  // the stress through the height: each layer, then the plate; cut free, the part keeps only its own small stress
  const X = (v: number) => r2(sx + ss * v * r);
  const Yz = (z: number) => r2(yb - z * hp);
  const shown = making ? done + (f > 0 ? 1 : 0) : n;
  const pts: string[] = [];
  // one point at the middle of each layer, so that the drawn layers do not make teeth in the curve
  for (let i = shown - 1; i >= 0; i--) {
    const at = (z: number) => `${X(lerp(layers[i], free.at((i + 0.5) / n, i), cut))},${Yz(z)}`;
    if (i === shown - 1) pts.push(at((i + 1) / n));
    pts.push(at((i + 0.5) / n));
    if (i === 0) pts.push(at(0));
  }
  const pv = plate * (1 - cut);
  pts.push(`${X(pv)},${yb}`, `${X(pv)},${yb + hb}`);
  s.prof = { d: `M${sx},${shown > 0 ? Yz(shown / n) : yb} L${pts.join(' L')} L${sx},${yb + hb} Z`, opacity: r2(partOp) };
  s.rd = { text: rd };
  return s;
}

// ---------------------------------------------------------------------------------------------------------------------
// 69. A composite case wall takes decades to get wet, but its outer plies are wet in months (motor/composite-cases)
// ---------------------------------------------------------------------------------------------------------------------
// WetFace. Fick's law in a wall of thickness h, wet at the outer face and sealed at the inner face by the insulation
// (the same as a plate 2h thick, wet on both faces): c/c∞ = Σ (−1)^n·[erfc((2nh + x)/2√(Dt)) + erfc((2(n + 1)h − x)/
// 2√(Dt))]. The mean is 2·√(Dt/π)/h while Dt/h² is small, then 1 − (8/π²)·Σ exp(−(2n + 1)²·π²·Dt/4h²)/(2n + 1)².
// D = 5 × 10⁻⁸ mm²/s (5 × 10⁻¹⁰ cm²/s) is the value at 20 °C in NASA CR-3189 (Crossman, Mauri and Warren, 1979). The
// saturated content and the Tg are those that FAA DOT/FAA/AR-01/40 (Tomblin, Salah and Ng, 2001) measured on the
// carbon fabric epoxy FiberCote E765/T300 3KPW: 0.85 % at 68 % RH and 1.31 % at 85 % RH, and the onset of the storage
// modulus by DMA (the mean of four tests) 321 °F dry, 243.5 °F at 0.85 % and 227.75 °F at 1.31 %. Between those points
// the Tg is a straight line, for illustration only. The limit is Tg − 28 °C (50 °F). The 6 mm wall, the 85 % RH and
// the temperatures of the face are for this example only.
export const WETF = {
  ms: [7000, 9500, 8500, 9500],
  h: 6, // mm
  D: 5e-8, // mm²/s
  sat: 1.31, // % by mass, at 85 % RH
  tgF: [[0, 321], [0.85, 243.5], [1.31, 227.75]] as [number, number][], // % by mass, °F
  margin: 28, // °C (50 °F)
  face: [90, 75], // °C: the outer face in flight, then with external insulation
  year: 365.25 * 86400, // s
  plies: 12,
  draw: { x0: 30, x1: 250, y0: 90, y1: 250 }, // px: the wall, with the outer face at y0
  prof: { x0: 300, sx: 130 }, // px: zero moisture, and px for each %
  temp: { x: 620, y0: 270, t0: 40, sy: 200 / 140 }, // px: the temperature axis, 40 °C at y0, and px for each °C
  cols: [646, 752], // px: the left of the bars, for the wall average and the outer ply
  bar: 26, // px: the width of a bar
};
/** The complementary error function (Numerical Recipes erfcc, relative error below 1.2 × 10⁻⁷). */
const wfErfc = (x: number) => {
  const z = Math.abs(x);
  const t = 1 / (1 + 0.5 * z);
  const r = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
  return x >= 0 ? r : 2 - r;
};
/** The moisture ÷ the saturated moisture at the depth x (mm) below the outer face, after t (s). */
export function wetAt(x: number, t: number) {
  const { h, D } = WETF;
  if (t <= 0) return 0;
  const s = 2 * Math.sqrt(D * t);
  let c = 0;
  for (let n = 0; n < 60; n++) {
    const term = wfErfc((2 * n * h + x) / s) + wfErfc((2 * (n + 1) * h - x) / s);
    c += n % 2 === 0 ? term : -term;
    if (term < 1e-12) break;
  }
  return clamp01(c);
}
/** The mean moisture of the wall ÷ the saturated moisture, after t (s). */
export function wetMean(t: number) {
  const { h, D } = WETF;
  if (t <= 0) return 0;
  const tau = (D * t) / (h * h);
  if (tau < 0.05) return (2 / Math.sqrt(Math.PI)) * Math.sqrt(tau);
  let m = 0;
  for (let n = 0; n < 50; n++) {
    const k = 2 * n + 1;
    m += Math.exp((-k * k * Math.PI * Math.PI * tau) / 4) / (k * k);
  }
  return clamp01(1 - (8 / (Math.PI * Math.PI)) * m);
}
/** The mean moisture ÷ the saturated moisture of ply i (0: the outer ply), after t (s): Simpson's rule. */
export function wetPly(i: number, t: number) {
  const { h, plies } = WETF;
  const a = (i * h) / plies;
  const b = ((i + 1) * h) / plies;
  const m = 16;
  let sum = 0;
  for (let j = 0; j <= m; j++) sum += (j === 0 || j === m ? 1 : j % 2 ? 4 : 2) * wetAt(a + ((b - a) * j) / m, t);
  return sum / (3 * m);
}
/** The glass transition temperature (°C) at the moisture m (% by mass): straight lines between the FAA points. */
export function wetTg(m: number) {
  const pts = WETF.tgF;
  let F = pts[pts.length - 1][1];
  for (let i = 1; i < pts.length; i++) {
    if (m <= pts[i][0]) {
      const [m0, f0] = pts[i - 1];
      const [m1, f1] = pts[i];
      F = f0 + ((f1 - f0) * (Math.max(0, m) - m0)) / (m1 - m0);
      break;
    }
  }
  return (F - 32) / 1.8;
}
const WF_TEXT = ['Dry: the hot face is far below the limit', 'A year in humid air: a quarter of the water', 'The hot face is the wet face', 'Design to the saturated ply'];

export function wetface(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const { h, sat, margin, face, year, plies, draw, prof, temp, cols } = WETF;
  const s: State = { stat: { text: WF_TEXT[k] } };
  let t = 0; // s
  let full = 0; // on the way to saturation, the state to design to
  let water = 0;
  let colB = 0;
  let faceT = face[0];
  let note = 0;
  if (k === 1) {
    t = year * ease(seg(u, 0.04, 0.9)) ** 2;
    water = ease(seg(u, 0, 0.06));
  } else if (k === 2) {
    t = year;
    water = 1;
    colB = ease(seg(u, 0.08, 0.3));
  } else if (k === 3) {
    t = year;
    water = 1;
    colB = 1;
    full = ease(seg(u, 0.05, 0.45));
    faceT = lerp(face[0], face[1], ease(seg(u, 0.55, 0.78)));
    note = ease(seg(u, 0.82, 0.95));
  }
  const sw = (c: number) => lerp(c, 1, full);
  for (let i = 0; i < plies; i++) s[`ply${i}`] = { opacity: r2(0.85 * sw(wetPly(i, t))) };
  const cp: string[] = [];
  for (let i = 0; i <= 60; i++) {
    const x = (h * i) / 60;
    cp.push(`${r2(prof.x0 + prof.sx * sat * sw(wetAt(x, t)))},${r2(draw.y0 + ((draw.y1 - draw.y0) * i) / 60)}`);
  }
  s.curve = { d: `M${cp.join(' L')}` };
  const mAvg = sat * sw(wetMean(t));
  const mOut = sat * sw(wetPly(0, t));
  const xAvg = r2(prof.x0 + prof.sx * mAvg);
  s.avg = { x1: xAvg, x2: xAvg, opacity: k === 0 ? 0 : 1 };
  s.avgT = { x: r2(xAvg + 5), opacity: k === 0 ? 0 : r2(Math.max(1 - full / 0.06, clamp01((full - 0.96) / 0.03))) }; // hidden while it goes past the curve and the saturated line
  s.water = { opacity: r2(water) };
  const Y = (T: number) => r2(temp.y0 - temp.sy * (T - temp.t0));
  const column = (key: string, m: number, op: number) => {
    const tg = wetTg(m);
    const lim = tg - margin;
    s[`bar${key}`] = { y: Y(lim), height: r2(temp.y0 - Y(lim)), fill: lim > faceT ? 'var(--rd-ok)' : 'var(--rd-accent)', opacity: r2(op) };
    s[`tg${key}`] = { y1: Y(tg), y2: Y(tg), opacity: r2(op) };
    s[`tg${key}T`] = { text: `Tg ${tg.toFixed(0)}`, y: r2(Y(tg) + 4), opacity: r2(op) };
    // Keep the label clear of the dashed face line: within 11 px it sits 11 px from the line, on its own side, and it
    // crosses the line on a steep ramp when the bar top passes it.
    const d = Y(lim) - Y(faceT);
    const off = Math.abs(d) >= 11 ? d : Math.abs(d) < 1 ? 11 * d : Math.sign(d) * 11;
    s[`lim${key}T`] = { text: `limit ${lim.toFixed(0)}`, y: r2(Y(faceT) + off + 4), opacity: r2(op) };
    return { tg, lim };
  };
  const A = column('A', mAvg, 1);
  const B = column('B', mOut, colB);
  s.colBT = { opacity: r2(colB) };
  s.face = { y1: Y(faceT), y2: Y(faceT) };
  const cool = (face[0] - faceT) / (face[0] - face[1]); // step 4: the external insulation cools the face
  s.faceT = { text: `hot face ${face[0]} °C`, y: r2(Y(faceT) - 7), opacity: r2(1 - clamp01(cool / 0.03)) };
  s.faceI = { opacity: r2(seg(cool, 0.95, 1)) };
  s.note = { opacity: r2(note) };
  const days = t / 86400;
  const tl = days < 45 ? `${Math.round(days)} ${Math.round(days) === 1 ? 'day' : 'days'}` : t < year * 0.999 ? `${Math.round(days / 30.44)} months` : '1 year';
  let rd: string;
  if (k === 0) rd = `dry: Tg ${A.tg.toFixed(0)} °C, limit ${A.lim.toFixed(0)} °C, face ${face[0]} °C`;
  else if (k === 1) rd = `${tl} · wall average ${mAvg.toFixed(2)}% · limit ${A.lim.toFixed(0)} °C`;
  else if (k === 2) rd = `outer ply ${mOut.toFixed(2)}%: Tg ${B.tg.toFixed(0)} °C, limit ${B.lim.toFixed(0)} °C`;
  else if (u < 0.5) rd = `${full < 0.999 ? 'to saturation' : 'saturated'}, ${mOut.toFixed(2)}%: Tg ${B.tg.toFixed(0)} °C, limit ${B.lim.toFixed(0)} °C`;
  else rd = `face ${faceT.toFixed(0)} °C, limit ${B.lim.toFixed(0)} °C`;
  s.rd = { text: rd };
  return s;
}

// ---------------------------------------------------------------------------------------------------------------------
// 70. A clamped contact that does not slide still slips at its edge, where fretting cracks start (fundamentals/fatigue)
// ---------------------------------------------------------------------------------------------------------------------
// FrettingEdge. Hertz and Cattaneo–Mindlin for a sphere on a flat of the same steel (Johnson, Contact Mechanics,
// sections 4.2 and 7.2): a = (3PR/4E*)^(1/3) with E* = E/2(1 − ν²), p0 = 3P/(2πa²), the stick radius
// c = a·(1 − Q/μP)^(1/3), the shear μp0·[√(1 − r²/a²) − (c/a)·√(1 − r²/c²)] inside c and μp outside it, and the
// tangential displacement δ = (3μP/16a)·(2(2 − ν)/G)·[1 − (1 − Q/μP)^(2/3)]. Unloading and reloading follow Masing:
// δ(Q) = δ* − 2·δ((Q* − Q)/2), and the shear the same way. Steel, R = 50 mm, P = 1 kN, μ = 0.6 and the ±300 N side
// load are for this example only.
export const FRET = {
  ms: [6500, 8500, 10000, 10500],
  E: 200e3, // MPa
  nu: 0.3,
  R: 50, // mm
  P: [1000, 2000], // N: the clamp, and twice the clamp
  mu: 0.6,
  Qa: 300, // N: the amplitude of the side load
  plan: { cx: 140, cy: 172, r: 86 }, // px: the contact seen from above, with r = a at the first clamp
  side: { cx: 425, y: 120, a: 95, R: 250, x0: 290, x1: 560, top: 58, plate: 26 }, // px: the view along a diameter
  trac: { y: 232, s: 0.05 }, // px: the baseline of the pressure and the shear, and px for each MPa
  loop: { cx: 728, cy: 172, sx: 36, sy: 0.22 }, // px: the origin, and px for each µm and for each N
};
/** The contact radius a (mm) and the peak pressure p0 (MPa) at the clamp P (N). */
export function fretHertz(P: number) {
  const { E, nu, R } = FRET;
  const Es = E / (2 * (1 - nu * nu));
  const a = Math.cbrt((3 * P * R) / (4 * Es));
  return { a, p0: (3 * P) / (2 * Math.PI * a * a) };
}
/** The stick radius ÷ a at the side load Q (N), rising from zero, at the clamp P (N). */
export const fretStick = (Q: number, P: number) => Math.cbrt(Math.max(0, 1 - Math.abs(Q) / (FRET.mu * P)));
/** The tangential displacement (µm) at the side load Q (N), rising from zero, at the clamp P (N). */
export function fretDelta(Q: number, P: number) {
  const { E, nu, mu } = FRET;
  const G = E / (2 * (1 + nu));
  const { a } = fretHertz(P);
  const K = ((3 * mu * P) / (16 * a)) * ((2 * (2 - nu)) / G) * 1000;
  return Math.sign(Q) * K * (1 - fretStick(Q, P) ** 2);
}
/** On the loop of amplitude Qa: the displacement (µm) at Q, going down from +Qa (dir −1) or up from −Qa (dir 1). */
export const fretLoop = (Q: number, Qa: number, P: number, dir: number) =>
  dir < 0 ? fretDelta(Qa, P) - 2 * fretDelta((Qa - Q) / 2, P) : -fretDelta(Qa, P) + 2 * fretDelta((Qa + Q) / 2, P);
/** The shear (MPa) at r (mm) at the side load Q (N), rising from zero, with the sign of Q. */
export function fretShear(r: number, Q: number, P: number) {
  const { a, p0 } = fretHertz(P);
  if (Math.abs(r) >= a || Q === 0) return 0;
  const c = a * fretStick(Q, P);
  let q = FRET.mu * p0 * Math.sqrt(1 - (r * r) / (a * a));
  if (Math.abs(r) < c) q -= FRET.mu * p0 * (c / a) * Math.sqrt(1 - (r * r) / (c * c));
  return Math.sign(Q) * q;
}
/** How far the loop is open at Q = 0 (µm): the slip that each cycle leaves. */
export const fretWidth = (Qa: number, P: number) => fretLoop(0, Qa, P, -1) - fretLoop(0, Qa, P, 1);
/** The loop of amplitude Qa at the clamp P, from +Qa, for the fraction g of one cycle (Q = Qa·cos 2πg). */
const fretTrace = (Qa: number, P: number, g: number) => {
  const { loop } = FRET;
  const m = Math.max(1, Math.ceil(80 * g));
  const pts: string[] = [];
  for (let i = 0; i <= m; i++) {
    const ph = 2 * Math.PI * ((g * i) / m);
    const Q = Qa * Math.cos(ph);
    const d = fretLoop(Q, Qa, P, Math.sin(ph) > 1e-9 || ph < 1e-9 ? -1 : 1);
    pts.push(`${r2(loop.cx + loop.sx * d)},${r2(loop.cy - loop.sy * Q)}`);
  }
  return `M${pts.join(' L')}`;
};
const FR_TEXT = ['Clamp a pad on a plate', 'A side load slips the edge first', 'Each cycle, the edge rubs', 'Shrink the slip, peen and test the joint'];

export function fretting(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const { P: PP, mu, Qa, plan, side, trac, loop } = FRET;
  const s: State = { stat: { text: FR_TEXT[k] } };
  let P = PP[0];
  let Q = 0;
  let dir = 0; // 0: rising from zero; −1: going down from +Qa; 1: going up from −Qa
  let moving = false; // the side load is changing, so the ring slips now
  let ringAll = 0; // the ring that slips in a cycle is known
  let traceA = 0; // how much of the loop at the first clamp is drawn
  let traceB = 0; // and at twice the clamp
  let virgin = 0; // how far up the first loading curve is drawn (0..1 of Qa)
  let crack = 0;
  let peen = 0;
  let shearOp = 1;
  let rd: string;
  if (k === 0) {
    P = Math.max(1, PP[0] * ease(seg(u, 0.05, 0.5)));
  } else if (k === 1) {
    Q = Qa * ease(seg(u, 0.08, 0.8));
    moving = u > 0.08 && u < 0.8;
    virgin = Q / Qa;
  } else if (k === 2) {
    const v = seg(u, 0.04, 0.94);
    const ph = 4 * Math.PI * v;
    Q = Qa * Math.cos(ph);
    dir = Math.sin(ph) >= 0 ? -1 : 1;
    moving = v > 0 && v < 1;
    ringAll = 1;
    virgin = 1;
    traceA = Math.min(1, 2 * v);
    crack = ease(seg(u, 0.55, 0.7));
  } else {
    traceA = 1;
    crack = 1 - ease(seg(u, 0.1, 0.3)); // the redesigned joint is a new joint: the crack of step 3 goes
    if (u < 0.08) {
      // back to no side load, along the loop
      Q = Qa * (1 - ease(seg(u, 0, 0.08)));
      dir = -1;
      moving = true;
      ringAll = 1;
      virgin = 1;
      shearOp = 1 - ease(seg(u, 0.04, 0.08));
    } else {
      P = lerp(PP[0], PP[1], ease(seg(u, 0.1, 0.35)));
      shearOp = ease(seg(u, 0.36, 0.4));
      if (u >= 0.38 && u < 0.5) {
        Q = Qa * ease(seg(u, 0.38, 0.5));
        moving = true;
        virgin = Q / Qa;
      } else if (u >= 0.5) {
        const v = seg(u, 0.5, 0.86);
        const ph = 2 * Math.PI * v;
        Q = Qa * Math.cos(ph);
        dir = Math.sin(ph) >= 0 ? -1 : 1;
        moving = v > 0 && v < 1;
        ringAll = 1;
        virgin = 1;
        traceB = v;
      }
      peen = ease(seg(u, 0.86, 0.96));
    }
  }
  const { a, p0 } = fretHertz(P);
  const a0 = fretHertz(PP[0]).a;
  // the stick radius ÷ a now, and at the ends of the cycle
  const cNow = dir === 0 ? fretStick(Q, P) : fretStick(dir < 0 ? (Qa - Q) / 2 : (Qa + Q) / 2, P);
  const cMin = ringAll ? fretStick(Qa, P) : cNow;
  const sg = dir === 0 ? 1 : -dir; // the direction of the slip now: + while the load rises
  // seen from above
  const ap = plan.r * (a / a0);
  s.cont = { r: r2(ap) };
  s.ring = { r: r2((ap * (1 + cMin)) / 2), 'stroke-width': r2(ap * (1 - cMin)), opacity: k === 0 ? 0 : 0.3 };
  const wNow = ap * (1 - cNow);
  s.ringNow = { r: r2((ap * (1 + cNow)) / 2), 'stroke-width': r2(wNow), opacity: moving ? 0.8 : 0 };
  const rm = (ap * (1 + cNow)) / 2;
  const arrOp = moving && wNow > 3 ? 1 : 0;
  s.arrT = { d: `M${r2(plan.cx - 9 * sg)},${r2(plan.cy - rm)} H${r2(plan.cx + 9 * sg)}`, opacity: arrOp };
  s.arrB = { d: `M${r2(plan.cx - 9 * sg)},${r2(plan.cy + rm)} H${r2(plan.cx + 9 * sg)}`, opacity: arrOp };
  s.stickT = { opacity: k === 0 ? 0 : 1 };
  s.ringT = { y: r2(plan.cy - ap - 10), opacity: k === 0 || ap * (1 - cMin) < 2 ? 0 : 1 };
  // along a diameter
  const as = side.a * (a / a0);
  const sc = as / a; // px for each mm
  const bot: string[] = [];
  for (let i = 0; i <= 54; i++) {
    const x = side.x0 + ((side.x1 - side.x0) * i) / 54;
    const d2 = (x - side.cx) ** 2;
    bot.push(`${r2(x)},${r2(side.y - (d2 > as * as ? (d2 - as * as) / (2 * side.R) : 0))}`);
  }
  s.pad = { d: `M${side.x0},${side.top} L${bot.join(' L')} L${side.x1},${side.top} Z` };
  s.stickL = { x1: r2(side.cx - as * cNow), x2: r2(side.cx + as * cNow) };
  s.slipL = { d: `M${r2(side.cx - as)},${side.y} H${r2(side.cx - as * cNow)} M${r2(side.cx + as * cNow)},${side.y} H${r2(side.cx + as)}`, opacity: moving ? 1 : 0.35 };
  const pl = 22 * (P / PP[0]);
  s.parr = { d: `M${side.cx},${r2(side.top - 4 - pl)} V${side.top - 4}`, opacity: P > 20 ? 1 : 0 };
  s.parrT = { text: `P ${(P / 1000).toFixed(1)} kN`, opacity: P > 20 ? 1 : 0 };
  s.qarr = { d: `M${side.cx},88 H${r2(side.cx + 0.15 * Q)}`, opacity: Math.abs(Q) > 8 ? 1 : 0 };
  s.qarrT = { x: r2(side.cx + 0.15 * Q + (Q >= 0 ? 6 : -14)), opacity: Math.abs(Q) > 8 ? 1 : 0 };
  s.crack = { d: `M${r2(side.cx + as)},${side.y} l-6,16`, opacity: r2(crack) };
  s.crackT = { opacity: r2(crack) };
  s.peen = { opacity: r2(0.6 * peen) };
  s.peenT = { opacity: r2(peen) };
  // the pressure and the shear along the diameter
  const pp: string[] = [];
  const qq: string[] = [];
  // the points (mm), equal steps of θ in x = R·sin θ: close together at the edge of the contact and at the edge of the
  // stick zone (now, and at the end of the cycle), where the curves are steep, with a point exactly at each edge
  const xs = [a, a * cNow, a * cMin].flatMap((R) => Array.from({ length: 49 }, (_, i) => R * Math.sin((Math.PI * (i - 24)) / 48)));
  for (const x of xs.sort((x1, x2) => x1 - x2)) {
    const X = r2(side.cx + x * sc);
    pp.push(`${X},${r2(trac.y - trac.s * p0 * Math.sqrt(Math.max(0, 1 - (x * x) / (a * a))))}`);
    let q: number;
    if (dir === 0) q = fretShear(x, Q, P);
    else if (dir < 0) q = fretShear(x, Qa, P) - 2 * fretShear(x, (Qa - Q) / 2, P);
    else q = -fretShear(x, Qa, P) + 2 * fretShear(x, (Qa + Q) / 2, P);
    qq.push(`${X},${r2(trac.y - trac.s * q)}`);
  }
  s.pres = { d: `M${pp.join(' L')}` };
  s.shear = { d: `M${qq.join(' L')}`, opacity: r2(shearOp) };
  // the loop: the side load against the displacement
  const vp: string[] = [];
  const Pv = traceB > 0 || (k === 3 && u >= 0.38) ? PP[1] : PP[0];
  for (let i = 0; i <= 30; i++) {
    const q = (Qa * virgin * i) / 30;
    vp.push(`${r2(loop.cx + loop.sx * fretDelta(q, Pv))},${r2(loop.cy - loop.sy * q)}`);
  }
  s.virgin = { d: `M${vp.join(' L')}`, opacity: virgin > 0 && !(k === 3 && u >= 0.08 && u < 0.38) ? 1 : 0 };
  s.loopA = {
    d: fretTrace(Qa, PP[0], traceA),
    opacity: traceA > 0 ? 1 : 0,
    stroke: k === 3 ? 'var(--rd-muted)' : 'var(--rd-accent)',
    'stroke-dasharray': k === 3 ? '4 3' : 'none',
  };
  s.loopB = { d: fretTrace(Qa, PP[1], traceB), opacity: traceB > 0 ? 1 : 0 };
  const dNow = dir === 0 ? fretDelta(Q, P) : fretLoop(Q, Qa, P, dir);
  s.dot = { cx: r2(loop.cx + loop.sx * dNow), cy: r2(loop.cy - loop.sy * Q), opacity: k === 0 ? 0 : 1 };
  const slipPct = (100 * (1 - fretStick(ringAll ? Qa : Q, P) ** 2)).toFixed(0);
  if (k === 0) rd = `P ${(P / 1000).toFixed(2)} kN: a ${a.toFixed(2)} mm, p0 ${p0.toFixed(0)} MPa`;
  else if (k === 1) rd = `Q ${Q.toFixed(0)} N = ${(Q / (mu * P)).toFixed(2)} μP: ${slipPct} % of the area slips`;
  else if (k === 2) rd = `Q ±${Qa} N: δ ±${fretDelta(Qa, P).toFixed(2)} µm, open by ${fretWidth(Qa, P).toFixed(2)} µm`;
  else if (u < 0.36) rd = `P ${(P / 1000).toFixed(2)} kN: a ${a.toFixed(2)} mm, p0 ${p0.toFixed(0)} MPa`;
  else rd = `2 × clamp: ${slipPct} % slips, open by ${fretWidth(Qa, P).toFixed(2)} µm, p0 ${p0.toFixed(0)} MPa`;
  s.rd = { text: rd };
  return s;
}

// ---------------------------------------------------------------------------------------------------------------------
// 71. Radial pins share the end load only when their gaps close (motor/closures)
// ---------------------------------------------------------------------------------------------------------------------
// The radial-pin joint of the closure calculator, for this example only: 24 pins of 10 mm 4340 steel in single shear
// through the 16.5 mm D6AC joint ring and a 10 mm 7075-T73 closure skirt, with the end load of 10 MPa on a 300 mm seal
// (707 kN, 29.5 kN for each pin). Each pin is a spring with the single-shear flexibility of Hart-Smith in NASA CR-3710
// (1983, p. 10), with β = 1 for a simple shear pin. A pin carries load only after the closure has moved through its
// gap, and it yields in shear at 0.577·Fty·πd²/4, the shear yield of the calculator (elastic, then perfectly plastic).
// The gaps come from one random draw. Drilled separately, the holes are 10.10 to 10.14 mm, each anywhere in a position
// zone of Ø0.1 mm at MMC on its part, and the pins are 10 g6: by T = H - F every pin goes in. The axial gap of a pin is
// sqrt(R² - dx²) - dz (R: half the sum of its two clearances; dx, dz: the offset of the skirt hole from the case hole).
// The draw is typical: over 1500 draws the median of the most loaded pin at MEOP is 1.15 × F/n (5 to 95 %: 1.11 to
// 1.19), and this draw gives 1.14. Match drilled and line reamed to 10 H7, only the H7/g6 clearance stays. The case and the closure are rigid. The properties are those of materials.json, written
// out so that the figure does not load the materials file. For illustration only.
export const PINS = {
  ms: [3600, 5400, 5000, 5800],
  n: 24,
  d: 10, // mm
  t1: 16.5, // mm: the joint ring of the case
  t2: 10, // mm: the closure skirt
  E1: 205000, // MPa: D6AC
  E2: 72000, // MPa: 7075-T73
  Ef: 205000, // MPa: 4340
  nuF: 0.29, // 4340
  fty: 1180, // MPa: 4340
  beta: 1, // the share of the pin moment taken by uneven bearing: 1 for a simple shear pin (CR-3710)
  p: 10, // MPa: MEOP
  ds: 300, // mm: the seal diameter
  // drilled separately in each part: pins 10 g6, holes 10.10 to 10.14, position Ø0.1 at MMC on each part. By the
  // floating fastener formula T = H - F = 10.100 - 9.995 = 0.105 ≥ 0.1, so every pin goes in.
  pin: [9.986, 9.995], // mm: 10 g6
  hole: [10.1, 10.14], // mm
  pos: 0.1, // mm: the diameter of the position zone of each hole
  holeM: [10.0, 10.015], // mm: 10 H7, drilled and line reamed through the case and the skirt together
  seed: 1046,
  plot: { x0: 48, x1: 330, y0: 396, y1: 66, pMax: 2, fMax: 60 },
  bars: { x0: 436, pitch: 16.6, w: 10, y0: 200, h: 118, gs: 200 }, // h: px for the yield load; gs: px for each mm of gap
  // three pins in section: the first to touch, a middle one and the last (px; gs: px for each mm of gap)
  view: { pins: [9, 12, 15], cx: [500, 636, 772], w: 62, y: 296, t1: 56, t2: 40, d: 34, gs: 100, clr: 15 },
};
/**
 * The stiffness of one pin joint in single shear, N/mm: Hart-Smith (NASA CR-3710, p. 10),
 * δ/P = 2(t1 + t2)/(3·Gb·Ab) + [2(t1 + t2)/(t1·t2·Eb) + 1/(t1·E1) + 1/(t2·E2)]·(1 + 3β).
 */
export const pinK = () => {
  const { d, t1, t2, E1, E2, Ef, nuF, beta } = PINS;
  const Ab = (Math.PI * d * d) / 4;
  const Gb = Ef / (2 * (1 + nuF));
  const c = (2 * (t1 + t2)) / (3 * Gb * Ab) + ((2 * (t1 + t2)) / (t1 * t2 * Ef) + 1 / (t1 * E1) + 1 / (t2 * E2)) * (1 + 3 * beta);
  return 1 / c;
};
/** The shear yield load of one pin, N. */
export const pinYield = () => (0.577 * PINS.fty * Math.PI * PINS.d ** 2) / 4;
/** The end load at the pressure p (MPa), N. */
export const pinEnd = (p: number) => (p * Math.PI * PINS.ds ** 2) / 4;
const pinGapCache: Record<string, number[]> = {};
/** The gap of each pin in the direction of the load (mm; the smallest is zero), drilled apart or match drilled. */
export function pinGaps(match: boolean): number[] {
  const key = match ? 'm' : 'a';
  if (pinGapCache[key]) return pinGapCache[key];
  const r = rng(PINS.seed);
  const u = ([a, b]: number[]) => a + (b - a) * r();
  // the offset of a hole that is anywhere in its position zone: [circumferential, axial]
  const off = () => {
    let x: number;
    let y: number;
    let it = 0;
    do {
      x = 2 * r() - 1;
      y = 2 * r() - 1;
    } while (x * x + y * y > 1 && ++it < 100);
    return [(PINS.pos / 2) * x, (PINS.pos / 2) * y];
  };
  // the axial travel before a pin bears on both holes: g = sqrt(R² - dx²) - dz, with R = half the sum of the two
  // clearances and (dx, dz) the offset of the skirt hole from the case hole (pins.md, from US 6,148,494 eq. 2)
  const g0 = Array.from({ length: PINS.n }, () => {
    const d = u(PINS.pin);
    const hs = match ? PINS.holeM : PINS.hole;
    const R = (u(hs) - d + (u(hs) - d)) / 2;
    const [ax, az] = off();
    const [bx, bz] = off();
    const dx = match ? 0 : bx - ax;
    const dz = match ? 0 : bz - az;
    return Math.sqrt(Math.max(0, R * R - dx * dx)) - dz;
  });
  const m = Math.min(...g0);
  pinGapCache[key] = g0.map((x) => x - m);
  return pinGapCache[key];
}
export type PinLoads = { f: number[]; u: number };
/** The load on each pin (N) and the movement of the closure (mm) under the end load F (N). */
export function pinLoads(g: number[], F: number): PinLoads {
  const k = pinK();
  const Py = pinYield();
  const Fc = Math.min(Math.max(F, 0), g.length * Py * (1 - 1e-6));
  let lo = 0;
  let hi = Math.max(...g) + Fc / k + 1;
  for (let it = 0; it < 70; it++) {
    const u = (lo + hi) / 2;
    const S = g.reduce((s, gi) => s + Math.min(Py, k * Math.max(0, u - gi)), 0);
    if (S > Fc) hi = u;
    else lo = u;
  }
  const u = (lo + hi) / 2;
  return { f: g.map((gi) => Math.min(Py, k * Math.max(0, u - gi))), u };
}
/** The pressure, as a fraction of MEOP, at which the first pin yields. */
export function pinFirstYield(g: number[]): number {
  const Py = pinYield();
  let lo = 0;
  let hi = g.length * Py;
  for (let it = 0; it < 60; it++) {
    const F = (lo + hi) / 2;
    if (Math.max(...pinLoads(g, F).f) >= Py * (1 - 1e-9)) hi = F;
    else lo = F;
  }
  return hi / pinEnd(PINS.p);
}
/** The load on the most loaded pin ÷ F/n at the pressure pr (a fraction of MEOP). */
export const pinPeak = (g: number[], pr: number) => {
  const F = pinEnd(PINS.p) * pr;
  return Math.max(...pinLoads(g, F).f) / (F / g.length);
};
type PinCurve = { pr: number; f: number }[];
const pinCurveCache: Record<string, PinCurve> = {};
/** The load on the most loaded pin (N) against the pressure (a fraction of MEOP), up to the first yield. */
export function pinCurve(match: boolean): PinCurve {
  const key = match ? 'm' : 'a';
  if (pinCurveCache[key]) return pinCurveCache[key];
  const g = pinGaps(match);
  const fy = pinFirstYield(g);
  // closer points at low pressure, where the curve bends
  const prs = Array.from({ length: 81 }, (_, i) => fy * (i / 80) ** 1.6);
  pinCurveCache[key] = prs.map((pr) => ({ pr, f: Math.max(...pinLoads(g, pinEnd(PINS.p) * pr).f) }));
  return pinCurveCache[key];
}
const pnX = (pr: number) => PINS.plot.x0 + ((PINS.plot.x1 - PINS.plot.x0) * pr) / PINS.plot.pMax;
const pnY = (fN: number) => PINS.plot.y0 - ((PINS.plot.y0 - PINS.plot.y1) * fN) / 1000 / PINS.plot.fMax;
export const pinPlot = { X: pnX, Y: pnY, bx: (i: number) => PINS.bars.x0 + i * PINS.bars.pitch };
/** The path of a curve up to the pressure pr. */
const pnPath = (c: PinCurve, pr: number) => {
  if (pr <= 0) return 'M0,0';
  const pts = c.filter((q) => q.pr < pr).map((q) => `${r2(pnX(q.pr))},${r2(pnY(q.f))}`);
  const j = c.findIndex((q) => q.pr >= pr);
  const end = j < 0 ? c[c.length - 1] : j === 0 ? c[0] : { pr, f: lerp(c[j - 1].f, c[j].f, (pr - c[j - 1].pr) / (c[j].pr - c[j - 1].pr || 1)) };
  pts.push(`${r2(pnX(Math.min(pr, end.pr)))},${r2(pnY(end.f))}`);
  return `M${pts.join(' L')}`;
};
const PN_TEXT = ['Each pin has its own gap', 'The pins touch one by one', 'The first pin yields early', 'Drill the case and skirt together'];

export function pins(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const { n, bars } = PINS;
  const Py = pinYield();
  const F1 = pinEnd(PINS.p);
  const pAll = (n * Py) / F1; // the F/n hand check: every pin at its yield
  const gA = pinGaps(false);
  const gM = pinGaps(true);
  const fyA = pinFirstYield(gA);
  const fyM = pinFirstYield(gM);
  let pr = 0; // the pressure ÷ MEOP
  let mix = 0; // the gaps: 0 drilled apart, 1 match drilled
  let gapIn = 1; // the gap bars grow in during step 1
  let loadOp = 1; // the load bars
  let drawA = 0; // the pressure up to which each curve is drawn
  let drawM = 0;
  let drawE = 0; // and the F/n line
  let old = false; // step 4: the old joint, unloading
  let back = 0;
  if (k === 0) gapIn = ease(seg(u, 0.1, 0.6));
  else if (k === 1) {
    pr = seg(u, 0.05, 0.92) ** 2.4; // slow at first, because the gaps close below 0.15 of MEOP
    drawA = pr;
    drawE = pr;
  } else if (k === 2) {
    const v = ease(seg(u, 0.05, 0.85));
    pr = lerp(1, fyA, v);
    drawA = pr;
    drawE = lerp(1, pAll, v); // the hand check runs on to its yield
  } else {
    drawA = fyA;
    drawE = pAll;
    // a new joint, match drilled: the loads of the old joint go and its gaps come back, the gaps shrink to the
    // clearances, then the pressure comes on again, up to the first yield
    old = u < 0.12;
    loadOp = old ? 1 - ease(seg(u, 0, 0.1)) : 1;
    back = ease(seg(u, 0.02, 0.12));
    pr = old ? fyA : lerp(0, fyM, ease(seg(u, 0.36, 0.92)));
    mix = ease(seg(u, 0.14, 0.34));
    drawM = old ? 0 : pr;
  }
  const g = gA.map((x, i) => lerp(x, gM[i], mix));
  const F = F1 * pr;
  const L = pinLoads(g, F);
  const s: State = { stat: { text: PN_TEXT[k] } };
  let nTouch = 0;
  for (let i = 0; i < n; i++) {
    const f = L.f[i];
    if (f > 0) nTouch++;
    const yld = f >= Py * 0.999;
    const H = (bars.h * f) / Py;
    s[`pb${i}`] = { y: r2(bars.y0 - H), height: r2(H), fill: yld ? 'var(--rd-accent)' : 'var(--rd-blue)', opacity: r2(loadOp) };
    const open = old ? lerp(0, gA[i], back) : Math.max(0, g[i] - L.u);
    s[`pg${i}`] = { height: r2(bars.gs * open * gapIn) };
    // the section of this pin: it touches the case ring, and the skirt comes from the left through the open gap
    const V = PINS.view, v = V.pins.indexOf(i);
    if (v < 0) continue;
    const R = V.d / 2, clr = lerp(V.clr, V.gs * (PINS.holeM[1] - PINS.pin[0]), mix); // the clearance in each hole
    const arrow = r2(9 + (V.w - R - 12) * (f / Py)), show = r2(loadOp * seg(f / Py, 0.02, 0.06));
    s[`vs${v}`] = { transform: `translate(${r2(-V.gs * open)} 0)` };
    s[`vc${v}`] = s[`vd${v}`] = { width: r2(V.w + 4 - R - clr) };
    s[`ve${v}`] = s[`vf${v}`] = { x: r2(R + clr) };
    s[`vp${v}`] = { fill: yld ? 'var(--rd-accent)' : 'var(--rd-blue)', opacity: r2(loadOp * (0.25 * seg(f / Py, 0, 0.03) + (0.7 * f) / Py)) };
    s[`va${v}`] = { x1: r2(-R - arrow), opacity: show };
    s[`vb${v}`] = { x1: r2(R + arrow), opacity: show };
    s[`vn${v}`] = { text: k === 3 && !old ? `pin ${i + 1}` : ['first to touch', 'a middle pin', 'last to touch'][v] };
    s[`vt${v}`] = { text: f > 50 && !old ? `${(f / 1000).toFixed(1)} kN` : `gap ${Math.round(1000 * open)} µm`, fill: yld && !old ? 'var(--rd-accent)' : 'var(--rd-ink)' };
  }
  const avg = F / n;
  const yAvg = bars.y0 - (bars.h * avg) / Py;
  s.avgL = { y1: r2(yAvg), y2: r2(yAvg), opacity: pr > 0.02 ? 1 : 0 };
  s.avgT = { y: r2(Math.min(bars.y0 - 2, Math.max(bars.y0 - bars.h + 19, yAvg + 4))), opacity: pr > 0.02 ? 1 : 0 };
  // the plot
  s.cA = { d: pnPath(pinCurve(false), drawA), opacity: drawA > 0 ? 1 : 0 };
  s.cAvg = { d: drawE > 0 ? `M${pnX(0)},${pnY(0)} L${r2(pnX(drawE))},${r2(pnY((F1 * drawE) / n))}` : 'M0,0', opacity: drawE > 0 ? 1 : 0 };
  s.cM = { d: pnPath(pinCurve(true), drawM), opacity: drawM > 0 ? 1 : 0 };
  const fNow = Math.max(...L.f);
  s.dotA = { cx: r2(pnX(pr)), cy: r2(pnY(fNow)), opacity: (k === 1 || k === 2) && pr > 0 ? 1 : 0 };
  s.dotM = { cx: r2(pnX(pr)), cy: r2(pnY(fNow)), opacity: k === 3 && drawM > 0 ? 1 : 0 };
  s.dotAvg = { cx: r2(pnX(pr)), cy: r2(pnY(avg)), opacity: (k === 1 || k === 2 || (k === 3 && drawM > 0)) && pr > 0 ? 1 : 0 };
  const showA = k === 3 || (k === 2 && pr >= fyA * 0.999);
  s.fyA = { cx: r2(pnX(fyA)), opacity: showA ? 1 : 0 };
  s.fyAT = { x: r2(pnX(fyA) - 7), text: fyA.toFixed(2), opacity: showA ? 1 : 0 };
  const showE = k === 3 || (k === 2 && drawE >= pAll * 0.999);
  const showM = k === 3 && !old && pr >= fyM * 0.999;
  s.fyE = { cx: r2(pnX(pAll)), opacity: showE ? 1 : 0 };
  s.fyET = { x: r2(pnX(pAll) + 7), text: pAll.toFixed(2), opacity: showE && !showM ? 1 : 0 };
  s.fyM = { cx: r2(pnX(fyM)), opacity: showM ? 1 : 0 };
  s.fyMT = { x: r2(pnX(fyM) + 7), text: fyM.toFixed(2), opacity: showM ? 1 : 0 };
  s.legM = { opacity: k === 3 && !old ? r2(ease(seg(u, 0.14, 0.3))) : 0 };
  // the names of the curves come with their curves
  s.labA = { opacity: r2(seg(drawA, 0.6, 0.8)) };
  s.labE = { opacity: r2(seg(drawE, 0.7, 0.9)) };
  const um = (x: number) => (1000 * x).toFixed(0);
  let rd: string;
  if (k === 0) rd = `24 pins · gaps 0 to ${um(Math.max(...gA))} µm: holes 10.10 to 10.14, position Ø0.1 on each part`;
  else if (k === 1) rd = pr < 0.02 ? 'no pressure yet' : `${pr.toFixed(2)} × MEOP · ${nTouch} of 24 pins touch · the most loaded pin: ${(fNow / avg).toFixed(2)} × F/n`;
  else if (k === 2) rd = pr < fyA * 0.999 ? `${pr.toFixed(2)} × MEOP · the most loaded pin: ${(fNow / avg).toFixed(2)} × F/n` : `the first pin yields at ${fyA.toFixed(2)} × MEOP · the F/n check: ${pAll.toFixed(2)}`;
  else rd = u < 0.36 ? `match drilled: gaps 0 to ${um(Math.max(...gM))} µm` : `match drilled: ${pinPeak(gM, 1).toFixed(2)} × F/n at MEOP · first yield at ${fyM.toFixed(2)}`;
  s.rd = { text: rd };
  return s;
}

// ---------------------------------------------------------------------------------------------------------------------
// 72. An anodic coat cracks, and the cracks grow into the metal (materials/coatings)
// ---------------------------------------------------------------------------------------------------------------------
// A section of the surface of a 7075-T6 part, about 400 µm wide. The etch before the anodise dissolves the
// intermetallic particles at the surface and leaves pits; then a hard (Type III) anodic coat grows 30 µm, about half of it
// outward (MIL-A-8625). Under a cyclic bending load, the hard, brittle oxide cracks and the cracks stop at the metal
// (Winter and Lampke, Coatings 2022). A crack over a pit grows into the metal with no time spent to start a crack (Su et
// al., Materials 2023). The endurance limits at 10^7 cycles in rotating bending are those of Su et al. for 7075-T6: about
// 275 MPa bare, about 180 MPa with a 30 µm hard anodise, and about 300 and 400 MPa when micro-shot peened at a low and a
// high intensity before the anodise. The geometry of the pits, the cracks and the peened layer is schematic. For
// illustration only.
export const ANOD = {
  ms: [4400, 4600, 4800, 5400],
  y0: 128, // px: the surface before the anodise
  s: 1.2, // px for each µm
  film: 30, // µm
  out: 0.5, // the part of the coat that grows outward
  x0: 20,
  x1: 500,
  bot: 290,
  pits: [
    { x: 95, d: 12, w: 9 },
    { x: 230, d: 20, w: 10 },
    { x: 370, d: 9, w: 8 },
  ], // µm deep, px wide
  cracks: [
    { x: 58, th: 0.62 },
    { x: 124, th: 0.78 },
    { x: 178, th: 0.5 },
    { x: 230, th: 0.36 },
    { x: 286, th: 0.86 },
    { x: 334, th: 0.56 },
    { x: 410, th: 0.7 },
    { x: 462, th: 0.92 },
  ], // th: the fraction of the peak load at which each crack opens
  deep: 104, // µm: the depth of the crack in the metal at the end of step 3
  stuck: 10, // µm: the crack in the peened part, one segment of the zigzag
  peen: 80, // µm: the depth of the compressive layer, schematic
  end: { bare: 275, anod: 180, lowPeen: 300, highPeen: 400 }, // MPa at 10^7 cycles, Su et al. (2023)
  chart: { x0: 600, y0: 250, sy: 0.4044, bx: [640, 698, 756, 814], bw: 36 },
};
/** The debit of the hard anodise on the endurance limit, as a fraction. */
export const anodDebit = () => 1 - ANOD.end.anod / ANOD.end.bare;
const anPit = (x: number, etch: number) =>
  ANOD.pits.reduce((s, p) => s + ANOD.s * p.d * etch * Math.exp(-(((x - p.x) / p.w) ** 2)), 0);
/** The interface between the metal and the coat (px), and the outer face of the coat, at x. */
export const anodFaces = (x: number, etch: number, g: number) => {
  const { y0, s, film, out } = ANOD;
  const pit = anPit(x, etch);
  return { inner: y0 + s * film * (1 - out) * g + pit, outer: y0 - s * film * out * g + 0.5 * pit };
};
const anXs = Array.from({ length: 97 }, (_, i) => ANOD.x0 + ((ANOD.x1 - ANOD.x0) * i) / 96);
// the zigzag of the crack in the metal, px from its root
const AN_ZIG = [0, 3, -2, 4, -1, 3, -3, 2, 0, 3, -2];
const anCrack = (x: number, y: number, depth: number) => {
  const pts = [`${r2(x)},${r2(y)}`];
  const step = 12;
  for (let i = 1; i * step <= depth + step; i++) {
    const dy = Math.min(i * step, depth);
    // a part of a segment moves sideways only by its part, so that the tip never ends in a hook
    const side = lerp(AN_ZIG[(i - 1) % AN_ZIG.length], AN_ZIG[i % AN_ZIG.length], dy / step - i + 1);
    pts.push(`${r2(x + side)},${r2(y + dy)}`);
    if (dy >= depth) break;
  }
  return `M${pts.join(' L')}`;
};
const anBarY = (v: number) => ANOD.chart.y0 - ANOD.chart.sy * v;
export const anodPlot = { barY: anBarY, faces: anodFaces };
const AN_TEXT = ['The etch opens pits, then the oxide grows', 'Under load, the brittle oxide cracks', 'A crack grows into the metal', 'Peen first, keep the coat thin'];

export function anod(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const { y0, s, film, cracks, chart, end } = ANOD;
  let etch = 1; // the pits open
  let g = 1; // the coat grows
  let L = 0; // the bending load ÷ its peak
  let seen = 1; // the largest load so far ÷ the peak: the cracks open
  let deep = 0; // µm of crack in the metal
  let deepOp = 1;
  let peen = 0;
  let cyc = 0; // the load cycle
  let vAnod = end.bare; // the bar of the anodised part
  let anodOp = 0;
  let peenBars = 0;
  if (k === 0) {
    etch = ease(seg(u, 0.05, 0.4));
    g = ease(seg(u, 0.45, 0.95));
    seen = 0;
  } else if (k === 1) {
    const rise = seg(u, 0.05, 0.3);
    if (u < 0.3) {
      L = ease(rise);
      seen = L;
      cyc = rise > 0 ? 1 : 0;
    } else {
      const v = seg(u, 0.3, 0.95);
      L = 0.6 + 0.4 * Math.cos(2 * Math.PI * 3 * v);
      cyc = 1 + Math.min(3, Math.floor(3 * v + 0.5));
    }
  } else if (k === 2) {
    const v = seg(u, 0.04, 0.94);
    L = 0.6 + 0.4 * Math.cos(2 * Math.PI * 5 * v);
    deep = ANOD.deep * ease(seg(u, 0.08, 0.9));
    anodOp = ease(seg(u, 0.4, 0.5));
    vAnod = lerp(end.bare, end.anod, ease(seg(u, 0.5, 0.9)));
  } else {
    // a new part, peened before the etch and the anodise: the crack of step 3 goes
    deep = ANOD.deep;
    deepOp = 1 - ease(seg(u, 0, 0.12));
    peen = ease(seg(u, 0.12, 0.36));
    if (u > 0.4) {
      const v = seg(u, 0.4, 0.94);
      L = 0.6 + 0.4 * Math.cos(2 * Math.PI * 3 * v);
    }
    anodOp = 1;
    vAnod = end.anod;
    peenBars = ease(seg(u, 0.36, 0.8));
  }
  const st: State = { stat: { text: AN_TEXT[k] } };
  // the metal, the coat and the particles that the etch dissolves
  const inner = anXs.map((x) => `${r2(x)},${r2(anodFaces(x, etch, g).inner)}`);
  const outer = anXs.map((x) => `${r2(x)},${r2(anodFaces(x, etch, g).outer)}`);
  st.metal = { d: `M${inner.join(' L')} L${ANOD.x1},${ANOD.bot} L${ANOD.x0},${ANOD.bot} Z` };
  st.coat = { d: `M${outer.join(' L')} L${[...inner].reverse().join(' L')} Z`, opacity: g > 0.01 ? 1 : 0 };
  ANOD.pits.forEach((pt, i) => {
    st[`part${i}`] = { opacity: r2(1 - etch) };
  });
  st.pitT = { opacity: k <= 1 && etch > 0.5 ? 1 : 0 };
  st.coatT = { opacity: r2(g) };
  // the cracks in the coat
  let nc = 0;
  cracks.forEach((c, i) => {
    const f = anodFaces(c.x, 1, 1);
    const open = k >= 1 && seen >= c.th;
    if (open) nc++;
    st[`fc${i}`] = { y1: r2(f.outer), y2: r2(f.inner), opacity: open ? 1 : 0, 'stroke-width': r2(1 + 1.6 * L) };
  });
  st.stopT = { opacity: k === 1 && nc > 2 ? 1 : 0 };
  // the crack in the metal, over the deepest pit
  const root = anodFaces(ANOD.pits[1].x, 1, 1).inner;
  const dNow = k === 3 && u >= 0.12 ? ANOD.stuck * peen : deep;
  st.deep = { d: dNow > 0.5 ? anCrack(ANOD.pits[1].x, root, s * dNow) : 'M0,0', opacity: k === 3 ? (u < 0.12 ? r2(deepOp) : r2(peen)) : dNow > 0.5 ? 1 : 0 };
  st.deepT = { opacity: k === 2 && deep > 30 ? 1 : 0 };
  st.peen = { y: r2(y0 + s * film * (1 - ANOD.out)), height: r2(s * ANOD.peen), opacity: r2(0.9 * peen) };
  st.peenT = { opacity: r2(peen) };
  // the load
  const a = 22 + 50 * L;
  st.arrL = { d: `M200,88 H${r2(200 - a)}`, opacity: L > 0.02 ? 1 : 0 };
  st.arrR = { d: `M300,88 H${r2(300 + a)}`, opacity: L > 0.02 ? 1 : 0 };
  st.loadT = { opacity: k >= 1 && !(k === 3 && u < 0.4) ? 1 : 0 };
  // the endurance limits
  const bar = (v: number) => ({ y: r2(anBarY(v)), height: r2(chart.sy * v) });
  st.bA = { ...bar(vAnod), opacity: r2(anodOp) };
  st.bAT = { y: r2(anBarY(vAnod) - 6), text: `${Math.round(vAnod)}`, opacity: r2(anodOp) };
  st.bL = { ...bar(end.lowPeen * peenBars), opacity: peenBars > 0 ? 1 : 0 };
  st.bLT = { y: r2(anBarY(end.lowPeen * peenBars) - 6), opacity: peenBars > 0.95 ? 1 : 0 };
  st.bH = { ...bar(end.highPeen * peenBars), opacity: peenBars > 0 ? 1 : 0 };
  st.bHT = { y: r2(anBarY(end.highPeen * peenBars) - 6), opacity: peenBars > 0.95 ? 1 : 0 };
  st.peenG = { opacity: peenBars > 0 ? 1 : 0 };
  st.bAG = { opacity: r2(anodOp) };
  let rd: string;
  if (k === 0) rd = g <= 0 ? `etch: pits up to ${Math.round(20 * etch)} µm deep where particles dissolve` : `anodise: ${Math.round(film * g)} µm of oxide, about half outward`;
  else if (k === 1) rd = cyc === 0 ? 'no load yet' : `load cycle ${cyc} · ${nc} cracks in the oxide · they stop at the metal`;
  else if (k === 2) rd = `a crack ${Math.round(deep)} µm into the metal · endurance ${end.bare} → ${Math.round(vAnod)} MPa`;
  else rd = `peened, then anodised: endurance about ${end.lowPeen} and ${end.highPeen} MPa`;
  st.rd = { text: rd };
  return st;
}

// ---------------------------------------------------------------------------------------------------------------------
// 73. Crevice corrosion: a stainless steel gap runs out of oxygen, turns acid, and its film breaks (materials/galvanic)
// ---------------------------------------------------------------------------------------------------------------------
// A washer on a stainless steel plate in seawater, the gap drawn many thousand times wider. The stages are those of the
// critical crevice solution model (Oldfield and Sutton; Kain, Lee and Scully, 1984): the oxygen in the gap is used up,
// metal ions hydrolyse and the pH falls while chloride moves in, then the passive film breaks. The critical pH for 316 is
// about 1.7 (Kain et al., Table II: 1.65 to 1.70 for three heats). In a wider gap the acid diffuses out and the pH levels
// off above the critical value. The time curves are schematic, for illustration only. Step 4: the critical crevice
// temperatures in 10 % ferric chloride (ASTM G48 Method B) from the ATI AL-6XN data book, Table 2, and the 35 °C lot test
// of KSC-SPEC-P-0027 for launch-pad tubing.
export const CREV = {
  ms: [4200, 5000, 6000, 5600],
  pH0: 8, // seawater, about 8
  o2: 7, // ppm of oxygen in seawater at equilibrium with air (Costa et al. 2023: 7 to 8)
  ccs: 1.7, // the critical pH for 316 (Kain et al. 1984)
  tight: { tauO: 0.1, t0: 0.35, tauH: 0.12, floor: 1.3 },
  wide: { tauO: 0.25, t0: 0.4, tauH: 0.16, floor: 2.6 },
  t2: 0.35, // the time at the end of step 2 (schematic)
  // the gap and the plate
  x0: 20,
  x1: 500,
  mouth: 190,
  top: 200, // the top of the plate
  gap: 12,
  bot: 262,
  n: 16, // cells in the gap
  attack: { x: 300, w: 70, d: 16 },
  // the chemistry plot
  plot: { x0: 562, x1: 842, oy0: 122, oy1: 76, py0: 158, sp: 15 },
  // ATI AL-6XN data book, Table 2, ASTM G48 B, 10 % FeCl3·6H2O, °C
  cct: [
    { a: '316', t: -3 },
    { a: '317', t: 2 },
    { a: '904L', t: 15 },
    { a: '2205', t: 20 },
    { a: '625', t: 38 },
    { a: 'AL-6XN', t: 43 },
  ],
  ksc: 35, // °C: the crevice test on each lot of AL-6XN and 254 SMO tubing (KSC-SPEC-P-0027)
  bars: { x0: 590, pitch: 42, w: 26, y0: 214, s: 2.6 },
};
type CrevGap = typeof CREV.tight;
/** Oxygen in the gap ÷ the seawater value, at the schematic time t (0 to 1). */
export const crevO2 = (g: CrevGap, t: number) => Math.exp(-t / g.tauO);
/** The pH in the gap at the schematic time t. */
export const crevPH = (g: CrevGap, t: number) =>
  t <= g.t0 ? CREV.pH0 : g.floor + (CREV.pH0 - g.floor) * Math.exp(-(t - g.t0) / g.tauH);
/** The time at which the pH in the gap reaches the critical value, or null if it never does. */
export const crevInit = (g: CrevGap) => {
  if (g.floor >= CREV.ccs) return null;
  return g.t0 + g.tauH * Math.log((CREV.pH0 - g.floor) / (CREV.ccs - g.floor));
};
const cvX = (t: number) => CREV.plot.x0 + (CREV.plot.x1 - CREV.plot.x0) * t;
const cvOY = (o: number) => CREV.plot.oy0 + (CREV.plot.oy1 - CREV.plot.oy0) * o;
const cvPY = (ph: number) => CREV.plot.py0 + CREV.plot.sp * (CREV.pH0 - ph);
const cvCurve = (f: (t: number) => number, y: (v: number) => number, t1: number) => {
  if (t1 <= 0) return 'M0,0';
  const pts: string[] = [];
  const n = Math.max(2, Math.ceil(80 * t1));
  for (let i = 0; i <= n; i++) {
    const t = (t1 * i) / n;
    pts.push(`${r2(cvX(t))},${r2(y(f(t)))}`);
  }
  return `M${pts.join(' L')}`;
};
const cvBarY = (t: number) => CREV.bars.y0 - CREV.bars.s * t;
export const crevPlot = { x: cvX, oy: cvOY, py: cvPY, barY: cvBarY };
// the plate top, with the attack under the washer
const cvXs = Array.from({ length: 61 }, (_, i) => CREV.x0 + ((CREV.x1 - CREV.x0) * i) / 60);
const cvTop = (x: number, a: number) => {
  const { attack, top } = CREV;
  const z = (x - attack.x) / attack.w;
  return top + attack.d * a * Math.exp(-(z * z) * (z < 0 ? 2.2 : 1));
};
// the oxygen dots: outside (fixed) and in the gap (at a fraction of the depth of the gap)
export const CV_O2_OUT: [number, number][] = [
  [48, 96], [96, 132], [62, 172], [140, 108], [128, 160], [226, 84], [262, 90], [484, 66], [482, 104], [168, 186], [36, 140],
];
export const CV_O2_IN = [0.04, 0.16, 0.29, 0.42, 0.55, 0.68, 0.81, 0.94];
// the chloride ions: from the water into the gap
const CV_CL: [number, number, number][] = [
  [70, 186, 0.2],
  [112, 176, 0.36],
  [150, 190, 0.5],
  [84, 154, 0.64],
  [128, 142, 0.78],
  [58, 120, 0.9],
];
const CV_TEXT = ['Salt water fills the gap', 'The gap runs out of oxygen', 'The gap turns acid, and the film breaks', 'Seal the gap, or choose more margin'];

export function crev(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const { tight, wide, mouth, x1, top, gap, n, plot, cct, bars, ccs, t2 } = CREV;
  const L = x1 - mouth;
  const tInit = crevInit(tight) as number;
  let fill = 1; // the water front in the gap
  let t = 0; // the schematic time
  let cells = 1; // the opacity of the water in the gap
  let seal = 0; // step 4: a new joint, installed wet with sealant
  let chart = 1;
  let barsG = 0;
  let kscOp = 0;
  if (k === 0) fill = ease(seg(u, 0.1, 0.8));
  else if (k === 1) t = t2 * seg(u, 0.05, 0.9);
  else if (k === 2) t = lerp(t2, 1, seg(u, 0.03, 0.92));
  else {
    t = 1;
    seal = ease(seg(u, 0.05, 0.3));
    cells = 1 - seal;
    chart = 1 - ease(seg(u, 0.05, 0.22));
    barsG = ease(seg(u, 0.25, 0.75));
    kscOp = ease(seg(u, 0.78, 0.9));
  }
  const o2 = crevO2(tight, t);
  const pH = crevPH(tight, t);
  const acid = (CREV.pH0 - pH) / (CREV.pH0 - tight.floor);
  const att = t > tInit ? ease(seg(t, tInit, 1)) * (1 - seal) : 0;
  const st: State = { stat: { text: CV_TEXT[k] } };
  // the water in the gap, cell by cell: blue water, red as it turns acid
  for (let i = 0; i < n; i++) {
    const xi = (i + 0.5) / n;
    const wet = fill * L >= xi * L ? 1 : 0;
    const local = acid * Math.min(1, 0.25 + 1.2 * xi);
    st[`cw${i}`] = { opacity: r2(wet * cells * 0.35) };
    st[`ca${i}`] = { opacity: r2(Math.min(0.85, local) * cells) };
  }
  st.seal = { opacity: r2(seal) };
  // the oxygen in the gap: used up from the deep end; the mouth keeps a little
  CV_O2_IN.forEach((xi, i) => {
    const wet = fill >= xi ? 1 : 0;
    st[`oi${i}`] = { opacity: r2(wet * Math.pow(o2, 4 * xi) * cells) };
  });
  // the chloride moves in during step 3
  const cl = k === 2 ? ease(seg(u, 0.05, 0.85)) : k === 3 ? 1 : 0;
  // each ion goes to the mouth of the gap, then along the gap
  CV_CL.forEach(([x, y, xi], i) => {
    const ty = top - gap / 2;
    const tx = mouth + 14 + (L - 28) * xi;
    const c = seg(cl, 0.07 * i, 0.6 + 0.07 * i);
    const a1 = ease(seg(c, 0, 0.4));
    const a2 = ease(seg(c, 0.4, 1));
    const cx = c < 0.4 ? lerp(x, mouth - 6, a1) : lerp(mouth - 6, tx, a2);
    const cy = c < 0.4 ? lerp(y, ty, a1) : ty;
    st[`cl${i}`] = { cx: r2(cx), cy: r2(cy), opacity: k >= 2 ? r2(1 - seal) : 0 };
  });
  st.clG = { opacity: k >= 2 ? r2(1 - seal) : 0 };
  // the plate, the attack, the passive film
  const topPts = cvXs.map((x) => `${r2(x)},${r2(cvTop(x, att))}`);
  st.plate = { d: `M${topPts.join(' L')} L${CREV.x1},${CREV.bot} L${CREV.x0},${CREV.bot} Z` };
  const ax = cvXs.filter((x) => x >= CREV.attack.x - 1.6 * CREV.attack.w && x <= Math.min(x1, CREV.attack.x + 2.4 * CREV.attack.w));
  st.film = { opacity: r2(1 - att) };
  st.pit = { d: `M${CREV.x0},${top} L${topPts.join(' L')} L${CREV.x1},${top} Z`, opacity: att > 0.02 ? 1 : 0 };
  st.active = {
    d: `M${ax.map((x) => `${r2(x)},${r2(cvTop(x, att))}`).join(' L')}`,
    opacity: att > 0.02 ? 1 : 0,
  };
  // anode and cathode
  const cell = k === 1 ? ease(seg(u, 0.6, 0.8)) : k === 2 ? 1 : 0;
  st.cellG = { opacity: r2(cell) };
  st.breakT = { opacity: k === 2 && att > 0.15 ? 1 : 0 };
  st.sealT = { opacity: r2(seal) };
  // the chemistry plot
  const tw = k === 0 ? 0 : t;
  st.chartG = { opacity: r2(chart) };
  st.oT = { d: cvCurve((x) => crevO2(tight, x), cvOY, tw) };
  st.oW = { d: cvCurve((x) => crevO2(wide, x), cvOY, tw) };
  st.pT = { d: cvCurve((x) => crevPH(tight, x), cvPY, k >= 2 ? tw : 0) };
  st.pW = { d: cvCurve((x) => crevPH(wide, x), cvPY, k >= 2 ? tw : 0) };
  st.cur = { x1: r2(cvX(tw)), x2: r2(cvX(tw)), opacity: k >= 1 && k <= 2 ? 1 : 0 };
  st.initDot = { cx: r2(cvX(tInit)), cy: r2(cvPY(ccs)), opacity: k >= 2 && t >= tInit ? 1 : 0 };
  // the critical crevice temperatures
  st.barsG = { opacity: barsG > 0 ? 1 : 0 };
  cct.forEach((c, i) => {
    const v = c.t * barsG;
    const y = Math.min(cvBarY(v), bars.y0);
    st[`b${i}`] = { y: r2(y), height: r2(Math.abs(bars.s * v)) };
    st[`bt${i}`] = { y: r2(c.t >= 0 ? cvBarY(v) - 5 : bars.y0 - 5), opacity: barsG > 0.95 ? 1 : 0 };
  });
  st.ksc = { opacity: r2(kscOp) };
  let rd: string;
  if (k === 0) rd = `seawater in the gap: about ${CREV.o2} ppm oxygen, pH about ${CREV.pH0}`;
  else if (k === 1) rd = o2 > 0.1 ? 'the steel uses oxygen faster than it diffuses into the gap' : 'no oxygen deep in the gap · the open surface is the cathode';
  else if (k === 2) rd = t < tInit ? `pH in the gap: ${pH.toFixed(1)} · chloride moves in` : `pH ${ccs} reached: the film on 316 breaks · a wider gap levels off`;
  else rd = `CCT in ferric chloride: 316 about ${cct[0].t} °C, AL-6XN about ${cct[5].t} °C`.replace('-', '−');
  st.rd = { text: rd };
  return st;
}

// ---------------------------------------------------------------------------------------------------------------------
// 74. A joint fill that holds the pressure fails at one place and jets hot gas onto the O-ring (seals/sealing-strategy)
// ---------------------------------------------------------------------------------------------------------------------
// A section through a bore-seal joint at ignition, the gap drawn many times wider. Step 1: in the 1986 Shuttle booster
// field joint the gap opened by about 0.029 in (0.74 mm) at the primary O-ring, essentially complete at 600 ms, so the
// pressure behind the ring had to push it into the gap, ideally 100 to 200 ms after ignition (Rogers Commission, Vol. 1
// Ch. 4). Step 2: humid zinc chromate putty held the pressure and delayed it at the O-ring by 530 ms at 75 F (1.9 s at
// 20 F). Step 3: the putty gives way at one place and all the flow goes through one hole onto about 2 mm of ring (the
// 0.08 in jet of the NASA Glenn requirement): πD/w is about 460 for a 0.3 m joint and 5700 for a 3.7 m case. That is a
// ratio of gas for each millimetre of ring, not an erosion rate. Step 4: what the RSRM programme did: a porous braided
// carbon fibre rope that vents all round and cools the gas (Steinetz and Dunlap, NASA/TM-1999-209278; the full-scale
// test of 2001), and a bonded insulation J-leg that the pressure closes, in a joint that opens very little (Moore and
// Phelps, 2011). The pressure curves are schematic. For illustration only.
export const VENT = {
  ms: [5000, 5400, 6400, 7400],
  gap: 0.74, // mm: the opening at the primary O-ring (0.029 in)
  tGap: 600, // ms: the opening is essentially complete
  ideal: [100, 200], // ms: ideally the ring is pressure-actuated in this window
  delay: 530, // ms: humid putty at 75 F
  delayCold: 1.9, // s: the same putty at 20 F
  pc: 6.2, // MPa: the RSRM chamber pressure, about 900 psi
  section: 7.11, // mm: the O-ring section, 0.280 in
  sts2: 1.35, // mm: the erosion of the primary O-ring on STS-2 (0.053 in)
  jet: 2.03, // mm: the 0.08 in jet of the NASA Glenn requirement
  dSite: 0.3, // m: the site's motor
  dBig: 3.7, // m: the Shuttle booster case
  gasIn: 1760, // °C: joint gas up to 3200 F in the rope requirement
  gasOut: 38, // °C: about 100 F behind the ropes in the full-scale test of November 2001
  fill: [0.5, 0.7], // s: the space behind the rope filled in these times in Joint 2 simulator tests (Clayton 2002)
  jlegFlown: 528, // field joints with no anomaly beyond the J-leg (ATK 2003)
  // the drawing, px
  xc: 20,
  xm: 66,
  x1: 500,
  top: 92,
  gTop: 145,
  gBot: 155,
  bot: 232,
  lift: 9, // px: the gap opening, drawn
  putty: [150, 228],
  groove: [332, 372],
  gBotG: 171, // the bottom of the groove
  oring: { x: 349, xs: 358, y: 158, rx: 14, ry: 13 },
  jleg: [76, 140],
  chart: { x0: 590, x1: 836, y0: 246, sy: 20.86, tMax: 800 },
  strip: { x0: 586, x1: 836, ys: [124, 196, 258] },
};
const vPc = (t: number) => VENT.pc * Math.sin((Math.PI / 2) * clamp01(t / VENT.tGap));
const vOpen = (t: number) => vPc(t - 30);
const vPutty = (t: number) => (t < VENT.delay ? 0 : vPc(t) * (1 - Math.exp(-(t - VENT.delay) / 30)));
/** The opening of the gap at the primary O-ring (mm), t ms after ignition (schematic shape). */
export const ventGap = (t: number) => (VENT.gap * (1 - Math.cos(Math.PI * clamp01(t / VENT.tGap)))) / 2;
/** How many times more gas each millimetre of ring gets from one jet than from flow all round: πD ÷ jet width. */
export const ventFactor = (D: number) => (Math.PI * D * 1000) / VENT.jet;
const vX = (t: number) => VENT.chart.x0 + ((VENT.chart.x1 - VENT.chart.x0) * t) / VENT.chart.tMax;
const vY = (p: number) => VENT.chart.y0 - VENT.chart.sy * p;
const vCurve = (f: (t: number) => number, t1: number) => {
  if (t1 <= 0) return 'M0,0';
  const pts: string[] = [];
  for (let t = 0; t < t1; t += 5) pts.push(`${r2(vX(t))},${r2(vY(f(t)))}`);
  pts.push(`${r2(vX(t1))},${r2(vY(f(t1)))}`);
  return `M${pts.join(' L')}`;
};
export const ventPlot = { x: vX, y: vY, pc: vPc, open: vOpen, putty: vPutty };
/** Round a ratio for the text: to 10 below 1000, to 100 above. */
export const ventRound = (v: number) => (v < 1000 ? Math.round(v / 10) * 10 : Math.round(v / 100) * 100);
const V_TEXT = ['Ignition: the ring needs the pressure', 'The putty holds the pressure', 'One blowhole, one jet', 'Vent all round, or close all round'];

export function vent(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const V = VENT;
  let t = 0; // ms after ignition (steps 1 and 2)
  let op = 0; // the gap opening ÷ its full value
  let pc = 0; // MPa in the chamber
  let pv = 0; // MPa behind the barrier
  let putty = 0;
  let hole = 0;
  let jet = 0;
  let erode = 0;
  let rope = 0;
  let jleg = 0;
  let jlegShut = 0;
  let seat = 0; // the ring pushed into the gap
  let flow = 0; // the gas dots
  let mode = 'open';
  let speed = 2.4;
  let chartOp = 1;
  let stripOp = 0;
  let fA = 0;
  let rowB = 0;
  let rowC = 0;
  let cO = 0; // how much of the open-path curve is drawn (ms)
  let cP = 0; // the putty curve (ms)
  if (k === 0) {
    t = V.tGap * seg(u, 0.05, 0.9);
    op = ventGap(t) / V.gap;
    pc = vPc(t);
    pv = Math.max(0, vOpen(t));
    seat = clamp01(pv / 1.5);
    flow = t > 0 ? clamp01((pc - pv) / 0.3) : 0;
    cO = t;
  } else if (k === 1) {
    putty = ease(seg(u, 0, 0.12));
    t = V.delay * seg(u, 0.12, 0.92);
    op = ventGap(t) / V.gap;
    pc = vPc(t);
    flow = t > 0 ? 1 : 0;
    mode = 'face';
    cO = V.tGap;
    cP = t;
  } else if (k === 2) {
    putty = 1;
    op = 1;
    pc = V.pc;
    t = V.tGap;
    hole = ease(seg(u, 0.04, 0.14));
    jet = ease(seg(u, 0.1, 0.2)) * (1 - ease(seg(u, 0.72, 0.86)));
    pv = V.pc * ease(seg(u, 0.14, 0.72));
    seat = ease(seg(u, 0.2, 0.45));
    erode = ease(seg(u, 0.22, 0.7));
    flow = hole > 0.5 ? 1 - ease(seg(u, 0.7, 0.8)) : 0;
    mode = 'jet';
    speed = 5;
    chartOp = 1 - ease(seg(u, 0, 0.05));
    stripOp = ease(seg(u, 0.05, 0.12));
    fA = ease(seg(u, 0.14, 0.4));
    cO = V.tGap;
    cP = V.tGap;
  } else {
    pc = V.pc;
    t = V.tGap;
    putty = 1 - ease(seg(u, 0, 0.1));
    rope = ease(seg(u, 0.04, 0.14));
    op = 1 - ease(seg(u, 0, 0.14)); // the redesigned joint opens very little
    hole = putty;
    erode = 1 - ease(seg(u, 0, 0.1)); // a new ring
    const fill = ease(seg(u, 0.16, 0.46));
    const reset = 1 - ease(seg(u, 0.52, 0.58)); // then a joint with a J-leg in front of the rope
    pv = V.pc * fill * reset;
    seat = ease(seg(u, 0.2, 0.45)) * reset;
    jleg = ease(seg(u, 0.55, 0.64));
    jlegShut = ease(seg(u, 0.64, 0.78));
    if (u < 0.52) {
      mode = 'rope';
      speed = 1.1;
      flow = u > 0.14 ? 1 - ease(seg(u, 0.42, 0.5)) : 0;
    } else {
      mode = 'jleg';
      speed = 2;
      flow = jleg > 0.5 ? 1 : 0;
    }
    chartOp = 0;
    stripOp = 1;
    fA = 1;
    rowB = ease(seg(u, 0.16, 0.26));
    rowC = ease(seg(u, 0.64, 0.74));
    cO = V.tGap;
    cP = V.tGap;
  }
  const st: State = { stat: { text: V_TEXT[k] } };
  // the joint
  const gT = V.gTop - V.lift * op;
  const gMid = (gT + V.gBot) / 2;
  st.upper = { y: r2(V.top - V.lift * op) };
  st.upperC = st.upper;
  st.upperI = st.upper;
  st.chamber = { 'fill-opacity': r2(0.12 + (0.5 * pc) / V.pc) };
  const shut = jleg > 0.5 && jlegShut > 0.5;
  st.segA = { y: r2(gT), height: r2(V.gBot - gT), width: r2((shut ? V.jleg[1] - 6 : k === 0 ? V.putty[1] : V.putty[0]) - V.xm), 'fill-opacity': r2((0.75 * pc) / V.pc) };
  st.segC = { y: r2(gT), height: r2(V.gBot - gT), 'fill-opacity': r2((0.75 * pv) / V.pc) };
  // the O-ring: pushed into the downstream corner and up into the gap by the pressure behind it
  const ry = lerp(V.oring.ry, (V.gBotG - gT) / 2, seat);
  const cx = lerp(V.oring.x, V.oring.xs, seat);
  const cy = V.gBotG - ry;
  st.oring = { cx: r2(cx), cy: r2(cy), ry: r2(ry) };
  st.segG = { y: r2(gT), height: r2(V.gBotG - gT), width: r2(Math.max(0, cx - V.oring.rx - V.groove[0])), 'fill-opacity': r2((0.75 * pv) / V.pc) };
  const ix = cx - 0.72 * V.oring.rx;
  const iy = cy - 0.68 * ry;
  st.erode = { cx: r2(ix), cy: r2(iy), r: r2(4.5 * erode), opacity: erode > 0.01 ? 1 : 0 };
  // the putty, the blowhole and the jet
  st.putty = { y: r2(gT), height: r2(V.gBot - gT), opacity: r2(putty) };
  st.hole = { y: r2(gMid - 1.5), opacity: r2(hole * putty) };
  st.jet = { d: `M${V.putty[1]},${r2(gMid - 1.5)} L${r2(ix)},${r2(iy - 2.5)} L${r2(ix)},${r2(iy + 2.5)} L${V.putty[1]},${r2(gMid + 1.5)} Z`, opacity: r2(0.85 * jet) };
  st.ropeG = { opacity: r2(rope) };
  // the J-leg: bonded at its root to the lower part, its free tip toward the chamber. The pressure in the pocket under
  // it lifts it against the upper part.
  const jy = lerp(V.gTop + 11, V.gTop + 4.5, jlegShut); // the centre line of the leg, 8 px thick
  const jd = `M${V.jleg[1] + 12},${V.gBot + 13} C${V.jleg[1] - 4},${V.gBot + 13} ${V.jleg[1] - 4},${r2(jy)} ${V.jleg[1] - 22},${r2(jy)} L${V.jleg[0]},${r2(jy)}`;
  st.jleg = { opacity: r2(jleg) };
  st.jlegO = { d: jd };
  st.jlegF = { d: jd };
  st.pocket = { opacity: r2(jleg) };
  // the gas
  const ends: Record<string, number> = { open: cx - V.oring.rx, face: V.putty[0] - 4, jet: ix, rope: cx - V.oring.rx, jleg: V.jleg[0] - 2 };
  const xEnd = ends[mode];
  for (let i = 0; i < 8; i++) {
    const f = frac(speed * u + i / 8);
    const x = V.xc + 6 + f * (xEnd - V.xc - 6);
    const y = x < V.xm ? lerp(gMid + (i % 3) * 22 - 22, gMid, seg(x, V.xc, V.xm)) : gMid;
    const fade = Math.min(1, f / 0.06, (1 - f) / 0.06);
    const cooled = mode === 'rope' && x > V.putty[1];
    st[`gd${i}`] = { cx: r2(x), cy: r2(y), opacity: r2(flow * fade), fill: cooled ? 'var(--rd-blue)' : 'var(--rd-accent)' };
  }
  // labels
  st.puttyT = { opacity: putty > 0.5 ? 1 : 0 };
  st.ropeT = { opacity: rope > 0.5 ? 1 : 0 };
  st.gapT = { text: `the gap opens ${ventGap(t).toFixed(2)} mm`, opacity: k <= 2 ? 1 : 0 };
  st.capT = { opacity: k === 3 && u > 0.14 ? 1 : 0 };
  st.jetT = { opacity: k === 2 && jet > 0.5 ? 1 : 0 };
  st.erodeT = { opacity: k === 2 && erode > 0.4 ? 1 : 0 };
  st.jlegT = { opacity: jleg > 0.5 ? 1 : 0 };
  // the chart: pressure at the O-ring
  st.chartG = { opacity: r2(chartOp) };
  st.cC = { d: vCurve(vPc, k === 0 ? t : V.chart.tMax) };
  st.cO = { d: vCurve((x) => Math.max(0, vOpen(x)), cO), 'stroke-dasharray': k === 0 ? 'none' : '5 4' };
  st.cP = { d: vCurve(vPutty, cP), opacity: k >= 1 ? 1 : 0 };
  st.lO = { opacity: k === 0 ? (t > 300 ? 1 : 0) : 1 };
  st.lP = { opacity: k >= 1 && cP > 250 ? 1 : 0 };
  st.v530 = { opacity: k >= 1 && cP >= V.delay - 1 ? 1 : 0 };
  // the strips: the O-ring unrolled
  st.stripG = { opacity: r2(stripOp) };
  st.rowAa = { opacity: r2(fA) };
  st.hot = { rx: r2(1.5 + 3 * fA), opacity: r2(fA) };
  st.rowAt = { opacity: k === 2 ? (u > 0.4 ? 1 : 0) : k === 3 ? 1 : 0 };
  st.rowB = { opacity: r2(rowB) };
  st.rowC = { opacity: r2(rowC) };
  const f1 = ventRound(ventFactor(V.dSite));
  const f2 = ventRound(ventFactor(V.dBig));
  let rd: string;
  if (k === 0) rd = `t = ${Math.round(t)} ms · gap ${ventGap(t).toFixed(2)} mm · pressure at the ring ${pv.toFixed(1)} MPa`;
  else if (k === 1) rd = u < 0.12 ? 'zinc chromate putty fills the gap in front of the ring' : u >= 0.92 ? `${V.delay} ms: the putty still holds the pressure` : `t = ${Math.round(t)} ms · gap ${ventGap(t).toFixed(2)} mm · no pressure at the ring`;
  else if (k === 2) rd = u < 0.3 ? `the putty gives way at one place: one jet` : `one jet on about 2 mm of ring: ×${f1} per mm here, ×${f2} on a 3.7 m case`;
  else rd = u < 0.52 ? `rope: gas through all round, about ${V.gasOut} °C behind it in a 2001 test` : 'J-leg: the pressure closes it all round · the rope is behind it';
  st.rd = { text: rd };
  return st;
}

// ---------------------------------------------------------------------------------------------------------------------
// 75. Grinding burn: the same finish, much less fatigue strength (drawing/surface-finish)
// ---------------------------------------------------------------------------------------------------------------------
// A section through the ground surface of AISI 4340 at 49 to 51 HRC, tempered at 288 °C (Metcut: Koster et al.,
// AFML-TR-70-11; Field 1973). The abusive pass (0.002 in down feed, dry, a harder wheel) heats a thin layer above the
// temperature where steel turns to austenite (roughly 1500 to 1700 °F, AFML-TR-71-258) and the cold metal below quenches
// it: patches of re-hardened (untempered) martensite about 25 µm deep at about 60 HRC, over an over-tempered layer about
// 0.1 mm deep at about 46 HRC, with tension up to about +690 MPa (+100 ksi) about 13 µm below the surface. The gentle
// grind left compression of about −170 to −210 MPa. Endurance limits at 10^7 cycles in reversed bending: gentle 102 ksi,
// conventional 70, abusive 62, abusive then shot peened 92 (703, 483, 427 and 634 MPa); the finishes were about Ra 1.1,
// 1.0 and 1.3 µm. The temperature of one point is the one-dimensional constant-flux solution, scaled to 900 °C at the end
// of a 16 ms contact; the stress curves are schematic shapes through the measured values. For illustration only.
export const GRIND = {
  ms: [5800, 4800, 6000, 5800],
  hrc: { core: 50, white: 60, soft: 46 },
  white: 25, // µm: re-hardened martensite, in patches
  soft: 100, // µm: the over-tempered layer
  cut: 51, // µm for each pass: the abusive pass, 0.002 in, dry
  resid: { gentle: -190, peak: 690, at: 13 }, // MPa, µm
  end: { gentle: 703, conv: 483, abusive: 427, peened: 634 }, // MPa at 10^7 cycles
  ra: { gentle: 1.1, conv: 1.0, abusive: 1.3 }, // µm (45, 40 and 50 µin AA)
  // the thermal sketch, illustrative: a point is under the wheel for tc and is hottest at the end of the contact
  tc: 16,
  Tmax: 900,
  T0: 20,
  Taus: 820,
  Ttemper: 288,
  // the drawing
  x0: 20,
  x1: 500,
  burn: [36, 484],
  ys: 172, // px: the ground surface
  bot: 292,
  s: 0.3, // px for each µm of depth
  wR: 62, // px: the wheel, not to scale
  xp: 200, // px: the point whose temperature is plotted
  patches: [
    [52, 98],
    [150, 236],
    [300, 342],
    [398, 468],
  ],
  face: { y: 118, h: 16 },
  chart: { x0: 590, x1: 836, y0: 250, y1: 92 },
  bars: { x: [606, 678, 750, 822], w: 32, y0: 250, sy: 0.2 },
};
/** The temperature (°C) of a point at the surface, t ms after the wheel reaches it (1D constant flux, illustrative). */
export const grindT = (t: number) => {
  const tau = t / GRIND.tc;
  const f = tau <= 0 ? 0 : tau <= 1 ? Math.sqrt(tau) : Math.sqrt(tau) - Math.sqrt(tau - 1);
  return GRIND.T0 + (GRIND.Tmax - GRIND.T0) * f;
};
/** The time (ms) that the point is above a temperature. */
export const grindAbove = (T: number) => {
  let n = 0;
  for (let t = 0; t < 200; t += 0.005) if (grindT(t) > T) n += 0.005;
  return n;
};
/** The residual stress (MPa) at a depth z (mm): schematic shapes through the measured values. */
export const grindStress = (z: number, abusive: boolean) => {
  const { gentle, peak, at } = GRIND.resid;
  if (!abusive) return gentle * Math.exp(-z / 0.02);
  const a = at / 1000;
  return z < a ? lerp(0.8 * peak, peak, z / a) : peak * Math.exp(-(((z - a) / 0.045) ** 2));
};
/** The loss of endurance limit of the abusive grind, as a fraction. */
export const grindLoss = () => 1 - GRIND.end.abusive / GRIND.end.gentle;
const gcX = (f: number) => GRIND.chart.x0 + (GRIND.chart.x1 - GRIND.chart.x0) * f;
const gTy = (T: number) => GRIND.chart.y0 - ((GRIND.chart.y0 - GRIND.chart.y1) * T) / 1000;
const gSy = (s: number) => GRIND.chart.y0 - ((GRIND.chart.y0 - GRIND.chart.y1) * (s + 300)) / 1100;
const gBy = (v: number) => GRIND.bars.y0 - GRIND.bars.sy * v;
export const grindPlot = { x: gcX, tY: gTy, sY: gSy, barY: gBy, tMax: 48, zMax: 0.15 };
const gPath = (n: number, f: (i: number) => [number, number]) => {
  const pts: string[] = [];
  for (let i = 0; i <= n; i++) {
    const [x, y] = f(i);
    pts.push(`${r2(x)},${r2(y)}`);
  }
  return `M${pts.join(' L')}`;
};
// the edge of a half-ellipse of heat under the wheel, trailing behind it; the depths are those of the measured layers
const gHeat = (xw: number, d: number) => {
  const { ys } = GRIND;
  const ry = d;
  const rx = 1.4 * d + 18;
  const c = xw - 0.5 * rx;
  return `M${r2(c - rx)},${ys} A${r2(rx)},${r2(ry)} 0 0 0 ${r2(c + rx)},${ys} Z`;
};
const G_ZIG = [0, 3, -2, 3, -1, 2, -2];
const G_TEXT = ['One pass takes milliseconds', 'Hard skin, soft layer, tension', 'Same finish, less fatigue strength', 'Grind gently, etch, then peen'];

export function grind(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const G = GRIND;
  const cutPx = G.cut * G.s;
  const lc = Math.sqrt(2 * G.wR * cutPx); // px: the arc of contact
  let xw = G.x1 + 80; // the wheel
  let wheel = 0;
  let tPt = 0; // ms: the time that the point has been under or behind the wheel
  let heat = 0;
  let tempOp = 0;
  let stressOp = 0;
  let barsOp = 0;
  let cg = 0; // the gentle stress curve drawn
  let ca = 0; // the abusive stress curve drawn
  let layerT = 0;
  let face = 0;
  let etch = 0;
  let sty = -1;
  let crack = 0;
  let peen = 0;
  const bar = [0, 0, 0, 0];
  if (k === 0) {
    xw = lerp(30, 520, seg(u, 0.04, 0.9));
    wheel = 1 - ease(seg(u, 0.86, 0.96));
    heat = wheel;
    tPt = Math.max(0, ((xw - (G.xp - lc)) / lc) * G.tc);
    tempOp = 1;
  } else if (k === 1) {
    layerT = ease(seg(u, 0.04, 0.16));
    tempOp = 1 - ease(seg(u, 0, 0.05));
    stressOp = ease(seg(u, 0.05, 0.12));
    tPt = 48;
    cg = ease(seg(u, 0.14, 0.46));
    ca = ease(seg(u, 0.5, 0.86));
  } else if (k === 2) {
    layerT = 1;
    stressOp = 1 - ease(seg(u, 0, 0.05));
    barsOp = ease(seg(u, 0.05, 0.12));
    cg = 1;
    ca = 1;
    face = ease(seg(u, 0.04, 0.16));
    sty = seg(u, 0.1, 0.46);
    bar[0] = ease(seg(u, 0.3, 0.44));
    bar[1] = ease(seg(u, 0.44, 0.58));
    bar[2] = ease(seg(u, 0.58, 0.76));
    crack = ease(seg(u, 0.5, 0.92));
  } else {
    layerT = 1;
    barsOp = 1;
    face = 1;
    etch = ease(seg(u, 0.05, 0.32));
    bar[0] = 1;
    bar[1] = 1;
    bar[2] = 1;
    crack = 1 - ease(seg(u, 0.36, 0.46));
    peen = ease(seg(u, 0.44, 0.6));
    bar[3] = ease(seg(u, 0.5, 0.82));
  }
  const st: State = { stat: { text: G_TEXT[k] } };
  // the section: the stock that the wheel removes, the burned layers behind it
  const done = k === 0 ? xw - 4 : G.x1 + 100;
  const xs = Math.min(G.x1, Math.max(G.x0, xw));
  st.stock = { x: r2(xs), width: r2(G.x1 - xs) };
  st.soft = { width: r2(Math.max(0, Math.min(G.burn[1], done) - G.burn[0])) };
  G.patches.forEach(([a, b], i) => {
    st[`wl${i}`] = { width: r2(Math.max(0, Math.min(b, done) - a)) };
  });
  st.wheel = { cx: r2(xw), cy: r2(G.ys - G.wR), opacity: r2(wheel), 'stroke-dashoffset': r2(-40 * u * 12) };
  st.wheelT = { x: r2(xw), opacity: wheel > 0.5 ? 1 : 0 };
  st.h0 = { d: gHeat(xw, 1.5 * G.soft * G.s), opacity: r2(0.5 * heat) };
  st.h1 = { d: gHeat(xw, G.soft * G.s), opacity: r2(0.7 * heat) };
  st.h2 = { d: gHeat(xw, G.white * G.s), opacity: r2(heat) };
  st.pointG = { opacity: k === 0 ? 1 : 0 };
  st.stockT = { opacity: k === 0 && xw < 330 ? 1 : 0 };
  st.whiteT = { opacity: r2(layerT) };
  st.softT = { opacity: r2(layerT) };
  // the stylus, the crack, the peened layer
  const sx = lerp(G.x0 + 10, G.x1 - 10, sty < 0 ? 0 : sty);
  st.sty = { points: `${r2(sx - 5)},${G.ys - 15} ${r2(sx + 5)},${G.ys - 15} ${r2(sx)},${G.ys}`, opacity: sty >= 0 && sty < 1 ? 1 : 0 };
  const cx0 = (G.patches[1][0] + G.patches[1][1]) / 2;
  const depth = 26 * crack;
  const cpts = [`${cx0},${G.ys}`];
  for (let i = 1; i * 4 <= depth + 4; i++) {
    const dy = Math.min(i * 4, depth);
    cpts.push(`${r2(cx0 + G_ZIG[i % G_ZIG.length])},${r2(G.ys + dy)}`);
    if (dy >= depth) break;
  }
  st.crack = { d: depth > 0.5 ? `M${cpts.join(' L')}` : 'M0,0', opacity: depth > 0.5 ? 1 : 0 };
  st.crackT = { opacity: k === 2 && crack > 0.5 ? 1 : 0 };
  st.peen = { opacity: r2(0.9 * peen) };
  st.peenT = { opacity: r2(peen) };
  // the ground face, seen from above, before and after the etch
  st.faceG = { opacity: r2(face) };
  st.etchG = { opacity: r2(etch) };
  st.faceT = { text: etch > 0.5 ? 'after a nital etch: the burn shows' : `the ground face from above: the same finish, Ra ${G.ra.abusive} µm`, opacity: r2(face) };
  // the temperature of the point
  st.tempG = { opacity: r2(tempOp) };
  const tN = Math.min(48, tPt);
  st.cT = { d: tN > 0 ? gPath(96, (i) => [gcX(((tN * i) / 96) / 48), gTy(grindT((tN * i) / 96))]) : 'M0,0' };
  st.mT = { cx: r2(gcX(tN / 48)), cy: r2(gTy(grindT(tN))), opacity: k === 0 && tPt > 0 && tPt < 48 ? 1 : 0 };
  // the residual stress
  st.stressG = { opacity: r2(stressOp) };
  st.cG = { d: cg > 0 ? gPath(60, (i) => [gcX((cg * i) / 60), gSy(grindStress((0.15 * cg * i) / 60, false))]) : 'M0,0' };
  st.cA = { d: ca > 0 ? gPath(90, (i) => [gcX((ca * i) / 90), gSy(grindStress((0.15 * ca * i) / 90, true))]) : 'M0,0' };
  st.lG = { opacity: cg > 0.9 ? 1 : 0 };
  st.lA = { opacity: ca > 0.9 ? 1 : 0 };
  st.lPk = { opacity: ca > 0.3 ? 1 : 0 };
  // the endurance limits
  st.barsG = { opacity: r2(barsOp) };
  const vals = [G.end.gentle, G.end.conv, G.end.abusive, G.end.peened];
  vals.forEach((v, i) => {
    const h = G.bars.sy * v * bar[i];
    st[`b${i}`] = { y: r2(G.bars.y0 - h), height: r2(h) };
    st[`bt${i}`] = { y: r2(G.bars.y0 - h - 6), opacity: bar[i] > 0.95 ? 1 : 0 };
  });
  st.pl = { opacity: r2(bar[3]) };
  const loss = Math.round(100 * grindLoss());
  let rd: string;
  if (k === 0) rd = tPt <= 0 ? `abusive pass: ${G.cut} µm deep, dry · the wheel is not to scale` : `the point: ${Math.round(grindT(tN))} °C at ${tN.toFixed(1)} ms · under the wheel for ${G.tc} ms`;
  else if (k === 1) rd = ca <= 0 ? `gentle grind: compression, a peak of about ${G.resid.gentle} MPa near the surface` : `abusive: ${G.hrc.white} HRC skin, ${G.hrc.soft} HRC below it, up to +${G.resid.peak} MPa`;
  else if (k === 2) rd = bar[0] <= 0 ? `Ra ${G.ra.gentle} gentle, ${G.ra.conv} conventional, ${G.ra.abusive} abusive` : `endurance at 10⁷ cycles: ${G.end.gentle} → ${G.end.abusive} MPa, ${loss} % less`;
  else rd = bar[3] <= 0 ? 'nital etch: re-hardened patches light, over-tempered areas dark' : `abusive, then shot peened: ${G.end.peened} MPa (gentle: ${G.end.gentle})`;
  st.rd = { text: rd };
  return st;
}

// ---------------------------------------------------------------------------------------------------------------------
// 76. A thin ring turned in a three-jaw chuck springs into three lobes (drawing/gauging)
// ---------------------------------------------------------------------------------------------------------------------
// A thin steel ring with the ⌀150 H8 seal bore of the site's examples (wall 8 mm, 40 mm long), in a three-jaw chuck with
// 1000 N on each jaw (both illustrative). A thin inextensional ring under n equal inward point loads moves radially by
// w(θ) = −(nK/π) Σ cos(mnθ)/((mn)² − 1)², K = PR³/EI, θ from a jaw (the same method gives Roark's 0.1488 PR³/EI for two
// loads). The bore is cut round while clamped; when the jaws open, every point moves back by −w, so the bore has three
// lobes, largest at the jaws. A two-point reading r(φ) + r(φ + 180°) sees only the even harmonics (6, 12 ...), so it
// hardly changes; a three-point (120°) gauge reads 2r(φ). The uniform hoop compression nPR/(πEA) adds about 1 µm to the
// diameter after release. Step 4: a light clamp for the finish cut (120 N), and six jaws at the same total force (n = 6).
// The form is drawn about 400 times larger. For illustration only.
export const LOBE = {
  ms: [4400, 4600, 7600, 6000],
  E: 200000, // MPa: steel
  R: 79, // mm: the mean radius of the wall
  wall: 8,
  len: 40,
  P: 1000, // N on each jaw (illustrative)
  light: 120, // N: a light clamp for the finish cut (illustrative)
  dCut: 150.031, // mm: the bore as cut, the process mean of the site's ⌀150 H8 bore
  mmc: 150.0,
  plug: 150.0032, // mm: the GO plug when new (gauging worked example)
  U: 5.3, // µm: the uncertainty of the bore gauge (gauging worked example)
  tol: 20, // µm: circularity on the drawing (illustrative)
  jaw0: -90, // deg, clockwise from +x: the top jaw
  // the drawing
  cx: 205,
  cy: 184,
  rOut: 104,
  rCut: 84,
  r0: 72,
  pxum: 0.45, // px for each µm of form
  chart: { x0: 590, x1: 836, y0: 182, sy: 1.5 },
  bars: { x: [650, 720, 790], w: 34, y0: 252, sy: 2.6 },
};
const lbI = (LOBE.len * LOBE.wall ** 3) / 12;
/** PR³/EI (mm) for a jaw force P (N). */
export const lobeK = (P: number) => (P * LOBE.R ** 3) / (LOBE.E * lbI);
/** The radial movement (mm, outward +) of the clamped ring at θ (deg), for n jaws of force P. */
export const lobeW = (th: number, P = LOBE.P, n = 3) => {
  const K = lobeK(P);
  const t = ((th - LOBE.jaw0) * Math.PI) / 180;
  let s = 0;
  for (let m = 1; m <= 12; m++) s += Math.cos(m * n * t) / ((m * n) ** 2 - 1) ** 2;
  return (-n * K * s) / Math.PI;
};
const lbHoop = (P: number, n: number) => (n * P * LOBE.R) / (Math.PI * LOBE.E * LOBE.wall * LOBE.len);
/** The radius of the bore (mm) at θ after the jaws open. */
export const lobeBore = (th: number, P = LOBE.P, n = 3) => LOBE.dCut / 2 + lbHoop(P, n) / 2 - lobeW(th, P, n);
/** The reading of a two-point gauge (mm) at the gauge angle φ (deg from a jaw). */
export const lobeTwo = (phi: number, P = LOBE.P) => lobeBore(LOBE.jaw0 + phi, P) + lobeBore(LOBE.jaw0 + phi + 180, P);
/** The reading of a three-point (120°) gauge (mm): the form has threefold symmetry, so the gauge reads 2r. */
export const lobeThree = (phi: number, P = LOBE.P) => 2 * lobeBore(LOBE.jaw0 + phi, P);
/** The radial out-of-roundness (µm) after release, and the largest plug that fits (mm). */
export const lobeForm = (P = LOBE.P, n = 3) => {
  let hi = -Infinity;
  let lo = Infinity;
  for (let i = 0; i < 1440; i++) {
    const r = lobeBore(i / 4, P, n);
    hi = Math.max(hi, r);
    lo = Math.min(lo, r);
  }
  return { oor: 1000 * (hi - lo), plug: 2 * lo, rIn: -1000 * lobeW(LOBE.jaw0, P, n), rOut: 1000 * lobeW(LOBE.jaw0 + 180 / n, P, n) };
};
/** The range of a reading over half a turn of the gauge (µm). */
export const lobeRange = (f: (phi: number) => number) => {
  let hi = -Infinity;
  let lo = Infinity;
  for (let i = 0; i <= 720; i++) {
    const v = f(i / 4);
    hi = Math.max(hi, v);
    lo = Math.min(lo, v);
  }
  return { hi, lo, range: 1000 * (hi - lo) };
};
const lbPt = (th: number, r: number) => {
  const a = (th * Math.PI) / 180;
  return [LOBE.cx + r * Math.cos(a), LOBE.cy + r * Math.sin(a)];
};
const lbLoop = (rf: (th: number) => number) => {
  const pts: string[] = [];
  for (let i = 0; i < 120; i++) {
    const [x, y] = lbPt(i * 3, rf(i * 3));
    pts.push(`${r2(x)},${r2(y)}`);
  }
  return `M${pts.join(' L')} Z`;
};
const lbCX = (phi: number) => LOBE.chart.x0 + ((LOBE.chart.x1 - LOBE.chart.x0) * phi) / 180;
const lbCY = (um: number) => LOBE.chart.y0 - LOBE.chart.sy * um;
const lbCurve = (f: (phi: number) => number, phi1: number) => {
  if (phi1 <= 0) return 'M0,0';
  const pts: string[] = [];
  for (let a = 0; a < phi1; a += 2) pts.push(`${r2(lbCX(a))},${r2(lbCY(1000 * (f(a) - LOBE.dCut)))}`);
  pts.push(`${r2(lbCX(phi1))},${r2(lbCY(1000 * (f(phi1) - LOBE.dCut)))}`);
  return `M${pts.join(' L')}`;
};
export const lobePlot = { x: lbCX, y: lbCY, barY: (v: number) => LOBE.bars.y0 - LOBE.bars.sy * v };
const L_TEXT = ['Clamp the ring', 'Turn the bore round', 'Release: three lobes', 'Give circularity, clamp lightly'];

export function lobe(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const L = LOBE;
  const px = (mm: number) => 1000 * mm * L.pxum;
  let close = 1; // the jaws touch the ring
  let f = 0; // the clamp deflection that is on the ring
  let cut = 0; // the turned part of the bore, deg
  let spin = 0;
  let rel = 0; // the bore after the release
  let scale = 1; // the form of the released bore ÷ that at 1000 N
  let g2 = -1;
  let g3 = -1;
  let chartOp = 1;
  let barsOp = 0;
  let bars = 0;
  let call = 0;
  if (k === 0) {
    close = ease(seg(u, 0.05, 0.3));
    f = ease(seg(u, 0.36, 0.86));
  } else if (k === 1) {
    f = 1;
    spin = 360 * ease(seg(u, 0.08, 0.74));
    cut = spin;
  } else if (k === 2) {
    cut = 360;
    close = 1 - ease(seg(u, 0.02, 0.1));
    f = 1 - ease(seg(u, 0.04, 0.16));
    rel = 1;
    g2 = seg(u, 0.22, 0.52);
    g3 = seg(u, 0.6, 0.9);
  } else {
    cut = 360;
    close = 0;
    rel = 1;
    g2 = 1;
    g3 = 1;
    chartOp = 1 - ease(seg(u, 0, 0.05));
    barsOp = ease(seg(u, 0.05, 0.12));
    bars = ease(seg(u, 0.1, 0.38));
    scale = lerp(1, L.light / L.P, ease(seg(u, 0.42, 0.62)));
    call = ease(seg(u, 0.66, 0.8));
  }
  const st: State = { stat: { text: L_TEXT[k] } };
  // the ring: the outside and the bore
  const wpx = (th: number) => px(lobeW(th));
  const outer = (th: number) => L.rOut + wpx(th) * f;
  const bore = (th: number) => {
    if (rel) return L.rCut - wpx(th) * (1 - f) * scale;
    const body = ((th % 360) + 360) % 360;
    return cut >= 360 || body >= 360 - cut ? L.rCut : L.r0 + wpx(th) * f;
  };
  st.ring = { d: `${lbLoop(outer)} ${lbLoop(bore)}` };
  st.spin = { transform: `rotate(${r2(spin)} ${L.cx} ${L.cy})` };
  st.refC = { r: rel || cut > 0 ? L.rCut : L.r0, opacity: k <= 2 ? 1 : 0 };
  // the jaws
  [0, 120, 240].forEach((a, i) => {
    const th = L.jaw0 + a;
    const rho = L.rOut + wpx(th) * f + 16 * (1 - close);
    const [ux, uy] = [Math.cos((th * Math.PI) / 180), Math.sin((th * Math.PI) / 180)];
    const [tx, ty] = [-uy, ux];
    const c = (r: number, s: number) => `${r2(L.cx + ux * r + tx * s)},${r2(L.cy + uy * r + ty * s)}`;
    st[`jaw${i}`] = { points: `${c(rho, -13)} ${c(rho, 13)} ${c(rho + 24, 13)} ${c(rho + 24, -13)}`, opacity: k === 3 ? 0 : 1 };
  });
  st.tool = { opacity: k === 1 && spin < 360 ? 1 : 0 };
  st.jawT = { opacity: k === 0 ? 1 : 0 };
  const form = lobeForm();
  st.inT = { opacity: k === 0 && f > 0.8 ? 1 : 0 };
  st.outT = { opacity: k === 0 && f > 0.8 ? 1 : 0 };
  st.lobT = { opacity: k === 2 && u > 0.16 ? 1 : 0 };
  // the gauges in the bore
  const gp = (phi: number) => lbPt(L.jaw0 + phi, bore(L.jaw0 + phi));
  const a2 = 180 * Math.max(0, g2);
  const [x1, y1] = gp(a2);
  const [x2, y2] = gp(a2 + 180);
  const on2 = k === 2 && u >= 0.2 && u < 0.57;
  st.g2L = { x1: r2(x1), y1: r2(y1), x2: r2(x2), y2: r2(y2), opacity: on2 ? 1 : 0 };
  st.g2a = { cx: r2(x1), cy: r2(y1), opacity: on2 ? 1 : 0 };
  st.g2b = { cx: r2(x2), cy: r2(y2), opacity: on2 ? 1 : 0 };
  const a3 = 180 * Math.max(0, g3);
  const on3 = k === 2 && u >= 0.58;
  [0, 120, 240].forEach((d, i) => {
    const [x, y] = gp(a3 + d);
    st[`tpL${i}`] = { x2: r2(x), y2: r2(y), opacity: on3 ? 1 : 0 };
    st[`tpd${i}`] = { cx: r2(x), cy: r2(y), opacity: on3 ? 1 : 0 };
  });
  // the chart of the readings
  st.chartG = { opacity: r2(chartOp) };
  st.c2 = { d: lbCurve(lobeTwo, a2 * (g2 >= 0 ? 1 : 0)) };
  st.c3 = { d: lbCurve(lobeThree, a3 * (g3 >= 0 ? 1 : 0)) };
  st.m2 = { cx: r2(lbCX(a2)), cy: r2(lbCY(1000 * (lobeTwo(a2) - L.dCut))), opacity: on2 ? 1 : 0 };
  st.m3 = { cx: r2(lbCX(a3)), cy: r2(lbCY(1000 * (lobeThree(a3) - L.dCut))), opacity: on3 ? 1 : 0 };
  st.l2 = { opacity: g2 >= 1 || k === 3 ? 1 : 0 };
  st.l3 = { opacity: g3 >= 1 || k === 3 ? 1 : 0 };
  st.c0 = { opacity: k === 1 && spin >= 360 ? 1 : 0 };
  // step 4: the out-of-roundness of three ways to hold the ring, and the callout
  st.barsG = { opacity: r2(barsOp) };
  const vals = [form.oor, lobeForm(L.light).oor, lobeForm(L.P / 2, 6).oor];
  vals.forEach((v, i) => {
    const h = L.bars.sy * v * bars;
    st[`b${i}`] = { y: r2(L.bars.y0 - h), height: r2(h) };
    st[`bt${i}`] = { y: r2(L.bars.y0 - h - 6), opacity: bars > 0.95 ? 1 : 0 };
  });
  st.callG = { opacity: r2(call) };
  st.lightT = { opacity: k === 3 && scale < 0.2 ? 1 : 0 };
  const two = lobeRange((a) => lobeTwo(a));
  const three = lobeRange((a) => lobeThree(a));
  const mid = (two.hi + two.lo) / 2;
  const half = (500 * (two.hi - two.lo)).toFixed(1);
  let rd: string;
  if (k === 0) rd = f <= 0 ? `three jaws, ${L.P} N each (for illustration)` : `the wall moves in ${Math.round(form.rIn * f)} µm at a jaw, out ${Math.round(form.rOut * f)} µm between`;
  else if (k === 1) rd = spin < 360 ? 'the bore is turned round while the ring is clamped' : `⌀${L.dCut.toFixed(3)} in every direction · every check on the machine passes`;
  else if (k === 2) {
    if (u < 0.2) rd = `released: three lobes, ${Math.round(form.oor)} µm out of round`;
    else if (u < 0.58) rd = `two-point gauge at ${Math.round(a2)}°: ${lobeTwo(a2).toFixed(3)} mm`;
    else if (g3 < 1) rd = `three-point gauge at ${Math.round(a3)}°: ${lobeThree(a3).toFixed(3)} mm`;
    else rd = `two-point: ${mid.toFixed(3)} ± ${half} µm · three-point: ${Math.round(three.range)} µm`;
  } else rd = scale > 0.5 ? `out of round after release: ${vals.map((v) => (v >= 10 ? Math.round(v) : v.toFixed(1))).join(', ')} µm` : `light clamp, ${L.light} N: ${vals[1].toFixed(1)} µm · circularity 0.02 on the drawing`;
  st.rd = { text: rd };
  return st;
}

// ---------------------------------------------------------------------------------------------------------------------
// 77. A quiet firing is not proof of a stable motor: the threshold, the limit cycle and the DC shift
//     (motor/combustion-instability)
// ---------------------------------------------------------------------------------------------------------------------
// The site's hot-day trace (HOTCOLD at 60 °C: mean peak 9.53 MPa; MEOP 10.02, proof 11.0 and burst 12.5 MPa of the 300 mm
// examples) with the 1L mode of the page's worked example (458 Hz). A is the head-end peak-to-peak oscillation over the
// mean pressure: dA/dt = c1(t)·A + c2·A² + c3·A³. This is the form of Eq. 20 of Flandro, Fischbach and Majdalani (2007)
// to third order, but with c2 > 0 (a non-linear gain; Flandro's α(2) is always a loss, p. 094101-11). c2 > 0 gives the
// threshold of the subcritical kind that Culick, Burnley and Swenson (1995) describe; c3 < 0 gives the limit. Small
// waves decay at 200 s⁻¹ early in the burn (inside the measured range of Flandro's Fig. 4) and at 40 s⁻¹ late in the burn
// (near the 36 s⁻¹ of Mallela et al.), with a smooth change from 4 to 7 s. c2 and c3 put the late threshold at 1.3%
// (between the 1% pulse that decayed and the 1.6% pulse that grew in Mallela et al.) and the limit cycle at 33% (so
// that the crests stay below burst). The mean pressure is p(1 + κA²), κ = 1 (Eq. 31, quasi-steady, illustrative). The
// crest is mean·(1 + A/2), because the wave of Eq. 4 is odd-symmetric. RK4 in 0.02 ms steps to the end of the steady burn;
// in the tail-off the band is only tapered. For illustration only.
export const IPULSE = {
  ms: [5200, 6000, 7800, 7600],
  cE: -200, // s⁻¹: the decay rate of small waves early in the burn
  cL: -40, // s⁻¹: and late in the burn
  At: 0.013, // the late threshold, peak to peak over the mean
  AL: 0.33, // the late limit cycle
  kap: 1,
  tEarly: 3.0,
  tLate: 7.3,
  pulse: 0.05,
  sizes: [0.2, 0.05, 0.02, 0.01],
  meop: 10.02,
  proof: 11.0,
  burst: 12.5,
  f1L: 458, // Hz: the 1L mode of the page's worked example
  plot: { x0: 48, x1: 496, y0: 218, y1: 60, tMax: 9.5, pMax: 13 },
  strip: { y0: 336, y1: 246, aLo: 0.005, aHi: 0.3 },
  zoom: { x0: 604, x1: 812, y0: 218, y1: 60, ms: 20, pLo: 7.5, pHi: 12.8 },
  amp: { x0: 604, x1: 812, y0: 282, y1: 64, ms: 60, aLo: 0.003, aHi: 0.5 },
};
const iplC3 = IPULSE.cL / (IPULSE.At * IPULSE.AL);
const iplC2 = -iplC3 * (IPULSE.At + IPULSE.AL);
export const iplCoef = { c2: iplC2, c3: iplC3 };
/** The decay rate of small waves (s⁻¹, negative) at the time t of the burn. */
export const iplC1 = (t: number) => IPULSE.cE + (IPULSE.cL - IPULSE.cE) * ease((t - 4) / 3);
const iplRate = (t: number, A: number) => iplC1(t) * A + iplC2 * A * A + iplC3 * A ** 3;
/** The threshold and the limit cycle (peak to peak over the mean) at the time t. */
export const iplRoots = (t: number) => {
  const d = Math.sqrt(iplC2 * iplC2 - 4 * iplC3 * iplC1(t));
  return { thr: (-iplC2 + d) / (2 * iplC3), lim: (-iplC2 - d) / (2 * iplC3) };
};
const iplF = () => Math.exp(hotColdModel().piK * (HOTCOLD.inp.tHot - HOTCOLD.inp.tRef));
/** The end of the steady burn and of the tail-off (s) on the hot day. */
export const iplTimes = () => ({ te: (0.92 * HOTCOLD.tb) / iplF(), tEnd: HOTCOLD.tb / iplF() });
/** The stable mean pressure (MPa) of the hot-day trace. */
export const iplStable = (t: number) => hcPressure(HOTCOLD.inp.tHot, t);
const IPL_DT = 1e-4; // s between the stored amplitudes
const iplCache = new Map<string, Float64Array>();
const iplTrace = (tp: number, Ap: number) => {
  const key = `${tp}:${Ap}`;
  const old = iplCache.get(key);
  if (old) return old;
  const n = Math.round((Math.min(iplTimes().te, tp + 1.2) - tp) / IPL_DT);
  const h = IPL_DT / 5;
  const tr = new Float64Array(n + 1);
  let A = Ap;
  let t = tp;
  tr[0] = A;
  for (let i = 1; i <= n; i++) {
    for (let j = 0; j < 5; j++) {
      const k1 = iplRate(t, A);
      const k2 = iplRate(t + h / 2, A + (h * k1) / 2);
      const k3 = iplRate(t + h / 2, A + (h * k2) / 2);
      const k4 = iplRate(t + h, A + h * k3);
      A += (h * (k1 + 2 * k2 + 2 * k3 + k4)) / 6;
      t += h;
    }
    tr[i] = A;
  }
  iplCache.set(key, tr);
  return tr;
};
/** The amplitude dt seconds after a pulse of the size Ap at the time tp. */
export const iplAmp = (tp: number, Ap: number, dt: number) => {
  const tr = iplTrace(tp, Ap);
  const x = clamp01(dt / ((tr.length - 1) * IPL_DT)) * (tr.length - 1);
  const i = Math.min(tr.length - 2, Math.floor(x));
  return lerp(tr[i], tr[i + 1], x - i);
};
/** The time (s) after a pulse to reach the amplitude a (from below, or from above if down). */
export const iplReach = (tp: number, Ap: number, a: number, down = false) => {
  const tr = iplTrace(tp, Ap);
  for (let i = 0; i < tr.length; i++) if (down ? tr[i] <= a : tr[i] >= a) return i * IPL_DT;
  return NaN;
};
/** The band amplitude after the late 5% pulse: the model to the end of the steady burn, then only tapered. */
export const iplBand = (t: number) => {
  const { te, tEnd } = iplTimes();
  const I = IPULSE;
  if (t < I.tLate) return 0;
  if (t <= te) return iplAmp(I.tLate, I.pulse, t - I.tLate);
  return iplAmp(I.tLate, I.pulse, te - I.tLate) * clamp01(1 - (t - te) / (tEnd - te));
};
/** The mean pressure with the DC shift (MPa). */
export const iplMean = (t: number, A: number) => iplStable(t) * (1 + IPULSE.kap * A * A);
let iplSum: { mean: number; crest: number; t0: number; t1: number; tProof: number; tBurst: number; meanTe: number } | null = null;
/** After the late 5% pulse: the largest mean and crest, when the mean is above MEOP, and the crests above proof. */
export const iplSummary = () => {
  if (iplSum) return iplSum;
  const I = IPULSE;
  const { te } = iplTimes();
  const s = { mean: 0, crest: 0, t0: NaN, t1: NaN, tProof: NaN, tBurst: NaN, meanTe: iplMean(te, iplBand(te)) };
  for (let t = I.tLate; t <= te; t += 0.0005) {
    const A = iplBand(t);
    const m = iplMean(t, A);
    const c = m * (1 + A / 2);
    s.mean = Math.max(s.mean, m);
    s.crest = Math.max(s.crest, c);
    if (m > I.meop) {
      if (Number.isNaN(s.t0)) s.t0 = t;
      s.t1 = t;
    }
    if (c > I.proof && Number.isNaN(s.tProof)) s.tProof = t;
    if (c > I.burst && Number.isNaN(s.tBurst)) s.tBurst = t;
  }
  return (iplSum = s);
};
let iplSteepMax = 0;
const iplSteepRaw = (x: number) => {
  let s = 0;
  for (let n = 1; n <= 20; n++) s += ((8 * n) / (4 * n * n + 1)) * Math.sin(n * x);
  return s;
};
/** The head-end wave, peak to peak 1 at the limit cycle: a sine at a small amplitude, the steep 20-mode sum of
 * Flandro's Eq. 4 at the limit cycle (schematic between). */
export const iplWave = (x: number, A: number) => {
  if (!iplSteepMax) for (let i = 0; i < 4000; i++) iplSteepMax = Math.max(iplSteepMax, iplSteepRaw((2 * Math.PI * i) / 4000));
  const w = clamp01(A / IPULSE.AL);
  return (1 - w) * 0.5 * Math.sin(x) + (w * iplSteepRaw(x)) / (2 * iplSteepMax);
};
const iplLog = (A: number, lo: number, hi: number) => (Math.log10(A) - Math.log10(lo)) / (Math.log10(hi) - Math.log10(lo));
export const iplPlot = {
  x: (t: number) => IPULSE.plot.x0 + (t / IPULSE.plot.tMax) * (IPULSE.plot.x1 - IPULSE.plot.x0),
  y: (p: number) => IPULSE.plot.y0 - (p / IPULSE.plot.pMax) * (IPULSE.plot.y0 - IPULSE.plot.y1),
  sy: (A: number) => IPULSE.strip.y0 - iplLog(Math.max(A, IPULSE.strip.aLo), IPULSE.strip.aLo, IPULSE.strip.aHi) * (IPULSE.strip.y0 - IPULSE.strip.y1),
  zx: (ms: number) => IPULSE.zoom.x0 + (ms / IPULSE.zoom.ms) * (IPULSE.zoom.x1 - IPULSE.zoom.x0),
  zy: (p: number) => IPULSE.zoom.y0 - ((p - IPULSE.zoom.pLo) / (IPULSE.zoom.pHi - IPULSE.zoom.pLo)) * (IPULSE.zoom.y0 - IPULSE.zoom.y1),
  ax: (ms: number) => IPULSE.amp.x0 + (ms / IPULSE.amp.ms) * (IPULSE.amp.x1 - IPULSE.amp.x0),
  ay: (A: number) => {
    const { y0, y1, aLo, aHi } = IPULSE.amp;
    return y0 - clamp01(iplLog(Math.max(A, 1e-9), aLo, aHi)) * (y0 - y1);
  },
};
const iplPts = (pts: number[][]) => (pts.length < 2 ? 'M0,0' : `M${pts.map(([x, y]) => `${r2(x)},${r2(y)}`).join(' L')}`);
/** The times at which the band is drawn: dense just after the pulse, then every 20 ms. */
const iplBandTimes = (t1: number) => {
  const I = IPULSE;
  const ts = [0, 0.001, 0.002, 0.004, 0.006, 0.008, 0.012, 0.02].map((d) => I.tLate + d);
  for (let t = I.tLate + 0.04; t < t1; t += 0.02) ts.push(t);
  return [...ts.filter((t) => t < t1), t1];
};
const IPL_TEXT = ['A quiet hot-day firing', 'Stable to small waves only', 'A late pulse', 'Pulse late too, limit the shift'];

export function ipulse(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const I = IPULSE;
  const P = iplPlot;
  const { te, tEnd } = iplTimes();
  const sum = iplSummary();
  let tDraw = tEnd; // the stable trace is drawn to this time
  let stripOp = 1;
  let thrT = te; // the threshold curve is drawn to this time
  let zoomOp = 1;
  let ampOp = 0;
  let amp = 1; // the part of the amplitude curves drawn
  let zMode = 2; // the zoom: 0 no pulse, 1 the early pulse, 2 the late pulse
  let zMs = I.zoom.ms; // the zoom is drawn to this time (ms)
  let zOp = 1; // the zoom wave, its mean and the stable line: the old ones fade out where a step starts
  let band = tEnd; // the band and the shifted mean are drawn to this time
  let pE = 1;
  let pL = 1;
  let dE = 1;
  let dL = 1;
  let d4 = 1;
  if (k === 0) {
    tDraw = lerp(0.02, tEnd, ease(seg(u, 0.04, 0.68)));
    zMode = 0;
    zMs = I.zoom.ms * ease(seg(u, 0.72, 0.94));
    stripOp = 0;
    thrT = 0;
    band = 0;
    pE = pL = dE = dL = d4 = 0;
  } else if (k === 1) {
    stripOp = ease(seg(u, 0.02, 0.1));
    thrT = lerp(0, te, ease(seg(u, 0.08, 0.42)));
    zMode = u < 0.05 ? 0 : 1; // the step-1 zoom fades out first
    zOp = u < 0.05 ? 1 - ease(seg(u, 0, 0.05)) : ease(seg(u, 0.05, 0.1));
    pE = ease(seg(u, 0.44, 0.5));
    zMs = u < 0.05 ? I.zoom.ms : I.zoom.ms * ease(seg(u, 0.5, 0.84));
    dE = ease(seg(u, 0.86, 0.93));
    band = 0;
    pL = dL = d4 = 0;
  } else if (k === 2) {
    pL = ease(seg(u, 0.02, 0.08));
    dL = ease(seg(u, 0.04, 0.1));
    zMode = u < 0.05 ? 1 : 2; // the step-2 zoom fades out first
    zOp = u < 0.05 ? 1 - ease(seg(u, 0, 0.05)) : ease(seg(u, 0.05, 0.1));
    zMs = u < 0.05 ? I.zoom.ms : I.zoom.ms * ease(seg(u, 0.1, 0.42));
    band = lerp(I.tLate, tEnd, ease(seg(u, 0.46, 0.84)));
    d4 = 0;
  } else {
    zoomOp = 1 - ease(seg(u, 0, 0.05));
    ampOp = ease(seg(u, 0.05, 0.12));
    amp = ease(seg(u, 0.12, 0.58));
    d4 = ease(seg(u, 0.62, 0.72));
  }
  const st: State = { stat: { text: IPL_TEXT[k] } };
  // the stable hot-day trace
  const tr: number[][] = [];
  for (let t = 0; t < tDraw; t += t < 0.2 ? 0.01 : 0.025) tr.push([P.x(t), P.y(iplStable(t))]);
  tr.push([P.x(tDraw), P.y(iplStable(tDraw))]);
  st.trace = { d: iplPts(tr) };
  // the band and the mean with its shift, after the late pulse
  if (band > I.tLate) {
    const ts = iplBandTimes(band);
    const top: number[][] = [];
    const bot: number[][] = [];
    const mid: number[][] = [];
    for (const t of ts) {
      const A = iplBand(t);
      const m = iplMean(t, A);
      top.push([P.x(t), P.y(m * (1 + A / 2))]);
      bot.push([P.x(t), P.y(m * (1 - A / 2))]);
      mid.push([P.x(t), P.y(m)]);
    }
    st.band = { d: `${iplPts(top)} L${bot.reverse().map(([x, y]) => `${r2(x)},${r2(y)}`).join(' L')} Z` };
    st.meanDC = { d: iplPts(mid) };
  } else {
    st.band = { d: 'M0,0' };
    st.meanDC = { d: 'M0,0' };
  }
  const hiOn = band > sum.t0;
  st.meopHi = { x1: r2(P.x(sum.t0)), x2: r2(P.x(Math.min(band, sum.t1))), opacity: hiOn ? 1 : 0 };
  st.noteG = { opacity: k >= 2 && band > 8.2 ? 1 : 0 };
  st.pulE = { opacity: r2(pE) };
  st.pulL = { opacity: r2(pL) };
  // the strip: the pulse needed to start the oscillation
  st.stripG = { opacity: r2(stripOp) };
  const th: number[][] = [];
  for (let t = 0; t < thrT; t += 0.05) th.push([P.x(t), P.sy(iplRoots(t).thr)]);
  if (thrT > 0) th.push([P.x(thrT), P.sy(iplRoots(thrT).thr)]);
  st.thr = { d: iplPts(th) };
  st.thrT = { opacity: thrT >= te ? 1 : 0 };
  st.dotE = { opacity: r2(dE) };
  st.dotL = { opacity: r2(dL) };
  st.dot4 = { opacity: r2(d4) };
  // the zoom: the head-end pressure in the 20 ms after the pulse
  st.zoomG = { opacity: r2(zoomOp) };
  const tp = zMode === 1 ? I.tEarly : I.tLate;
  const Ap = zMode === 0 ? 0 : I.pulse;
  const zs = iplStable(tp);
  const wave: number[][] = [];
  const zMean: number[][] = [];
  const n = Math.ceil((300 * zMs) / I.zoom.ms);
  for (let i = 0; i <= n; i++) {
    const ms = (zMs * i) / Math.max(1, n);
    const A = Ap ? iplAmp(tp, Ap, ms / 1000) : 0;
    const m = iplMean(tp + ms / 1000, A);
    wave.push([P.zx(ms), P.zy(m * (1 + A * iplWave((2 * Math.PI * I.f1L * ms) / 1000, A)))]);
    zMean.push([P.zx(ms), P.zy(m)]);
  }
  st.zw = { d: zMs > 0.05 ? iplPts(wave) : 'M0,0', opacity: r2(zOp) };
  st.zm = { d: zMode === 2 && zMs > 0.05 ? iplPts(zMean) : 'M0,0', opacity: r2(zOp) };
  st.zs = { y1: r2(P.zy(zs)), y2: r2(P.zy(zs)), opacity: r2(zOp) };
  st.zt = { text: zMode === 0 ? 'at 7.3 s, no pulse, MPa' : `after the 5% pulse at ${tp.toFixed(1)} s, MPa` };
  // step 4: the amplitude after pulses of four sizes at 7.3 s
  st.ampG = { opacity: r2(ampOp) };
  I.sizes.forEach((a, i) => {
    const pts: number[][] = [];
    const m1 = I.amp.ms * amp;
    for (let ms = 0; ms < m1; ms += 0.25) pts.push([P.ax(ms), P.ay(iplAmp(I.tLate, a, ms / 1000))]);
    if (m1 > 0) pts.push([P.ax(m1), P.ay(iplAmp(I.tLate, a, m1 / 1000))]);
    st[`am${i}`] = { d: iplPts(pts) };
  });
  // the readout
  const pc = (a: number) => (100 * a).toFixed(a < 0.1 ? 1 : 0);
  const rise = [0.02, 0.05, 0.2].map((a) => Math.round(1000 * iplReach(I.tLate, a, 0.9 * I.AL)));
  let rd: string;
  if (k === 0) rd = tDraw < tEnd ? `hot day, 60 °C · stable mean ${iplStable(tDraw).toFixed(2)} MPa at ${tDraw.toFixed(1)} s` : `no pulse · mean peak ${hcBurn(HOTCOLD.inp.tHot).peak.toFixed(2)} MPa < MEOP ${I.meop.toFixed(2)} · small waves decay`;
  else if (k === 1) {
    const tenth = Math.round(1000 * iplReach(I.tEarly, I.pulse, I.pulse / 10, true));
    if (u < 0.44) rd = `pulse needed: ${pc(iplRoots(thrT).thr)}% at ${thrT.toFixed(1)} s`;
    else if (zMs < I.zoom.ms) rd = `5% at 3.0 s: ${pc(iplAmp(I.tEarly, I.pulse, zMs / 1000))}% p-p after ${Math.round(zMs)} ms`;
    else rd = `5% at 3.0 s: below the ${pc(iplRoots(I.tEarly).thr)}% threshold · a tenth in ${tenth} ms`;
  } else if (k === 2) {
    const A = iplAmp(I.tLate, I.pulse, zMs / 1000);
    if (u < 0.1) rd = `5% at 7.3 s: above the ${pc(I.At)}% threshold`;
    else if (zMs < I.zoom.ms) rd = `5% at 7.3 s: ${pc(A)}% p-p after ${Math.round(zMs)} ms · mean ${iplMean(I.tLate, A).toFixed(2)} MPa`;
    else rd = `5% at 7.3 s · ${pc(I.AL)}% p-p · mean ${sum.mean.toFixed(2)} > MEOP ${I.meop.toFixed(2)} · crests ${sum.crest.toFixed(1)} > proof ${I.proof.toFixed(1)} MPa`;
  } else rd = `1% decays · 2, 5, 20% reach 90% of ${pc(I.AL)}% p-p in ${rise.join(', ')} ms`;
  st.rd = { text: rd };
  return st;
}

// ---------------------------------------------------------------------------------------------------------------------
// 78. Fully integrated 4-node elements lock in bending, and more layers do not help (verify/fea-and-test)
// ---------------------------------------------------------------------------------------------------------------------
// The cantilever of Getting Started with Abaqus/CAE (2016), §4.1: 150 × 5 × 2.5 mm, E = 70 GPa, ν = 0, 5 N at the tip,
// beam theory 3.09 mm. The published tip deflections ÷ beam theory: CPS4 (Table 4-1) and CPS4R (Table 4-2) for the 1×6,
// 2×12, 4×12 and 8×24 meshes (depth × length), CPS8 for 1×6. Computed here with cantileverQ4() in src/lib/fea.ts (the
// tests check these constants against it): the root Gauss-point stress of the 1×6 mesh, and the two mesh studies. A
// 4-node element bent by a moment becomes a trapezoid; at its Gauss points the right angle changes, a false shear that
// stores (G/E)(l/H)² times the bending energy. Against the length, the beam depth is drawn 3 times larger and the
// deflection about 6.6 times larger (17.5 px/mm); the element panels are at their true 5:1 shape with the bending
// exaggerated. The hourglass row is schematic.
export const SLOCK = {
  ms: [6400, 6800, 9000, 8600],
  E: 70000,
  nu: 0,
  L: 150,
  H: 5,
  P: 5,
  ref: 3.09, // mm: beam theory, as the manual gives it
  meshes: [
    [1, 6],
    [2, 12],
    [4, 12],
    [8, 24],
  ],
  cps4: [0.074, 0.242, 0.242, 0.561], // Table 4-1
  cps4r: [20.3, 1.308, 1.051, 1.012], // Table 4-2
  cps8: 0.994, // Table 4-1, 1×6
  sig1: 0.07, // computed here: σx at the root Gauss point ÷ the beam stress there, CPS4 1×6
  depth: [0.242, 0.242, 0.242], // computed here: 2×12, 4×12, 8×12
  uniform: [0.242, 0.561, 0.836], // computed here: 2×12, 4×24, 8×48
  // the drawing
  beam: { x0: 70, x1: 470, top: 66, bot: 106, def: 54 },
  pan: { a: 75, h: 15, cy: 242, cx: [135, 375], th: 0.3 },
  chart: { x0: 580, x1: 836, y0: 250, sy: 116, top: 66, gx: [612, 672, 732, 792], w: 12 },
};
/** The false shear energy ÷ the bending energy in a 4-node element of length l and depth h bent by a moment. */
export const slkShear = (l: number, h: number, nu = SLOCK.nu) => (1 / (2 * (1 + nu))) * (1 - nu * nu) * (l / h) ** 2;
/** The two mesh studies of step 3 with the site's Richardson check (finest first). */
export const slkStudies = () => {
  const [d1, d2, d3] = SLOCK.depth;
  const [u1, u2, u3] = SLOCK.uniform;
  return { depth: richardson(d3, d2, d1, 1, 2, 4), uniform: richardson(u3, u2, u1, 1, 2, 4) };
};
const slkShape = (x: number) => (x * x * (3 - x)) / 2; // beam-theory deflection ÷ the tip deflection, x = position ÷ L
/** The mesh of the beam view: ny × nx elements, deflected by the fraction r of the beam-theory tip deflection. */
const slkMesh = (ny: number, nx: number, r: number) => {
  const B = SLOCK.beam;
  const X = (f: number) => B.x0 + f * (B.x1 - B.x0);
  const dy = (f: number) => B.def * r * slkShape(f);
  const parts: string[] = [];
  for (let j = 0; j <= ny; j++) {
    const y = B.top + ((B.bot - B.top) * j) / ny;
    const pts: string[] = [];
    for (let i = 0; i <= 48; i++) pts.push(`${r2(X(i / 48))},${r2(y + dy(i / 48))}`);
    parts.push(`M${pts.join(' L')}`);
  }
  for (let i = 0; i <= nx; i++) {
    const f = i / nx;
    parts.push(`M${r2(X(f))},${r2(B.top + dy(f))} L${r2(X(f))},${r2(B.bot + dy(f))}`);
  }
  return parts.join(' ');
};
/** One element panel at the centre cx: the material (curved, def ≥ 0) or a 4-node trapezoid, bent by the fraction b. */
const slkPanel = (cx: number, b: number, curved: boolean) => {
  const { a, h, cy, th } = SLOCK.pan;
  const t = th * b;
  const R = t > 1e-6 ? a / t : 1e9;
  const pt = (x: number, y: number) => {
    // x along, y up from the neutral axis, in px
    if (!curved) return [cx + x * (1 + (t * y) / a), cy - y];
    const phi = x / R;
    const rho = R + y;
    return [cx + rho * Math.sin(phi), cy + R - rho * Math.cos(phi)];
  };
  const line = (f: (s: number) => number[], n: number) => {
    const pts: string[] = [];
    for (let i = 0; i <= n; i++) {
      const [x, y] = f(i / n);
      pts.push(`${r2(x)},${r2(y)}`);
    }
    return `M${pts.join(' L')}`;
  };
  const g = 1 / Math.sqrt(3);
  const outline = `${line((s) => pt(-a + 2 * a * s, -h), 24)} ${line((s) => pt(a, -h + 2 * h * s), 2).replace('M', 'L')} ${line((s) => pt(a - 2 * a * s, h), 24).replace('M', 'L')} Z`;
  const gauss = [-g, g].map((q) => `${line((s) => pt(-a + 2 * a * s, q * h), 24)} ${line((s) => pt(q * a, -h + 2 * h * s), 2)}`).join(' ');
  const pts = [-g, g].flatMap((p) => [-g, g].map((q) => pt(p * a, q * h)));
  return { outline, gauss, pts };
};
const SLK_TEXT = ['Bend one element', 'False shear takes the energy', 'More layers change nothing', 'Use elements that can bend'];

export function slock(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const S = SLOCK;
  const B = S.beam;
  const C = S.chart;
  let ghost = 1; // the beam-theory outline
  let bend = 1; // the bending of the element panels
  let mesh = 0; // which mesh of the four
  let r = S.cps4[0]; // the drawn deflection ÷ beam theory
  let panOp = 1; // the two element panels of steps 1 and 2
  let matOp = 1; // the material panel (step 1) and the energy bars (step 2) share the left place
  let enOp = 0;
  let en = 0;
  let reac = 0;
  let bars = [0, 0, 0, 0]; // the CPS4 bars
  let rBars = 0; // the CPS4R and CPS8 bars
  let flag = 0;
  let study = 0;
  let s4 = 0; // the step-4 elements
  let wig = 0;
  let q8 = false;
  if (k === 0) {
    ghost = ease(seg(u, 0.08, 0.34));
    r = 0;
    bend = ease(seg(u, 0.4, 0.82));
  } else if (k === 1) {
    r = S.cps4[0] * ease(seg(u, 0.04, 0.3));
    matOp = 1 - ease(seg(u, 0.32, 0.37));
    enOp = ease(seg(u, 0.37, 0.43));
    en = ease(seg(u, 0.43, 0.66));
    bars = [ease(seg(u, 0.04, 0.3)), 0, 0, 0];
    reac = ease(seg(u, 0.72, 0.8));
  } else if (k === 2) {
    panOp = 1 - ease(seg(u, 0, 0.05));
    matOp = 0;
    const st = [0.06, 0.22, 0.38, 0.54];
    mesh = st.reduce((m, s, i) => (u >= s ? i : m), 0);
    const prev = S.cps4[Math.max(0, mesh - 1)];
    r = lerp(prev, S.cps4[mesh], ease(seg(u, st[mesh], st[mesh] + 0.08)));
    bars = st.map((s, i) => (i === 0 ? 1 : ease(seg(u, s, s + 0.08)))); // the 1×6 bar stays from step 2
    flag = ease(seg(u, 0.46, 0.5));
    study = ease(seg(u, 0.7, 0.78));
    enOp = 1; // the energy bars fade out with their panel
    en = 1;
    reac = 1 - ease(seg(u, 0, 0.05));
  } else {
    panOp = 0;
    matOp = 0;
    mesh = 0;
    q8 = true;
    r = lerp(S.cps4[3], S.cps8, ease(seg(u, 0.04, 0.24)));
    bars = [1, 1, 1, 1];
    rBars = ease(seg(u, 0.3, 0.6));
    study = 1 - ease(seg(u, 0, 0.05)); // the study text and the flag fade out first, then the step-4 elements fade in
    flag = study;
    s4 = ease(seg(u, 0.05, 0.13));
    wig = Math.sin(2 * Math.PI * 4 * seg(u, 0.1, 0.9)) * ease(seg(u, 0.1, 0.18)) * (1 - ease(seg(u, 0.82, 0.9)));
  }
  const st: State = { stat: { text: SLK_TEXT[k] } };
  const [ny, nx] = S.meshes[mesh];
  st.mesh = { d: slkMesh(ny, nx, r) };
  // the beam-theory outline
  const g: string[] = [];
  for (const y of [B.top, B.bot]) {
    const pts: string[] = [];
    for (let i = 0; i <= 48; i++) pts.push(`${r2(B.x0 + (i / 48) * (B.x1 - B.x0))},${r2(y + B.def * ghost * slkShape(i / 48))}`);
    g.push(`M${pts.join(' L')}`);
  }
  st.ghost = { d: g.join(' '), opacity: ghost > 0 ? 1 : 0 };
  st.ghostT = { opacity: ghost >= 1 ? 1 : 0 };
  const tipY = B.top + B.def * r * slkShape(1);
  st.load = { transform: `translate(0 ${r2(tipY - B.top)})` };
  st.meshT = { text: q8 ? 'CPS8 (8-node), 1×6' : `CPS4, ${ny}×${nx} (depth × length)` };
  st.reacG = { opacity: r2(reac) };
  // the element panels: the material and the 4-node element
  st.panG = { opacity: r2(panOp) };
  st.matG = { opacity: r2(matOp) };
  const m = slkPanel(S.pan.cx[0], bend, true);
  const q = slkPanel(S.pan.cx[1], bend, false);
  st.matO = { d: m.outline };
  st.matL = { d: m.gauss };
  st.q4O = { d: q.outline };
  st.q4L = { d: q.gauss };
  q.pts.forEach(([x, y], i) => (st[`gp${i}`] = { cx: r2(x), cy: r2(y) }));
  m.pts.forEach(([x, y], i) => (st[`mp${i}`] = { cx: r2(x), cy: r2(y) }));
  st.angT = { opacity: bend > 0.9 ? 1 : 0 };
  // step 2: the energy in one element
  st.enG = { opacity: r2(enOp) };
  st.enS = { width: r2(10 * slkShear(S.L / 6, S.H) * en) };
  st.enB = { width: r2(10 * Math.min(1, en * 8)) };
  st.enT = { opacity: en >= 1 ? 1 : 0 };
  // step 3: the two mesh studies
  st.studyG = { opacity: r2(study) };
  // step 4: an 8-node element, a 1-point element and the hourglass row
  st.s4G = { opacity: r2(s4) };
  const q8p = slkPanel(120, 1, true);
  const q4r = slkPanel(360, 1, false);
  st.q8O = { d: q8p.outline };
  st.q4rO = { d: q4r.outline };
  const { a, h, cy } = S.pan;
  st.q4rL = { d: `M${r2(360 - a)},${cy} L${r2(360 + a)},${cy} M360,${r2(cy - h)} L360,${r2(cy + h)}` };
  const hg: string[] = [];
  const hx0 = 280;
  const hw = 40;
  const hy = 282;
  const hh = 16;
  const d = 7 * wig;
  for (let i = 0; i < 4; i++) {
    const x1 = hx0 + i * hw;
    const s1 = i % 2 === 0 ? 1 : -1;
    const tl = x1 + s1 * d;
    const bl = x1 - s1 * d;
    const tr = x1 + hw - s1 * d;
    const br = x1 + hw + s1 * d;
    hg.push(`M${r2(bl)},${hy + hh / 2} L${r2(br)},${hy + hh / 2} L${r2(tr)},${hy - hh / 2} L${r2(tl)},${hy - hh / 2} Z`);
  }
  st.hgP = { d: hg.join(' ') };
  // the bar chart: tip deflection ÷ beam theory
  const by = (v: number) => C.y0 - C.sy * Math.min(v, (C.y0 - C.top) / C.sy);
  S.cps4.forEach((v, i) => {
    const y = by(v * bars[i]);
    st[`cb${i}`] = { y: r2(y), height: r2(C.y0 - y) };
    st[`ct${i}`] = { y: r2(by(v) - 5), opacity: bars[i] >= 1 ? (k < 3 ? 1 : r2(1 - ease(seg(u, 0, 0.05)))) : 0 };
  });
  S.cps4r.forEach((v, i) => {
    const y = C.y0 - (C.y0 - by(v)) * rBars;
    st[`rb${i}`] = { y: r2(y), height: r2(C.y0 - y) };
    if (i > 0) st[`rt${i}`] = { y: r2(by(v) - 5), opacity: rBars >= 1 ? 1 : 0 };
  });
  const y8 = C.y0 - (C.y0 - by(S.cps8)) * rBars;
  st.qb = { y: r2(y8), height: r2(C.y0 - y8) };
  st.qt = { y: r2(by(S.cps8) - 5), opacity: rBars >= 1 ? 1 : 0 };
  st.over = { opacity: rBars >= 1 ? 1 : 0 };
  st.flagG = { opacity: r2(flag) };
  st.legR = { opacity: r2(rBars) };
  st.btT = { opacity: r2(1 - ease(seg(rBars, 0, 0.3))) }; // the CPS4R labels take its place
  // the readout
  const f3 = (v: number) => v.toFixed(3);
  const sd = slkStudies();
  let rd: string;
  if (k === 0) rd = `beam theory: tip deflection ${S.ref.toFixed(2)} mm · elements 25 × 5 mm`;
  else if (k === 1) rd = `CPS4 1×6: tip ${f3(S.cps4[0] * bars[0])} × beam theory · root stress ${f3(S.sig1)} × (computed here)`;
  else if (k === 2) rd = study > 0 ? `2×12 → 4×12: ${f3(S.cps4[1])} → ${f3(S.cps4[2])} (Table 4-1) · uniform study: p = ${sd.uniform.p.toFixed(2)}` : `CPS4 ${ny}×${nx}: tip ${f3(S.cps4[mesh])} × beam theory (Abaqus Table 4-1)`;
  else rd = `1×6, tip ÷ beam theory: CPS4 ${f3(S.cps4[0])} · CPS4R ${S.cps4r[0].toFixed(1)} · CPS8 ${f3(S.cps8)}`;
  st.rd = { text: rd };
  return st;
}

// ---------------------------------------------------------------------------------------------------------------------
// 79. A chamfer on the part lengthens the lever on a retaining ring (joints/locking-and-retention)
// ---------------------------------------------------------------------------------------------------------------------
// A DIN 471 shaft ring 35 × 1.5 (Seeger A 35) with the values of the Seeger-Orbis catalogue (2007), data chart 10 and
// section 7: groove ⌀33.0, 1.0 mm deep; FN 17.8 kN (groove, shaft yield 200 N/mm²), FR 30.8 kN (sharp, square part),
// FRg 5.55 kN (2.0 mm chamfer or radius), K 60.1 kN·mm; no safety factor against yield. Seeger's lever arm of the dishing
// moment: 0.3 + 0.002·d1 for a sharp part, g + 0.05 with a chamfer g; other chamfers FRg' = FRg·g/g', not above FR; an
// edge break e on the groove cuts FN in proportion to the depth that remains. Rotor Clip counts radial play as a chamfer
// of the same size (applied here to this ring, for illustration). Computed here: the turn of the ring F·h/K (Timoshenko's
// twisted ring gives the same K formula). Seeger gives the axial movement F·h²/K + V, with an initial displacement V of
// 0.02 to 0.05 mm; the turn about the groove edge gives the F·h²/K part by itself. The ring section (through its back,
// where it is widest) is enlarged with all parts to one scale, and it turns about the groove edge at the true angle. Its
// escape is schematic.
export const DISH = {
  ms: [5600, 6800, 10400, 8800],
  d1: 35,
  s: 1.5,
  b: 3.9,
  t: 1.0,
  FN: 17.8, // kN
  FR: 30.8,
  FRg: 5.55,
  g: 2.0, // mm: the chamfer of FRg
  K: 60.1, // kN·mm
  edge: 0.3, // mm: an edge break on the groove (step 4)
  // the drawing: 25 px for each mm, the shaft surface at y = ys, the groove wall that takes the load at x = xw
  k: 25,
  xw: 300,
  ys: 196,
  wash: 0.8, // mm: the support washer as drawn
  chart: { x0: 690, sx: 4.05, y: [84, 112, 140, 168, 196], h: 14 },
};
/** Seeger's lever arm of the dishing moment (mm): a sharp part (g = 0), or a chamfer, radius or play g. */
export const dshArm = (g = 0) => (g > 0 ? g + 0.05 : 0.3 + 0.002 * DISH.d1);
/** The rated load of the ring (kN) with a chamfer g on the part: FRg·g/g', not above FR. */
export const dshCap = (g = 0) => (g > 0 ? Math.min(DISH.FR, (DISH.FRg * DISH.g) / g) : DISH.FR);
/** The turn of the ring (deg) under the load F (kN) with the lever arm h (mm). */
export const dshTurn = (F: number, h: number) => ((F * h) / DISH.K) * (180 / Math.PI);
/** The axial movement of the ring (mm), F·h²/K. */
export const dshMove = (F: number, h: number) => (F * h * h) / DISH.K;
/** The groove value (kN) with an edge break e (mm). */
export const dshGroove = (e = 0) => (DISH.FN * (DISH.t - e)) / DISH.t;
const DSH_TEXT = ['A sharp, square part', 'The hidden lever: the ring dishes', 'A 2 mm chamfer: 5.55 kN', 'Sharp abutment, or a washer'];

export function dish(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const D = DISH;
  const C = D.chart;
  let slide = 1; // the part slides in
  let g = 0; // the chamfer on the part as drawn (mm)
  let F = 0; // the load (kN)
  let arrow = 1;
  let esc = 0; // the schematic escape of the ring
  let wash = 0; // the support washer slides in
  let bars = [1, 0, 0, 0, 0];
  let groove2 = 0; // the groove line with the edge break
  let mark = 0; // "the groove reaches its rating first"
  const h0 = dshArm();
  const hg = dshArm(D.g);
  let h = h0;
  if (k === 0) {
    slide = ease(seg(u, 0.04, 0.34));
    arrow = ease(seg(u, 0.38, 0.5));
    bars = [ease(seg(u, 0.55, 0.75)), 0, 0, 0, 0];
  } else if (k === 1) {
    F = D.FR * ease(seg(u, 0.06, 0.8));
    mark = F >= D.FN ? 1 : 0;
  } else if (k === 2) {
    g = D.g * ease(seg(u, 0.06, 0.14));
    h = lerp(h0, hg, ease(seg(u, 0.06, 0.14)));
    F = u < 0.05 ? D.FR * (1 - ease(seg(u, 0, 0.04))) : D.FRg * ease(seg(u, 0.16, 0.4));
    bars = [1, ease(seg(u, 0.4, 0.46)), ease(seg(u, 0.5, 0.56)), ease(seg(u, 0.58, 0.64)), 0];
    esc = ease(seg(u, 0.7, 0.92));
  } else {
    g = D.g;
    esc = 1 - ease(seg(u, 0, 0.05));
    wash = ease(seg(u, 0.06, 0.24));
    h = lerp(hg, h0, ease(seg(u, 0.24, 0.3)));
    F = u < 0.05 ? D.FRg * (1 - ease(seg(u, 0, 0.04))) : D.FN * ease(seg(u, 0.32, 0.62)); // unload first, as in step 3
    bars = [1, 1, 1, 1, ease(seg(u, 0.62, 0.68))];
    groove2 = ease(seg(u, 0.74, 0.82));
  }
  const st: State = { stat: { text: DSH_TEXT[k] } };
  const th = dshTurn(F, h); // deg
  // the escape: the ring turns on and lifts out of the groove (schematic)
  const thE = th + 32 * esc;
  const lift = 34 * esc;
  st.ring = { transform: `translate(${r2(10 * esc)} ${r2(-lift)}) rotate(${r2(thE)} ${D.xw} ${D.ys})`, opacity: r2(1 - 0.45 * esc) };
  st.ghostR = { opacity: F > 0.5 || esc > 0 ? 1 : 0 };
  // the part: it slides in from the left and follows the face of the ring
  const tr = (th * Math.PI) / 180;
  const ringL = D.xw - D.s * D.k; // the left face of the ring
  const follow = D.s * D.k * (1 - Math.cos(tr)) + h * D.k * Math.sin(tr);
  const back = k === 3 ? D.wash * D.k * ease(seg(u, 0.02, 0.06)) : 0; // the part moves back for the washer
  const px = -70 * (1 - slide) + follow - back;
  const gx = g * D.k;
  // the part as a polygon: the face is at x = ringL, its bore on the shaft, a 45° chamfer of g at the corner
  const fx = ringL + px;
  st.part = { points: `60,70 ${r2(fx)},70 ${r2(fx)},${r2(D.ys - gx)} ${r2(fx - gx)},${D.ys} 60,${D.ys}` };
  st.washG = { transform: `translate(${r2(follow)} ${r2(-90 * (1 - wash))})`, opacity: r2(wash) };
  // the load, the reaction and the lever arm
  const yl = D.ys - h * D.k;
  st.load = { transform: `translate(${r2(px + back)} ${r2(yl - D.ys)})`, opacity: r2(arrow * (1 - esc)) };
  st.reac = { opacity: r2(arrow * (1 - esc)) };
  const xa = D.xw + 44;
  st.arm = { d: `M${xa},${D.ys} V${r2(yl)} M${xa - 5},${D.ys} H${xa + 5} M${xa - 5},${r2(yl)} H${xa + 5}`, opacity: r2(arrow * (1 - esc)) };
  st.armX = { d: `M${r2(ringL + px + back - 4)},${r2(yl)} H${xa + 5}`, opacity: r2(arrow * (1 - esc)) };
  st.armT = { text: `lever arm ${h.toFixed(2)} mm`, y: r2(Math.min(D.ys - 4, (D.ys + yl) / 2 + 4)), opacity: r2(arrow * (1 - esc)) };
  st.escT = { opacity: esc > 0.3 ? 1 : 0 };
  st.ringL = { opacity: r2(1 - esc) };
  st.washT = { opacity: wash >= 1 ? 1 : 0 };
  // the chart: the rated load of the ring in each case, and the groove value
  const caps = [D.FR, D.FRg, dshCap(1), dshCap(1), D.FR];
  caps.forEach((c, i) => {
    st[`cb${i}`] = { width: r2(C.sx * c * bars[i]) };
    st[`ct${i}`] = { opacity: bars[i] >= 1 ? 1 : 0 };
  });
  st.fnG = { opacity: r2(bars[0]) };
  st.fn2G = { opacity: r2(groove2) };
  st.loadL = { x1: r2(C.x0 + C.sx * F), x2: r2(C.x0 + C.sx * F), opacity: F > 0.2 && esc === 0 ? 1 : 0 };
  st.loadT = { x: r2(C.x0 + C.sx * F), opacity: st.loadL.opacity };
  st.markT = { opacity: k === 1 && mark ? 1 : 0 };
  st.govT = { opacity: k === 3 && F >= D.FN ? 1 : 0 };
  st.gapT = { opacity: bars[3] >= 1 ? 1 : 0 };
  // the readout
  const f1 = (v: number) => v.toFixed(1);
  let rd: string;
  if (k === 0) rd = `sharp, square part · lever arm ${h0.toFixed(2)} mm · ring ${f1(D.FR)} kN · groove ${f1(D.FN)} kN`;
  else if (k === 1) rd = `F = ${f1(F)} kN · moment ${(F * h).toFixed(1)} N·m · ring turns ${th.toFixed(1)}°`;
  else if (k === 2) {
    if (u < 0.05) rd = 'the part is unloaded';
    else if (u < 0.42) rd = `${D.g.toFixed(1)} mm chamfer · lever arm ${h.toFixed(2)} mm · F = ${F.toFixed(2)} kN · turns ${th.toFixed(1)}°`;
    else if (u < 0.5) rd = `${D.g.toFixed(1)} mm chamfer · lever arm ${hg.toFixed(2)} mm · ${D.FRg} kN (${Math.round((100 * D.FRg) / D.FR)}% of the ring rating)`;
    else if (u < 0.7) rd = `1.0 mm chamfer: ${f1(dshCap(1))} kN · 1.0 mm radial gap (Rotor Clip's rule): ${f1(dshCap(1))} kN`;
    else rd = `load above ${D.FRg} kN: not given by the catalogue`;
  } else rd = groove2 > 0 ? `washer: arm ${h0.toFixed(2)} mm · groove ${f1(D.FN)} kN governs · ${D.edge} mm edge break: ${f1(dshGroove(D.edge))} kN` : wash < 1 || h.toFixed(2) === hg.toFixed(2) ? 'the part moves back · a support washer slides in' : `support washer · lever arm ${h.toFixed(2)} mm · F = ${f1(F)} kN · ring turns ${th.toFixed(1)}°`;
  st.rd = { text: rd };
  return st;
}

// ---------------------------------------------------------------------------------------------------------------------
// 80. Ultrasound through the case wall: the first echo barely shows an unbond, the tenth echo shows it (motor/bondlines)
// ---------------------------------------------------------------------------------------------------------------------
// The 1.377 mm D6AC wall of the site's 300 mm motor with 2 mm of EPDM, at two spots: rubber bonded to the steel, and an
// air gap (an unbond) behind the steel. A ray sum at normal incidence: R = (Z₂ − Z₁)/(Z₂ + Z₁), Z = ρc. Echo n of the
// back wall is T·T'·R_bⁿ·R_f⁽ⁿ⁻¹⁾; the coupling, the front face and the steel loss are taken the same at the two spots,
// so the ratio of the two trains is (R_bond/R_air)ⁿ. Steel 7850 kg/m³ (the site's D6AC) and 5850 m/s (4340 steel, the
// Evident velocity table); EPDM 1100 kg/m³ (the site) and 1610 m/s (an illustrative value: the rubbers of the Evident
// table and the insulation of Smith, NASA-CR-180975, span 1485 to 1800 m/s); water 1000 kg/m³ and 1480 m/s; air 1.2
// kg/m³ and 343 m/s; zero loss in the steel, as in Smith's model. The heights are relative to the first unbond echo.
// The layers are drawn to one scale (30 px for each mm); the rays are drawn at an angle. The 10 MHz probe and the trace
// at a propellant unbond (no visible change, from Smith's Titan rubber loss extrapolated to 10 MHz) are illustrations.
export const RDOWN = {
  ms: [5200, 6400, 11200, 9200],
  steel: { rho: 7850, c: 5850 },
  rubber: { rho: 1100, c: 1610 },
  water: { rho: 1000, c: 1480 },
  air: { rho: 1.2, c: 343 },
  wall: 1.377, // mm
  epdm: 2, // mm
  f: 10, // MHz
  n: 20, // echoes on the trace
  // the section: two spots, 30 px for each mm; the zigzag starts x0 into each spot, dx a traverse, nz round trips drawn
  spots: [30, 185],
  w: 140,
  x0: 12,
  dx: 10,
  nz: 6,
  yTop: 92,
  // the traces: time axis (px for each µs), the two baselines, px for a height of 1 (the first unbond echo)
  tr: { x0: 452, sx: 38, base: [140, 250], h: 64 },
};
type Medium = { rho: number; c: number };
/** Acoustic impedance (MRayl). */
export const rdnZ = (m: Medium) => (m.rho * m.c) / 1e6;
/** Pressure reflection for a wave in medium 1 at a face with medium 2. */
export const rdnR = (z1: number, z2: number) => (z2 - z1) / (z2 + z1);
/** The back-face reflection in the steel: bonded rubber, or air. */
export const rdnBack = (bonded: boolean) => rdnR(rdnZ(RDOWN.steel), rdnZ(bonded ? RDOWN.rubber : RDOWN.air));
/** The front-face reflection in the steel, with the water path. */
export const rdnFront = () => rdnR(rdnZ(RDOWN.steel), rdnZ(RDOWN.water));
/** The round trip in the wall (µs). */
export const rdnTrip = () => ((2 * RDOWN.wall) / RDOWN.steel.c) * 1000;
/** The back of the steel at y (px). */
export const rdnBackY = () => RDOWN.yTop + RDOWN.wall * 30;
/** Echo n of the back wall, relative to the first unbond echo. */
export const rdnEcho = (n: number, bonded: boolean) =>
  (Math.abs(rdnBack(bonded)) ** n * Math.abs(rdnFront()) ** (n - 1)) / Math.abs(rdnBack(false));
/** The bonded echo n divided by the unbond echo n. */
export const rdnRatio = (n: number) => (rdnBack(true) / rdnBack(false)) ** n;
export const rdnDb = (n: number) => 20 * Math.log10(rdnRatio(n));
const RDN_TEXT = ['Two spots on the case wall', 'Each bounce leaks into the rubber', 'The tenth echo shows it', 'A method for each bondline'];

export function ringdown(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const D = RDOWN;
  const T = D.tr;
  const trip = rdnTrip();
  const yB = rdnBackY();
  let inc = 1; // the incident pulse from the probe
  let spotL = 1; // the labels of the two spots
  let n = 0; // the echoes received (float)
  let rub = 0; // the labels at the back face
  let e1 = 0; // the echo-1 values
  let ghost = 0; // the unbond envelope over the bonded trace
  let mk = 0; // the marker at echo 10
  let prop = 0;
  let propT = 0;
  const m = [0, 0, 0];
  if (k === 0) {
    spotL = ease(seg(u, 0.04, 0.2));
    inc = ease(seg(u, 0.3, 0.55));
  } else if (k === 1) {
    n = ease(seg(u, 0.06, 0.5));
    rub = ease(seg(u, 0.5, 0.6));
    e1 = ease(seg(u, 0.6, 0.7));
  } else if (k === 2) {
    rub = 1;
    e1 = 1 - ease(seg(u, 0, 0.05));
    n = 1 + 19 * seg(u, 0.06, 0.86);
    ghost = ease(seg(u, 0.06, 0.12));
    mk = n >= 10 ? 1 : 0;
  } else {
    rub = 1;
    n = D.n;
    ghost = 1;
    mk = 1;
    prop = ease(seg(u, 0.06, 0.2));
    propT = ease(seg(u, 0.2, 0.3));
    m[0] = ease(seg(u, 0.36, 0.46));
    m[1] = ease(seg(u, 0.52, 0.62));
    m[2] = ease(seg(u, 0.68, 0.78));
  }
  const st: State = { stat: { text: RDN_TEXT[k] } };
  st.inc = { opacity: r2(inc) };
  st.spotG = { opacity: r2(spotL) };
  // the zigzag ray in each spot: q traverses (two for each round trip), nz round trips drawn
  const q = Math.min(2 * n, 2 * D.nz);
  const pts = (x0: number) => {
    const out = [`${x0},${D.yTop}`];
    const j0 = Math.floor(q);
    for (let j = 1; j <= j0; j++) out.push(`${x0 + j * D.dx},${r2(j % 2 ? yB : D.yTop)}`);
    const fr = q - j0;
    if (fr > 0) {
      const ya = j0 % 2 ? yB : D.yTop;
      const yb = j0 % 2 ? D.yTop : yB;
      out.push(`${r2(x0 + (j0 + fr) * D.dx)},${r2(lerp(ya, yb, fr))}`);
    }
    return out.join(' ');
  };
  const head = (x0: number) => {
    const j0 = Math.floor(q);
    const fr = q - j0;
    const ya = j0 % 2 ? yB : D.yTop;
    const yb = j0 % 2 ? D.yTop : yB;
    return { cx: r2(x0 + (j0 + fr) * D.dx), cy: r2(lerp(ya, yb, fr)) };
  };
  const moving = (k === 1 && n > 0 && n < 1) || (k === 2 && q > 2 && q < 2 * D.nz) ? 1 : 0;
  D.spots.forEach((s, i) => {
    const x0 = s + D.x0;
    st[`zz${i}`] = { points: pts(x0), opacity: n > 0 ? 1 : 0 };
    st[`pd${i ? 'B' : 'A'}`] = { ...head(x0), opacity: moving };
  });
  // the share that goes into the rubber at each bonded bounce: it appears, then the rubber absorbs it
  for (let j = 0; j < D.nz; j++) {
    const hit = 2 * j + 1;
    const a = clamp01((q - hit) * 4);
    const fade = 1 - 0.65 * clamp01((q - hit) / 1.5);
    st[`lk${j}`] = { opacity: r2(a * fade) };
  }
  st.rubG = { opacity: r2(rub) };
  // the traces
  for (let i = 1; i <= D.n; i++) {
    const vis = clamp01(n - i + 1);
    st[`eb${i}`] = { y2: r2(T.base[0] - T.h * rdnEcho(i, true) * vis), opacity: vis > 0 ? 1 : 0 };
    st[`eu${i}`] = { y2: r2(T.base[1] - T.h * rdnEcho(i, false) * vis), opacity: vis > 0 ? 1 : 0 };
  }
  const nG = Math.min(D.n, Math.max(1, n));
  const gp: string[] = [];
  for (let i = 1; i <= Math.floor(nG); i++) gp.push(`${r2(T.x0 + T.sx * i * trip)},${r2(T.base[0] - T.h * rdnEcho(i, false))}`);
  st.ghost = { points: gp.join(' '), opacity: r2(ghost) };
  st.e1G = { opacity: r2(e1) };
  st.mkG = { opacity: mk };
  st.propU = { opacity: r2(prop) };
  st.propT = { opacity: r2(propT) };
  m.forEach((v, i) => (st[`note${i}`] = { opacity: r2(v) }));
  // the readout
  const R = (b: boolean) => rdnBack(b).toFixed(2).replace('-', '−');
  let rd: string;
  if (k === 0) rd = `wall ${D.wall.toFixed(2)} mm · EPDM ${D.epdm} mm · round trip ${trip.toFixed(2)} µs · ${D.f} MHz (illustration)`;
  else if (k === 1) rd = n < 1 ? `the pulse crosses the wall and comes back in ${trip.toFixed(2)} µs` : `echo 1 · bonded R = ${R(true)} · unbond R = ${R(false)} · ${(-rdnDb(1)).toFixed(1)} dB (${Math.round(100 * (1 - rdnRatio(1)))}%)`;
  else if (k === 2) {
    const ni = Math.max(1, Math.floor(n + 1e-9));
    rd = `echo ${ni} · bonded ${rdnRatio(ni).toFixed(2)} × unbond · −${(-rdnDb(ni)).toFixed(1)} dB`;
  } else rd = 'ring-down UT for the steel–rubber bond · X-ray for the propellant bond';
  st.rd = { text: rd };
  return st;
}

// ---------------------------------------------------------------------------------------------------------------------
// 81. Water left in a leak path by the proof test can hold back the test gas until the path dries (make/leak-testing)
// ---------------------------------------------------------------------------------------------------------------------
// For illustration only: a chain of weld pores through the 1.377 mm wall of the welded D6AC case, drawn as a straight
// round path of the size of the leak-testing page's allowable path: viscousDiameter() of 1 × 10⁻⁵ std cm³/s of helium
// over 3 mm at 700 kPa gauge, 1.66 µm. The proof at 11 MPa pushes water through it (Poiseuille, 1.0016 mPa·s); after the
// drain the water stays. The entry pressure of a round path is 4γcosθ/d (Hartwig & McQuillen, AIAA-2012-0759, eq. 1),
// with γ = 72.74 mN/m at 20 °C (IAPWS R1-76(2014)): θ = 0 is the upper bound; Zhang et al. (Materials 17, 2024) measured
// 70.8° on 304 stainless steel cleaned with alcohol. This holds only while water covers the outer end; when the outer
// surface moves into the path, only contact-angle hysteresis and the throats hold the water (Bico & Quéré 2001; not
// modelled), so the path can open earlier. Drying: vapour diffusion from the outer end, x² = 2·D·ρv·(1 − RH)·t/ρw, with
// D = 2.42 × 10⁻⁵ m²/s at 20 °C (the Marrero & Mason correlation) and a Knudsen term d·v̄/3 in series, ρv 0.017314 and
// ρw 998.16 kg/m³ (NIST WebBook), 50% RH. The 40 °C dry purge from both ends uses 2.77 × 10⁻⁵ m²/s, 0.051242 and
// 992.18 kg/m³. Clearing above the entry pressure: Poiseuille flow of the shortening column, t = 16μL²/(d²(Δp − p_b)).
// The slot has the same viscous helium flow over 1 mm of crack length (parallel plates, w³ = 24πd⁴/(256b)), and holds
// 2γcosθ/w. All drying and clearing times are estimates.
export const WPATH = {
  ms: [6400, 6400, 11600, 8800],
  qAllow: 1e-5, // std cm³/s of helium over the 3 mm contact at 700 kPa gauge (the page's worked example)
  Lseal: 3, // mm
  L: 1.377, // mm: the case wall
  L10: 10, // mm: a longer path through linked pores (assumed)
  proof: 11, // MPa
  test: 0.1, // MPa gauge: the low-pressure check (illustration)
  check: 0.7, // MPa gauge: the leak-check pressure of the site's worked examples
  hold: 60, // s: a proof hold, for illustration
  gamma: 0.07274, // N/m at 20 °C
  thetaLo: 70.76, // deg: the measured contact angle (the lower bubble point)
  muW: 1.0016e-3, // Pa·s at 20 °C
  dry: { D: 2.42e-5, rhoV: 0.017314, rhoW: 998.16, RH: 0.5, T: 293.15 },
  purge: { D: 2.77e-5, rhoV: 0.051242, rhoW: 992.18, RH: 0, T: 313.15 },
  slotB: 1, // mm: the crack length of the slot
  // the drawing: the wall from x 110 to 330 (160 px for each mm), the path at y 145 to 155
  wall: { x0: 110, x1: 330, yp: 150, hp: 5 },
  bar: { x0: 470, sx: 300, y: 72, h: 12 }, // px for each MPa
  chart: { x0: 470, sx: 90, y0: 270 }, // x: 90 px for each decade of hours from 0.01 h; y: 100 px for 1.2 × 10⁻⁶ std cm³/s
};
const wpHe = lkGasOf('he');
/** The diameter of the allowable round path (m). */
export const wpD = () => viscousDiameter(toSI(WPATH.qAllow, 'atmccs'), WPATH.Lseal * 1e-3, WPATH.check * 1e6 + P_ATM, P_ATM, wpHe);
/** The entry pressure of a round water-filled path (Pa), 4γcosθ/d. */
export const wpBubble = (theta = 0, d = wpD()) => (4 * WPATH.gamma * Math.cos((theta * Math.PI) / 180)) / d;
/** The dry helium leak (std cm³/s) of a round path at a gauge pressure p (MPa) over the length L (mm). */
export const wpLeak = (p: number, L = WPATH.L, d = wpD()) => fromSI(viscousQ(d, L * 1e-3, p * 1e6 + P_ATM, P_ATM, wpHe), 'atmccs');
/** Water through the path during the proof (µL/h). */
export const wpProofFlow = () => ((Math.PI * wpD() ** 4 * WPATH.proof * 1e6) / (128 * WPATH.muW * WPATH.L * 1e-3)) * 1e9 * 3600;
type WpAir = typeof WPATH.dry;
const wpDeff = (a: WpAir, d: number) => {
  const vbar = Math.sqrt((8 * 8.314462618 * a.T) / (Math.PI * 0.018015));
  return 1 / (1 / a.D + 1 / ((d * vbar) / 3));
};
/** The time (h) for the dry front to move x (mm) from one open end. */
export const wpDryTime = (x: number, a: WpAir = WPATH.dry, d = wpD()) => ((x * 1e-3) ** 2 * a.rhoW) / (2 * wpDeff(a, d) * a.rhoV * (1 - a.RH)) / 3600;
/** The dry front (mm from the outer end) at the time t (h). */
export const wpFront = (t: number) => WPATH.L * Math.sqrt(Math.max(0, t) / wpDryTime(WPATH.L));
/** The time (s) to push the water column out at a gauge pressure p (MPa), θ = 0. */
export const wpClear = (p: number, L = WPATH.L, d = wpD()) => (16 * WPATH.muW * (L * 1e-3) ** 2) / (d ** 2 * (p * 1e6 - wpBubble(0, d)));
/** The slot with the same viscous helium flow over WPATH.slotB of crack length: its width (m). */
export const wpSlot = () => ((24 * Math.PI * wpD() ** 4) / (256 * WPATH.slotB * 1e-3)) ** (1 / 3);
export const wpSlotBubble = (theta = 0) => (2 * WPATH.gamma * Math.cos((theta * Math.PI) / 180)) / wpSlot();
const WP_TEXT = ['Proof with water: the path fills', 'The water surface holds', 'Later, the same case leaks', 'Dry it, then test'];

export function wetpath(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const W = WPATH;
  const P = W.wall;
  const B = W.bar;
  const C = W.chart;
  const tDry = wpDryTime(W.L);
  let inWater = 0; // the water inside the case (proof)
  let fill = 0; // the path filled from the inside (0..1 of the wall)
  let drop = 0; // water over the outer end
  let pr = 0; // the pressure on the bar (MPa); above the scale for the proof
  let proofOn = 0;
  let he = 0; // helium inside
  let bow = 0; // the water surface at the inner end bows
  let band = 0;
  let pass = 0;
  let t = 0.01; // h after the drain (chart)
  let cursor = 0;
  let hatch = 0;
  let open = 0; // the path is empty: the gas leaks
  let leakT = 0;
  let clr = 0;
  let strip = 0;
  let slot = 0;
  let purge = 0; // the purge dries the refilled path from both ends (0..1)
  let refill = 0;
  if (k === 0) {
    inWater = ease(seg(u, 0.04, 0.12)) * (1 - ease(seg(u, 0.66, 0.8)));
    proofOn = ease(seg(u, 0.04, 0.12)) * (1 - ease(seg(u, 0.66, 0.8)));
    fill = ease(seg(u, 0.12, 0.42));
    drop = ease(seg(u, 0.42, 0.5));
  } else if (k === 1) {
    fill = 1;
    drop = 1;
    he = ease(seg(u, 0.06, 0.2));
    pr = W.test * ease(seg(u, 0.1, 0.4));
    bow = ease(seg(u, 0.2, 0.4));
    band = ease(seg(u, 0.3, 0.42));
    cursor = ease(seg(u, 0.44, 0.52));
    pass = ease(seg(u, 0.6, 0.7));
  } else if (k === 2) {
    fill = 1;
    he = 1;
    pr = W.test;
    bow = 1;
    band = 1;
    cursor = 1;
    pass = 1 - ease(seg(u, 0, 0.05));
    drop = 1 - ease(seg(u, 0.05, 0.12));
    hatch = ease(seg(u, 0.06, 0.12));
    const s = seg(u, 0.12, 0.66);
    t = 10 ** (-2 + (Math.log10(tDry) + 2) * s);
    open = u >= 0.66 ? 1 : 0;
    leakT = ease(seg(u, 0.68, 0.74));
    clr = ease(seg(u, 0.82, 0.9));
    if (u >= 0.8) pr = lerp(W.test, W.check, ease(seg(u, 0.8, 0.84)));
  } else {
    he = 1 - ease(seg(u, 0, 0.05));
    inWater = proofOn = ease(seg(u, 0.04, 0.07)) * (1 - ease(seg(u, 0.16, 0.19))); // the next proof refills the path
    band = 1;
    cursor = 1;
    hatch = 1;
    open = 1;
    leakT = 1 - ease(seg(u, 0, 0.05));
    clr = 1 - ease(seg(u, 0, 0.05));
    t = tDry;
    pr = lerp(W.check, 0, ease(seg(u, 0, 0.05)));
    refill = ease(seg(u, 0.06, 0.16));
    purge = ease(seg(u, 0.2, 0.4));
    strip = ease(seg(u, 0.42, 0.52));
    slot = ease(seg(u, 0.58, 0.68));
    bow = 1 - ease(seg(u, 0, 0.05));
  }
  const st: State = { stat: { text: WP_TEXT[k] } };
  // the water in the path: from the inner end (with its surface bowed by the gas) to the outer water surface
  const span = P.x1 - P.x0;
  let xa = P.x0;
  let xb = P.x0 + span * fill;
  if (k === 2) xb = P.x1 - span * Math.min(1, wpFront(t) / W.L) * ease(seg(u, 0.05, 0.12));
  if (k === 2 && open) xb = xa;
  if (k === 3) {
    // empty at the start, refilled by the next proof, then dried from both ends by the purge
    xa = P.x0 + (span / 2) * purge;
    xb = refill > 0 ? P.x0 + span * refill - (span / 2) * purge : P.x0;
  }
  const y0 = P.yp - P.hp;
  const y1 = P.yp + P.hp;
  const b = 5 * bow * (xb - xa > 12 ? 1 : 0);
  const cr = drop >= 1 || xb - xa < 12 ? 0 : 4; // a curved outer surface once it is inside the path
  st.water = {
    d: xb - xa > 0.5 ? `M${r2(xa)},${y0} H${r2(xb)} Q${r2(xb - cr)},${P.yp} ${r2(xb)},${y1} H${r2(xa)} Q${r2(xa + 2 * b)},${P.yp} ${r2(xa)},${y0} Z` : 'M0,0',
    opacity: xb - xa > 0.5 ? 1 : 0,
  };
  st.drop = { rx: r2(5 * drop), ry: r2(9 * drop), opacity: drop > 0 ? 1 : 0 };
  st.inW = { opacity: r2(0.35 * inWater) };
  st.inWT = { opacity: r2(inWater) };
  st.heG = { opacity: r2(he) };
  st.heP = { text: `${Math.round(pr * 1000)} kPa` };
  st.dryT = { x: r2((xb + P.x1) / 2), opacity: k === 2 && !open && xb < P.x1 - 30 ? 1 : 0 };
  st.outG = { opacity: k === 2 ? open : k === 3 ? r2(1 - ease(seg(u, 0, 0.05))) : 0 };
  // the pressure bar
  st.prB = { width: r2(proofOn > 0 ? 1.2 * B.sx * proofOn : B.sx * pr) };
  st.proofT = { opacity: r2(proofOn) };
  st.bandG = { opacity: r2(band) };
  st.slotG = { opacity: r2(slot) };
  // the chart: a 100 kPa check made t hours after the drain
  const xt = C.x0 + C.sx * (Math.log10(t) + 2);
  st.cur = { x1: r2(xt), x2: r2(xt), opacity: r2(cursor) };
  st.hatchG = { opacity: r2(hatch) };
  const xo = C.x0 + C.sx * (Math.log10(tDry) + 2);
  const yq = C.y0 - (wpLeak(W.test) / 1.2e-6) * 100;
  st.sig = { d: open ? `M${C.x0},${C.y0} H${r2(xo)} V${r2(yq)} H${r2(Math.max(xo, xt))}` : `M${C.x0},${C.y0} H${r2(xt)}`, opacity: r2(cursor) };
  st.passT = { opacity: r2(pass) };
  st.leakT = { opacity: r2(leakT) };
  st.clrT = { opacity: r2(clr) };
  st.stripT = { opacity: r2(strip) };
  st.purgeG = { opacity: k === 3 && purge > 0 && purge < 1 ? 1 : 0 };
  // the readout
  const kPa = (v: number) => Math.round(v / 1000);
  let rd: string;
  if (k === 0) rd = u < 0.66 ? `proof ${W.proof} MPa · ${wpProofFlow().toFixed(1)} µL/h through the path · ${((wpProofFlow() * W.hold) / 3600).toFixed(2)} µL in a 1 min hold` : 'drained · the path stays full of water';
  else if (k === 1) rd = `He ${kPa(W.test * 1e6)} kPa g · bubble point ${kPa(wpBubble(0))} kPa (θ = 0) · flow 0 · pass`;
  else if (k === 2) {
    const x = Math.min(W.L, wpFront(t));
    if (u < 0.12) rd = 'the water over the outer end dries first';
    else if (!open) rd = `t = ${t < 0.1 ? t.toFixed(3) : t.toFixed(2)} h · dry ${x.toFixed(2)} of ${W.L.toFixed(2)} mm · water still in the path · can open earlier`;
    else if (u < 0.8) rd = `t = ${tDry.toFixed(2)} h · path empty · He ${wpLeak(W.test).toExponential(1)} std cm³/s · ${(wpLeak(W.test) / wpLeak(W.test, W.Lseal)).toFixed(1)} × the limit`;
    else rd = `a wet path at ${kPa(W.check * 1e6)} kPa g: the water goes out in ${Math.round(wpClear(W.check) * 1000)} ms`;
  } else rd = u < 0.2 ? 'start again from the proof: the path fills with water' : u < 0.56 ? `40 °C dry purge, both ends: ${Math.round((wpDryTime(W.L / 2, W.purge) * 60))} min for the wall path (this example only)` : `a slot with the same leak: ${(wpSlot() * 1e6).toFixed(2)} µm or less · holds ${(wpSlotBubble(0) / 1e6).toFixed(1)} MPa or more (θ = 0)`;
  st.rd = { text: rd.replace(/(\d)\.(\d)e-(\d+)/, (_m, a, c, e) => `${a}.${c} × 10⁻${String(e).split('').map((ch) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+ch]).join('')}`) };
  return st;
}

// ---------------------------------------------------------------------------------------------------------------------
// 82. The cold check passes, but during chilldown the flange can be cold while its bolts are still warm
//     (materials/cryogenic)
// ---------------------------------------------------------------------------------------------------------------------
// The worked-example flange of the cryogenic page: M8 A-286 bolts through a 20 mm grip of 6061-T6 at 12 kN, a seal that
// needs 6 kN a bolt, liquid oxygen at 90.2 K. The preload is F = F0 − k·g·(c_flange − c_bolt), as preloadShift() in
// src/lib/cryogenic.ts, with the NIST contraction fits for 6061-T6 ('al') and the austenitic 304/316 fit that the site
// uses for A-286 ('aus'), copied from src/data/cryogenic.json, and the joint stiffness of the CryoCalc Joint tab
// (boltStiffness and memberStiffness of src/lib/bolts.ts: E 201 and 69 GPa, a 1.5d bearing face), written out so that
// this bundle does not load the material data; tests/explainer.test.ts checks them against those libraries. The cold
// check (bolt and flange at 90.2 K) and the warm-bolt bound (bolts at 293 K) need no heat-transfer data. A real chilldown
// lies between: how far the bolts lag depends on the film and contact conductances, which are not modelled here. The
// spring stack and the Invar spacer (balancingSpacer, E 141 GPa as a ring 16/8.4 mm under the nut, a longer bolt) are for
// this example only. Fukuoka & Yao (J. JIME 50(5), 2015) measured, for a stainless steel pipe flange with stainless
// steel bolts in liquid nitrogen, a bolt force down to about 65% at the cold steady state.
export const CHILL = {
  ms: [6000, 7200, 11600, 9600],
  g: 20, // mm
  F0: 12000, // N
  Fmin: 6000, // N
  TL: 90.2, // K
  Tw: 293, // K
  kSoft: 79700, // N/mm: the joint with a spring stack (the bound is then just above 6 kN)
  // M8 coarse: d 8, P 1.25; bearing face 1.5d
  d: 8,
  P: 1.25,
  Eb: 201000,
  Em: 69000,
  Es: 141000, // Invar 36
  curves: {
    al: { poly: [-412.77, -0.30389, 8.7696e-3, -9.9821e-6, 0], tLow: 18, f: -415.45 },
    aus: { poly: [-295.54, -0.39811, 9.2683e-3, -2.0261e-5, 1.7127e-8], tLow: 23, f: -300.04 },
    invar: { poly: [-52.65, 0.1009, 8.395e-4, -1.973e-6, 8.794e-11], tLow: 80, f: -40 },
  },
  // the drawing: the chart (flange temperature from 293 K to 90.2 K over 350 px; 14 px for each kN)
  chart: { x0: 470, w: 350, y0: 250, sy: 14 },
  sh: 1.2, // px for each µm of shrink
};
type ChlCurve = keyof typeof CHILL.curves;
const chlPoly = (p: number[], T: number) => p[0] + p[1] * T + p[2] * T ** 2 + p[3] * T ** 3 + p[4] * T ** 4;
/** Integrated contraction (L293 − LT)/L293, as contraction() in src/lib/cryogenic.ts. */
export const chlC = (key: ChlCurve, T: number) => {
  if (T >= CHILL.Tw) return 0;
  const c = CHILL.curves[key];
  const v = T < c.tLow ? c.f : chlPoly(c.poly, T);
  return -(v - chlPoly(c.poly, CHILL.Tw)) * 1e-5;
};
/** Bolt stiffness (N/mm) of a fully threaded bolt in a grip g, as boltStiffness(). */
export const chlKb = (g = CHILL.g) => {
  const { d, P } = CHILL;
  const Ad = (Math.PI / 4) * d ** 2;
  const A3 = (Math.PI / 4) * (d - 1.226869 * P) ** 2;
  return CHILL.Eb / ((0.5 * d) / Ad + g / A3 + (0.5 * d) / A3 + (0.4 * d) / Ad);
};
/** Stiffness of the clamped parts (N/mm), as memberStiffness() with a 1.5d bearing face. */
export const chlKm = (g = CHILL.g) => {
  const { d } = CHILL;
  const dw = 1.5 * d;
  const ta = Math.tan(Math.PI / 6);
  const ratio = ((g * ta + dw - d) * (dw + d)) / ((g * ta + dw + d) * (dw - d));
  return (Math.PI * CHILL.Em * d * ta) / (2 * Math.log(ratio));
};
/** The joint stiffness k_b·k_m/(k_b + k_m) (N/mm). */
export const chlK = () => (chlKb() * chlKm()) / (chlKb() + chlKm());
/** The preload (N) with the flange at Tf and the bolt at Tb. */
export const chlF = (Tf: number, Tb: number, k = chlK()) => CHILL.F0 - k * CHILL.g * (chlC('al', Tf) - chlC('aus', Tb));
/** The flange temperature (K) at which the preload reaches Fmin with the bolts at Tb. */
export const chlCross = (Tb = CHILL.Tw, k = chlK()) => {
  let lo = CHILL.TL;
  let hi = Tb;
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2;
    if (chlF(m, Tb, k) < CHILL.Fmin) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
};
/** The spring rate (N/mm) in series with the joint that gives the soft joint stiffness. */
export const chlSpring = () => 1 / (1 / CHILL.kSoft - 1 / chlK());
/** The Invar spacer under the nut that balances the cold state: its length (mm), and the preload with the bolts at 293 K,
 *  with the spacer as cold as the flange (bound) and with the spacer at 293 K (warm). */
export const chlSpacer = () => {
  const { g, TL, d } = CHILL;
  const ca = chlC('al', TL);
  const cb = chlC('aus', TL);
  const s = (g * (ca - cb)) / (cb - chlC('invar', TL));
  const kb = chlKb(g + s);
  const km = chlKm();
  const ks = (CHILL.Es * (Math.PI / 4) * (16 ** 2 - 8.4 ** 2)) / s;
  const kmS = 1 / (1 / km + 1 / ks);
  const kS = (kb * kmS) / (kb + kmS);
  void d;
  return { s, k: kS, bound: CHILL.F0 - kS * (ca * g + chlC('invar', TL) * s), warm: CHILL.F0 - kS * ca * g };
};
const CHL_TEXT = ['The cold check passes', 'The liquid cools the flange first', 'If the bolts stay warm: slack', 'Design for the warm bolt'];

export function chill(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const H = CHILL;
  const C = H.chart;
  const T6 = chlCross();
  let Tf = H.Tw;
  let Tb = H.Tw;
  let kj = chlK();
  let cc = 0; // the cold-check line drawn to (0..1)
  let bd = 0; // the bound drawn to (0..1 of 293 → 90.2 K)
  let liq = 0;
  let mark84 = 0;
  let band = 0;
  let meas = 0;
  let soft = 0;
  let springs = 0;
  let note4 = 0;
  let reset = 0;
  if (k === 0) {
    liq = ease(seg(u, 0.04, 0.12));
    const s = ease(seg(u, 0.1, 0.8));
    Tf = Tb = lerp(H.Tw, H.TL, s);
    cc = s;
  } else if (k === 1) {
    cc = 1;
    reset = ease(seg(u, 0, 0.1)); // warm again: start the chilldown
    liq = u < 0.12 ? 1 - reset : ease(seg(u, 0.12, 0.16));
    const back = lerp(H.TL, H.Tw, reset);
    if (u < 0.12) {
      Tf = Tb = back;
    } else {
      const s = ease(seg(u, 0.14, 0.8));
      Tf = lerp(H.Tw, T6, s);
      bd = (H.Tw - Tf) / (H.Tw - H.TL);
    }
    mark84 = ease(seg(u, 0.82, 0.9));
  } else if (k === 2) {
    cc = 1;
    liq = 1;
    mark84 = 1;
    const s = ease(seg(u, 0.04, 0.5));
    Tf = lerp(T6, H.TL, s);
    bd = (H.Tw - Tf) / (H.Tw - H.TL);
    band = ease(seg(u, 0.62, 0.72));
    meas = ease(seg(u, 0.76, 0.86));
  } else {
    cc = 1;
    liq = 1;
    mark84 = 1;
    bd = 1;
    band = 1;
    Tf = H.TL;
    meas = 1 - ease(seg(u, 0, 0.05));
    springs = ease(seg(u, 0.08, 0.22));
    soft = ease(seg(u, 0.24, 0.4));
    kj = lerp(chlK(), H.kSoft, ease(seg(u, 0.24, 0.4)));
    note4 = ease(seg(u, 0.42, 0.5));
  }
  const F = chlF(Tf, Tb, kj);
  const st: State = { stat: { text: CHL_TEXT[k] } };
  const xT = (T: number) => C.x0 + ((H.Tw - T) / (H.Tw - H.TL)) * C.w;
  const yF = (f: number) => C.y0 - (C.sy * Math.max(0, f)) / 1000;
  const line = (to: number, fn: (T: number) => number) => {
    const n = 48;
    const pts: string[] = [];
    const Tend = lerp(H.Tw, H.TL, to);
    for (let i = 0; i <= n; i++) {
      const T = lerp(H.Tw, Tend, i / n);
      pts.push(`${r2(xT(T))},${r2(yF(fn(T)))}`);
    }
    return pts.join(' ');
  };
  st.cc = { points: cc > 0 ? line(cc, (T) => chlF(T, T)) : `${C.x0},${r2(yF(H.F0))}`, opacity: cc > 0 ? 1 : 0 };
  st.bd = { points: bd > 0 ? line(bd, (T) => chlF(T, H.Tw)) : `${C.x0},${r2(yF(H.F0))}`, opacity: bd > 0 ? 1 : 0 };
  st.ccT = { opacity: cc >= 1 ? 1 : 0 };
  st.bdT = { opacity: k >= 2 ? r2(ease(seg(k === 2 ? u : 1, 0.5, 0.6))) : 0 };
  st.mk = { cx: r2(xT(Tf)), cy: r2(yF(F)) };
  st.m84 = { opacity: r2(mark84) };
  st.bandP = { opacity: r2(0.16 * band) };
  st.bandT = { opacity: r2(k === 3 ? 1 - ease(seg(u, 0.1, 0.2)) : band) };
  st.measG = { opacity: r2(meas) };
  st.softG = { opacity: r2(soft) };
  st.springG = { opacity: r2(springs) };
  st.n40 = { opacity: r2(note4) };
  // the section: the cold shown as a blue overlay on each part
  const cold = (T: number) => r2((0.75 * (H.Tw - T)) / (H.Tw - H.TL));
  st.flC = { opacity: cold(Tf) };
  st.boC = { opacity: cold(Tb) };
  st.boN = { opacity: cold(Tb) };
  st.liq = { opacity: r2(0.6 * liq) };
  st.tfT = { text: `flange ${Math.round(Tf)} K` };
  st.tbT = { text: `bolt ${Math.round(Tb)} K` };
  const shG = chlC('al', Tf) * H.g * 1000;
  const shB = chlC('aus', Tb) * H.g * 1000;
  st.shG = { height: r2(H.sh * shG) };
  st.shB = { height: r2(H.sh * shB) };
  st.shGT = { text: `${shG.toFixed(1)} µm` };
  st.shBT = { text: `${shB.toFixed(1)} µm` };
  const slack = F <= 0 ? ease(clamp01(-F / 200)) : 0;
  st.nutG = { transform: `translate(0 ${r2(6 * slack + 24 * springs)})` };
  st.boX = { opacity: r2(springs) };
  st.gapT = { opacity: r2(slack * (1 - clamp01(20 * springs))) };
  st.sealOk ={ opacity: F >= H.Fmin - 0.5 ? 1 : 0 };
  st.sealLow = { opacity: F >= H.Fmin - 0.5 ? 0 : 1 };
  // the readout
  const kN = (f: number, n = 2) => (f / 1000).toFixed(n);
  let rd: string;
  if (k === 0) rd = u < 0.8 ? `both at ${Math.round(Tf)} K · ${kN(F)} kN` : `both at ${H.TL} K · grip ${shG.toFixed(1)} µm, bolt ${shB.toFixed(1)} µm · difference ${(shG - shB).toFixed(1)} µm · ${kN(F)} kN (−${Math.round((100 * (H.F0 - F)) / H.F0)}%)`;
  else if (k === 1) rd = u < 0.12 ? 'warm again · now the liquid reaches the bore' : u < 0.82 ? `bolts ${H.Tw} K · flange ${Math.round(Tf)} K · ${kN(F)} kN` : `bolts ${H.Tw} K · flange ${Math.round(T6)} K, ${Math.round(H.Tw - T6)} K colder · ${kN(F, 1)} kN`;
  else if (k === 2) rd = u < 0.76 ? `bolts ${H.Tw} K · flange ${Tf < 91 ? Tf.toFixed(1) : Math.round(Tf)} K · grip ${shG.toFixed(1)} µm shorter · ${F <= 0 ? '0 kN: slack' : `${kN(F)} kN`}` : 'measured, same-metal joint in LN₂: bolt force down to about 65%';
  else rd = u < 0.24 ? 'conical spring washers in series with each bolt' : `spring stack · joint ${(kj / 1000).toFixed(1)} kN/mm · warm bolts ${F <= 0 ? '0 kN (slack)' : `${kN(F, 1)} kN`} · cold ${kN(chlF(H.TL, H.TL, kj), 1)} kN`;
  st.rd = { text: rd };
  return st;
}

// ---------------------------------------------------------------------------------------------------------------------
// 83. A cold motor in a warm hall: bonded to the cold grain, the case stays below the dew point for hours
//     (motor/transient-thermal)
// ---------------------------------------------------------------------------------------------------------------------
// Implicit 1-D radial conduction (finite volumes, log-mean conductances) through the propellant annulus, 2 mm of EPDM and
// the 1.377 mm D6AC wall of the page's worked examples, with a closed (insulated) bore. Start soaked through at −40 °C,
// then air at 20 °C and 50% RH. The properties are copied from src/data/materials.json (tests/explainer.test.ts checks
// them against src/lib/materials.ts), constant, with perfect contact. h includes radiation. The long edge of the band is
// still air (h = 8 W/m²K) with no latent heat; the short edge is moving air (h = 15 W/m²K) with the latent heat of frost
// below 0 °C and of dew above it, mass transfer by the Chilton–Colburn analogy with all of h taken as convection (more
// water and a shorter time than a split into convection and radiation). The frost melts at 0 °C; its insulation is not
// modelled. In the heat balance the dew runs off; the water count includes all water collected, as if none ran off.
// Dew point and saturation pressure: the Magnus formulae with the WMO constants (WMO-No. 8, 2008, Annex 4.B). The two
// edges are solved once, on first use (a few ms). dt must divide SWEAT.rec (300 s) and stay at 60 s or less: at 90 to
// 120 s the moving-air curve moves by up to 2.3 K near the end of the melt.
export const SWEAT = {
  ms: [5200, 6400, 9600, 7600],
  a: 0.05, // m: the 100 mm bore
  b: 0.15, // m: the 300 mm grain
  tI: 0.002, // m: EPDM
  tC: 0.001377, // m: the D6AC wall
  // k (W/m·K), ρ (kg/m³), c (J/kg·K)
  steel: [43, 7850, 480],
  epdm: [0.25, 1100, 2000],
  prop: [0.4, 1770, 1300],
  T0: -40, // °C, soaked through
  Ta: 20, // °C, the hall
  RH: 0.5,
  h: [8, 15], // W/m²K: still air, moving air
  air: [1.204, 1005, 0.85], // ρ, c_p, Lewis number of water vapour in air
  Rv: 461.5, // J/(kg·K)
  Lf: 333.6e3, // J/kg
  dt: 60, // s (60 s or less, and it must divide rec)
  nP: 50, // propellant cells
  tEnd: 12 * 3600, // s
  rec: 300, // s between stored points
  bag: 0.5, // m³ of air in the bag, for illustration
  chart: { x0: 480, w: 350, y0: 270, sy: 10 / 3 }, // y = y0 − (T − T0)·sy
};
/** Saturation vapour pressure (hPa) over water and over ice, Magnus with the WMO constants (WMO-No. 8, Annex 4.B). */
export const swEw = (t: number) => 6.112 * Math.exp((17.62 * t) / (243.12 + t));
export const swEi = (t: number) => 6.112 * Math.exp((22.46 * t) / (272.62 + t));
/** The dew point (°C) of air at t (°C) and the relative humidity rh (0..1). */
export const swDew = (t = SWEAT.Ta, rh = SWEAT.RH) => {
  const g = Math.log(rh) + (17.62 * t) / (243.12 + t);
  return (243.12 * g) / (17.62 - g);
};
/** The water vapour density (kg/m³) of air at t (°C) and rh. */
export const swVap = (t = SWEAT.Ta, rh = SWEAT.RH) => (rh * swEw(t) * 100) / (SWEAT.Rv * (t + 273.15));
/** The bare wall alone, lumped: its time constant (s) at h, the time (s) to reach T (°C), and its temperature at t (s). */
export const swTau = (h = SWEAT.h[0]) => (SWEAT.steel[1] * SWEAT.steel[2] * SWEAT.tC) / h;
export const swBareTime = (T: number, h = SWEAT.h[0]) => swTau(h) * Math.log((SWEAT.Ta - SWEAT.T0) / (SWEAT.Ta - T));
export const swBareT = (t: number, h = SWEAT.h[0]) => SWEAT.Ta - (SWEAT.Ta - SWEAT.T0) * Math.exp(-t / swTau(h));

type SwRun = { Ts: Float32Array; Tb: Float32Array; dep: Float32Array; ice: Float32Array; zero: number; dew: number };
let swCache: { slow: SwRun; fast: SwRun } | null = null;
/** One run: the case surface (Ts), the bore (Tb), the water collected so far (kg/m², as if none ran off) and the frost
 *  on the case, every SWEAT.rec seconds; and the times (s) at 0 °C with the frost gone, and at the dew point. */
export const swRun = (h: number, latent: boolean, rh = SWEAT.RH, dt = SWEAT.dt, nP = SWEAT.nP): SwRun => {
  const S = SWEAT;
  if (S.rec % dt !== 0) throw new Error('swRun: dt must divide SWEAT.rec');
  const layers: [number[], number, number][] = [[S.prop, S.b - S.a, nP], [S.epdm, S.tI, 6], [S.steel, S.tC, 2]];
  const rc: number[] = [];
  const re: number[] = [];
  const k: number[] = [];
  const C: number[] = [];
  let r = S.a;
  for (const [m, t, n] of layers) {
    for (let j = 0; j < n; j++) {
      const s = r + (t * j) / n;
      const e = r + (t * (j + 1)) / n;
      rc.push((s + e) / 2);
      re.push(e);
      k.push(m[0]);
      C.push((m[1] * m[2] * (e * e - s * s)) / 2);
    }
    r += t;
  }
  const N = rc.length;
  const R = r;
  const G = rc.slice(0, -1).map((c, i) => 1 / (Math.log(re[i] / c) / k[i] + Math.log(rc[i + 1] / re[i]) / k[i + 1]));
  const Gs = 1 / (Math.log(R / rc[N - 1]) / k[N - 1]); // the outer cell centre to the surface
  const Gsur = 1 / (1 / Gs + 1 / (h * R));
  const hm = h / (S.air[0] * S.air[1] * Math.pow(S.air[2], 2 / 3)); // m/s, all of h taken as convection
  const rv = (e: number) => (e * 100) / (S.Rv * (S.Ta + 273.15)); // kg/m³, at the air temperature
  const rvA = rv(rh * swEw(S.Ta));
  const Td = swDew(S.Ta, rh);
  const n = Math.round(S.tEnd / dt);
  const every = Math.round(S.rec / dt);
  const m = n / every + 1;
  const out: SwRun = { Ts: new Float32Array(m), Tb: new Float32Array(m), dep: new Float32Array(m), ice: new Float32Array(m), zero: NaN, dew: NaN };
  let T = new Array<number>(N).fill(S.T0);
  out.Ts[0] = out.Tb[0] = S.T0;
  let ice = 0;
  let dep = 0;
  const A = new Float64Array(N);
  const B = new Float64Array(N);
  const Cc = new Float64Array(N);
  const D = new Float64Array(N);
  const cp = new Float64Array(N);
  const dp = new Float64Array(N);
  const solve = () => {
    cp[0] = Cc[0] / B[0];
    dp[0] = D[0] / B[0];
    for (let i = 1; i < N; i++) {
      const q = B[i] - A[i] * cp[i - 1];
      cp[i] = Cc[i] / q;
      dp[i] = (D[i] - A[i] * dp[i - 1]) / q;
    }
    const x = new Array<number>(N);
    x[N - 1] = dp[N - 1];
    for (let i = N - 2; i >= 0; i--) x[i] = dp[i] - cp[i] * x[i + 1];
    return x;
  };
  for (let s = 1; s <= n; s++) {
    const Ts = T[N - 1];
    let md = 0; // kg/(m²·s): frost below 0 °C, dew above; the dew runs off, the frost stays until it melts
    if (latent) md = Math.max(0, hm * (rvA - rv(Ts < 0 ? swEi(Ts) : swEw(Ts))));
    const q = md * (Ts < 0 ? 2.501e6 + S.Lf : 1000 * (2501 - 2.38 * Ts)); // W/m², WMO-No. 8 for the vaporisation
    for (let i = 0; i < N; i++) {
      const c = C[i] / dt;
      A[i] = i > 0 ? -G[i - 1] : 0;
      Cc[i] = i < N - 1 ? -G[i] : 0;
      B[i] = c + (i > 0 ? G[i - 1] : 0) + (i < N - 1 ? G[i] : 0);
      D[i] = c * T[i];
    }
    B[N - 1] += Gsur;
    D[N - 1] += Gsur * S.Ta + (q * Gsur) / h;
    let x = solve();
    let melting = false;
    if (ice > 0 && x[N - 1] > 0) {
      // the frost holds the wall at 0 °C; the heat left over melts it
      const d = D[N - 1];
      const g = -A[N - 1];
      A[N - 1] = 0;
      B[N - 1] = 1;
      D[N - 1] = 0;
      x = solve();
      ice = Math.max(0, ice - (((d + g * x[N - 2]) / R) * dt) / S.Lf);
      melting = true;
    }
    T = x;
    if (md > 0) {
      dep += md * dt;
      if (T[N - 1] < 0 && !melting) ice += md * dt;
    }
    const t = s * dt;
    if (Number.isNaN(out.zero) && T[N - 1] >= 0 && ice <= 0) out.zero = t;
    if (Number.isNaN(out.dew) && T[N - 1] >= Td) out.dew = t - (dt * (T[N - 1] - Td)) / (T[N - 1] - Ts); // interpolated
    if (s % every === 0) {
      const j = s / every;
      out.Ts[j] = T[N - 1];
      out.Tb[j] = T[0];
      out.dep[j] = dep;
      out.ice[j] = ice;
    }
  }
  return out;
};
/** The two edges of the band: still air with no latent heat (the longest time), and moving air with the latent heat of
 *  the frost and the dew (the shortest). Solved once, on first use. */
export const swModel = () => (swCache ??= { slow: swRun(SWEAT.h[0], false), fast: swRun(SWEAT.h[1], true) });
/** A stored series at the time t (s), interpolated. */
export const swAt = (a: Float32Array, t: number) => {
  const x = Math.min(Math.max(t / SWEAT.rec, 0), a.length - 1);
  const i = Math.min(Math.floor(x), a.length - 2);
  return a[i] + (a[i + 1] - a[i]) * (x - i);
};
/** The first time (s) at which a stored series reaches T (°C), interpolated between the stored points; NaN if never. */
export const swCross = (a: Float32Array, T: number) => {
  for (let i = 1; i < a.length; i++) if (a[i] >= T && a[i - 1] < T) return SWEAT.rec * (i - 1 + (T - a[i - 1]) / (a[i] - a[i - 1]));
  return NaN;
};
/** A temperature with a true minus sign and no "−0.0". */
export const swF = (v: number, n = 1) => {
  const s = v.toFixed(n);
  return Number(s) === 0 ? (0).toFixed(n) : s.replace('-', '−');
};
const SW_TEXT = ['The empty case follows the air', 'The cold grain pulls the heat in', 'Below the dew point for hours', 'Keep the moist air off the motor'];

export function sweat(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const S = SWEAT;
  const C = S.chart;
  const m = swModel();
  const Td = swDew();
  const tdB = swBareTime(Td);
  const H12 = S.tEnd;
  const slow12 = swAt(m.slow.Ts, H12);
  const fast12 = swAt(m.fast.Ts, H12);
  let tmax = 3600;
  let tb = 0; // the empty-case curve drawn to (s)
  let ts = 0; // the still-air curve drawn to (s)
  let tf = 0; // the moving-air curve drawn to (s)
  let hr = 0; // the hour scale (0..1)
  let grain = 0;
  let mBare = 0;
  let band = 0;
  let wT = 0;
  let bag = 0;
  let sens = 0;
  let d30 = 0;
  let dim = 0;
  let Ts = S.T0;
  let Tb = S.T0;
  let frost = 0;
  let drops = 0;
  let mx = C.x0;
  let my = C.y0;
  const xt = (t: number) => C.x0 + (C.w * t) / tmax;
  const yT = (T: number) => C.y0 - (T - S.T0) * C.sy;
  const wetSlow = (T: number, t: number) => {
    frost = clamp01(t / 300) * clamp01(0.5 - T);
    drops = clamp01(T + 0.5) * clamp01((Td + 2 - T) / 2);
  };
  const wetFast = (t: number) => {
    const T = swAt(m.fast.Ts, t);
    frost = clamp01(swAt(m.fast.ice, t) / 0.02);
    drops = clamp01(T + 0.5) * clamp01((Td + 2 - T) / 2);
  };
  if (k === 0) {
    tb = 3600 * seg(u, 0.08, 0.85);
    Ts = swBareT(tb);
    frost = clamp01(tb / 300) * clamp01(0.5 - Ts);
    drops = clamp01(Ts + 0.5) * (tb < tdB ? 1 : clamp01(1 - (tb - tdB) / (2520 - tdB)));
    mBare = clamp01((tb - tdB) / 90);
    mx = xt(tb);
    my = yT(Ts);
  } else if (k === 1) {
    hr = Math.round(ease(seg(u, 0, 0.2)) * 1e6) / 1e6; // rounded, so that the scale does not jump at u = 0
    tmax = lerp(3600, H12, hr);
    tb = 3600;
    mBare = 1;
    grain = ease(seg(u, 0.2, 0.3));
    const Tb0 = swBareT(3600);
    if (u < 0.3) {
      Ts = lerp(Tb0, S.T0, grain);
      mx = lerp(xt(3600), C.x0, grain);
      my = lerp(yT(Tb0), C.y0, grain);
    } else {
      ts = 3600 * seg(u, 0.3, 0.85);
      Ts = swAt(m.slow.Ts, ts);
      Tb = swAt(m.slow.Tb, ts);
      wetSlow(Ts, ts);
      mx = xt(ts);
      my = yT(Ts);
    }
  } else {
    tmax = H12;
    hr = 1;
    tb = 3600;
    mBare = 1;
    grain = 1;
    if (k === 2) {
      ts = lerp(3600, H12, seg(u, 0, 0.42));
      if (u < 0.42) {
        Ts = swAt(m.slow.Ts, ts);
        Tb = swAt(m.slow.Tb, ts);
        wetSlow(Ts, ts);
        mx = xt(ts);
        my = yT(Ts);
      } else if (u < 0.5) {
        const e = ease(seg(u, 0.42, 0.5));
        wetSlow(slow12, H12);
        drops *= 1 - e;
        frost = 0;
        Ts = lerp(slow12, S.T0, e);
        Tb = lerp(swAt(m.slow.Tb, H12), S.T0, e);
        mx = lerp(xt(H12), C.x0, e);
        my = lerp(yT(slow12), C.y0, e);
      } else {
        tf = H12 * seg(u, 0.5, 0.86);
        Ts = swAt(m.fast.Ts, tf);
        Tb = swAt(m.fast.Tb, tf);
        wetFast(tf);
        wT = ease(seg(u, 0.5, 0.53));
        mx = xt(tf);
        my = yT(Ts);
      }
      band = ease(seg(u, 0.86, 0.96));
    } else {
      ts = tf = H12;
      band = 1;
      bag = ease(seg(u, 0, 0.25));
      wT = 1 - bag;
      Ts = fast12;
      Tb = swAt(m.fast.Tb, H12);
      wetFast(H12);
      frost *= 1 - bag;
      drops *= 1 - bag;
      sens = ease(seg(u, 0.3, 0.55));
      mx = xt(H12);
      my = lerp(yT(fast12), yT(slow12), sens);
      dim = ease(seg(u, 0.56, 0.62));
      d30 = ease(seg(u, 0.64, 0.8));
    }
  }
  const st: State = { stat: { text: SW_TEXT[k] } };
  const curve = (to: number, fn: (t: number) => number, step: number) => {
    if (to <= 0) return `${C.x0},${C.y0}`;
    const pts: string[] = [];
    for (let t = 0; t < to - step * 1e-3; t += step) pts.push(`${r2(xt(t))},${r2(yT(fn(t)))}`);
    pts.push(`${r2(xt(to))},${r2(yT(fn(to)))}`);
    return pts.join(' ');
  };
  st.bare = { points: curve(tb, (t) => swBareT(t), 75), opacity: tb > 0 ? 1 : 0 };
  st.slow = { points: curve(ts, (t) => swAt(m.slow.Ts, t), 600), opacity: ts > 0 ? 1 : 0 };
  st.fast = { points: curve(tf, (t) => swAt(m.fast.Ts, t), 300), opacity: tf > 0 ? r2(1 - dim) : 0 };
  st.hall = { text: `hall: ${S.Ta} °C, ${d30 > 0 ? 30 : 100 * S.RH}% RH` };
  st.dewL = { transform: `translate(${r2(212 * (1 - hr))} 0)` }; // clear of the steep curve in both time scales
  st.slowL = { opacity: r2(k === 2 ? ease(seg(u, 0.36, 0.42)) : k > 2 ? 1 : 0) };
  st.fastL = { opacity: r2(k === 2 ? ease(seg(u, 0.8, 0.86)) : k > 2 ? 1 - dim : 0) };
  st.bareL = { transform: `translate(${r2(-40 * hr)} ${r2(42 * hr)})` };
  st.bareLT = { text: mBare > 0 ? `empty case: ${(tdB / 60).toFixed(1)} min` : 'empty case' };
  st.mk = { cx: r2(mx), cy: r2(my) };
  st.mBare = { cx: r2(xt(tdB)), opacity: r2(mBare) };
  st.m0 = { opacity: ts >= m.slow.zero ? 1 : 0 };
  st.mSlow = { opacity: ts >= m.slow.dew ? 1 : 0 };
  st.mFast = { opacity: tf >= m.fast.dew ? r2(1 - dim) : 0 };
  st.dSlow = { opacity: r2(band * (1 - dim)) };
  st.dFast = { opacity: r2(band * (1 - dim)) };
  st.band = { opacity: r2(band * (1 - dim)) };
  st.tMin = { opacity: r2(1 - clamp01(2 * hr)) };
  st.tHr = { opacity: r2(clamp01(2 * hr - 1)) };
  st.tU = { text: hr > 0.5 ? 'time in the hall, h' : 'time in the hall, min' };
  // the motor
  st.caseC = { opacity: r2((0.75 * (S.Ta - Ts)) / (S.Ta - S.T0)) };
  st.caseT = { text: `case ${swF(Ts)} °C`, opacity: r2(1 - bag) };
  st.grainG = { opacity: r2(grain) };
  st.boreT = { text: `${swF(Tb, 0)} °C`, opacity: r2(1 - bag) }; // whole degrees: the cut-away is narrow, the readout has the decimal
  st.frostG = { opacity: r2(frost) };
  st.dropG = { opacity: r2(drops) };
  const dep = tf > 0 ? swAt(m.fast.dep, tf) : 0;
  st.wT = { text: `water collected in moving air: ${dep.toFixed(2)} kg/m² (if none runs off)`, opacity: r2(wT) };
  st.bagG = { opacity: r2(bag) };
  st.sensG = { opacity: r2(sens) };
  st.d30G = { opacity: r2(d30) };
  // the readout
  const h1 = (t: number) => (t / 3600).toFixed(1);
  let rd: string;
  if (k === 0) rd = u < 0.85 ? `empty case, still air · t = ${(tb / 60).toFixed(1)} min · ${swF(Ts)} °C` : `empty case · 0 °C at ${(swBareTime(0) / 60).toFixed(1)} min · dew point ${Td.toFixed(1)} °C at ${(tdB / 60).toFixed(1)} min · τ = ${Math.round(swTau())} s`;
  else if (k === 1) rd = u < 0.3 ? 'the same chart in hours: the empty case is the steep line at the left' : u < 0.85 ? `bonded case, still air · t = ${h1(ts)} h · case ${swF(Ts)} °C · bore ${swF(Tb)} °C` : `after 1 h · case ${swF(Ts)} °C · bore ${swF(Tb)} °C · frost on the case`;
  else if (k === 2) {
    if (u < 0.42) rd = `still air, no latent heat · t = ${h1(ts)} h · case ${swF(Ts)} °C`;
    else if (u < 0.5) rd = `still air, no latent heat · 0 °C at ${h1(m.slow.zero)} h · dew point at ${h1(m.slow.dew)} h`;
    else if (u < 0.86) rd = `moving air and latent heat · t = ${h1(tf)} h · case ${swF(Ts)} °C · water ${dep.toFixed(2)} kg/m²`;
    else rd = `dew point after ${h1(m.fast.dew)} to ${h1(m.slow.dew)} h · water by then in moving air: ${swAt(m.fast.dep, m.fast.dew).toFixed(2)} kg/m²`;
  } else if (u < 0.3) rd = `closed bag, for illustration: ${S.bag} m³ of air holds about ${Math.round(swVap() * S.bag * 1000)} g of water`;
  else if (u < 0.6) rd = `sensor on the case · open above ${Td.toFixed(1)} °C plus your margin`;
  else rd = `hall at 30% RH · dew point ${swDew(S.Ta, 0.3).toFixed(1)} °C · still air: ${h1(swCross(m.slow.Ts, swDew(S.Ta, 0.3)))} h below it`;
  st.rd = { text: rd };
  return st;
}

// ---------------------------------------------------------------------------------------------------------------------
// 84. "Cured" is a process result: an anaerobic thread locker cures only between metal with no air, slowly on primed
//     A-286, and stayed wet in some blind holes (joints/locking-and-retention)
// ---------------------------------------------------------------------------------------------------------------------
// No cure equation. The strength curves are the LOCTITE 242 data sheet (Henkel, February 2022) for M10 steel and
// stainless steel nuts and bolts with no primer, as a percentage of the full strength on steel, read from the vector
// graph to about 2 points. The torques are NESC test data with no preload (NASA/CR-2012-217760): Appendix B (#10 A-286
// bolts in A-286 nutplates, primer T, grade 242, break-loose torque in the tightening direction) and Appendix A (grade
// 078, breakaway torque in the loosening direction), as [min, max, mean, n] in in-lb, means recomputed. Between the
// measured times, the colour of the compound is for illustration only.
export const CURE = {
  ms: [8800, 10400, 10400, 9200],
  nm: 0.1129848290276167, // N·m per in-lb (4.4482216152605 N × 0.0254 m)
  tTab: [0.25, 0.5, 1, 2, 3, 6, 12, 24], // h
  steel: [42, 55, 67, 80, 88, 99, 100, 100], // % of full strength on steel, M10 steel, no primer
  stainless: [0, 1, 2, 4, 5, 9, 17, 31], // % of full strength on steel, M10 stainless steel, no primer
  chart: { x0: 520, x1: 840, h0: 0.25, h1: 504, y0: 250, y1: 90, tMax: 1.25 },
  b3: [6.0, 9.0, 7.4, 20], // 48 h, 17 µL on the bolt (Table B3)
  b4: [6.5, 7.5, 6.9, 10], // 48 h, 25 µL in the nut (B4)
  b5: [7.0, 8.5, 7.7, 10], // 48 h, 35 + 25 µL (B5)
  b7: [7.5, 9.5, 8.6, 10], // 72 h, 25 µL in the nut (B7)
  b8: [7.0, 8.5, 7.8, 10], // 72 h, 35 + 25 µL (B8)
  blind078: [2.0, 6.5, 3.72, 16], // App. A.2, 45 µL on the bolt, blind inserts, 72 h
  flood078: [4.5, 9.0, 7.25, 4], // App. A.2, the hole filled first, 72 h
  hold: 4.0, // in-lb, the 2 s hold of Phase IIA
  inst: 36, // in-lb, the installation torque of the direct check
  dvPx: 60, // px for each N·m of the direct-check bar
};
/** The x of a time h (hours) on the log axis, and the y of a strength (%) and of a torque (N·m). */
export const cureX = (h: number) => {
  const c = CURE.chart;
  return c.x0 + ((Math.log10(h) - Math.log10(c.h0)) / (Math.log10(c.h1) - Math.log10(c.h0))) * (c.x1 - c.x0);
};
export const cureYp = (pct: number) => CURE.chart.y0 - ((CURE.chart.y0 - CURE.chart.y1) * pct) / 100;
export const cureYt = (nm: number) => CURE.chart.y0 - ((CURE.chart.y0 - CURE.chart.y1) * nm) / CURE.chart.tMax;
/** A data-sheet curve at h hours, interpolated on log time. */
export const cureAt = (tab: number[], h: number) => {
  const T = CURE.tTab;
  if (h <= T[0]) return tab[0];
  if (h >= T[T.length - 1]) return tab[tab.length - 1];
  let i = 0;
  while (h > T[i + 1]) i++;
  return lerp(tab[i], tab[i + 1], (Math.log10(h) - Math.log10(T[i])) / (Math.log10(T[i + 1]) - Math.log10(T[i])));
};
/** in-lb to N·m, as text. */
export const cureNm = (inlb: number) => (inlb * CURE.nm).toFixed(2);
/** A time in hours as a short label. */
export const cureLabel = (h: number) => {
  const m = Math.round(h * 60);
  if (m < 60) return `${m} min`;
  const h1 = +h.toFixed(1);
  if (h1 < 10) return `${h1} h`;
  if (Math.round(h) < 100) return `${Math.round(h)} h`;
  return `${Math.round(h / 24)} d`;
};
const cureLogT = (a: number, b: number, u: number) => 10 ** lerp(Math.log10(a), Math.log10(b), u);
const CURE_TEXT = ['Cures only between metal, without air', 'Primed A-286 at 48 h and 72 h', 'A blind hole traps air', 'Specify the process, test by torque'];

export function cure(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const N = cureNm;
  const hl = cureLabel;
  let t = 24;
  let curOn = 1;
  let pctOn = 1;
  let torOn = 0;
  let chartOn = 1;
  let lot = 1;
  let band = 1;
  let smear = 0;
  let dy = 0;
  let floor = 0;
  let air = 0;
  let fill = 0;
  let tail = 1;
  let b48 = 0;
  let b72 = 0;
  let dots = 0;
  let moved = 0;
  let vol = 0;
  let under = 0;
  let wet078 = 0;
  let flood = 0;
  let flag = 0;
  let gap = 0;
  let gapT = 0;
  let preT = 0;
  let notes = 0;
  let wit = 0;
  let dv = 0;
  let dvAdd = 0;
  let dim = 1;
  let labFil = 1;
  let labTail = 1;
  let labAir = 0;
  let mat = 'steel nut and bolt, no primer';
  let rd: string;
  if (k === 0) {
    t = u < 0.35 ? cureLogT(0.25, 1, ease(seg(u, 0, 0.35))) : cureLogT(1, 24, ease(seg(u, 0.35, 0.75)));
    band = cureAt(CURE.steel, t) / 100;
    lot = ease(seg(u, 0.75, 0.85));
    labFil = labTail = ease(seg(u, 0.05, 0.15));
    rd = u < 0.75 ? `${hl(t)} · steel ${Math.round(cureAt(CURE.steel, t))}% · stainless ${Math.round(cureAt(CURE.stainless, t))}% (of full strength on steel)` : `078 lot limits: 3/8-24 zinc-plated steel, 24 h, ${N(10)} to ${N(25)} N·m`;
  } else if (k === 1) {
    const reset = ease(seg(u, 0, 0.12));
    t = u < 0.12 ? cureLogT(24, 0.25, reset) : u < 0.4 ? cureLogT(0.25, 48, ease(seg(u, 0.12, 0.4))) : cureLogT(48, 72, ease(seg(u, 0.55, 0.65)));
    pctOn = 1 - ease(seg(u, 0, 0.06));
    torOn = ease(seg(u, 0.06, 0.12));
    lot = 1 - ease(seg(u, 0, 0.06));
    gap = reset;
    gapT = ease(seg(u, 0.06, 0.12));
    band = u < 0.12 ? 1 - reset : u < 0.4 ? 0.7 * ease(seg(u, 0.12, 0.4)) : lerp(0.7, 0.9, ease(seg(u, 0.55, 0.65))); // illustrative
    b48 = ease(seg(u, 0.38, 0.44));
    dots = b48;
    moved = ease(seg(u, 0.44, 0.5));
    b72 = ease(seg(u, 0.63, 0.69));
    vol = b72;
    dy = -13 * ease(seg(u, 0.72, 0.86)); // the head stays clear of the step title
    smear = ease(seg(u, 0.74, 0.88));
    under = ease(seg(u, 0.88, 0.96));
    if (u >= 0.12) mat = 'A-286 bolt in an A-286 nutplate, primer T';
    rd = u < 0.12 ? 'new joint: the time starts again at assembly' : u < 0.4 || (u >= 0.55 && u < 0.65) ? `#10 A-286 bolt in a nutplate · primer T · no preload · ${hl(t)}` : u < 0.65 ? `48 h · 17 µL on bolt · mean ${N(7.4)} N·m · ${N(CURE.hold)} N·m hold: 2 of 10 moved` : u < 0.72 ? `72 h · 25 µL in nut, or 35 + 25 µL · means ${N(8.6)}, ${N(7.8)} N·m · none moved` : 'bolt out: wet liquid from the counterbore covers cured threads';
  } else if (k === 2) {
    const reset = ease(seg(u, 0, 0.15));
    t = u < 0.72 ? 72 : cureLogT(72, 384, ease(seg(u, 0.72, 0.95)));
    pctOn = 0;
    torOn = 1;
    lot = 0;
    b48 = 1;
    b72 = 1 - reset;
    dots = 1 - reset;
    moved = 1 - reset;
    vol = 1 - reset;
    dim = lerp(1, 0.25, reset); // the Phase IIA bars and their hold line make room for the blind sets
    dy = -13 * (1 - reset);
    smear = 1 - reset;
    under = 1 - reset;
    floor = reset;
    tail = 1 - reset;
    labTail = 1 - ease(seg(u, 0, 0.07));
    labAir = ease(seg(u, 0.08, 0.15));
    air = u < 0.4 ? ease(seg(u, 0.15, 0.4)) : u < 0.7 ? 1 - ease(seg(u, 0.4, 0.55)) : ease(seg(u, 0.7, 0.8)) * 0.4;
    fill = u < 0.4 ? 0 : u < 0.7 ? ease(seg(u, 0.4, 0.55)) : 1 - ease(seg(u, 0.7, 0.8));
    band = u < 0.15 ? lerp(0.9, 0.15, reset) : u < 0.4 ? 0.15 : u < 0.7 ? lerp(0.15, 0.5, ease(seg(u, 0.45, 0.65))) : lerp(0.5, 0.85, ease(seg(u, 0.72, 0.95))); // illustrative
    wet078 = ease(seg(u, 0.3, 0.4));
    flood = ease(seg(u, 0.55, 0.65));
    flag = ease(seg(u, 0.9, 1));
    gap = 1 - ease(seg(u, 0.7, 0.8));
    gapT = 1 - ease(seg(u, 0.7, 0.75));
    preT = ease(seg(u, 0.75, 0.8));
    mat = u < 0.15 ? 'A-286 bolt in an A-286 nutplate, primer T' : u < 0.7 ? 'A-286 bolt, blind insert, no preload' : 'blind insert, preloaded (Shuttle window)';
    rd = u < 0.3 ? 'blind insert: the bolt traps air below it' : u < 0.55 ? `blind, 078, 45 µL on bolt, 72 h · 16 bolts, ${N(CURE.blind078[0])} to ${N(CURE.blind078[1])} N·m · most roots wet` : u < 0.7 ? `blind, hole filled first, 078, 72 h · ${N(CURE.flood078[0])} to ${N(CURE.flood078[1])} N·m · not fully cured` : u < 0.95 ? `window bolts, 078, preloaded · ${hl(t)}` : 'window bolts, 078, preloaded · 16 days · dry, crystalline compound';
  } else {
    const reset = ease(seg(u, 0, 0.12));
    t = 384;
    curOn = 1 - reset;
    pctOn = 0;
    torOn = 1;
    chartOn = 1 - reset;
    lot = 0;
    b48 = 1;
    dim = 0.25;
    wet078 = 1;
    flood = 1;
    flag = 1;
    floor = 1;
    tail = 0;
    labTail = 0;
    air = 0.4;
    band = 0.85;
    preT = 1;
    labFil = labAir = 1 - ease(seg(u, 0.35, 0.45));
    notes = ease(seg(u, 0.1, 0.35));
    wit = ease(seg(u, 0.4, 0.55));
    dv = ease(seg(u, 0.7, 0.78));
    dvAdd = ease(seg(u, 0.78, 0.92));
    mat = u < 0.4 ? 'blind insert, preloaded (Shuttle window)' : 'the hardware joint and five witness specimens';
    rd = u < 0.35 ? 'drawing: grade, primer, µL, method, hole type, cure time, temperature' : u < 0.7 ? 'best practice: 5 specimens per configuration, batch, technician' : `NESC proposal: hold ${N(CURE.inst)} + ${N(CURE.hold)} = ${N(CURE.inst + CURE.hold)} N·m for 2 s`;
  }
  const x = r2(cureX(t));
  const trace = (tab: number[], to: number) => {
    const pts: string[] = [];
    for (const h of CURE.tTab) if (h < to) pts.push(`${r2(cureX(h))},${r2(cureYp(cureAt(tab, h)))}`);
    pts.push(`${r2(cureX(to))},${r2(cureYp(cureAt(tab, to)))}`);
    return pts.join(' ');
  };
  const tt = Math.min(t, 24);
  return {
    stat: { text: CURE_TEXT[k] },
    rd: { text: rd },
    bolt: { transform: `translate(0 ${r2(dy - 4 * gap + 4)})` },
    // the part of the thread that is on the bolt: as a screw turns, its flanks stay in mesh and only the ends move
    bthr: { y: r2(116 + dy - 4 * gap + 4) },
    bandW: { opacity: r2(1 - band) },
    bandC: { opacity: r2(band) },
    smear: { opacity: r2(0.5 * smear) },
    smLab: { opacity: r2(seg(smear, 0.55, 1)) },
    under: { opacity: r2(under) },
    tailW: { opacity: r2(tail) },
    floor: { opacity: r2(floor) },
    air: { r: r2(9 * air), opacity: air > 0.01 ? 1 : 0 },
    fill: { opacity: r2(fill) },
    labFil: { opacity: r2(labFil * (1 - seg(smear, 0, 0.45))) },
    labGap: { opacity: r2(labFil * (1 - seg(smear, 0, 0.45))) },
    gapName: { text: k === 2 && u > 0.02 && u < 0.7 ? 'thread gap' : 'thread gap: cures' }, // in the blind hole it does not cure fully
    curLab: { opacity: k === 0 ? r2(ease(seg(u, 0.4, 0.55))) : 1 }, // the names come with their curves
    labTail: { opacity: r2(labTail) },
    labAir: { opacity: r2(labAir) },
    gapTag: { opacity: r2(gapT) },
    preTag: { opacity: r2(preT) },
    mat: { text: mat },
    chart: { opacity: r2(chartOn) },
    axP: { opacity: r2(pctOn) },
    axT: { opacity: r2(torOn) },
    cur: { x1: x, x2: x, opacity: r2(curOn) },
    curT: { x: r2(Math.min(x + 4, 816)), text: hl(t), opacity: r2(curOn) },
    steel: { points: trace(CURE.steel, tt) },
    ss: { points: trace(CURE.stainless, tt) },
    curves: { opacity: r2(pctOn) },
    lot: { opacity: r2(lot) },
    b48: { opacity: r2(b48 * dim) },
    b72: { opacity: r2(b72 * dim) },
    hold: { opacity: r2(torOn * dim) },
    dots: { opacity: r2(dots) },
    moved: { opacity: r2(moved) },
    vol: { opacity: r2(vol) },
    wet078: { opacity: r2(wet078) },
    flood: { opacity: r2(flood) },
    flag: { opacity: r2(flag) },
    notes: { opacity: r2(notes) },
    wit: { opacity: r2(wit) },
    dv: { opacity: r2(dv) },
    dvAdd: { width: r2(CURE.dvPx * CURE.hold * CURE.nm * dvAdd) },
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// 85. Same alloy, same strength, different melt: the largest inclusion in the stressed volume (materials/designations)
// ---------------------------------------------------------------------------------------------------------------------
// Furuya, ISIJ International 54(6) 1436-1442 (2014): two 150 kg laboratory heats of JIS SCM440, both melted under
// vacuum, one remelted by VAR (double melt), quenched and tempered at 473 K to HV 611 (double) and HV 604 (single).
// Ultrasonic tests at 20 kHz, R = -1, to 10^10 cycles; all specimens broke from inside. Risk volume (metal above 90% of
// the peak stress): 33 mm³ (3 mm specimen) and 781 mm³ (8 x 10 mm). The largest inclusion at the origins follows the
// Gumbel lines of Furuya's Fig. 9(a), sqrt(area) = 3.19y + 15.29 (double) and 11.29y + 24.25 µm (single), with eq. (1):
// y = -ln(-ln((T - 1)/T)), T = (V + V0)/V0, V0 = 781 mm³. Furuya plots them from 100 mm³; below, extended here.
// The strength ratio uses Murakami's sqrt(area) equation, J. Res. NIST 99(4) 345-351 (1994), eq. (4):
// sigma_w = 1.56(HV + 120)/sqrt(area)^(1/6), at the same hardness, so only the inclusion size counts. The equation gives a fatigue limit; the gigacycle tests found
// none to 10^10 cycles, and the single melt showed a larger size effect than the equation gives. No D6AC value is shown.
export const MELT = {
  ms: [7000, 7600, 13600, 11200],
  V0: 781, // mm³
  fit: { dbl: { a: 3.19, b: 15.29 }, one: { a: 11.29, b: 24.25 } }, // µm
  HV: { dbl: 611, one: 604 },
  C: 1.56, // internal inclusion
  Vs: 33, // mm³: the 3 mm specimen
  Vl: 781, // mm³: the 8 x 10 mm specimen
  Vk: 1.9e7, // mm³: 150 kg, the ingot
  paper: { dbl: 47, one: 138 }, // µm at 1.9e7 mm³, as Furuya gives them (the lines give 47.5 and 138.3)
  // the drawing: two strips (the double melt above), the same log scale of volume on the strips and the chart
  lv: [1, 8], // log10 V from 10 to 10^8 mm³
  strip: { x0: 20, w: 350, y: [80, 178], h: 72 },
  chart: { x0: 506, w: 330, y0: 324, sy: 1.52 }, // 1.52 px for each µm
  rpx: 0.1, // px of radius for each µm of sqrt(area)
  rec: [33, 100, 300, 781, 2500, 8000, 3e4, 1e5, 4e5, 1.5e6, 6e6, 1.9e7], // mm³: where the record inclusions sit
  nFill: 64,
};
type MltSteel = 'dbl' | 'one';
/** The reduced variate of Furuya's eq. (1) for a volume V (mm³). */
export const mltY = (V: number) => {
  const T = (V + MELT.V0) / MELT.V0;
  return -Math.log(-Math.log((T - 1) / T));
};
/** The largest inclusion sqrt(area) (µm) expected in a stressed volume V (mm³): Furuya's Fig. 9(a) lines. */
export const mltA = (m: MltSteel, V: number) => MELT.fit[m].a * mltY(V) + MELT.fit[m].b;
/** Murakami's fatigue limit (MPa) for an internal inclusion. */
export const mltSw = (HV: number, a: number, C = MELT.C) => (C * (HV + 120)) / a ** (1 / 6);
/** The single-melt limit over the double-melt limit at one volume, at the same hardness: (a_dbl/a_one)^(1/6). */
export const mltRatio = (V: number) => (mltA('dbl', V) / mltA('one', V)) ** (1 / 6);
/** The x of a volume on the strips and on the chart. */
export const mltXs = (V: number) => MELT.strip.x0 + (MELT.strip.w * (Math.log10(V) - MELT.lv[0])) / (MELT.lv[1] - MELT.lv[0]);
export const mltXc = (V: number) => MELT.chart.x0 + (MELT.chart.w * (Math.log10(V) - MELT.lv[0])) / (MELT.lv[1] - MELT.lv[0]);
export const mltYc = (a: number) => MELT.chart.y0 - MELT.chart.sy * a;
/** The inclusions drawn in the strips: small ones (the same in both), and the record ones, one at each volume of
 *  MELT.rec with the size of the fitted line there. The positions are for illustration (fixed seed). */
export const mltDots = () => {
  const { strip, nFill, rec, rpx } = MELT;
  const r = rng(83);
  const fill = Array.from({ length: nFill }, () => ({ x: r2(strip.x0 + 4 + r() * (strip.w - 8)), dy: r2(6 + r() * (strip.h - 12)), r: r2(0.5 + 0.4 * r()) }));
  const recs = rec.map((V) => ({ V, x: mltXs(V), dy: r2(14 + r() * (strip.h - 28)) }));
  const rad = (a: number) => r2(Math.max(1.1, rpx * a));
  // each record sits just inside the window that first holds it
  const put = (m: MltSteel) => recs.map((q) => { const rr = rad(mltA(m, q.V)); return { ...q, x: r2(q.x - rr - 1), r: rr }; });
  return { fill, dbl: put('dbl'), one: put('one') };
};
const MLT_DOTS = mltDots();
const MLT_SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
/** A volume as text: 33, 781, 2500, 1.9 × 10⁷. */
export const mltVol = (V: number) => {
  if (Math.round(V) < 1e4) return `${Math.round(V)}`;
  let e = Math.floor(Math.log10(V));
  let m = +(V / 10 ** e).toFixed(1);
  if (m >= 10) {
    m /= 10;
    e += 1;
  }
  return `${m.toFixed(1)} × 10${[...String(e)].map((c) => MLT_SUP[+c]).join('')}`;
};
const MLT_TEXT = ['Same alloy, same strength, two melts', 'A small coupon cannot tell them apart', 'More metal holds a larger inclusion', 'Name the melt, test the volume'];

export function melt(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const M = MELT;
  const st: State = { stat: { text: MLT_TEXT[k] } };
  let remelt = 1; // the double-melt records shrink from the single-melt sizes
  let drops = 0;
  let V = M.Vs; // the stressed volume
  let win = 1; // the window drawn (0..1)
  let ring = 1;
  let fish = 0;
  let note = 0; // step 4: the text for the drawing, below the strips
  let m33 = 1;
  let m781 = 1;
  let m150 = 1;
  const lgs = Math.log10(M.Vs);
  const lgl = Math.log10(M.Vl);
  const lgk = Math.log10(M.Vk);
  if (k === 0) {
    drops = r2(Math.min(seg(u, 0.18, 0.24), 1 - seg(u, 0.6, 0.66)));
    remelt = ease(seg(u, 0.28, 0.6));
    win = 0;
    ring = 0;
    m33 = m781 = m150 = 0;
  } else if (k === 1) {
    win = ease(seg(u, 0.04, 0.3));
    V = M.Vs;
    ring = ease(seg(u, 0.34, 0.44));
    m33 = ease(seg(u, 0.3, 0.4));
    m781 = m150 = 0;
  } else if (k === 2) {
    const s1 = ease(seg(u, 0.04, 0.26));
    const s2 = ease(seg(u, 0.58, 0.86));
    V = 10 ** (u < 0.5 ? lerp(lgs, lgl, s1) : lerp(lgl, lgk, s2));
    m781 = ease(seg(u, 0.24, 0.3));
    m150 = ease(seg(u, 0.84, 0.9));
    fish = u < 0.5 ? ease(seg(u, 0.3, 0.38)) : u < 0.58 ? 1 - ease(seg(u, 0.54, 0.58)) : ease(seg(u, 0.88, 0.96));
  } else {
    V = M.Vk;
    fish = 1 - ease(seg(u, 0, 0.08));
    note = ease(seg(u, 0.1, 0.25));
  }
  if (k === 0) V = M.Vs;
  const S = M.strip;
  const wx = mltXs(V) - S.x0; // the window width
  st.dropsG = { opacity: drops };
  [0, 1, 2].forEach((i) => (st[`drop${i}`] = { cy: r2(64 + 16 * (((k === 0 ? u : 0) * 9 + i / 3) % 1)) }));
  st.recOld = { opacity: r2(1 - remelt) }; // the double-melt strip before the remelt: the single-melt records
  st.recNew = { opacity: r2(remelt) };
  st.winA = { width: r2(wx * win) };
  st.winB = { width: r2(wx * win) };
  st.clipA = { width: r2(wx * win) };
  st.clipB = { width: r2(wx * win) };
  st.winG = { opacity: win > 0 ? 1 : 0 };
  // the largest inclusion inside the window: the last record at or below V
  const last = (arr: { V: number; x: number; dy: number; r: number }[]) => arr.filter((q) => q.V <= V * 1.0001).pop() ?? arr[0];
  const qa = last(MLT_DOTS.dbl);
  const qb = last(MLT_DOTS.one);
  const aa = mltA('dbl', V);
  const ab = mltA('one', V);
  const atK = V >= M.Vk * 0.999;
  const na = atK ? M.paper.dbl : Math.round(aa); // the paper's 47 and 138 at 150 kg
  const nb = atK ? M.paper.one : Math.round(ab);
  st.ringA = { cx: qa.x, cy: r2(S.y[0] + qa.dy), r: r2(qa.r + 3), opacity: r2(ring) };
  st.ringB = { cx: qb.x, cy: r2(S.y[1] + qb.dy), r: r2(qb.r + 3), opacity: r2(ring) };
  st.fishA = { cx: qa.x, cy: r2(S.y[0] + qa.dy), r: r2(qa.r + 12), opacity: r2(0.9 * fish) };
  st.fishB = { cx: qb.x, cy: r2(S.y[1] + qb.dy), r: r2(qb.r + 12), opacity: r2(0.9 * fish) };
  st.fishT = { opacity: r2(fish) };
  // the ring label gives the size of the record it circles; at 33 mm³ (below Furuya's 100 mm³) one shared range
  const lo33 = Math.floor(Math.min(mltA('dbl', M.Vs), mltA('one', M.Vs)));
  const hi33 = Math.ceil(Math.max(mltA('dbl', M.Vs), mltA('one', M.Vs)));
  const recT = (m: MltSteel, q: { V: number }) =>
    q.V <= M.Vs ? `${lo33} to ${hi33} µm` : `${q.V >= M.Vk * 0.999 ? M.paper[m] : Math.round(mltA(m, q.V))} µm`;
  st.ringAT = { opacity: r2(ring), text: recT('dbl', qa) }; // beside the strip, on clear ground
  st.ringBT = { opacity: r2(ring), text: recT('one', qb) };
  // the chart: the curves revealed to V, a point on each
  const shown = k >= 1 && win > 0;
  st.crev = { width: r2(shown ? mltXc(V) - M.chart.x0 : 0) };
  st.pA = { cx: r2(mltXc(V)), cy: r2(mltYc(aa)), opacity: shown ? r2(win) : 0 };
  st.pB = { cx: r2(mltXc(V)), cy: r2(mltYc(ab)), opacity: shown ? r2(win) : 0 };
  st.m33 = { opacity: r2(m33) };
  st.m781 = { opacity: r2(m781) };
  st.m150 = { opacity: r2(m150) };
  st.endT = { opacity: r2(k === 3 ? 1 : k === 2 ? ease(seg(u, 0.86, 0.92)) : 0) };
  st.note = { opacity: r2(note) };
  // the readout
  const lost = Math.round(100 * (1 - (M.paper.dbl / M.paper.one) ** (1 / 6))); // 16%
  let rd: string;
  if (k === 0) {
    if (u < 0.22) rd = `SCM440 · two 150 kg heats · tempered at 473 K · HV ${M.HV.dbl} and ${M.HV.one}`;
    else if (u < 0.7) rd = 'double melt: remelted by VAR · smaller inclusions (Furuya)';
    else rd = 'above HV 400: inclusions and HV set the strength (Murakami)';
  } else if (k === 1) {
    if (u < 0.3) rd = `3 mm specimen · ${M.Vs} mm³ of metal above 90% of the peak stress`;
    else if (u < 0.66) rd = `${M.Vs} mm³ · largest inclusion ${Math.floor(Math.min(aa, ab))} to ${Math.ceil(Math.max(aa, ab))} µm in both (lines extended)`;
    else rd = 'inclusions almost identical, strength slightly different';
  } else if (k === 2) {
    if (u < 0.04) rd = `${M.Vs} mm³ · now stress more metal`;
    else if (u < 0.26) rd = V < 45 ? `${Math.round(V)} mm³ · both ${lo33} to ${hi33} µm (lines extended)` : `${Math.round(V)} mm³ · double ${Math.round(aa)} µm · single ${Math.round(ab)} µm`;
    else if (u < 0.42) rd = `${M.Vl} mm³ (8 mm specimen) · double ${Math.round(aa)} µm · single ${Math.round(ab)} µm`;
    else if (u < 0.58) rd = '33 → 781 mm³, 10¹⁰ cycles: double within 5%, single over 20% lower';
    else if (u < 0.86) rd = `${mltVol(V)} mm³ · double ${Math.round(aa)} µm · single ${Math.round(ab)} µm`;
    else rd = `150 kg · ${na} µm against ${nb} µm · Murakami: ${lost}% lower (same HV)`;
  } else {
    if (u < 0.32) rd = 'callout: name the specification that sets the melt (AMS 6414, VAR)';
    else if (u < 0.52) rd = 'cleanliness: AMS 2300 premium or AMS 2301 aircraft quality';
    else if (u < 0.72) rd = 'no substitution across the row · fatigue data from a part-like volume';
    else rd = 'motor case: few pressure cycles · fatigue failures at attachments';
  }
  st.rd = { text: rd };
  return st;
}

// ---------------------------------------------------------------------------------------------------------------------
// 86. The gas sealed under the finish lifts the insulation over a disbond as the vehicle climbs (motor/external-heating)
// ---------------------------------------------------------------------------------------------------------------------
// Cruse, NASA CR-192522 (1993): the sprayed insulation of the Space Shuttle booster frustum (MSA-2; the panel tests
// used MSA-1) has 20 to 40% pores and a hypalon finish that is a vapour barrier. USBI pumped down MSA-1 panels with
// implanted (PTFE) disbonds: open edges, no smiley cracks; sealed edges, 'smiley' cracks. Table I: Δp√a = 8.7 to
// 11.78 psi√in, a = half the size. The gas is sealed at 101.325 kPa and 20 °C (assumed), at constant volume. Steps 2
// and 3 take it at the bond temperature of the page's worked example (caseHeating: 2 mm cork phenolic on the 1.196 mm
// carbon/epoxy case): 34.69 °C at 9 s and 97.71 °C at 29 s. Outside: atmosphere() at 6 km and 12 km, the phase
// altitudes. K is kept at its room-temperature value (Cruse: a 'will go down' with temperature). The panel, the lift
// and the layer thickness are schematic. The copied numbers are tested against aeroheating.ts (tests/explainer.test.ts).
export const BLIS = {
  ms: [9000, 11000, 11000, 12000],
  pS: 101.325, // kPa: sealed at the ground pressure
  tS: 20, // °C: sealed at the page's start temperature (assumed)
  burn: { pa: 47.181, t: 34.69 }, // atmosphere(6) and the bond at 9 s
  coast: { pa: 19.33, t: 97.71 }, // atmosphere(12) and the bond at 29 s
  // the worst case for the limit: a vacuum, with the pores connected through the layer, so the gas is at the layer's
  // harmonic-mean temperature (in K) at the end of the coast (caseHeating profile at 29 s, tested)
  worst: { pa: 0, t: 167.7 },
  // Cruse Table I: half-size a (in), Δp (psi, C2 the mean of 6.7 and 8.8), the printed Δp√a (psi√in), shape
  t1: [
    { a: 3.0, dp: 6.2, k: 10.74, sq: false }, { a: 1.3, dp: 8.6, k: 9.81, sq: false }, { a: 1.0, dp: 9.9, k: 9.9, sq: true },
    { a: 3.0, dp: 6.8, k: 11.78, sq: false }, { a: 1.3, dp: 7.75, k: 8.84, sq: false, lo: 6.7, hi: 8.8 }, { a: 1.0, dp: 8.8, k: 8.7, sq: true },
  ],
  psi: 6.894757, // kPa for 1 psi
  psiRtIn: 6.894757 * Math.sqrt(0.0254), // kPa√m for 1 psi√in
  d: [100, 40, 12], // mm across: the drawn disbonds (for illustration only)
  // the drawing
  pan: { x: [48, 252], y: 92, w: 180, h: 84, s: 0.6 }, // two panels in plan, 0.6 px/mm
  off: [46, 112, 152], // px: disbond centres from the panel's left edge
  sec: { top: 222, bot: 240, sub: 8 }, // px: the section (layer 18 px, not to scale)
  lift: 0.3, // px of lift at the crack for each px of radius (schematic)
  ch: { x0: 548, w: 292, dMax: 160, pMax: 160, y0: 262, sy: 1.125 }, // the chart: size 0-160 mm, Δp 0-160 kPa
};
const BLB = BLIS;
/** Cruse's K (kPa√m): the mean of the printed Table I products, and the range. */
export const blK = (() => {
  const ks = BLB.t1.map((q) => q.k * BLB.psiRtIn);
  return { mean: ks.reduce((s, x) => s + x, 0) / ks.length, lo: Math.min(...ks), hi: Math.max(...ks) };
})();
/** The gas in the sealed pores (kPa) at t °C: constant volume, from the sealing state. */
export const blGas = (t: number) => (BLB.pS * (t + 273.15)) / (BLB.tS + 273.15);
/** The pressure difference (kPa) across the layer over a disbond. */
export const blDp = (pa: number, t: number) => blGas(t) - pa;
/** The critical size across (mm) at Δp (kPa): 2(K/Δp)². */
export const blCrit = (dp: number, k = blK.mean) => 2000 * (k / dp) ** 2;
/** The Δp (kPa) that cracks the layer over a disbond d mm across. */
export const blDpc = (d: number, k = blK.mean) => k / Math.sqrt(d / 2000);
/** The chamber (outside pressure, panel temperature) at stage k and progress u: straight lines between the states,
 *  for illustration. */
export const blChamber = (k: number, u: number) => {
  if (k === 0) return { pa: BLB.pS, t: BLB.tS };
  if (k === 1) {
    const v = ease(seg(u, 0.1, 0.9));
    return { pa: lerp(BLB.pS, BLB.burn.pa, v), t: lerp(BLB.tS, BLB.burn.t, v) };
  }
  if (k === 2) {
    const v = ease(seg(u, 0.05, 0.85));
    return { pa: lerp(BLB.burn.pa, BLB.coast.pa, v), t: lerp(BLB.burn.t, BLB.coast.t, v) };
  }
  return { pa: BLB.coast.pa, t: BLB.coast.t };
};
export const blX = (d: number) => BLB.ch.x0 + (BLB.ch.w * d) / BLB.ch.dMax;
export const blY = (dp: number) => BLB.ch.y0 - BLB.ch.sy * dp;
// The numbers that the texts of the figure call "computed here" and that the drawing does not use (tested).
/** The lift of a clamped plate at the radius ratio ρ, as a share of the lift at the centre: (1 - ρ²)². */
export const blShape = (rho: number) => (1 - rho * rho) ** 2;
/** The volume under the lifted layer, as a share of the disbond area times the centre lift (1/3, by quadrature). */
export const blShapeMean = (n = 4000) => {
  let v = 0;
  for (let i = 0; i < n; i++) v += (2 * ((i + 0.5) / n) * blShape((i + 0.5) / n)) / n;
  return v;
};
/** The share of its pressure that the gas of a closed disbond keeps when the layer lifts by `gaps` times the gap. */
export const blKeepP = (gaps: number) => 1 / (1 + gaps * blShapeMean());
/** A free fit of Table I, Δp ∝ a^-n (least squares in logs): the exponent n, and the critical size across (mm). */
export const blFit = () => {
  const xs = BLB.t1.map((q) => Math.log(q.a)), ys = BLB.t1.map((q) => Math.log(q.dp)), N = xs.length;
  const sum = (a: number[]) => a.reduce((s, x) => s + x, 0);
  const sx = sum(xs), sy = sum(ys);
  const n = -(N * sum(xs.map((x, i) => x * ys[i])) - sx * sy) / (N * sum(xs.map((x) => x * x)) - sx * sx);
  const c = (sy + n * sx) / N;
  return { n, crit: (dp: number) => 50.8 * Math.exp((c - Math.log(dp / BLB.psi)) / n) };
};
/** The saturation pressure of water (kPa) at t °C: IAPWS-IF97, region 4. */
export const blPsat = (t: number) => {
  const T = t + 273.15, th = T - 0.23855557567849 / (T - 650.17534844798);
  const A = th * th + 1167.0521452767 * th - 724213.16703206;
  const Bq = -17.073846940092 * th * th + 12020.82470247 * th - 3232555.0322333;
  const C = 14.91510861353 * th * th - 4823.2657361591 * th + 405113.40542057;
  return 1000 * ((2 * C) / (-Bq + Math.sqrt(Bq * Bq - 4 * A * C))) ** 4;
};
/** Liquid water in the pores at the end of the coast: the air (sealed with saturated vapour at tS) and saturated
 *  vapour at the bond temperature. Returns the rise of the gas pressure (kPa) and the critical size across (mm). */
export const blWet = () => {
  const air = ((BLB.pS - blPsat(BLB.tS)) * (BLB.coast.t + 273.15)) / (BLB.tS + 273.15);
  const gas = air + blPsat(BLB.coast.t);
  return { add: gas - blGas(BLB.coast.t), crit: blCrit(gas - BLB.coast.pa) };
};
/** A closed disbond d mm across with a gas gap g (m), under a layer h (m) with E (Pa) and ν: a clamped plate with the
 *  large-deflection term (Timoshenko and Woinowsky-Krieger, eq. 232). The gas (pg, kPa) expands as the layer lifts.
 *  Returns the share of pg - pa that stays across the layer. E, ν and the gap are assumed, for illustration only. */
export const blKept = (pg: number, pa: number, g: number, d: number, E = 200e6, h = 0.002, nu = 0.3) => {
  const a = d / 2000, D = (E * h ** 3) / (12 * (1 - nu * nu)), m = blShapeMean();
  const q = (w: number) => ((64 * D * h) / a ** 4) * (w / h + 0.488 * (w / h) ** 3) / 1000; // kPa to lift the plate by w
  let lo = 0, hi = (g * (pg / pa - 1)) / m;
  for (let i = 0; i < 100; i++) {
    const w = (lo + hi) / 2;
    if (q(w) < pg / (1 + (m * w) / g) - pa) lo = w;
    else hi = w;
  }
  return (pg / (1 + (m * lo) / g) - pa) / (pg - pa);
};
/** The gap (mm) at which a closed disbond of some size reaches the crack line at the end of the coast. */
export const blClosedGap = () => {
  const pg = blGas(BLB.coast.t), pa = BLB.coast.pa;
  const worst = (g: number) => {
    let best = 0;
    for (let d = 2; d <= BLB.ch.dMax; d += 0.5) best = Math.max(best, (blKept(pg, pa, g, d) * (pg - pa)) / blDpc(d));
    return best;
  };
  let lo = 300e-6, hi = 3e-3;
  for (let i = 0; i < 30; i++) {
    const g = (lo + hi) / 2;
    if (worst(g) < 1) lo = g;
    else hi = g;
  }
  return 1000 * lo;
};
/** The dome over a disbond: the clamped-plate shape (1 - ρ²)², lift L px. Returns the layer, pocket and finish paths. */
export const blDome = (i: number, L: number) => {
  const xc = BLB.pan.x[1] + BLB.off[i], r = (BLB.pan.s * BLB.d[i]) / 2, { top, bot } = BLB.sec;
  const n = 12, xs: number[] = [], f: number[] = [];
  for (let j = 0; j <= n; j++) {
    const x = xc - r + (2 * r * j) / n;
    xs.push(r2(x));
    f.push(blShape((x - xc) / r));
  }
  const up = xs.map((x, j) => `${x},${r2(top - L * f[j])}`).join(' ');
  const lo = xs.map((x, j) => `${x},${r2(bot - L * f[j])}`).reverse().join(' ');
  return { dm: `M${up} L${lo}Z`, pk: `M${xs.map((x, j) => `${x},${r2(bot - L * f[j])}`).join(' ')}Z`, fn: `M${up}` };
};
/** The length of the smile arc (220° at 0.85 of the disbond radius), for its dash reveal. */
export const blSmileLen = (i: number) => r2((((0.85 * BLB.pan.s * BLB.d[i]) / 2) * (220 * Math.PI)) / 180);
const BL_TEXT = ['The finish seals the gas in', 'Sealed, the gas lifts the layer', 'The coast loads it more than the burn', 'Limit disbonds for the worst case'];
const blF1 = (x: number) => (Math.abs(x) < 0.05 ? 0 : x).toFixed(1);

export function blister(p: number[]): State {
  const B = BLB;
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const st: State = { stat: { text: BL_TEXT[k] } };
  const { pa, t } = blChamber(k, u);
  const dp = blDp(pa, t); // the sealed panel
  // step 1: build the panels. Step 4: the limit for the worst case, drawn on the sealed panel at its scale
  const dim = k === 3 ? ease(seg(u, 0.1, 0.25)) : 0;
  const pan = k === 0 ? ease(seg(u, 0, 0.15)) : 1;
  const ptfe = k === 0 ? ease(seg(u, 0.15, 0.3)) : 1;
  const fin = k === 0 ? ease(seg(u, 0.38, 0.7)) : 1;
  const edge = k === 0 ? ease(seg(u, 0.72, 0.85)) : 1;
  st.pan = { opacity: r2(pan) };
  st.ptfe = { opacity: r2(ptfe) };
  st.finC = { width: r2((B.pan.x[1] + B.pan.w - B.pan.x[0]) * fin) };
  st.edge = { opacity: r2(edge) };
  // the section label names the finish and the patch only when both are drawn
  st.secT = { opacity: r2(k === 0 ? ease(seg(u, 0.62, 0.72)) : 1) };
  st.air = { 'fill-opacity': r2((0.12 * pa) / B.pS) };
  st.gauge = { text: `${blF1(pa)} kPa · ${blF1(t)} °C` };
  // the open panel: its gas can escape at the edges, so its pores empty with the chamber
  st.poA = { opacity: r2(0.15 + (0.85 * pa) / B.pS) };
  st.vent = { opacity: r2(k === 1 ? Math.sin(Math.PI * seg(u, 0.08, 0.95)) : k === 2 ? Math.sin(Math.PI * seg(u, 0.05, 0.85)) : 0) };
  // the sealed panel: a dome over each disbond; a crack when Δp passes its line
  B.d.forEach((d, i) => {
    const dpc = blDpc(d);
    const c = clamp01((dp - dpc) / 3); // the crack opens over 3 kPa
    const r = (B.pan.s * d) / 2;
    const Lc = B.lift * r;
    const L = dp <= 0 ? 0 : dp < dpc ? Lc * Math.cbrt(dp / dpc) : Lc * (1 + 0.2 * c);
    const g = blDome(i, L);
    st[`dm${i}`] = { d: g.dm };
    st[`pb${i}`] = { d: g.pk };
    st[`pk${i}`] = { d: g.pk };
    st[`fn${i}`] = { d: g.fn };
    st[`gs${i}`] = { 'fill-opacity': r2(0.5 * (1 - 0.8 * c)) };
    if (i < 2) {
      st[`sm${i}`] = { 'stroke-dashoffset': r2(blSmileLen(i) * (1 - c)) };
      st[`cr${i}`] = { opacity: r2(c) };
      st[`pf${i}`] = { opacity: r2(dp > dpc ? Math.sin(Math.PI * clamp01((dp - dpc) / 8)) : 0) };
    }
    st[`ck${i}`] = { 'fill-opacity': r2(c) };
  });
  st.smT = { opacity: r2(clamp01((dp - blDpc(B.d[0])) / 3)) };
  // the chart
  st.chart = { opacity: r2(k === 0 ? 0 : k === 1 ? ease(seg(u, 0, 0.1)) : 1) };
  const yd = r2(blY(Math.max(0, dp)));
  st.dpL = { y1: yd, y2: yd };
  // the label shows above 6 kPa: lower down it would sit on the size labels of the disbonds at the axis
  st.dpT = { y: r2(yd - 5), opacity: r2(clamp01((dp - 6) / 3)), text: `Δp ${blF1(Math.max(0, dp))} kPa` };
  const dc = dp > 0.5 ? blCrit(dp) : Infinity;
  const on = dc <= B.ch.dMax ? 1 : 0;
  const xd = r2(on ? blX(dc) : blX(B.ch.dMax));
  st.cdot = { cx: xd, cy: yd, opacity: on };
  st.cdrop = { x1: xd, x2: xd, y1: yd, y2: B.ch.y0, opacity: on };
  // the label sits right of the dot and above the level line, where no curve and no marker line comes. It stays inside
  // the drawing while the dot comes in from the right edge, and it is one row higher while the Δp label is beside it
  const cx = Math.min(xd + 7, blX(B.ch.dMax) - 96);
  st.cdT = { x: r2(cx), y: r2(yd - 6 - 13 * clamp01((cx - 617) / 20)), opacity: on, text: on ? `critical ${Math.round(dc)} mm` : '' };
  st.alt = { opacity: r2(k === 2 ? ease(seg(u, 0.9, 0.98)) : k === 3 ? 1 : 0) };
  st.worst = { opacity: r2(k === 3 ? ease(seg(u, 0, 0.08)) : 0) };
  st.lim = { opacity: r2(dim) };
  st.secL = { opacity: r2(1 - seg(dim, 0, 0.5)) };
  st.call = { opacity: r2(seg(dim, 0.5, 1)) };
  // the readout: it names the state that the drawing shows
  const dpcs = B.d.map((d) => blDpc(d));
  let rd: string;
  if (k === 0) {
    if (u < 0.35) rd = 'sprayed layer · 20 to 40% pores · PTFE patches make the disbonds';
    else if (u < 0.72) rd = 'hypalon finish: a vapour barrier, so it seals the pores (Cruse)';
    else rd = `gas sealed at ${blF1(B.pS)} kPa and ${B.tS} °C (assumed) · Δp 0 in both panels`;
  } else if (k === 1 || k === 2) {
    const end = k === 1 ? u >= 0.9 : u >= 0.85;
    const cracked = B.d.findIndex((_, i) => dp >= dpcs[i] && dp < dpcs[i] + 8);
    const altDp = blDp(B.coast.pa, B.tS);
    if (k === 2 && u >= 0.94) rd = `end of coast, altitude alone: Δp ${blF1(altDp)} kPa · heat adds ${blF1(dp - altDp)} kPa`;
    else if (end) rd = `${k === 1 ? 'end of burn' : 'end of coast'}: ${blF1(pa)} kPa, ${blF1(t)} °C · Δp ${blF1(dp)} kPa · cracks above ${Math.round(dc)} mm`;
    else if (cracked >= 0) rd = `chamber ${blF1(pa)} kPa · Δp ${blF1(dp)} kPa: the ${B.d[cracked]} mm disbond cracks`;
    else if (k === 1 && u < 0.1) rd = 'pump down · open edges: the gas can escape · sealed edges: it stays';
    else rd = `chamber ${blF1(pa)} kPa, panel ${blF1(t)} °C · Δp ${blF1(dp)} kPa`;
  } else {
    const dw = blDp(B.worst.pa, B.worst.t);
    if (u < 0.34) rd = `dashed: vacuum, gas at ${blF1(B.worst.t)} °C · Δp ${blF1(dw)} kPa · cracks above ${Math.round(blCrit(dw))} mm`;
    else if (u < 0.56) rd = 'cause (Cruse): excess PR-1422 sealant, weak bonds · most did not crack';
    else if (u < 0.78) rd = 'sealed-edge panel test: as USBI tested MSA-1 · no standard cited';
    else rd = 'if the layer comes off: bare case at 120 °C within 2.5 s (example)';
  }
  st.rd = { text: rd };
  return st;
}

// ---------------------------------------------------------------------------------------------------------------------
// 87. The dry lap-shear coupon does not separate three preparations; the hot, wet wedge test does
//     (drawing/design-guides, Adhesive bonding)
// ---------------------------------------------------------------------------------------------------------------------
// Data: Mazza (AFRL), FAA Bonded Structures Workshop 2004, slides 18 and 19, read from the drawing of the charts:
// AF 163-2 film adhesive, BR 127 primer. Beam theory: G = 3 E D² h³ / (16 (a + 0.64 h)⁴), FAA DOT/FAA/AR-03/53,
// equation 4-24. G and the shares of energy are for illustration only: ASTM D3762 is primarily qualitative and is not
// a quantitative fracture test. E, h and D are copied here (this file must not import materials.ts); a test compares
// E with the library. The slides give the failure mode at 60 °C as "0% coh" (interfacial); they do not say which
// interface, so the close-up of the crack tip is a schematic.
export const WEDGE = {
  ms: [9000, 13000, 13000, 10000],
  E: 73000, // MPa: Al 2024-T3, src/data/materials.json line 55 (the slides do not name the alloy; 7075-T6 is 72 GPa, line 93)
  h: 3.175, // mm: each arm, 0.125 in (ASTM D3762 geometry, Mazza slide 15)
  D: 3.175, // mm: the wedge, 0.125 in; taken as the opening at the load point
  c: 0.64, // the crack-tip rotation term: a + 0.64h (Kanninen; FAA DOT/FAA/AR-03/53, equation 4-24)
  L: 152.4, // mm: the specimen, 6 in
  aL: 6, // mm: the load point from the end of the specimen (schematic)
  lap: [38.9, 37.2, 38.9], // MPa: ASTM D1002, room temperature, no conditioning, BR 127 (slide 18)
  peel: [0.9, 11.3, 10.4], // N/mm: ASTM D3167, room temperature, BR 127 (slide 18; 5, 65 and 60 lbf/in)
  // crack lengths, mm, with the nominal times of the readings (h). 49 °C: the sanded joint from slide 18, the others
  // from slide 19 (the finer scale). 60 °C: slide 19. The charts place the first reading between 0 and about 1 h.
  tS: [0, 1, 2],
  t: [0, 1, 8, 24, 168, 672],
  a49: [[52.137, 129.941, 133.952], [30.682, 32.481, 32.481, 33.267, 33.998, 34.504], [31.975, 32.256, 32.481, 32.481, 32.986, 33.773]],
  a60: [[27.467, 28.944, 30.716, 31.189, 33.02, 35.56], [28.472, 29.24, 29.476, 29.476, 29.948, 30.953]],
  coh60: [0, 100], // % cohesive on the surface made in the chamber, 60 °C, 672 h: grit blast + silane, PAA
  // the drawing
  s: 3, // px per mm, both ways: arms, opening and crack lengths are to scale
  x0: 40, // the loaded end of each specimen
  rows: [98, 162, 226], // the bondline of each specimen
  g: 2, // px: the bondline, drawn thicker than to scale
  xr: 560, // the right panel
  ax: { y1: 254, y2: 278, aMax: 140 }, // the crack-length axis and the energy axis under the specimens
  strip: { x0: 560, w: 270, y: 304, T: 672 }, // time in the chamber, log scale
  mag: { cx: 290, cy: 92, r: 38 }, // the close-up of the crack tip (over the dimmed sanded row in step 3)
  cl: { x: 38, y: 112, dy: 24, cw: 7.5 }, // the drawing note in step 4: 12.5 px monospace, about 7.5 px a character
  names: ['scuff sand + BR 127 primer', 'grit blast + silane + BR 127', 'phosphoric acid anodise (PAA) + BR 127'],
  callout: [
    'BOND: ADHESIVE [SPEC], PRIMER [SPEC / NONE], BONDLINE 0.15 ±0.05, OVERLAP [25] MIN',
    'PREP: DEGREASE, THEN [ANODISE / ETCH / ABRADE] TO [PROCESS SPEC], PRIME OR BOND WITHIN [4] HRS',
    'CURE: PER [PROCESS SPEC]. FILLET AT ENDS OF OVERLAP.',
    'VERIFY BOND BY [NDT METHOD] TO [ACCEPTANCE].',
    'TRAVELLER: [5] WEDGE COUPONS PER BATCH TO [ASTM D3762], PREPARED AND BONDED WITH THE PART:',
    'SAME MATERIAL, PREP, PRIMER, ADHESIVE AND CURE.',
    'EXPOSE AT [ ] °C, [ ]% RH [CONDENSING / NON-CONDENSING], FOR [ ] H.',
    'ACCEPT: [ ]% INTERFACIAL MAX ON THE SURFACE MADE IN EXPOSURE; CRACK GROWTH TO [PROCESS SPEC].',
  ],
};
const wgW = WEDGE;
const wgXL = wgW.x0 + wgW.s * wgW.aL; // the load point
const wgHpx = wgW.s * wgW.h; // an arm, px
const WG_K = (3 * wgW.E * wgW.D ** 2 * wgW.h ** 3) / 16; // N·mm³
/** The energy release rate (kJ/m²) at a crack length a (mm): beam theory with the a + 0.64h term. For illustration. */
export const wgG = (a: number) => WG_K / (a + wgW.c * wgW.h) ** 4;
/** The crack length (mm) at which the crack stops in a bond that holds G (kJ/m²). */
export const wgStop = (G: number) => (WG_K / G) ** 0.25 - wgW.c * wgW.h;
/** The x of a crack length a (mm) from the load point. */
export const wgX = (a: number) => wgXL + wgW.s * a;
/** The position (0 to 1) of a time t (h) on the log strip. */
export const wgP = (t: number) => Math.log10(1 + t) / Math.log10(1 + wgW.strip.T);
/** The crack length at the strip position q (0 to 1), from readings at the times ts: linear in the log of time. */
export const wgAt = (ts: number[], as: number[], q: number) => {
  const ps = ts.map(wgP);
  if (q >= ps[ps.length - 1]) return as[as.length - 1];
  let i = 0;
  while (i < ps.length - 2 && q > ps[i + 1]) i++;
  return lerp(as[i], as[i + 1], clamp01((q - ps[i]) / (ps[i + 1] - ps[i])));
};
/** The lift (mm) of one arm at a distance d (mm) back from the crack tip, for a crack a and a wedge fraction o. */
const wgLift = (d: number, a: number, o: number) => {
  const w0 = (o * wgW.D) / 2;
  if (d <= 0 || a <= 0) return 0;
  if (d <= a) return (w0 * d * d * (3 * a - d)) / (2 * a ** 3);
  return w0 + ((3 * w0) / (2 * Math.max(a, 5))) * (d - a); // between the load point and the end the arm runs straight
};
/** The two arms of one specimen as closed paths, for a crack a (mm) and a wedge fraction o. */
export const wgArms = (yc: number, a: number, o: number) => {
  const xt = wgX(a);
  const xe = wgW.x0 + wgW.s * wgW.L;
  const xs: number[] = [wgW.x0, wgXL];
  for (let i = 1; i <= 12; i++) xs.push(wgXL + ((xt - wgXL) * i) / 12);
  xs.push(xe);
  const up = xs.map((x) => ({ x, w: wgW.s * wgLift((xt - x) / wgW.s, a, o) }));
  const arm = (sg: number) => {
    const inner = up.map((q) => `${r2(q.x)},${r2(yc + sg * (wgW.g / 2 + q.w))}`);
    const outer = [...up].reverse().map((q) => `${r2(q.x)},${r2(yc + sg * (wgW.g / 2 + wgHpx + q.w))}`);
    return `M${inner.join(' L')} L${outer.join(' L')} Z`;
  };
  return { upper: arm(-1), lower: arm(1), xt: r2(xt), lift: r2(up[1].w) };
};
const WG_DOTS = (() => { const r = rng(87); return Array.from({ length: 7 }, () => ({ ph: r2(r()), dy: r2((r() - 0.5) * 2) })); })();
const WG_STAT = ['Dry lap shear: almost the same', 'Wedge test: the sanded joint lets go', '60 °C: one crack runs at the interface', 'Name the coupon and its exposure'];
const wgF1 = (x: number) => x.toFixed(1);
const wgFa = (a: number) => (a >= 100 ? `${Math.round(a)}` : wgF1(a)); // a crack length, mm
const wgPc = (x: number) => (x < 0.1 ? `${(100 * x).toFixed(1)}%` : `${Math.round(100 * x)}%`);
/** The time label of a reading: the charts place the first readings only to about 1 h, so they read "≈". */
const wgHLab = (t: number) => (t < 0.05 ? '0 h' : t < 3 ? `≈${Math.round(t)} h` : `${Math.round(t)} h`);
/**
 * Time in the chamber as hops between readings and holds at each reading. stops: the reading times (h); hops: the
 * stage fractions [start, end] of each hop. Returns the strip position, the time, the last reading reached and
 * whether the time is moving (the numbers are hidden while it moves, so every number shown is a reading).
 */
export const wgHops = (u: number, stops: number[], hops: number[][]) => {
  let q = wgP(stops[0]);
  let i = 0;
  let moving = 0;
  hops.forEach(([h0, h1], j) => {
    if (u >= h0) {
      const v = ease(seg(u, h0, h1));
      q = lerp(wgP(stops[j]), wgP(stops[j + 1]), v);
      moving = v > 0 && v < 1 ? 1 : 0;
      if (v >= 1) i = j + 1;
    }
  });
  return { q, t: 10 ** (q * Math.log10(1 + wgW.strip.T)) - 1, i, moving };
};
/** 1 between the stage fractions a and b, with short ramps: hides a number while its value moves. */
const wgWin = (u: number, a: number, b: number) => ease(seg(u, a - 0.012, a + 0.004)) * (1 - ease(seg(u, b - 0.004, b + 0.012)));
// 49 °C: the strip stops at the first reading (≈1 h), at ≈2 h (the last reading of the sanded joint) and at 672 h.
// The sanded crack moves in the first two hops; the others in the first and third (slide 19 has no reading at 2 h).
// Each hold is 1.5 s or more, so that the readout can be read. 60 °C: the strip stops at 24 h and 672 h.
const WG_H49 = { stops: [0, 1, 2, 672], hops: [[0.28, 0.33], [0.45, 0.49], [0.62, 0.78]] };
const WG_H49S = { stops: [0, 1, 2], hops: [[0.28, 0.33], [0.45, 0.49]] };
const WG_H49O = { stops: [0, 1, 672], hops: [[0.28, 0.33], [0.62, 0.78]] };
const WG_H60 = { stops: [0, 24, 672], hops: [[0.2, 0.28], [0.4, 0.52]] };

export function wedge(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const st: State = { stat: { text: WG_STAT[k] } };
  const a0_49 = [wgW.a49[0][0], wgW.a49[1][0], wgW.a49[2][0]];
  const a0_60 = [wgW.a60[0][0], wgW.a60[1][0]];
  let a = [0, 0, 0]; // mm
  let base = [...a0_49]; // the crack length at insertion, for the share of the energy
  let o = [0, 0, 0]; // the wedge fraction
  let wx = -44; // the wedges slide in from the left
  let wIn = 0; // the opacity of the wedges
  let lapOn = 1, lapG = 1, peelG = 1, enOn = 0, axOn = 0, cham49 = 0, cham60 = 0, stripOn = 0;
  let q = 0, tNow = 0, moving = 0;
  let nums = [1, 1, 1]; // crack lengths and shares are shown only at readings
  let rowOp = [1, 1, 1], tag49 = 0, tag60 = 0, magOn = 0, hyd = 0, uDots = 0, faces = 0, dim = 0, box = 0, strike = 0;
  let lines = [0, 0, 0, 0, 0, 0, 0, 0];
  let under = 1; // the parts of the drawing that the note of step 4 covers
  let rd = '';
  if (k === 0) {
    nums = [0, 0, 0]; // no wedge yet: there is no crack length and no share to show
    lapG = ease(seg(u, 0.15, 0.5));
    peelG = ease(seg(u, 0.55, 0.8));
    rd = u < 0.15 ? 'three preparations on aluminium, BR 127 primer, AF 163-2 adhesive'
      : u < 0.55 ? `dry lap shear at room temperature: ${wgW.lap.map(wgF1).join(' · ')} MPa`
        : `dry peel: ${wgW.peel.map(wgF1).join(' · ')} N/mm: it finds the sanded joint`;
  } else if (k === 1) {
    lapOn = 1 - ease(seg(u, 0, 0.05)); // out first: the two panels share their place
    enOn = ease(seg(u, 0.05, 0.12));
    axOn = ease(seg(u, 0.05, 0.14));
    const ins = ease(seg(u, 0, 0.1));
    wx = -44 * (1 - ins);
    wIn = clamp01(ins * 3);
    // the arms open, and the crack runs, only as the taper of the wedge (10 px long) passes the end of the coupon
    const open = clamp01((wgXL + wx - wgW.x0) / 10);
    o = [open, open, open];
    const home = ease(seg(u, 0.1, 0.13)); // no crack length is shown before the wedge is home: it is no reading
    cham49 = ease(seg(u, 0.24, 0.28));
    stripOn = cham49;
    const hp = wgHops(u, WG_H49.stops, WG_H49.hops);
    const hS = wgHops(u, WG_H49S.stops, WG_H49S.hops);
    const hO = wgHops(u, WG_H49O.stops, WG_H49O.hops);
    q = hp.q; tNow = hp.t; moving = hp.moving;
    a = [wgAt(wgW.tS, wgW.a49[0], hS.q), wgAt(wgW.t, wgW.a49[1], hO.q), wgAt(wgW.t, wgW.a49[2], hO.q)].map((v) => v * open);
    const hopW = WG_H49.hops.map(([h0, h1]) => wgWin(u, h0, h1));
    nums = [1 - Math.max(hopW[0], hopW[1]), 1 - Math.max(hopW[0], wgWin(u, 0.45, 0.78)), 0];
    nums[2] = nums[1];
    nums = nums.map((v) => v * home);
    tag49 = ease(seg(u, 0.55, 0.62)); // after the last reading of the sanded joint
    const tl = wgHLab(tNow);
    if (u < 0.1) rd = 'a 3.2 mm wedge, driven into one end of each coupon';
    else if (u < 0.28) rd = `at insertion: ${a.map(wgFa).join(' · ')} mm · G ≈ ${a.map((v) => wgG(v).toFixed(v > 45 ? 2 : 1)).join(' · ')} kJ/m²`;
    else if (moving || hp.i === 0) rd = `49 °C, 98% RH: to ${wgHLab(WG_H49.stops[hp.i + 1])}`; // hp.i is 0 at the exact start of the first hop
    else if (hp.i === 1) rd = `49 °C, 98% RH, first reading: sanded ${Math.round(a[0])} mm · others ${wgF1(a[1])}, ${wgF1(a[2])}`;
    else if (hp.i === 2) rd = `49 °C, 98% RH, ${tl}: sanded crack ${Math.round(a[0])} mm, its last reading`;
    else rd = `49 °C, 672 h: silane +${wgF1(a[1] - a0_49[1])}, PAA +${wgF1(a[2] - a0_49[2])} mm · energy held ${wgPc(wgG(a[1]) / wgG(a0_49[1]))}, ${wgPc(wgG(a[2]) / wgG(a0_49[2]))}`;
  } else if (k === 2) {
    lapOn = 0; axOn = 1; stripOn = 1; o = [1, 1, 1]; wx = 0; wIn = 1;
    const out = ease(seg(u, 0, 0.06)); // the 49 °C set fades out
    const inn = ease(seg(u, 0.06, 0.12)); // the 60 °C set fades in
    const fresh = u >= 0.06;
    stripOn = fresh ? inn : 1 - out; // the strip fades out at 672 h and comes back at 0 h: it never runs back
    cham49 = 1 - ease(seg(u, 0, 0.06));
    cham60 = ease(seg(u, 0.14, 0.2)); // as in step 2: the chamber comes on just before the first hop
    rowOp = [1 - out, fresh ? inn : 1 - out, fresh ? inn : 1 - out];
    tag49 = 1 - ease(seg(u, 0, 0.03)); // the two tags share a place: one out, then the other in
    tag60 = ease(seg(u, 0.03, 0.06));
    const hp = wgHops(u, WG_H60.stops, WG_H60.hops);
    q = fresh ? hp.q : 1;
    tNow = fresh ? hp.t : wgW.strip.T;
    moving = fresh ? hp.moving : 0;
    const hopW = Math.max(...WG_H60.hops.map(([h0, h1]) => wgWin(u, h0, h1)));
    nums = [1, fresh ? inn * (1 - hopW) : 1 - out, fresh ? inn * (1 - hopW) : 1 - out];
    a = fresh ? [wgW.a49[0][2], wgAt(wgW.t, wgW.a60[0], hp.q), wgAt(wgW.t, wgW.a60[1], hp.q)] : [wgW.a49[0][2], wgW.a49[1][5], wgW.a49[2][5]];
    base = fresh ? [a0_49[0], a0_60[0], a0_60[1]] : [...a0_49];
    enOn = fresh ? inn : 1 - out;
    magOn = ease(seg(u, 0.22, 0.3)) * (1 - ease(seg(u, 0.6, 0.66)));
    hyd = fresh ? clamp01((a[1] - a0_60[0]) / (wgW.a60[0][5] - a0_60[0])) : 0;
    uDots = u;
    faces = ease(seg(u, 0.64, 0.72));
    if (u < 0.06) rd = 'a second set of coupons, for 60 °C and 98% RH';
    else if (u < 0.2) rd = `60 °C set at insertion: silane ${wgF1(a0_60[0])} mm · PAA ${wgF1(a0_60[1])} mm`;
    else if (moving) rd = `60 °C, 98% RH: to ${wgHLab(WG_H60.stops[hp.i + 1])}`;
    else if (u < 0.64) rd = `60 °C, 98% RH, ${wgHLab(tNow)}: silane ${wgF1(a[1])} mm · PAA ${wgF1(a[2])} mm`;
    else if (u < 0.84) rd = `split open after 672 h: silane ${wgW.coh60[0]}% cohesive · PAA ${wgW.coh60[1]}% cohesive`;
    else rd = 'AFRL pass mark: 95% cohesive or more · silane fails, PAA passes';
  } else {
    lapOn = 0; enOn = 1; axOn = 1; stripOn = 1; o = [1, 1, 1]; wx = 0; wIn = 1; cham60 = 1; tag60 = 1; faces = 1; tNow = 672;
    q = 1; hyd = 1; uDots = 1;
    a = [wgW.a49[0][2], wgW.a60[0][5], wgW.a60[1][5]];
    base = [a0_49[0], a0_60[0], a0_60[1]];
    rowOp = [0, 1, 1];
    dim = ease(seg(u, 0, 0.06)); // the scales and the strip go out too
    under = 1 - ease(seg(u, 0, 0.06)); // out first: the note covers these parts
    box = ease(seg(u, 0.06, 0.14));
    strike = ease(seg(u, 0.15, 0.27));
    lines = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => (i < 4 ? box : ease(seg(u, [0.3, 0.42, 0.55, 0.68][i - 4], [0.3, 0.42, 0.55, 0.68][i - 4] + 0.08))));
    rd = u < 0.15 ? 'the old note: which coupon, which exposure, which acceptance?'
      : u < 0.3 ? 'a dry lap-shear coupon would meet TRAVELLER COUPON PER BATCH'
        : u < 0.55 ? 'a wedge coupon, prepared and bonded with the part'
          : u < 0.8 ? 'the exposure in full: temperature, humidity, condensing or not, time'
            : 'values in [ ] come from the process spec; the site gives none';
  }
  st.rd = { text: rd };
  wgW.rows.forEach((yc, i) => {
    const arms = wgArms(yc, a[i], o[i]);
    st[`up${i}`] = { d: arms.upper };
    st[`lo${i}`] = { d: arms.lower };
    st[`bl${i}`] = { x: arms.xt, width: r2(wgW.x0 + wgW.s * wgW.L - arms.xt) }; // the bondline ahead of the crack
    st[`wg${i}`] = { transform: `translate(${r2(wx)},0)`, opacity: r2(wIn) };
    const show = a[i] > 2 ? 1 : 0;
    st[`tip${i}`] = { transform: `translate(${arms.xt},0)`, opacity: show };
    st[`tipT${i}`] = { x: r2(arms.xt + 5), opacity: r2(show * nums[i]), text: `${wgFa(a[i])} mm` };
    st[`row${i}`] = { opacity: r2(rowOp[i]) };
    // the right panel: dry strengths (step 1), then the share of the energy at insertion (steps 2 to 4)
    st[`lsB${i}`] = { width: r2(4.6 * wgW.lap[i] * lapG) };
    st[`lsT${i}`] = { x: r2(wgW.xr + 4.6 * wgW.lap[i] * lapG + 6), opacity: lapG > 0.98 ? 1 : 0 };
    st[`pB${i}`] = { width: r2(15 * wgW.peel[i] * peelG) };
    st[`pT${i}`] = { x: r2(wgW.xr + 15 * wgW.peel[i] * peelG + 6), opacity: peelG > 0.98 ? 1 : 0 };
    const share = a[i] > base[i] ? wgG(a[i]) / wgG(base[i]) : 1;
    st[`eG${i}`] = { opacity: r2(i === 0 && k >= 2 ? (k === 2 ? 1 - ease(seg(u, 0, 0.05)) : 0) : enOn) };
    st[`eB${i}`] = { width: r2(240 * share) };
    st[`eT${i}`] = { x: r2(wgW.xr + 240 * (share > 0.85 ? 1 : share) + 6), opacity: r2(nums[i]), text: wgPc(share) };
  });
  st.lap = { opacity: r2(lapOn) };
  st.pre = { opacity: r2(lapOn) }; // step 1: the coupons on the left are the same bonds, before the wedge goes in
  st.peelH = { opacity: r2(peelG) };
  st.en = { opacity: r2(enOn) };
  st.tag49 = { opacity: r2(tag49) };
  st.tag60 = { opacity: r2(tag60) };
  st.ax = { opacity: r2(axOn) };
  st.cham49 = { opacity: r2(cham49) };
  st.cham60 = { opacity: r2(cham60) };
  st.strip = { opacity: r2(stripOn) };
  const xq = wgW.strip.x0 + wgW.strip.w * q;
  st.tFill = { width: r2(wgW.strip.w * q) };
  st.tDot = { cx: r2(xq) };
  st.tTxt = { text: wgHLab(tNow) };
  // the close-up of a crack tip (schematic; the crack path after Davis and Tomblin 2007, the change of oxide to hydroxide after Venables et al.): water at the tip, the
  // oxide turns to hydroxide, and the crack leaves the adhesive and runs between the hydroxide and the adhesive, as
  // the step text says ("its bonds to the adhesive break")
  const M = wgW.mag;
  const xTipMag = lerp(M.cx - 14, M.cx + 34, hyd);
  st.mag = { opacity: r2(magOn) };
  st.magHyd = { width: r2(Math.max(0, xTipMag + 6 - (M.cx - M.r))) };
  st.magCrack = { d: `M${M.cx - M.r},${M.cy + 6} L${M.cx - 14},${M.cy + 14} L${M.cx - M.r},${M.cy + 22} Z M${M.cx - 16},${M.cy + 14} L${M.cx - 10},${M.cy - 3.5} L${r2(xTipMag)},${M.cy - 3} L${M.cx - 10},${M.cy - 0.5} Z` };
  st.magLead = { x2: r2(wgX(a[1])), y2: wgW.rows[1] - 4 };
  // the water dots follow the drawn crack: the mouth, the riser, then the interface to the tip
  const dotPath = [[M.cx - M.r + 2, M.cy + 14], [M.cx - 14, M.cy + 14], [M.cx - 10, M.cy - 2], [Math.max(M.cx - 10, xTipMag - 3), M.cy - 2]];
  const dotLen = dotPath.slice(1).map((q, i) => Math.hypot(q[0] - dotPath[i][0], q[1] - dotPath[i][1]));
  const dotTot = dotLen.reduce((x, y) => x + y, 0);
  WG_DOTS.forEach((d, j) => {
    const sd = (d.ph + 3 * uDots) % 1; // the fraction of the path: the dots move along the crack to the tip
    let rest = sd * dotTot;
    let i = 0;
    while (i < dotLen.length - 1 && rest > dotLen[i]) { rest -= dotLen[i]; i++; }
    const f = dotLen[i] > 0 ? clamp01(rest / dotLen[i]) : 0;
    const x = lerp(dotPath[i][0], dotPath[i + 1][0], f);
    const y = lerp(dotPath[i][1], dotPath[i + 1][1], f) + d.dy * (i === 0 ? 2 * (1 - f) : i === 2 ? 0.6 * f : 0); // no jitter at the corners of the path
    const ends = clamp01(sd * 10) * clamp01((1 - sd) * 10); // a dot fades out at the tip and comes back at the mouth
    st[`dot${j}`] = { cx: r2(x), cy: r2(y), opacity: r2(magOn * (hyd > 0.02 ? 1 : 0) * ends) };
  });
  st.faces = { opacity: r2(faces) };
  // step 4: the drawing note
  st.main = { opacity: r2(1 - dim) };
  st.under = { opacity: r2(under) };
  st.box = { opacity: r2(box) };
  lines.forEach((v, j) => { st[`cl${j}`] = { opacity: r2(v) }; });
  st.strike = { x2: r2(wgW.cl.x + wgW.cl.cw * (wgW.callout[3].length + 1) + lerp(0, wgW.cl.cw * 27, strike)), opacity: strike > 0 ? 1 : 0 };
  st.old = { opacity: r2(1 - 0.15 * strike) };
  return st;
}

// ---------------------------------------------------------------------------------------------------------------------
// 88. Each tooth cuts the last tooth's wave: regenerative chatter behind the corner-radius and pocket-depth rules
//     (make/cost)
// ---------------------------------------------------------------------------------------------------------------------
// One mode of the tool cuts its own wave. The delay equation of Altintas et al. (2020), eq. (24), in units of the feed
// per tooth and of 1/ωn: x'' + 2ζx' + x = ã·h, with h = max(0, 1 + s(t − T) − x). x is the deflection away from the
// work and s the height of the surface left. When h = 0 the tooth is out of the cut, and the old surface stays. RK4
// with 400 steps per tooth pass (the delay is exactly 400 steps; the old surface at the half steps by a cubic). ζ = 0.05
// (as in Fig. 4 of Altintas et al.) at the worst speed of lobe 3 (eq. 28), for illustration only. The limit is
// ã = 2ζ(1 + ζ) (eq. 27). Pass 1 cuts a flat face after a knock (velocity 0.4). Solved once, on first use (about 8 ms).
// Step 3: the predicted limits of Schmitz et al. (2004) for a 12.7 mm two-flute carbide end mill (HSK-63A holder,
// collet) that cuts a slot in 6061-T6, each at the best speed for its stick-out. Step 4: the arc of a finishing cutter
// that is in the cut, along a wall and round a pocket corner (plan geometry; a 10 mm cutter and 0.5 mm of stock left by
// a pass with the same cutter, for illustration only).
export const CHAT = {
  ms: [10000, 18000, 11000, 12000],
  z: 0.05,
  lobe: 3,
  M: 400, // steps per tooth pass
  passes: 16,
  v0: 0.4,
  rho: [0.7, 1.4], // the depth of cut over the limit
  nDraw: 80, // points drawn per pass
  lead: 0.15, // the part of a pass in which the work moves up one feed
  strip: { x0: 120, w: 300, yN: 206, U: 26, rail: 82, base: 2.2 },
  chart: { x0: 500, w: 320, y0: 250, h: 160, pmax: 2.6 },
  // Schmitz et al. (2004): the stick-out L (mm), the largest predicted stable depth (mm) and its speed (rpm), the top
  // speed of their spindle, the best stick-out on it, and the tool diameter
  sz: { L: [112.5, 124.0], a: [0.95, 0.78], n: [23190, 19310], top: 20000, best: 122, D: 12.7 },
  // the corner: the cutter diameter (mm), the stock in cutter radii, the corner radii in cutter radii, the samples
  cut: { D: 10, ae: 0.1, Rr: [1, 1.04, 6.7 / 5], nA: 1440 },
  tool: { x: 210, px: 1.3, tip: 250 }, // step 3: the tool centre line, px per mm, the tip
  bars: { y0: 250, px: 150, x: [560, 650], w: 44 }, // step 3: the depth bars, px per mm
  corner: { X: 410, Y: 72, px: 72, x0: 60, x1: 440, y0: 46, y1: 300 }, // step 4: the corner of the final walls, px per cutter radius, the edges of the view
};
/** The absolute limit ã = 2ζ(1 + ζ) (Altintas et al. 2020, eq. 27). */
export const chLim = () => 2 * CHAT.z * (1 + CHAT.z);
/** The tooth period ωn·T at the worst speed of the lobe (eq. 28). */
export const chT = () => {
  const w = Math.sqrt(1 + 2 * CHAT.z);
  return (2 * Math.PI) / (w / (CHAT.lobe - Math.atan(1 / w) / Math.PI));
};
export type ChRun = { rho: number; s: Float64Array; x: Float64Array; per: { pp: number; hlo: number; hhi: number; out: number }[] };
/** One run at the depth rho × the limit: the tool deflection x and the surface s at every step, and a summary per pass. */
export function chRun(rho: number): ChRun {
  const { z, M, passes, v0 } = CHAT;
  const a = rho * chLim();
  const dt = chT() / M;
  const N = M * passes;
  const x = new Float64Array(N + 1);
  const v = new Float64Array(N + 1);
  const s = new Float64Array(N + 1);
  const sOld = (i: number) => (i >= M ? s[i - M] : 0);
  const sHalf = (i: number) => (-sOld(Math.max(0, i - 1)) + 9 * sOld(i) + 9 * sOld(i + 1) - sOld(i + 2 <= N ? i + 2 : i + 1)) / 16;
  const acc = (xx: number, vv: number, so: number) => -2 * z * vv - xx + a * Math.max(0, 1 + so - xx);
  x[0] = a / (1 + a);
  v[0] = v0;
  s[0] = Math.min(x[0], 1);
  for (let i = 0; i < N; i++) {
    const s0 = sOld(i);
    const s5 = sHalf(i);
    const s1 = sOld(i + 1);
    const k1x = v[i];
    const k1v = acc(x[i], v[i], s0);
    const k2x = v[i] + 0.5 * dt * k1v;
    const k2v = acc(x[i] + 0.5 * dt * k1x, v[i] + 0.5 * dt * k1v, s5);
    const k3x = v[i] + 0.5 * dt * k2v;
    const k3v = acc(x[i] + 0.5 * dt * k2x, v[i] + 0.5 * dt * k2v, s5);
    const k4x = v[i] + dt * k3v;
    const k4v = acc(x[i] + dt * k3x, v[i] + dt * k3v, s1);
    x[i + 1] = x[i] + (dt / 6) * (k1x + 2 * k2x + 2 * k3x + k4x);
    v[i + 1] = v[i] + (dt / 6) * (k1v + 2 * k2v + 2 * k3v + k4v);
    s[i + 1] = Math.min(x[i + 1], 1 + sOld(i + 1));
  }
  const per = [];
  for (let j = 0; j < passes; j++) {
    let lo = Infinity;
    let hi = -Infinity;
    let hlo = Infinity;
    let hhi = -Infinity;
    let out = 0;
    for (let i = j * M; i < (j + 1) * M; i++) {
      lo = Math.min(lo, s[i]);
      hi = Math.max(hi, s[i]);
      const h = 1 + sOld(i) - x[i];
      hlo = Math.min(hlo, Math.max(0, h));
      hhi = Math.max(hhi, h);
      if (h <= 0) out++;
    }
    per.push({ pp: hi - lo, hlo, hhi, out: out / M });
  }
  return { rho, s, x, per };
}
let CH_RUNS: ChRun[] | null = null;
/** The two runs, solved once. */
export const chRuns = () => (CH_RUNS ??= CHAT.rho.map((r) => chRun(r)));
/** The mean ratio of the wave from one pass to the next, over passes a to b (1-based) of a run. */
export const chRatio = (r: ChRun, a: number, b: number) => (r.per[b - 1].pp / r.per[a - 1].pp) ** (1 / (b - a));
/** The share of a pass with the tooth out of the cut, in %, to the nearest 10 (finer digits depend on the step). */
export const chOut = (out: number) => 10 * Math.round(10 * out);
const chX = (f: number) => CHAT.strip.x0 + CHAT.strip.w * f;
const chY = (h: number) => CHAT.strip.yN - CHAT.strip.U * h;
export const chCx = (n: number) => CHAT.chart.x0 + (CHAT.chart.w * (n - 1)) / (CHAT.passes - 1);
export const chCy = (pp: number) => CHAT.chart.y0 - (CHAT.chart.h * pp) / CHAT.chart.pmax;
/** A spring drawn from y2 (the tool body) down to y1 (the tooth). */
const chSpring = (x: number, y1: number, y2: number, n = 8, w = 6) => {
  const d = [`M${r2(x)},${r2(y2)}`, `L${r2(x)},${r2(y2 + 5)}`];
  const L = y1 - 5 - (y2 + 5);
  for (let k = 0; k < n; k++) d.push(`L${r2(x + (k % 2 ? -w : w))},${r2(y2 + 5 + (L * (k + 0.5)) / n)}`);
  d.push(`L${r2(x)},${r2(y1 - 5)}`, `L${r2(x)},${r2(y1)}`);
  return d.join(' ');
};
/** The strip at the pass position q (0 to 16) of a run: the work, the surface ahead, the cut, the chip and the tooth. */
export function chFrame(r: ChRun, q: number) {
  const { M, nDraw, passes, lead, strip } = CHAT;
  const qq = Math.min(Math.max(q, 0), passes);
  const j = Math.min(passes - 1, Math.floor(qq));
  const f = qq - j;
  const rise = j === 0 ? 1 : ease(seg(f, 0, lead)); // the work moves up one feed: the last cut is now the surface ahead
  const g = seg(f, lead, 1); // the tooth across the pass
  const fade = 1 - ease(seg(g, 0.93, 1)); // the chip and the old surface fade at the end of the pass
  // the tooth fades out at the right end and the next tooth fades in at the left, so that it does not jump across
  const fin = ease(seg(f, 0, lead / 2));
  const toolO = j === 0 ? fade : j === passes - 1 ? fin : Math.min(fade, fin); // the last tooth of a run stays at the right end
  const i0 = j * M;
  const it = i0 + Math.round(g * M);
  const step = M / nDraw;
  const old = (i: number) => (i >= M ? r.s[i - M] : 0);
  const nt = Math.floor(g * nDraw);
  const oldPts: string[] = [];
  const work: string[] = [`${r2(chX(0))},${r2(chY(-strip.base))}`];
  const top: string[] = [];
  const bot: string[] = [];
  for (let n = 0; n <= nDraw; n++) {
    const i = i0 + n * step;
    const X = r2(chX(n / nDraw));
    oldPts.push(`${X},${r2(chY(rise + old(i)))}`);
    if (n <= nt) {
      top.push(`${X},${r2(chY(1 + old(i)))}`);
      bot.push(`${X},${r2(chY(r.s[i]))}`);
      work.push(`${X},${r2(chY(r.s[i]))}`);
    } else {
      if (n === nt + 1) work.push(`${r2(chX(g))},${r2(chY(r.s[it]))}`, `${r2(chX(g))},${r2(chY(rise + old(it)))}`);
      work.push(`${X},${r2(chY(rise + old(i)))}`);
    }
  }
  work.push(`${r2(chX(1))},${r2(chY(-strip.base))}`);
  const tx = chX(g);
  top.push(`${r2(tx)},${r2(chY(1 + old(it)))}`);
  bot.push(`${r2(tx)},${r2(chY(r.s[it]))}`);
  const ty = chY(r.x[it]);
  const chip = g > 0 ? [...top, ...bot.reverse()].join(' ') : '';
  const out = 1 + old(it) - r.x[it] <= 0;
  return {
    work: work.join(' '),
    old: oldPts.join(' '),
    cut: g > 0 ? bot.slice().reverse().join(' ') : '',
    chip,
    tx,
    ty,
    spring: chSpring(tx - 15, ty - 24, strip.rail), // on the middle of the insert
    out,
    fade,
    toolO,
    j,
    done: Math.floor(qq), // passes completed
    h: Math.max(0, 1 + old(it) - r.x[it]),
  };
}
/** The engaged arc on a wall far from the corner: arccos(1 − ae), in degrees. */
export const chWallDeg = (ae = CHAT.cut.ae) => (Math.acos(1 - ae) * 180) / Math.PI;
/** The arc of a finishing cutter (radius 1) in the cut at the path length s from the start of the corner arc, for a
 *  corner radius Rr (cutter radii). Walls x = 0 and y = 0, the pocket at x < 0, y < 0; the fillet about (−Rr, −Rr). A
 *  pass with the same cutter at the offset ae left walls at −ae and a corner of radius max(Rr − ae, 1). The cutter
 *  centre comes along y = −1, round the arc Rr − 1, then down x = −1. The engaged arc: the points of the cutter circle
 *  inside the final shape, outside the rough shape and not cut earlier on the path, sampled at nA points. */
export function chArc(Rr: number, s: number, ae = CHAT.cut.ae, nA = CHAT.cut.nA) {
  const R = Rr;
  const Cc = -R;
  const rho = R - 1;
  const Rp = Math.max(R - ae, 1);
  const Cp = -ae - Rp;
  const La = (rho * Math.PI) / 2;
  const at = (q: number): [number, number] => {
    if (q <= 0) return [-R + q, -1];
    if (q <= La) {
      const t = Math.PI / 2 - q / rho;
      return [Cc + rho * Math.cos(t), Cc + rho * Math.sin(t)];
    }
    return [-1, -R - (q - La)];
  };
  const inFinal = (x: number, y: number) => x <= 1e-12 && y <= 1e-12 && (!(x > Cc && y > Cc) || Math.hypot(x - Cc, y - Cc) <= R + 1e-12);
  const inRough = (x: number, y: number) => x < -ae && y < -ae && (!(x > Cp && y > Cp) || Math.hypot(x - Cp, y - Cp) <= Rp);
  // the distance from a point to the path before q (the straight in from the far left, the arc, the straight down)
  const dist = (x: number, y: number, q: number) => {
    let d = Math.hypot(x - Math.min(x, -R + Math.min(q, 0)), y + 1);
    if (q > 0 && rho > 0) {
      const tEnd = Math.PI / 2 - Math.min(q, La) / rho;
      const t = Math.atan2(y - Cc, x - Cc);
      if (t <= Math.PI / 2 && t >= tEnd) d = Math.min(d, Math.abs(Math.hypot(x - Cc, y - Cc) - rho));
      d = Math.min(d, Math.hypot(x - Cc - rho * Math.cos(tEnd), y - Cc - rho * Math.sin(tEnd)));
    }
    if (q > La) d = Math.min(d, Math.hypot(x + 1, y - Math.min(Math.max(y, -R - (q - La)), -R)));
    return d;
  };
  const [cx, cy] = at(s);
  const on: boolean[] = [];
  for (let i = 0; i < nA; i++) {
    const t = (2 * Math.PI * (i + 0.5)) / nA;
    const x = cx + Math.cos(t);
    const y = cy + Math.sin(t);
    on.push(inFinal(x, y) && !inRough(x, y) && dist(x, y, s - 1e-6) >= 1 - 1e-9);
  }
  // the longest run of engaged samples (with wrap-around)
  let best = 0;
  let bs = -1;
  const start = on.indexOf(false);
  if (start < 0) return { deg: 360, t0: 0, t1: 2 * Math.PI, cx, cy };
  for (let k = 0, run = 0, rs = 0; k < nA; k++) {
    const i = (start + 1 + k) % nA;
    if (on[i]) {
      if (run === 0) rs = i;
      run++;
      if (run > best) {
        best = run;
        bs = rs;
      }
    } else run = 0;
  }
  if (best === 0) return { deg: 0, t0: 0, t1: 0, cx, cy };
  const t0 = (2 * Math.PI * bs) / nA;
  return { deg: (360 * best) / nA, t0, t1: t0 + (2 * Math.PI * best) / nA, cx, cy };
}
/** The stable depth for an arc of engagement (degrees, from the finished surface), by the zero-order solution of
 *  Altintas et al. (2020), eqs. (38) and (42) to (44): a round tool with the same mode (ζ of CHAT) in x and y, and the
 *  radial force ratio Kr. The directional factors are averaged over the arc. With μ an eigenvalue of that average and
 *  G the response of the mode, the limit at the chatter frequency ω is 1 ÷ Re(μG), in units of 2πk ÷ (teeth × Kt),
 *  and the phase of μG gives the tooth frequencies (over ωn) at which it applies, one for each lobe. Returns the
 *  smallest limit over all speeds (min) and the limit at each tooth frequency of the list (at). Only ratios of two
 *  arcs are used. This is not part of the animation state: the test and the texts of step 4 use it. */
export function chZero(arcDeg: number, Kr: number, speeds: number[] = [], dw = 1e-3) {
  const pe = (arcDeg * Math.PI) / 180;
  const S = (1 - Math.cos(2 * pe)) / 2; // the integrals of sin 2φ and cos 2φ over the arc
  const C = Math.sin(2 * pe) / 2;
  const a = -(S + Kr * (pe - C));
  const b = -(pe + C + Kr * S);
  const c = pe - C - Kr * S;
  const d = S - Kr * (pe + C);
  const tr = (a + d) / 2;
  const disc = tr * tr - (a * d - b * c);
  const mus = disc >= 0 ? [[tr + Math.sqrt(disc), 0], [tr - Math.sqrt(disc), 0]] : [[tr, Math.sqrt(-disc)], [tr, -Math.sqrt(-disc)]];
  let min = Infinity;
  const at = speeds.map(() => Infinity);
  for (const [mr, mi] of mus) {
    let w0 = 0;
    let lim0 = 0;
    let th0 = 0;
    let ok0 = false;
    for (let w = 0.3; w < 3; w += dw) {
      const den = (1 - w * w) ** 2 + (2 * CHAT.z * w) ** 2;
      const gr = (1 - w * w) / den;
      const gi = (-2 * CHAT.z * w) / den;
      const zr = mr * gr - mi * gi;
      const zi = mr * gi + mi * gr;
      const ok = zr > 0;
      const lim = 1 / zr;
      const th = 2 * Math.atan2(zr, -zi); // ω × the tooth period, less a whole number of waves
      if (ok) min = Math.min(min, lim);
      if (ok && ok0) {
        for (let i = 0; i < speeds.length; i++) {
          for (let l = 0; l <= Math.ceil(w / speeds[i]); l++) {
            const f0 = (2 * Math.PI * w0) / (th0 + 2 * Math.PI * l) - speeds[i];
            const f1 = (2 * Math.PI * w) / (th + 2 * Math.PI * l) - speeds[i];
            if (f0 * f1 <= 0) at[i] = Math.min(at[i], f0 === f1 ? lim : lim0 + ((lim - lim0) * f0) / (f0 - f1));
          }
        }
      }
      w0 = w;
      lim0 = lim;
      th0 = th;
      ok0 = ok;
    }
  }
  return { min, at };
}
/** The stable depth in the R5 corner over the value on the wall, for the radial force ratios 0.3 and 0.6: the ratio of
 *  the smallest limits (zero-order), the largest ratio at one tooth frequency from 0.2 to 1.6 ωn (zero-order), and the
 *  ratio of the two arcs (Tlusty's average angle, as in Tyler et al. 2015: the limit is inversely proportional to the
 *  average number of teeth in the cut). */
export function chCornerRatio() {
  const wall = chWallDeg();
  const corner = chArc(CHAT.cut.Rr[0], 0).deg;
  const speeds = Array.from({ length: 141 }, (_, i) => 0.2 + 0.01 * i);
  const mins: number[] = [];
  let same = 0;
  for (const Kr of [0.3, 0.6]) {
    const W = chZero(wall, Kr, speeds);
    const Cn = chZero(corner, Kr, speeds);
    mins.push(Cn.min / W.min);
    same = Math.max(same, ...speeds.map((_, i) => Cn.at[i] / W.at[i]));
  }
  return { mins, same, angle: wall / corner };
}
const chPX = (x: number) => CHAT.corner.X + CHAT.corner.px * x;
const chPY = (y: number) => CHAT.corner.Y - CHAT.corner.px * y;
/** The plan of the corner for the fillet R (cutter radii): the final walls, the walls after roughing, the stock band
 *  between them, and the wall material. */
export function chCorner(R: number) {
  const { ae } = CHAT.cut;
  const { X, Y, px, x0, x1, y0, y1 } = CHAT.corner;
  const Rp = Math.max(R - ae, 1);
  const Cp = -ae - Rp;
  const rf = r2(px * R);
  const rp = r2(px * Rp);
  const xA = r2(chPX(-R));
  const yA = r2(chPY(-R));
  const xr = r2(chPX(-ae));
  const yr = r2(chPY(-ae));
  const xC = r2(chPX(Cp));
  const yC = r2(chPY(Cp));
  const fin = `M${x0},${Y} L${xA},${Y} A${rf} ${rf} 0 0 1 ${X},${yA} L${X},${y1}`;
  return {
    fin,
    rough: `M${x0},${yr} L${xC},${yr} A${rp} ${rp} 0 0 1 ${xr},${yC} L${xr},${y1}`,
    band: `${fin} L${xr},${y1} L${xr},${yC} A${rp} ${rp} 0 0 0 ${xC},${yr} L${x0},${yr} Z`,
    wall: `M${x0},${y0} L${x1},${y0} L${x1},${y1} L${X},${y1} L${X},${yA} A${rf} ${rf} 0 0 0 ${xA},${Y} L${x0},${Y} Z`,
  };
}
/** The path of the cutter centre from beyond the left edge to the path length s, for the mask that hides the cut stock. */
const chSweep = (R: number, s: number) => {
  const px = CHAT.corner.px;
  const rho = R - 1;
  const La = (rho * Math.PI) / 2;
  const y = r2(chPY(-1));
  if (s <= 0) return `M-20,${y} L${r2(chPX(-R + s))},${y}`;
  if (rho <= 0) return `M-20,${y} L${r2(chPX(-1))},${y} L${r2(chPX(-1))},${r2(chPY(-1 - s))}`;
  const q = Math.min(s, La);
  const t = Math.PI / 2 - q / rho;
  let d = `M-20,${y} L${r2(chPX(-R))},${y} A${r2(px * rho)} ${r2(px * rho)} 0 0 1 ${r2(chPX(-R + rho * Math.cos(t)))},${r2(chPY(-R + rho * Math.sin(t)))}`;
  if (s > La) d += ` L${r2(chPX(-1))},${r2(chPY(-R - (s - La)))}`;
  return d;
};
const CH_TEXT = ["Each tooth cuts the last tooth's wave", 'Below the limit it dies; above, it grows', 'A longer tool is a softer spring', 'The drawing sets the tool'];
const chF2 = (v: number) => v.toFixed(2);
const chN0 = (v: number) => Math.round(v).toLocaleString('en-US');

export function chatter(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const runs = chRuns();
  const st: State = { stat: { text: CH_TEXT[k] } };
  let run = 0;
  let q = 0;
  let stripO = 1;
  let chartO = 1;
  let rd = '';
  let n07 = 0; // the points of each run on the chart
  let n14 = 0;
  if (k === 0) {
    q = u < 0.49 ? seg(u, 0.06, 0.46) : 1 + seg(u, 0.52, 0.92);
    n07 = Math.floor(q);
  } else if (k === 1) {
    if (u < 0.46) {
      q = 2 + 14 * seg(u, 0, 0.42);
      stripO = 1 - ease(seg(u, 0.43, 0.46));
      n07 = Math.floor(q);
    } else {
      run = 1;
      q = 16 * seg(u, 0.5, 0.96);
      stripO = ease(seg(u, 0.46, 0.5));
      n07 = 16;
      n14 = Math.floor(q);
    }
  } else {
    // steps 3 and 4: the strip stays at the end of step 2, hidden
    run = 1;
    q = 16;
    n07 = 16;
    n14 = 16;
    stripO = k === 2 ? 1 - ease(seg(u, 0, 0.06)) : 0;
    chartO = stripO;
  }
  const R = runs[run];
  const F = chFrame(R, q);
  const parked = q >= 1 && Math.abs(q - Math.round(q)) < 1e-6;
  // the readouts of steps 1 and 2: the summary of a pass shows only after the tooth has finished it
  if (k === 0) {
    const P = runs[0].per;
    if (u < 0.06) rd = 'one tooth pass, unrolled · one tool mode · 0.7 × the limit';
    else if (u < 0.46) rd = 'pass 1 cuts a flat face · a knock starts the vibration';
    else if (u < 0.52) rd = `pass 1 · chip ${chF2(P[0].hlo)} to ${chF2(P[0].hhi)} × feed · wave left ${chF2(P[0].pp)}`;
    else if (u < 0.92) rd = 'pass 2 cuts the wave that pass 1 left';
    else rd = `pass 2 · chip ${chF2(P[1].hlo)} to ${chF2(P[1].hhi)} × feed · wave left ${chF2(P[1].pp)}`;
  } else if (k === 1) {
    const done = Math.floor(q + 1e-9);
    if (u < 0.46) {
      const P = runs[0].per;
      if (u < 0.42) rd = `0.7 × limit · pass ${done} left ${chF2(P[done - 1].pp)} · × ${chF2(chRatio(runs[0], 2, 16))} a pass from pass 2`;
      else rd = `0.7 × limit · pass 16 left ${chF2(P[15].pp)}: ${Math.round((100 * P[15].pp) / P[0].pp)}% of pass 1`;
    } else if (u < 0.5) rd = 'twice the depth: 1.4 × the limit · same tool, same knock';
    else if (u < 0.96) {
      const last = done >= 1 ? R.per[done - 1] : null;
      if (!last) rd = '1.4 × limit · pass 1 cuts a flat face';
      else if (last.out > 0) rd = `1.4 × limit · pass ${done} left ${chF2(last.pp)} · out of the cut about ${chOut(last.out)}%`;
      else if (done <= 2) rd = `1.4 × limit · pass ${done} left ${chF2(last.pp)} · the knock dies away first`;
      else rd = `1.4 × limit · pass ${done} left ${chF2(last.pp)} · × ${chF2(chRatio(R, 2, 10))} a pass from pass 2`;
    } else rd = `1.4 × limit · pass 16 left ${chF2(R.per[15].pp)}: ${(R.per[15].pp / R.per[0].pp).toFixed(1)} × pass 1 · out about ${chOut(R.per[15].out)}%`;
  }
  st.stripG = { opacity: r2(stripO) };
  st.chWork = { points: F.work };
  st.chOld = { points: F.old, opacity: r2(F.fade) };
  st.chCut = { points: F.cut };
  st.chChip = { points: F.chip, opacity: r2(F.fade) };
  // the tooth shows again at each rest of step 1, and holds until the next tooth has faded in
  let tO = F.toolO;
  if (k === 0 && u >= 0.46) tO = u < 0.52 ? ease(seg(u, 0.47, 0.51)) : u < 0.92 ? (q - 1 < CHAT.lead / 2 ? 1 : F.toolO) : ease(seg(u, 0.93, 0.97));
  if (k === 1 && u < 0.46 && q - 2 < CHAT.lead / 2) tO = 1;
  st.chTool = { opacity: r2(tO) };
  st.chTooth = { transform: `translate(${r2(F.tx)},${r2(F.ty)})`, fill: F.out ? 'var(--rd-hot)' : 'var(--rd-ink)' };
  st.chBody = { x: r2(F.tx - 29) };
  st.sprT = { transform: `translate(${r2(F.tx - 27)} 0)` };
  st.chSpr = { d: F.spring };
  // the cutting force on the tooth, in proportion to the chip
  const fl = Math.min(48, 18 * F.h);
  const ax = r2(F.tx + 10);
  const ay0 = r2(F.ty - 4);
  const ay1 = r2(F.ty - 4 - fl);
  st.chF = { d: fl > 3 ? `M${ax},${ay0} L${ax},${ay1} M${r2(ax - 3)},${r2(ay1 + 5)} L${ax},${ay1} L${r2(ax + 3)},${r2(ay1 + 5)}` : '' };
  st.chLab = { opacity: r2(k === 0 ? ease(seg(u, 0.52, 0.6)) : k === 1 ? 1 - ease(seg(u, 0, 0.05)) : 0) };
  st.chPass = {
    text: parked
      ? `pass ${Math.round(q)} of ${CHAT.passes} done · depth ${R.rho} × the limit`
      : `pass ${F.j + 1} of ${CHAT.passes} · depth ${R.rho} × the limit`,
  };
  st.chartG = { opacity: r2(chartO) };
  const firstOut = runs[1].per.findIndex((qq) => qq.out > 0) + 1;
  const pts = (r: ChRun, a: number, b: number) => r.per.slice(a - 1, b).map((qq, i) => `${r2(chCx(a + i))},${r2(chCy(qq.pp))}`).join(' ');
  st.c07 = { points: n07 >= 1 ? pts(runs[0], 1, n07) : '' };
  st.c14 = { points: n14 >= 1 ? pts(runs[1], 1, Math.min(n14, firstOut - 1)) : '' };
  st.c14o = { points: n14 >= firstOut ? pts(runs[1], firstOut - 1, n14) : '' };
  // a dot at each point; hollow where the tooth leaves the cut for part of the pass
  const dots = (r: ChRun, a: number, b: number) => r.per.slice(a - 1, b).map((qq, i) => `M${r2(chCx(a + i) - 3)},${r2(chCy(qq.pp))} a3,3 0 1,0 6,0 a3,3 0 1,0 -6,0`).join(' ');
  st.dot07 = { d: n07 >= 1 ? dots(runs[0], 1, n07) : '' };
  st.dot14 = { d: n14 >= 1 ? dots(runs[1], 1, Math.min(n14, firstOut - 1)) : '' };
  st.dot14o = { d: n14 >= firstOut ? dots(runs[1], firstOut, n14) : '' };
  st.outM = { opacity: n14 >= firstOut ? 1 : 0 };
  st.l07 = { opacity: r2(k === 1 ? ease(seg(u, 0.42, 0.46)) : k > 1 ? 1 : 0) };
  st.l14 = { opacity: r2(k === 1 ? ease(seg(u, 0.79, 0.83)) : k > 1 ? 1 : 0) };
  // step 3: the stick-out grows, and the published depths
  const Z = CHAT.sz;
  const T = CHAT.tool;
  let L = Z.L[0];
  let b1 = 0;
  let b2 = 0;
  let cost = 0;
  let spdl = 0;
  let toolO = 0;
  if (k === 2) {
    toolO = ease(seg(u, 0.06, 0.16));
    L = lerp(Z.L[0], Z.L[1], ease(seg(u, 0.34, 0.5)));
    b1 = ease(seg(u, 0.24, 0.32));
    b2 = ease(seg(u, 0.5, 0.56));
    cost = ease(seg(u, 0.62, 0.68));
    spdl = ease(seg(u, 0.8, 0.86));
    if (u < 0.24) rd = 'limit ∝ stiffness × damping · tool alone: k ∝ D⁴/L³';
    else if (u < 0.34) rd = `${Z.D} mm carbide, slot in 6061-T6 · ${Z.L[0]} mm: ${Z.a[0]} mm at ${chN0(Z.n[0])} rpm`;
    else if (u < 0.5) rd = `stick-out ${L.toFixed(1)} mm`;
    else if (u < 0.62) {
      rd = `${Z.L[1].toFixed(0)} mm: ${Z.a[1]} mm at ${chN0(Z.n[1])} rpm · +${Math.round(100 * (Z.L[1] / Z.L[0] - 1))}% length, −${Math.round(100 * (1 - Z.a[1] / Z.a[0]))}% depth`;
    } else if (u < 0.8) rd = `same metal: ${Z.a[0]} ÷ ${Z.a[1]} = ${chF2(Z.a[0] / Z.a[1])} × the layers (computed here)`;
    else rd = `their ${chN0(Z.top)} rpm spindle: predicted best stick-out near ${Z.best} mm`;
  } else if (k === 3) {
    L = Z.L[1];
    b1 = 1;
    b2 = 1;
    cost = 1;
    spdl = 1;
    toolO = 1 - ease(seg(u, 0, 0.04));
  }
  const face = T.tip - T.px * L;
  const face0 = T.tip - T.px * Z.L[0];
  st.toolG = { opacity: r2(toolO) };
  st.szG = { opacity: r2(toolO) };
  st.holder = { transform: `translate(0,${r2(face - face0)})` };
  st.tool = { y: r2(face), height: r2(T.tip - face) };
  // the bent shape of the tool alone under a load at the tip (schematic): w = δ(3ξ² − ξ³)/2, with δ ∝ L³
  const dl = 6 * (L / Z.L[0]) ** 3;
  const hw = (T.px * Z.D) / 2;
  const lft: string[] = [];
  const rgt: string[] = [];
  for (let i = 0; i <= 8; i++) {
    const xi = i / 8;
    const y = face + (T.tip - face) * xi;
    const w = (dl * (3 * xi * xi - xi ** 3)) / 2;
    lft.push(`${r2(T.x - hw + w)},${r2(y)}`);
    rgt.unshift(`${r2(T.x + hw + w)},${r2(y)}`);
  }
  st.bend = { d: `M${lft.join(' L')} L${rgt.join(' L')} Z` };
  st.dimL = { d: `M256,${r2(face)} L268,${r2(face)} M262,${r2(face)} L262,${T.tip} M256,${T.tip} L268,${T.tip}` };
  st.dimT = { y: r2((face + T.tip) / 2 + 4), text: `stick-out ${L.toFixed(1)} mm` };
  const Bc = CHAT.bars;
  st.bar1 = { y: r2(Bc.y0 - Bc.px * Z.a[0] * b1), height: r2(Bc.px * Z.a[0] * b1) };
  st.bar2 = { y: r2(Bc.y0 - Bc.px * Z.a[1] * b2), height: r2(Bc.px * Z.a[1] * b2) };
  st.bl1 = { opacity: r2(b1) };
  st.bl2 = { opacity: r2(b2) };
  st.cost = { opacity: r2(cost) };
  st.spdl = { opacity: r2(spdl) };
  // step 4: the corner, plan view; the cutter goes along the wall into the R5 corner, then the radius changes
  const [R0, R1, R2] = CHAT.cut.Rr;
  let Rr = R0;
  let sPos = -2.6;
  let cornO = 0;
  let levO = 0;
  const lv = [0, 0, 0];
  if (k === 3) {
    cornO = ease(seg(u, 0.04, 0.12));
    Rr = u < 0.35 ? lerp(R0, R1, ease(seg(u, 0.3, 0.32))) : lerp(R1, R2, ease(seg(u, 0.38, 0.4)));
    sPos = u < 0.4 ? lerp(-2.6, 0, ease(seg(u, 0.08, 0.26))) : lerp(0, ((R2 - 1) * Math.PI) / 4, ease(seg(u, 0.4, 0.5)));
    levO = ease(seg(u, 0.5, 0.55));
    for (let i = 0; i < 3; i++) lv[i] = ease(seg(u, 0.55 + 0.13 * i, 0.61 + 0.13 * i));
  }
  const A = chArc(Rr, sPos);
  const G = chCorner(Rr);
  const px = CHAT.corner.px;
  const ccx = chPX(A.cx);
  const ccy = chPY(A.cy);
  st.cornG = { opacity: r2(cornO) };
  st.cWall = { d: G.wall };
  st.fFinal = { d: G.fin };
  st.fRough = { d: G.rough };
  st.band = { d: G.band };
  st.sweep = { d: chSweep(Rr, sPos) };
  st.cutter = { cx: r2(ccx), cy: r2(ccy) };
  st.cutC = { transform: `translate(${r2(ccx)},${r2(ccy)})` };
  const pt = (t: number) => `${r2(ccx + px * Math.cos(t))},${r2(ccy - px * Math.sin(t))}`;
  st.arcE = { d: A.deg > 0 ? `M${pt(A.t0)} A${px} ${px} 0 ${A.t1 - A.t0 > Math.PI ? 1 : 0} 0 ${pt(A.t1)}` : '' };
  const tm = (A.t0 + A.t1) / 2;
  st.arcT = { x: r2(ccx + 44 * Math.cos(tm)), y: r2(ccy - 44 * Math.sin(tm) + 4), text: `${Math.round(A.deg)}°` };
  st.lev = { opacity: r2(levO) };
  lv.forEach((v, i) => (st[`lv${i}`] = { opacity: r2(v) }));
  if (k === 3) {
    const a = Math.round(A.deg);
    const wall = Math.round(chWallDeg());
    const rad = ((CHAT.cut.D / 2) * Rr).toFixed(1);
    if (u < 0.08) rd = `finishing: ${CHAT.cut.D} mm cutter, ${(CHAT.cut.ae * CHAT.cut.D) / 2} mm of stock (for illustration only)`;
    else if (u < 0.26 && sPos < -1.2) rd = `on the wall: ${a}° of the cutter cuts`;
    else if (u < 0.26) rd = `into the R5 corner: ${a}° of the cutter cuts · on the wall ${wall}°`;
    else if (u < 0.3) rd = `R5 corner: ${a}° of the cutter cuts · on the wall ${wall}°`;
    else if (u < 0.32 || (u >= 0.38 && u < 0.4)) rd = `R${rad}: ${a}° of the cutter cuts`;
    else if (u < 0.38) rd = `R${rad}: ${a}° cuts · the cutter moves on an arc, no stop`;
    else if (u < 0.55) rd = `R${rad}, finishing cutter ⌀ ≤ 1.5 R: ${a}° cuts · under half of R5`;
    else rd = 'size the common radius for the deepest pocket';
  }
  st.rd = { text: rd };
  return st;
}

// ---------------------------------------------------------------------------------------------------------------------
// 89. A smaller first increment makes the early temperatures worse: second-order elements in a transient thermal run
//     (verify/fea-and-test)
// ---------------------------------------------------------------------------------------------------------------------
// One-dimensional conduction through the 8.9 mm aramid-filled EPDM wall of the insulation worked example, 20 °C at the
// start, the face held at 1200 °C from the end of the first increment, the bondline adiabatic. Constant properties: no
// char, no erosion, no pyrolysis (for this example only). Galerkin finite elements with backward Euler, which Abaqus
// uses for its pure conduction elements: 3-node elements with the consistent capacity matrix, or 2-node elements with
// the capacity lumped at the nodes. The matrices are symmetric bands (half-width 2 or 1), solved by a band Cholesky factor.
// The exact solution is the erfc series with images for the adiabatic back face. The guidelines: Abaqus, Analysis
// User's Guide, "Uncoupled heat transfer analysis": Δt > ρcΔl²/(6k); ANSYS, Thermal Analysis Guide 3.4: Δ²/(4α).
// Nothing here is a material allowable or a programme value.
export const TSTEP = {
  ms: [9000, 13000, 12000, 12000],
  // "EPDM insulation (aramid filled)" of src/data/materials.json: k, density × 1000 and cp (tested)
  k: 0.25,
  rho: 1100,
  cp: 2000,
  L: 8.9e-3, // the wall (m): item 6 of the insulation worked example
  T0: 20,
  TF: 1200,
  nel: 9, // the coarse mesh: 9 elements of 0.989 mm
  fine: 89, // the fine mesh: 89 elements of 0.1 mm
  dtA: 1.45, // the first run: an increment just above the Abaqus guideline (s)
  dtB: 0.01, // the second run (s)
  nB: 2000, // increments of the second run: 20 s
  n15: 15, // the stop at 0.15 s
  nC: 100, // increments in step 4: 1 s
  sweep: { lo: 0.002, hi: 3, n: 96, tRun: 3 }, // step 3: the increments tried, and the length of each run (s)
  ch: { x0: 64, x1: 524, yTop: 56, yBot: 276, tHi: 1200, tLo: -200 },
  rc: { x0: 624, dec: 61, y20: 110, sy: 0.6, yTop: 84, yBot: 276 },
};
export const stpAlpha = () => TSTEP.k / (TSTEP.rho * TSTEP.cp);
/** The Abaqus guideline for second-order elements: the smallest increment (s) for an element of side dl (m). */
export const stpGuide = (dl: number) => (TSTEP.rho * TSTEP.cp * dl * dl) / (6 * TSTEP.k);
/** The ANSYS minimum time step ITS = Δ²/(4α) (s) for a conducting length dl (m). */
export const stpIts = (dl: number) => (dl * dl) / (4 * stpAlpha());
function stpErfc(x: number): number {
  if (x < 0) return 2 - stpErfc(-x);
  if (x < 2) {
    let term = x;
    let sum = x;
    for (let n = 1; n < 200; n++) {
      term *= (-x * x) / n;
      const add = term / (2 * n + 1);
      sum += add;
      if (Math.abs(add) < 1e-17 * Math.abs(sum)) break;
    }
    return 1 - (2 / Math.sqrt(Math.PI)) * sum;
  }
  let f = 0;
  for (let n = 120; n >= 1; n--) f = n / 2 / (x + f);
  return Math.exp(-x * x) / Math.sqrt(Math.PI) / (x + f);
}
/** The exact temperature (°C) at the depth x (m) and the time t (s). */
export function stpExact(x: number, t: number): number {
  const { L, T0, TF } = TSTEP;
  if (t <= 0) return x <= 0 ? TF : T0;
  const s = 2 * Math.sqrt(stpAlpha() * t);
  let th = 0;
  for (let n = 0; n < 40; n++) {
    const a = stpErfc((2 * n * L + x) / s);
    const b = stpErfc((2 * (n + 1) * L - x) / s);
    th += (n % 2 === 0 ? 1 : -1) * (a + b);
    if (a + b < 1e-18) break;
  }
  return T0 + (TF - T0) * th;
}
type StpSys = { n: number; bw: number; h: number; K: Float64Array[]; C: Float64Array[] };
/** The conductivity and capacity matrices as symmetric bands: M[d][i] is the entry (i, i + d). */
function stpSys(nel: number, order: 1 | 2): StpSys {
  const { k, rho, cp, L } = TSTEP;
  const n = order * nel + 1;
  const h = L / nel;
  const band = () => [new Float64Array(n), new Float64Array(n), new Float64Array(n)];
  const K = band();
  const C = band();
  const rc = rho * cp * h;
  for (let e = 0; e < nel; e++) {
    const i = order * e;
    if (order === 2) {
      const ke = [[7, -8, 1], [-8, 16, -8], [1, -8, 7]];
      const ce = [[4, 2, -1], [2, 16, 2], [-1, 2, 4]]; // the consistent capacity matrix
      for (let a = 0; a < 3; a++) for (let b = a; b < 3; b++) {
        K[b - a][i + a] += (ke[a][b] * k) / (3 * h);
        C[b - a][i + a] += (ce[a][b] * rc) / 30;
      }
    } else {
      K[0][i] += k / h;
      K[0][i + 1] += k / h;
      K[1][i] -= k / h;
      C[0][i] += rc / 2; // the capacity lumped at the nodes
      C[0][i + 1] += rc / 2;
    }
  }
  return { n, bw: order, h, K, C };
}
const stpAt = (M: Float64Array[], i: number, j: number) => (Math.abs(i - j) > 2 ? 0 : M[Math.abs(i - j)][Math.min(i, j)]);
/** One backward Euler increment dt: returns the function that takes the nodal temperatures to the next increment. */
function stpStepper(S: StpSys, dt: number) {
  const { n, bw, K, C } = S;
  const m = n - 1; // the face node 0 is prescribed
  const l = [new Float64Array(m), new Float64Array(m), new Float64Array(m)]; // the Cholesky factor: l[d][j] = L(j + d, j)
  for (let j = 0; j < m; j++) {
    let s = stpAt(K, j + 1, j + 1) + stpAt(C, j + 1, j + 1) / dt;
    for (let d = 1; d <= bw && j - d >= 0; d++) s -= l[d][j - d] ** 2;
    l[0][j] = Math.sqrt(s);
    for (let d = 1; d <= bw && j + d < m; d++) {
      let t = stpAt(K, j + d + 1, j + 1) + stpAt(C, j + d + 1, j + 1) / dt;
      for (let q = Math.max(0, j + d - bw); q < j; q++) t -= l[j + d - q][q] * l[j - q][q];
      l[d][j] = t / l[0][j];
    }
  }
  const TF = TSTEP.TF;
  return (T: Float64Array) => {
    const y = new Float64Array(m);
    for (let i = 0; i < m; i++) {
      const p = i + 1;
      let b = -(stpAt(K, p, 0) + stpAt(C, p, 0) / dt) * TF;
      for (let j = Math.max(0, p - bw); j <= Math.min(n - 1, p + bw); j++) b += (stpAt(C, p, j) / dt) * T[j];
      for (let d = 1; d <= bw && i - d >= 0; d++) b -= l[d][i - d] * y[i - d];
      y[i] = b / l[0][i];
    }
    const out = new Float64Array(n);
    out[0] = TF;
    for (let i = m - 1; i >= 0; i--) {
      let v = y[i];
      for (let d = 1; d <= bw && i + d < m; d++) v -= l[d][i] * out[i + d + 1];
      out[i + 1] = v / l[0][i];
    }
    return out;
  };
}
const stpSysMemo = new Map<string, StpSys>();
const stpSysOf = (nel: number, order: 1 | 2) => {
  const key = `${nel}|${order}`;
  if (!stpSysMemo.has(key)) stpSysMemo.set(key, stpSys(nel, order));
  return stpSysMemo.get(key)!;
};
const stpHistMemo = new Map<string, Float64Array[]>();
/** The nodal temperatures after each of the first n increments of dt. Entry 0 is the start (all at T0). */
export function stpHist(nel: number, order: 1 | 2, dt: number, n: number): Float64Array[] {
  const key = `${nel}|${order}|${dt}`;
  let H = stpHistMemo.get(key);
  if (!H) {
    H = [new Float64Array(order * nel + 1).fill(TSTEP.T0)];
    stpHistMemo.set(key, H);
  }
  if (H.length <= n) {
    const step = stpStepper(stpSysOf(nel, order), dt);
    while (H.length <= n) H.push(step(H[H.length - 1]));
  }
  return H;
}
/** The lowest and the highest free node of a profile, and the node of the lowest. */
export function stpLowOf(T: Float64Array) {
  let lo = Infinity;
  let hi = -Infinity;
  let at = 1;
  for (let i = 1; i < T.length; i++) {
    if (T[i] < lo) {
      lo = T[i];
      at = i;
    }
    if (T[i] > hi) hi = T[i];
  }
  return { lo, hi, at };
}
const stpLowMemo = new Map<number, number>();
/** The lowest node temperature in a run of the coarse second-order mesh with the fixed increment dt: at least 3 s and 3 increments. */
export function stpLowest(dt: number): number {
  let v = stpLowMemo.get(dt);
  if (v === undefined) {
    const { nel, T0, sweep } = TSTEP;
    const step = stpStepper(stpSysOf(nel, 2), dt);
    let T = new Float64Array(2 * nel + 1).fill(T0);
    v = Infinity;
    const n = Math.max(3, Math.round(sweep.tRun / dt));
    for (let i = 0; i < n; i++) {
      T = step(T);
      v = Math.min(v, stpLowOf(T).lo);
    }
    stpLowMemo.set(dt, v);
  }
  return v;
}
/** The lowest temperature of the quadratic field of the first second-order element between its nodes (2001 points). */
export function stpFieldMin(T: Float64Array): number {
  let m = Infinity;
  for (let i = 0; i <= 2000; i++) {
    const x = i / 2000;
    m = Math.min(m, T[0] * (1 - x) * (1 - 2 * x) + T[1] * 4 * x * (1 - x) + T[2] * x * (2 * x - 1));
  }
  return m;
}
let stpStopMemo = 0;
/** The smallest fixed increment (s) of the coarse mesh with no node more than 0.01 K below the start. */
export function stpStop(): number {
  if (!stpStopMemo) {
    let lo = 0.2;
    let hi = 1;
    for (let i = 0; i < 30; i++) {
      const mid = Math.sqrt(lo * hi);
      if (stpLowest(mid) < TSTEP.T0 - 0.01) lo = mid;
      else hi = mid;
    }
    stpStopMemo = Math.ceil(hi * 1e4) / 1e4; // rounded up: the shown value meets the rule
  }
  return stpStopMemo;
}
let stpGridMemo: number[] | null = null;
/** The increments of the sweep in step 3: log-spaced, with the stop value added. */
export function stpGrid(): number[] {
  if (!stpGridMemo) {
    const { lo, hi, n } = TSTEP.sweep;
    const g = Array.from({ length: n + 1 }, (_, i) => (i === n ? hi : lo * (hi / lo) ** (i / n)));
    g.push(stpStop());
    stpGridMemo = g.sort((a, b) => a - b);
  }
  return stpGridMemo;
}
/** The worst node error (K, with its sign) of a profile against the exact solution at the time t. */
export function stpErr(T: Float64Array, t: number): number {
  let e = 0;
  const dx = TSTEP.L / (T.length - 1);
  for (let i = 1; i < T.length; i++) {
    const d = T[i] - stpExact(i * dx, t);
    if (Math.abs(d) > Math.abs(e)) e = d;
  }
  return e;
}
/** Run B after the first node has recovered: the lowest node, its time (s) and its depth (m). */
export function stpDip2() {
  const { nel, dtB, nB, L } = TSTEP;
  const B = stpHist(nel, 2, dtB, nB);
  const i0 = B.findIndex((T, i) => i > 0 && stpLowOf(T).at !== 1);
  let best = { lo: Infinity, t: 0, x: 0 };
  for (let i = i0; i <= nB; i++) {
    const q = stpLowOf(B[i]);
    if (q.lo < best.lo) best = { lo: q.lo, t: i * dtB, x: (q.at * L) / (2 * nel) };
  }
  return best;
}
// the drawing
export const stpX = (xm: number) => TSTEP.ch.x0 + ((TSTEP.ch.x1 - TSTEP.ch.x0) * xm) / TSTEP.L;
export const stpY = (T: number) => {
  const c = TSTEP.ch;
  const v = Math.min(c.tHi, Math.max(c.tLo, T));
  return c.yTop + ((c.yBot - c.yTop) * (c.tHi - v)) / (c.tHi - c.tLo);
};
export const stpRX = (dt: number) => TSTEP.rc.x0 + TSTEP.rc.dec * (Math.log10(dt) + 3);
export const stpRY = (T: number) => TSTEP.rc.y20 + (TSTEP.T0 - T) * TSTEP.rc.sy;
/** A temperature with one decimal and a real minus sign; never "−0.0". */
export const stpDeg = (T: number) => (Math.round(T * 10) / 10 + 0).toFixed(1).replace('-', '−');
/** A time or an increment: 3 decimals below 0.01 s, 2 below 10 s, none above. */
export const stpSec = (t: number) => (t < 0.00995 ? t.toFixed(3) : t < 9.995 ? t.toFixed(2) : t.toFixed(0));
const stpPath = (pts: [number, number][]) => 'M' + pts.map(([x, y]) => `${r2(x)},${r2(y)}`).join(' L');
/** The exact curve at the time t: 81 points, closer together near the heated face. */
function stpExactPath(t: number): string {
  const pts: [number, number][] = [];
  for (let i = 0; i <= 80; i++) {
    const x = TSTEP.L * (i / 80) ** 2;
    pts.push([stpX(x), stpY(i === 0 ? TSTEP.TF : stpExact(x, t))]);
  }
  return stpPath(pts);
}
/** Straight lines that join the nodes of a profile. */
function stpNodePath(T: Float64Array): string {
  const dx = TSTEP.L / (T.length - 1);
  return stpPath(Array.from(T, (v, i): [number, number] => [stpX(i * dx), stpY(v)]));
}
/** The nodes as one path: circles of radius r, or squares of half-side r. */
function stpDots(T: Float64Array, r: number, square = false): string {
  const dx = TSTEP.L / (T.length - 1);
  let d = '';
  for (let i = 0; i < T.length; i++) {
    const x = r2(stpX(i * dx));
    const y = r2(stpY(T[i]));
    d += square ? `M${r2(x - r)},${r2(y - r)}h${2 * r}v${2 * r}h${-2 * r}Z` : `M${r2(x - r)},${y}a${r},${r} 0 1,0 ${2 * r},0a${r},${r} 0 1,0 ${-2 * r},0Z`;
  }
  return d;
}
export const STP_STAT = ['A first increment of 1.45 s', 'Cut the increment to 0.01 s', 'The lowest node against the increment', 'Refine the mesh, check every increment'];

export function tstep(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 0;
  const { nel, fine, dtA, dtB, nB, n15, nC, T0, L } = TSTEP;
  const h = L / nel;
  const B = stpHist(nel, 2, dtB, nB);
  const A1 = stpHist(nel, 2, dtA, 1)[1];
  const grid = stpGrid();
  const iStop = grid.indexOf(stpStop());
  // the view of the left chart: the exact time, the coarse profile, its opacity and the label under the legend
  let tEx = 0;
  let prof = A1;
  let plotO = 1; // the exact curve and the time label
  let feO = 0; // the coarse nodes
  let tT = '';
  let aL = 0;
  let bL = 0;
  let band = 0;
  let fineO = 0;
  let lumO = 0;
  let nNow = 1; // the increment shown in step 4
  let rcO = 0; // the right chart
  let rp1 = 0;
  let rp2 = 0;
  let rdotO = 0;
  let gi = 0; // the grid index of the moving dot
  let rT = '';
  let rTO = 0;
  let g39 = 0;
  let gAb = 0;
  let gAn = 0;
  let tabO = 0;
  const tr = [0, 0, 0];
  let chk = 0;
  let tE = 0;
  let rd = '';
  const run = (dt: number, n: number) => `increment ${stpSec(dt)} s · t = ${stpSec(n * dt)} s`;
  const lowLine = (T: Float64Array, t: number) => `t = ${stpSec(t)} s · lowest node ${stpDeg(stpLowOf(T).lo)} °C`;
  if (k === 0) {
    const e = seg(u, 0.12, 0.5);
    tEx = dtA * e;
    feO = ease(seg(u, 0.5, 0.58));
    aL = ease(seg(u, 0.62, 0.7));
    rcO = ease(seg(u, 0.62, 0.7));
    rp1 = ease(seg(u, 0.7, 0.78));
    rTO = rp1;
    rT = `${stpSec(dtA)} s: lowest ${stpDeg(stpLowest(dtA))} °C`;
    tT = u < 0.5 ? `t = ${stpSec(tEx)} s` : run(dtA, 1);
    if (u < 0.12) rd = `EPDM wall ${(L * 1e3).toFixed(1)} mm at ${T0} °C · the face goes to ${TSTEP.TF} °C`;
    else if (u < 0.5) rd = `the exact solution at ${stpSec(tEx)} s`;
    else if (u < 0.62) rd = `${nel} second-order elements · a first increment of ${stpSec(dtA)} s`;
    else rd = `${(h * 500).toFixed(2)} mm node ${A1[1].toFixed(0)} °C, exact ${stpExact(h / 2, dtA).toFixed(0)} °C · no node below ${T0} °C`;
  } else if (k === 1) {
    rcO = 1;
    rp1 = 1;
    band = ease(seg(u, 0.11, 0.16));
    const swap = u >= 0.05;
    // the coarse nodes of run A go out, the 1.45 s curve fades out and the 0.01 s curve fades in, the nodes of run B come in
    feO = u < 0.05 ? 1 - ease(seg(u, 0, 0.05)) : ease(seg(u, 0.11, 0.16));
    aL = 1 - ease(seg(u, 0, 0.05));
    let n = 1;
    if (u >= 0.4 && u < 0.68) n = Math.round(lerp(1, n15, seg(u, 0.4, 0.56)));
    else if (u >= 0.68) n = Math.round(Math.exp(lerp(Math.log(n15), Math.log(nB), seg(u, 0.68, 0.86))));
    if (swap) prof = B[n];
    plotO = u < 0.05 ? 1 : u < 0.08 ? 1 - ease(seg(u, 0.05, 0.08)) : ease(seg(u, 0.08, 0.11));
    tEx = u < 0.08 ? dtA : n * dtB;
    tT = u < 0.08 ? run(dtA, 1) : run(dtB, n);
    bL = ease(seg(u, 0.16, 0.2)) * (1 - ease(seg(u, 0.36, 0.4)));
    rp2 = ease(seg(u, 0.16, 0.22));
    rTO = u < 0.13 ? 1 - ease(seg(u, 0.1, 0.13)) : ease(seg(u, 0.16, 0.2));
    rT = u < 0.13 ? `${stpSec(dtA)} s: lowest ${stpDeg(stpLowest(dtA))} °C` : `${stpSec(dtB)} s: lowest ${stpDeg(stpLowest(dtB))} °C`;
    const below0 = B.slice(1).filter((T) => stpLowOf(T).lo < 0).length;
    if (u < 0.11) rd = `the same mesh, with a first increment of ${stpSec(dtB)} s`;
    else if (u < 0.4) rd = `after ${stpSec(dtB)} s: ${(h * 500).toFixed(2)} mm node ${stpDeg(B[1][1])} °C, next ${stpDeg(B[1][2])} °C · exact ${stpDeg(stpExact(h / 2, dtB))} °C`;
    else if (u < 0.56) rd = lowLine(B[n], n * dtB);
    else if (u < 0.68) rd = `t = ${stpSec(n15 * dtB)} s: lowest node ${stpDeg(stpLowOf(B[n15]).lo)} °C · ${below0} increments below 0 °C`;
    else if (u < 0.86) rd = lowLine(B[n], n * dtB);
    else rd = `t = ${stpSec(nB * dtB)} s: worst node error ${Math.abs(stpErr(B[nB], nB * dtB)).toFixed(1)} K · bondline ${B[nB][2 * nel].toFixed(2)} °C, exact ${stpExact(L, nB * dtB).toFixed(2)} °C`;
  } else if (k === 2) {
    rcO = 1;
    rp1 = 1;
    rp2 = 1;
    band = 1;
    const swap = u >= 0.05;
    plotO = swap ? ease(seg(u, 0.05, 0.1)) : 1 - ease(seg(u, 0, 0.05));
    feO = plotO;
    rTO = plotO;
    rdotO = swap ? ease(seg(u, 0.05, 0.1)) : 0;
    if (u >= 0.2 && u < 0.74) gi = Math.round(lerp(0, iStop, seg(u, 0.2, 0.62)));
    else if (u >= 0.74) gi = Math.round(lerp(iStop, grid.length - 1, seg(u, 0.74, 0.86)));
    const dt = grid[gi];
    if (swap) {
      prof = stpHist(nel, 2, dt, 1)[1];
      tEx = dt;
      tT = `first increment of ${stpSec(dt)} s`;
      rT = `${stpSec(dt)} s: lowest ${stpDeg(stpLowest(dt))} °C`;
    } else {
      prof = B[nB];
      tEx = nB * dtB;
      tT = run(dtB, nB);
      rT = `${stpSec(dtB)} s: lowest ${stpDeg(stpLowest(dtB))} °C`;
    }
    g39 = ease(seg(u, 0.62, 0.68));
    gAb = ease(seg(u, 0.8, 0.84));
    gAn = ease(seg(u, 0.84, 0.88));
    if (u < 0.05) rd = `one run for each increment, from ${stpSec(grid[0])} to ${stpSec(grid[grid.length - 1])} s`;
    else if (u < 0.62 || (u >= 0.74 && u < 0.86)) rd = `increment ${stpSec(dt)} s: lowest node of the run ${stpDeg(stpLowest(dt))} °C`;
    else if (u < 0.74) rd = `from ${stpSec(stpStop())} s: no node below ${T0} °C · ${(stpStop() / stpGuide(h)).toFixed(2)} × the Abaqus guideline`;
    else rd = `guidelines for ${(h * 1e3).toFixed(2)} mm elements: Abaqus ${stpSec(stpGuide(h))} s · ANSYS ${stpSec(stpIts(h))} s`;
  } else {
    band = 1;
    rcO = 1 - ease(seg(u, 0, 0.06));
    rp1 = 1;
    rp2 = 1;
    rdotO = 1;
    gi = grid.length - 1;
    g39 = 1;
    gAb = 1;
    gAn = 1;
    rTO = 1;
    rT = `${stpSec(grid[gi])} s: lowest ${stpDeg(stpLowest(grid[gi]))} °C`;
    const swap = u >= 0.04;
    plotO = swap ? ease(seg(u, 0.04, 0.08)) : 1 - ease(seg(u, 0, 0.04));
    feO = plotO;
    nNow = Math.round(Math.exp(lerp(0, Math.log(nC), seg(u, 0.46, 0.7))));
    if (swap) {
      prof = B[nNow];
      tEx = nNow * dtB;
      tT = run(dtB, nNow);
    } else {
      prof = stpHist(nel, 2, grid[gi], 1)[1];
      tEx = grid[gi];
      tT = `first increment of ${stpSec(grid[gi])} s`;
    }
    tabO = ease(seg(u, 0.08, 0.14));
    tr[0] = tabO;
    fineO = ease(seg(u, 0.14, 0.2));
    tr[1] = fineO;
    lumO = ease(seg(u, 0.3, 0.36));
    tr[2] = lumO;
    chk = ease(seg(u, 0.84, 0.92));
    tE = ease(seg(u, 0.7, 0.76));
    const FH = stpHist(fine, 2, dtB, nC);
    const LH = stpHist(nel, 1, dtB, nC);
    const sg = (v: number) => (v > 0 ? '+' : '') + String(Math.round(v) + 0).replace('-', '−');
    if (u < 0.14) rd = `an increment of ${stpSec(dtB)} s again, on three meshes`;
    else if (u < 0.3) rd = `${(L / fine * 1e3).toFixed(1)} mm second-order elements: lowest node ${stpDeg(stpLowOf(FH[1]).lo)} °C`;
    else if (u < 0.46) rd = `${nel} first-order elements, lumped capacity: lowest node ${stpDeg(stpLowOf(LH[1]).lo)} °C`;
    else if (u < 0.7) rd = `t = ${stpSec(nNow * dtB)} s`;
    else if (u < 0.84) rd = `t = ${stpSec(nC * dtB)} s, worst node error: ${sg(stpErr(B[nC], nC * dtB))} K · ${sg(stpErr(FH[nC], nC * dtB))} K · ${sg(stpErr(LH[nC], nC * dtB))} K`;
    else rd = 'check each increment: no node below the start temperature';
  }
  const F = stpHist(fine, 2, dtB, nC)[nNow];
  const Lm = stpHist(nel, 1, dtB, nC)[nNow];
  const upTo = grid.slice(0, gi + 1);
  const o = (v: number) => ({ opacity: r2(v) });
  return {
    stat: { text: STP_STAT[k] },
    rd: { text: rd },
    exP: { d: stpExactPath(tEx), opacity: r2(plotO) },
    tT: { text: tT, opacity: r2(plotO) },
    feG: o(feO),
    feP: { d: stpNodePath(prof) },
    feD: { d: stpDots(prof, 3) },
    aL: o(aL),
    bL: o(bL),
    band: o(band),
    fineG: o(fineO),
    fineP: { d: stpNodePath(F) },
    lumG: o(lumO),
    lumP: { d: stpNodePath(Lm) },
    lumD: { d: stpDots(Lm, 2.6, true) },
    rcG: o(rcO),
    rp1: o(rp1),
    rp2: o(rp2),
    rdot: { cx: r2(stpRX(grid[gi])), cy: r2(stpRY(stpLowest(grid[gi]))), opacity: r2(rdotO) },
    rcurve: { d: k >= 2 && upTo.length > 1 ? stpPath(upTo.map((dt) => [stpRX(dt), stpRY(stpLowest(dt))])) : '', opacity: r2(rdotO) },
    rT: { text: rT, opacity: r2(rTO) },
    g39: o(g39),
    gAb: o(gAb),
    gAn: o(gAn),
    tabG: o(tabO),
    trA: o(tr[0]),
    trB: o(tr[1]),
    trC: o(tr[2]),
    chk: o(chk),
    tE: o(tE),
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// 90. Helium dissolves into a perfect O-ring and crosses it: a hood read at the fill passes, and hours later the ring
//     passes several times the allowable rate (seals/o-ring-design; leak-testing worked example item 4)
// ---------------------------------------------------------------------------------------------------------------------
// For this example only. The secondary O-ring of the aft closure (leak-testing worked example; the 300 mm case of the
// sealing-strategy example) is taken as AS568-379 (ID 278.77 mm, 5.33 mm, src/data/as568.json) in the 4.27 mm gland of
// the o-ring-design example: groove root 291.46 mm, stretch 4.55 %, section 5.213 mm, squeeze 18.1 %. The space
// between the seals holds pure helium at 700 kPa gauge (801.3 kPa abs). A 5 L hood with a 0.1 ppm resolution collects
// for 10 min. Steady permeation: Parker ORD 5700 3.12.1, L = 0.7·F·D·P·Q·(1 − S)² (D in inches, P in psi), with
// F = 12.7 × 10⁻⁸ std cm³·cm/(cm²·s·bar) for helium in the fluorocarbon V0747-75 at 25 °C (Table 3-24). Q is read
// from the drawing of Figure 3-11 at 18.1 % squeeze: 1.421 dry, 0.733 with DC11 grease. Parker gives ±50 % for
// helium and calls the formula a rough order of magnitude. The rise is the slab solution (Crank):
// J/J∞ = 1 + 2Σ(−1)ⁿ·exp(−n²π²Dt/L²), time lag L²/6D. Sturm et al. (JGR 109, D04309, 2004, p. 3, para. 10) fitted
// this solution to the helium flux through a Viton A O-ring (FKM 70 copolymer compound 51414, d ≈ 1.7 mm, an
// estimate, about 20 °C): K = 15.1 × 10⁻¹⁵ m²/(s·hPa), S = 2.3 × 10⁻⁵ /hPa. D = K/S = 6.57 × 10⁻¹⁰ m²/s is computed
// here (Sturm's eq. 9, K = DS); Sturm prints K and S, not D, and gives no uncertainty. The three curves use this D on
// paths of 0.8w, 0.9w and w. w = area of the section / gland depth (Parker); Brehm et al. (1986) found effective
// thicknesses 10 to 20 % below w. After a vent from steady state the outflow is J∞·(1 − rise) (superposition).
// The allowable, the hood and the pressure are copied from the LeakCalc worked example; the tests compare them.
const hlSturm = { K: 15.1e-15, S: 2.3e-5 }; // m²/(s·hPa) and 1/hPa: helium through a Viton A O-ring, Sturm et al. (2004)
const hlPg = 700; // kPa gauge of pure helium between the seals (LeakCalc example 'pg')
export const HELIUM = {
  ms: [8000, 10000, 9000, 9000],
  allow: 1e-5, // std cm³/s of helium: the leak-testing worked example (LeakCalc example 'allow')
  pg: hlPg,
  pHe: (hlPg * 1e3 + P_ATM) / 1e3, // kPa abs of pure helium
  ring: { id: 278.77, cs: 5.33 }, // AS568-379, as568.json
  gland: 4.27, // mm, o-ring-design worked example
  bore: 300, // mm
  F: 12.7e-8, // std cm³·cm/(cm²·s·bar), Parker Table 3-24
  Fname: 'V0747-75 at 25 °C', // the FKM compound and the temperature of F
  Qdry: 1.421, // Parker Figure 3-11 at 18.1 %, dry
  Qlub: 0.733, // the same, DC11 grease
  tol: 0.5, // Parker: ±50 % for helium
  butyl: 6.5e-8, // Parker Table 3-24, B0612-70 at 25 °C
  hood: { V: 5000, res: 0.1e-6, t: 600 }, // cm³, volume fraction, s (LeakCalc example hv, rc, ht)
  hold: 1800, // s: NASA-STD-7012A 5.2 f(1), hold before the accumulation reading, joints with elastomeric seals
  sturm: hlSturm,
  sturmD: 1.7, // mm: the ring thickness that Sturm et al. estimated
  cases: [
    { D: hlSturm.K / hlSturm.S, k: 0.8, name: 'short path', note: '0.8w' },
    { D: hlSturm.K / hlSturm.S, k: 0.9, name: 'central', note: '0.9w' },
    { D: hlSturm.K / hlSturm.S, k: 1.0, name: 'full width', note: 'w' },
  ],
  draw: { xc: 205, yc: 172, px: 30, n: 10 }, // the ring: its axis, px per mm, and the samples of the helium across it
  chart: { x0: 470, x1: 836, t0: 0.05, t1: 30, y0: 290, yTop: 90, q0: 0.01, sy: 60 }, // hours; × the allowable
};
/** Sturm's helium permeability in Parker's unit, std cm³·cm/(cm²·s·bar): m² → cm² is 1e4, per hPa → per bar is 1e3. */
export const hlSturmF = () => HELIUM.sturm.K * 1e4 * 1e3;
/** The ring in its gland: section after stretch (mm), squeeze, equal-area width w (mm), stretch. */
export const hlGeom = () => {
  const H = HELIUM;
  const root = H.bore - 2 * H.gland;
  const st = root / H.ring.id - 1;
  const d = H.ring.cs / Math.sqrt(1 + st);
  return { d, S: 1 - H.gland / d, w: (Math.PI * d * d) / 4 / H.gland, st, root };
};
/** Parker's steady estimate (std cm³/s): 0.7·F·D·P·Q·(1 − S)², D in inches, P in psi. */
export const hlSteady = (F = HELIUM.F, Q = HELIUM.Qdry, pKPa = HELIUM.pHe) => {
  const g = hlGeom();
  return 0.7 * F * (HELIUM.ring.id / 25.4) * (pKPa / 6.894757293) * Q * (1 - g.S) ** 2;
};
/** Outflow of a slab as a fraction of the steady outflow at τ = D·t/L² after the gas reaches one face. */
export const hlRise = (tau: number) => {
  if (tau <= 0) return 0;
  let s = 0;
  if (tau < 0.05) {
    for (let m = 0; m < 6; m++) s += Math.exp(-((2 * m + 1) ** 2) / (4 * tau));
    return (2 / Math.sqrt(Math.PI * tau)) * s;
  }
  for (let n = 1; n < 40; n++) s += (n % 2 ? -2 : 2) * Math.exp(-n * n * Math.PI * Math.PI * tau);
  return 1 + s;
};
/** ∫₀^τ hlRise. */
export const hlCum = (tau: number) => {
  if (tau <= 0) return 0;
  let s = tau - 1 / 6;
  for (let n = 1; n < 120; n++) s -= ((n % 2 ? -2 : 2) / (Math.PI * Math.PI * n * n)) * Math.exp(-n * n * Math.PI * Math.PI * tau);
  return Math.max(0, s);
};
const hlErfc = (z: number) => {
  const t = 1 / (1 + 0.3275911 * z);
  return t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429)))) * Math.exp(-z * z);
};
/** Helium content at the fraction x of the path (1 at the helium face of a saturated ring), τ after the fill. */
export const hlProfile = (x: number, tau: number) => {
  if (tau <= 0) return 0;
  if (tau < 0.02) return hlErfc(x / (2 * Math.sqrt(tau)));
  let s = 1 - x;
  for (let n = 1; n < 40; n++) s -= (2 / (n * Math.PI)) * Math.sin(n * Math.PI * x) * Math.exp(-n * n * Math.PI * Math.PI * tau);
  return clamp01(s);
};
/** L²/D (s) of the case i (0 short path, 1 central, 2 full width). */
export const hlScale = (i: number) => {
  const c = HELIUM.cases[i];
  return (c.k * hlGeom().w * 1e-3) ** 2 / c.D;
};
export const hlLag = (i: number) => hlScale(i) / 6;
/** The time lag of the case i in whole minutes (1.76 h is near a rounding edge in hours). */
export const hlLagMin = (i: number) => `${Math.round(hlLag(i) / 60)} min`;
/** Permeation (std cm³/s) of the case i at t (s) after the fill; dry ring. */
export const hlRate = (i: number, t: number) => hlSteady() * hlRise(t / hlScale(i));
/** Permeation (std cm³/s) at t (s) after a vent from steady state. */
export const hlVent = (i: number, t: number) => hlSteady() * (1 - hlRise(t / hlScale(i)));
/** Mean permeation (std cm³/s) that the hood collects from t0 (s) after the fill, for dur (s). */
export const hlHood = (i: number, t0 = 0, dur = HELIUM.hood.t) => {
  const T = hlScale(i);
  return (hlSteady() * (hlCum((t0 + dur) / T) - hlCum(t0 / T)) * T) / dur;
};
/** The smallest rate the hood resolves (std cm³/s): resolution × V × p_atm / t, as accumulation() of leak.ts. */
export const hlRes = () => (HELIUM.hood.res * HELIUM.hood.V) / HELIUM.hood.t;
/** Rise in the hood (ppm) for a rate q (std cm³/s). */
export const hlPpm = (q: number) => ((q * HELIUM.hood.t) / HELIUM.hood.V) * 1e6;
const hlTauAt = (f: number) => {
  let lo = 0;
  let hi = 5;
  for (let j = 0; j < 60; j++) {
    const m = (lo + hi) / 2;
    if (hlRise(m) < f) lo = m;
    else hi = m;
  }
  return hi;
};
/** Time (s) after a vent from steady state for which the permeation stays above the allowable. */
export const hlVentAbove = (i: number) => hlTauAt(1 - HELIUM.allow / hlSteady()) * hlScale(i);
/** Time (s) for a slab of thickness d (m) with the diffusion coefficient D to reach the fraction f of its steady flow. */
export const hlTimeTo = (f: number, d: number, D = HELIUM.cases[0].D) => (hlTauAt(f) * d * d) / D;
export const hlX = (h: number) => {
  const C = HELIUM.chart;
  return C.x0 + ((C.x1 - C.x0) * Math.log10(Math.max(h, C.t0) / C.t0)) / Math.log10(C.t1 / C.t0);
};
/** y of a rate given as a multiple of the allowable. */
export const hlY = (m: number) => {
  const C = HELIUM.chart;
  return Math.max(C.yTop, Math.min(C.y0, C.y0 - C.sy * Math.log10(Math.max(m, 1e-300) / C.q0)));
};
/** Hours after the fill (or after the vent) at which the case i passes m times the allowable. */
export const hlAt = (i: number, m: number, vent = false) => {
  const f = (m * HELIUM.allow) / hlSteady();
  return (hlTauAt(vent ? 1 - f : f) * hlScale(i)) / 3600;
};
/** The curve of the case i to h hours, for as long as it is above the foot of the chart: the rise, or the fall after a vent. */
export const hlCurve = (i: number, h: number, vent = false) => {
  const C = HELIUM.chart;
  const foot = hlAt(i, C.q0, vent);
  const t0 = vent ? C.t0 : foot;
  const end = Math.max(C.t0, Math.min(C.t1, h, vent ? foot : C.t1));
  if (end <= t0) return `M${r2(hlX(t0))},${r2(vent ? hlY(hlVent(i, t0 * 3600) / HELIUM.allow) : C.y0)}`;
  const n = Math.max(1, Math.ceil(64 * (Math.log10(end / t0) / Math.log10(C.t1 / C.t0))));
  let d = '';
  for (let j = 0; j <= n; j++) {
    const t = t0 * (end / t0) ** (j / n);
    const q = vent ? hlVent(i, t * 3600) : hlRate(i, t * 3600);
    d += `${j ? ' L' : 'M'}${r2(hlX(t))},${r2(hlY(q / HELIUM.allow))}`;
  }
  return d;
};
/** A time in minutes below 59.5 min, else in hours to one decimal. */
export const hlTime = (s: number) => (s < 3570 ? `${Math.round(s / 60)} min` : `${(s / 3600).toFixed(1)} h`);
/** A multiple of the allowable: two decimals below 0.995, one above. */
export const hlM = (v: number) => (v < 0.995 ? (Math.round(v * 100) / 100 + 0).toFixed(2) : v.toFixed(1));
/** A band of two multiples: one value when both round the same. */
const hlBandOf = (a: number, b: number) => (hlM(a) === hlM(b) ? hlM(a) : `${hlM(a)} to ${hlM(b)}`);
const HL_TEXT = ['Read at the fill, the hood passes', 'Hours later, the helium is through', 'After a vent, the ring gives it back', 'Read in a stated window, with a check'];

export function helium(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const H = HELIUM;
  const C = H.chart;
  const A = H.allow;
  const q = hlSteady();
  let gas = 1; // helium in the space between the seals
  let tS = 0; // s after the fill
  let tV = -1; // s after the vent; below 0: no vent
  let curH = C.t0; // hours: the cursor
  let cur = 0;
  let rise = 1; // the rise curves
  let fall = 0; // the curves after the vent
  let band = 0; // the steady band
  let win1 = 0; // hood 0 to 10 min
  let win2 = 0; // hood 30 to 40 min
  let leak = 0; // the flat line of a leak path at the allowable
  let rd: string;
  if (k === 0) {
    gas = ease(seg(u, 0.02, 0.12));
    win1 = ease(seg(u, 0.08, 0.14));
    tS = C.t0 * 3600 * seg(u, 0.08, 0.14) + (H.hood.t - C.t0 * 3600) * seg(u, 0.14, 0.74); // 0 to 3 min while the gas fills, then 3 to 10 min with the cursor
    curH = Math.max(C.t0, tS / 3600);
    cur = ease(seg(u, 0.12, 0.16));
    if (u < 0.14) rd = 'pure helium fills the space between the seals';
    else if (u < 0.78) rd = `t = ${Math.round(tS / 60)} min · through the ring: ${hlBandOf(hlRate(2, tS) / A, hlRate(0, tS) / A)}× allowable`;
    else rd = `hood 0 to 10 min: ${hlM(hlHood(0) / A)}× the allowable on every curve · pass`;
  } else if (k === 1) {
    const h0 = H.hood.t / 3600;
    curH = h0 * (C.t1 / h0) ** seg(u, 0.04, 0.6);
    tS = curH * 3600;
    win1 = 1 - ease(seg(u, 0, 0.06));
    cur = 1;
    band = ease(seg(u, 0.62, 0.7));
    if (u < 0.62) rd = `t = ${hlTime(tS)} · through the ring: ${hlBandOf(hlRate(2, tS) / A, hlRate(0, tS) / A)}× allowable`;
    else if (u < 0.82) rd = `steady, dry: ${hlM(q / A)}× the allowable · Parker ±50%: ${hlM(((1 - H.tol) * q) / A)} to ${hlM(((1 + H.tol) * q) / A)}×`;
    else rd = `greased: ${hlM(hlSteady(H.F, H.Qlub) / A)}× · butyl, dry: ${hlM(hlSteady(H.butyl) / A)}× · both above the allowable`;
  } else if (k === 2) {
    tS = C.t1 * 3600;
    gas = 1 - ease(seg(u, 0, 0.06));
    rise = 1 - ease(seg(u, 0.02, 0.1));
    band = rise;
    fall = ease(seg(u, 0.08, 0.14));
    const s = seg(u, 0.12, 0.78);
    const hV = C.t0 * (C.t1 / C.t0) ** s;
    tV = u < 0.12 ? C.t0 * 3600 * seg(u, 0.06, 0.12) : hV * 3600; // 0 to 3 min before the cursor runs: no jump at u 0.12
    curH = u < 0.07 ? C.t1 : hV;
    cur = u < 0.07 ? 1 - ease(seg(u, 0, 0.06)) : ease(seg(u, 0.1, 0.14));
    if (u < 0.12) rd = `vent ${C.t1} h after the fill: the ring is full of helium`;
    else if (u < 0.8) rd = `${hlTime(tV)} after the vent · ${hlBandOf(hlVent(0, tV) / A, hlVent(2, tV) / A)}× allowable`;
    else rd = `above the allowable for ${hlTime(hlVentAbove(0))} to ${hlTime(hlVentAbove(2))} after the vent`;
  } else {
    fall = 1 - ease(seg(u, 0, 0.06));
    gas = ease(seg(u, 0.04, 0.12));
    tV = fall > 0 ? C.t1 * 3600 : -1;
    tS = u < 0.12 ? C.t0 * 3600 * seg(u, 0.06, 0.12) : C.t0 * 3600 + (H.hold + H.hood.t - C.t0 * 3600) * seg(u, 0.12, 0.5);
    curH = u < 0.06 ? C.t1 : Math.max(C.t0, tS / 3600);
    cur = u < 0.06 ? fall : ease(seg(u, 0.1, 0.14));
    rise = ease(seg(u, 0.06, 0.12));
    win2 = ease(seg(u, 0.34, 0.4));
    leak = ease(seg(u, 0.56, 0.64));
    if (u < 0.12) rd = `fill again: hold ${H.hold / 60} min first (NASA-STD-7012A)`;
    else if (u < 0.52) rd = `t = ${Math.round(tS / 60)} min · through the ring: ${hlBandOf(hlRate(2, tS) / A, hlRate(0, tS) / A)}× allowable`;
    else if (u < 0.76) rd = `hood 30 to 40 min, perfect ring: ${(hlHood(2, H.hold) / A).toFixed(1)} to ${(hlHood(0, H.hold) / A).toFixed(1)}× the allowable`;
    else rd = 'a leak path flows at once · run the same timing on a good joint';
  }
  const st: State = { stat: { text: HL_TEXT[k] }, rd: { text: rd } };
  // the ring: the central case, as the stops of a gradient from the helium face (left) to the hood face (right)
  const T1 = hlScale(1);
  const vent = tV >= 0 && k >= 2 && (k === 2 || fall > 0);
  const prof = (xi: number) => (vent ? Math.max(0, 1 - xi - hlProfile(xi, tV / T1)) : hlProfile(xi, tS / T1));
  const mix = k === 3 && fall > 0 ? fall : 1; // step 4: the vented ring fades out while the new fill starts
  for (let i = 0; i < H.draw.n; i++) {
    const xi = (i + 0.5) / H.draw.n;
    const c = k === 3 && fall > 0 ? Math.max(0, 1 - xi - hlProfile(xi, (C.t1 * 3600) / T1)) * mix : prof(xi);
    st[`hlS${i}`] = { 'stop-opacity': r2(0.85 * clamp01(c)) };
  }
  const out = vent ? 1 - hlRise(tV / T1) : hlRise(tS / T1);
  st.hlGas = { opacity: r2(gas) };
  const ventTxt = (k === 2 && u >= 0.06) || (k === 3 && u < 0.04); // the vented label stays until the new gas fades in
  st.hlGasT = { text: ventTxt ? 'vented' : 'helium' };
  st.hlGasP = { text: ventTxt ? 'to air' : `${Math.round(H.pHe)} kPa abs` };
  st.hlOut = { opacity: r2(clamp01(k === 3 && fall > 0 ? 0 : out)) };
  const xc = r2(hlX(curH));
  st.hlCur = { x1: xc, x2: xc, opacity: r2(cur) };
  const hEnd = k === 2 || (k === 3 && u < 0.06) ? C.t1 : Math.max(C.t0, tS / 3600);
  st.hlC0 = { d: hlCurve(0, hEnd) };
  st.hlC1 = { d: hlCurve(1, hEnd) };
  st.hlC2 = { d: hlCurve(2, hEnd) };
  const hF = k === 2 ? Math.max(C.t0, tV / 3600) : k === 3 ? C.t1 : C.t0;
  st.hlF0 = { d: hlCurve(0, hF, true) };
  st.hlF1 = { d: hlCurve(1, hF, true) };
  st.hlF2 = { d: hlCurve(2, hF, true) };
  st.hlLbR = { opacity: r2(rise * ease(seg(hEnd, 0.48, 0.6))) }; // the labels, when all three curves are drawn
  st.hlLbF = { opacity: r2(fall * ease(seg(hF, 6, 9))) };
  st.hlRiseG = { opacity: r2(rise) };
  st.hlFallG = { opacity: r2(fall) };
  st.hlBand = { opacity: r2(band) };
  st.hlBandT = { opacity: r2(band) };
  st.hlWin1 = { opacity: r2(win1) };
  st.hlWin1T = { opacity: r2(win1) };
  st.hlWin2 = { opacity: r2(win2) };
  st.hlWin2T = { opacity: r2(win2) };
  st.hlLeak = { opacity: r2(leak) };
  st.hlLeakT = { opacity: r2(leak) };
  st.hlAxT = { text: (k === 2 && u >= 0.07) || (k === 3 && fall > 0) ? 'time after the vent (log)' : 'time after the fill (log)' };
  return st;
}

// ---------------------------------------------------------------------------------------------------------------------
// 91. A silicone that passes the thermal shock test goes hard in a long cold soak (materials/silicone-and-pu)
// ---------------------------------------------------------------------------------------------------------------------
// Data: Larson (Dow Corning), "Low Temperature Characteristics of Silicones": the freezing point against the rate of
// cooling (the chart before the Conclusion) and the Shore A durometer of a silicone adhesive in slow cooling (Figure 7),
// both read from the drawing of the charts. Los Alamos LA-UR-13-25885 (Ortiz-Acosta, 2013): holds of the silicone
// DC745U at one temperature. MIL-STD-810H Method 502.7, paragraph 2.3.2. The time below the melting point in each
// cooling test is computed here. It is longer than the hold that the same change needs at that temperature, because
// most of it is spent at warmer temperatures, so no hold time is derived from Larson's tests.
export const FREEZE = {
  ms: [9000, 11000, 13000, 9000],
  tMelt: -40, // °C: the melting point of PDMS (LA-UR-13-25885); Larson's slow-warming durometer falls between -40 and -38 °C
  tStore: -54, // °C: the cold end of the storage envelope on materials/selection (-54 to +71 °C)
  rate: [0.1, 1, 15, 4320], // min per °C: DSC at 10 and 1 °C/min; durometer at 1 °C each 15 min and 1 °C each 3 days (Larson)
  tf: [-79, -71, -58, -50], // °C: the freezing point on cooling at each rate, read from Larson's chart (-78.6, -71.0, -58.0, -50.0)
  tmWarm: [-46, -37], // °C: the range of the melting point on warming over the four rates (-45.3, -46.0, -37.3, -39.3)
  dwell: 10, // min: the dwell of the thermal shock test, for this example only (LANL: 10 min at -55 °C, then a fast load test, showed no crystallinity)
  lanl: { t: 120, gain: 100 }, // min: DC745U changed in about 2 h at -52 °C, in under 60 min below -54 °C; G' rose about 100 times (two orders)
  soak: [240, 4320], // min: MIL-STD-810H 502.7 para 2.3.2: 4 h (a), 72 h minimum for rubber and plastics (b), both after stabilisation
  shore: { rt: 54, cold: 50, hard: 70 }, // Shore A of Larson's adhesive: 22 °C (53.9), just above the transition (50.1), at -54 °C slow cooled (70.0)
  shrink: 0.9, // %: linear, at the transition in very slow cooling (Larson; gels up to 1.5%)
  cte: 270e-6, // 1/K: TMA of the same adhesive, Larson Figure 1 ("CTE = 270 ppm/C"); "about 300" for many silicones
  // the drawing
  chart: { x0: 340, x1: 830, y0: 70, y1: 262, tMax: 144000, T0: -30, T1: -85 }, // 1 min to 100 d (log); -30 to -85 °C
  gauge: { x0: 40, px: 6, h0: 45, y: 214 }, // Shore A 45 to 80 at 6 px a point
};
const fzrF = FREEZE;
const fzrC = fzrF.chart;
/** The x of a time t (min) on the log axis, and the y of a temperature T (°C). */
export const fzrX = (t: number) => r2(fzrC.x0 + ((fzrC.x1 - fzrC.x0) * Math.log10(Math.max(1, t))) / Math.log10(fzrC.tMax));
export const fzrY = (T: number) => r2(fzrC.y0 + ((fzrC.T0 - T) * (fzrC.y1 - fzrC.y0)) / (fzrC.T0 - fzrC.T1));
/** The time (min) below the melting point when the transition came in Larson's cooling test i. Computed here. */
export const fzrBelow = (i: number) => (fzrF.tMelt - fzrF.tf[i]) * fzrF.rate[i];
/** The cooling (K) that gives the same linear shrinkage as the transition. Computed here. */
export const fzrExtra = () => fzrF.shrink / 100 / fzrF.cte;
/** A time in minutes as text: 3.9 min, 31 min, 4.5 h, 30 d. Each switch of format is where the rounded value reaches the next format. */
export const fzrHum = (m: number) => (m < 9.95 ? `${m.toFixed(1)} min` : m < 89.5 ? `${Math.round(m)} min` : m < 2880 ? `${(m / 60).toFixed(m < 597 ? 1 : 0)} h` : `${(m / 1440).toFixed(m < 14328 ? 1 : 0)} d`);
const fzrDeg = (T: number) => `${T < 0 ? '−' : ''}${Math.abs(T)} °C`;
const FZR_STAT = ['Thermal shock: no change seen', 'Slow cooling freezes it warmer', 'Cold store: it hardens in the soak', 'Low-temperature grade, or a long soak'];
const fzrYS = fzrY(fzrF.tStore);
const fzrYM = fzrY(fzrF.tMelt) + 1.1; // the paths stop at the melting line
/** A path that goes down at x0 to the storage temperature, along to x1 and up to the melting line; a = 0 to 3. */
const fzrPath = (x0: number, x1: number, a: number) => {
  const top = fzrC.y0;
  const p: [number, number][] = [[x0, top]];
  const d1 = clamp01(a);
  const d2 = clamp01(a - 1);
  const d3 = clamp01(a - 2);
  p.push([x0, r2(lerp(top, fzrYS, d1))]);
  if (a > 1) p.push([r2(lerp(x0, x1, d2)), fzrYS]);
  if (a > 2) p.push([x1, r2(lerp(fzrYS, fzrYM, d3))]);
  const [x, y] = p[p.length - 1];
  return { d: `M${p.map((q) => q.join(',')).join(' L')}`, x, y };
};
const FZR_XA = 346; // the shock test goes down here
const FZR_XB = 343; // the cold store goes down here
/** The state of the figure at stage k (0 to 3) and its fraction u. */
const fzrAt = (k: number, u: number): State => {
  const F = fzrF;
  // the shock test
  const a = k > 0 ? 3 : seg(u, 0.2, 0.45) + seg(u, 0.45, 0.7) + seg(u, 0.7, 0.85);
  const pa = fzrPath(FZR_XA, fzrX(F.dwell), a);
  const aOp = k < 2 ? 1 : k === 2 ? lerp(1, 0.3, ease(seg(u, 0.02, 0.06))) : 0.3;
  const dAOp = k === 0 ? ease(seg(u, 0.2, 0.23)) * (1 - ease(seg(u, 0.85, 0.9))) : 0;
  // Larson's four cooling tests (points only: no line, no crossing with the store)
  const starts = [0.05, 0.25, 0.45, 0.65];
  const lp = starts.map((s) => (k < 1 ? 0 : k === 1 ? ease(seg(u, s, s + 0.06)) : 1));
  const lTitle = k < 1 ? 0 : k === 1 ? ease(seg(u, 0.72, 0.8)) : 1;
  // the cold store: the dot stops at about 2 h (LANL) and at 72 h
  const stops = [FZR_XB, fzrX(F.lanl.t), fzrX(F.soak[1])];
  const hops = [[0.12, 0.24], [0.56, 0.64]];
  let xb = stops[0];
  let moving = false;
  if (k === 2) hops.forEach(([h0, h1], j) => { if (u >= h0) { const v = ease(seg(u, h0, h1)); xb = r2(lerp(stops[j], stops[j + 1], v)); moving = v < 1; } });
  if (k === 3) xb = stops[2];
  const b = k < 2 ? 0 : k === 3 ? 3 : seg(u, 0.03, 0.12) + (xb - stops[0]) / (stops[2] - stops[0]) + seg(u, 0.7, 0.8);
  const pb = fzrPath(FZR_XB, stops[2], b);
  const tB = 10 ** (((xb - fzrC.x0) * Math.log10(fzrC.tMax)) / (fzrC.x1 - fzrC.x0)); // min, at the dot
  const dBOp = k === 2 ? ease(seg(u, 0.03, 0.06)) * (1 - ease(seg(u, 0.82, 0.87))) : 0;
  const lanl = k < 2 ? 0 : k === 2 ? ease(seg(u, 0.24, 0.28)) : 1;
  // the hardness: Larson's adhesive values; the time of the change is DC745U's (LANL)
  const S = F.shore;
  let H = S.rt;
  if (k === 0) H = lerp(lerp(S.rt, S.cold, seg(u, 0.2, 0.45)), S.rt, seg(u, 0.7, 0.85));
  if (k === 2) H = u < 0.3 ? lerp(S.rt, S.cold, seg(u, 0.03, 0.12)) : u < 0.8 ? lerp(S.cold, S.hard, ease(seg(u, 0.3, 0.34))) : lerp(S.hard, S.rt, ease(seg(u, 0.8, 0.86)));
  const gx = r2(F.gauge.x0 + (H - F.gauge.h0) * F.gauge.px);
  const xtl = k === 2 ? ease(seg(u, 0.3, 0.38)) * (1 - ease(seg(u, 0.8, 0.86))) : 0;
  const crk = k === 2 ? ease(seg(u, 0.4, 0.46)) : k === 3 ? 1 - ease(seg(u, 0.02, 0.12)) : 0;
  const on = (s: number) => (k === 3 ? ease(seg(u, s, s + 0.08)) : 0);
  // the readout
  const b40 = `below ${fzrDeg(F.tMelt)}`;
  let rd = '';
  if (k === 0) rd = u < 0.2 ? `Larson's silicone adhesive: ${S.rt} Shore A at room temperature` : u < 0.45 ? `into the ${fzrDeg(F.tStore)} chamber, for a ${F.dwell} min dwell (this example only)` : u < 0.7 ? `${F.dwell} min at ${fzrDeg(F.tStore)}: still soft, about ${S.cold} Shore A (assumed)` : u < 0.85 ? `out of the chamber: still soft, no crystals formed` : `back at room temperature: ${S.rt} Shore A · the test passes`;
  else if (k === 1) {
    const i = u < 0.25 ? 0 : u < 0.45 ? 1 : u < 0.65 ? 2 : 3;
    const how = ['10 °C/min', '1 °C/min', '1 °C each 15 min', '1 °C each 3 days'][i];
    rd = u < 0.05 ? 'Larson cooled silicones at four rates' : u < 0.82 ? `${how}: change at ${fzrDeg(F.tf[i])} · ${fzrHum(fzrBelow(i))} ${b40}` : `on warming, they melt between ${fzrDeg(F.tmWarm[0])} and ${fzrDeg(F.tmWarm[1])}`;
  } else if (k === 2) {
    if (u < 0.12) rd = `the cold store: ${fzrDeg(F.tStore)}, for days (cooling time ignored)`;
    else if (moving) rd = `cold store, ${fzrDeg(F.tStore)}: ${fzrHum(tB)}`;
    else if (u < 0.34) rd = `about 2 h: DC745U has crystallised (LANL) · G′ up about ${F.lanl.gain} times`;
    else if (u < 0.4) rd = `Larson's adhesive, slow cooled: ${S.hard} Shore A · shrinks about ${F.shrink}%`;
    else if (u < 0.56) rd = 'gels: 30 to 50 Shore A, and many cracked (Larson)';
    else if (u < 0.7) rd = '72 h: still hard · it stays hard while it is cold';
    else if (u < 0.86) rd = `warm-up: hard until about ${fzrDeg(F.tMelt)}, then it melts`;
    else rd = `room temperature: ${S.rt} Shore A again · gel cracks stay for weeks`;
  } else rd = u < 0.2 ? 'after 3 weeks at room temperature, the gel cracks were gone' : u < 0.45 ? 'special grades: no significant transition to −80 °C (Larson)' : u < 0.7 ? 'MIL-STD-810H 502.7: 72 h minimum for rubber and plastics' : 'measure it cold: after warm-up, the crystals have melted';
  const op = (x: number) => ({ opacity: r2(x) });
  return {
    stat: { text: FZR_STAT[k] },
    rd: { text: rd },
    pA: { d: pa.d, opacity: r2(aOp) },
    dA: { cx: pa.x, cy: pa.y, opacity: r2(dAOp) },
    aLab: op(k === 0 ? ease(seg(u, 0.45, 0.5)) : aOp),
    pB: { d: pb.d, opacity: k < 2 ? 0 : k === 2 ? r2(ease(seg(u, 0.02, 0.05))) : 1 },
    dB: { cx: pb.x, cy: pb.y, opacity: r2(dBOp) },
    bLab: op(k < 2 ? 0 : k === 2 ? ease(seg(u, 0.64, 0.7)) : 1),
    lpA: op(lp[0]), lpB: op(lp[1]), lpC: op(lp[2]), lpD: op(lp[3]),
    lTitle: op(lTitle),
    lanl: op(lanl),
    gN: { transform: `translate(${gx},0)` },
    gV: { x: gx, text: `${Math.round(H)}` },
    xtl: op(xtl),
    crk: op(crk),
    low: op(on(0.2)),
    mil: op(on(0.45)),
    box: op(on(0.02)),
    nA: op(on(0.2)), nB: op(on(0.45)), nC: op(on(0.7)),
  };
};
/** The state function. For the first 1% of a step the figure holds the end of the step before, so nothing jumps. */
export function freeze(p: number[]): State {
  const k = stageOf(p);
  const u = p[k];
  return k > 0 && u < 0.01 ? fzrAt(k - 1, 1) : fzrAt(k, u);
}

// ---------------------------------------------------------------------------------------------------------------------
// 92. A film that nobody can see weakens the bond: measure the surface before the primer (motor/hardware)
// ---------------------------------------------------------------------------------------------------------------------
// Data: Gause (NASA MSFC, 1989, read in the Chawla summary): Conoco HD-2 grease on grit-blasted D6AC steel, NBR rubber
// on Chemlok, 180° peel; black light and photoemission (OSEE) ranges; 1 mg/ft² is about 108 Å. Mattes (Thiokol,
// N95-31799): epoxy EA913NA on D6AC, tensile buttons (Figure 7); the fit OSEE = -97 ln c + 637; the 10 mg/ft² nozzle
// limit; 1% of the reading per 0.001 in of standoff; the signal against time (Figure 2). Stanley (ATK, 2008): 10 mg/ft²
// of silicone. Readings from figures are to about ±1% of full scale. Only the ratios of the time study are used,
// because Mattes gives neither the metal nor the sensor settings of that study.
export const FILMSCAN = {
  ms: [10000, 13000, 12000, 13000],
  nm: 10.8, // nm of even film for each mg/ft² of grease, density 1 g/cm³ (Gause: "~ 108 angstroms")
  Ra: 2.54, // µm: 100 microinch (Gause: the case plates, before and after the blast)
  seen: 100, // mg/ft²: the least even film that black light showed, under optimum conditions (Gause)
  osee: [0.25, 50], // mg/ft²: the range of the photoemission method for this grease on this steel (Gause)
  peel: [[0.25, 196], [1, 190], [5, 155], [10, 119], [50, 112], [100, 59], [250, 5]], // lbf/in (Gause text, Figures 4 and 5)
  need: 150, // lbf/in: the required peel strength of that bond (Gause)
  pull: [[0.3, 6715], [4.9, 3740], [10.2, 3083], [20.5, 2989], [31.2, 2881]], // psi (Mattes Figure 7)
  limit: [5, 10], // mg/ft²: the case insulation bond (Gause) and the nozzle bonds (Mattes)
  sil: [25, 5, 100], // % of the baseline tension left with 10 mg/ft² of silicone (Stanley: 75% and 95% lost, no loss)
  fit: [-97, 637], // CV: Mattes equation 2, used only from 5 to 30 mg/ft²
  gap: { d0: 6.35, pc: 1, per: 0.0254, err: 0.127 }, // mm: 0.250 in; 1% per 0.001 in; the example error is 0.005 in
  // h after the blast, CV (Mattes Figure 2: 68 °F, 32% RH)
  age: [[1.5, 511], [2.5, 466], [3.6, 438], [4, 408], [5.1, 391], [6.1, 372], [7.2, 366], [8.4, 348], [10.3, 333], [12, 323], [16, 305], [20, 291], [24, 276], [36, 248], [48, 229]],
  // the drawing
  sec: { x0: 16, x1: 440, y: 152, px: 7, bot: 224 }, // the section: 7 px per µm in height; the width is not to scale
  plot: { x0: 516, x1: 836, y0: 84, y1: 284 },
  probe: { x0: 70, x1: 340, foot: 80 }, // foot: the underside of the sensor, px
};
const fscF = FILMSCAN;
const fscP = fscF.plot;
/** The even film thickness (µm) of c mg/ft² of grease. */
export const fscUm = (c: number) => (c * fscF.nm) / 1000;
/** The expected reading (CV) of c mg/ft² of grease on D6AC steel, and its inverse. Use from 5 to 30 mg/ft² only. */
export const fscCv = (c: number) => fscF.fit[0] * Math.log(c) + fscF.fit[1];
export const fscC = (cv: number) => Math.exp((cv - fscF.fit[1]) / fscF.fit[0]);
/** The film that a surface with c mg/ft² appears to have when the sensor is e mm too far (+) or too near (-). */
export const fscSeems = (c: number, e: number) => fscC(fscCv(c) * (1 - (e / fscF.gap.per) * (fscF.gap.pc / 100)));
/** The reading t hours after the blast as a share of the first reading: straight lines between the marks of Figure 2. */
export const fscAge = (t: number) => {
  const a = fscF.age;
  let i = 0;
  while (i < a.length - 2 && t > a[i + 1][0]) i++;
  return lerp(a[i][1], a[i + 1][1], clamp01((t - a[i][0]) / (a[i + 1][0] - a[i][0]))) / a[0][1];
};
/** The share of the reading that grease takes away between two film levels, from the fit. */
export const fscLoss = (c0: number, c1: number) => 1 - fscCv(c1) / fscCv(c0);
/** The time (h) at which age alone has brought the reading down to the share p of the first reading. */
export const fscWhen = (p: number) => {
  const a = fscF.age;
  const y = p * a[0][1];
  let i = 0;
  while (i < a.length - 2 && a[i + 1][1] > y) i++;
  return lerp(a[i][0], a[i + 1][0], (a[i][1] - y) / (a[i][1] - a[i + 1][1]));
};
const fscXw = fscP.x1 - fscP.x0;
const fscY = (f: number) => r2(lerp(fscP.y1, fscP.y0, f)); // f: 0 at the bottom, 1 at the top of the plot
/** x of a film level on the log axis (0.2 to 300 mg/ft²), on the axis of step 3 (0 to 35), and of a time (0 to 48 h). */
export const fscX = (c: number) => r2(fscP.x0 + (fscXw * Math.log10(c / 0.2)) / Math.log10(300 / 0.2));
export const fscX3 = (c: number) => r2(fscP.x0 + (fscXw * c) / 35);
export const fscXt = (t: number) => r2(fscP.x0 + (fscXw * t) / 48);
export const fscY3 = (cv: number) => fscY((cv - 250) / 300); // 250 to 550 CV
export const fscY4 = (p: number) => fscY((p - 0.4) / 0.6); // 40 to 100% of the first reading
// the blasted profile (heights in µm above the mean line): a fixed list, scaled so that its Ra is that of the plates
const FSC_RAW = [-1, 3, -2.2, 1.6, -3.4, 2.5, 0.4, -2.6, 4.4, -1.5, 1.1, -3, 2.1, -0.6, 3.6, -2.8, 0.9, -1.8, 5, -2.3, 1.4, -3.6, 2.7, -0.9, 1.9, -2.4, 3.9, -1.2, 0.6, -3.2, 2.9, -1.7, 4.1, -2.9, 1.2, -0.7, 2.4, -3.3, 1.8, -1.4, 0.8];
/** The profile in µm: mean zero, arithmetic mean height Ra. Made up: small steps are added between the peaks of the list. */
export const fscProfile = (() => {
  const raw = Array.from({ length: (FSC_RAW.length - 1) * 4 + 1 }, (_, i) => {
    const j = Math.min(FSC_RAW.length - 2, Math.floor(i / 4));
    const v = i / 4 - j;
    return lerp(FSC_RAW[j], FSC_RAW[j + 1], 0.55 * v + 0.45 * ease(v)) + (i % 4 ? 0.55 * Math.sin(i * 2.399) + 0.35 * Math.sin(i * 5.13) : 0);
  });
  const m = raw.reduce((s, z) => s + z, 0) / raw.length;
  const ra = raw.reduce((s, z) => s + Math.abs(z - m), 0) / raw.length;
  return raw.map((z) => ((z - m) * fscF.Ra) / ra);
})();
const fscSx = (i: number) => r2(fscF.sec.x0 + ((fscF.sec.x1 - fscF.sec.x0) * i) / (fscProfile.length - 1));
const fscSy = (z: number) => r2(fscF.sec.y - z * fscF.sec.px);
const fscTop = (up: number) => fscProfile.map((z, i) => `${fscSx(i)},${fscSy(z + up)}`);
export const FSC_STEEL = `M${fscTop(0).join(' L')} L${fscF.sec.x1},${fscF.sec.bot} L${fscF.sec.x0},${fscF.sec.bot} Z`;
/** The film on the section, to the height scale of the profile. */
export const fscFilm = (um: number) => `M${fscTop(um).join(' L')} L${[...fscTop(0)].reverse().join(' L')} Z`;
export const FSC_PEEL = `M${fscF.peel.map(([c, s]) => `${fscX(c)},${fscY(s / fscF.peel[0][1])}`).join(' L')}`;
export const FSC_PULL = `M${fscF.pull.map(([c, s]) => `${fscX(c)},${fscY(s / fscF.pull[0][1])}`).join(' L')}`;
/** The fitted line from 5 to c mg/ft² (step 3), and the time curve to t hours (step 4). */
const fscFit = (c: number) => `M${Array.from({ length: 26 }, (_, i) => 5 + ((c - 5) * i) / 25).map((q) => `${fscX3(q)},${fscY3(fscCv(q))}`).join(' L')}`;
const fscCurve = (t: number) => `M${[...fscF.age.filter(([q]) => q < t), [t, 0]].map(([q]) => `${fscXt(q)},${fscY4(fscAge(q))}`).join(' L')}`;
const FSC_STAT = ['This film looks clean in black light', 'Each bond has its own limit', 'Measure the film before the primer', 'Compare at equal time after the blast'];
const fscPc = (x: number) => `${Math.round(100 * x)}%`;
/** The state of the figure at step k (0 to 3) and its fraction u. */
const fscAt = (k: number, u: number): State => {
  const F = fscF;
  const on = (j: number, a: number, b: number) => (k < j ? 0 : k > j ? 1 : ease(seg(u, a, b))); // comes on in step j
  const off = (j: number, a = 0.01, b = 0.05) => 1 - on(j, a, b); // goes off in step j
  // the film on the section: 100 mg/ft², cleaned to 10; the clean surface of step 4 has none
  const v = k === 0 ? ease(seg(u, 0.25, 0.5)) : 1;
  const c = 10 ** lerp(2, 1, v);
  const filmOp = off(3, 0.01, 0.06);
  // step 3: the fitted line runs from 5 to 30, then the dot stands at 10 mg/ft²
  const cFit = k < 2 ? 5 : k > 2 ? 30 : lerp(5, 30, ease(seg(u, 0.18, 0.4)));
  // the sensor scans when the line is drawn, then its distance changes by ±0.127 mm (drawn larger), and the reading moves
  const scan = k === 2 ? ease(seg(u, 0.42, 0.6)) : k > 2 ? 1 : 0;
  const wob = k === 2 ? Math.sin(2 * Math.PI * seg(u, 0.6, 0.8)) : 0;
  const px = r2(lerp(F.probe.x0, F.probe.x1, scan));
  const py = r2(-6 * wob);
  // step 4: the time runs to 24 h, stays, and runs to 48 h
  const t = k < 3 ? 1.5 : u < 0.5 ? lerp(1.5, 24, ease(seg(u, 0.1, 0.36))) : lerp(24, 48, ease(seg(u, 0.8, 0.92)));
  const moving = k === 3 && u > 0.1 && u < 0.36;
  const p = fscAge(t);
  let rd = '';
  if (k === 0) rd = u <= 0.25 ? `${F.seen} mg/ft² of grease: an even film of ${fscUm(F.seen).toFixed(1)} µm, seen in black light`
    : u < 0.5 ? `the degreaser takes the grease off: ${Math.round(c)} mg/ft²`
      : u < 0.75 ? `10 mg/ft²: ${fscUm(10).toFixed(2)} µm of grease, and black light shows nothing`
        : 'a film that weakens the bond can be too thin for black light';
  else if (k === 1) rd = u < 0.3 ? `case insulation bond: 10 mg/ft² leaves ${fscPc(F.peel[3][1] / F.peel[0][1])} of the peel strength`
    : u < 0.5 ? `it must hold ${F.need} lbf/in: the tests gave a limit of ${F.limit[0]} mg/ft²`
      : u < 0.75 ? `nozzle epoxy bond: 10 mg/ft² leaves ${fscPc(F.pull[2][1] / F.pull[0][1])} in tension · limit ${F.limit[1]} mg/ft²`
        : `silicone, 10 mg/ft²: ${100 - F.sil[0]}% lost on bare steel, no loss on painted steel`;
  else if (k === 2) rd = u < 0.18 ? 'UV light frees electrons from the steel; grease absorbs the light'
    : u < 0.42 ? 'more grease, less signal (Mattes, D6AC steel)'
      : u < 0.6 ? `10 mg/ft² is expected to read ${Math.round(fscCv(10))} CV`
        : u < 0.8 ? `the sensor ${F.gap.err.toFixed(2)} mm off its distance: the reading moves by 5%`
          : `10 mg/ft² can now look like ${fscSeems(10, -F.gap.err).toFixed(1)} to ${fscSeems(10, F.gap.err).toFixed(1)} mg/ft²`;
  else rd = u <= 0.1 ? 'the same blasted surface, read again and again as it ages'
    : moving ? `${t.toFixed(t < 9.95 ? 1 : 0)} h after the blast: ${fscPc(p)} of the first reading`
      : u < 0.5 ? `24 h after the blast: ${fscPc(fscAge(24))} of the first reading`
        : u < 0.7 ? `grease, 5 to 10 mg/ft²: ${fscPc(fscLoss(5, 10))} lost · age, 1.5 to ${fscWhen(1 - fscLoss(5, 10)).toFixed(1)} h: ${fscPc(fscLoss(5, 10))} lost`
          : 'put the times and the limit in the specification';
  const op = (x: number) => ({ opacity: r2(x) });
  return {
    stat: { text: k === 0 && u < 0.5 ? 'Black light shows heavy grease' : FSC_STAT[k] },
    rd: { text: rd },
    film: { d: fscFilm(fscUm(c)), opacity: r2(filmOp) },
    glow: { d: fscFilm(fscUm(c)), opacity: r2(k === 0 ? 1 - ease(seg(u, 0.25, 0.32)) : 0) }, // the grease shows only from 100 mg/ft²
    lamp: op(off(1)),
    s1: op(off(1)),
    seen: op(k === 0 ? 1 - ease(seg(u, 0.25, 0.32)) : 0),
    dark: op(k === 0 ? ease(seg(u, 0.5, 0.56)) : off(1)),
    // the log film axis of steps 1 and 2, and what each shows
    axL: op(off(2)),
    rng: op(off(1)),
    rBl: op(1),
    rOs: op(k === 0 ? ease(seg(u, 0.76, 0.84)) : 1),
    c10: { transform: `translate(${r2(fscX(c) - fscX(10))},0)` }, // the mark of the film goes along the scale with the film
    str: op(k === 1 ? ease(seg(u, 0.06, 0.12)) : k > 1 ? off(2) : 0),
    pl: op(on(1, 0.12, 0.2) * off(2)),
    lim5: op(on(1, 0.3, 0.38) * off(2)),
    pn: op(on(1, 0.5, 0.58) * off(2)),
    lim10: op(on(1, 0.62, 0.68) * off(2)),
    spA: op(on(1, 0.06, 0.14) * off(1, 0.69, 0.73)), // the two test specimens, below the section
    spB: op(on(1, 0.5, 0.58) * off(1, 0.69, 0.73)),
    sil: op(k === 1 ? ease(seg(u, 0.74, 0.82)) : k > 1 ? off(2) : 0),
    // step 3
    probe: { transform: `translate(${px},${py})`, opacity: r2(on(2, 0.05, 0.1) * off(3, 0.01, 0.05)) },
    s3: op(on(2, 0.05, 0.1) * off(3, 0.01, 0.05)),
    ax3: op(on(2, 0.06, 0.12) * off(3, 0.01, 0.05)),
    fit: { d: fscFit(cFit), opacity: r2(on(2, 0.18, 0.2) * off(3, 0.01, 0.05)) },
    d10: op(on(2, 0.42, 0.48) * off(3, 0.01, 0.05)),
    rdDot: { cy: fscY3(fscCv(10) * (1 - (F.gap.err / F.gap.per) * (F.gap.pc / 100) * wob)), opacity: r2(on(2, 0.42, 0.48) * off(3, 0.01, 0.05)) },
    band: op(on(2, 0.8, 0.86) * off(3, 0.01, 0.05)),
    // step 4
    ax4: op(on(3, 0.06, 0.1)),
    age: { d: fscCurve(t), opacity: r2(on(3, 0.06, 0.1)) },
    tDot: { cx: fscXt(t), cy: fscY4(p), opacity: r2(on(3, 0.06, 0.1)) },
    d24: op(on(3, 0.38, 0.44)),
    gr: op(on(3, 0.5, 0.56)),
    q0: op(on(3, 0.7, 0.75)),
    q1: op(on(3, 0.76, 0.81)),
    q2: op(on(3, 0.82, 0.87)),
    q3: op(on(3, 0.88, 0.93)),
  };
};
/** The state function. For the first 1% of a step the figure holds the end of the step before, so nothing jumps. */
export function filmscan(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  return k > 0 && u < 0.01 ? fscAt(k - 1, 1) : fscAt(k, u);
}

// ---------------------------------------------------------------------------------------------------------------------
// 93. The grain end at a slot turns into the port: flow and grain feed each other (motor/erosive-burning)
// ---------------------------------------------------------------------------------------------------------------------
// Data: NASA-CR-203932 (ERC, 1995). Steps 1 to 3: the August 1991 analysis of the aft slot of the Titan IV SRMU, with the
// pressure drop on the downstream face of the slot for four grain shapes. The step ratios and the radial movements come
// from the corner coordinates in its Figures 3 to 6. Its text gives the ratios 1.16 and 1.55, and for the last shape only
// the increase of the step. Step 4: the same SRMU steps, and Table 3 of the ASRM analysis of 1993 (seven shapes).
export const SLOTP = {
  ms: [9000, 11000, 11000, 14000],
  psi: 0.006894757, // MPa in 1 psi
  dp: [131, 126, 167, 385], // psi: as drawn; cure shrinkage and 1 g; then two shapes with the pressure of a flow run
  srmu: [1, 1.552, 2.839], // the step after 0, 1 and 2 passes ÷ the step of the shape with cure shrinkage and 1 g
  asrm: [1.054, 1.75, 1.977, 2.076, 2.164, 2.213, 2.286], // in: the step of the seven shapes, Table 3
  aftIn: [0, 0.131, 1.124, 2.074], // the inward movement of the aft corner; 1 = 1.4 in, the first pressure pass
  cenOut: [0, 0.111, 0.111, 1.477], // the outward movement of the corner of the centre segment, same unit
  n: 6, // passes on the chart
  // the drawing
  cx: 244, // the aft corner of the slot as drawn
  up: 208, // the bore of the centre segment
  bore: 232, // the bore of the aft segment
  top: 78, // the outside of the grain; the lips of the groove are at lip
  lip: 98,
  axis: 318,
  xs: 448, // the bore of the aft segment does not move from here on
  dpx: 15.41, // px of radial movement for 1 unit (1.4 in): the step as drawn, 24 px, is 2.18 in at the same scale
  aft: [0, 10, 28, 28], // px: the aft movement of the corner (schematic)
  fwd: [0, 0, 0, 4], // px: the aft movement of the corner of the centre segment (schematic)
  bar: { x0: 540, k: 0.42 },
  ch: { x0: 584, x1: 836, y0: 276, y1: 84, min: 1, max: 3 },
};
/** The ASRM step after each pass, as a multiple of the step of its first shape. */
export const sptAsrm = SLOTP.asrm.map((v) => v / SLOTP.asrm[0]);
export const sptX = (i: number) => r2(SLOTP.ch.x0 + ((SLOTP.ch.x1 - SLOTP.ch.x0) * i) / SLOTP.n);
export const sptY = (v: number) => r2(SLOTP.ch.y0 - ((SLOTP.ch.y0 - SLOTP.ch.y1) * (v - SLOTP.ch.min)) / (SLOTP.ch.max - SLOTP.ch.min));
export const sptMPa = (i: number) => (SLOTP.dp[i] * SLOTP.psi).toFixed(2);
/** The growth of the SRMU step and of its pressure drop in pass i (1 or 2), as ratios to the shape before. */
export const sptGrow = (i: number) => ({ step: SLOTP.srmu[i] / SLOTP.srmu[i - 1], drop: SLOTP.dp[i + 1] / SLOTP.dp[i] });
const sptAt = (a: number[], s: number) => {
  const i = Math.min(a.length - 2, Math.floor(s));
  return lerp(a[i], a[i + 1], s - i);
};
const sptLine = (o: number[], t: number) => {
  const p: string[] = [];
  for (let i = 0; i <= Math.floor(t); i++) p.push(`${sptX(i)},${sptY(o[i])}`);
  if (t % 1) p.push(`${sptX(t)},${sptY(sptAt(o, t))}`);
  return `M${p.join(' L')}`;
};
const SPT_STAT = ['The face pressure is above the bore', 'The grain end turns into the port', 'The next pass adds much more', 'Repeat until the changes are small'];

export function slotport(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const P = SLOTP;
  const on = (j: number, a: number, b: number) => (k > j ? 1 : k < j ? 0 : ease(seg(u, a, b)));
  // the shape: 0 as drawn, 1 cure and 1 g, 2 and 3 the pressure passes
  const s = on(1, 0.05, 0.18) + on(1, 0.42, 0.58) + on(2, 0.08, 0.38);
  const bars = [on(0, 0.62, 0.78), on(1, 0.2, 0.3), on(1, 0.62, 0.74), on(2, 0.44, 0.6)];
  const d = P.dpx * sptAt(P.aftIn, s);
  const x = P.cx + sptAt(P.aft, s);
  const c = sptAt(P.fwd, s);
  const yc = P.up - P.dpx * sptAt(P.cenOut, s);
  const y = P.bore + d;
  const boreY = (q: number) => P.bore + d * clamp01((P.xs - q) / (P.xs - x)) ** 1.5;
  const faceX = (q: number) => P.cx + (x - P.cx) * clamp01((q - P.lip) / (y - P.lip)) ** 1.2;
  const cenY = (q: number) => P.up - (P.up - yc) * clamp01((q - 60) / (140 + c)) ** 1.6;
  const at = (a: number, b: number, f: (i: number) => string) => Array.from({ length: 13 }, (_, i) => f(a + ((b - a) * i) / 12)).join(' ');
  // the gas lines of the port: each one keeps its share of the height between the axis and the grain
  const wall = (q: number) => (q < 200 + c ? cenY(q) : q < x ? lerp(yc, y, ease((q - 200 - c) / (x - 200 - c))) : boreY(q));
  const line = (f: number) => ({ d: `M${Array.from({ length: 50 }, (_, i) => `${16 + 10 * i},${r2(P.axis - f * (P.axis - wall(16 + 10 * i)))}`).join(' L')}` });
  // the drop that the arrows show follows the flow runs
  const dp = P.dp[0] + (P.dp[1] - P.dp[0]) * bars[1] + (P.dp[2] - P.dp[1]) * bars[2] + (P.dp[3] - P.dp[2]) * bars[3];
  const La = 30 - (18 * dp) / P.dp[3];
  const load = on(0, 0.3, 0.4);
  const out = 1 - on(3, 0, 0.07);
  const inn = on(3, 0.08, 0.14);
  const t = k < 3 ? 0 : P.n * seg(u, 0.16, 0.76);
  const tS = Math.min(2, t); // the SRMU analysis ends after two passes
  const op = (v: number) => ({ opacity: r2(v) });
  const g = sptGrow(2);
  let rd: string;
  if (k === 0) rd = u < 0.3 ? 'fast gas in the port meets a step at the slot' : u < 0.62 ? 'high pressure on the face, lower pressure on the bore' : `as drawn: ${P.dp[0]} psi (${sptMPa(0)} MPa) down the slot face`;
  else if (k === 1) rd = u < 0.2 ? 'cure shrinkage and 1 g: a wider slot' : u < 0.4 ? `flow run on this shape: ${P.dp[1]} psi (${sptMPa(1)} MPa)` : u < 0.62 ? 'the pressure of the first flow run moves the end in' : `next flow run: ${P.dp[2]} psi (${sptMPa(2)} MPa), a rise of ${P.dp[2] - P.dp[1]} psi`;
  else if (k === 2) rd = u < 0.42 ? 'the pressure of this flow run moves both grain corners' : u < 0.72 ? `next flow run: ${P.dp[3]} psi (${sptMPa(3)} MPa), a rise of ${P.dp[3] - P.dp[2]} psi` : `last pass: the step grew to ${g.step.toFixed(2)} times, the drop to ${g.drop.toFixed(2)} times`;
  else if (u < 0.16) rd = 'two motors, two coupled analyses in one report';
  else if (u < 0.8) {
    const i = Math.max(0, Math.floor(t + 1e-9));
    const a = sptAsrm[i].toFixed(2);
    rd = i === 0 ? 'the step, as a multiple of its first value' : i < 3 ? `pass ${i}: step SRMU ${P.srmu[i].toFixed(2)} times, ASRM ${a} times` : `pass ${i}: step ASRM ${a} times; the SRMU has no more runs`;
  } else rd = 'ASRM: the changes become small · SRMU: still growing';
  const st: State = {
    stat: { text: SPT_STAT[k] },
    rd: { text: rd },
    draw: op(out),
    labs: op(out),
    // the two grain ends: the groove has round corners, and the corners at the bore are a little round
    cen: { d: `M16,${P.top} H170 V88 Q170,${P.lip} 180,${P.lip} H200 L${r2(200 + c)},${r2(yc - 5)} Q${r2(200 + c)},${r2(yc)} ${r2(195 + c)},${r2(cenY(195 + c))} ${at(195 + c, 60, (q) => `L${r2(q)},${r2(cenY(q))}`)} H16 Z` },
    aftG: { d: `M510,${P.top} H274 V88 Q274,${P.lip} 264,${P.lip} H${P.cx} ${at(P.lip, y - 5, (q) => `L${r2(faceX(q))},${r2(q)}`)} Q${r2(x)},${r2(y)} ${r2(x + 5)},${r2(boreY(x + 5))} ${at(x + 5, P.xs, (q) => `L${r2(q)},${r2(boreY(q))}`)} H510 Z` },
    flA: line(0.14),
    flB: line(0.32),
    flC: line(0.5),
    slotP: op(load * (0.3 + (0.7 * dp) / P.dp[3])), // the gas in the slot: denser when the drop is larger
    ghost: op(on(1, 0.42, 0.5)),
    stepL: { y1: r2(yc), y2: r2(y) },
    exC: { x1: r2(204 + c), y1: r2(yc), y2: r2(yc) },
    exA: { x2: r2(x - 3), y1: r2(y), y2: r2(y) },
    load: op(load),
    lowB: { d: `M${r2(x + 5)},${r2(boreY(x + 5))} ${at(x + 5, x + 62, (q) => `L${r2(q)},${r2(boreY(q))}`)}`, opacity: r2(0.35 + (0.65 * dp) / P.dp[3]) },
    ldF: { x2: r2(faceX(150) + 3) },
    ldB: { x2: r2(x + 48), y2: r2(boreY(x + 48) - 3) },
    fA: { x1: r2(faceX(128) - 24), x2: r2(faceX(128) - 1.5) },
    fB: { x1: r2(faceX(156) - 24), x2: r2(faceX(156) - 1.5) },
    fC: { x1: r2(faceX(184) - 24), x2: r2(faceX(184) - 1.5) },
    rows: op(out),
    cmp: op(on(2, 0.72, 0.8)),
    chart: op(inn),
    box: op(inn),
    lnA: { d: sptLine(sptAsrm, t) },
    lnS: { d: sptLine(P.srmu, tS) },
    dA: { cx: sptX(t), cy: sptY(sptAt(sptAsrm, t)) },
    dS: { cx: sptX(tS), cy: sptY(sptAt(P.srmu, tS)) },
    nmA: op(on(3, 0.76, 0.82)),
    nmS: op(on(3, 0.38, 0.44)),
  };
  [14, 34, 54].forEach((q, i) => {
    const yb = boreY(x + q) + 3;
    st[`b${'ABC'[i]}`] = { x1: r2(x + q), x2: r2(x + q), y1: r2(yb + La), y2: r2(yb) };
  });
  bars.forEach((v, i) => {
    st[`row${i}`] = op(clamp01(v * 4));
    st[`bar${i}`] = { width: r2(P.bar.k * P.dp[i] * v) };
    st[`val${i}`] = op(v === 1 ? 1 : 0);
  });
  return st;
}

// ---------------------------------------------------------------------------------------------------------------------
// 94. O-rings absorb the test gas: a joint with no leak loses pressure in a decay test (make/leak-testing)
// ---------------------------------------------------------------------------------------------------------------------
// The test of the leak-testing worked example (LEAK: 12 cm³, nitrogen at 700 kPa gauge, a 600 s soak, holds of 600 s
// and 1980 s) on a joint with no leak path. For this example only, both seals are nitrile (NBR) rings of the size in
// HELIUM (AS568-379, 4.27 mm gland, 300 mm bore). Nitrogen in NBR: S = 11.0 mol/(m³·MPa), D = 1.14 × 10⁻¹¹ m²/s (Jung
// et al., Sensors 22, 1141, 2022, Table 1; room temperature, 1.5 to 10 MPa, uptake proportional to pressure up to
// 9 MPa; used here at 0.7 MPa). The gas goes less than 0.5 mm into a ring of about 5 mm, so the face is a
// semi-infinite solid: Δp = 2·S·R·T·Δp_N2·(A/V)·√(D·t/π) (Crank). A is a flat face, gland depth × circumference, one
// for each ring; the real face bulges and is larger. Δp_N2 is the gauge pressure: the nitrogen is added to the air of the
// space, and the ring is in balance with that air at the start. Not included: water vapour that leaves the rubber, and
// slow movement of the rings (1 mm³ of volume is 67 Pa). The pressure is corrected for temperature.
export const UPTAKE = {
  ms: [7000, 8000, 8000, 10000],
  S: 11.0e-6, // mol/(m³·Pa): nitrogen in NBR, Jung et al. (2022), Table 1
  D: 1.14e-11, // m²/s, the same table
  R: 8.314462618, // J/(mol·K), as R of leak.ts
  K: 0.3e-15, // m²/(s·hPa): nitrogen in Viton A, the value Sturm et al. (2004), para. 13, use for their O-rings
  dif: 0.1, // a difference between the rings of the two joints, for step 4: an example
  leak: 2, // the joint under test in step 4 leaks 2 times the allowable: for illustration only
  chart: { x0: 504, x1: 832, y0: 288, y1: 82, pMax: 1700 }, // Pa
  skin: { mm: 0.6, n: 7 }, // the drawn depth of the rubber, 7 gradient stops
};
/** The nitrogen face of the two rings, m²: gland depth × mean circumference of the gland, for each ring. */
export const ruArea = () => 2 * HELIUM.gland * 1e-3 * Math.PI * (HELIUM.bore - HELIUM.gland) * 1e-3;
/** The rise of the nitrogen pressure at the fill (Pa), which drives the uptake: the gauge pressure. */
export const ruDrive = () => LEAK.pAbs - P_ATM;
/** Pressure (Pa) that the rubber has taken out of a volume V (m³) at t (s) after the fill, NBR. */
export const ruTaken = (t: number, V = LEAK.V) =>
  ((2 * UPTAKE.S * UPTAKE.R * LEAK.T * ruDrive() * ruArea()) / V) * Math.sqrt((UPTAKE.D * Math.max(0, t)) / Math.PI);
/** The fall (Pa) in a hold of t (s) that starts after the soak. No leak path. */
export const ruFall = (t: number, soak = LEAK.soak, V = LEAK.V) => ruTaken(soak + t, V) - ruTaken(soak, V);
/** The fall (Pa) in the time t (s) from a leak at the allowable rate. */
export const ruAllow = (t: number, V = LEAK.V) => (LEAK.allow * P_ATM * 1e-6 * t) / V;
/** The uptake read as a leak, as a multiple of the allowable. */
export const ruRead = (t: number, soak = LEAK.soak, V = LEAK.V) => ruFall(t, soak, V) / ruAllow(t, V);
/** The uncertainty of one corrected hold, as a multiple of the allowable: leakResult() of section 27. */
export const ruUnc = (t: number) => leakResult(t).dq / LEAK.allow;
/** Depth (mm) at which the nitrogen added is one tenth of that at the face: erfc(1.163) = 0.1. */
export const ruDepth = (t: number) => 2 * 1.163 * Math.sqrt(UPTAKE.D * Math.max(0, t)) * 1e3;
/** A lower bound of the same fall in FKM (Pa): K of Sturm et al. and, for D, their helium value K/S. No nitrogen D for
 *  FKM was found. Nitrogen is slower than helium in NBR and EPDM (Jung et al.), and the uptake goes as K/√D. */
export const ruFkm = (t: number, soak = LEAK.soak, V = LEAK.V, K = UPTAKE.K, D = HELIUM.cases[0].D) => {
  const f = (s: number) => ((2 * (K / 100) * P_ATM * ruDrive() * ruArea()) / V) * Math.sqrt(s / (Math.PI * D)); // K/100: per Pa
  return f(soak + t) - f(soak);
};
/** The fall (Pa) from an increase dV (m³) of the test volume, for example when a ring moves. */
export const ruMove = (dV: number, V = LEAK.V) => (LEAK.pAbs * dV) / V;
export const ruX = (t: number) => {
  const C = UPTAKE.chart;
  return C.x0 + ((C.x1 - C.x0) * t) / LEAK.long;
};
export const ruY = (p: number) => {
  const C = UPTAKE.chart;
  return C.y0 - ((C.y0 - C.y1) * p) / C.pMax;
};
/** The path of a fall from the start of the hold to t (s). */
export const ruPath = (f: (t: number) => number, t: number) => {
  const n = Math.max(1, Math.ceil(t / 60));
  let d = '';
  for (let i = 0; i <= n; i++) d += `${i ? ' L' : 'M'}${r2(ruX((t * i) / n))},${r2(ruY(f((t * i) / n)))}`;
  return d;
};
const ruBad = (t: number) => ruFall(t) + UPTAKE.leak * ruAllow(t); // the joint under test: uptake and leak
const RU_TEXT = ['No leak: the rings absorb gas', 'The hold reads it as a leak', 'A longer hold does not remove it', 'Subtract a known-good joint'];

export function uptake(p: number[]): State {
  const k = stageOf(p);
  const u = p[k] ?? 1;
  const { soak, hold, long } = LEAK;
  let ts = soak; // s after the fill: the nitrogen in the rubber
  let t = 0; // s of the hold: the curve of the joint with no leak
  let tb = 0; // s of the hold: the joint under test
  let gas = 1;
  let v1 = 1; // the result after 10 min
  let v2 = 0; // after 33 min
  let v3 = 0; // the difference
  let skin = 1; // the shade in the rings: it fades out and in when the second joint takes the place of the first
  let face = 1; // the shade at the face comes up at the start of the soak
  let rd: string;
  const min = (s: number) => `${Math.floor(s / 60 + 1e-6)} min`; // full minutes: a hold reads 10 min only when it is complete
  const f1 = (x: number) => x.toFixed(1);
  if (k === 0) {
    gas = ease(seg(u, 0, 0.12));
    ts = soak * seg(u, 0.12, 0.85);
    face = ease(seg(u, 0.12, 0.2));
    v1 = 0;
    rd = u < 0.12 ? 'nitrogen fills the space between the seals' : `soak ${min(ts)} · nitrogen ${ruDepth(ts).toFixed(2)} mm into the rubber`;
  } else if (k === 1) {
    t = hold * seg(u, 0.05, 0.7);
    ts = soak + t;
    v1 = ease(seg(u, 0.74, 0.84));
    rd = u < 0.74 ? `hold ${min(t)} · fall ${Math.round(ruFall(t))} Pa · no leak path` : `10 min: reads ${f1(ruRead(hold))} ± ${f1(ruUnc(hold))}× the allowable · no leak path`;
  } else if (k === 2) {
    t = lerp(hold, long, seg(u, 0.05, 0.7));
    ts = soak + t;
    v2 = ease(seg(u, 0.74, 0.84));
    rd = u < 0.74 ? `hold ${min(t)} · fall ${Math.round(ruFall(t))} Pa · no leak path` : `33 min: reads ${f1(ruRead(long))} ± ${f1(ruUnc(long))}× the allowable · no leak path`;
  } else {
    t = long;
    v2 = 1;
    skin = u < 0.06 ? 1 - ease(seg(u, 0, 0.05)) : ease(seg(u, 0.07, 0.12));
    tb = long * seg(u, 0.12, 0.66);
    ts = soak + (u < 0.06 ? long : tb); // the second joint starts from the same soak
    v3 = ease(seg(u, 0.74, 0.84));
    if (u < 0.12) rd = 'a second joint: same type of rings, same timing';
    else if (u < 0.74) rd = `second joint, hold ${min(tb)} · fall ${Math.round(ruBad(tb))} Pa`;
    else rd = `difference ${f1(UPTAKE.leak)} ± ${f1(Math.SQRT2 * ruUnc(long))}× the allowable: reject`;
  }
  const st: State = { stat: { text: RU_TEXT[k] }, rd: { text: rd } };
  // the nitrogen added in the skin of each ring; the two gradients share these stops
  const n = UPTAKE.skin.n;
  for (let i = 0; i < n; i++) {
    const x = (UPTAKE.skin.mm * i) / (n - 1);
    const c = ts <= 0 ? 0 : hlErfc((x * 1e-3) / (2 * Math.sqrt(UPTAKE.D * ts)));
    st[`ruG${i}`] = { 'stop-opacity': r2(0.9 * skin * face * c) };
  }
  st.ruGas = { opacity: r2(gas * skin) };
  st.ruGasT = { opacity: r2(gas * skin) };
  st.ruC = { d: ruPath(ruFall, t), opacity: t > 0 ? 1 : 0 };
  st.ruDot = { cx: r2(ruX(t)), cy: r2(ruY(ruFall(t))), opacity: k === 0 ? 0 : k === 1 ? r2(ease(seg(u, 0.02, 0.06))) : 1 };
  st.ruB = { d: ruPath(ruBad, tb), opacity: tb > 0 ? 1 : 0 };
  st.ruBDot = { cx: r2(ruX(tb)), cy: r2(ruY(ruBad(tb))), opacity: k === 3 ? r2(ease(seg(u, 0.1, 0.14))) : 0 };
  // the name of the first curve stands at the dot in step 2, and at the end of the curve after step 3
  st.ruNo1 = { opacity: k === 1 ? r2(v1) : k === 2 ? r2(1 - ease(seg(u, 0, 0.05))) : 0 };
  st.ruNo = { opacity: k === 2 ? r2(v2) : k === 3 ? r2(1 - ease(seg(u, 0, 0.05))) : 0 };
  st.ruGood = { opacity: r2(k === 3 ? ease(seg(u, 0.05, 0.1)) : 0) };
  st.ruTest = { opacity: r2(v3) };
  st.ruPathL = { opacity: r2(k === 3 ? ease(seg(u, 0.1, 0.16)) : 0) };
  st.ruV1 = { opacity: r2(v1) };
  st.ruV2 = { opacity: r2(v2) };
  st.ruV3 = { opacity: r2(v3) };
  return st;
}

export const STATES = { cartfire, chargespring, skirt, geodesic, loop, beach, rank, thermwave, datumdof, dashpot, corner, index, untested, burnback, oneburn, cylinder, pcg, hbake, lbb, bolt, oring, galv, mmc, insul, vib, loose, shell, recov, plume, goodman, lift, taylor, modes, cool, proof, net, weld, quench, rain, lag, edge, leak, harden, head, sliver, shift, mkt, lay, grid, allow, overage, guard, hotcold, felicity, port, truess, stand, flaws, torq, girth, rays, share, flap, seat, insert, ptz, pshock, slip, potbox, hip, settle, almen, flimit, crook, scc, hotfit, prying, impact, rolled, curl, wetface, fretting, pins, anod, crev, vent, grind, lobe, ipulse, slock, dish, ringdown, wetpath, chill, sweat, cure, melt, blister, wedge, chatter, tstep, helium, freeze, filmscan, slotport, uptake };
