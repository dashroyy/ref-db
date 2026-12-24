// The shape of the motor as outlines (x, r) in mm. x runs along the axis from the middle of the charge, with the front at −x.
// The picture (src/game/geometry.ts), the mass (mass.ts) and the mesh of the stress view (shell.ts) all start from here, so
// that they show, weigh and load the same motor. No DOM and no three.js.
//
// The motor is drawn for a case of 200 mm, and everything that has no dimension of its own grows with the diameter. Where
// it says "of a 200 mm case", the lengths are those of that drawing: multiply them by sizeOf(d).
import { closurePlate } from '../closures.ts';
import { heatRatio } from '../nozzle.ts';
import type { Space } from './chamber.ts';
import { STATIONS, type Station } from './heat.ts';
import { caseRi, closureOf, coneOf, domeWallOf, endInsulOf, grainOd, insertOf, metalOf, ringOf, segmentsOf, strengths, type MotorDesign } from './motor.ts';
import { INSERTS } from './stock.ts';

export type Pt = [x: number, r: number]; // mm
export type PartKey = 'case' | 'insulation' | 'charge' | 'plug' | 'closure' | 'throat' | 'cone' | 'seal' | 'bolts';

const held = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v)), ease = (u: number) => { const v = held(u, 0, 1); return v * v * (3 - 2 * v); }, even = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
/** The radius of a wall at an axial position (mm). */
export const wallAt = (path: Pt[], x: number) => { for (let i = 1; i < path.length; i++) if (x <= path[i][0]) { const [a, b] = [path[i - 1], path[i]], k = Math.max(0, (x - a[0]) / (b[0] - a[0])); return a[1] + k * (b[1] - a[1]); } return path[path.length - 1][1]; };
/** Volume of a closed outline turned about the axis, mm³. */
export const volumeOf = (o: Pt[]) => { let v = 0; for (let i = 0; i < o.length; i++) { const [x, r] = o[i], [X, R] = o[(i + 1) % o.length]; v += (x * R - X * r) * (r + R); } return Math.abs((v * Math.PI) / 3); };

export const sizeOf = (d: MotorDesign) => d.caseOd / 200;
/** The same motor with a case of 200 mm. The bolts keep their own size. */
export const at200 = (d: MotorDesign): MotorDesign => {
  const k = 1 / sizeOf(d); if (k === 1) return d;
  const port = Object.fromEntries(Object.entries(d.port).map(([a, v]) => [a, typeof v === 'number' && a !== 'points' && a !== 'slots' ? v * k : v])) as unknown as MotorDesign['port'];
  return { ...d, caseOd: 200, wall: d.wall * k, insulation: d.insulation * k, ...(d.endInsulation === undefined ? {} : { endInsulation: d.endInsulation * k }), grainLength: d.grainLength * k, throatD: d.throatD * k, exitD: d.exitD * k, port };
};
const domeDepth = (d: MotorDesign) => 100 * (d.dome ?? 0.5); // of a 200 mm case
/** Depth of the outside of the dome, and the far end of the tube at the head (mm). */
export const domeOf = (d: MotorDesign) => ({ depth: domeDepth(d) * sizeOf(d) + d.wall, x: -d.grainLength / 2 - 10 * sizeOf(d) });
/** Width of the bolted flange, or of the ring round a thread, outside the case, of a 200 mm case. */
export const flangeOf = (d: MotorDesign) => (d.joint === 'thread' ? ringOf(d) / sizeOf(d) : Math.max(18, 2.25 * ((d.bolts?.size ?? 8) / sizeOf(d))));

// ---- the case, of a 200 mm motor ----
const BOSS = 30, BORE = 24, PLUG = 34; // radius at which the dome meets the boss, of the hole in it, and how far the plug stands out in front
/** Where the dome meets the boss. */
const bossX = (d: MotorDesign) => -d.grainLength / 2 - 10 - domeDepth(d) * Math.sin(Math.acos(BOSS / caseRi(d)));
const FOOT = { out: 47, in: 42 }, BLEND = { out: 18, in: 14 }, SPLIT = 51; // where the faces of the boss end, the width of the fillet after them, and where a wound dome starts
export const WOUND = { split: SPLIT, pole: BOSS, bore: BORE }; // for the mesh: where the winding starts, the radius at which its fibres turn round, and the hole
const fillet = (u: number) => (1 - held(u, 0, 1)) ** 2; // steep at the boss, and level where it meets the dome
const inBoss = (d: MotorDesign, x: number, r: number) => x + Math.max(0, bossX(d) + 6 - x) * fillet((r - FOOT.in) / BLEND.in); // the inside of the wall, with the boss

export interface CaseWall {
  L: number; Ri: number; Ro: number; wall: number; x0: number; fx: number; bx: number; fw: number; thread: boolean; // half of the charge, radii, wall, start of the tube, end of the case, place of the boss, width of the flange
  s: { boss: number; split: number; dome: number; ring: number; full: number; end: number }; // places along the wall: end of the fillet, start of the winding, start of the tube, start and end of the taper of the ring, end
  at(s: number): [inside: Pt, outside: Pt];
}
/**
 * The wall of the case as one strip, from the hole in the front boss over the dome and the tube to the end ring: the points
 * inside and outside at a distance s. A dome with a thicker wall grows inwards, so the diameter stays as it was asked for,
 * and the extra wall runs out before the tube over 5 times the step (3 or more is usual).
 */
export function caseWall(real: MotorDesign): CaseWall {
  const d = at200(real), thread = d.joint === 'thread', L = d.grainLength / 2, Ro = 100, Ri = caseRi(d), w = d.wall, a = domeDepth(d), x0 = -L - 10, fx = L + (thread ? 54 : 50), fw = flangeOf(real), bx = bossX(d), step = (domeWallOf(d) - 1) * w;
  // the distance along the outside of the dome is summed once, from the hole to the tube
  const N = 400, q0 = Math.acos(BORE / Ro), sum = [0]; for (let i = 1; i <= N; i++) { const p = (q0 * (i - 1)) / N, q = (q0 * i) / N; sum.push(sum[i - 1] + Math.hypot((a + w) * (Math.sin(q) - Math.sin(p)), Ro * (Math.cos(q) - Math.cos(p)))); }
  const dome = sum[N], of = (r: number) => dome - sum[Math.round((N * Math.acos(r / Ro)) / q0)], end = dome + fx - x0;
  const angle = (g: number) => { let lo = 0, hi = N; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (sum[m] <= g) lo = m; else hi = m; } return (q0 * (lo + (g - sum[lo]) / (sum[hi] - sum[lo]))) / N; };
  const rise = (x: number) => (thread ? fw * ease((x - fx + 34) / 12) : fw * held((x - fx + 50) / 26, 0, 1) ** 3); // the ring grows out of the tube without a sharp corner
  return {
    L, Ri, Ro, wall: w, x0, fx, bx, fw, thread, s: { boss: of(FOOT.out + BLEND.out), split: of(SPLIT), dome, ring: end - (thread ? 34 : 50), full: end - (thread ? 22 : 24), end },
    at(s) {
      if (s >= dome) { const x = Math.min(fx, x0 + s - dome); return [[x, Ri], [x, Ro + rise(x)]]; }
      const q = angle(dome - s), ro = Ro * Math.cos(q), xo = x0 - (a + w) * Math.sin(q), r = BORE + ((Ri - BORE) * (ro - BORE)) / (Ro - BORE), k = 1 + (step / w) * ease((dome - s) / Math.max(1e-6, 5 * step));
      const ri = ro + k * (r - ro), xi = xo + k * (x0 - a * Math.sin(Math.acos(Math.min(1, r / Ri))) - xo);
      return [[inBoss(d, xi, ri), ri], [xo - Math.max(0, xo - bx + 20) * fillet((ro - FOOT.out) / BLEND.out), ro]];
    },
  };
}
/** Places along the strip that are close enough together to draw it. */
function drawn(w: CaseWall) {
  const { boss, split, dome, ring, full, end } = w.s; return [...even(0, boss, 18), split, ...even(boss, dome, 26).slice(1), ...even(dome - 8, dome, 8), ...even(ring, full, 10), end].sort((a, b) => a - b).filter((v, i, q) => !i || v - q[i - 1] > 0.05);
}

// ---- the closure and the nozzle ----
/** The gas path of the nozzle, from the closure to the exit plane (mm). */
export function nozzlePath(d: MotorDesign): { path: Pt[]; throatX: number; exitX: number } {
  const k = sizeOf(d), L = d.grainLength / 2, rt = d.throatD / 2, re = d.exitD / 2, tan = Math.tan((d.coneDeg * Math.PI) / 180), Ri = grainOd(d) / 2, start = Math.min(Ri - Math.max(4 * k, (endsOf(at200(d)) - at200(d).insulation) * k), caseRi(d) - 9 * k); // it starts where the insulation behind the charge ends, and leaves room for the seal groove
  const throatX = L + 106 * k, x1 = throatX + 24 * k, r1 = rt + 4.2 * k, exitX = x1 + (re - r1) / tan, r3 = Math.max(Ri * 0.43, rt + 7 * k), r2 = Math.max(Ri * 0.66, r3 + 5 * k); // never tighter than the throat
  return {
    throatX, exitX,
    path: [[L + 24 * k, start], [L + 34 * k, Math.min(start - 3 * k, Ri - 12 * k)], [L + 50 * k, r2], [L + 70 * k, r3], [L + 88 * k, rt + 4.4 * k], [L + 98 * k, rt + 0.7 * k], [throatX, rt], [throatX + 6 * k, rt + 0.3 * k], [throatX + 14 * k, rt + 1.7 * k], [x1, r1], [exitX, re]],
  };
}
const coneOut = (d: MotorDesign, throatX: number, exitX: number) => { const k = sizeOf(d); return (x: number) => 46 * k + ((x - (throatX + 24 * k)) * (d.exitD / 2 + (5.5 - 46) * k)) / (exitX - throatX - 24 * k); };
const inletR = (d: MotorDesign) => Math.min(91 * sizeOf(d), caseRi(d) - 6 * sizeOf(d));

/**
 * Thickness of the plate of the aft closure, of a 200 mm case: what a flat plate held at its edge needs in order to be as
 * strong as the case (closures.ts), so a case for more pressure gets a heavier closure. The hole for the nozzle, which
 * weakens the plate, and the cone behind it, which stiffens it, are left out. It stays between 7 and 35 mm.
 */
export function closurePlateOf(real: MotorDesign) {
  const d = at200(real), S = strengths(d), uts = closureOf(d).uts, t = 14, stress = Math.min(S.case, S.dome) * closurePlate(2 * caseRi(d), t, 0.33, 'fixed', { uts, yield: uts }).s; return held(t * Math.sqrt(stress / uts), 7, 35);
}
/** The metal of the aft closure of a 200 mm motor: the line that carries the nozzle parts, the line outside it, and the plate. */
export function closureShape(real: MotorDesign) {
  const d = at200(real), { throatX: T, exitX } = nozzlePath(d), t = closurePlateOf(real), f = t / 14, cone = coneOut(d, T, exitX), end = Math.min(T + 64, exitX), mid = Math.min(T + 34, (T + 24 + end) / 2), start = d.grainLength / 2 + 24.4;
  const inner: Pt[] = [[start, Math.min(grainOd(d) / 2 - 0.2, caseRi(d) - 7)], [T - 64, inletR(d)], [T - 50, 77], [T - 36, 61], [T + 24, 46], [end, cone(end)]];
  const outer: Pt[] = [[T - 50 + 16 * f, 77 + 9 * f], [T - 36 + 18 * f, 61 + 9 * f], [Math.max(mid, T - 34 + 18 * f), 0], [end, cone(end) + 7.8 * f]]; outer[2][1] = Math.max(cone(outer[2][0]) + 6.5 * f, 46 + 5 * f);
  const thread = d.joint === 'thread', top = d.grainLength / 2 + (thread ? 54 + (8 * t) / 14 : 50 + t), rim: Pt = [top, thread ? Math.max(caseRi(d) - 8, outer[0][1] + 1) : 102]; // the end face, down to where the plate turns into the housing
  return { t, inner, outer, start, rim };
}

const SLEEVE = 7; // mm of phenolic between the graphite and the closure
/** The outside of the insert, and of the cone after it, of a 200 mm case. */
const insertOut = (T: number, x: number) => 60.8 - SLEEVE - ((x - T + 36) * 15) / 60;
/** A tungsten insert is a sleeve in a graphite block, because a solid one would be very heavy: 30% of the insert is tungsten. */
const LINING = 0.3, lined = (d: MotorDesign) => d.insert === 'tungsten';
/** Wear along the nozzle for a radial wear at the throat (mm): it follows the heat transfer. The insert and the cone wear. */
export const wearAt = (d: MotorDesign, path: Pt[], throatX: number, atThroat: number) => (x: number) => (x < throatX - 37 * sizeOf(d) ? 0 : atThroat * heatRatio(Math.max(1, (wallAt(path, x) / (d.throatD / 2)) ** 2)));
/** The share of the way through the insert at which the tungsten ends, from its share of the volume. 1 for an insert of one material. */
function liningOf(d: MotorDesign) {
  if (!lined(d)) return 1;
  const { path, throatX: T } = nozzlePath(d), part = (k: number) => volumeOf([...path.slice(3, 10), ...path.slice(3, 10).reverse().map(([x, r]): Pt => [x, r + k * (insertOut(T, x) - r)])]), all = part(1); let lo = 0, hi = 1;
  for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (part(m) < LINING * all) lo = m; else hi = m; } return hi;
}
/** The parts that wear, of a 200 mm motor, after a radial wear at the throat (mm). `backing` is there for a lined insert only. */
export function hotParts(real: MotorDesign, wear = 0): { insert: Pt[]; backing: Pt[] | null; cone: Pt[] } {
  const d = at200(real), { path, throatX: T, exitX } = nozzlePath(d), cone = coneOut(d, T, exitX), w = wearAt(d, path, T, wear), share = liningOf(d), out = (x: number) => (x > T + 24.1 ? cone(x) : insertOut(T, x));
  const q = path.map(([x, r]): Pt => [x, Math.min(r + w(x), out(x) - 0.8)]), line = path.slice(3, 10).reverse().map(([x, r]): Pt => [x, r + share * (insertOut(T, x) - r)]), rim: Pt[] = [[T + 24, insertOut(T, T + 24)], [T - 36, insertOut(T, T - 36)]];
  return { insert: [...q.slice(3, 10), ...(share < 1 ? line : rim)], backing: share < 1 ? [...line.slice().reverse(), ...rim] : null, cone: [q[9], q[10], [exitX, cone(exitX)], [T + 24.2, 46]] };
}
/** The wall behind the gas at places along the nozzle, for the heat model: rings round the gas, and one of them at the throat. */
export function nozzleStations(d: MotorDesign): Station[] {
  const k = sizeOf(d), insert = insertOf(d).heat, wrap = coneOf(d).heat, shell = closureOf(d).heat, { path, throatX, exitX } = nozzlePath(d), x0 = path[0][0], out = coneOut(d, throatX, exitX), Rg = grainOd(d) / 2, share = liningOf(at200(d)), atThroat = Math.round(((throatX - x0) / (exitX - x0)) * (STATIONS - 1));
  const back: Pt[] = [[x0, Rg], [throatX - 64 * k, inletR(d)], [throatX - 50 * k, 77 * k], [throatX - 36 * k, 61 * k], [throatX + 24 * k, 46 * k]];
  return Array.from({ length: STATIONS }, (_, i) => {
    const x = x0 + ((exitX - x0) * i) / (STATIONS - 1), r = wallAt(path, x), t = Math.max(3, (x < throatX + 24 * k ? wallAt(back, x) : out(x)) - r), carbon = x >= throatX - 36 * k && x <= throatX + 24 * k, body = Math.max(2, t - SLEEVE * k);
    return { ratio: (r / (d.throatD / 2)) ** 2, r, throat: i === atThroat, layers: [...(carbon ? [{ m: insert, t: share * body }, ...(share < 1 ? [{ m: INSERTS.graphite.heat, t: (1 - share) * body }] : []), { m: wrap, t: SLEEVE * k }] : [{ m: wrap, t }]), ...(x < throatX + 60 * k ? [{ m: shell, t: 25 * k }] : [])] };
  });
}

// ---- the free space, and the whole motor ----
/** Insulation on the domes and behind the charge as drawn, of a 200 mm case. Very thick insulation stops where there is no more room for it. */
const endsOf = (d: MotorDesign) => Math.min(endInsulOf(d), d.insulation + 0.1 * grainOd(d), domeDepth(d) - (domeWallOf(d) - 1) * d.wall - 4);
/** The bare inside of the front dome: its depth from the end of the tube. */
const hollow = (d: MotorDesign) => domeDepth(d) - (domeWallOf(d) - 1) * d.wall - endsOf(d);
/** The free space inside the motor, for the model of the chamber (mm). */
export const spaceOf = (d: MotorDesign): Space => ({ dome: (10 + hollow(at200(d))) * sizeOf(d), length: d.grainLength, bore: grainOd(d) / 2, path: nozzlePath(d).path });
/** Where each segment lies after a web y has burned (mm), head end first. A burning end moves inwards. */
export function piecesOf(d: MotorDesign, y = 0): [from: number, to: number][] {
  const s = segmentsOf(d); return Array.from({ length: s.n }, (_, i): [number, number] => { const x = -d.grainLength / 2 + i * (s.each + s.gap); return [x + (s.ends === 2 ? y : 0), x + s.each - (s.ends ? y : 0)]; }).filter(([a, b]) => b > a);
}
/** The outline of that space from the dome to the exit plane, on one side of the axis. A radius below 0 stands for the bore of the charge. */
export function outlineOf(d: MotorDesign, y = 0): Pt[] {
  const s = spaceOf(d), L = s.length / 2, x0 = -L - 10 * sizeOf(d), a = s.dome - 10 * sizeOf(d);
  return [...Array.from({ length: 15 }, (_, i): Pt => { const q = ((14 - i) * Math.PI) / 28; return [x0 - a * Math.sin(q), s.bore * Math.cos(q)]; }), [-L, s.bore], ...piecesOf(d, y).flatMap(([a, b]): Pt[] => [[a, s.bore], [a, -1], [b, -1], [b, s.bore]]), [L, s.bore], ...s.path];
}
/** Length and largest diameter of the whole motor, mm. */
export function overall(d: MotorDesign) {
  const s = sizeOf(d), q = at200(d), { exitX } = nozzlePath(q), head = bossX(q) - PLUG;
  return { length: (exitX - head) * s, dia: Math.max(200 + 2 * flangeOf(d), q.exitD + 11) * s, head: head * s, exitX: exitX * s };
}

/** What a solid is made of, for its colour and its density. */
export type Stuff = 'case' | 'closure' | 'insulation' | 'wrap' | 'insert' | 'backing' | 'cone';
export interface Piece { part: PartKey; stuff: Stuff; outline: Pt[] }
/** Every solid of the motor that is a body of revolution, of a 200 mm case. The charge, the bolts and the O-ring are made elsewhere. */
export function solidsOf(real: MotorDesign): Piece[] {
  const d = at200(real), w = caseWall(real), { L, Ri, Ro, x0, fx, bx, fw, thread } = w, Rg = grainOd(d) / 2, isWound = metalOf(d).look === 'wound', at = drawn(w), out: Piece[] = [], add = (part: PartKey, stuff: Stuff, outline: Pt[]) => { out.push({ part, stuff, outline }); };
  const strip = (from: number, to: number): Pt[] => { const p = at.filter((s) => s >= from && s <= to).map((s) => w.at(s)); return [...p.map((q) => q[0]), ...p.reverse().map((q) => q[1])]; };
  // the case in one piece, or a wound shell with a metal boss and a metal end ring
  if (!isWound) add('case', 'case', strip(0, w.s.end));
  else { const fibre = strip(w.s.split, w.s.end).map(([x, r]): Pt => [x, Math.min(r, Ro)]); add('case', 'case', fibre); add('case', 'closure', strip(0, w.s.split)); add('case', 'closure', [[fx, Ro], [w.at(w.s.ring)[0][0], Ro], ...at.filter((s) => s > w.s.ring).map((s) => w.at(s)[1])]); }

  // Insulation: thicker in the dome and behind the charge, where it is bare from ignition. The step lies outside the charge
  const t = d.insulation, tEnd = endsOf(d), depth = domeDepth(d) - (domeWallOf(d) - 1) * d.wall, { path, throatX } = nozzlePath(d), more = (x: number) => (x < 0 ? tEnd - t : Rg - path[0][1]) * ease((Math.abs(x) - L - 1) / 22), q0 = Math.acos((BORE + 2) / Ri);
  const shell = (cut: number, a: number) => even(q0, 0, 30).map((q): Pt => { const x = x0 - a * Math.sin(q), r = (Ri - cut) * Math.cos(q); return [inBoss(d, x - cut, r) + cut, r]; }); // the dome less `cut`, over the inside of the boss too
  const inside = even(q0, 0, 30).map((q): Pt => { const c = t + (tEnd - t) * ease((9 + (Ri + depth) * 0.5 * q) / 22), x = x0 - (depth - tEnd) * Math.sin(q), r = (Ri - c) * Math.cos(q); return [inBoss(d, x - tEnd, r) + tEnd, r]; });
  add('insulation', 'insulation', [...inside, ...even(-L - 8, -L - 1, 4).map((x): Pt => [x, Rg - more(x)]), ...even(L + 1, L + 24, 8).map((x): Pt => [x, Rg - more(x)]), [L + 24, Ri - 0.15], ...shell(0.3, depth - 0.3).map(([x, r]): Pt => [x, r + 0.15]).reverse()]);

  add('plug', 'closure', [[bx - PLUG, 0], [bx - PLUG, 44], [bx - 32, 46], [bx - 20.2, 46], [bx - 20.2, BORE - 0.2], [bx + 8, BORE - 0.2], [bx + 8, 0]]);

  // Aft closure (housing), with a bolted flange, or a thread between the closure and the inside of the case
  const c = closureShape(real), top = c.rim[0];
  const tail: Pt[] = thread ? [c.rim, [top, Ro + 3], [fx + 0.2, Ro + 3], [fx + 0.2, Ri - 0.1], ...Array.from({ length: 6 }, (_, i): Pt[] => [[fx - 0.4 - 2 * i, Ri - 0.1], [fx - 1.4 - 2 * i, Ri - 1.5]]).flat()] : [c.rim, [top, Ro + fw], [fx, Ro + fw], [fx, Ri - 0.1]];
  add('closure', 'closure', [...c.outer.slice().reverse(), ...tail, [L + 40, Ri - 0.1], [L + 40, Ri - 4], [L + 34, Ri - 4], [L + 34, Ri - 0.1], [c.start, Ri - 0.1], ...c.inner]);
  add('throat', 'wrap', [...path.slice(0, 4), ...c.inner.slice(0, 4).reverse()]);
  add('throat', 'wrap', [[throatX - 36, insertOut(throatX, throatX - 36) + 0.1], [throatX + 24, insertOut(throatX, throatX + 24) + 0.1], [throatX + 24, 45.8], [throatX - 36, 60.8]]);
  const hot = hotParts(real); add('throat', 'insert', hot.insert); if (hot.backing) add('throat', 'backing', hot.backing); add('cone', 'cone', hot.cone);
  return out;
}
/** The O-ring of a 200 mm case: the middle of its section and its radius. */
export const oringOf = (d: MotorDesign) => { const q = at200(d); return { x: q.grainLength / 2 + 37, r: caseRi(q) - 2.05, section: 1.95 }; };
/** The two rings of bolts, of a 200 mm case: the front plug and the aft closure. `length` is that of the shank. */
export function boltsOf(real: MotorDesign): { part: 'plug' | 'bolts'; x: number; pcd: number; n: number; dia: number; length: number; dir: 1 | -1 }[] {
  const w = caseWall(real), t = closurePlateOf(real); return [{ part: 'plug', x: w.bx - PLUG, pcd: 38, n: 8, dia: 8, length: 38, dir: -1 }, ...(w.thread ? [] : [{ part: 'bolts' as const, x: w.fx + t, pcd: w.Ro + w.fw * 0.528, n: real.bolts?.n ?? 24, dia: (real.bolts?.size ?? 8) / sizeOf(real), length: 24 + t, dir: 1 as const }])];
}
