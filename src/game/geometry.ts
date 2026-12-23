// The 3D motor, built in code from the design, so that a change of dimension changes the shape. Scene units are metres;
// the design is in mm. The axis is x, with the head end at −x. The angle θ is measured from +y (up) toward +z.
import * as THREE from 'three';
import type { Space } from '../lib/game/chamber.ts';
import { caseRi, grainOd, portRadii, segmentsOf, type MotorDesign } from '../lib/game/motor.ts';
import { heatRatio } from '../lib/nozzle.ts';
import { STATIONS, type Station } from '../lib/game/heat.ts';
import { closureOf, coneOf, insertOf, insulOf, metalOf } from '../lib/game/motor.ts';
import { lettering, type Materials } from './materials.ts';

const MM = 0.001, TAU = 2 * Math.PI;
export type Pt = [x: number, r: number]; // mm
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

/** The motor is drawn for a case of 200 mm, and everything that has no dimension of its own grows with the diameter. */
export const sizeOf = (d: MotorDesign) => d.caseOd / 200;
/** The same motor with a case of 200 mm. */
const at200 = (d: MotorDesign): MotorDesign => {
  const k = 1 / sizeOf(d); if (k === 1) return d;
  const port = Object.fromEntries(Object.entries(d.port).map(([a, v]) => [a, typeof v === 'number' && a !== 'points' && a !== 'slots' ? v * k : v])) as unknown as MotorDesign['port'];
  return { ...d, caseOd: 200, wall: d.wall * k, insulation: d.insulation * k, grainLength: d.grainLength * k, throatD: d.throatD * k, exitD: d.exitD * k, port };
};
const domeDepth = (d: MotorDesign) => 100 * (d.dome ?? 0.5); // of a 200 mm case
/** Depth of the outside of the dome, and the far end of the tube at the head (mm). */
export const domeOf = (d: MotorDesign) => ({ depth: domeDepth(d) * sizeOf(d) + d.wall, x: -d.grainLength / 2 - 10 * sizeOf(d) });
/** Width of the bolted flange outside the case, of a 200 mm case. */
const flangeOf = (d: MotorDesign) => (d.joint === 'thread' ? 4 : Math.max(18, 2.25 * ((d.bolts?.size ?? 8) / sizeOf(d))));

/** The gas path of the nozzle, from the closure to the exit plane (mm). */
export function nozzlePath(d: MotorDesign): { path: Pt[]; throatX: number; exitX: number } {
  const k = sizeOf(d), L = d.grainLength / 2, rt = d.throatD / 2, re = d.exitD / 2, tan = Math.tan((d.coneDeg * Math.PI) / 180), Ri = grainOd(d) / 2;
  const throatX = L + 106 * k, x1 = throatX + 24 * k, r1 = rt + 4.2 * k, exitX = x1 + (re - r1) / tan;
  return {
    throatX, exitX,
    path: [[L + 24 * k, Ri - 4 * k], [L + 34 * k, Ri - 12 * k], [L + 50 * k, Ri * 0.66], [L + 70 * k, Ri * 0.43], [L + 88 * k, rt + 4.4 * k], [L + 98 * k, rt + 0.7 * k], [throatX, rt], [throatX + 6 * k, rt + 0.3 * k], [throatX + 14 * k, rt + 1.7 * k], [x1, r1], [exitX, re]],
  };
}

/** The free space inside the motor, for the model of the chamber (mm). */
export const spaceOf = (d: MotorDesign): Space => ({ dome: (1 + domeDepth(d)) * sizeOf(d), length: d.grainLength, bore: grainOd(d) / 2, path: nozzlePath(d).path });
/** Where each segment lies after a web y has burned (mm), head end first. A burning end moves inwards. */
export function piecesOf(d: MotorDesign, y = 0): [from: number, to: number][] {
  const s = segmentsOf(d); return Array.from({ length: s.n }, (_, i): [number, number] => { const x = -d.grainLength / 2 + i * (s.each + s.gap); return [x + (s.ends === 2 ? y : 0), x + s.each - (s.ends ? y : 0)]; }).filter(([a, b]) => b > a);
}
/** The outline of that space from the dome to the exit plane, on one side of the axis. A radius below 0 stands for the bore of the charge. */
export function outlineOf(d: MotorDesign, y = 0): Pt[] {
  const s = spaceOf(d), L = s.length / 2, x0 = -L - 10 * sizeOf(d), a = s.dome - 10 * sizeOf(d);
  return [...Array.from({ length: 15 }, (_, i): Pt => { const q = ((14 - i) * Math.PI) / 28; return [x0 - a * Math.sin(q), s.bore * Math.cos(q)]; }), [-L, s.bore], ...piecesOf(d, y).flatMap(([a, b]): Pt[] => [[a, s.bore], [a, -1], [b, -1], [b, s.bore]]), [L, s.bore], ...s.path];
}

/** The radius of the gas wall at an axial position (mm). */
export const wallAt = (path: Pt[], x: number) => { for (let i = 1; i < path.length; i++) if (x <= path[i][0]) { const [a, b] = [path[i - 1], path[i]], k = Math.max(0, (x - a[0]) / (b[0] - a[0])); return a[1] + k * (b[1] - a[1]); } return path[path.length - 1][1]; };
const coneOut = (d: MotorDesign, throatX: number, exitX: number) => { const k = sizeOf(d); return (x: number) => 46 * k + ((x - (throatX + 24 * k)) * (d.exitD / 2 + (5.5 - 46) * k)) / (exitX - throatX - 24 * k); };
const inletR = (d: MotorDesign) => Math.min(91 * sizeOf(d), caseRi(d) - 6 * sizeOf(d));

const SLEEVE = 7; // mm of phenolic between the graphite and the aluminium
/** The wall behind the gas at places along the nozzle, for the heat model. */
export function nozzleStations(d: MotorDesign): Station[] {
  const k = sizeOf(d), insert = insertOf(d).heat, wrap = coneOf(d).heat, shell = closureOf(d).heat, { path, throatX, exitX } = nozzlePath(d), x0 = path[0][0], out = coneOut(d, throatX, exitX), Rg = grainOd(d) / 2;
  const back: Pt[] = [[x0, Rg], [throatX - 64 * k, inletR(d)], [throatX - 50 * k, 77 * k], [throatX - 36 * k, 61 * k], [throatX + 24 * k, 46 * k]];
  return Array.from({ length: STATIONS }, (_, i) => {
    const x = x0 + ((exitX - x0) * i) / (STATIONS - 1), r = wallAt(path, x), t = Math.max(3, (x < throatX + 24 * k ? wallAt(back, x) : out(x)) - r), carbon = x >= throatX - 36 * k && x <= throatX + 24 * k;
    return { ratio: (r / (d.throatD / 2)) ** 2, layers: [...(carbon ? [{ m: insert, t: Math.max(2, t - SLEEVE * k) }, { m: wrap, t: SLEEVE * k }] : [{ m: wrap, t }]), ...(x < throatX + 60 * k ? [{ m: shell, t: 25 * k }] : [])] };
  });
}
/** Wear along the nozzle for a radial wear at the throat (mm): it follows the heat transfer. The graphite and the cone wear. */
export const wearAt = (d: MotorDesign, path: Pt[], throatX: number, atThroat: number) => (x: number) => (x < throatX - 37 * sizeOf(d) ? 0 : atThroat * heatRatio(Math.max(1, (wallAt(path, x) / (d.throatD / 2)) ** 2)));

export type PartKey = 'case' | 'insulation' | 'charge' | 'plug' | 'closure' | 'throat' | 'cone' | 'seal' | 'bolts';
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

/** Length and largest diameter of the whole motor, mm. */
export function overall(d: MotorDesign) {
  const s = sizeOf(d), q = at200(d), { exitX } = nozzlePath(q), head = bossX(q) - 34;
  return { length: (exitX - head) * s, dia: Math.max(200 + 2 * flangeOf(d), q.exitD + 11) * s, head: head * s, exitX: exitX * s };
}
const BOSS = 30, bossX = (d: MotorDesign) => -d.grainLength / 2 - 10 - domeDepth(d) * Math.sin(Math.acos(BOSS / caseRi(d)));
/** Volume of a revolved outline, mm³. */
const volume = (o: Pt[]) => { let v = 0; for (let i = 0; i < o.length; i++) { const [x, r] = o[i], [X, R] = o[(i + 1) % o.length]; v += (x * R - X * r) * (r + R); } return Math.abs((v * Math.PI) / 3); };

export function buildMotor(real: MotorDesign, M: Materials, arc: Arc, seg = 160): Motor {
  const size = sizeOf(real), U = MM * size, d = at200(real), aDome = domeDepth(d), fw = flangeOf(real), thread = d.joint === 'thread', isWound = metalOf(d).look === 'wound';
  const L = d.grainLength / 2, Ro = d.caseOd / 2, Ri = caseRi(d), Rg = grainOd(d) / 2, rBoss = BOSS, x0 = -L - 10;
  const { path, exitX, throatX } = nozzlePath(d), group = new THREE.Group();
  const parts = {} as Motor['parts'];
  const put = (key: PartKey, mesh: THREE.Object3D) => {
    if (!parts[key]) { parts[key] = new THREE.Group(); parts[key].name = key; group.add(parts[key]); }
    mesh.traverse((o) => { o.castShadow = o.receiveShadow = true; o.userData.part = key; });
    parts[key].add(mesh);
  };
  const mass = Object.fromEntries((['case', 'insulation', 'charge', 'plug', 'closure', 'throat', 'cone', 'seal', 'bolts'] as PartKey[]).map((k) => [k, 0])) as Record<PartKey, number>;
  const weigh = (key: PartKey, o: Pt[], rho: number) => { mass[key] += volume(o) * size ** 3 * 1e-9 * rho; };
  const solid = (key: PartKey, o: Pt[], m: THREE.Material, rho: number) => { weigh(key, o, rho); put(key, new THREE.Mesh(revolve(o, arc, seg, U), m)); };
  const RHO = { shell: closureOf(d).heat.rho, wrap: coneOf(d).heat.rho };

  // Case: the dome, the cylinder and the aft end, in one piece. A wound case has a metal end ring and a metal boss
  const fx = L + (thread ? 54 : 50), dome = ellipse(x0, aDome, Ri, rBoss), domeOut = ellipse(x0, aDome + d.wall, Ro, rBoss);
  const ring: Pt[] = thread ? [[fx, Ro + 4], [fx - 22, Ro + 4], [fx - 34, Ro]] : [[fx, Ro + fw], [fx - 24, Ro + fw], [fx - 30, Ro + fw / 2], [fx - 38, Ro + 2], [fx - 46, Ro]];
  solid('case', [...dome.slice().reverse(), [fx, Ri], ...(isWound ? [[fx, Ro - 0.05] as Pt] : ring), ...domeOut], M.case, real.caseRho);
  if (isWound) solid('case', [[fx, Ro], ...ring], M.closure, RHO.shell);
  const bx = bossX(d);
  solid('case', [[bx - 1, rBoss - 6], [bx + 6, rBoss - 6], [bx + 6, 46], [bx + 3, 50], [bx - 3, 52], [bx - 16, 50], [bx - 20, 47], [bx - 20, rBoss - 6]], isWound ? M.closure : M.case, isWound ? RHO.shell : real.caseRho);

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

  // Insulation: thicker in the dome, where it is exposed for longer
  const dIn = ellipse(x0, aDome - 9, Rg, rBoss + 1), dOut = ellipse(x0, aDome - 0.4, Ri - 0.15, rBoss + 1);
  solid('insulation', [...dIn.slice().reverse(), [L + 24, Rg], [L + 24, Ri - 0.15], ...dOut], M.rubber, insulOf(d).heat.rho);

  // Front plug and its bolts
  solid('plug', [[bx - 34, 0], [bx - 34, 44], [bx - 32, 46], [bx - 20.2, 46], [bx - 20.2, rBoss - 6.2], [bx + 8, rBoss - 6.2], [bx + 8, 0]], M.closure, RHO.shell);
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
    mass[key] += n * 7850 * (Math.PI / 4) * dia ** 2 * (38 + 2.4 * dia) * size ** 3 * 1e-9; // shank and head, about
    for (const [g, m] of [[head, M.black], [washer, M.steel]] as const) {
      const im = new THREE.InstancedMesh(g, m, at.length);
      at.forEach((q, i) => im.setMatrixAt(i, q));
      put(key, im);
    }
  };
  bolt('plug', bx - 34, 38, 8, 8, -1);

  // Aft closure (housing), the inlet insulation, the throat insert and the exit cone
  const ri = (i: number) => path[i];
  // a bolted flange, or a thread between the closure and the inside of the case
  const tail: Pt[] = thread ? [[fx + 8, Ri - 8], [fx + 8, Ro + 3], [fx + 0.2, Ro + 3], [fx + 0.2, Ri - 0.1], ...Array.from({ length: 6 }, (_, i): Pt[] => [[fx - 0.4 - 2 * i, Ri - 0.1], [fx - 1.4 - 2 * i, Ri - 1.5]]).flat()] : [[fx + 14, 102], [fx + 14, Ro + fw], [fx, Ro + fw], [fx, Ri - 0.1]];
  const housingOuter: Pt[] = [[throatX + 64, 54.5], [throatX + 64, 60], [throatX + 34, 54], [throatX - 18, 70], [throatX - 34, 86], ...tail, [L + 40, Ri - 0.1], [L + 40, Ri - 4], [L + 34, Ri - 4], [L + 34, Ri - 0.1], [L + 24.4, Ri - 0.1]];
  const inletOuter: Pt[] = [[throatX - 36, 61], [throatX - 50, 77], [throatX - 64, inletR(d)], [L + 24.4, Rg - 0.2]];
  const coneR = coneOut(d, throatX, exitX);
  solid('closure', [...housingOuter, ...inletOuter.slice().reverse(), [throatX + 24, 46], [throatX + 64, coneR(throatX + 64)]], M.closure, RHO.shell);
  solid('throat', [ri(0), ri(1), ri(2), ri(3), ...inletOuter], M.wrap, RHO.wrap);
  const back = (x: number) => (x > throatX + 24.1 ? coneR(x) : 60.8 - SLEEVE - ((x - throatX + 36) * 15) / 60); // outside of the graphite, and of the cone after it
  solid('throat', [[throatX - 36, 60.7 - SLEEVE + 0.2], [throatX + 24, 45.7 - SLEEVE + 0.2], [throatX + 24, 45.8], [throatX - 36, 60.8]], M.wrap, RHO.wrap);
  const wearing = (k: number) => { const w = wearAt(d, path, throatX, k), q = (i: number): Pt => [path[i][0], Math.min(path[i][1] + w(path[i][0]), back(path[i][0]) - 0.8)]; return [
    [q(3), q(4), q(5), q(6), q(7), q(8), q(9), [throatX + 24, back(throatX + 24)], [throatX - 36, back(throatX - 36)]], [q(9), q(10), [exitX, coneR(exitX)], [throatX + 24.2, 46]]] as [Pt[], Pt[]]; };
  const [o0, o1] = wearing(0), [g0, g1] = [o0, o1].map((o) => revolve(o, arc, seg, U)); weigh('throat', o0, insertOf(d).heat.rho); weigh('cone', o1, RHO.wrap);
  const insert = new THREE.Mesh(g0, M.graphite), cone = new THREE.Mesh(g1, M.cone); let worn = 0;
  put('throat', insert); put('cone', cone);
  const setWear = (mm: number) => { const k = mm / size; if (Math.abs(k - worn) < 0.04 && (k > 0 || worn === 0)) return; worn = k; const g = wearing(k).map((o) => revolve(o, arc, seg, U)); [insert, cone].forEach((m, i) => { m.geometry.dispose(); m.geometry = g[i]; }); };
  if (thread) put('bolts', new THREE.Group()); else bolt('bolts', fx + 14, Ro + fw * 0.528, d.bolts?.n ?? 24, (d.bolts?.size ?? 8) / size, 1);

  const oring = new THREE.TorusGeometry((Ri - 2.05) * U, 1.95 * U, 14, seg, arc.to - arc.from);
  // a torus lies in x–y from +x: turn it so that it runs about the motor axis from θ = arc.from
  oring.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, Math.cos(arc.from), Math.sin(arc.from)), new THREE.Vector3(0, -Math.sin(arc.from), Math.cos(arc.from)), new THREE.Vector3(1, 0, 0)));
  oring.translate((L + 37) * U, 0, 0);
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
  const buv = new Float32Array((bp.length / 3) * 2), burnMat = M.burning.clone(), edgeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 2.6, 0.5), toneMapped: true });
  const cast = mids.flatMap((x) => [new THREE.Mesh(body, M.charge), new THREE.Mesh(bore, burnMat)].map((m) => { m.position.x = x; put('charge', m); return m; }));
  // the burning front drawn on the two cut faces: thin bright strips
  const edges = open ? mids.flatMap((x) => [arc.from, arc.to].map((th, i) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 2.2 * U, 0.6 * U), edgeMat);
    m.rotation.x = th; m.userData.end = i ? N : 0; m.userData.mid = x; m.userData.hot = 620; m.visible = false; group.add(m); return m;
  })) : [];
  let last = -1, radii: number[] = [];
  const setWeb = (mm: number, burning: number) => {
    const y = mm / size;
    burnMat.emissiveIntensity = burning * 1.7;
    edges.forEach((e) => { e.visible = burning > 0.02; });
    edgeMat.color.setRGB(5 * burning, 1.7 * burning, 0.35 * burning);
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
    for (let i = 0; i < bp.length / 3; i++) { buv[2 * i] = (bp[3 * i] + bp[3 * i + 1]) * 7; buv[2 * i + 1] = (bp[3 * i + 2] + bp[3 * i + 1] * 0.3) * 7; }
    const left = x1 - x0 > 1e-5 && rad.some((r) => r < R * 0.999);
    edges.forEach((m) => { const r = rad[m.userData.end], th = m.rotation.x; m.scale.x = Math.max(1e-5, x1 - x0); m.position.set(m.userData.mid + (x0 + x1) / 2, (r + 1.1 * U) * Math.cos(th), (r + 1.1 * U) * Math.sin(th)); if (r >= R * 0.999 || !left) m.visible = false; });
    for (const g of [body, bore]) { g.attributes.position.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere(); }
    body.setAttribute('uv', new THREE.BufferAttribute(buv, 2)); body.attributes.uv.needsUpdate = true;
    for (const m of cast) m.visible = left;
  };
  setWeb(0, 0);

  // in the order in which the parts are put together: seal, insert, closure, bolts, cone
  const shift: Partial<Record<PartKey, number>> = { plug: -0.14, insulation: 0, charge: 0, seal: 0.045, throat: 0.1, closure: 0.25, bolts: 0.4, cone: 0.37 }, far = Math.max(size, d.grainLength * size / 1500);
  /** Two rings round each part, for the camera and the names: ends along the axis and the largest radius, m, when the motor is exploded by k. */
  const spans = (k: number) => Object.fromEntries((Object.keys(parts) as PartKey[]).flatMap((p) => {
    const b = new THREE.Box3(), one = new THREE.Box3(); for (const o of parts[p].children as THREE.Mesh[]) { if (!o.geometry) continue; const im = o as THREE.InstancedMesh; if (im.isInstancedMesh) { if (!im.count) continue; im.computeBoundingBox(); one.copy(im.boundingBox!); } else { o.geometry.computeBoundingBox(); one.copy(o.geometry.boundingBox!); } b.union(one.translate(o.position)); }
    const s = (shift[p] ?? 0) * k * far; return b.isEmpty() ? [] : [[p, { x0: b.min.x + s, x1: b.max.x + s, r: Math.max(b.max.y, -b.min.y, b.max.z, -b.min.z) }]]; // a threaded closure has no bolts
  })) as Partial<Record<PartKey, Span>>;
  return {
    letter, spans, group, parts, mass, exitX: exitX * U, headX: (bx - 34) * U, setWeb, setWear, bore: (s) => Math.min(R, radii[Math.round(s * N)]),
    explode: (k) => { for (const [p, v] of Object.entries(shift)) parts[p as PartKey].position.x = v! * k * far; },
    dispose: () => { group.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); burnMat.dispose(); edgeMat.dispose(); },
  };
}
