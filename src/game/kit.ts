// Parts for things that are built of many pieces: all pieces of one material become one mesh, so finer things do not cost more to
// draw. The colour of a piece goes into its vertices. Lengths are in metres.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { noise, texture } from './materials.ts';

export type V3 = [number, number, number];
/** Texture coordinates in metres, projected along the largest part of the normal. The scale is the same on every face; `off` moves the pattern, so that two pieces do not show the same marks. */
export function metres(g: THREE.BufferGeometry, off = 0) {
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { const a = [n.getX(i), n.getY(i), n.getZ(i)].map(Math.abs), k = a[0] > a[1] && a[0] > a[2] ? 0 : a[1] > a[2] ? 1 : 2; const [s, t] = k === 0 ? [p.getZ(i), p.getY(i)] : k === 1 ? [p.getX(i), p.getZ(i)] : [p.getX(i), p.getY(i)]; uv.set([s + off, t + 1.7 * off], 2 * i); }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}

/** Collects pieces for one mesh for each material. A colour goes into the vertices. */
export function makeKit() {
  const lists = new Map<string, THREE.BufferGeometry[]>();
  const put = (m: string, g: THREE.BufferGeometry, color: number, at: V3 = [0, 0, 0], turn: V3 = [0, 0, 0]) => {
    const q = g.index ? g.toNonIndexed() : g; if (q !== g) g.dispose(); q.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(1, 1, 1))); for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k);
    const list = lists.get(m) ?? []; lists.set(m, list); metres(q, 0.377 * list.length); const c = new THREE.Color(color), n = q.attributes.position.count, a = new Uint8Array(4 * n); for (let i = 0; i < n; i++) a.set([255 * Math.sqrt(c.r), 255 * Math.sqrt(c.g), 255 * Math.sqrt(c.b), 255], 4 * i); q.setAttribute('tint', new THREE.BufferAttribute(a, 4, true)); list.push(q);
  };
  return {
    put, box: (m: string, color: number, w: number, h: number, d: number, at: V3, turn?: V3) => put(m, new THREE.BoxGeometry(w, h, d), color, at, turn),
    rod: (m: string, color: number, a: V3, b: V3, r: number, sides = 8) => { const p = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(p), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); put(m, new THREE.CylinderGeometry(r, r, d.length(), sides), color, p.addScaledVector(d, 0.5).toArray() as V3, [e.x, e.y, e.z]); },
    /** A rolled I-beam from a to b: height h, width w. Its web stands upright, or for a post along z. */
    beam: (m: string, color: number, a: V3, b: V3, h: number, w: number) => { const p = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(p), l = d.length(), t = h * 0.075, s = h * 0.03, pts = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, -h / 2 + t], [s, -h / 2 + t], [s, h / 2 - t], [w / 2, h / 2 - t], [w / 2, h / 2], [-w / 2, h / 2], [-w / 2, h / 2 - t], [-s, h / 2 - t], [-s, -h / 2 + t], [-w / 2, -h / 2 + t]];
      const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth: l, bevelEnabled: false }), z = d.normalize(), up = Math.abs(z.y) > 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0), x = up.clone().cross(z).normalize(), e = new THREE.Euler().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, z.clone().cross(x), z)); put(m, g, color, a, [e.x, e.y, e.z]); },
    /** The meshes, one geometry for each material. */
    done: () => Object.fromEntries([...lists].map(([k, list]) => { const g = mergeGeometries(list)!; for (const q of list) q.dispose(); return [k, g]; })) as Record<string, THREE.BufferGeometry>,
  };
}
/** Let a material take its colour from the vertices. The colours are stored as square roots, so that eight bits are enough for the dark ones. */
export function tinted<T extends THREE.MeshStandardMaterial>(m: T): T {
  m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 tint; varying vec3 vTint;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTint = tint.rgb * tint.rgb;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTint;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= vTint;'); };
  m.customProgramCacheKey = () => 'tinted'; return m;
}

/** Paint that has stood outdoors, one metre to a tile: grey where water has run, and with `rust` 1 brown in the chips. */
export function weather(rust: number) {
  const run = noise(256, 6, 4, 51, 0.25), blot = noise(256, 5, 4, 52), chip = noise(256, 34, 3, 53);
  return texture(256, (i) => { const c = Math.min(1, Math.max(0, (chip[i] + 0.3 * (blot[i] - 0.5) - 0.735) * 14)) * rust, v = 0.97 + 0.16 * (blot[i] - 0.5) + 0.16 * (run[i] - 0.5) + 0.06 * (chip[i] - 0.5); return [v * (1 - 0.42 * c), v * (0.995 - 0.60 * c), v * (0.97 - 0.72 * c)]; }, true);
}

/** A corrugated sheet as long as `l` along x, `w` wide across the waves. It lies flat, with the waves along x. */
export function corrugated(l: number, w: number, pitch = 0.1, deep = 0.0125) {
  const n = Math.round(w / pitch) * 6, pos: number[] = [], nor: number[] = [], idx: number[] = []; for (let i = 0; i <= n; i++) { const z = -w / 2 + (w * i) / n, a = (z / pitch) * 2 * Math.PI, s = (-deep * 2 * Math.PI * Math.cos(a)) / pitch, k = Math.hypot(1, s); for (const x of [-l / 2, l / 2]) { pos.push(x, deep * Math.sin(a), z); nor.push(0, 1 / k, s / k); } if (i < n) idx.push(2 * i, 2 * i + 2, 2 * i + 1, 2 * i + 1, 2 * i + 2, 2 * i + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((pos.length / 3) * 2).fill(0), 2)); g.setIndex(idx); return g;
}

