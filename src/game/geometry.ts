// The 3D motor, built in code from the design, so that a change of dimension changes the shape. Scene units are metres;
// the design is in mm. The axis is x, with the head end at −x. The angle θ is measured from +y (up) toward +z.
import * as THREE from 'three';
import { grainOd, metalOf, portRadii, segmentsOf, type MotorDesign } from '../lib/game/motor.ts';
import { massOf } from '../lib/game/mass.ts';
import { at200, boltsOf, caseWall, hotParts, nozzlePath, oringOf, sizeOf, solidsOf, type PartKey, type Pt, type Stuff } from '../lib/game/outline.ts';
import { burnable, lettering, type Materials } from './materials.ts';
import { joints } from './joints.ts';

// the outlines themselves are pure: they live in outline.ts, and are handed on here
export { domeOf, nozzlePath, nozzleStations, outlineOf, overall, piecesOf, sizeOf, spaceOf, wallAt, wearAt, type PartKey, type Pt } from '../lib/game/outline.ts';

const MM = 0.001, TAU = 2 * Math.PI;
export interface Arc { from: number; to: number }
export const FULL: Arc = { from: 0, to: TAU };
export const HALF: Arc = { from: Math.PI, to: TAU }; // the far half, for the section on the range: it is cut on the upright plane
export const SECTION: Arc = { from: (100 * Math.PI) / 180, to: TAU }; // the part that is left when the cutaway is open

/**
 * Revolve a closed outline (x, r) about the axis. The two cut faces of a partial arc are closed, so a cutaway shows
 * solid metal. Corners sharper than about 35° keep a hard edge.
 */
export function revolve(outline: Pt[], arc: Arc = FULL, seg = 160, unit = MM): THREE.BufferGeometry {
  const pts = outline.map(([x, r]) => new THREE.Vector2(x * unit, Math.max(0, r) * unit));
  if (THREE.ShapeUtils.isClockWise(pts)) pts.reverse();
  const n = pts.length, open = arc.to - arc.from < TAU - 1e-6, k = Math.max(8, Math.round((seg * (arc.to - arc.from)) / TAU));
  // outward normal of each edge of an anticlockwise outline
  const en = pts.map((p, i) => { const q = pts[(i + 1) % n], dx = q.x - p.x, dy = q.y - p.y, l = Math.hypot(dx, dy) || 1; return new THREE.Vector2(dy / l, -dx / l); });
  const smooth = (a: THREE.Vector2, b: THREE.Vector2) => (a.dot(b) > 0.82 ? a.clone().add(b).normalize() : a);
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [], round = Math.max(1, Math.round(8 * TAU * Math.max(...pts.map((p) => p.y)))) / TAU; // whole tiles round the part, so that there is no seam
  let s = 0;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n], len = a.distanceTo(b);
    if (len < 1e-9 || (a.y < 1e-9 && b.y < 1e-9)) continue;
    const na = smooth(en[i], en[(i + n - 1) % n]), nb = smooth(en[i], en[(i + 1) % n]), base = pos.length / 3;
    for (let j = 0; j <= k; j++) {
      const th = arc.from + ((arc.to - arc.from) * j) / k, c = Math.cos(th), z = Math.sin(th);
      for (const [p, m, v] of [[a, na, s], [b, nb, s + len]] as const) {
        pos.push(p.x, p.y * c, p.y * z); nor.push(m.x, m.y * c, m.y * z); uv.push(th * round, v * 8);
      }
    }
    for (let j = 0; j < k; j++) { const q = base + 2 * j; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
    s += len;
  }
  if (open) {
    const tri = THREE.ShapeUtils.triangulateShape(pts, []);
    for (const [th, dir] of [[arc.from, -1], [arc.to, 1]] as const) {
      const c = Math.cos(th), z = Math.sin(th), base = pos.length / 3;
      for (const p of pts) { pos.push(p.x, p.y * c, p.y * z); nor.push(0, -z * dir, c * dir); uv.push(p.x * 8, p.y * 8); }
      for (const t of tri) dir < 0 ? idx.push(base + t[0], base + t[1], base + t[2]) : idx.push(base + t[2], base + t[1], base + t[0]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(orient(idx, pos, nor));
  return g;
}

/** Order each triangle so that it faces along its vertex normals. */
function orient(idx: number[], pos: number[], nor: number[]) {
  const P = (i: number) => new THREE.Vector3(pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]);
  const out: number[] = [], ab = new THREE.Vector3(), ac = new THREE.Vector3();
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t], idx[t + 1], idx[t + 2]], A = P(a);
    const f = ab.copy(P(b)).sub(A).cross(ac.copy(P(c)).sub(A));
    if (f.lengthSq() < 1e-22) continue;
    let d = 0;
    for (const v of [a, b, c]) d += f.x * nor[3 * v] + f.y * nor[3 * v + 1] + f.z * nor[3 * v + 2];
    out.push(a, ...(d >= 0 ? [b, c] : [c, b]));
  }
  return out;
}

export interface Motor {
  group: THREE.Group;
  parts: Record<PartKey, THREE.Group>;
  exitX: number; headX: number; // m
  mass: Record<PartKey, number>; // kg, of the parts as drawn; the charge is left out
  setWeb(y: number, burning: number): void; // mm burned, glow 0–1
  bore(share: number): number; // m, radius of the port at a share of the arc
  setWear(atThroat: number): void; // mm, radial, as drawn
  explode(k: number): void;
  spans(k: number): Partial<Record<PartKey, Span>>;
  letter(name: string | undefined, paint: string | undefined): void;
  dispose(): void;
}
export interface Span { x0: number; x1: number; r: number } // m
const rows = new Map<string, number[][]>(), rowsFor = (key: string) => { const t = rows.get(key) ?? []; rows.delete(key); rows.set(key, t); if (rows.size > 6) rows.delete(rows.keys().next().value!); return t; };

export function buildMotor(real: MotorDesign, M: Materials, arc: Arc, seg = 160): Motor {
  const size = sizeOf(real), U = MM * size, d = at200(real), isWound = metalOf(d).look === 'wound', { L, Ro, bx, thread } = caseWall(real), Rg = grainOd(d) / 2;
  const { exitX } = nozzlePath(d), group = new THREE.Group();
  const parts = {} as Motor['parts'];
  const put = (key: PartKey, mesh: THREE.Object3D) => {
    if (!parts[key]) { parts[key] = new THREE.Group(); parts[key].name = key; group.add(parts[key]); }
    mesh.traverse((o) => { o.castShadow = o.receiveShadow = true; o.userData.part = key; });
    parts[key].add(mesh);
  };
  // Every solid that is a body of revolution. A wound case has a metal end ring and a metal boss
  const made: Record<Stuff, THREE.Material> = { case: M.case, closure: M.closure, insulation: M.rubber, wrap: M.wrap, insert: M.graphite, backing: M.backing, cone: M.cone }, wearing: Partial<Record<Stuff, THREE.Mesh>> = {};
  for (const s of solidsOf(real)) { const m = new THREE.Mesh(revolve(s.outline, arc, seg, U), made[s.stuff]); if (s.stuff === 'insert' || s.stuff === 'cone') wearing[s.stuff] = m; put(s.part, m); }

  // the name, on the side that faces the camera. It can be changed without building the motor again
  let sign: THREE.Mesh | null = null;
  const letter = (name: string | undefined, on: string | undefined) => {
    if (sign) { parts.case.remove(sign); sign.geometry.dispose(); sign = null; }
    const at_ = arc === FULL ? 1.3 : 2.24, words = name && arc.from < at_ - 0.4 && arc.to > at_ + 0.4 ? lettering(name, on ? on : isWound ? 'black' : 'bare') : null; if (!words) return;
    const tall = 50, wide = Math.min(1.7 * L, tall * words.ratio), r = Ro + 0.3, g = new THREE.PlaneGeometry(wide, wide / words.ratio, 1, 16), p = g.attributes.position as THREE.BufferAttribute, q = g.attributes.normal as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) { const th = at_ - p.getY(i) / r, c = Math.cos(th), z = Math.sin(th); p.setXYZ(i, p.getX(i) * U, r * c * U, r * z * U); q.setXYZ(i, 0, c, z); }
    const m = new THREE.Mesh(g, words.material); put('case', m); m.castShadow = false; sign = m;
  };
  letter(real.name, real.paint);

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
  for (const b of boltsOf(real)) bolt(b.part, b.x, b.pcd, b.n, b.dia, b.dir); if (thread) put('bolts', new THREE.Group());
  let worn = 0;
  const setWear = (mm: number) => { const k = mm / size; if (Math.abs(k - worn) < 0.04 && (k > 0 || worn === 0)) return; worn = k; const hot = hotParts(real, k); for (const key of ['insert', 'cone'] as const) { const m = wearing[key]!; m.geometry.dispose(); m.geometry = revolve(hot[key], arc, seg, U); } };

  const o = oringOf(real), oring = new THREE.TorusGeometry(o.r * U, o.section * U, 14, seg, arc.to - arc.from);
  // a torus lies in x–y from +x: turn it so that it runs about the motor axis from θ = arc.from
  oring.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, Math.cos(arc.from), Math.sin(arc.from)), new THREE.Vector3(0, -Math.sin(arc.from), Math.cos(arc.from)), new THREE.Vector3(1, 0, 0)));
  oring.translate(o.x * U, 0, 0);
  put('seal', new THREE.Mesh(oring, M.seal));

  // Charge: fixed topology, and the radii move as it burns
  const N = Math.max(48, Math.round((288 * (arc.to - arc.from)) / TAU)), ang = Array.from({ length: N + 1 }, (_, i) => arc.from + ((arc.to - arc.from) * i) / N);
  const pieces = segmentsOf(d), mids = Array.from({ length: pieces.n }, (_, i) => (-L + pieces.each / 2 + i * (pieces.each + pieces.gap)) * U), burnsAft = pieces.ends > 0, burnsFore = pieces.ends === 2;
  const open = arc.to - arc.from < TAU - 1e-6, X = (pieces.each / 2) * U, R = (Rg - 0.15) * U;
  const YS = 60, web = Rg * 1.02 - Math.min(...portRadii(d.port, 0, ang, Rg));
  // the radii at 61 depths of burn. Each row is worked out when the picture first needs it, and motors with the same charge share it
  const table = rowsFor(`${JSON.stringify(d.port)} ${Rg} ${arc.from} ${arc.to}`), row = (k: number) => (table[k] ??= portRadii(d.port, (web * k) / YS, ang, Rg - 0.15, 1));
  // one segment, and every segment is a copy of it. An end that burns belongs to the glowing surface, and the others to the body
  const body = new THREE.BufferGeometry(), bore = new THREE.BufferGeometry();
  const bp = new Float32Array(((N + 1) * 4 + (N + 1) * 2 + 8) * 3), op = new Float32Array((N + 1) * 6 * 3);
  const bi: number[] = [], oi: number[] = [], E0 = (N + 1) * 4, C0 = E0 + (N + 1) * 2;
  for (let i = 0; i < N; i++) {
    const a = (N + 1) * 2 + 2 * i, q = (N + 1) * 4 + 2 * i;
    if (burnsFore) oi.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); else bi.push(2 * i, 2 * i + 2, 2 * i + 1, 2 * i + 1, 2 * i + 2, 2 * i + 3); // head face
    if (burnsAft) oi.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); else bi.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); // aft face
    bi.push(E0 + 2 * i, E0 + 2 * i + 1, E0 + 2 * i + 2, E0 + 2 * i + 1, E0 + 2 * i + 3, E0 + 2 * i + 2); // outside
    oi.push(2 * i, 2 * i + 2, 2 * i + 1, 2 * i + 1, 2 * i + 2, 2 * i + 3); // bore
  }
  if (open) bi.push(C0, C0 + 1, C0 + 2, C0 + 1, C0 + 3, C0 + 2, C0 + 4, C0 + 6, C0 + 5, C0 + 5, C0 + 6, C0 + 7);
  body.setAttribute('position', new THREE.BufferAttribute(bp, 3)); body.setIndex(bi);
  bore.setAttribute('position', new THREE.BufferAttribute(op, 3)); bore.setIndex(oi);
  // on the body, the distance from the burning surface in the port, and from a burning end in front and behind (m)
  const front = new Float32Array(bp.length).fill(9); body.setAttribute('aFront', new THREE.BufferAttribute(front, 3));
  const flame = burnable(M.burning.clone(), M, true), solid_ = burnable(M.charge.clone(), M, false), gone = new Uint8Array(N); // gone: sectors where the flame has reached the insulation
  const cast = mids.flatMap((x) => [new THREE.Mesh(body, solid_.m), new THREE.Mesh(bore, flame.m)].map((m) => { m.position.x = x; put('charge', m); return m; }));
  let last = -1, radii: number[] = [];
  const setWeb = (mm: number, burning: number) => {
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
    for (let i = 0; i < N; i++) { const g = spent[i] && spent[i + 1] ? 1 : 0; if (g !== gone[i]) { gone[i] = g; changed = true; for (const [a, from] of [[body.index!.array, bi], [bore.index!.array, oi]] as const) { const n = Math.floor(from.length / N); for (let j = i * n; j < (i + 1) * n; j++) a[j] = g ? 0 : from[j]; } } }
    if (changed) body.index!.needsUpdate = bore.index!.needsUpdate = true;
    const left = x1 - x0 > 1e-5 && !spent.every(Boolean);
    body.attributes.aFront.needsUpdate = true; for (const g of [body, bore]) { g.attributes.position.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere(); }
    for (const m of cast) m.visible = left;
  };
  setWeb(0, 0);

  if (open) joints(parts, U);

  // in the order in which the parts are put together: seal, insert, closure, bolts, cone
  const shift: Partial<Record<PartKey, number>> = { plug: -0.14, insulation: 0, charge: 0, seal: 0.045, throat: 0.1, closure: 0.25, bolts: 0.4, cone: 0.37 }, far = Math.max(size, d.grainLength * size / 1500);
  /** Two rings round each part, for the camera and the names: ends along the axis and the largest radius, m, when the motor is exploded by k. */
  const spans = (k: number) => Object.fromEntries((Object.keys(parts) as PartKey[]).flatMap((p) => {
    const b = new THREE.Box3(), one = new THREE.Box3(); for (const o of parts[p].children as THREE.Mesh[]) { if (!o.geometry) continue; const im = o as THREE.InstancedMesh; if (im.isInstancedMesh) { if (!im.count) continue; im.computeBoundingBox(); one.copy(im.boundingBox!); } else { o.geometry.computeBoundingBox(); one.copy(o.geometry.boundingBox!); } b.union(one.translate(o.position)); }
    const s = (shift[p] ?? 0) * k * far; return b.isEmpty() ? [] : [[p, { x0: b.min.x + s, x1: b.max.x + s, r: Math.max(b.max.y, -b.min.y, b.max.z, -b.min.z) }]]; // a threaded closure has no bolts
  })) as Partial<Record<PartKey, Span>>;
  return {
    letter, spans, group, parts, mass: massOf(real, 0).parts, exitX: exitX * U, headX: (bx - 34) * U, setWeb, setWear, bore: (s) => Math.min(R, radii[Math.round(s * N)]),
    explode: (k) => { for (const [p, v] of Object.entries(shift)) parts[p as PartKey].position.x = v! * k * far; },
    dispose: () => { group.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); flame.m.dispose(); solid_.m.dispose(); },
  };
}
