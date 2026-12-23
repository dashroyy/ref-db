// The test stand: a welded frame of rolled beams on base plates, with cradles that hold the motor. It is built again for each
// motor, and all pieces of one material are joined into one mesh, so a finer stand does not cost more to draw.
// Lengths are in metres here.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { revolve } from './geometry.ts';

type V3 = [number, number, number];
/** Texture coordinates in metres, projected along the largest part of the normal. The scale is the same on every face; `off` moves the pattern, so that two pieces do not show the same marks. */
export function metres(g: THREE.BufferGeometry, off = 0) {
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { const a = [n.getX(i), n.getY(i), n.getZ(i)].map(Math.abs), k = a[0] > a[1] && a[0] > a[2] ? 0 : a[1] > a[2] ? 1 : 2; const [s, t] = k === 0 ? [p.getZ(i), p.getY(i)] : k === 1 ? [p.getX(i), p.getZ(i)] : [p.getX(i), p.getY(i)]; uv.set([s + off, t + 1.7 * off], 2 * i); }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}

/** The frame, the cradles and the straps for a motor of radius `R` and grain length 2·`L`, with its middle at `x0`, from the thrust block at `from`. `open` leaves the near half of the cradles out, as the section does with the motor. */
export function standParts(axis: number, floor: number, from: number, x0: number, L: number, R: number, open: boolean) {
  const kit: Record<'paint' | 'steel' | 'black', THREE.BufferGeometry[]> = { paint: [], steel: [], black: [] };
  const put = (m: keyof typeof kit, g: THREE.BufferGeometry, at: V3 = [0, 0, 0], turn: V3 = [0, 0, 0]) => { const q = g.index ? g.toNonIndexed() : g; if (q !== g) g.dispose(); q.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(1, 1, 1))); for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k); kit[m].push(metres(q, 0.377 * kit[m].length)); };
  const box = (m: keyof typeof kit, w: number, h: number, d: number, at: V3, turn?: V3) => put(m, new THREE.BoxGeometry(w, h, d), at, turn);
  const poly = (pts: number[][], depth: number) => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth, bevelEnabled: false }).translate(0, 0, -depth / 2);
  /** A rolled beam with its length along z before it is turned: height h, width b. */
  const beam = (h: number, b: number, len: number, at: V3, turn: V3) => { const t = h * 0.075, w = h * 0.055; put('paint', poly([[-b / 2, -h / 2], [b / 2, -h / 2], [b / 2, -h / 2 + t], [w / 2, -h / 2 + t], [w / 2, h / 2 - t], [b / 2, h / 2 - t], [b / 2, h / 2], [-b / 2, h / 2], [-b / 2, h / 2 - t], [-w / 2, h / 2 - t], [-w / 2, -h / 2 + t], [-b / 2, -h / 2 + t]], len), at, turn); };
  const bolt = (x: number, y: number, z: number, r = 0.011, turn: V3 = [0, 0, 0]) => put('steel', new THREE.CylinderGeometry(r, r, r * 1.3, 6), [x, y, z], turn);
  const rod = (m: keyof typeof kit, a: THREE.Vector3, b: THREE.Vector3, r: number) => { const d = b.clone().sub(a), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); put(m, new THREE.CylinderGeometry(r, r, d.length(), 10), a.clone().add(b).multiplyScalar(0.5).toArray() as V3, [e.x, e.y, e.z]); };

  const sx = Math.max(0.05, L * 0.667), n = Math.max(2, Math.ceil((2 * sx) / 1.3) + 1), at = Array.from({ length: n }, (_, i) => x0 - sx + (2 * sx * i) / (n - 1));
  const seat = 0.05 + 0.25 * R, top = axis - R - seat, H = 0.12, zr = Math.max(0.16, R + 0.045), end = x0 + sx + 0.24, low = top - H, foot = floor + 0.018; // top of the rails, their height and place
  for (const s of [-1, 1]) {
    beam(H, 0.1, end - from, [(from + end) / 2, top - H / 2, s * zr], [0, Math.PI / 2, 0]);
    box('paint', 0.02, H + 0.1, 0.2, [from + 0.01, top - H / 2, s * zr]); for (const y of [-0.075, 0.075]) for (const z of [-0.07, 0.07]) bolt(from + 0.026, top - H / 2 + y, s * zr + z, 0.012, [0, 0, Math.PI / 2]); // the end plate on the thrust block
    // posts, base plates with gussets and anchor bolts
    const posts = [...at]; if (at[0] - from > 1.1) posts.unshift((at[0] + from) / 2);
    posts.forEach((x, i) => {
      beam(0.11, 0.1, low - foot, [x, (low + foot) / 2, s * zr], [Math.PI / 2, 0, Math.PI / 2]); box('steel', 0.24, 0.018, 0.22, [x, floor + 0.009, s * zr]);
      for (const a of [-0.095, 0.095]) for (const b of [-0.085, 0.085]) bolt(x + a, foot + 0.008, s * zr + b);
      for (const e of [-1, 1]) { put('paint', poly([[0, 0], [0.055, 0], [0, 0.09]], 0.008), [x + e * 0.055, foot, s * zr], [0, e > 0 ? 0 : Math.PI, 0]); put('paint', poly([[0, 0], [0.09, 0], [0, -0.1]], 0.008), [x + e * 0.055, low, s * zr], [0, e > 0 ? 0 : Math.PI, 0]); }
      if (i) { const p = posts[i - 1]; if (s < 0 || !open) { rod('steel', new THREE.Vector3(p + 0.06, foot + 0.1, s * zr), new THREE.Vector3(x - 0.06, low - 0.06, s * zr), 0.009); rod('steel', new THREE.Vector3(p + 0.06, low - 0.06, s * zr + 0.02 * s), new THREE.Vector3(x - 0.06, foot + 0.1, s * zr + 0.02 * s), 0.009); } }
      if (s > 0) { beam(0.08, 0.07, 2 * zr - 0.02, [x, low - 0.06, 0], [0, 0, 0]); beam(0.08, 0.07, 2 * zr - 0.02, [x, foot + 0.13, 0], [0, 0, 0]); }
    });
  }
  // cradles: two plates cut to the round of the case, a rubber seat between them, a strap over the top
  const w = R + 0.052, hollow = R + 0.004, arc = (a: number, b: number, m: number) => Array.from({ length: m + 1 }, (_, i) => { const t = a + ((b - a) * i) / m; return [hollow * Math.sin(t), hollow * Math.cos(t)]; });
  const plate = open ? [[-w, 0], ...arc(-Math.PI / 2, -Math.PI, 20), [0, -R - seat + 0.012], [-w, -R - seat + 0.012]] : [[-w, 0], ...arc(-Math.PI / 2, (-3 * Math.PI) / 2, 40), [w, 0], [w, -R - seat + 0.012], [-w, -R - seat + 0.012]], mm = R * 1000;
  for (const x of at) {
    for (const e of [-0.026, 0.026]) put('paint', poly(plate, 0.012), [x + e, axis, 0], [0, -Math.PI / 2, 0]);
    box('paint', 0.13, 0.012, 2 * zr + 0.1, [x, top + 0.006, 0]); for (const e of [-0.048, 0.048]) for (const z of [-1, 1]) bolt(x + e, top + 0.018, z * (zr + 0.032), 0.009);
    put('black', revolve([[-20, mm + 0.5], [20, mm + 0.5], [20, mm + 4], [-20, mm + 4]], { from: open ? Math.PI : Math.PI / 2, to: (3 * Math.PI) / 2 }, 96), [x, axis, 0]);
    put('steel', revolve([[-15, mm + 1], [15, mm + 1], [15, mm + 4], [-15, mm + 4]], { from: -Math.PI / 2, to: open ? 0 : Math.PI / 2 }, 96), [x, axis, 0]);
    for (const z of open ? [-1] : [-1, 1]) { box('paint', 0.064, 0.012, 0.05, [x, axis - 0.006, z * (R + 0.029)]); box('steel', 0.03, 0.006, 0.044, [x, axis + 0.004, z * (R + 0.026)]); bolt(x, axis + 0.013, z * (R + 0.03), 0.009); }
  }
  // instrument cables from under the motor to the cabinet
  for (let i = 0; i < 5; i++) {
    const a = Math.PI + 0.10 + 0.07 * i, x = x0 + L * (-0.9 + 0.36 * i), z = -0.02 + 0.03 * i, c = new THREE.CatmullRomCurve3([new THREE.Vector3(x, axis + (R + 0.002) * Math.cos(a), (R + 0.002) * Math.sin(a)), new THREE.Vector3(x - 0.04, top - 0.06, z), new THREE.Vector3(x - 0.2, low - 0.03, z), new THREE.Vector3(Math.min(x - 0.45, from + 0.5), low - 0.07, z), new THREE.Vector3(-0.62, 0.3, 0.42 + z), new THREE.Vector3(-1.1, 0.24, 0.98 + z * 0.6), new THREE.Vector3(-1.52, 0.4, 1.28)]);
    put('black', new THREE.TubeGeometry(c, 60, 0.006, 6));
  }
  return Object.fromEntries(Object.entries(kit).map(([k, list]) => { const g = mergeGeometries(list)!; for (const q of list) q.dispose(); return [k, g]; })) as Record<keyof typeof kit, THREE.BufferGeometry>;
}

/** What is left of a burst case on the stand: everything in front of `from` stays (the front dome), and behind it the wall ends at a ragged line, bent outward. m. */
export function torn(g: THREE.BufferGeometry, from: number, length: number, R: number, rand: () => number) {
  const out = g.clone(), p = out.attributes.position, N = 26, rag = Array.from({ length: N }, () => rand()), slow = Array.from({ length: 7 }, () => rand());
  for (let i = 0; i < p.count; i++) {
    if (p.getX(i) <= from + 1e-4) continue; const t = (Math.atan2(p.getZ(i), p.getY(i)) / (2 * Math.PI) + 1) % 1, a = t * N, b = t * 7, f = a % 1, s = b % 1, e = s * s * (3 - 2 * s);
    const cut = 0.10 + 0.30 * (slow[Math.floor(b)] * (1 - e) + slow[Math.floor(b + 1) % 7] * e) + 0.13 * (rag[Math.floor(a)] * (1 - f) + rag[Math.floor(a + 1) % N] * f), r = Math.hypot(p.getY(i), p.getZ(i)), k = (Math.min(r, R) * (1 + 0.9 * cut * cut + 0.16 * rag[Math.floor(a)] * cut)) / Math.max(r, 1e-6);
    p.setXYZ(i, from + length * cut, p.getY(i) * k, p.getZ(i) * k);
  }
  out.computeVertexNormals(); const q = out.attributes.normal; for (let i = 0; i < p.count; i++) if (Math.hypot(q.getX(i), q.getY(i), q.getZ(i)) < 0.5) { const r = Math.hypot(p.getY(i), p.getZ(i)) || 1; q.setXYZ(i, 0, p.getY(i) / r, p.getZ(i) / r); } return out; // a triangle without area has no normal of its own
}
