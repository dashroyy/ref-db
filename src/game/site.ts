// What stands round a motor on the range and follows its size: the thrust block with its plate, load cell and bolts, the cabinet of the instruments, the warning light, the lamp under the roof, and
// under a small motor a bench of steel with a thrust bracket on it. The numbers are in lib/game/site.ts. The bed with its clamps is in stand.ts, the shelter in place.ts. Lengths are in metres.
import * as THREE from 'three';
import { revolve } from './geometry.ts';
import { makeKit, metres, type V3 } from './kit.ts';
import type { Materials } from './materials.ts';
import type { Site } from '../lib/game/site.ts';

const GREY = 0x8b9192, DARK = 0x2b2e31, ZINC = 0xa7adb0, BLACK = 0x141517;

/** A bench of square tube with a thick top, a shelf, and a bracket that takes the thrust. `top`: its height, m; it reaches from `x0` to `x1` and is 2 · `z` wide. `at`: x of the plate that the load cell sits on, and `s`: the stand against the usual one. */
export function benchParts(top: number, x0: number, x1: number, z: number, at: number, axis: number, s: number) {
  const kit = makeKit(), { put, box, rod, beam } = kit, leg = 0.07, mid = (x0 + x1) / 2, long = x1 - x0, bolt = (x: number, y: number, zz: number, d = 0.009, turn: V3 = [0, 0, 0]) => put('steel', new THREE.CylinderGeometry(d, d, d * 1.3, 6), ZINC, [x, y, zz], turn);
  box('bed', GREY, long, 0.03, 2 * z, [mid, top - 0.015, 0]); for (const e of [-1, 1]) { box('bed', GREY, long - 0.04, 0.07, 0.05, [mid, top - 0.065, e * (z - 0.045)]); box('bed', GREY, long - 0.04, 0.05, 0.04, [mid, 0.36, e * (z - 0.045)]); }
  for (const x of [x0 + 0.055, x1 - 0.055]) { for (const e of [-1, 1]) { box('bed', GREY, leg, top - 0.05, leg, [x, (top - 0.03) / 2, e * (z - 0.045)]); box('dark', DARK, 0.15, 0.014, 0.15, [x, 0.007, e * (z - 0.045)]); for (const a of [-0.055, 0.055]) for (const b of [-0.055, 0.055]) bolt(x + a, 0.02, e * (z - 0.045) + b); } box('bed', GREY, 0.05, 0.05, 2 * z - 0.12, [x, 0.36, 0]); box('bed', GREY, 0.05, 0.07, 2 * z - 0.12, [x, top - 0.065, 0]); }
  box('bed', GREY, long - 0.06, 0.006, 2 * z - 0.05, [mid, 0.388, 0]); for (const e of [-1, 1]) beam('bed', GREY, [x0 + 0.1, 0.42, -z + 0.045], [x1 - 0.1, top - 0.12, -z + 0.045], 0.03 + 0.001 * e, 0.03); // the shelf, and a brace on the far side
  // the bracket: a base plate, and two cheeks behind the black plate
  const h = 0.45 * s, deep = 0.56 * s, y0 = top, face = at - 0.03 * s, cheek = new THREE.Shape([[0, 0], [-deep, 0], [-deep, 0.05 * s], [-0.14 * s, axis + h - y0], [0, axis + h - y0]].map(([a, b]) => new THREE.Vector2(a, b)));
  box('bed', GREY, deep + 0.1 * s, 0.014, 0.9 * s, [face - deep / 2, y0 + 0.007, 0]); for (const e of [-1, 1]) { put('bed', new THREE.ExtrudeGeometry(cheek, { depth: 0.03 * s, bevelEnabled: false }).translate(0, 0, -0.015 * s), GREY, [face, y0 + 0.01, e * 0.27 * s]); for (const a of [0.12, 0.46]) bolt(face - a * s, y0 + 0.02, e * 0.4 * s, 0.011); }
  // on the shelf: a box that takes the wires of the gauges, and a reel of orange cable
  const bx = x1 - 0.34, ry = 0.391 + 0.15, reel: V3 = [x0 + 0.36, ry, 0.05]; box('soft', 0x59646b, 0.34, 0.16, 0.26, [bx, 0.391 + 0.08, 0.06]); box('soft', 0x1b1e20, 0.3, 0.12, 0.004, [bx, 0.391 + 0.08, 0.192]); for (let i = 0; i < 6; i++) put('steel', new THREE.CylinderGeometry(0.008, 0.008, 0.012, 10).rotateX(Math.PI / 2), ZINC, [bx - 0.115 + 0.046 * i, 0.45, 0.197]);
  for (const e of [-1, 1]) put('soft', revolve([[-3, 30], [-3, 147], [-5, 150], [5, 150], [3, 147], [3, 30]], { from: 0, to: 2 * Math.PI }, 48), 0xb8461e, [reel[0] + e * 0.058, reel[1], reel[2]]);
  for (let k = 0; k < 3; k++) for (let i = 0; i < 8 - k; i++) put('soft', new THREE.TorusGeometry(0.092 + 0.0125 * k, 0.0066, 5, 30).rotateY(Math.PI / 2), [0xc4602a, 0xb05424, 0xd0702e][(i + k) % 3], [reel[0] - 0.043 + 0.0062 * k + 0.0122 * i, reel[1], reel[2]]); rod('dark', BLACK, [reel[0] - 0.09, ry, 0.05], [reel[0] + 0.09, ry, 0.05], 0.022, 14);
  return kit.done();
}

/** The side of the plate on the thrust block, in units of the usual one: on a large block it leaves room for the board above it. */
export const plateOf = (s: number) => (s < 1 ? s : 1 + 0.7 * (s - 1));
export function makeSite(scene: THREE.Scene, M: Materials, cast: THREE.Material) {
  const all = new THREE.Group(); scene.add(all); const own: THREE.BufferGeometry[] = [], cellM = new THREE.MeshStandardMaterial({ color: 0x35506b, metalness: 0.35, roughness: 0.55 }), boxM = new THREE.MeshStandardMaterial({ color: 0x4c5963, roughness: 0.5, metalness: 0.4 }), led = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 4, 0.8) });
  const tubeM = new THREE.MeshBasicMaterial({ color: 0x808080 }), beaconM = new THREE.MeshBasicMaterial({ color: 0x300503 }), beacon = new THREE.PointLight(0xff2a10, 0, 8, 2); scene.add(beacon);
  const put = (g: THREE.BufferGeometry, m: THREE.Material, at: V3, shadow = true) => { const o = new THREE.Mesh(g, m); o.position.set(...at); o.castShadow = o.receiveShadow = shadow; all.add(o); own.push(g); return o; }, box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d), rod = (r: number, l: number) => new THREE.CylinderGeometry(r, r, l, 32).rotateZ(Math.PI / 2);
  return {
    beacon, beaconM, tubeM,
    /** Where the wires go into the cabinet, m. */
    cabinet: [0, 0, 0] as V3,
    /** The rod that the motor pushes on, and the body of the load cell. */
    arm: [] as THREE.Mesh[],
    raise(q: Site) {
      for (const g of own) g.dispose(); own.length = 0; all.clear(); const { s, axis: y, head: hx, block: b } = q, side = b.wide / 2 + 0.37, cx = q.face - 0.704, up = Math.min(b.high + 0.05, q.roof.low - 0.5);
      const g = box(b.long, b.high, b.wide); metres(g); put(g, cast, [q.face - b.long / 2, b.high / 2, 0]); // a concrete block, with its texture at the same scale on every face
      const w = plateOf(s); put(box(0.06 * s, 0.9 * w, 0.9 * w), M.black, [hx - 0.39 * s, y, 0]); const cell = put(rod(0.075 * s, 0.16 * s), cellM, [hx - 0.27 * s, y, 0]); this.arm = [put(rod(0.034 * s, 0.2 * s), M.steel, [hx - 0.1 * s, y, 0]), cell]; for (const a of [-0.36, 0.36]) for (const c of [-0.36, 0.36]) put(rod(0.024 * s, 0.05 * s), M.black, [hx - 0.345 * s, y + a * w, c * w]); // the plate, the load cell and its rod
      put(box(0.55, 0.85, 0.34), boxM, [cx, 0.43, side]); for (let i = 0; i < 4; i++) put(box(0.018, 0.018, 0.01), led, [cx - 0.12 + i * 0.05, 0.74, side + 0.175], false); this.cabinet = [cx + 0.18, 0.24, side + 0.02];
      put(box(1.5, 0.05, 0.09), tubeM, [q.roof.x1 - 2.42, q.roof.low + 0.21, -0.9], false); put(box(0.09, 0.09, 0.09), beaconM, [q.face - 0.53, up, 0.37 * b.wide], false); beacon.position.set(q.face - 0.53, up + 0.15, 0.37 * b.wide);
    },
  };
}
export type SiteParts = ReturnType<typeof makeSite>;
