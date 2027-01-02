// The shape of the motor as outlines (x, r) in mm. x runs along the axis from the middle of the charge, with the front at −x.
// The picture (src/game/geometry.ts), the mass (mass.ts) and the mesh of the stress view (shell.ts) all start from here, so
// that they show, weigh and load the same motor. No DOM and no three.js.
//
// The motor is drawn for a case of 200 mm, and everything that has no dimension of its own grows with the diameter. Where
// it says "of a 200 mm case", the lengths are those of that drawing: multiply them by sizeOf(d).
import { farOf } from '../grain.ts';
import type { Space } from './chamber.ts';
import { STATIONS, type Station } from './heat.ts';
import { aftInsulOf, caseRi, domeWallOf, endInsulOf, grainOd, insulationZones, liningOd, metalOf, segmentsOf, type MotorDesign } from './motor.ts';
import { setOf, special, volumeOf, wallAt, type Pt } from './nozzlepath.ts';
import { closurePlateOf, closureShape, jointOf, solidsAft, stationsAft, wearing, type Joint } from './nozzleset.ts';
import { at200, nozzlesOf, sizeOf } from './size.ts';
import { holdersOf } from './grid.ts';
import { frontShape, headEndOf, headSpace, type FrontShape, type HeadEnd } from './front.ts';

export type { Pt };
export { closurePlateOf, closureShape, volumeOf, wallAt };
/** `lid`: what closes the front where it is no dome, and `lock`: what holds it there, a spring ring, bolts or pins. Only motors with such a front have them. */
export type PartKey = 'case' | 'insulation' | 'charge' | 'plug' | 'lid' | 'lock' | 'closure' | 'throat' | 'cone' | 'seal' | 'bolts' | 'grid';

const held = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v)), ease = (u: number) => { const v = held(u, 0, 1); return v * v * (3 - 2 * v); }, even = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
export { at200, sizeOf };
const domeDepth = (d: MotorDesign) => 100 * (d.dome ?? 0.5); // of a 200 mm case
/** Depth of the outside of the dome, and the far end of the tube at the head (mm). For another front: how far its plate stands in front of that place. */
export const domeOf = (d: MotorDesign) => { const q = frontShape(d); return q ? { depth: (-d.grainLength / 2 / sizeOf(d) - 10 - (q.lid || q.s.kind === 'flat' ? q.x - q.s.t / sizeOf(d) : q.x)) * sizeOf(d), x: -d.grainLength / 2 - 10 * sizeOf(d) } : { depth: domeDepth(d) * sizeOf(d) + d.wall, x: -d.grainLength / 2 - 10 * sizeOf(d) }; };
/** Width of the bolted flange, or of the ring round a thread or round pins, outside the case, of a 200 mm case. */
export const flangeOf = (d: MotorDesign) => jointOf(d).fw;

// ---- the case, of a 200 mm motor ----
/** Where the dome meets the boss. `d` is a 200 mm motor, and \`h\` its front end (front.ts). */
const bossX = (d: MotorDesign, h: HeadEnd) => -d.grainLength / 2 - 10 - domeDepth(d) * Math.sin(Math.acos(h.pole / caseRi(d)));
const fillet = (u: number) => (1 - held(u, 0, 1)) ** 2; // steep at the boss, and level where it meets the dome
const inBoss = (d: MotorDesign, h: HeadEnd, x: number, r: number) => x + Math.max(0, bossX(d, h) + h.sunk - x) * fillet((r - h.foot.in) / h.blend.in); // the inside of the wall, with the boss

export interface CaseWall {
  L: number; Ri: number; Ro: number; wall: number; x0: number; fx: number; bx: number; fw: number; thread: boolean; joint: Joint; head: HeadEnd; // half of the charge, radii, wall, start of the tube, end of the case, place of the boss, width of the flange, the joint in full, and the sizes of the boss and the plug
  s: { boss: number; split: number; dome: number; ring: number; full: number; end: number }; // places along the wall: end of the fillet, start of the winding, start of the tube, start and end of the taper of the ring, end
  at(s: number): [inside: Pt, outside: Pt];
}
/**
 * The wall of the case as one strip, from the hole in the front boss over the dome and the tube to the end ring: the points
 * inside and outside at a distance s. A dome with a thicker wall grows inwards, so the diameter stays as it was asked for,
 * and the extra wall runs out before the tube over 5 times the step (3 or more is usual).
 */
export function caseWall(real: MotorDesign): CaseWall {
  const d = at200(real), joint = jointOf(real), head = headEndOf(real), { bore: BORE } = head, { fx, fw } = joint, thread = joint.kind === 'thread', L = d.grainLength / 2, Ro = 100, Ri = caseRi(d), w = d.wall, a = domeDepth(d), x0 = -L - 10, bx = bossX(d, head), step = (domeWallOf(d) - 1) * w;
  // the distance along the outside of the dome is summed once, from the hole to the tube
  const N = 400, q0 = Math.acos(BORE / Ro), sum = [0]; for (let i = 1; i <= N; i++) { const p = (q0 * (i - 1)) / N, q = (q0 * i) / N; sum.push(sum[i - 1] + Math.hypot((a + w) * (Math.sin(q) - Math.sin(p)), Ro * (Math.cos(q) - Math.cos(p)))); }
  const dome = sum[N], of = (r: number) => dome - sum[Math.round((N * Math.acos(r / Ro)) / q0)], end = dome + fx - x0;
  const angle = (g: number) => { let lo = 0, hi = N; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (sum[m] <= g) lo = m; else hi = m; } return (q0 * (lo + (g - sum[lo]) / (sum[hi] - sum[lo]))) / N; };
  const [ring, full] = joint.pin ? [3.5 * joint.pin.dia + 12, 3.5 * joint.pin.dia] : thread ? [34, 22] : [50, 24]; // how far before the end the ring starts to grow, and has grown: with pins 1.5 diameters in front of them
  const rise = (x: number) => (joint.kind === 'flange' ? fw * held((x - fx + 50) / 26, 0, 1) ** 3 : fw * ease((x - fx + ring) / 12)); // the ring grows out of the tube without a sharp corner
  return {
    L, Ri, Ro, wall: w, x0, fx, bx, fw, thread, joint, head, s: { boss: of(head.foot.out + head.blend.out), split: of(head.split), dome, ring: end - ring, full: end - full, end },
    at(s) {
      if (s >= dome) { const x = Math.min(fx, x0 + s - dome); return [[x, Ri], [x, Ro + rise(x)]]; }
      const q = angle(dome - s), ro = Ro * Math.cos(q), xo = x0 - (a + w) * Math.sin(q), r = BORE + ((Ri - BORE) * (ro - BORE)) / (Ro - BORE), k = 1 + (step / w) * ease((dome - s) / Math.max(1e-6, 5 * step));
      const ri = ro + k * (r - ro), xi = xo + k * (x0 - a * Math.sin(Math.acos(Math.min(1, r / Ri))) - xo);
      return [[inBoss(d, head, xi, ri), ri], [xo - Math.max(0, xo - bx + head.proud) * fillet((ro - head.foot.out) / head.blend.out), ro]];
    },
  };
}
/** Places along the strip that are close enough together to draw it. */
function drawn(w: CaseWall) {
  const { boss, split, dome, ring, full, end } = w.s; return [...even(0, boss, 18), split, ...even(boss, dome, 26).slice(1), ...even(dome - 8, dome, 8), ...even(ring, full, 10), end].sort((a, b) => a - b).filter((v, i, q) => !i || v - q[i - 1] > 0.05);
}

// ---- the closure and the nozzle ----
/** The gas path of the nozzle, from the closure to the exit plane (mm). With several nozzles it has the radii of one as large as all of them, and the places of the real ones; `oneOf` has one real nozzle. */
export function nozzlePath(d: MotorDesign): { path: Pt[]; throatX: number; exitX: number } {
  if (special(d)) return setOf(d);
  const k = sizeOf(d), L = d.grainLength / 2, rt = d.throatD / 2, re = d.exitD / 2, tan = Math.tan((d.coneDeg * Math.PI) / 180), Ri = liningOd(d) / 2, start = Math.min(Ri - Math.max(4 * k, (aftOf(at200(d)) - at200(d).insulation) * k), caseRi(d) - 9 * k); // it starts where the insulation behind the charge ends, and leaves room for the seal groove
  const throatX = L + 106 * k, x1 = throatX + 24 * k, r1 = rt + 4.2 * k, exitX = x1 + (re - r1) / tan, r3 = Math.max(Ri * 0.43, rt + 7 * k), r2 = Math.max(Ri * 0.66, r3 + 5 * k); // never tighter than the throat
  return {
    throatX, exitX,
    path: [[L + 24 * k, start], [L + 34 * k, Math.min(start - 3 * k, Ri - 12 * k)], [L + 50 * k, r2], [L + 70 * k, r3], [L + 88 * k, rt + 4.4 * k], [L + 98 * k, rt + 0.7 * k], [throatX, rt], [throatX + 6 * k, rt + 0.3 * k], [throatX + 14 * k, rt + 1.7 * k], [x1, r1], [exitX, re]],
  };
}
/** The parts that wear, of a 200 mm motor, with their wall `worn` mm further out at a place along the axis, both in the size of the motor (liner.ts); `also`: places at which the line needs a point. `backing` is there for a lined insert only. */
export function hotParts(real: MotorDesign, worn: (x: number) => number = () => 0, also: number[] = []): { insert: Pt[]; backing: Pt[] | null; cone: Pt[] } { const k = sizeOf(real); return wearing(real, (x) => worn(x * k) / k, also.map((x) => x / k)); }
/** The wall behind the gas at places along the nozzle, for the heat model: rings round the gas, and one of them at the throat. */
export function nozzleStations(d: MotorDesign): Station[] { const { path, throatX, exitX } = nozzlePath(d); return stationsAft(d, path, throatX, exitX, STATIONS); }

// ---- the free space, and the whole motor ----
/** Insulation on the front dome and behind the charge as drawn, of a 200 mm case. Very thick insulation stops where there is no more room for it. */
const drawnAs = (d: MotorDesign, t: number) => Math.min(t, d.insulation + 0.1 * liningOd(d), d.front ? Infinity : domeDepth(d) - (domeWallOf(d) - 1) * d.wall - 4), endsOf = (d: MotorDesign) => drawnAs(d, endInsulOf(d)), aftOf = (d: MotorDesign) => drawnAs(d, aftInsulOf(d));
/** The bare inside of the front dome: its depth from the end of the tube. */
const hollow = (d: MotorDesign) => domeDepth(d) - (domeWallOf(d) - 1) * d.wall - endsOf(d);
/** The free space inside the motor, for the model of the chamber (mm). */
export const spaceOf = (d: MotorDesign): Space => { const q = d.front ? headSpace(d)! : null; return { dome: q ? q.deep : (10 + hollow(at200(d))) * sizeOf(d), length: d.grainLength, bore: liningOd(d) / 2, path: nozzlePath(d).path, ...(q ? { room: q.room } : {}) }; };
/** Where each segment lies after a web y has burned (mm), head end first. A burning end moves inwards. */
export function piecesOf(d: MotorDesign, y = 0): [from: number, to: number][] {
  const s = segmentsOf(d); return Array.from({ length: s.n }, (_, i): [number, number] => { const x = -d.grainLength / 2 + i * (s.each + s.gap); return [x + (s.ends === 2 ? y : 0), x + s.each - (s.ends ? y : 0)]; }).filter(([a, b]) => b > a);
}
/** The outline of that space from the dome to the exit plane, on one side of the axis. A radius below 0 stands for the bore of the charge. */
export function outlineOf(d: MotorDesign, y = 0): Pt[] {
  const shape = frontShape(d), k = sizeOf(d), s = spaceOf(d), L = s.length / 2, x0 = -L - 10 * sizeOf(d), a = s.dome - 10 * sizeOf(d);
  return [...(shape ? shape.bare.slice(0, -1).map(([x, r]): Pt => [x * k, r * k]) : Array.from({ length: 15 }, (_, i): Pt => { const q = ((14 - i) * Math.PI) / 28; return [x0 - a * Math.sin(q), s.bore * Math.cos(q)]; })), [-L, s.bore], ...piecesOf(d, y).flatMap(([a, b]): Pt[] => [[a, s.bore], [a, -1], [b, -1], [b, s.bore]]), [L, s.bore], ...s.path];
}
/** Length and largest diameter of the whole motor, mm. */
export function overall(d: MotorDesign) {
  const s = sizeOf(d), q = at200(d), { exitX } = nozzlePath(q), h = headEndOf(d), shape = frontShape(d), head = shape ? shape.head : bossX(q, h) - h.plug.long, j = jointOf(d), end = j.kind === 'pins' ? Math.max(exitX, j.fx) : exitX; // a long pinned ring can reach further than small nozzles
  return { length: (end - head) * s, dia: Math.max(200 + 2 * j.fw, 2 * (shape?.wide ?? 0), nozzlesOf(d) > 1 ? 0 : q.exitD + 11) * s, head: head * s, exitX: exitX * s };
}

/** What a solid is made of, for its colour and its density. */
export type Stuff = 'case' | 'closure' | 'insulation' | 'wrap' | 'insert' | 'backing' | 'cone' | 'grid' | 'sleeve' | 'filler' | 'lock';
/** A piece with `n` stands n times, with its axis on a circle of radius `at`: the first one at the angle 0 of the picture. One with `holes`, a flat plate, has n of them of radius r on such a circle. */
export interface Piece { part: PartKey; stuff: Stuff; outline: Pt[]; n?: number; at?: number; holes?: { n: number; r: number; at: number } }
/** The volume of a piece, all of its copies, less its holes, mm³ of a 200 mm case. */
export const volumeOfPiece = (p: Piece) => { const x = p.outline.map((q) => q[0]); return (p.n ?? 1) * volumeOf(p.outline) - (p.holes ? p.holes.n * Math.PI * p.holes.r ** 2 * (Math.max(...x) - Math.min(...x)) : 0); };
/** What is round a charge that was put in whole (mount.ts), of a 200 mm case: the sleeve of each segment, with a ring in front of the first and behind the last one, or the filler. The sizes of the rings are game values. */
function heldBy(d: MotorDesign): { stuff: Stuff; outline: Pt[] }[] {
  const m = d.mount; if (!m) return []; const R = grainOd(d) / 2, L = d.grainLength / 2, all = piecesOf(d), tube = (a: number, b: number, r: number, to: number): Pt[] => [[a, r], [b, r], [b, to], [a, to]]; if (m.kind === 'potted') return all.map(([a, b]) => ({ stuff: 'filler', outline: tube(a, b, R, R + m.fill) }));
  const far = Math.max(farOf(d.port), d.rear ? farOf(d.rear.port) : 0) + (d.draft ?? 0), inner = Math.max(R - 7, Math.min(R - 1, far + 0.5)), outer = R + m.sleeve - 0.6; return [...all.map(([a, b]) => ({ stuff: 'sleeve' as const, outline: tube(a, b, R, R + m.sleeve) })), { stuff: 'grid', outline: tube(-L - 6, -L - 0.5, inner, outer) }, { stuff: 'grid', outline: tube(L + 0.5, L + 5, inner, outer) }];
}
/** The plug of the port, from the axis round its rim and back. */
const plugOf = (bx: number, { bore, proud, plug: p }: HeadEnd): Pt[] => { const face = bx - (proud + p.play), r = bore - p.play; return [[bx - p.long, 0], [bx - p.long, p.rim - p.edge], [bx - (p.long - p.edge), p.rim], [face, p.rim], [face, r], [bx + p.stem, r], [bx + p.stem, 0]]; };
/** Every solid of the motor that is a body of revolution, of a 200 mm case. The charge, the bolts and the O-ring are made elsewhere. */
export function solidsOf(real: MotorDesign, whole = false): Piece[] {
  const d = at200(real), w = caseWall(real), { L, Ri, Ro, x0, fx, bx, head } = w, isWound = metalOf(d).look === 'wound', at = drawn(w), shape = frontShape(real), out: Piece[] = [], add = (part: PartKey, stuff: Stuff, outline: Pt[]) => { out.push({ part, stuff, outline }); };
  const strip = (from: number, to: number): Pt[] => { const p = at.filter((s) => s >= from && s <= to).map((s) => w.at(s)); return [...p.map((q) => q[0]), ...p.reverse().map((q) => q[1])]; };
  /** The case with another front than a dome: the tube of the strip, with the end ring, the flange or the flat end of front.ts at its head. A wound one starts behind the lid, and a metal ring goes over it. */
  const fronted = (q: FrontShape) => {
    const tube = at.filter((s) => s >= w.s.dome).map((s) => w.at(s)).filter(([[x]]) => x > q.x + 1e-3), cuts = [...new Set([...q.xs, ...tube.map(([[x]]) => x)])].sort((a, b) => a - b), aft = (x: number) => tube.find(([[u]]) => u === x), line = (i: 0 | 1, from: number, to = Infinity): Pt[] => cuts.filter((x) => x >= from && x <= to).map((x) => { const r = q.tube(x)[i], p = aft(x); return [x, p ? (i ? Math.max(p[1][1], r) : Math.min(p[0][1], r)) : r]; });
    const inner = q.face[0][0], outer = q.face[q.face.length - 1][0]; if (!isWound || whole) { add('case', 'case', [...q.face.slice(0, 1), ...line(0, inner), ...line(1, outer).reverse(), ...q.face.slice(1).reverse()]); return; }
    const joint = q.x + 1; add('case', 'case', [[joint, Ri], ...line(0, joint).slice(1).map(([x]): Pt => [x, Ri]), ...line(1, joint).slice(1).map(([x]): Pt => [x, Ro]).reverse(), [joint, Ro]]); add('case', 'closure', [q.face[0], [joint, q.tube(joint)[0]], [joint, Ro], [q.from, Ro], ...line(1, outer, q.from - 1e-6).reverse(), ...q.face.slice(1).reverse()]); add('case', 'closure', [[fx, Ro], [w.at(w.s.ring)[0][0], Ro], ...at.filter((s) => s > w.s.ring).map((s) => w.at(s)[1])]);
  };
  // the case in one piece, or a wound shell with a metal boss and a metal end ring
  if (shape) fronted(shape);
  else if (!isWound) add('case', 'case', strip(0, w.s.end));
  else { const fibre = strip(w.s.split, w.s.end).map(([x, r]): Pt => [x, Math.min(r, Ro)]); add('case', 'case', fibre); add('case', 'closure', strip(0, w.s.split)); add('case', 'closure', [[fx, Ro], [w.at(w.s.ring)[0][0], Ro], ...at.filter((s) => s > w.s.ring).map((s) => w.at(s)[1])]); }

  // Insulation: thicker in the dome and behind the charge, where it is bare from ignition, and along the charge where the flame comes early. The steps beside the charge lie outside it
  const zones = insulationZones(d), t = zones[0].t, tEnd = endsOf(d), depth = domeDepth(d) - (domeWallOf(d) - 1) * d.wall, { path } = nozzlePath(d), Ra = Ri - zones[zones.length - 1].t, more = (x: number) => (x < 0 ? Ri - t - (tEnd - t) * ease((-x - L - 1) / 22) : Ra - (Ra - path[0][1]) * ease((x - L - 1) / 22)), q0 = Math.acos((head.bore + 2) / Ri);
  const shell = (cut: number, a: number) => even(q0, 0, 30).map((q): Pt => { const x = x0 - a * Math.sin(q), r = (Ri - cut) * Math.cos(q); return [inBoss(d, head, x - cut, r) + cut, r]; }); // the dome less `cut`, over the inside of the boss too
  const inside = even(q0, 0, 30).map((q): Pt => { const c = t + (tEnd - t) * ease((9 + (Ri + depth) * 0.5 * q) / 22), x = x0 - (depth - tEnd) * Math.sin(q), r = (Ri - c) * Math.cos(q); return [inBoss(d, head, x - tEnd, r) + tEnd, r]; });
  const steps = zones.slice(1).flatMap((z, i): Pt[] => [[z.from - L, Ri - zones[i].t], [z.from - L, Ri - z.t]]);
  if (!shape) add('insulation', 'insulation', [...inside, ...even(-L - 8, -L - 1, 4).map((x): Pt => [x, more(x)]), ...steps, ...even(L + 1, L + 24, 8).map((x): Pt => [x, more(x)]), [L + 24, Ri - 0.15], ...shell(0.3, depth - 0.3).map(([x, r]): Pt => [x, r + 0.15]).reverse()]);

  else add('insulation', 'insulation', [...shape.coat.inner, ...steps, ...even(L + 1, L + 24, 8).map((x): Pt => [x, more(x)]), [L + 24, Ri - 0.15], ...shape.coat.outer.slice().reverse()]);

  if (shape) { add('plug', 'closure', shape.plug); if (shape.lock) add('lock', 'lock', shape.lock); if (shape.lid) add('lid', 'closure', shape.lid); if (shape.lining) add('insulation', 'insulation', shape.lining); } else add('plug', 'closure', plugOf(bx, head));

  for (const h of holdersOf(d)) for (const r of h.rings) out.push({ part: 'grid', stuff: 'grid', ...r }); // the rings of what holds propellant that stands free. Its bars are no bodies of revolution: grid.ts has them
  for (const q of heldBy(d)) out.push({ part: 'grid', ...q });
  out.push(...solidsAft(real)); return out;
}
/** The O-ring of a 200 mm case: the middle of its section and its radius. */
export const oringOf = (d: MotorDesign) => { const q = at200(d); return { x: q.grainLength / 2 + 37, r: caseRi(q) - 2.05, section: 1.95 }; };
/** All of the O-rings, of a 200 mm case: that of the aft closure, and those of the front where its lid or its plug has any. */
export function oringsOf(d: MotorDesign): { at: 'closure' | 'lid' | 'plug'; x: number; r: number; section: number }[] {
  const shape = frontShape(d), w = shape ? null : caseWall(d), o = w?.head.o; return [{ at: 'closure', ...oringOf(d) }, ...(shape?.rings ?? (o ? [{ at: 'plug' as const, x: w!.bx - w!.head.proud - 0.75 * o.section, ...o }] : []))];
}
/** The rings of bolts, of a 200 mm case: the front plug, if it is bolted, a front lid on a flange (`lock`), and the aft closure, which has none with a thread or with pins. `length` is that of the shank. */
export function boltsOf(real: MotorDesign): { part: 'plug' | 'lock' | 'bolts'; x: number; pcd: number; n: number; dia: number; length: number; dir: 1 | -1 }[] {
  const w = caseWall(real), t = closurePlateOf(real), b = w.head.bolts, lid = frontShape(real)?.held; return [...(lid?.kind === 'bolts' ? [{ part: 'lock' as const, x: lid.x, pcd: lid.pcd, n: lid.n, dia: lid.dia, length: lid.length, dir: -1 as const }] : []), ...(b && !real.front ? [{ part: 'plug' as const, x: w.bx - w.head.plug.long, ...b, dir: -1 as const }] : []), ...(w.joint.kind !== 'flange' ? [] : [{ part: 'bolts' as const, x: w.fx + t, pcd: w.Ro + w.fw * 0.528, n: real.bolts?.n ?? 24, dia: (real.bolts?.size ?? 8) / sizeOf(real), length: 24 + t, dir: 1 as const }])];
}
/** The row of pins of a pinned joint, of a 200 mm case: where it stands, how many, their diameter, and the radii from which and to which they reach, through the ring, the case and the skirt of the closure. */
export function pinsAt(real: MotorDesign): { x: number; n: number; dia: number; from: number; to: number } | null { const w = caseWall(real), p = w.joint.pin; return p && { x: p.x, n: p.n, dia: p.dia, from: w.Ri - p.skirt, to: w.Ro + w.fw }; }
/** The same of a front lid that a row of pins holds. */
export function frontPinsAt(real: MotorDesign): { x: number; n: number; dia: number; from: number; to: number } | null { const p = frontShape(real)?.held; return p?.kind === 'pins' ? { x: p.x, n: p.n, dia: p.dia, from: p.from, to: p.to } : null; }
