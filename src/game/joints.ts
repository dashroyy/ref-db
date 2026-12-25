// The joints of a cutaway. Neighbouring parts are drawn with small gaps, and light from the far side shone through them as
// white dots. Behind each cut face lies a dark copy of it that is a little larger, so that every joint reads as a thin dark
// line, as in a drawing. It is made from the cut faces themselves, so it follows any outline.
import * as THREE from 'three';

/** A part of a cut face that is a rectangle: at the angle `th` of the motor, `dir` round the axis, from x0 to x1 and from r0 to r1, m. A plate with holes has several on one cut, and says so itself. */
export interface Face { th: number; dir: 1 | -1; x0: number; x1: number; r0: number; r1: number }
const DARK = new THREE.MeshBasicMaterial({ color: 0x06080a, side: THREE.DoubleSide });

/** `unit`: m for one mm of a 200 mm motor. */
export function joints(parts: Record<string, THREE.Group>, unit: number) {
  const grow = 0.32 * unit, back = 0.35 * unit;
  for (const [key, part] of Object.entries(parts)) {
    if (key === 'charge' || key === 'bolts' || key === 'seal') continue;
    for (const m of [...part.children] as THREE.Mesh[]) {
      const g = m.geometry, p = g?.attributes.position, n = g?.attributes.normal; if (!p || !n || !g.index || (m as unknown as THREE.InstancedMesh).isInstancedMesh || (m.material as THREE.Material).transparent) continue;
      // the points of a cut face follow the outline of the part, and their normal points round the axis
      const P = p.array, N = n.array, face = (dir: 1 | -1) => { const at: number[] = []; for (let i = 0, k = 0; i < p.count; i++, k += 3) { if (Math.abs(N[k]) >= 1e-6) continue; const y = P[k + 1], z = P[k + 2], ny = N[k + 1], nz = N[k + 2], r = Math.hypot(y, z); if (r < 1e-9 ? at.length > 0 && i === at[at.length - 1] + 1 && Math.abs(ny - N[3 * at[0] + 1]) + Math.abs(nz - N[3 * at[0] + 2]) < 1e-6 : (nz * y - ny * z) * dir > 0.99 * r) at.push(i); } return at; };
      const pos: number[] = [], nor: number[] = [], idx: number[] = [], faces = m.userData.faces as Face[] | undefined;
      for (const f of faces ?? []) { const c = Math.cos(f.th), z = Math.sin(f.th), ny = -z * f.dir, nz = c * f.dir, o = pos.length / 3; for (const [x, r] of [[f.x0 - grow, Math.max(0, f.r0 - grow)], [f.x1 + grow, Math.max(0, f.r0 - grow)], [f.x1 + grow, f.r1 + grow], [f.x0 - grow, f.r1 + grow]]) { pos.push(x, r * c - ny * back, r * z - nz * back); nor.push(0, ny, nz); } idx.push(o, o + 1, o + 2, o, o + 2, o + 3); }
      if (!faces) for (const dir of [-1, 1] as const) {
        const at = face(dir); if (at.length < 3) continue; const o = at.map((i) => new THREE.Vector2(p.getX(i), Math.hypot(p.getY(i), p.getZ(i)))), k = o.length, ny = n.getY(at[0]), nz = n.getZ(at[0]), cos = nz * dir, sin = -ny * dir;
        const edge = o.map((a, i) => { const b = o[(i + 1) % k], l = a.distanceTo(b) || 1; return new THREE.Vector2((b.y - a.y) / l, (a.x - b.x) / l); }), wide = o.map((a, i) => { const u = edge[(i + k - 1) % k], v = edge[i], s = grow / Math.max(0.35, 1 + u.dot(v)); return new THREE.Vector2(a.x + (u.x + v.x) * s, Math.max(0, a.y + (u.y + v.y) * s)); });
        const base = pos.length / 3; for (const q of wide) { pos.push(q.x, q.y * cos - ny * back, q.y * sin - nz * back); nor.push(0, ny, nz); } for (const t of THREE.ShapeUtils.triangulateShape(wide, [])) idx.push(base + t[0], base + t[1], base + t[2]);
      }
      if (!idx.length) continue; const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); s.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); /* the sensor views need it */ s.setIndex(idx); const dark = new THREE.Mesh(s, DARK); dark.position.copy(m.position); dark.userData = { part: key, hot: 20 }; part.add(dark);
    }
  }
}
