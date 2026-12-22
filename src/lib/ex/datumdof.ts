// Six degrees of freedom and three datums (drawing/datums-and-position): the closure comes down on a plate at the three
// high points of its face, a ring centres its pilot, a pin stops the turn. Then the order changes: the short pilot
// takes the tilt, and the wide face lifts. A half section in 3D: every point goes through one small rigid motion and one
// parallel projection. Units of the drawing: px. Tilt and clearances are drawn larger than real.
import { ease, lerp, r2, seg, type State } from '../explainer.ts';
import { boltCircle } from '../datums.ts';
import { tiltOffset } from '../stack.ts';

type P3 = [number, number, number];
export const DDOF = {
  ms: [5200, 4600, 4200, 5000],
  cx: 268, cy: 236, el: 28, // the axis, the level of face A, and the elevation of the view (degrees)
  k: 1.25, // px per mm across the part
  n: 30, bc: 285, // the closure of the page: 30 holes on a ⌀285 circle
  R: { flange: 194, bore: 94, boss: 122, pilot: 160 }, // radii
  z: { flange: 30, boss: 44, pilot: -30 }, // heights over face A
  hole: 6.9, dowel: 5.6, azC: 60, // hole radii, and the direction of the dowel hole
  plate: { ri: 174, ro: 240, t: 10 },
  ring: { ri: 161.6, ro: 206, t: 17, top: -11.5, low: -64, ch: 9 },
  pin: { r: 4.2, len: 78, up: 82, down: -12 },
  high: { r: 184, az: [30, 150, 270] }, // the three high points
  lean: 0.075, // the pilot is not square to the face, drawn much larger than real
  // for this example only: the pilot is 0.02 out of square over a length of 20 mm
  sq: 0.02, len: 20,
};
const D = DDOF;
const rad = (a: number) => (a * Math.PI) / 180;
const SY = Math.sin(rad(D.el)), SZ = Math.cos(rad(D.el));
/** The lift (mm) of the face across the bolt circle when the short pilot sets the direction. */
export const ddLift = tiltOffset(D.sq, D.len, D.bc);
/** The same error when the wide face sets the direction: the lean (mm) of the pilot over its own length. */
export const ddLean = tiltOffset(D.sq, D.len, D.len);

export const ddXY = ([x, y, z]: P3): [number, number] => [D.cx + x, D.cy - y * SY - z * SZ];
const f1 = (v: number) => (Math.round(v * 10) / 10 + 0).toString();
const line = (p: P3[]) => p.map((q) => { const [x, y] = ddXY(q); return `${f1(x)},${f1(y)}`; }).join(' L');
const poly = (p: P3[]) => `M${line(p)} Z`;

export interface Pose { tx: number; ty: number; tz: number; b: number; c: number; th: number }
/** One small rigid motion: a tilt (slopes b along x and c along y), and then a translation. */
export const ddMove = (q: Pose) => ([x, y, z]: P3): P3 => [x + q.tx - q.b * z, y + q.ty - q.c * z, z + q.tz + q.b * x + q.c * y];
/** The plane through given heights over the three high points. */
export const ddPlane = (h: number[]) => {
  const R = D.high.r;
  return { tz: (h[0] + h[1] + h[2]) / 3, b: (h[0] - h[1]) / (2 * R * Math.cos(Math.PI / 6)), c: ((h[0] + h[1]) / 2 - h[2]) / (1.5 * R) };
};
const N = 30;
/** The rear half of a circle, from the right to the left. The front half is cut away. */
const half = (r: number, z: number, back = false): P3[] =>
  Array.from({ length: N + 1 }, (_, i) => { const a = (Math.PI * (back ? N - i : i)) / N; return [r * Math.cos(a), r * Math.sin(a), z] as P3; });
const annulus = (ro: number, ri: number, z: number) => [...half(ro, z), ...half(ri, z, true)];
const id = (p: P3) => p;
/** The gauge plate: its top face, and the two cut faces. */
export const ddPlate = (() => {
  const { ri, ro, t } = D.plate;
  const cut = (s: 1 | -1) => poly([[s * ri, 0, 0], [s * ro, 0, 0], [s * ro, 0, -t], [s * ri, 0, -t]]);
  return { top: poly(annulus(ro, ri, 0)), cut: `${cut(1)} ${cut(-1)}` };
})();
/** The ring at the level z = top. */
const ringCut = (top: number) => {
  const { ri, ro, t, ch } = D.ring;
  const cut = (s: 1 | -1) => poly([[s * (ri + ch * 0.55), 0, top], [s * ro, 0, top], [s * ro, 0, top - t], [s * ri, 0, top - t], [s * ri, 0, top - ch]]);
  return `${cut(1)} ${cut(-1)}`;
};
/** The closure in the pose q: cut faces, top faces, the wall of the opening, and the holes. */
export const ddClosure = (q: Pose) => {
  const m = ddMove(q), { R, z } = D;
  const lean = ([x, y, h]: P3): P3 => (h < 0 ? [x + D.lean * h, y, h] : [x, y, h]); // the pilot is not square
  const at = (p: P3[], g = lean) => poly(p.map((v) => m(g(v))));
  const cut = (s: 1 | -1) => at([
    [s * R.bore, 0, z.boss], [s * (R.boss - 3), 0, z.boss], [s * R.boss, 0, z.boss - 3], [s * R.boss, 0, z.flange], [s * (R.flange - 3), 0, z.flange], [s * R.flange, 0, z.flange - 3],
    [s * R.flange, 0, 0], [s * R.pilot, 0, 0], [s * R.pilot, 0, z.pilot + 4], [s * (R.pilot - 4), 0, z.pilot], [s * R.bore, 0, z.pilot],
  ]);
  const small = (az: number, r: number) => {
    const c = [D.bc / 2 * D.k * Math.cos(az), D.bc / 2 * D.k * Math.sin(az)];
    return at(Array.from({ length: 16 }, (_, i) => [c[0] + r * Math.cos((Math.PI * i) / 8), c[1] + r * Math.sin((Math.PI * i) / 8), z.flange] as P3), id);
  };
  const th = rad(q.th);
  return {
    cut: `${cut(1)} ${cut(-1)}`,
    top: at(annulus(R.flange, R.boss, z.flange)),
    boss: at(annulus(R.boss, R.bore, z.boss)),
    wall: at([...half(R.bore, z.boss), ...half(R.bore, z.pilot, true)]),
    holes: boltCircle(D.n, 1, 6).filter((h) => h.a < Math.PI).map((h) => small(h.a + th, D.hole)).join(' '),
    dowel: small(rad(D.azC) + th, D.dowel),
    c: ddXY(m([D.bc / 2 * D.k * Math.cos(rad(D.azC) + th), D.bc / 2 * D.k * Math.sin(rad(D.azC) + th), z.flange])),
    faceA: ddXY(m([-R.flange + 7, 0, 9])),
    pilotB: ddXY(m([-R.bore - 22, 0, z.pilot + 9])),
    flange: ddXY(m([-R.flange * Math.cos(rad(62)) * 0.86, R.flange * Math.sin(rad(62)) * 0.86, z.flange])),
    gap: ddXY(m([(D.bc / 2) * D.k, 0, 0])),
  };
};

/** The pose, the ring and the pin at each moment. */
export function ddPose(pr: number[]) {
  const [u1 = 1, u2 = 1, u3 = 1, u4 = 1] = pr;
  // 1: down on the three high points, one after the other. Then it still slides and turns.
  const h = [[50, 0.3], [58, 0.4], [66, 0.5]].map(([v, e]) => v * (1 - ease(seg(u1, 0.04, e))));
  const w = ease(seg(u1, 0.54, 1));
  const free = { tx: -9 * Math.sin(1.5 * Math.PI * w), ty: 7 * Math.sin(2 * Math.PI * w), th: -5 * Math.sin(1.5 * Math.PI * w) };
  // 2: the chamfer of the ring pushes the pilot to the centre
  const top = lerp(D.ring.low, D.ring.top, ease(seg(u2, 0.05, 0.6)));
  const q = seg(top, -30, -19);
  const mid = -D.lean * (D.ring.top - D.ring.t / 2 - 2); // the offset that puts the leaning pilot in the middle of the ring
  const turn = 5 * (1 - Math.cos(2 * Math.PI * ease(seg(u2, 0.64, 1))));
  // 3: turn until the dowel hole is under the pin
  const align = ease(seg(u3, 0.06, 0.36));
  const drop = ease(seg(u3, 0.4, 0.74));
  // 4: the pilot sets the direction, and the face lifts on one side
  const t = ease(seg(u4, 0.24, 0.66));
  const P = ddPlane(h), b = P.b + D.lean * t;
  const pose: Pose = {
    tx: lerp(lerp(free.tx, mid, q), 0, t), ty: free.ty, tz: P.tz + D.lean * t * D.R.flange, b, c: P.c,
    th: (free.th - (u2 > 0 ? turn : 0)) * (1 - align),
  };
  return { pose, top, q, h, drop, t };
}

const STAT = ['The face comes down on three high points', 'The ring puts the pilot on the centre', 'The pin stops the turn', 'Pilot first: the short pilot sets the tilt'];
/** The datum that stops each freedom: in the order of the assembly, and with the pilot first. */
export const DD_BY = { Tx: ['B', 'B'], Ty: ['B', 'B'], Tz: ['A', 'A'], Rx: ['A', 'B'], Ry: ['A', 'B'], Rz: ['C', 'C'] } as const;

export function datumdof(pr: number[]): State {
  const [u1 = 1, u2 = 1, u3 = 1, u4 = 1] = pr;
  const k = u4 > 0 ? 3 : u3 > 0 ? 2 : u2 > 0 ? 1 : 0;
  const { pose, top, q, t } = ddPose(pr);
  const c = ddClosure(pose);
  const ez = (a: number, b: number, u: number) => ease(seg(u, a, b));
  // how much of each freedom is gone
  const g = { Tz: ez(0.28, 0.34, u1), Rx: ez(0.38, 0.44, u1), Ry: ez(0.48, 0.54, u1), Tx: q, Ty: q, Rz: ez(0.66, 0.76, u3) };
  const left = Object.values(g).filter((v) => v < 0.99).length;
  const swap = u4 > 0.2 ? 1 : 0;
  const cell = (n: keyof typeof g) => ({ on: { opacity: r2(1 - 0.72 * g[n]), stroke: g[n] > 0.99 ? 'var(--rd-muted)' : 'var(--rd-accent)' }, by: { text: DD_BY[n][swap] }, box: { opacity: r2(seg(g[n], 0.55, 1)) }, fr: { opacity: r2(1 - seg(g[n], 0, 0.45)) } });
  const C = { Tx: cell('Tx'), Ty: cell('Ty'), Tz: cell('Tz'), Rx: cell('Rx'), Ry: cell('Ry'), Rz: cell('Rz') };
  const pinZ = lerp(D.pin.up, D.pin.down, ez(0.4, 0.74, u3));
  const [pcx, pcy] = ddXY([(D.bc / 2) * D.k * Math.cos(rad(D.azC)), (D.bc / 2) * D.k * Math.sin(rad(D.azC)), 0]);
  // the pin goes behind the wall of its hole: the part below the top face of the flange is hidden
  const pinTop = pcy - (pinZ + D.pin.len) * SZ, pinBot = Math.min(pcy - pinZ * SZ, c.c[1]);
  const live = (i: number) => (k === 3 ? 0 : k === i ? 1 : 0);
  const ring = r2(D.cy - (top - 8) * SZ);
  return {
    stat: { text: STAT[k] },
    rd: {
      text: k < 3 ? (left === 0 ? 'nothing can move: 0 of 6 are free' : `${left} of 6 can still move`)
        : t < 0.02 ? 'the same closure, the datums in a new order' : `the face lifts ${(ddLift * t).toFixed(2)} mm, for this example only`,
    },
    ringtop: { d: poly(annulus(D.ring.ro, D.ring.ri + 5, top)) },
    ring: { d: ringCut(top) }, ringh: { d: ringCut(top) },
    wall: { d: c.wall }, wallr: { d: c.wall }, top: { d: c.top }, tops: { d: c.top }, boss: { d: c.boss },
    cut: { d: c.cut }, cuth: { d: c.cut },
    clip: { d: c.top }, holes: { d: c.holes }, dowel: { d: c.dowel },
    pin: { d: `M${f1(pcx - D.pin.r)},${f1(pinTop)} H${f1(pcx + D.pin.r)} V${f1(Math.max(pinTop, pinBot - 4))} L${f1(pcx + 1.6)},${f1(pinBot)} H${f1(pcx - 1.6)} L${f1(pcx - D.pin.r)},${f1(Math.max(pinTop, pinBot - 4))} Z`, opacity: r2(ez(0, 0.12, u3)) },
    pinc: { cy: r2(pinTop), opacity: r2(ez(0, 0.12, u3)) },
    pinl: { opacity: r2(ez(0.02, 0.14, u3)), transform: `translate(0 ${r2(pinTop)})` },
    hpA: { opacity: r2(0.3 + 0.7 * g.Tz * (1 - t)) }, hpB: { opacity: r2(0.3 + 0.7 * g.Rx * (1 - t)) }, hpC: { opacity: r2(0.3 + 0.7 * g.Ry * (1 - t)) },
    hpl: { opacity: r2(1 - t) },
    lbA: { x2: r2(c.faceA[0]), y2: r2(c.faceA[1]) }, lbAd: { cx: r2(c.faceA[0]), cy: r2(c.faceA[1]) },
    lbB: { x2: r2(c.pilotB[0]), y2: r2(c.pilotB[1]) }, lbBd: { cx: r2(c.pilotB[0]), cy: r2(c.pilotB[1]) },
    lbC: { x2: r2(c.c[0] + 4), y2: r2(c.c[1]) }, lbCd: { cx: r2(c.c[0] + 4), cy: r2(c.c[1]) },
    lbR: { y2: ring }, lbRd: { cy: ring },
    lift: { d: `M${r2(c.gap[0])},${r2(D.cy - 1)} V${r2(Math.min(D.cy - 1.5, c.gap[1] + 1))}`, opacity: r2(ez(0.45, 0.6, u4)) },
    liftl: { opacity: r2(ez(0.5, 0.66, u4)) }, liftv: { text: `${(ddLift * t).toFixed(2)} mm` },
    edge: { opacity: r2(ez(0.5, 0.66, u4)) },
    onTx: C.Tx.on, onTy: C.Ty.on, onTz: C.Tz.on, onRx: C.Rx.on, onRy: C.Ry.on, onRz: C.Rz.on,
    byTx: C.Tx.by, byTy: C.Ty.by, byTz: C.Tz.by, byRx: C.Rx.by, byRy: C.Ry.by, byRz: C.Rz.by,
    boxTx: C.Tx.box, boxTy: C.Ty.box, boxTz: C.Tz.box, boxRx: C.Rx.box, boxRy: C.Ry.box, boxRz: C.Rz.box,
    frTx: C.Tx.fr, frTy: C.Ty.fr, frTz: C.Tz.fr, frRx: C.Rx.fr, frRy: C.Ry.fr, frRz: C.Rz.fr,
    fA: { opacity: live(0) }, fB: { opacity: live(1) }, fC: { opacity: live(2) },
    ok: { opacity: r2(ez(0.05, 0.2, u4)) }, bad: { opacity: r2(ez(0.05, 0.2, u4)) },
  };
}
