// Building with many small parts, for the machine hall: every edge is broken by a small chamfer that takes its light from the two faces beside it, so that
// an edge shines as it does on a real casting. All parts of one material become one mesh. The colour of a part and its roughness lie in its vertices. Metres.
import * as THREE from 'three';
import { labelShape, type Label } from './decals.ts';

export type V3 = readonly [number, number, number];
/** body: paint, plastic, rubber, card. metal: bare metal. glow: a lamp or a screen; its roughness is then its brightness, in tens. */
export type Stuff = 'body' | 'metal' | 'glow' | 'glass' | 'mark';
/** Points, normals and triangles; `uv` only where a picture lies on it. */
export interface Shape { p: number[]; n: number[]; i: number[]; uv?: number[] }
export interface How { /** Roughness, 0–1; for a lamp its brightness ÷ 12. */ r?: number; /** Turned about x, y and z, rad. */ turn?: V3; /** Chamfer, m. */ c?: number }

/** A box with broken edges. */
export function boxShape(w: number, h: number, d: number, c = 0.004): Shape {
  const half = [w / 2, h / 2, d / 2], k = Math.min(c, 0.45 * Math.min(w, h, d)), p: number[] = [], n: number[] = [], idx: number[] = [], at = new Map<string, number>();
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) for (const t of [-1, 1]) for (const u of [-1, 1]) { const b = (a + 1) % 3, e = (a + 2) % 3, v = [0, 0, 0], m = [0, 0, 0]; v[a] = s * half[a]; v[b] = t * (half[b] - k); v[e] = u * (half[e] - k); m[a] = s; const sign = [0, 0, 0]; sign[a] = s; sign[b] = t; sign[e] = u; at.set(`${a}${sign.join()}`, p.length / 3); p.push(...v); n.push(...m); }
  const id = (a: number, s: number[]) => at.get(`${a}${s.join()}`)!, tri = (x: number, y: number, z: number) => { const P = (i: number, q: number) => p[3 * i + q], ux = P(y, 0) - P(x, 0), uy = P(y, 1) - P(x, 1), uz = P(y, 2) - P(x, 2), vx = P(z, 0) - P(x, 0), vy = P(z, 1) - P(x, 1), vz = P(z, 2) - P(x, 2), o = (uy * vz - uz * vy) * (n[3 * x] + n[3 * y] + n[3 * z]) + (uz * vx - ux * vz) * (n[3 * x + 1] + n[3 * y + 1] + n[3 * z + 1]) + (ux * vy - uy * vx) * (n[3 * x + 2] + n[3 * y + 2] + n[3 * z + 2]); if (o > 0) idx.push(x, y, z); else idx.push(x, z, y); };
  const quad = (a: number, b: number, c_: number, d_: number) => { tri(a, b, c_); tri(b, d_, c_); };
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) { const b = (a + 1) % 3, e = (a + 2) % 3, q = (t: number, u: number) => { const g = [0, 0, 0]; g[a] = s; g[b] = t; g[e] = u; return id(a, g); }; quad(q(-1, -1), q(1, -1), q(-1, 1), q(1, 1)); }
  if (k > 0) { for (let e = 0; e < 3; e++) { const a = (e + 1) % 3, b = (e + 2) % 3; for (const s of [-1, 1]) for (const t of [-1, 1]) { const q = (u: number) => { const g = [0, 0, 0]; g[a] = s; g[b] = t; g[e] = u; return g; }; quad(id(a, q(-1)), id(a, q(1)), id(b, q(-1)), id(b, q(1))); } }
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri(id(0, [x, y, z]), id(1, [x, y, z]), id(2, [x, y, z])); }
  return { p, n, i: idx };
}

/** A body of revolution about x, from a line of points [x, radius]. A short piece between two long ones is a broken edge and takes its light from them; pieces that meet at less than 30° run into each other. `from`, `to`: a part of the turn. */
export function turnShape(line: readonly (readonly [number, number])[], seg = 32, from = 0, to = 2 * Math.PI): Shape {
  const p: number[] = [], n: number[] = [], idx: number[] = [], m = line.length - 1, len: number[] = [], nor: [number, number][] = [];
  for (let i = 0; i < m; i++) { const dx = line[i + 1][0] - line[i][0], dr = line[i + 1][1] - line[i][1], l = Math.hypot(dx, dr) || 1e-9; len.push(l); nor.push([-dr / l, dx / l]); }
  for (let i = 0; i < m; i++) {
    if (len[i] < 1e-7) continue; const end = (j: number): [number, number] => { if (j < 0 || j >= m) return nor[i]; const near = nor[i][0] * nor[j][0] + nor[i][1] * nor[j][1]; if (near > 0.86) { const a = nor[i][0] + nor[j][0], b = nor[i][1] + nor[j][1], l = Math.hypot(a, b); return [a / l, b / l]; } return near > 0.3 && len[i] < 0.5 * len[j] ? nor[j] : nor[i]; }, a = end(i - 1), b = end(i + 1), o = p.length / 3;
    for (let j = 0; j <= seg; j++) { const th = from + ((to - from) * j) / seg, C = Math.cos(th), S = Math.sin(th); p.push(line[i][0], line[i][1] * C, line[i][1] * S, line[i + 1][0], line[i + 1][1] * C, line[i + 1][1] * S); n.push(a[0], a[1] * C, a[1] * S, b[0], b[1] * C, b[1] * S); if (j < seg) { const q = o + 2 * j; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } }
  }
  return { p, n, i: idx };
}
/** A round bar along x with broken ends; with `bore`, a tube. */
export const barLine = (l: number, r: number, c = 0.003, bore = 0): [number, number][] => { const k = Math.min(c, 0.4 * (r - bore), 0.4 * l), h = l / 2; return bore ? [[-h, bore + k], [-h, r - k], [k - h, r], [h - k, r], [h, r - k], [h, bore + k], [h - k, bore], [k - h, bore], [-h, bore + k]] : [[-h, 0], [-h, r - k], [k - h, r], [h - k, r], [h, r - k], [h, 0]]; };

/** A plate with any outline in x and y, `t` thick along z, with holes. Its edges are broken too. */
export function plateShape(outline: readonly (readonly [number, number])[], t: number, holes: readonly (readonly (readonly [number, number])[])[] = [], c = 0.003): Shape {
  const pts = outline.map(([x, y]) => new THREE.Vector2(x, y)); if (THREE.ShapeUtils.isClockWise(pts)) pts.reverse(); const inner = holes.map((h) => { const q = h.map(([x, y]) => new THREE.Vector2(x, y)); if (!THREE.ShapeUtils.isClockWise(q)) q.reverse(); return q; }), p: number[] = [], n: number[] = [], idx: number[] = [], k = Math.min(c, 0.4 * t), z = t / 2;
  const shrink = (r: THREE.Vector2[]) => r.map((v, i) => { const a = r[(i + r.length - 1) % r.length], b = r[(i + 1) % r.length], e1 = v.clone().sub(a).normalize(), e2 = b.clone().sub(v).normalize(), n1 = new THREE.Vector2(-e1.y, e1.x), n2 = new THREE.Vector2(-e2.y, e2.x), m = n1.clone().add(n2); return v.clone().addScaledVector(m, k / Math.max(0.35, 1 + n1.dot(n2))); });
  const rings = [pts, ...inner], small = rings.map(shrink), flat = small.flat(), faces = THREE.ShapeUtils.triangulateShape(small[0], small.slice(1));
  for (const s of [1, -1]) { const o = p.length / 3; for (const v of flat) { p.push(v.x, v.y, s * z); n.push(0, 0, s); } for (const [a, b, d] of faces) if (s > 0) idx.push(o + a, o + b, o + d); else idx.push(o + a, o + d, o + b); }
  rings.forEach((r, ri) => { const q = small[ri]; r.forEach((v, i) => { const j = (i + 1) % r.length, w = r[j], e = w.clone().sub(v).normalize(), N = [e.y, -e.x], hN = (h: number) => { const a = r[(h + r.length - 1) % r.length], b = r[h], d = r[(h + 1) % r.length], e1 = b.clone().sub(a).normalize(), e2 = d.clone().sub(b).normalize(); if (e1.dot(e2) < 0.86) return N; const m = [e1.y + e2.y, -e1.x - e2.x], l = Math.hypot(m[0], m[1]) || 1; return [m[0] / l, m[1] / l]; }, na = hN(i), nb = hN(j), o = p.length / 3;
    for (const [a, za, mz] of [[0, z, 1], [1, z - k, 0], [1, k - z, 0], [0, -z, -1]] as const) { const A = a ? v : q[i], B = a ? w : q[j]; p.push(A.x, A.y, za, B.x, B.y, za); if (mz) n.push(0, 0, mz, 0, 0, mz); else n.push(na[0], na[1], 0, nb[0], nb[1], 0); } for (let s = 0; s < 3; s++) idx.push(o + 2 * s, o + 2 * s + 2, o + 2 * s + 1, o + 2 * s + 1, o + 2 * s + 2, o + 2 * s + 3); }); });
  return { p, n, i: idx };
}
/** A pipe or a cable through some points. */
export function pipeShape(pts: readonly V3[], r: number, sides = 8, per = 8, tight = false): Shape {
  const curve = tight ? new THREE.CurvePath<THREE.Vector3>() : new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q)), false, 'centripetal'); if (curve instanceof THREE.CurvePath) for (let i = 0; i + 1 < pts.length; i++) curve.add(new THREE.LineCurve3(new THREE.Vector3(...pts[i]), new THREE.Vector3(...pts[i + 1])));
  const g = new THREE.TubeGeometry(curve, per * (pts.length - 1), r, sides), s = { p: [...g.attributes.position.array], n: [...g.attributes.normal.array], i: [...g.index!.array] }; g.dispose(); return s;
}
const circle = (r: number, n = 16, x = 0, y = 0): [number, number][] => Array.from({ length: n }, (_, i) => [x + r * Math.cos((2 * Math.PI * i) / n), y + r * Math.sin((2 * Math.PI * i) / n)]);
export { circle };

/** A geometry of one shape alone, for a material without the vertex colours of the kit. */
export function geometryOf(s: Shape): THREE.BufferGeometry { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(s.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(s.n, 3)); if (s.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(s.uv, 2)); g.setIndex(s.i); return g; }

const eul = (t: V3) => new THREE.Quaternion().setFromEuler(new THREE.Euler(...t)), ONE = new THREE.Vector3(1, 1, 1), UP = { x: [0, 0, 0], y: [0, 0, Math.PI / 2], z: [0, -Math.PI / 2, 0] } as const;
/** Collects parts. Places are given in the axes of the group that is being built (`within`). */
export function makeBag(broken = 0.004) { // broken: how much of an edge is taken off where nothing else is said. What stands far away gets none
  const lists = new Map<Stuff, { p: number[]; n: number[]; uv: number[]; t: number[]; i: number[]; many: number; parts: [number, number, number][] }>(), M = new THREE.Matrix4(), stack: THREE.Matrix4[] = [], q = new THREE.Matrix4(), N = new THREE.Matrix3(), v = new THREE.Vector3();
  const put = (m: Stuff, s: Shape, color: number, at: V3 = [0, 0, 0], o: How & { quat?: THREE.Quaternion } = {}) => {
    let l = lists.get(m); if (!l) lists.set(m, (l = { p: [], n: [], uv: [], t: [], i: [], many: 0, parts: [] })); q.compose(v.set(...at).clone(), o.quat ?? eul(o.turn ?? [0, 0, 0]), ONE).premultiply(M); N.getNormalMatrix(q); const base = l.p.length / 3, c = new THREE.Color(color), t = [Math.sqrt(c.r) * 255, Math.sqrt(c.g) * 255, Math.sqrt(c.b) * 255, 255 * Math.min(1, o.r ?? (m === 'metal' ? 0.34 : 0.5))], off = 0.377 * l.many++;
    for (let i = 0; i < s.p.length; i += 3) { const x = s.p[i], y = s.p[i + 1], z = s.p[i + 2], a = Math.abs(s.n[i]), b = Math.abs(s.n[i + 1]), d = Math.abs(s.n[i + 2]); if (s.uv) l.uv.push(s.uv[(2 * i) / 3], s.uv[(2 * i) / 3 + 1]); else if (a > b && a > d) l.uv.push(z + off, y + 1.7 * off); else if (b > d) l.uv.push(x + off, z + 1.7 * off); else l.uv.push(x + off, y + 1.7 * off); v.set(x, y, z).applyMatrix4(q); l.p.push(v.x, v.y, v.z); v.set(s.n[i], s.n[i + 1], s.n[i + 2]).applyMatrix3(N).normalize(); l.n.push(v.x, v.y, v.z); l.t.push(...t); }
    { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < s.p.length; i++) { lo[i % 3] = Math.min(lo[i % 3], s.p[i]); hi[i % 3] = Math.max(hi[i % 3], s.p[i]); } const e = [0, 1, 2].map((a) => hi[a] - lo[a]).sort((x, y) => x - y); l.parts.push([l.i.length, s.i.length, Math.sqrt(e[1] * e[2])]); }
    for (const i of s.i) l.i.push(base + i);
  };
  const b = {
    put,
    /** Do something in the axes of a group that stands at `at`, turned by `turn`. */
    within(at: V3, turn: V3, f: () => void) { stack.push(M.clone()); M.multiply(new THREE.Matrix4().compose(new THREE.Vector3(...at), eul(turn), ONE)); f(); M.copy(stack.pop()!); },
    box: (m: Stuff, color: number, size: V3, at: V3, o: How = {}) => put(m, boxShape(...size, o.c ?? broken), color, at, o),
    /** A round bar with its axis along x, y or z; with `bore` it is a tube. */
    bar: (m: Stuff, color: number, r: number, l: number, at: V3, axis: 'x' | 'y' | 'z' = 'x', o: How & { seg?: number; bore?: number } = {}) => put(m, turnShape(barLine(l, r, o.c ?? 0.003, o.bore), o.seg ?? (r > 0.1 ? 40 : r > 0.03 ? 24 : 12)), color, at, { ...o, turn: o.turn ?? UP[axis] }),
    turned: (m: Stuff, color: number, line: readonly (readonly [number, number])[], at: V3, axis: 'x' | 'y' | 'z' = 'x', o: How & { seg?: number } = {}) => put(m, turnShape(line, o.seg ?? 32), color, at, { ...o, turn: o.turn ?? UP[axis] }),
    plate: (m: Stuff, color: number, outline: readonly (readonly [number, number])[], t: number, at: V3, o: How & { holes?: readonly (readonly (readonly [number, number])[])[] } = {}) => put(m, plateShape(outline, t, o.holes, o.c), color, at, o),
    pipe: (m: Stuff, color: number, pts: readonly V3[], r: number, o: How & { sides?: number; per?: number; tight?: boolean } = {}) => put(m, pipeShape(pts, r, o.sides, o.per, o.tight), color, [0, 0, 0], o),
    /** A round bar from a to b. */
    rod: (m: Stuff, color: number, a: V3, e: V3, r: number, o: How & { seg?: number; bore?: number } = {}) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...e).sub(A), l = d.length(); put(m, turnShape(barLine(l, r, o.c ?? 0.002, o.bore), o.seg ?? (r > 0.03 ? 20 : 10)), color, A.addScaledVector(d, 0.5).toArray() as unknown as V3, { ...o, quat: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.divideScalar(l)) }); },
    /** A square bar from a to b, w wide and h high. */
    beam: (m: Stuff, color: number, a: V3, e: V3, w: number, h: number, o: How = {}) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...e).sub(A), l = d.length(), x = d.clone().divideScalar(l), up = Math.abs(x.y) > 0.95 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0), z = x.clone().cross(up).normalize(), y = z.clone().cross(x); put(m, boxShape(l, h, w, o.c ?? broken), color, A.addScaledVector(d, 0.5).toArray() as unknown as V3, { ...o, quat: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)) }); },
    /** A rolled I-beam from a to b: h high, w wide. Its web stands upright; that of a post lies along x. */
    girder: (m: Stuff, color: number, a: V3, e: V3, h: number, w: number, o: How = {}) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...e).sub(A), l = d.length(), z = d.clone().divideScalar(l), t = h * 0.06, s = h * 0.024, up = Math.abs(z.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), x = up.clone().cross(z).normalize(); put(m, plateShape([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, -h / 2 + t], [s, -h / 2 + t], [s, h / 2 - t], [w / 2, h / 2 - t], [w / 2, h / 2], [-w / 2, h / 2], [-w / 2, h / 2 - t], [-s, h / 2 - t], [-s, -h / 2 + t], [-w / 2, -h / 2 + t]], l, [], 0.002), color, A.addScaledVector(d, 0.5).toArray() as unknown as V3, { ...o, quat: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, z.clone().cross(x), z)) }); },
    /** A label, w wide: it looks along +z unless it is turned. */
    label: (name: Label, w: number, at: V3, turn: V3 = [0, 0, 0], r = 0.5) => put('mark', labelShape(name, w), 0xffffff, at, { turn, r }),
    /** The heads of socket screws round a circle about x, or at some places. `out`: the way they look. */
    bolts: (at: readonly V3[], r: number, out: V3 = [0, 1, 0], color = 0x24272a) => { const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), new THREE.Vector3(...out).normalize()); for (const p of at) put('metal', turnShape([[0, r], [0.75 * r, r], [r, 0.8 * r], [r, 0.52 * r], [0.35 * r, 0.52 * r], [0.35 * r, 0]], 8), color, p, { quat, r: 0.42 }); },
    /** The meshes of all that has been put in, one for each material. */
    done(of: Record<Stuff, THREE.Material>, shadow = true) {
      const g = new THREE.Group(); for (const [k, l] of lists) { const e = new THREE.BufferGeometry(), cuts = [0, 0, 0, l.i.length]; l.i = [...l.parts].sort((a, b) => b[2] - a[2]).flatMap(([from, n, size]) => { if (size > 0.42) cuts[0] += n; if (size > 0.22) cuts[1] += n; if (size > 0.075) cuts[2] += n; return l.i.slice(from, from + n); }); e.userData.cuts = cuts; e.userData.body = k === 'body'; e.setAttribute('position', new THREE.Float32BufferAttribute(l.p, 3)); e.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(l.n, (x) => Math.round(127 * x)), 3, true)); e.setAttribute('uv', new THREE.Float32BufferAttribute(l.uv, 2)); e.setAttribute('tint', new THREE.BufferAttribute(Uint8Array.from(l.t, Math.round), 4, true)); e.setIndex(l.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(l.i, 1) : new THREE.Uint16BufferAttribute(l.i, 1)); e.computeBoundingSphere(); const o = new THREE.Mesh(e, of[k]); o.castShadow = shadow && (k === 'body' || k === 'metal'); o.receiveShadow = k !== 'glow' && k !== 'glass'; if (k === 'glass') o.renderOrder = 3; if (k === 'mark') o.renderOrder = 1; g.add(o); } return g;
    },
    get triangles() { let n = 0; for (const l of lists.values()) n += l.i.length / 3; return n; },
  };
  return b;
}
/** How much of its small things a machine shows: −2 only the painted bodies, for a mirror, −1 at the other end of the hall, 0 far off, 1 behind the one that runs, 2 all. The parts lie in the order of their size, so that each is only an end of the list. What is marked `fine` goes altogether. */
export function detail(root: THREE.Object3D, level: number) { root.traverse((o) => { if (o.userData.fine) o.visible = level === 2; const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined, c = g?.userData.cuts as number[] | undefined; if (c && !o.userData.own) { g!.setDrawRange(0, level === 2 ? Infinity : c[Math.max(0, level + 1)]); if ((o as THREE.InstancedMesh).isInstancedMesh !== true) o.visible = level === 2 || (c[Math.max(0, level + 1)] > 0 && (level > -2 || g!.userData.body)); } }); }
export type Bag = ReturnType<typeof makeBag>;
