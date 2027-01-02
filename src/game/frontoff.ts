// A front end that has given way on the stand: what flies off forwards, knocks the load cell from its plate and comes to lie beside the stand, and what is left at the motor. Lengths are in metres.
import * as THREE from 'three';
import { frontShape, lidBends } from '../lib/game/front.ts';
import type { MotorDesign } from '../lib/game/motor.ts';
import { sizeOf } from '../lib/game/outline.ts';
import type { Site } from '../lib/game/site.ts';
import { revolve, type Motor } from './geometry.ts';
import type { Materials } from './materials.ts';
import type { Piece, Wall } from './particles.ts';
import { plateOf } from './site.ts';

/** What stands in front of the motor and stops what flies there: the plate of the load cell, and the thrust block behind it. */
export const wallsOf = (q: Site): Wall[] => { const w = 0.45 * plateOf(q.s); return [{ x: q.head - 0.36 * q.s, y0: q.axis - w, y1: q.axis + w, z: w }, ...(q.bench ? [] : [{ x: q.face, y0: 0, y1: q.block.high, z: q.block.wide / 2 }])]; };
/** How far the motor is pushed back in its clamps when its front has gone, and that on the way, `since` s after it. */
export const pushedBack = (s: number, since: number) => 0.055 * s * (1 - Math.exp(-since / 0.035));

/** Takes the front off the motor as it is drawn. `undo` puts it back: the motor is the same one in the next firing. */
export function stripFront(motor: Motor, d: MotorDesign, rand: () => number): { undo(): void } {
  const q = frontShape(d)!, undo: (() => void)[] = [], hide = (o: THREE.Object3D) => { if (!o.visible) return; o.visible = false; undo.push(() => { o.visible = true; }); };
  for (const k of ['plug', 'lid', 'lock'] as const) if (motor.parts[k] && !(k === 'lock' && q.s.kind === 'pins')) hide(motor.parts[k]); // the ends of sheared pins stay in the tube
  if (q.s.kind === 'flat') { // the plate has torn out along its corner: what was nearer to the axis than the corner goes to the ragged edge that is left
    const a = q.s.a / 1000, x1 = (q.x * sizeOf(d) + q.s.corner) / 1000 + 1e-5, N = 40, rag = Array.from({ length: N }, () => rand());
    for (const o of motor.parts.case.children as THREE.Mesh[]) {
      if (!o.isMesh || (o as THREE.InstancedMesh).isInstancedMesh) continue; const was = o.geometry; was.computeBoundingBox(); if (was.boundingBox!.min.x > x1) continue;
      const g = was.clone(), p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const y = p.getY(i), z = p.getZ(i), r = Math.hypot(y, z), t = ((Math.atan2(z, y) / (2 * Math.PI) + 1) % 1) * N, f = t % 1, edge = a * (0.955 + 0.04 * (rag[Math.floor(t) % N] * (1 - f) + rag[(Math.floor(t) + 1) % N] * f)); if (p.getX(i) > x1 || r >= edge) continue; if (r < 1e-7) { p.setXYZ(i, p.getX(i), edge, 0); continue; } p.setXYZ(i, p.getX(i), (y * edge) / r, (z * edge) / r); if (n) n.setXYZ(i, 0, -y / r, -z / r); }
      o.geometry = g; undo.push(() => { o.geometry = was; g.dispose(); });
    }
  }
  return { undo() { for (const u of undo.splice(0)) u(); } };
}

/** All that flies: the lid with its plug in one piece, what held it, and the rod and the body of the load cell. To be called before `stripFront`. `at`: where the middle of the motor is. */
export function flyFront(motor: Motor, d: MotorDesign, M: Materials, q: Site, at: THREE.Vector3, arm: THREE.Mesh[], rand: () => number): Piece[] {
  const F = frontShape(d)!, S = F.s, k = sizeOf(d), fast = Math.sqrt(q.s), g = (v: number) => (rand() + rand() + rand() - 1.5) * v, out: Piece[] = [], walls = wallsOf(q), v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const copy = (o: THREE.Mesh) => { const m = o.clone(); m.visible = true; return m; }, box = (o: THREE.Object3D) => new THREE.Box3().setFromObject(o);
  // the lid, or the plate of a flat end, and the plug: round their own middle, so that they tumble about it
  const lid = new THREE.Group(); if (S.kind === 'flat') { const t = S.t, a = 0.955 * S.a, x = F.x * k; const m = new THREE.Mesh(revolve([[x - t, 0], [x - t, a], [x - 0.45 * t, a + 0.035 * S.a], [x, a], [x, 0]], undefined, 96), M.case); m.castShadow = m.receiveShadow = true; m.userData.mine = true; lid.add(m); }
  for (const key of ['lid', 'plug'] as const) for (const o of (motor.parts[key]?.children ?? []) as THREE.Mesh[]) lid.add(copy(o));
  if (S.kind === 'flat' || (lidBends(d) && S.flat)) { // it was too thin: before it let go, it bent outwards like a bowl, and the plug went with it
    const R = S.a / 1000, sag = 0.16 * R; for (const o of lid.children as THREE.Mesh[]) { if ((o as THREE.InstancedMesh).isInstancedMesh) continue; const own = o.userData.mine, was = o.geometry, e = was.clone(), p = e.attributes.position; if (own) was.dispose(); o.userData = { ...o.userData, mine: true }; o.geometry = e; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) - sag * Math.max(0, 1 - (p.getY(i) ** 2 + p.getZ(i) ** 2) / R ** 2)); if (own || e.attributes.normal) e.computeVertexNormals(); }
  }
  const b = box(lid), cx = (b.min.x + b.max.x) / 2, half = (b.max.x - b.min.x) / 2, wide = Math.max(b.max.y, -b.min.y, b.max.z); for (const o of lid.children) o.position.x -= cx;
  lid.position.set(at.x + cx, at.y, at.z); out.push({ mesh: lid, v: v3(-12 * fast, 1.2, 0.4), w: v3(g(1), 0.8, -5 / fast), r: wide, hot: 0, rest: false, disc: { half, wide }, walls, kick: v3(1.2 * fast, 3.9 * fast, 2.9 * fast) });
  const lock = motor.parts.lock?.children as THREE.Mesh[] | undefined;
  if (S.kind === 'ring' && lock?.length) { const r = new THREE.Group(); for (const o of lock) r.add(copy(o)); const c = box(r), x = (c.min.x + c.max.x) / 2; for (const o of r.children) o.position.x -= x; r.position.set(at.x + x, at.y, at.z); r.userData.falls = 'plate'; out.push({ mesh: r, v: v3(-7 * fast, 3.0 * fast, 2.3 * fast), w: v3(3, 9, -6), r: wide, hot: 0, rest: false, disc: { half: (c.max.x - c.min.x) / 2, wide: c.max.y }, walls }); }
  if (S.kind === 'bolts' && lock) for (const o of lock) { // the two ends of the bolts that were pulled apart
    const im = o as THREE.InstancedMesh, n = im.isInstancedMesh ? im.count : 1, m4 = new THREE.Matrix4(); for (let i = 0; i < n && out.length < 30; i += Math.max(1, Math.round(n / 9))) {
      const m = new THREE.Mesh(o.geometry, o.material); m.castShadow = true; if (im.isInstancedMesh) { im.getMatrixAt(i, m4); m.applyMatrix4(m4); } else m.position.copy(o.position); const th = Math.atan2(m.position.z, m.position.y), mid = new THREE.Vector3(); o.geometry.computeBoundingBox(); o.geometry.boundingBox!.getCenter(mid); const own = new THREE.Group(), turned = mid.clone().applyQuaternion(m.quaternion); own.position.copy(at).add(m.position).add(turned); m.position.copy(turned).negate(); own.add(m); own.userData.falls = 'piece';
      const v = 3 + 8 * rand(); out.push({ mesh: own, v: v3(-4 - 9 * rand(), Math.cos(th) * v + 2.5, Math.sin(th) * v + g(1)), w: v3(g(40), g(40), g(40)), r: 0.006 * k, hot: 0, rest: false, walls });
    }
  }
  for (const [i, o] of arm.entries()) { const m = new THREE.Group(), c = copy(o); m.position.copy(o.position); c.position.set(0, 0, 0); m.add(c); m.userData.falls = 'plate'; out.push({ mesh: m, v: v3((i ? -3.5 : -1.2) * fast, (i ? 4.5 : 2.6) * fast, (i ? 1.6 : 2.5) * fast), w: v3(g(5), g(6), i ? -11 : -4), r: (i ? 0.034 : 0.075) * q.s, hot: 0, rest: false, walls }); } // the body of the load cell, and its rod
  return out;
}
