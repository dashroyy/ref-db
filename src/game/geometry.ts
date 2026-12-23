// The 3D motor, built in code from the design, so that a change of dimension changes the shape. Scene units are metres;
// the design is in mm. The axis is x, with the head end at −x. The angle θ is measured from +y (up) toward +z.
import * as THREE from 'three';
import { caseRi, grainOd, portRadii, type MotorDesign } from '../lib/game/motor.ts';
import { heatRatio } from '../lib/nozzle.ts';
import { ALLOY, GRAPHITE, PHENOLIC, STATIONS, type Station } from '../lib/game/heat.ts';
import type { Materials } from './materials.ts';

const MM = 0.001, TAU = 2 * Math.PI;
export type Pt = [x: number, r: number]; // mm
export interface Arc { from: number; to: number }
export const FULL: Arc = { from: 0, to: TAU };
export const SECTION: Arc = { from: (100 * Math.PI) / 180, to: TAU }; // the part that is left when the cutaway is open

/**
 * Revolve a closed outline (x, r) about the axis. The two cut faces of a partial arc are closed, so a cutaway shows
 * solid metal. Corners sharper than about 35° keep a hard edge.
 */
export function revolve(outline: Pt[], arc: Arc = FULL, seg = 160): THREE.BufferGeometry {
  const pts = outline.map(([x, r]) => new THREE.Vector2(x * MM, Math.max(0, r) * MM));
  if (THREE.ShapeUtils.isClockWise(pts)) pts.reverse();
  const n = pts.length, open = arc.to - arc.from < TAU - 1e-6, k = Math.max(8, Math.round((seg * (arc.to - arc.from)) / TAU));
  // outward normal of each edge of an anticlockwise outline
  const en = pts.map((p, i) => { const q = pts[(i + 1) % n], dx = q.x - p.x, dy = q.y - p.y, l = Math.hypot(dx, dy) || 1; return new THREE.Vector2(dy / l, -dx / l); });
  const smooth = (a: THREE.Vector2, b: THREE.Vector2) => (a.dot(b) > 0.82 ? a.clone().add(b).normalize() : a);
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
  let s = 0;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n], len = a.distanceTo(b);
    if (len < 1e-9 || (a.y < 1e-9 && b.y < 1e-9)) continue;
    const na = smooth(en[i], en[(i + n - 1) % n]), nb = smooth(en[i], en[(i + 1) % n]), base = pos.length / 3;
    for (let j = 0; j <= k; j++) {
      const th = arc.from + ((arc.to - arc.from) * j) / k, c = Math.cos(th), z = Math.sin(th);
      for (const [p, m, v] of [[a, na, s], [b, nb, s + len]] as const) {
        pos.push(p.x, p.y * c, p.y * z); nor.push(m.x, m.y * c, m.y * z); uv.push(th * 0.1 * 8, v * 8);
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

const ellipse = (x0: number, a: number, b: number, rMin: number, n = 28): Pt[] => {
  const end = Math.acos(Math.min(1, rMin / b));
  return Array.from({ length: n + 1 }, (_, i) => { const p = (end * i) / n; return [x0 - a * Math.sin(p), b * Math.cos(p)] as Pt; });
};

/** The gas path of the nozzle, from the closure to the exit plane (mm). */
export function nozzlePath(d: MotorDesign): { path: Pt[]; throatX: number; exitX: number } {
  const L = d.grainLength / 2, rt = d.throatD / 2, re = d.exitD / 2, tan = Math.tan((d.coneDeg * Math.PI) / 180), Ri = grainOd(d) / 2;
  const throatX = L + 106, x1 = throatX + 24, r1 = rt + 4.2, exitX = x1 + (re - r1) / tan;
  return {
    throatX, exitX,
    path: [[L + 24, Ri - 4], [L + 34, Ri - 12], [L + 50, Ri * 0.66], [L + 70, Ri * 0.43], [L + 88, rt + 4.4], [L + 98, rt + 0.7], [throatX, rt], [throatX + 6, rt + 0.3], [throatX + 14, rt + 1.7], [x1, r1], [exitX, re]],
  };
}

/** The radius of the gas wall at an axial position (mm). */
export const wallAt = (path: Pt[], x: number) => { for (let i = 1; i < path.length; i++) if (x <= path[i][0]) { const [a, b] = [path[i - 1], path[i]], k = Math.max(0, (x - a[0]) / (b[0] - a[0])); return a[1] + k * (b[1] - a[1]); } return path[path.length - 1][1]; };
const coneOut = (d: MotorDesign, throatX: number, exitX: number) => (x: number) => 46 + ((x - (throatX + 24)) * (d.exitD / 2 + 5.5 - 46)) / (exitX - throatX - 24);

const SLEEVE = 7; // mm of phenolic between the graphite and the aluminium
/** The wall behind the gas at places along the nozzle, for the heat model. */
export function nozzleStations(d: MotorDesign): Station[] {
  const { path, throatX, exitX } = nozzlePath(d), x0 = path[0][0], out = coneOut(d, throatX, exitX), Rg = grainOd(d) / 2;
  const back: Pt[] = [[x0, Rg], [throatX - 64, 91], [throatX - 50, 77], [throatX - 36, 61], [throatX + 24, 46]];
  return Array.from({ length: STATIONS }, (_, i) => {
    const x = x0 + ((exitX - x0) * i) / (STATIONS - 1), r = wallAt(path, x), t = Math.max(3, (x < throatX + 24 ? wallAt(back, x) : out(x)) - r), carbon = x >= throatX - 36 && x <= throatX + 24;
    return { ratio: (r / (d.throatD / 2)) ** 2, layers: [...(carbon ? [{ m: GRAPHITE, t: Math.max(2, t - SLEEVE) }, { m: PHENOLIC, t: SLEEVE }] : [{ m: PHENOLIC, t }]), ...(x < throatX + 60 ? [{ m: ALLOY, t: 25 }] : [])] };
  });
}
/** Wear along the nozzle for a radial wear at the throat (mm): it follows the heat transfer. The graphite and the cone wear. */
export const wearAt = (d: MotorDesign, path: Pt[], throatX: number, atThroat: number) => (x: number) => (x < throatX - 37 ? 0 : atThroat * heatRatio(Math.max(1, (wallAt(path, x) / (d.throatD / 2)) ** 2)));

export type PartKey = 'case' | 'insulation' | 'charge' | 'plug' | 'closure' | 'throat' | 'cone' | 'seal' | 'bolts';
export interface Motor {
  group: THREE.Group;
  parts: Record<PartKey, THREE.Group>;
  exitX: number; headX: number; // m
  setWeb(y: number, burning: number): void; // mm burned, glow 0–1
  setWear(atThroat: number): void; // mm, radial, as drawn
  explode(k: number): void;
  dispose(): void;
}

export function buildMotor(d: MotorDesign, M: Materials, arc: Arc, seg = 160): Motor {
  const L = d.grainLength / 2, Ro = d.caseOd / 2, Ri = caseRi(d), Rg = grainOd(d) / 2, rBoss = 30, x0 = -L - 10;
  const { path, exitX, throatX } = nozzlePath(d), group = new THREE.Group();
  const parts = {} as Motor['parts'];
  const put = (key: PartKey, mesh: THREE.Object3D) => {
    if (!parts[key]) { parts[key] = new THREE.Group(); parts[key].name = key; group.add(parts[key]); }
    mesh.traverse((o) => { o.castShadow = o.receiveShadow = true; o.userData.part = key; });
    parts[key].add(mesh);
  };
  const solid = (key: PartKey, o: Pt[], m: THREE.Material, s = seg) => put(key, new THREE.Mesh(revolve(o, arc, s), m));

  // Case: a 2:1 dome, the cylinder and the aft flange, in one piece
  const fx = L + 50, dome = ellipse(x0, 50, Ri, rBoss), domeOut = ellipse(x0, 50 + d.wall, Ro, rBoss);
  solid('case', [...dome.slice().reverse(), [fx, Ri], [fx, Ro + 18], [fx - 24, Ro + 18], [fx - 30, Ro + 9], [fx - 38, Ro + 2], [fx - 46, Ro], ...domeOut], M.case);
  const bx = x0 - 50 * Math.sin(Math.acos(rBoss / Ri));
  solid('case', [[bx - 1, rBoss - 6], [bx + 6, rBoss - 6], [bx + 6, 46], [bx + 3, 50], [bx - 3, 52], [bx - 16, 50], [bx - 20, 47], [bx - 20, rBoss - 6]], M.case);

  // Insulation: thicker in the dome, where it is exposed for longer
  const dIn = ellipse(x0, 41, Rg, rBoss + 1), dOut = ellipse(x0, 49.6, Ri - 0.15, rBoss + 1);
  solid('insulation', [...dIn.slice().reverse(), [L + 24, Rg], [L + 24, Ri - 0.15], ...dOut], M.rubber);

  // Front plug and its bolts
  solid('plug', [[bx - 34, 0], [bx - 34, 44], [bx - 32, 46], [bx - 20.2, 46], [bx - 20.2, rBoss - 6.2], [bx + 8, rBoss - 6.2], [bx + 8, 0]], M.alloy);
  const bolt = (key: PartKey, x: number, pcd: number, n: number, dia: number, dir: 1 | -1) => {
    const head = revolve([[0, 0], [0, dia * 0.72], [0.6, dia * 0.78], [dia - 0.8, dia * 0.78], [dia, dia * 0.7], [dia, dia * 0.42], [dia * 0.45, dia * 0.42], [dia * 0.45, 0]], FULL, 24);
    const washer = revolve([[-1.6, 0], [-1.6, dia], [0, dia], [0, 0]], FULL, 24);
    const at: THREE.Matrix4[] = [];
    for (let i = 0; i < n; i++) {
      const th = ((i + 0.5) / n) * TAU;
      if (th < arc.from + 0.06 || th > arc.to - 0.02) continue;
      at.push(new THREE.Matrix4().compose(new THREE.Vector3((x + 1.6 * dir) * MM, pcd * Math.cos(th) * MM, pcd * Math.sin(th) * MM),
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), dir > 0 ? 0 : Math.PI), new THREE.Vector3(1, 1, 1)));
    }
    for (const [g, m] of [[head, M.black], [washer, M.steel]] as const) {
      const im = new THREE.InstancedMesh(g, m, at.length);
      at.forEach((q, i) => im.setMatrixAt(i, q));
      put(key, im);
    }
  };
  bolt('plug', bx - 34, 38, 8, 8, -1);

  // Aft closure (housing), the inlet insulation, the throat insert and the exit cone
  const ri = (i: number) => path[i];
  const housingOuter: Pt[] = [[throatX + 64, 54.5], [throatX + 64, 60], [throatX + 34, 54], [throatX - 18, 70], [throatX - 34, 86], [fx + 14, 102], [fx + 14, Ro + 18], [fx, Ro + 18], [fx, Ri - 0.1], [L + 40, Ri - 0.1], [L + 40, Ri - 4], [L + 34, Ri - 4], [L + 34, Ri - 0.1], [L + 24.4, Ri - 0.1]];
  const inletOuter: Pt[] = [[throatX - 36, 61], [throatX - 50, 77], [throatX - 64, 91], [L + 24.4, Rg - 0.2]];
  const coneR = coneOut(d, throatX, exitX);
  solid('closure', [...housingOuter, ...inletOuter.slice().reverse(), [throatX + 24, 46], [throatX + 64, coneR(throatX + 64)]], M.alloy);
  solid('throat', [ri(0), ri(1), ri(2), ri(3), ...inletOuter], M.phenolic);
  const back = (x: number) => (x > throatX + 24.1 ? coneR(x) : 60.8 - SLEEVE - ((x - throatX + 36) * 15) / 60); // outside of the graphite, and of the cone after it
  solid('throat', [[throatX - 36, 60.7 - SLEEVE + 0.2], [throatX + 24, 45.7 - SLEEVE + 0.2], [throatX + 24, 45.8], [throatX - 36, 60.8]], M.phenolic);
  const wearing = (k: number) => { const w = wearAt(d, path, throatX, k), q = (i: number): Pt => [path[i][0], Math.min(path[i][1] + w(path[i][0]), back(path[i][0]) - 0.8)]; return [
    revolve([q(3), q(4), q(5), q(6), q(7), q(8), q(9), [throatX + 24, back(throatX + 24)], [throatX - 36, back(throatX - 36)]], arc, seg), revolve([q(9), q(10), [exitX, coneR(exitX)], [throatX + 24.2, 46]], arc, seg)]; };
  const [g0, g1] = wearing(0), insert = new THREE.Mesh(g0, M.graphite), cone = new THREE.Mesh(g1, M.cone); let worn = 0;
  put('throat', insert); put('cone', cone);
  const setWear = (k: number) => { if (Math.abs(k - worn) < 0.04 && (k > 0 || worn === 0)) return; worn = k; const g = wearing(k); [insert, cone].forEach((m, i) => { m.geometry.dispose(); m.geometry = g[i]; }); };
  bolt('bolts', fx + 14, Ro + 9.5, 24, 8, 1);

  const oring = new THREE.TorusGeometry((Ri - 2.05) * MM, 1.95 * MM, 14, seg, arc.to - arc.from);
  // a torus lies in x–y from +x: turn it so that it runs about the motor axis from θ = arc.from
  oring.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, Math.cos(arc.from), Math.sin(arc.from)), new THREE.Vector3(0, -Math.sin(arc.from), Math.cos(arc.from)), new THREE.Vector3(1, 0, 0)));
  oring.translate((L + 37) * MM, 0, 0);
  put('seal', new THREE.Mesh(oring, M.seal));

  // Charge: fixed topology, and the radii move as it burns
  const N = Math.max(48, Math.round((288 * (arc.to - arc.from)) / TAU)), ang = Array.from({ length: N + 1 }, (_, i) => arc.from + ((arc.to - arc.from) * i) / N);
  const open = arc.to - arc.from < TAU - 1e-6, X = L * MM, R = (Rg - 0.15) * MM;
  const YS = 60, web = Rg * 1.02 - Math.min(...portRadii(d.port, 0, ang, Rg));
  const table = Array.from({ length: YS + 1 }, (_, k) => portRadii(d.port, (web * k) / YS, ang, Rg - 0.15, 1));
  const body = new THREE.BufferGeometry(), bore = new THREE.BufferGeometry();
  const bp = new Float32Array(((N + 1) * 4 + (N + 1) * 2 + 8) * 3), op = new Float32Array((N + 1) * 2 * 3);
  const bi: number[] = [], oi: number[] = [], E0 = (N + 1) * 4, C0 = E0 + (N + 1) * 2;
  for (let i = 0; i < N; i++) {
    bi.push(2 * i, 2 * i + 2, 2 * i + 1, 2 * i + 1, 2 * i + 2, 2 * i + 3); // head face
    const a = (N + 1) * 2 + 2 * i;
    bi.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); // aft face
    bi.push(E0 + 2 * i, E0 + 2 * i + 1, E0 + 2 * i + 2, E0 + 2 * i + 1, E0 + 2 * i + 3, E0 + 2 * i + 2); // outside
    oi.push(2 * i, 2 * i + 2, 2 * i + 1, 2 * i + 1, 2 * i + 2, 2 * i + 3); // burning surface
  }
  if (open) bi.push(C0, C0 + 1, C0 + 2, C0 + 1, C0 + 3, C0 + 2, C0 + 4, C0 + 6, C0 + 5, C0 + 5, C0 + 6, C0 + 7);
  body.setAttribute('position', new THREE.BufferAttribute(bp, 3)); body.setIndex(bi);
  bore.setAttribute('position', new THREE.BufferAttribute(op, 3)); bore.setIndex(oi);
  const buv = new Float32Array((bp.length / 3) * 2), burnMat = M.burning.clone(), edgeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 2.6, 0.5), toneMapped: true });
  const bodyMesh = new THREE.Mesh(body, M.charge), boreMesh = new THREE.Mesh(bore, burnMat);
  put('charge', bodyMesh); put('charge', boreMesh);
  // the burning front drawn on the two cut faces: thin bright strips
  const edges = open ? [arc.from, arc.to].map((th, i) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(2 * X, 0.0022, 0.0006), edgeMat);
    m.rotation.x = th; m.userData.end = i ? N : 0; m.userData.hot = 620; m.visible = false; group.add(m); return m;
  }) : [];
  let last = -1;
  const setWeb = (y: number, burning: number) => {
    burnMat.emissiveIntensity = burning * 1.7;
    edges.forEach((e) => { e.visible = burning > 0.02; });
    edgeMat.color.setRGB(5 * burning, 1.7 * burning, 0.35 * burning);
    if (Math.abs(y - last) < 1e-4) return;
    last = y;
    const k = Math.min(YS - 1e-6, Math.max(0, (y / web) * YS)), k0 = Math.floor(k), f = k - k0;
    const rad = ang.map((_, i) => (table[k0][i] + f * (table[k0 + 1][i] - table[k0][i])) * MM);
    const w = (a: Float32Array, i: number, x: number, r: number, th: number) => { a[3 * i] = x; a[3 * i + 1] = r * Math.cos(th); a[3 * i + 2] = r * Math.sin(th); };
    for (let i = 0; i <= N; i++) {
      const th = ang[i], r = Math.min(rad[i], R);
      w(bp, 2 * i, -X, r, th); w(bp, 2 * i + 1, -X, R, th);
      w(bp, (N + 1) * 2 + 2 * i, X, r, th); w(bp, (N + 1) * 2 + 2 * i + 1, X, R, th);
      w(bp, E0 + 2 * i, -X, R, th); w(bp, E0 + 2 * i + 1, X, R, th);
      w(op, 2 * i, -X, r, th); w(op, 2 * i + 1, X, r, th);
    }
    [0, N].forEach((i, e) => {
      const r = Math.min(rad[i], R), c = C0 + 4 * e;
      w(bp, c, -X, r, ang[i]); w(bp, c + 1, X, r, ang[i]); w(bp, c + 2, -X, R, ang[i]); w(bp, c + 3, X, R, ang[i]);
    });
    for (let i = 0; i < bp.length / 3; i++) { buv[2 * i] = (bp[3 * i] + bp[3 * i + 1]) * 7; buv[2 * i + 1] = (bp[3 * i + 2] + bp[3 * i + 1] * 0.3) * 7; }
    edges.forEach((m) => { const r = rad[m.userData.end], th = m.rotation.x; m.position.set(0, (r + 0.0011) * Math.cos(th), (r + 0.0011) * Math.sin(th)); if (r >= R * 0.999) m.visible = false; });
    for (const g of [body, bore]) { g.attributes.position.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere(); }
    body.setAttribute('uv', new THREE.BufferAttribute(buv, 2)); body.attributes.uv.needsUpdate = true;
    bodyMesh.visible = boreMesh.visible = rad.some((r) => r < R * 0.999);
  };
  setWeb(0, 0);

  const shift: Partial<Record<PartKey, number>> = { plug: -0.2, insulation: 0, charge: 0, closure: 0.3, throat: 0.3, cone: 0.42, seal: 0.15, bolts: 0.5 };
  return {
    group, parts, exitX: exitX * MM, headX: (bx - 34) * MM, setWeb, setWear,
    explode: (k) => { for (const [p, v] of Object.entries(shift)) parts[p as PartKey].position.x = v! * k; },
    dispose: () => { group.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); burnMat.dispose(); edgeMat.dispose(); },
  };
}
