// The surface of propellant that stands free in the gas: a rod, and the tubes of a bundle. Each body stands in its own axes, so that all whole ones share one skin, and one that a cut goes through is a half or a
// sector with flat faces. As in chargemesh.ts nothing is built again while the motor burns: the arrays keep their size, and only the numbers in them change. No three.js here, so that the tests can weigh it.
// Units: the lengths of a 200 mm case in, metres from the middle of the charge out.
import { bodiesOf, leftOf, reachOf, type Body } from '../lib/game/free.ts';
import { segmentsOf, type MotorDesign } from '../lib/game/motor.ts';
import { at200, sizeOf } from '../lib/game/size.ts';
import type { Skin } from './chargemesh.ts';

const TAU = 2 * Math.PI;
type Arc = { from: number; to: number };
/** Bodies that look the same: the part of a turn that is left of each, and where they stand, m. `skin` does not burn: the cut faces, and the ends that are inhibited. `fire` is the burning surface. */
export interface FreeShape { own: Arc; at: [y: number, z: number][]; skin: Skin; fire: Skin; there: boolean; x0: number; x1: number; r: number }

/** `own` gives the arc that is left of a body at an angle of the motor, about its own axis, or null: arcAt() of geometry.ts. `seg`: the sides of a whole turn. */
export function freeMesh(real: MotorDesign, arc: Arc, own: (th: number, arc: Arc) => Arc | null, seg = 72): { shapes: FreeShape[]; move(y: number): void } {
  const d = at200(real), U = 0.001 * sizeOf(real), ends = segmentsOf(d).ends, kinds = new Map<string, { q: Body; shape: FreeShape; n: number; cos: number[]; sin: number[] }>();
  for (const q of bodiesOf(d)) {
    const ring = Math.hypot(q.y, q.z), a = ring < 1e-6 ? arc : own(Math.atan2(q.z, q.y), arc); if (!a) continue; const key = `${a.from.toFixed(6)} ${a.to.toFixed(6)}`, was = kinds.get(key); if (was) { was.shape.at.push([q.y * U, q.z * U]); continue; }
    const open = a.to - a.from < TAU - 1e-6, n = Math.max(12, Math.round((seg * (a.to - a.from)) / TAU)), ang = Array.from({ length: n + 1 }, (_, i) => a.from + ((a.to - a.from) * i) / n), shut = 2 - ends, rows = q.solid ? 2 : 3; // rows across an end or a cut face: the glow of the flame grows weaker toward the middle of the wall, so a row stands there
    const skin = (v: number, t: number): Skin => ({ pos: new Float32Array(3 * v), nor: new Float32Array(3 * v), front: new Float32Array(3 * v), index: new Uint32Array(3 * t), changed: false }), end = (n + 1) * rows, endT = q.solid ? n : 2 * n * (rows - 1);
    kinds.set(key, { q, n, cos: ang.map(Math.cos), sin: ang.map(Math.sin), shape: { own: a, at: [[q.y * U, q.z * U]], skin: skin(shut * end + (open ? 4 * rows : 0), shut * endT + (open ? 4 * (rows - 1) : 0)), fire: skin((q.solid ? 2 : 4) * (n + 1) + ends * end, (q.solid ? 2 : 4) * n + ends * endT), there: true, x0: 0, x1: 0, r: 0 } });
  }
  // what does not change: which corners make a triangle, wound so that it looks out of the propellant, and the normals
  for (const { q, n, cos, sin, shape } of kinds.values()) {
    const rows = q.solid ? 2 : 3, at = { s: 0, f: 0, si: 0, fi: 0 }, tri = (burns: boolean, ...v: number[]) => { const K = burns ? shape.fire : shape.skin; for (const i of v) K.index[burns ? at.fi++ : at.si++] = i; }, nor = (burns: boolean, x: number, y: number, z: number) => { const K = burns ? shape.fire : shape.skin, i = 3 * (burns ? at.f++ : at.s++); K.nor[i] = x; K.nor[i + 1] = y; K.nor[i + 2] = z; };
    for (const side of q.solid ? [1] : [1, -1]) { const o = at.f; for (let i = 0; i <= n; i++) for (let e = 0; e < 2; e++) nor(true, 0, side * cos[i], side * sin[i]); for (let i = 0; i < n; i++) { const a = o + 2 * i; if (side > 0) tri(true, a, a + 2, a + 1, a + 1, a + 2, a + 3); else tri(true, a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    for (const [dir, burns] of [[-1, ends === 2], [1, ends > 0]] as const) { const o = burns ? at.f : at.s; for (let i = 0; i <= n; i++) for (let k = 0; k < rows; k++) nor(burns, dir, 0, 0); for (let i = 0; i < n; i++) for (let k = 0; k < rows - 1; k++) { const a = o + rows * i + k, b = a + rows; if (q.solid) { if (dir > 0) tri(burns, a, a + 1, b + 1); else tri(burns, a, b + 1, a + 1); } else if (dir > 0) tri(burns, a, a + 1, b, a + 1, b + 1, b); else tri(burns, a, b, a + 1, a + 1, b, b + 1); } }
    if (shape.own.to - shape.own.from < TAU - 1e-6) for (const [e, i] of [[0, 0], [1, n]] as const) { const o = at.s, t = e ? 1 : -1; for (let k = 0; k < rows; k++) for (let j = 0; j < 2; j++) nor(false, 0, -t * sin[i], t * cos[i]); for (let k = 0; k < rows - 1; k++) { const a = o + 2 * k; if (e) tri(false, a, a + 1, a + 2, a + 1, a + 3, a + 2); else tri(false, a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
  }
  /** Bring the arrays to a web, mm in the real size. */
  const move = (web: number) => { const y = web / sizeOf(real), x = reachOf(d, y); for (const { q, n, cos, sin, shape } of kinds.values()) {
    const l = x && leftOf(q, y); shape.there = !!l; if (!l || !x) continue; const X = [x[0] * U, x[1] * U], r = q.solid ? [0, l[1]] : [l[0], (l[0] + l[1]) / 2, l[1]], far = q.solid ? [l[1] * U, 0] : [0, ((l[1] - l[0]) / 2) * U, 0]; shape.x0 = X[0]; shape.x1 = X[1]; shape.r = l[1] * U; let s = 0, f = 0;
    const put = (burns: boolean, px: number, rad: number, i: number, d0: number) => { const K = burns ? shape.fire : shape.skin, j = 3 * (burns ? f++ : s++); K.pos[j] = px; K.pos[j + 1] = rad * cos[i] * U; K.pos[j + 2] = rad * sin[i] * U; K.front[j] = d0; K.front[j + 1] = ends === 2 ? px - X[0] : 9; K.front[j + 2] = ends ? X[1] - px : 9; };
    for (const rad of q.solid ? [l[1]] : [l[1], l[0]]) for (let i = 0; i <= n; i++) { put(true, X[0], rad, i, 0); put(true, X[1], rad, i, 0); }
    for (const [e, burns] of [[0, ends === 2], [1, ends > 0]] as const) for (let i = 0; i <= n; i++) r.forEach((rad, k) => put(burns, X[e], rad, i, far[k]));
    if (shape.own.to - shape.own.from < TAU - 1e-6) for (const i of [0, n]) r.forEach((rad, k) => { put(false, X[0], rad, i, far[k]); put(false, X[1], rad, i, far[k]); });
  } };
  move(0); return { shapes: [...kinds.values()].map((k) => k.shape), move };
}
