// What the picture of a front end has besides its bodies of revolution (outline.ts): the O-rings of the lid and of the plug, the spring ring with its gap and its two eyes for the pliers, the turns of the
// thread, the bolts with their heads and nuts, and the holes for a spanner. The pins are made in geometry.ts, with those of the aft closure. Lengths are those of a 200 mm case, and U is metres for one of them.
import * as THREE from 'three';
import { frontShape } from '../lib/game/front.ts';
import type { MotorDesign } from '../lib/game/motor.ts';
import { oringsOf, sizeOf, solidsOf, type PartKey, type Piece, type Pt } from '../lib/game/outline.ts';
import { FULL, arcAt, revolve, type Arc } from './geometry.ts';
import type { Materials } from './materials.ts';

const TAU = 2 * Math.PI, GAP = 2.25; // where the gap of the spring ring stands: low on the near side, so that it is seen in the whole motor and in the open one
/** What is on a cut face gets hatched by its shader, which knows such a face by its normal. A face across the ring that is no cut gets a shorter one. */
const noCut = (g: THREE.BufferGeometry) => { const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const y = p.getY(i), z = p.getZ(i), r = Math.hypot(y, z); if (Math.abs(n.getX(i)) < 1e-6 && Math.abs(n.getZ(i) * y - n.getY(i) * z) > 0.99 * r) n.setXYZ(i, 0, 0.6 * n.getY(i), 0.6 * n.getZ(i)); } return g; };
/** A spring ring: round the bore but for a gap, with an eye at each end that stands inwards, where the pliers take it. */
export function springRing(p: Piece, arc: Arc, seg: number, U: number): { g: THREE.BufferGeometry; hole?: true }[] {
  const xs = p.outline.map((q) => q[0]), rs = p.outline.map((q) => q[1]), [x0, x1, r0, r1] = [Math.min(...xs), Math.max(...xs), Math.min(...rs), Math.max(...rs)], open = arc.to - arc.from < TAU - 1e-6, mid = open ? Math.max(GAP, arc.from + 0.5) : GAP, half = 0.1, a = mid - half, b = mid + half, tall = Math.max(2.6, 1.15 * (r1 - r0)), wide = (1.5 * tall) / r0, out: { g: THREE.BufferGeometry; hole?: true }[] = [];
  const part = (from: number, to: number, line: Pt[], n = seg) => { if (to - from > 1e-3) out.push({ g: noCutAt(revolve(line, { from, to }, n, U), open ? [arc.from, arc.to] : []) }); };
  if (open) { part(arc.from, a, p.outline); part(b, arc.to, p.outline); } else part(b, a + TAU, p.outline);
  const eye: Pt[] = [[x0, r0 - tall], [x1, r0 - tall], [x1, r0 + 0.1], [x0, r0 + 0.1]]; part(a - wide, a, eye, 900); part(b, b + wide, eye, 900);
  for (const t of [a - wide / 2, b + wide / 2]) { const c = r0 - 0.5 * tall, g = new THREE.CircleGeometry(0.27 * tall * U, 20).rotateY(-Math.PI / 2); g.translate((x0 - 0.06) * U, c * U * Math.cos(t), c * U * Math.sin(t)); out.push({ g, hole: true }); }
  return out;
}
/** The same, but the true cuts at these angles keep their normals. */
const noCutAt = (g: THREE.BufferGeometry, cuts: number[]) => { if (!cuts.length) return noCut(g); const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const y = p.getY(i), z = p.getZ(i), r = Math.hypot(y, z), th = Math.atan2(z, y); if (Math.abs(n.getX(i)) < 1e-6 && Math.abs(n.getZ(i) * y - n.getY(i) * z) > 0.99 * r && !cuts.some((c) => Math.abs(Math.sin((th - c) / 2)) < 1e-4)) n.setXYZ(i, 0, 0.6 * n.getY(i), 0.6 * n.getZ(i)); } return g; };

/** A prism with six sides round the x axis, from x0 to x1, `r` to its corners. `half`: cut along the axis, and the half that is left starts at this angle. */
function hexagon(x0: number, x1: number, r: number, U: number, half?: number): THREE.BufferGeometry {
  const at = (t: number): THREE.Vector2 => new THREE.Vector2(r * Math.cos(t), r * Math.sin(t)), line = half === undefined ? Array.from({ length: 6 }, (_, i) => at((i * TAU) / 6)) : Array.from({ length: 4 }, (_, i) => at(half + (i * TAU) / 6)), e = Math.min(0.12 * (x1 - x0), 0.1 * r);
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(line), { depth: x1 - x0 - 2 * e, bevelEnabled: half === undefined, bevelThickness: e, bevelSize: e, bevelOffset: -e, bevelSegments: 1 }); if (half === undefined) g.translate(0, 0, x0 + e); else { g.scale(1, 1, (x1 - x0) / (x1 - x0 - 2 * e)); g.translate(0, 0, x0); }
  g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i)); return g.applyMatrix4(new THREE.Matrix4().set(0, 0, U, 0, U, 0, 0, 0, 0, U, 0, 0, 0, 0, 0, 1)); // the prism stands on z: z goes to x, x to y and y to z
}

export interface FrontKit { put(key: PartKey, mesh: THREE.Mesh): void; M: Materials; arc: Arc; seg: number; U: number }
/** Puts all of it on the motor. Gives back what has to move by itself when the motor comes apart: the nuts stay with the tube. */
export function frontParts(real: MotorDesign, { put, M, arc, seg, U }: FrontKit): { nuts: THREE.Object3D[] } {
  const q = frontShape(real), nuts: THREE.Object3D[] = [], k = sizeOf(real), open = arc.to - arc.from < TAU - 1e-6;
  for (const o of oringsOf(real)) if (o.at !== 'closure') { const m = new THREE.Mesh(revolve(Array.from({ length: 24 }, (_, i): Pt => [o.x + o.section * Math.cos((i * TAU) / 24), o.r + o.section * Math.sin((i * TAU) / 24)]), arc, seg, U), M.seal); put(o.at, m); m.userData.called = o.at === 'lid' ? 'O-ring of the lid' : 'O-ring of the plug'; }
  // the plug is screwed in with a key with six sides: its socket, as a dark place in the face, whole or as much of it as the cutaway leaves
  const face = (x: number, r: number, key: PartKey, cy = 0, cz = 0, n = 6) => {
    const at: [number, number][] = [], from = cy || cz || !open ? 0 : arc.from, to = cy || cz || !open ? TAU : arc.to, N = n === 6 ? 72 : n, far = (t: number) => (n === 6 ? (r * Math.cos(Math.PI / 6)) / Math.cos((((t % (TAU / 6)) + TAU / 6) % (TAU / 6)) - Math.PI / 6) : r); for (let i = 0; i <= N; i++) { const t = from + ((to - from) * i) / N; at.push([cy + far(t) * Math.cos(t), cz + far(t) * Math.sin(t)]); }
    const g = new THREE.BufferGeometry(), p = [x, cy, cz, ...at.flatMap(([y, z]) => [x, y, z])].map((v) => v * U), ix: number[] = []; for (let i = 1; i <= N; i++) ix.push(0, i + 1, i); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: p.length / 3 }, () => [-1, 0, 0]).flat(), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((2 * p.length) / 3), 2)); g.setIndex(ix);
    const m = new THREE.Mesh(g, HOLE); put(key, m); m.castShadow = false; m.userData.hot = 20; return m;
  };
  const plug = solidsOf(real).find((p) => p.part === 'plug')!.outline, head = Math.min(...plug.map((p) => p[0])), wide = Math.min(...plug.filter((p) => p[1] > 0 && Math.abs(p[0] - Math.max(...plug.map((v) => v[0]))) < 1e-6).map((p) => p[1])); if (q || real.plug) face(head - 0.08, Math.min(0.42 * wide, 11), 'plug');
  if (!q) return { nuts };
  const S = q.s;
  if (S.kind === 'thread') {
    // the turns in the case that stand in the grooves of the lid
    const joint = S.le / k, p = joint / 6, a = S.a / k, rest = a - 0.1, deep = Math.min(1.5, 0.9 * p) - 0.18, x = q.x - S.seal / k, line: Pt[] = [[x - 0.1 * p, a + 0.45]]; for (let i = 0; i < 6; i++) line.push([x - (i + 0.19) * p, a - 0.02], [x - (i + 0.65) * p, rest - deep], [x - (i + 1.11) * p, a - 0.02]); line.push([x - 6.15 * p, a + 0.45]);
    const m = new THREE.Mesh(revolve(line, arc, seg, U), M.lock); put('case', m); m.userData.called = 'Thread of the lid';
    const ri = 0.68 * a; if (S.flat) for (let i = 0; i < 4; i++) { const t = ((i + 0.72) * TAU) / 4; if (arcAt(t, arc) === FULL) face(q.x - S.t / k - 0.08, Math.min(4, 0.05 * a), 'lid', ri * Math.cos(t), ri * Math.sin(t), 24); } // holes for the spanner
  }
  if (q.held?.kind === 'bolts') {
    const h = q.held, d = h.dia, x = h.x, end = x + h.length - 1.2 * d, w = Math.min(1.2, 0.18 * d), screw: Pt[] = [[x - w - 0.55 * d, 0], [x - w - 0.55 * d, 0.42 * d], [x - w - d, 0.42 * d], [x - w - d, 0.69 * d], [x - w - 0.91 * d, 0.77 * d], [x - w, 0.77 * d], [x - w, 0.95 * d], [x, 0.95 * d], [x, 0.5 * d], [end + 1.1 * d, 0.5 * d], [end + 1.2 * d, 0.4 * d], [end + 1.2 * d, 0]], nut = (half?: number) => hexagon(end + 0.02, end + 0.85 * d, 0.92 * d, U, half);
    const whole: number[] = [], add = (g: THREE.BufferGeometry, th: number, isNut: boolean) => { const m = new THREE.Mesh(g, M.lock); m.position.set(0, h.pcd * U * Math.cos(th), h.pcd * U * Math.sin(th)); put('lock', m); if (isNut) { m.userData.nut = true; nuts.push(m); } };
    for (let i = 0; i < h.n; i++) { const th = (i * TAU) / h.n, own = arcAt(th, arc); if (!own) continue; if (own === FULL) { if (!open || clearOf(th, arc, d / h.pcd)) whole.push(th); } else { add(revolve(screw, own, 28, U), th, false); add(nut(own.from), th, true); } }
    for (const [g, isNut] of [[revolve(screw, FULL, 28, U), false], [nut(), true]] as const) { const im = new THREE.InstancedMesh(g, M.lock, whole.length); whole.forEach((th, i) => im.setMatrixAt(i, new THREE.Matrix4().makeRotationX(th).setPosition(0, h.pcd * U * Math.cos(th), h.pcd * U * Math.sin(th)))); put('lock', im); if (isNut) { im.userData.nut = true; nuts.push(im); } }
  }
  return { nuts };
}
/** A bolt that the cut would only graze is left out, or a sliver of it would stand in the air. */
const clearOf = (th: number, arc: Arc, half: number) => [arc.from, arc.to].every((a) => Math.abs(Math.sin((th - a) / 2)) * 2 > half);
const HOLE = new THREE.MeshStandardMaterial({ color: 0x07080a, metalness: 0.2, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
