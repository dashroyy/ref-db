// The 3D motor, built in code from the design, so that a change of dimension changes the shape. Scene units are metres;
// the design is in mm. The axis is x, with the head end at −x. The angle θ is measured from +y (up) toward +z.
import * as THREE from 'three';
import { grainOd, isPlain, nozzlesOf, portRadii, segmentsOf, type MotorDesign } from '../lib/game/motor.ts';
import { massOf, type Mass } from '../lib/game/mass.ts';
import { at200, boltsOf, caseWall, frontPinsAt, hotParts, nozzlePath, oringOf, overall, pinsAt, sizeOf, solidsOf, type PartKey, type Piece, type Pt, type Stuff } from '../lib/game/outline.ts';
import { oneOf, wallAt } from '../lib/game/nozzlepath.ts';
import { roomOn } from '../lib/game/livery.ts';
import { bodiesOf } from '../lib/game/free.ts';
import { holdersOf, lapped, type Holder } from '../lib/game/grid.ts';
import { lettering, makerOf } from './livery.ts';
import { burnable, type Materials } from './materials.ts';
import { chargeMesh, webGrid } from './chargemesh.ts';
import { freeMesh } from './freemesh.ts';
import { joints, type Face } from './joints.ts';
import { frontParts, springRing } from './frontparts.ts';
import { frontShape } from '../lib/game/front.ts';

// the outlines themselves are pure: they live in outline.ts, and are handed on here
export { clampsOn, loneClamp } from '../lib/game/livery.ts';
export { domeOf, nozzlePath, nozzleStations, outlineOf, overall, piecesOf, sizeOf, spaceOf, wallAt, type PartKey, type Pt } from '../lib/game/outline.ts';

const MM = 0.001, TAU = 2 * Math.PI;
export interface Arc { from: number; to: number }
export const FULL: Arc = { from: 0, to: TAU };
export const HALF: Arc = { from: Math.PI, to: TAU }; // the far half, for the section on the range: it is cut on the upright plane
export const SECTION: Arc = { from: (100 * Math.PI) / 180, to: TAU }; // the part that is left when the cutaway is open
/** The same for a design. With several nozzles both planes go through the axis of a nozzle, or past all of them, so that each one is whole or cut in half, as on a drawing. */
export const sectionOf = (d: MotorDesign): Arc => ({ from: cutFor(nozzlesOf(d), d.port.kind === 'sticks' ? Math.min(6, d.port.sticks) : 1) * (Math.PI / 180), to: TAU });
/** The same goes for the sticks of a bundle. For a number of nozzles and one of sticks on a ring: the best angle of the two that does for both, or half a turn, which always does. */
const NICE: Record<number, number> = { 2: 90, 3: 120, 4: 90, 5: 108, 6: 120 }, cutFor = (a: number, b: number) => (a < 2 && b < 2 ? 100 : [NICE[b], NICE[a], 120, 90, 180].find((v) => v && [a, b].every((n) => n < 2 || v % (180 / n) < 1e-9))!);
/** The radius of the gas at a place along the axis, mm, about the axis of one real nozzle: the temperatures of the nozzle are drawn from there. */
export const gasWall = (d: MotorDesign) => { const { path } = nozzlePath(d), o = oneOf(d), x0 = o.path[o.lip][0] * sizeOf(d), k = 1 / Math.sqrt(o.n); return (x: number) => wallAt(path, x) * (x >= x0 - 1e-6 ? k : 1); };

/**
 * Revolve a closed outline (x, r) about the axis. The two cut faces of a partial arc are closed, so a cutaway shows
 * solid metal. Corners sharper than about 35° keep a hard edge. `aEdge` tells the shader how near a sharp outer corner is on each side: 1 at the corner, and 1 less for each metre
 * from it. It draws the broken edge there, as light only (materials.ts): the size and the shape stay as they are.
 */
export function revolve(outline: Pt[], arc: Arc = FULL, seg = 160, unit = MM): THREE.BufferGeometry {
  const pts = outline.map(([x, r]) => new THREE.Vector2(x * unit, Math.max(0, r) * unit));
  if (THREE.ShapeUtils.isClockWise(pts)) pts.reverse();
  for (let i = pts.length - 1; i >= 0 && pts.length > 3; i--) { const p = pts[i], a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length], l = a.distanceTo(b); if (l > 1e-9 && (p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y) > 0 && (p.x - b.x) * (a.x - b.x) + (p.y - b.y) * (a.y - b.y) > 0 && Math.abs((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) < 1e-9 * l) pts.splice(i, 1); } // a point on a straight line: the cut face would leave it out, and be open there
  const n = pts.length, open = arc.to - arc.from < TAU - 1e-6, k = Math.max(8, Math.round((seg * (arc.to - arc.from)) / TAU));
  // outward normal of each edge of an anticlockwise outline
  const en = pts.map((p, i) => { const q = pts[(i + 1) % n], dx = q.x - p.x, dy = q.y - p.y, l = Math.hypot(dx, dy) || 1; return new THREE.Vector2(dy / l, -dx / l); });
  const smooth = (a: THREE.Vector2, b: THREE.Vector2) => (a.dot(b) > 0.82 ? a.clone().add(b).normalize() : a);
  const round = Math.max(1, Math.round(8 * TAU * Math.max(...pts.map((p) => p.y)))) / TAU, turnT = new Float64Array(k + 1), turnC = new Float64Array(k + 1), turnS = new Float64Array(k + 1); for (let j = 0; j <= k; j++) { const th = arc.from + ((arc.to - arc.from) * j) / k; turnT[j] = th * round; turnC[j] = Math.cos(th); turnS[j] = Math.sin(th); } // whole tiles round the part, so that there is no seam
  const size = 2 * n * (k + 1) + (open ? 2 * n : 0), pos = new Float64Array(3 * size), nor = new Float64Array(3 * size), uv = new Float32Array(2 * size), near = new Float32Array(2 * size), idx = new Uint32Array(6 * n * k + (open ? 6 * n : 0)), hard = pts.map((_, i) => { const a = en[(i + n - 1) % n], b = en[i]; return a.dot(b) <= 0.82 && a.x * b.y - a.y * b.x > 0; });
  let s = 0, o = 0, m = 0; const put = (x: number, y: number, z: number, a: number, b: number, c: number, u: number, v: number) => { pos[3 * o] = x; pos[3 * o + 1] = y; pos[3 * o + 2] = z; nor[3 * o] = a; nor[3 * o + 1] = b; nor[3 * o + 2] = c; uv[2 * o] = u; uv[2 * o + 1] = v; o++; };
  for (let i = 0; i < n; i++) { // nearly all of the time goes into this loop, so nothing is allocated in the inner one
    const a = pts[i], b = pts[(i + 1) % n], len = a.distanceTo(b);
    if (len < 1e-9 || (a.y < 1e-9 && b.y < 1e-9)) continue;
    const ea = hard[i] ? 1 : 0, eb = hard[(i + 1) % n] ? 1 : 0, na = smooth(en[i], en[(i + n - 1) % n]), nb = smooth(en[i], en[(i + 1) % n]), base = o, ax = a.x, ay = a.y, bx = b.x, by = b.y, nax = na.x, nay = na.y, nbx = nb.x, nby = nb.y, toB = eb && 1 - len, toA = ea && 1 - len, va = s * 8, vb = (s + len) * 8;
    for (let j = 0; j <= k; j++) {
      const c = turnC[j], z = turnS[j], u = turnT[j], e = 2 * o; near[e] = ea; near[e + 1] = toB; near[e + 2] = toA; near[e + 3] = eb;
      put(ax, ay * c, ay * z, nax, nay * c, nay * z, u, va); put(bx, by * c, by * z, nbx, nby * c, nby * z, u, vb);
    }
    for (let j = 0; j < k; j++) { const q = base + 2 * j; idx[m++] = q; idx[m++] = q + 2; idx[m++] = q + 1; idx[m++] = q + 1; idx[m++] = q + 2; idx[m++] = q + 3; }
    s += len;
  }
  if (open) {
    const tri = THREE.ShapeUtils.triangulateShape(pts, []);
    for (const [th, dir] of [[arc.from, -1], [arc.to, 1]] as const) {
      const c = Math.cos(th), z = Math.sin(th), base = o;
      for (const p of pts) put(p.x, p.y * c, p.y * z, 0, -z * dir, c * dir, p.x * 8, p.y * 8);
      for (const t of tri) { idx[m++] = base + t[dir < 0 ? 0 : 2]; idx[m++] = base + t[1]; idx[m++] = base + t[dir < 0 ? 2 : 0]; }
    }
  }
  const g = solid(pos.subarray(0, 3 * o), nor.subarray(0, 3 * o), uv.subarray(0, 2 * o), idx.subarray(0, m)); g.setAttribute('aEdge', new THREE.BufferAttribute(near.slice(0, 2 * o), 2)); return g;
}
const solid = (pos: ArrayLike<number>, nor: ArrayLike<number>, uv: ArrayLike<number>, idx: ArrayLike<number>) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2)); g.setIndex(new THREE.BufferAttribute(orient(idx, pos, nor), 1)); return g; };

/** Order each triangle so that it faces along its vertex normals, and leave out those without an area. */
function orient(idx: ArrayLike<number>, p: ArrayLike<number>, n: ArrayLike<number>) {
  const out = new Uint32Array(idx.length); let o = 0, most = 0; for (let t = 0; t < idx.length; t += 3) {
    const i = idx[t], j = idx[t + 1], k = idx[t + 2], a = 3 * i, b = 3 * j, c = 3 * k, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    if (x * x + y * y + z * z < 1e-22) continue; const along = x * (n[a] + n[b] + n[c]) + y * (n[a + 1] + n[b + 1] + n[c + 1]) + z * (n[a + 2] + n[b + 2] + n[c + 2]) >= 0; out[o++] = i; out[o++] = along ? j : k; out[o++] = along ? k : j; most = Math.max(most, i, j, k);
  } return most < 65535 ? new Uint16Array(out.subarray(0, o)) : out.slice(0, o); // short numbers wherever they do, as three.js has it
}

/** The arc of one nozzle about its own axis, when it stands at the angle `th` of the motor: whole, half where a cut goes through it, or null where the cutaway has taken it off. */
export function arcAt(th: number, arc: Arc): Arc | null {
  if (arc.to - arc.from > TAU - 1e-6) return FULL; const same = (a: number) => Math.abs(Math.sin((th - a) / 2)) < 1e-6; if (same(arc.from)) return { from: arc.from, to: arc.from + Math.PI }; if (same(arc.to)) return { from: arc.to + Math.PI, to: arc.to + TAU };
  const t = arc.from + ((((th - arc.from) % TAU) + TAU) % TAU); return t < arc.to ? FULL : null;
}
/** A flat plate from the axis to its edge with round holes on a circle, the first one at the angle 0. A cut goes through the middle of a hole, or past all of them. `faces`: the parts of the two cuts that show metal. */
function pierced(p: Piece, arc: Arc, seg: number, U: number): { g: THREE.BufferGeometry; faces: Face[] } {
  const xs = p.outline.map((q) => q[0]), [xa, xb] = [Math.min(...xs) * U, Math.max(...xs) * U], R = Math.max(...p.outline.map((q) => q[1])) * U, h = p.holes!, r = h.r * U, at = h.at * U, open = arc.to - arc.from < TAU - 1e-6, faces: Face[] = [], pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
  const line: THREE.Vector2[] = [], holes: THREE.Vector2[][] = [], add = (x: number, y: number, z: number, n: readonly number[], u: number, v: number) => { pos.push(x, y, z); nor.push(...n); uv.push(u * 8, v * 8); return pos.length / 3 - 1; };
  /** A strip of wall from front to back along points (y, z), each with its normal. */
  const wall = (pts: THREE.Vector2[], n: (q: THREE.Vector2) => [number, number]) => { let s = 0; pts.forEach((q, i) => { if (i) s += q.distanceTo(pts[i - 1]); const [b, c] = n(q), o = add(xa, q.x, q.y, [0, b, c], s, xa); add(xb, q.x, q.y, [0, b, c], s, xb); if (i) idx.push(o - 2, o - 1, o, o, o - 1, o + 1); }); };
  const round = (cy: number, cz: number, rad: number, a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => { const t = a + ((b - a) * i) / n; return new THREE.Vector2(cy + rad * Math.cos(t), cz + rad * Math.sin(t)); }), into = (cy: number, cz: number) => (q: THREE.Vector2): [number, number] => [(cy - q.x) / r, (cz - q.y) / r];
  /** One side of the sector, from the axis outwards: straight, or round half a hole. */
  const side = (th: number, dir: 1 | -1) => {
    const c = Math.cos(th), z = Math.sin(th), P = (d: number) => new THREE.Vector2(d * c, d * z), through = Array.from({ length: h.n }, (_, i) => (i * TAU) / h.n).some((a) => Math.abs(Math.sin((a - th) / 2)) < 1e-6), part = (a: number, b: number) => { wall([P(a), P(b)], () => [-z * dir, c * dir]); faces.push({ th, dir, x0: xa, x1: xb, r0: a, r1: b }); };
    if (!through) { part(0, R); return [P(0), P(R)]; } part(0, at - r); part(at + r, R); const half = round(at * c, at * z, r, th + Math.PI, th + Math.PI + dir * Math.PI, 32); wall(half, into(at * c, at * z)); return [P(0), ...half, P(R)];
  };
  const k = Math.max(8, Math.round((seg * (arc.to - arc.from)) / TAU)), rim = round(0, 0, R, arc.from, arc.to, k); wall(rim, (q) => [q.x / R, q.y / R]);
  if (open) { const a = side(arc.from, -1), b = side(arc.to, 1); line.push(...a, ...rim.slice(1, -1), ...b.reverse().slice(0, -1)); } else line.push(...rim.slice(0, -1));
  for (let i = 0; i < h.n; i++) { const th = (i * TAU) / h.n, own = arcAt(th, arc); if (own !== FULL) continue; const cy = at * Math.cos(th), cz = at * Math.sin(th), ring = round(cy, cz, r, 0, TAU, 64); wall(ring, into(cy, cz)); holes.push(ring.slice(0, -1)); }
  if (THREE.ShapeUtils.isClockWise(line)) line.reverse(); for (const q of holes) if (!THREE.ShapeUtils.isClockWise(q)) q.reverse(); const all = [line, ...holes].flat(), tri = THREE.ShapeUtils.triangulateShape(line, holes);
  for (const [x, n] of [[xa, -1], [xb, 1]] as const) { const o = pos.length / 3; for (const q of all) add(x, q.x, q.y, [n, 0, 0], q.x, q.y); for (const t of tri) idx.push(o + t[0], o + t[1], o + t[2]); }
  return { g: solid(pos, nor, uv, idx), faces };
}
/**
 * The bars of a holder (grid.ts) as one shape. A cut goes along the middle of a bar, or past all of them. The sides of a bar look round the axis of the motor, as a cut face does, and the shader would rule its
 * lines on them: a shorter normal says that they are none, and the light does not mind.
 */
function barred(h: Holder, arc: Arc, U: number): { g: THREE.BufferGeometry; faces: Face[] } {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [], faces: Face[] = [], w = (h.wide / 2) * U, X = [h.b0 * U, h.b1 * U];
  for (const b of h.bars) {
    const own = arcAt(b.th, arc); if (!own) continue; const R = lapped(b).map((r) => r * U), c = Math.cos(b.th), z = Math.sin(b.th), on = (a: number) => own !== FULL && Math.abs(Math.sin((b.th - a) / 2)) < 1e-6, T = [on(arc.from) ? 0 : -w, on(arc.to) ? 0 : w], P = (i: number, j: number, k: number) => { const r = R[j], t = T[k]; return [X[i], r * c - t * z, r * z + t * c]; };
    const face = (corners: [number, number, number][], n: number[]) => { const o = pos.length / 3; for (const q of corners) { const p = P(...q); pos.push(...p); nor.push(...n); uv.push(8 * (n[0] ? p[1] : p[0]), 8 * (n[0] ? p[2] : R[q[1]])); } idx.push(o, o + 1, o + 2, o, o + 2, o + 3); };
    for (const k of [0, 1]) { const cut = !T[k], s = (k ? 1 : -1) * (cut ? 1 : 0.6); face([[0, 0, k], [1, 0, k], [1, 1, k], [0, 1, k]], [0, -z * s, c * s]); if (cut) faces.push({ th: b.th, dir: k ? 1 : -1, x0: X[0], x1: X[1], r0: R[0], r1: R[1] }); }
    for (const i of [0, 1]) face([[i, 0, 0], [i, 1, 0], [i, 1, 1], [i, 0, 1]], [i ? 1 : -1, 0, 0]); for (const j of [0, 1]) face([[0, j, 0], [1, j, 0], [1, j, 1], [0, j, 1]], [0, (j ? 1 : -1) * c, (j ? 1 : -1) * z]);
  } return { g: solid(pos, nor, uv, idx), faces };
}
const PROUD = 0.6; // mm that a pin is drawn to stand out of the ring, so that it can be seen there
/** A pin that a cut goes through, in the axes of the motor: what is left of it, and the flat face on the cut. `th`: the angle of the pin, `cut` that of the plane, `dir` the side that was taken off. */
function cutPin(p: { x: number; dia: number; from: number; to: number }, th: number, cut: number, dir: 1 | -1, U: number): THREE.BufferGeometry {
  const a = p.dia / 2, d = Math.sin(th - cut) / Math.cos(th - cut), g = revolve([[p.from, 0], [p.from, a], [p.to, a], [p.to + PROUD, a - PROUD], [p.to + PROUD, 0]], FULL, 32, U), P = g.attributes.position, N = g.attributes.normal, pos: number[] = [], nor: number[] = [], flat: boolean[] = [], c = Math.cos(th), z = Math.sin(th), nc = [0, -Math.sin(cut) * dir, Math.cos(cut) * dir];
  for (let i = 0; i < P.count; i++) { const u = P.getX(i), v = P.getY(i); let t = P.getZ(i); const edge = -u * d; flat.push((t - edge) * dir >= -1e-9); if (flat[i]) t = edge; pos.push(p.x * U + v, u * c - t * z, u * z + t * c); nor.push(N.getY(i), N.getX(i) * c - N.getZ(i) * z, N.getX(i) * z + N.getZ(i) * c); }
  // what was pressed flat is the cut face, so the pin stays closed
  const from = g.index!.array, idx: number[] = []; for (let i = 0; i < from.length; i += 3) { const t = [from[i], from[i + 1], from[i + 2]]; if (t.every((q) => flat[q])) for (const q of t) { idx.push(pos.length / 3); pos.push(pos[3 * q], pos[3 * q + 1], pos[3 * q + 2]); nor.push(...nc); } else idx.push(...t); }
  g.dispose(); return solid(pos, nor, Array.from({ length: pos.length / 3 }, (_, i) => [pos[3 * i] * 8, Math.hypot(pos[3 * i + 1], pos[3 * i + 2]) * 8]).flat(), idx);
}

/**
 * A solid as it stands in the motor. One that stands several times is turned about its own axis, and all the whole ones share their shape. In a cutaway one that the cut goes through is a half, and those on the
 * side that is taken off are left out. `small`: the sides of a full turn of such a one.
 */
function standing(s: Piece, arc: Arc, seg: number, small: number, U: number) {
  if (s.holes) return [{ ...pierced(s, arc, seg, U), own: arc, y: 0, z: 0 }]; const shapes = new Map<number, THREE.BufferGeometry>(), out: { g: THREE.BufferGeometry; own: Arc; y: number; z: number; faces?: Face[] }[] = [];
  for (let i = 0; i < (s.n ?? 1); i++) { const th = s.n ? (i * TAU) / s.n : 0, own = s.n ? arcAt(th, arc) : arc; if (!own) continue; let g = shapes.get(own.from); if (!g) shapes.set(own.from, (g = revolve(s.outline, own, s.n ? small : seg, U))); out.push({ g, own, y: s.n ? s.at! * U * Math.cos(th) : 0, z: s.n ? s.at! * U * Math.sin(th) : 0 }); } return out;
}
/** The metal of the aft closure alone, for the stress view, which draws it in grey where its model leaves it out. */
export const closureMetal = (real: MotorDesign, arc: Arc) => solidsOf(real).filter((s) => s.stuff === 'closure' && s.part === 'closure').flatMap((s) => standing(s, arc, 160, 72, MM * sizeOf(real)));

/** The metal of a front that is no dome, for the same view: what the picture of the model ends before, x in the lengths of a 200 mm case. `all`: with the lid, what holds it and the plug, and not only the case. */
export const frontMetal = (real: MotorDesign, arc: Arc, x: number, all = true) => solidsOf(real).flatMap((s) => {
  if (all && (s.part === 'lid' || s.part === 'lock' || s.part === 'plug') && s.stuff !== 'insulation') return standing(s, arc, 160, 72, MM * sizeOf(real)).map((q) => ({ ...q, part: s.part }));
  if (s.part !== 'case' || (s.stuff !== 'case' && s.stuff !== 'closure')) return []; const o = s.outline.flatMap((p, i): Pt[] => { const w = s.outline[(i + s.outline.length - 1) % s.outline.length], cross = (w[0] - x) * (p[0] - x) < 0 ? [[x, w[1] + ((p[1] - w[1]) * (x - w[0])) / (p[0] - w[0])] as Pt] : []; return p[0] <= x ? [...cross, p] : cross; });
  return o.length < 3 ? [] : standing({ ...s, outline: o }, arc, 160, 72, MM * sizeOf(real)).map((q) => ({ ...q, part: s.part }));
});

/** How far the wall of the nozzle stands further out than it is drawn, mm, at a place along the axis, mm; less than 0 under a deposit. `xs`: places at which its line needs a point. */
export interface Worn { at(x: number): number; xs: number[] }
export interface Motor {
  group: THREE.Group;
  parts: Record<PartKey, THREE.Group>;
  exitX: number; headX: number; // m
  mass: Mass['parts']; // kg, of the parts as drawn; the charge is left out
  /** mm burned, glow 0–1, and the web of each length of the charge (`webs` of a Frame), if it has several. `y` may be more than the first of them, so that nothing is left after the burn. */
  setWeb(y: number, burning: number, webs?: ArrayLike<number>): void;
  bore(share: number): number; // m, radius of the port at a share of the arc
  setWear(worn: Worn | null): void;
  explode(k: number): void;
  spans(k: number): Partial<Record<PartKey, Span>>;
  /** What stands on the case besides its maker: the motor's own name, if it has one (undefined: none), and the paint that it stands on. With '' the case shows nothing at all. */
  letter(name: string | undefined, paint: string | undefined): void;
  dispose(): void;
}
export interface Span { x0: number; x1: number; r: number } // m
const rows = new Map<string, number[][]>(), rowsFor = (key: string) => { const t = rows.get(key) ?? []; rows.delete(key); rows.set(key, t); if (rows.size > 6) rows.delete(rows.keys().next().value!); return t; };

export function buildMotor(real: MotorDesign, M: Materials, arc: Arc, seg = 160, stand = false): Motor { // stand: on the stand of the range
  const size = sizeOf(real), U = MM * size, d = at200(real), { L, bx, thread, head } = caseWall(real), Rg = grainOd(d) / 2;
  const { exitX } = nozzlePath(d), group = new THREE.Group();
  const parts = {} as Motor['parts'];
  const put = (key: PartKey, mesh: THREE.Object3D) => {
    if (!parts[key]) { parts[key] = new THREE.Group(); parts[key].name = key; group.add(parts[key]); }
    mesh.traverse((o) => { o.castShadow = o.receiveShadow = true; o.userData.part = key; });
    parts[key].add(mesh);
  };
  // Every solid that is a body of revolution. A wound case has a metal end ring and a metal boss
  const made: Record<Stuff, THREE.Material> = { grid: M.grid, case: M.case, closure: M.closure, lock: M.lock, insulation: M.rubber, wrap: M.wrap, insert: M.graphite, backing: M.backing, cone: M.cone, sleeve: M.sleeve, filler: M.filler }, wearing: { stuff: 'insert' | 'cone'; own: Arc; m: THREE.Mesh }[] = [], small = nozzlesOf(d) > 1 ? Math.max(64, Math.round((seg * 1.2) / Math.sqrt(nozzlesOf(d)))) : seg;
  const shape = frontShape(real);
  for (const s of solidsOf(real)) if (s.part === 'lock') for (const { g, hole } of springRing(s, arc, seg, U)) { const m = new THREE.Mesh(g, hole ? M.black : M.lock); put('lock', m); if (hole) m.userData.hot = 20; }
  else if (shape && s.stuff === 'insulation' && s.outline === shape.lining) { const m = new THREE.Mesh(revolve(s.outline, arc, seg, U), M.rubber); put('lid', m); m.userData.part = 'insulation'; } // the lining of a lid is glued to it, and comes off with it
  else for (const { g, own, y, z, faces } of standing(s, arc, seg, small, U)) { const m = new THREE.Mesh(g, made[s.stuff]); m.position.set(0, y, z); if (faces) m.userData.faces = faces; if (s.stuff === 'insert' || s.stuff === 'cone') wearing.push({ stuff: s.stuff, own, m }); put(s.part, m); }

  for (const h of holdersOf(d)) { const { g, faces } = barred(h, arc, U), m = new THREE.Mesh(g, M.grid); m.userData.faces = faces; put('grid', m); } parts.grid ??= Object.assign(new THREE.Group(), { name: 'grid' }); // empty round a charge that is bonded to its case

  // the company and the motor's own name, on both sides and clear of the clamps of the stand. They can be changed without building the motor again
  const room = roomOn(real, stand), under = arc.from + 0.32, signs = lettering({ ...room, M, U, arc, by: makerOf(real), put: (m) => put('case', m), drop: (m) => { parts.case.remove(m); }, // in a cutaway the near side is what is left of the wall below the cut. With six nozzles that is the underside, where nobody could read it
    fields: [...(arc === FULL ? [{ ...room, at: 1.2 }] : under < 2.35 ? [{ ...room, tall: 46, at: under }] : []), { ...room, at: TAU - 1.2, back: true }] });
  signs.letter(real.name, real.paint);

  const bolt = (key: PartKey, x: number, pcd: number, n: number, dia: number, dir: 1 | -1) => {
    const head = revolve([[0, 0], [0, dia * 0.72], [0.6, dia * 0.78], [dia - 0.8, dia * 0.78], [dia, dia * 0.7], [dia, dia * 0.42], [dia * 0.45, dia * 0.42], [dia * 0.45, 0]], FULL, 24, U);
    const washer = revolve([[-1.6, 0], [-1.6, dia], [0, dia], [0, 0]], FULL, 24, U);
    const at: THREE.Matrix4[] = [];
    for (let i = 0; i < n; i++) {
      const th = ((i + 0.5) / n) * TAU;
      if (th < arc.from + 0.06 || th > arc.to - 0.02) continue;
      at.push(new THREE.Matrix4().compose(new THREE.Vector3((x + 1.6 * dir) * U, pcd * Math.cos(th) * U, pcd * Math.sin(th) * U),
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), dir > 0 ? 0 : Math.PI), new THREE.Vector3(1, 1, 1)));
    }
    for (const [g, m] of [[head, M.black], [washer, M.steel]] as const) {
      const im = new THREE.InstancedMesh(g, m, at.length);
      at.forEach((q, i) => im.setMatrixAt(i, q));
      put(key, im);
    }
  };
  const { nuts } = frontParts(real, { put, M, arc, seg, U }); // what holds a lid, and the seals of the front
  for (const b of boltsOf(real)) if (b.part !== 'lock') bolt(b.part, b.x, b.pcd, b.n, b.dia, b.dir); if (thread) put('bolts', new THREE.Group());
  // Round pins, from outside through the ring into the closure. One that a cut goes through shows its flat half there. Exploded, each comes out the way it went in
  const pins = pinsAt(real), rows_: { m: THREE.Object3D; at: number[]; x: number }[] = [], pinned = (pins: NonNullable<ReturnType<typeof pinsAt>>, key: PartKey, metal: THREE.Material) => {
    const whole: number[] = [], ends: [number, 1 | -1][] = arc.to - arc.from < TAU - 1e-6 ? [[arc.from, -1], [arc.to, 1]] : [], wide = pins.dia / 2 / pins.to, x = pins.x; put(key, new THREE.Group());
    for (let i = 0; i < pins.n; i++) { const th = (i * TAU) / pins.n, hit = ends.find(([a]) => Math.abs(Math.sin((th - a) / 2)) < Math.sin(wide / 2)); if (hit) { const m = new THREE.Mesh(cutPin(pins, th, hit[0], hit[1], U), metal); put(key, m); rows_.push({ m, at: [th], x }); } else { const t = arc.from + ((((th - arc.from) % TAU) + TAU) % TAU); if (t < arc.to) whole.push(th); } }
    if (whole.length) { const a = pins.dia / 2, m = new THREE.InstancedMesh(revolve([[pins.from, 0], [pins.from, a], [pins.to, a], [pins.to + PROUD, a - PROUD], [pins.to + PROUD, 0]], FULL, 28, U), metal, whole.length); put(key, m); rows_.push({ m, at: whole, x });
      const rim = new THREE.InstancedMesh(revolve([[pins.to - 0.3, a], [pins.to - 0.3, a + 0.7], [pins.to + 0.15, a + 0.7], [pins.to + 0.15, a]], FULL, 28, U), M.black, whole.length); put(key, rim); rows_.push({ m: rim, at: whole, x }); } // the edge of each hole, dark
  }, frontPins = frontPinsAt(real); if (pins) pinned(pins, 'bolts', M.pin); if (frontPins) pinned({ ...frontPins, from: frontPins.from - 0.4 - frontPins.dia ** 2 / (8 * frontPins.from) }, 'lock', M.lock); // they end a little inside the hollow rim of the lid, which is round: flush ends would lie half in its metal
  const pull = (k: number) => { const out = 0.62 * k * 200 * U * 0.45; for (const q of rows_) { const im = q.m as THREE.InstancedMesh; if (!im.isInstancedMesh) { im.position.set(0, out * Math.cos(q.at[0]), out * Math.sin(q.at[0])); continue; } q.at.forEach((th, i) => { const c = Math.cos(th), z = Math.sin(th); im.setMatrixAt(i, new THREE.Matrix4().makeBasis(new THREE.Vector3(0, c, z), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, z, -c)).setPosition(q.x * U, out * c, out * z)); }); im.instanceMatrix.needsUpdate = true; im.boundingBox = im.boundingSphere = null; } }; pull(0);
  let worn: Worn | null = null;
  const setWear = (w: Worn | null) => { if (w === worn) return; worn = w; const hot = hotParts(real, w?.at, w?.xs), made_ = new Map<string, THREE.BufferGeometry>(); for (const { stuff, own, m } of wearing) { const id = `${stuff} ${own.from}`; let g = made_.get(id); if (!g) { made_.set(id, (g = revolve(hot[stuff], own, small, U))); m.geometry.dispose(); } m.geometry = g; } };

  const o = oringOf(real), oring = new THREE.TorusGeometry(o.r * U, o.section * U, 14, seg, arc.to - arc.from);
  // a torus lies in x–y from +x: turn it so that it runs about the motor axis from θ = arc.from
  oring.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, Math.cos(arc.from), Math.sin(arc.from)), new THREE.Vector3(0, -Math.sin(arc.from), Math.cos(arc.from)), new THREE.Vector3(1, 0, 0)));
  oring.translate(o.x * U, 0, 0);
  put('seal', new THREE.Mesh(oring, M.seal));

  const flame = burnable(M.burning.clone(), M, true, undefined, d.port.kind === 'rod' ? new THREE.Vector3(0.31, 0.7, 0.5) : undefined); let solid_: ReturnType<typeof burnable>, setWeb: Motor['setWeb'], bore: Motor['bore'], early: ReturnType<typeof setTimeout> | undefined;
  /** Propellant that stands free in the gas, from freemesh.ts: two meshes for each body, what burns and what does not. Each has flames of its own, or the same bands would run across all of them. */
  const loose = () => {
    const q = freeMesh(real, arc, arcAt, Math.max(40, Math.round(seg * Math.sqrt(bodiesOf(d)[0].r / Rg)))), fires: ReturnType<typeof burnable>[] = [], sets = q.shapes.map((s) => [s.skin, s.fire].filter((k) => k.index.length).map((k) => {
      const g = new THREE.BufferGeometry(); for (const [n, a] of [['position', k.pos], ['normal', k.nor], ['aFront', k.front]] as const) g.setAttribute(n, new THREE.BufferAttribute(a, 3).setUsage(THREE.DynamicDrawUsage)); g.setIndex(new THREE.BufferAttribute(k.index, 1)); g.boundingSphere = new THREE.Sphere();
      return { g, on: s.at.map(([y, z]) => { let mat = solid_.m; if (k === s.fire) { const i = fires.length, f = burnable(M.burning.clone(), M, true, undefined, new THREE.Vector3(0.137 * i, 0.9 * Math.cos(2.4 * i), 0.9 * Math.sin(2.4 * i))); fires.push(f); mat = f.m; } const m = new THREE.Mesh(g, mat); m.position.set(0, y, z); put('charge', m); return m; }) };
    }));
    let last = NaN; own.push(...fires); return (mm: number, burning: number) => {
      for (const f of fires) f.fire.value = burning; if (Math.abs(mm - last) < 1e-4 * size) return; last = mm; q.move(mm);
      q.shapes.forEach((s, i) => { for (const { g, on } of sets[i]) { for (const m of on) m.visible = s.there; if (!s.there) continue; g.attributes.position.needsUpdate = g.attributes.aFront.needsUpdate = true; g.boundingBox = null; g.boundingSphere!.set(new THREE.Vector3((s.x0 + s.x1) / 2, 0, 0), Math.hypot((s.x1 - s.x0) / 2, s.r)); } });
    };
  }, own: { m: THREE.Material }[] = [];
  if (d.port.kind === 'sticks') { solid_ = burnable(M.charge.clone(), M, false); const go = loose(); bore = () => Rg * U; setWeb = (mm, burning) => { solid_.fire.value = burning; go(mm, burning); }; setWeb(0, 0); }
  else if (!isPlain(d)) {
    // A charge that changes along its length, from chargemesh.ts. The bright line of the flame on the cut faces reads the web that burns before it comes there: a small table, made a moment after the motor, or at ignition
    const q = chargeMesh(real, arc), nx = 512, nr = 64, grid = new THREE.DataTexture(new Float32Array(nx * nr * 2).fill(9), nx, nr * 2, THREE.RedFormat, THREE.FloatType); grid.minFilter = grid.magFilter = THREE.NearestFilter;
    let ready = false; const table = () => { if (ready) return; ready = true; clearTimeout(early); (grid.image.data as unknown as Float32Array).set(webGrid(q.charge, [arc.from, arc.to], nx, nr, Rg).map((v) => Math.min(9, v * U))); grid.needsUpdate = true; }; if (typeof window !== 'undefined') early = setTimeout(table, 150);
    solid_ = burnable(M.charge.clone(), M, false, { map: grid, x: -L * U, length: 2 * L * U, r: Rg * U });
    const skins = q.blocks.map((b) => ([[b.skin, solid_.m], [b.fire, flame.m]] as const).map(([s, mat]) => { const g = new THREE.BufferGeometry(); for (const [n, a] of [['position', s.pos], ['normal', s.nor], ['aFront', s.front]] as const) g.setAttribute(n, new THREE.BufferAttribute(a, 3).setUsage(THREE.DynamicDrawUsage)); g.setIndex(new THREE.BufferAttribute(s.index, 1)); const m = new THREE.Mesh(g, mat); put('charge', m); return { s, g, m }; }));
    let last = NaN, was: ArrayLike<number> | undefined; bore = (s) => q.mouth(s) * U;
    setWeb = (mm, burning, webs) => {
      flame.fire.value = solid_.fire.value = burning; if (burning > 0) table(); if (Math.abs(mm - last) < 1e-4 * size && !!webs === !!was) return; last = mm; was = webs;
      const more = webs ? mm - webs[0] : 0; q.move(mm, webs && more > 1e-6 ? Array.from(webs, (w) => w + more) : webs);
      q.blocks.forEach((b, i) => { for (const { s, g, m } of skins[i]) { m.visible = b.there && s.index.length > 0; if (!m.visible) continue; for (const n of ['position', 'normal', 'aFront']) g.attributes[n].needsUpdate = true; if (s.changed) { g.index!.needsUpdate = true; s.changed = false; } g.boundingBox = null; (g.boundingSphere ??= new THREE.Sphere()).set(new THREE.Vector3((b.x0 + b.x1) / 2, 0, 0), Math.hypot((b.x1 - b.x0) / 2, Rg * U)); } });
    }; setWeb(0, 0);
  } else {
  // Charge: fixed topology, and the radii move as it burns
  const N = Math.max(48, Math.round((288 * (arc.to - arc.from)) / TAU)), ang = Array.from({ length: N + 1 }, (_, i) => arc.from + ((arc.to - arc.from) * i) / N);
  const pieces = segmentsOf(d), mids = Array.from({ length: pieces.n }, (_, i) => (-L + pieces.each / 2 + i * (pieces.each + pieces.gap)) * U), burnsAft = pieces.ends > 0, burnsFore = pieces.ends === 2;
  const open = arc.to - arc.from < TAU - 1e-6, X = (pieces.each / 2) * U, R = (Rg - 0.15) * U;
  const YS = 60, web = Rg * 1.02 - Math.min(...portRadii(d.port, 0, ang, Rg));
  // the radii at 61 depths of burn. Each row is worked out when the picture first needs it, and motors with the same charge share it
  const table = rowsFor(`${JSON.stringify(d.port)} ${Rg} ${arc.from} ${arc.to}`), row = (k: number) => (table[k] ??= portRadii(d.port, (web * k) / YS, ang, Rg - 0.15, 1));
  // one segment, and every segment is a copy of it. An end that burns belongs to the glowing surface, and the others to the body
  const body = new THREE.BufferGeometry(), port = new THREE.BufferGeometry();
  const bp = new Float32Array(((N + 1) * 4 + (N + 1) * 2 + 8) * 3), op = new Float32Array((N + 1) * 6 * 3);
  // Every face is wound so that it looks out of the charge. The contact shadows leave out what looks away, and would then shade what lies behind a cut
  const bi: number[] = [], oi: number[] = [], E0 = (N + 1) * 4, C0 = E0 + (N + 1) * 2;
  for (let i = 0; i < N; i++) {
    const a = (N + 1) * 2 + 2 * i, q = (N + 1) * 4 + 2 * i;
    if (burnsFore) oi.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); else bi.push(2 * i, 2 * i + 2, 2 * i + 1, 2 * i + 1, 2 * i + 2, 2 * i + 3); // head face
    if (burnsAft) oi.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); else bi.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); // aft face
    bi.push(E0 + 2 * i, E0 + 2 * i + 2, E0 + 2 * i + 1, E0 + 2 * i + 1, E0 + 2 * i + 2, E0 + 2 * i + 3); // outside
    oi.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2); // bore
  }
  if (open) bi.push(C0, C0 + 2, C0 + 1, C0 + 1, C0 + 2, C0 + 3, C0 + 4, C0 + 5, C0 + 6, C0 + 5, C0 + 7, C0 + 6);
  body.setAttribute('position', new THREE.BufferAttribute(bp, 3)); body.setIndex(bi);
  port.setAttribute('position', new THREE.BufferAttribute(op, 3)); port.setIndex(oi);
  // on the body, the distance from the burning surface in the port, and from a burning end in front and behind (m)
  const front = new Float32Array(bp.length).fill(9); body.setAttribute('aFront', new THREE.BufferAttribute(front, 3));
  const gone = new Uint8Array(N); solid_ = burnable(M.charge.clone(), M, false); // gone: sectors where the flame has reached the insulation
  const cast = mids.flatMap((x) => [new THREE.Mesh(body, solid_.m), new THREE.Mesh(port, flame.m)].map((m) => { m.position.x = x; put('charge', m); return m; }));
  let last = -1, radii: number[] = []; bore = (s) => Math.min(R, radii[Math.round(s * N)]);
  setWeb = (mm, burning) => {
    const y = mm / size;
    flame.fire.value = solid_.fire.value = burning;
    if (Math.abs(y - last) < 1e-4) return;
    last = y;
    const k = Math.min(YS - 1e-6, Math.max(0, (y / web) * YS)), k0 = Math.floor(k), f = k - k0, x0 = Math.min(0, -X + (burnsFore ? y * U : 0)), x1 = Math.max(x0, X - (burnsAft ? y * U : 0));
    const r0 = row(k0), r1 = f > 0 ? row(k0 + 1) : r0, rad = ang.map((_, i) => (r0[i] + f * (r1[i] - r0[i])) * U);
    radii = rad; const w = (a: Float32Array, i: number, x: number, r: number, th: number) => { a[3 * i] = x; a[3 * i + 1] = r * Math.cos(th); a[3 * i + 2] = r * Math.sin(th); };
    for (let i = 0; i <= N; i++) {
      const th = ang[i], r = Math.min(rad[i], R), a = (N + 1) * 2 + 2 * i, q = (N + 1) * 4 + 2 * i;
      w(bp, 2 * i, x0, r, th); w(bp, 2 * i + 1, x0, R, th);
      w(bp, a, x1, r, th); w(bp, a + 1, x1, R, th);
      w(bp, E0 + 2 * i, x0, R, th); w(bp, E0 + 2 * i + 1, x1, R, th);
      w(op, 2 * i, x0, r, th); w(op, 2 * i + 1, x1, r, th);
      w(op, a, x0, r, th); w(op, a + 1, x0, R, th); w(op, q, x1, r, th); w(op, q + 1, x1, R, th);
    }
    [0, N].forEach((i, e) => {
      const r = Math.min(rad[i], R), c = C0 + 4 * e;
      w(bp, c, x0, r, ang[i]); w(bp, c + 1, x1, r, ang[i]); w(bp, c + 2, x0, R, ang[i]); w(bp, c + 3, x1, R, ang[i]);
    });
    const far = 9, put3 = (i: number, d: number, x: number) => { front[3 * i] = d; front[3 * i + 1] = burnsFore ? x - x0 : far; front[3 * i + 2] = burnsAft ? x1 - x : far; };
    for (let i = 0; i <= N; i++) { // across a slanted flank the front is nearer than along the radius
      const a = Math.max(0, i - 1), b = Math.min(N, i + 1), slope = (rad[b] - rad[a]) / (ang[b] - ang[a]), r = Math.min(rad[i], R), d = ((R - r) * r) / Math.hypot(r, slope);
      for (const [q, x] of [[2 * i, x0], [(N + 1) * 2 + 2 * i, x1]]) { put3(q, 0, x); put3(q + 1, d, x); } put3(E0 + 2 * i, far, x0); put3(E0 + 2 * i + 1, far, x1);
      if (i === 0 || i === N) { const c = C0 + (i ? 4 : 0); put3(c, 0, x0); put3(c + 1, 0, x1); put3(c + 2, d, x0); put3(c + 3, d, x1); }
    }
    // where the charge has gone the insulation shows, and only what is left still glows
    let changed = false; const spent = rad.map((r) => r >= R * 0.999);
    for (let i = 0; i < N; i++) { const g = spent[i] && spent[i + 1] ? 1 : 0; if (g !== gone[i]) { gone[i] = g; changed = true; for (const [a, from] of [[body.index!.array, bi], [port.index!.array, oi]] as const) { const n = Math.floor(from.length / N); for (let j = i * n; j < (i + 1) * n; j++) a[j] = g ? 0 : from[j]; } } }
    if (changed) body.index!.needsUpdate = port.index!.needsUpdate = true;
    const left = x1 - x0 > 1e-5 && !spent.every(Boolean);
    body.attributes.aFront.needsUpdate = true; for (const g of [body, port]) { g.attributes.position.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere(); g.boundingBox = null; }
    for (const m of cast) m.visible = left;
  };
  setWeb(0, 0);
  }
  if (d.port.kind === 'rod') { const tube = setWeb, go = loose(); setWeb = (mm, burning, webs) => { tube(mm, burning, webs); go(mm, burning); }; go(0, 0); } // the tube round the rod is a charge as any other

  if (arc.to - arc.from < TAU - 1e-6) joints(parts, U);

  // in the order in which the parts are put together: seal, insert, closure, bolts, cone
  const shift: Partial<Record<PartKey, number>> = { plug: -0.14, insulation: 0, charge: 0, seal: 0.045, throat: 0.1, closure: 0.25, bolts: 0.4, cone: 0.37 }, far = Math.max(size, d.grainLength * size / 1500);
  // The grid behind the charge comes out at the rear, between the end of the case and the seal. The spider in front has come in from the rear too, and stays where it is behind the dome.
  // Of a loose charge only the ring behind it comes out: the sleeve stays round the charge, and the filler of a potted one stays where it is
  const behind = (parts.grid.children as THREE.Mesh[]).filter((m) => { m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox!; return d.mount ? b.min.x > (L - 1) * U : b.max.x > 0; }), clear = (caseWall(real).fx - L + 5) * U, draw = (k: number) => { for (const m of behind) m.position.x = k * clear; };
  // A front that comes apart does so along the axis: the plug first, then what holds the lid, then the lid with its lining, and the tube last. Pins come out sideways, and the nuts of the bolts stay near the tube
  const off: Partial<Record<PartKey, number>> = {}; if (shape) { const at = (p: PartKey, tube = false) => { const b = new THREE.Box3(), one = new THREE.Box3(); for (const o of parts[p]?.children ?? []) { const m = o as THREE.InstancedMesh; if (!m.geometry || nuts.includes(m) || (tube && m.userData.coat)) continue; if (m.isInstancedMesh) { if (!m.count) continue; m.computeBoundingBox(); one.copy(m.boundingBox!); } else { m.geometry.computeBoundingBox(); one.copy(m.geometry.boundingBox!); } b.union(one.translate(m.position)); } return b; }; let x = at('case', true).min.x; const room = 0.055 * far; for (const p of ['lid', 'lock', 'plug'] as const) { const b = at(p); if (b.isEmpty() || (p === 'lock' && frontPins)) continue; off[p] = Math.min(0, x - room * (p === 'lid' ? 1.5 : 1) - b.max.x); x = b.min.x + off[p]!; } }
  const away = (p: PartKey, k: number) => k * (off[p] ?? (pins && p === 'bolts' ? 0 : (shift[p] ?? 0)) * far);
  /** Two rings round each part, for the camera and the names: ends along the axis and the largest radius, m, when the motor is exploded by k. */
  const spans = (k: number) => Object.fromEntries((Object.keys(parts) as PartKey[]).flatMap((p) => {
    const b = new THREE.Box3(), one = new THREE.Box3(); for (const o of parts[p].children as THREE.Mesh[]) { if (!o.geometry || (p === 'grid' && !behind.includes(o)) || nuts.includes(o)) continue; const im = o as THREE.InstancedMesh; if (im.isInstancedMesh) { if (!im.count) continue; im.computeBoundingBox(); one.copy(im.boundingBox!); } else { if (!o.visible) continue; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); one.copy(o.geometry.boundingBox!); } b.union(one.translate(o.position)); }
    const s = away(p, k); return b.isEmpty() ? [] : [[p, { x0: b.min.x + s, x1: b.max.x + s, r: Math.max(b.max.y, -b.min.y, b.max.z, -b.min.z) }]]; // a threaded closure has no bolts
  })) as Partial<Record<PartKey, Span>>;
  return {
    letter: signs.letter, spans, group, parts, mass: massOf(real, 0).parts, exitX: exitX * U, headX: shape ? overall(real).head * MM : (bx - head.plug.long) * U, setWeb, setWear, bore,
    explode: (k) => { for (const p of [...Object.keys(shift), ...(shape ? ['lid', 'lock'] : [])] as PartKey[]) if (parts[p]) parts[p].position.x = away(p, k); for (const n of nuts) n.position.x = k * (0.05 * far - (off.lock ?? 0)); pull(k); draw(k); },
    dispose: () => { clearTimeout(early); signs.stop(); solid_.dispose(); group.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); flame.m.dispose(); solid_.m.dispose(); for (const f of own) f.m.dispose(); },
  };
}
