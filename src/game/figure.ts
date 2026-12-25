// A plain figure of a person, as drawing programs put one beside a building: it says at once how large the motor is. Every limb is a closed shape drawn over ellipses. It has one matt grey and no face,
// no ray of the mouse meets it, and it goes away before a motor is fired. Metres; it stands on y = 0 and looks along +z. The proportions are drawn by eye; only the height is a number that counts.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const PERSON = 1.75;
/** One ellipse of a limb: how far along it, where its middle lies across (two numbers), and its two half widths. */
export type Ring = readonly [at: number, u: number, v: number, a: number, b: number];
const ROUND = 18, BETWEEN = 3;
/** A closed skin over the rings, smooth between them. `lying`: along z (a foot), otherwise upwards. */
export function limb(rings: readonly Ring[], lying = false, round = ROUND, between = BETWEEN): THREE.BufferGeometry {
  const curve = (k: number, i: number, t: number) => { const q = (j: number) => rings[Math.min(rings.length - 1, Math.max(0, j))][k], a = q(i - 1), b = q(i), c = q(i + 1), d = q(i + 2); return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); };
  const all: Ring[] = []; for (let i = 0; i + 1 < rings.length; i++) for (let j = 0; j < between; j++) { const t = j / between, r = [0, 1, 2, 3, 4].map((k) => curve(k, i, t)); all.push([r[0], r[1], r[2], Math.max(1e-3, r[3]), Math.max(1e-3, r[4])]); } all.push(rings[rings.length - 1]);
  const pos: number[] = [], idx: number[] = [], put = (at: number, u: number, v: number) => (lying ? pos.push(u, v, at) : pos.push(u, at, v)), n = all.length;
  for (const [at, u, v, a, b] of all) for (let j = 0; j < round; j++) { const w = (2 * Math.PI * j) / round; put(at, u + a * Math.cos(w), v + b * Math.sin(w)); }
  put(all[0][0], all[0][1], all[0][2]); put(all[n - 1][0], all[n - 1][1], all[n - 1][2]); const face = (a: number, b: number, c: number) => (lying ? idx.push(a, b, c) : idx.push(a, c, b));
  for (let j = 0; j < round; j++) { const k = (j + 1) % round; for (let i = 0; i + 1 < n; i++) { const a = i * round + j, b = i * round + k; face(a, b, b + round); face(a, b + round, a + round); } face(n * round, k, j); face(n * round + 1, (n - 1) * round + j, (n - 1) * round + k); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Head, neck and body, and for each side a leg, a foot and an arm. */
export function figureParts(): THREE.BufferGeometry[] {
  const both = (f: (s: number) => THREE.BufferGeometry) => [f(-1), f(1)];
  return [
    limb([[1.505, 0, 0.022, 0.012, 0.012], [1.512, 0, 0.022, 0.034, 0.034], [1.545, 0, 0.018, 0.056, 0.068], [1.59, 0, 0.012, 0.070, 0.088], [1.645, 0, 0.006, 0.077, 0.097], [1.70, 0, 0, 0.068, 0.086], [1.738, 0, -0.002, 0.040, 0.050], [PERSON, 0, -0.002, 0.004, 0.005]]),
    limb([[1.40, 0, -0.012, 0.052, 0.050], [1.46, 0, -0.008, 0.054, 0.052], [1.52, 0, 0, 0.052, 0.052], [1.57, 0, 0.004, 0.048, 0.048]]),
    limb([[0.80, 0, -0.004, 0.030, 0.030], [0.815, 0, -0.004, 0.120, 0.080], [0.87, 0, -0.008, 0.166, 0.110], [0.95, 0, -0.010, 0.172, 0.116], [1.04, 0, -0.004, 0.152, 0.100], [1.12, 0, 0, 0.146, 0.098], [1.22, 0, 0.004, 0.160, 0.108], [1.32, 0, 0.004, 0.178, 0.116], [1.39, 0, -0.002, 0.186, 0.104], [1.44, 0, -0.008, 0.150, 0.082], [1.475, 0, -0.010, 0.084, 0.060], [1.49, 0, -0.010, 0.030, 0.030]]),
    ...both((s) => limb([[0.045, 0.105 * s, -0.012, 0.030, 0.034], [0.09, 0.105 * s, -0.012, 0.035, 0.041], [0.20, 0.104 * s, -0.012, 0.042, 0.047], [0.33, 0.102 * s, -0.016, 0.055, 0.062], [0.44, 0.099 * s, -0.006, 0.053, 0.058], [0.50, 0.097 * s, 0, 0.056, 0.062], [0.66, 0.092 * s, 0, 0.073, 0.081], [0.78, 0.088 * s, -0.004, 0.081, 0.092], [0.84, 0.087 * s, -0.006, 0.076, 0.086], [0.885, 0.085 * s, -0.008, 0.058, 0.066], [0.905, 0.085 * s, -0.008, 0.020, 0.024]])),
    ...both((s) => limb([[-0.080, 0.106 * s, 0.026, 0.010, 0.010], [-0.070, 0.106 * s, 0.032, 0.030, 0.032], [-0.02, 0.107 * s, 0.045, 0.038, 0.045], [0.06, 0.112 * s, 0.036, 0.045, 0.036], [0.13, 0.117 * s, 0.026, 0.046, 0.026], [0.170, 0.119 * s, 0.020, 0.034, 0.020], [0.185, 0.119 * s, 0.018, 0.010, 0.008]], true)),
    ...both((s) => limb([[0.690, 0.262 * s, 0.040, 0.006, 0.010], [0.705, 0.263 * s, 0.040, 0.016, 0.028], [0.76, 0.266 * s, 0.036, 0.022, 0.042], [0.82, 0.267 * s, 0.028, 0.023, 0.036], [0.87, 0.266 * s, 0.022, 0.024, 0.028], [0.94, 0.262 * s, 0.014, 0.031, 0.034], [1.04, 0.253 * s, 0.002, 0.040, 0.043], [1.12, 0.245 * s, -0.004, 0.039, 0.042], [1.24, 0.230 * s, -0.006, 0.045, 0.050], [1.36, 0.211 * s, -0.006, 0.052, 0.058], [1.41, 0.198 * s, -0.006, 0.042, 0.050], [1.435, 0.186 * s, -0.006, 0.012, 0.014]])),
  ];
}
/** The figure for a scene. It is not to be seen until it is asked for. */
export function makeFigure(): THREE.Mesh {
  const parts = figureParts(), m = new THREE.Mesh(mergeGeometries(parts)!, new THREE.MeshStandardMaterial({ color: 0x6b7073, roughness: 0.95, metalness: 0 })); for (const g of parts) g.dispose();
  m.castShadow = m.receiveShadow = true; m.raycast = () => {}; m.visible = false; m.name = 'person'; return m;
}
