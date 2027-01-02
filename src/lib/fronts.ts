// Six ways to close the front of the same motor, and the end ring in four forms, as outlines in mm: /motor/closures/ draws and weighs them. x is the axis, with the front at negative x and the plain tube from x = 0; r is the radius.
// The sizes come from src/lib/closures.ts for one sample: a 200 mm D6AC case at a MEOP of 15 MPa, with a burst factor of 1.5 and 5% more for each joint. Steel 1520 MPa, closure of 7075-T6 at 570 MPa, pins 1220 MPa.
import { dishedThickness, endLoad, flangeRow, flatEndThickness, plateThickness, RING_RUNOUT, type RingSide } from './closures.ts';
import { BOLT_AREA } from './game/stock.ts';

export type Pt = [x: number, r: number];
export type Part = 'case' | 'closure' | 'hold' | 'plug' | 'insulation' | 'propellant' | 'gap';
export interface Shape { part: Part; o: Pt[]; once?: true } // once: one of a row round the axis (a bolt, a pin), not a body of revolution
export interface Front { key: string; shapes: Shape[]; seals: [x: number, r: number, radius: number][]; hardware: number /* kg of bolts or pins */ }

export const SAMPLE = { D: 200, wall: 1.65, meop: 15, p: 15 * 1.5 * 1.05, steel: 1520, al: 570, pin: 1220, bolt: 1040, nu: 0.33 };
const W = SAMPLE.D / 2, R = W - SAMPLE.wall, ds = 2 * R, FAR = 64, LINE = R - 3, HOLE = 24, SEAT = 38, { PI, sqrt, sin, cos, acos } = Math;
/** The bolts of the flange, by the same rule as in the game. */
const ROW = flangeRow({ D: SAMPLE.D, ds, p: SAMPLE.p, bolts: Object.entries(BOLT_AREA).map(([size, area]) => ({ size: +size, area, uts: SAMPLE.bolt })) });
/** The sizes that carry the load. The ring is as high as it must be not to tip, and the pins and bolts are the smallest rows that hold: the test checks them. */
export const SIZES = {
  load: endLoad(SAMPLE.p, ds) / 1000, lid: plateThickness(SAMPLE.p, ds, SAMPLE.al, SAMPLE.nu), dish: dishedThickness(SAMPLE.p, ds, SAMPLE.al), flat: flatEndThickness(SAMPLE.p, ds, SAMPLE.steel), plug: plateThickness(SAMPLE.p, HOLE + SEAT, SAMPLE.al, SAMPLE.nu),
  ring: { h: 8.1, g: 2.05, rise: 3 }, thread: { Le: 12, pitch: 2, rise: 4 }, pins: { n: 20, d: 8, rise: 2, skirt: 8 }, bolts: { n: ROW.n, d: ROW.size, area: BOLT_AREA[ROW.size], flange: ROW.wide },
};
const box = (a: number, b: number, r0: number, r1: number): Pt[] => [[a, r0], [b, r0], [b, r1], [a, r1]];
/** A quarter ellipse about (c, 0) from the angle q0 to q1; 0 is the rim, and the front is at 90°. */
const arc = (c: number, a: number, b: number, q0: number, q1: number, n = 40): Pt[] => Array.from({ length: n + 1 }, (_, i) => { const q = q0 + ((q1 - q0) * i) / n; return [c - a * sin(q), b * cos(q)]; });
/** A run-out: from one radius to the other without a corner. */
const ease = (x0: number, r0: number, x1: number, r1: number, n = 14): Pt[] => Array.from({ length: n + 1 }, (_, i) => { const u = i / n; return [x0 + (x1 - x0) * u, r0 + (r1 - r0) * u * u * (3 - 2 * u)]; });
const lining = (x: number): Shape => ({ part: 'insulation', o: box(x, FAR, LINE, R) }), face: Shape = { part: 'insulation', o: box(0, 6, HOLE, LINE) };
const charge = (x = 10): Shape => ({ part: 'propellant', o: [[x, 35], [FAR, 35], [FAR, LINE], [x + 1, LINE], [x, LINE - 1]] });
/** The plug of the igniter port: its outer face stands `plug` in front of x, and its spigot fills a plate that is t thick. */
const port = (x: number, t: number): Shape => ({ part: 'plug', o: [[x - SIZES.plug, 0], [x - SIZES.plug, SEAT - 1], [x, SEAT - 1], [x, HOLE - 0.2], [x + Math.min(t, 8), HOLE - 0.2], [x + Math.min(t, 8), HOLE - 5], [x, HOLE - 5], [x, 0]] });
const portSeal = (x: number): [number, number, number] => [x + 1.3, HOLE + 5, 1.7];
/** The rim of a lid in the bore: two O-ring grooves, and the front face at x. */
const rim = (b = R): Pt[] => [[-16.6, b - 0.2], [-16.6, b - 4], [-11.4, b - 4], [-11.4, b - 0.2], [-9, b - 0.2], [-9, b - 4], [-3.8, b - 4], [-3.8, b - 0.2], [-1, b - 0.2], [0, b - 1.2]];
const rimSeals = (b = R): [number, number, number][] => [[-14, b - 2.05, 1.95], [-6.4, b - 2.05, 1.95]];
/** The wall of the case with its ring outside: from `front` to the run-out. inner: the bore from the front, if it is not plain. */
const ringed = (front: number, rise: number, inner: Pt[] = [[front, R]], full = 3): Pt[] => [...inner, [FAR, R], [FAR, W], ...ease(full + RING_RUNOUT.outside * rise, W, full, W + rise), [front, W + rise]];

function dome(): Front {
  const b = R / 2, q = acos(HOLE / R), t = SAMPLE.wall, qo = acos(43 / (R + t)), y = -b * sin(q);
  return { key: 'dome', hardware: 0, seals: [portSeal(y - 5)], shapes: [
    { part: 'insulation', o: [...arc(0, b, R, 0, q), ...arc(0, b - 5, LINE, acos(HOLE / LINE), 0), [FAR, LINE], [FAR, R]] },
    { part: 'case', o: [...arc(0, b, R, q, 0), [FAR, R], [FAR, W], ...arc(0, b + t, R + t, 0, qo), [y - 5, SEAT + 1], [y - 5, HOLE]] }, port(y - 5, 5), charge()] };
}
function flat(): Front {
  const t = SIZES.flat, c = 8, round = Array.from({ length: 11 }, (_, i): Pt => { const q = (i * PI) / 20; return [c - c * sin(q), R - c + c * cos(q)]; }), out = R + t;
  return { key: 'flat', hardware: 0, seals: [portSeal(-t)], shapes: [
    { part: 'insulation', o: [[0, HOLE], [6, HOLE], [6, 87], [9, 93], [14, LINE], [FAR, LINE], [FAR, R], ...round] },
    { part: 'case', o: [[-t, HOLE], [-t, out - 2], [-t + 2, out], [c, out], ...ease(c, out, 42, W).slice(1), [FAR, W], [FAR, R], ...round, [0, HOLE]] }, port(-t, t), charge(14)] };
}
function lockring(): Front {
  const t = SIZES.lid, { h, g, rise } = SIZES.ring, x = -t - h, end = x - h, face0 = -t; // the ring stands in front of the lid
  return { key: 'ring', hardware: 0, seals: [...rimSeals(), portSeal(face0)], shapes: [lining(0), face, { part: 'case', o: ringed(end, rise, [[end, R], [x - 0.1, R], [x - 0.1, R + g + 0.2], [face0, R + g + 0.2], [face0, R]]) },
    { part: 'closure', o: [[face0, HOLE], [face0, R - 0.2], ...rim(), [0, HOLE]] }, { part: 'hold', o: box(x, face0, R - 6, R + g) }, port(face0, t), charge()] };
}
function thread(): Front {
  const t = SIZES.lid, { Le, pitch, rise } = SIZES.thread, x = -t - 1.6, n = Le / pitch, deep = 0.61 * pitch, teeth = (up: number): Pt[] => Array.from({ length: n }, (_, i): Pt[] => [[x + pitch * i, R + deep + up], [x + pitch * (i + 0.5), R + up]]).flat();
  return { key: 'thread', hardware: 0, seals: [[-5.9, R - 2.05, 1.95], portSeal(x)], shapes: [lining(0), face, { part: 'case', o: ringed(x, rise, [...teeth(0), [x + Le, R + deep], [x + Le + 2, R + deep], [x + Le + 2, R]]) },
    { part: 'closure', o: [[x, HOLE], ...teeth(-0.15), [x + Le, R - 2], [x + Le + 2, R - 2], [-9.5, R - 0.2], [-8.5, R - 0.2], [-8.5, R - 4], [-3.3, R - 4], [-3.3, R - 0.2], [-1, R - 0.2], [0, R - 1.2], [0, HOLE]] },
    { part: 'hold', o: [[x, R - 1.6], ...teeth(-0.15), [x + Le, R - 1.6]], once: true }, { part: 'gap', o: box(x, x + 9, 66, 74), once: true }, port(x, t), charge()] };
}
function pins(): Front {
  const t = SIZES.lid, { n, d, rise, skirt } = SIZES.pins, x = -t - 2 * d + 2, end = x - 2 * d, low = R - skirt, bend = Array.from({ length: 10 }, (_, i): Pt => { const q = ((i + 1) * PI) / 20; return [-t - 6 + 6 * cos(q), low - 6 + 6 * sin(q)]; });
  return { key: 'pins', hardware: n * (PI / 4) * d * d * (skirt * (7.85 - 2.81)) * 1e-6, seals: [...rimSeals(), portSeal(-t)], shapes: [lining(0), face, { part: 'case', o: ringed(end, rise) },
    { part: 'closure', o: [[-t, HOLE], [-t, low - 6], ...bend, [end, low], [end, R - 0.2], ...rim(), [0, HOLE]] }, { part: 'hold', o: box(x - d / 2, x + d / 2, low - 1.5, W + rise), once: true }, port(-t, t), charge()] };
}
function bolts(): Front {
  const t = SIZES.dish, { n, d, flange } = SIZES.bolts, F = -11, top = F - 1.5 * d, low = F + 1.3 * d, nut = low + 0.8 * d, c = -14, a = R - 1, b = a / 2, q = acos(HOLE / a), y = c - b * sin(q), hub: Pt[] = [[low + 9, W + 2.5], [low, W + 2.5]], out = W + flange, mid = W + flange - 1.05 * d, head = top - 0.65 * d, wide = 0.87 * d;
  return { key: 'bolts', hardware: n * ((PI / 4) * d * d * (nut + 0.3 * d - top) + 1.45 * (PI / 4) * ((1.65 * d) ** 2) * d) * 7.85e-6, seals: [[F - 1.5, R + 3.2, 1.8], portSeal(y - 5)], shapes: [lining(-4),
    { part: 'insulation', o: [...arc(c, b, a, q, 0), [-4, LINE - 0.4], ...arc(c, b - 6, a - 6, -0.12, acos(HOLE / (a - 6)))] },
    { part: 'case', o: [[-11, R], [FAR, R], [FAR, W], ...ease(low + 27, W, hub[0][0], hub[0][1]), ...hub.slice(1), [low, out], [F, out]] },
    { part: 'closure', o: [...arc(c, b, a, q, 0), [-4, a], [-4, R - 0.2], [F, R - 0.2], [F, out], [top, out], [top, R + 3], ...arc(c, b + t, a + t, 0, acos(46 / (a + t))).filter((p) => p[1] < R + 1 && p[0] < top), [y - 5, SEAT + 2], [y - 5, HOLE]] },
    { part: 'hold', o: [[head, mid - wide], [top, mid - wide], [top, mid - d / 2], [low, mid - d / 2], [low, mid - wide], [nut, mid - wide], [nut, mid - d / 2], [nut + 0.3 * d, mid - d / 2], [nut + 0.3 * d, mid + d / 2], [nut, mid + d / 2], [nut, mid + wide], [low, mid + wide], [low, mid + d / 2], [top, mid + d / 2], [top, mid + wide], [head, mid + wide]], once: true }, port(y - 5, 5), charge()] };
}
export const FRONTS: Front[] = [dome(), flat(), lockring(), thread(), pins(), bolts()];
export const frontOf = (key: string) => FRONTS.find((f) => f.key === key)!;

/** Volume of an outline turned round the axis, mm³ (the theorem of Pappus). */
export function turned(o: Pt[]): number { let v = 0; for (let i = 0; i < o.length; i++) { const [x0, r0] = o[i], [x1, r1] = o[(i + 1) % o.length]; v += (r0 + r1) * (x0 * r1 - x1 * r0); } return Math.abs((PI * v) / 3); }
/** Mass in kg of the metal that a front adds to a plain tube that starts at x = 0, without the insulation. */
export function frontMass(f: Front): number {
  const rho = { case: 7.85e-6, closure: 2.81e-6, plug: 2.81e-6, hold: 7.85e-6 } as Record<string, number>;
  return f.shapes.reduce((s, q) => s + (q.once ? 0 : (rho[q.part] ?? 0) * turned(q.o)), f.hardware) - PI * (W * W - R * R) * FAR * rho.case;
}
/** How far the metal stands in front of the plain tube, and its largest diameter, mm. */
export const frontSpan = (f: Front) => { const o = f.shapes.filter((q) => q.part !== 'insulation' && q.part !== 'propellant').flatMap((q) => q.o); return { length: -Math.min(...o.map((p) => p[0])), width: 2 * Math.max(...f.shapes.filter((q) => q.part === 'case').flatMap((q) => q.o.map((p) => p[1]))) }; };

/** The end ring close by, with a lid on a lock ring in it. line: the middle of the metal that carries the pull along the axis, to the lock ring. */
export interface RingView { key: RingSide | 'skirt'; shapes: Shape[]; seals: Front['seals']; line: Pt[]; step: number }
export const RINGS: RingView[] = (['outside', 'inside', 'both', 'skirt'] as const).map((key) => {
  const side = key === 'skirt' ? 'outside' : key, rise = SIZES.ring.rise, part = side === 'outside' ? 0 : side === 'inside' ? 1 : 0.5, b = R - part * rise, o = W + (1 - part) * rise, run = RING_RUNOUT[side] * rise, x = -SIZES.lid, h = SIZES.ring.h, g = SIZES.ring.g, end = x - 2 * h, full = 3, far = 44, mid = (R + W) / 2;
  const inner: Pt[] = [[end, b], [x - h - 0.1, b], [x - h - 0.1, b + g + 0.2], [x, b + g + 0.2], [x, b], [full, b], ...(part ? ease(full, b, full + run, R) : []), [far, R], [far, W]], top: Pt[] = part < 1 ? ease(full + run, W, full, o) : [];
  const collar: Pt[] = [...ease(20, W, 4, 106), [-44, 106], [-44, 104.4], [-8, 104.4], [-6.8, 103.7], [-8, o], [end, o]];
  return { key, step: part * rise, seals: rimSeals(b), line: [[far, mid], [full + run, mid], [full, b + 0.9], [x - h / 2, b + 0.9]], shapes: [{ part: 'case', o: [...inner, ...(key === 'skirt' ? collar : [...top, [end, o] as Pt])] }, ...(key === 'skirt' ? [{ part: 'gap' as const, o: box(-40.5, -37, 104.3, 106.1), once: true as const }] : []),
    { part: 'closure', o: [[x, 80], [x, b - 0.2], ...rim(b), [0, 80]] }, { part: 'hold', o: box(x - h, x, b - 6, b + g) }] };
});

/** The joint of the lock ring close by, with a ring of the height h: before the load, and with a ring that has tipped by `deg`. The load comes in low on the side of the closure, and the groove holds it high on the other side. */
export function ringJoint(h: number): { shapes: Shape[]; ring: Pt[]; load: Pt; holds: Pt; mid: Pt } {
  const x = -SIZES.lid, { g, rise } = SIZES.ring, end = x - 2 * h;
  return { shapes: [{ part: 'case', o: [[end, R], [x - h - 0.1, R], [x - h - 0.1, R + g + 0.2], [x, R + g + 0.2], [x, R], [-8, R], [-8, W + rise], [end, W + rise]] }, { part: 'closure', o: [[x, 80], [x, R - 0.2], [-8, R - 0.2], [-8, 80]] }], ring: box(x - h, x, R - 4, R + g), load: [x, R - 1.6], holds: [x - h, R + g / 2], mid: [x - h / 2, R - 0.5] };
}
/** The ring that shear and bearing alone ask for, and what ringTips() needs to know of the sample with a ring of the height h: the land of the case is as long as the ring is high. */
export const LOW_RING = 5.1;
export const tipping = (h: number) => ({ a: R, T: SAMPLE.wall + SIZES.ring.rise, g: SIZES.ring.g, h, L: h, caseMat: { uts: SAMPLE.steel, yield: 1310 }, closureMat: { uts: SAMPLE.al, yield: 500 }, ringMat: { uts: 1070, yield: 1000 } });
