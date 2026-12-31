// The test stand: a grey steel bed on a concrete plinth, dark clamp rings on brackets that hold the motor, and what hangs on it:
// the instrument cables, a reel of orange cable, and tape on the edges. It is built again for each motor, and all pieces of
// one material are joined into one mesh. Lengths are in metres here.
import * as THREE from 'three';
import { clampsOn, loneClamp, revolve } from './geometry.ts';
import { makeKit, type V3 } from './kit.ts';
import { rng } from './materials.ts';

/** The sizes of the stand for a motor of radius `R` whose grain, 2·`L` long, has its middle at `x0`. The plinth starts at the thrust block, at `from`. */
export function standSize(axis: number, from: number, x0: number, L: number, R: number) {
  const top = axis - R - 0.055 - 0.28 * R, H = 0.2, half = Math.max(0.19, R + 0.10), end = x0 + L * 0.80 + 0.12; return { top, H, half, end, plinth: top - H - 0.085, from };
}
/** Where the wires go into the cabinet of the usual stand. */
const CABINET: V3 = [-1.52, 0.24, 1.34];
/** The bed, the clamps and all that hangs on them. `open` leaves the near half of the rings out, as the section does with the motor. A stand of another size is drawn in its own units and scaled as a whole (range.ts): `cab` is then the cabinet in those units, and the reel, which is as large as ever, hangs somewhere else. */
export function standParts(axis: number, from: number, x0: number, L: number, R: number, open: boolean, cab = CABINET, reelToo = true) {
  const kit = makeKit(), { put, box, rod } = kit, r = rng(7), { top, H, half, end, plinth } = standSize(axis, from, x0, L, R), GREY = 0x8b9192, DARK = 0x2b2e31, ZINC = 0xa7adb0;
  const poly = (pts: number[][], depth: number) => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth, bevelEnabled: false }).translate(0, 0, -depth / 2);
  const bolt = (x: number, y: number, z: number, d = 0.011, turn: V3 = [0, 0, 0]) => { put('steel', new THREE.CylinderGeometry(d, d, d * 1.3, 6), ZINC, [x, y, z], turn); put('steel', new THREE.CylinderGeometry(d * 1.55, d * 1.55, d * 0.22, 8), 0x8f9598, [x, y, z], turn); }; // a head on its washer
  /** A block whose edges are broken, as a machined part has them: a flat box under a floodlight is one dark patch, and an edge that catches the light gives it a form. `e`: the width of the chamfer. */
  const block = (m: string, color: number, w: number, h: number, d: number, at: V3, e = 0.003) => put(m, new THREE.ExtrudeGeometry(new THREE.Shape([[-w / 2 + e, -h / 2 + e], [w / 2 - e, -h / 2 + e], [w / 2 - e, h / 2 - e], [-w / 2 + e, h / 2 - e]].map(([x, y]) => new THREE.Vector2(x, y))), { depth: d - 2 * e, bevelEnabled: true, bevelThickness: e, bevelSize: e, bevelSegments: 1, steps: 1 }).translate(0, 0, e - d / 2), color, at);
  /** Warning tape: yellow with black stripes that slant, `len` long and `h` high, from `at` along the local x. Its ends are cut square. */
  const tape = (len: number, h: number, at: V3, turn: V3 = [0, 0, 0], k = 0.045) => {
    const cut = (pts: number[][], lo: number, hi: number) => { for (const [edge, keep] of [[lo, 1], [hi, -1]]) { const out: number[][] = []; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], ia = keep * (a[0] - edge) >= 0, ib = keep * (b[0] - edge) >= 0; if (ia) out.push(a); if (ia !== ib) { const t = (edge - a[0]) / (b[0] - a[0]); out.push([edge, a[1] + t * (b[1] - a[1])]); } } pts = out; } return pts; };
    put('soft', poly([[0, 0], [len, 0], [len, h], [0, h]], 0.002), 0xd2ad16, at, turn);
    for (let x = -h; x < len; x += 2 * k) { const q = cut([[x, 0], [x + k, 0], [x + k + h, h], [x + h, h]], 0, len); if (q.length > 2) put('soft', poly(q, 0.003), 0x16160f, at, turn); }
  };

  // the bed: a thick plate with T-slots on two deep channels, stiffened, and bolted to the block and to the plinth
  const long = end - from, mid = (from + end) / 2; box('bed', GREY, long, 0.026, 2 * half, [mid, top - 0.013, 0]); for (const z of [-0.36, 0, 0.36]) box('dark', 0x17191b, long - 0.02, 0.004, 0.018, [mid, top - 0.0005, z * half * 2]);
  for (const s of [-1, 1]) {
    const z = s * (half - 0.05); box('bed', GREY, long, H - 0.026, 0.012, [mid, top - 0.013 - H / 2, z]); box('bed', GREY, long, 0.016, 0.085, [mid, top - H + 0.008, z + s * 0.03]);
    const n = Math.max(3, Math.round(long / 0.34)); for (let i = 0; i <= n; i++) box('bed', GREY, 0.012, H - 0.04, 0.05, [from + 0.02 + ((long - 0.04) * i) / n, top - H / 2 - 0.005, z + s * 0.027]);
    const feet = Math.max(2, Math.ceil(long / 0.9)); for (let i = 0; i <= feet; i++) { const x = from + 0.14 + ((long - 0.28) * i) / feet; box('dark', DARK, 0.16, 0.085, 0.13, [x, plinth + 0.0425, z + s * 0.02]); for (const e of [-0.055, 0.055]) bolt(x + e, top - H + 0.022, z + s * 0.055); }
  }
  box('bed', GREY, 0.02, H + 0.12, 2 * half + 0.1, [from + 0.01, top - H / 2, 0]); for (const y of [-0.12, 0.09]) for (const z of [-half + 0.02, -half / 3, half / 3, half - 0.02]) bolt(from + 0.026, top - H / 2 + y, z, 0.012, [0, 0, Math.PI / 2]);
  { tape(2 * half, 0.05, [end + 0.0015, top - 0.052, half], [0, Math.PI / 2, 0]); // yellow and black tape on the edge that people walk into
    const m = 0.055 * Math.min(14, Math.floor(long / 0.09)); if (m > 0) tape(m, 0.03, [end - m, top - 0.029, half + 0.0015], [0, 0, 0], 0.03); }

  { const a = Math.max(from + 0.7, x0 - 0.10 * L), k = Math.min(0.46, end - a - 0.05, plinth + H - 0.1); if (k > 0.12) for (const s of [-1, 1]) { const tri = new THREE.Shape([[0, 0], [k, 0], [k, -0.05], [0.05, -k], [0, -k]].map(([x, y]) => new THREE.Vector2(x, y))); tri.holes.push(new THREE.Path([[0.05, -0.05], [0.05, -k + 0.13], [k - 0.13, -0.05]].map(([x, y]) => new THREE.Vector2(x, y)))); // brackets under the end that reaches out
      put('dark', new THREE.ExtrudeGeometry(tri, { depth: 0.014, bevelEnabled: false }).translate(0, 0, -0.007), DARK, [a + 0.012, top - H, s * (half - 0.05)]); box('dark', DARK, 0.012, k + 0.03, 0.10, [a + 0.006, top - H - k / 2, s * (half - 0.05)]); for (const y of [0.13, k - 0.04]) for (const e of [-0.032, 0.032]) bolt(a + 0.016, top - H - y, s * (half - 0.05) + e, 0.010, [0, 0, Math.PI / 2]); } }

  // clamp rings: a thick dark ring round the case with a black liner, split at the sides, on a bracket with gussets
  const mm = R * 1000, sx = L * 0.70, one = sx < 0.105, slim = 16 + 5 * (R / 0.1), lone = loneClamp(L, R), wide = one ? 1000 * lone.half : slim, rim = 0.030 + 0.10 * R, n = clampsOn(L), at = one ? [x0 + lone.x] : Array.from({ length: n }, (_, i) => x0 - sx + (2 * sx * i) / (n - 1)), foot = one ? 0.135 : Math.min(0.135, sx - 0.004), // a very short motor has room for one clamp only, a broad one, and on a short one the feet of the two do not run into each other
    arc = { from: open ? Math.PI : 0, to: 2 * Math.PI };
  for (const x of at) {
    put('soft', revolve([[-wide - 2, mm + 0.5], [wide + 2, mm + 0.5], [wide + 2, mm + 4], [-wide - 2, mm + 4]], arc, 96), 0x101112, [x, axis, 0]); put('dark', revolve([[-wide, mm + 4], [wide, mm + 4], [wide, mm + rim * 1000 - 3], [wide - 3, mm + rim * 1000], [3 - wide, mm + rim * 1000], [-wide, mm + rim * 1000 - 3]], arc, 96), DARK, [x, axis, 0]);
    for (const s of open ? [-1] : [-1, 1]) { for (const y of [-1, 1]) block('dark', DARK, 0.052, 0.033, 0.044, [x, axis + y * 0.0185, s * (R + rim + 0.016)]); box('dark', 0x0c0d0e, 0.046, 0.004, 0.038, [x, axis, s * (R + rim + 0.016)]); for (const y of [-0.042, 0.042]) bolt(x, axis + y, s * (R + rim + 0.018), 0.011); } // the two lugs of the split, with the gap between them
    const w = R * 0.80 + 0.03, yb = top - axis, cheek = Array.from({ length: 19 }, (_, i) => { const a = Math.PI / 2 + 0.42 + ((Math.PI - 0.84) * i) / 18; return [(R + rim - 0.004) * Math.sin(a), (R + rim - 0.004) * Math.cos(a)]; }).filter(([z]) => !open || z < 0); if (open) cheek.push([0, -(R + rim)]); // the bracket: one plate cut to the round of the ring
    const lo = open ? [[0, yb + 0.02], [-w, yb + 0.02]] : [[w, yb + 0.02], [-w, yb + 0.02]], plate = open ? [...cheek.map(([z, y]) => [z, y]).sort((a, b) => a[0] - b[0]), ...lo] : [...[...cheek].reverse(), ...lo]; put('dark', poly(plate.map(([z, y]) => [-z, y]), 0.022), DARK, [x, axis, 0], [0, Math.PI / 2, 0]);
    put('dark', new THREE.ExtrudeGeometry(new THREE.Shape([[-foot + 0.004, -half + 0.029], [foot - 0.004, -half + 0.029], [foot - 0.004, half - 0.029], [-foot + 0.004, half - 0.029]].map(([a, b]) => new THREE.Vector2(a, b))), { depth: 0.012, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1, steps: 1 }).rotateX(-Math.PI / 2).translate(0, 0.004, 0), DARK, [x, top, 0]); /* the foot plate, with broken edges */ for (const e of [0.03 - foot, foot - 0.03]) for (const z of [-1, 1]) bolt(x + e, top + 0.026, z * (half - 0.06), 0.012);
    const near = 0.7 * w - 0.006, high = Math.min(Math.max(0.05, 0.26 * R + 0.075), axis - top - 0.026 - Math.sqrt(Math.max(0, R * R - near * near))); // the gussets end under the round of the case: one sees them in the open motor if they reach into it
    for (const z of open ? [-0.7] : [-0.7, 0.7]) for (const e of [-1, 1]) put('dark', poly([[0, 0], [Math.min(0.105, foot - 0.02), 0], [0.02, high], [0, high]], 0.012), DARK, [x + e * 0.011, top + 0.02, z * w], [0, e > 0 ? 0 : Math.PI, 0]);
  }

  // cables: thin, loose, and they hang. From the motor over the edge of the bed to a box on it, and on to the cabinet behind the block
  const cable = (pts: V3[], color: number, d: number, seg = 14, m = 'soft') => put(m, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal'), seg * (pts.length - 1), d, 5), color);
  const hang = (a: V3, b: V3, sag: number, k = 5): V3[] => Array.from({ length: k + 1 }, (_, i) => { const t = i / k, s = 4 * t * (1 - t); return [a[0] + (b[0] - a[0]) * t + (i % k ? 0.016 * (r() - 0.5) : 0), Math.max(0.006 + 0.004 * r(), a[1] + (b[1] - a[1]) * t - sag * s), a[2] + (b[2] - a[2]) * t + (i % k ? 0.03 * (r() - 0.5) : 0)]; });
  const edge = half + 0.02, jx = x0 - L * 0.36, jy = top - H * 0.52, jb: V3 = [jx, jy, edge + 0.045], WHITE = 0xc0bcaf /* a used jacket: clean white shines like a lamp beside the flame */, RED = 0xa81f14, BLACK = 0x141517, side = (x: number, th: number): V3 => [x, axis + (R + 0.004) * Math.cos(th), (R + 0.004) * Math.sin(th)];
  box('bed', 0xb9bdb9, 0.17, 0.12, 0.075, [jx, jy, edge + 0.037]); for (let i = 0; i < 4; i++) put('dark', new THREE.CylinderGeometry(0.008, 0.008, 0.02, 8), 0x17191b, [jx - 0.055 + 0.036 * i, jy - 0.068, edge + 0.045]);
  if (!open) for (const [k, th, color, d, sag] of ([[0.93, 1.9, WHITE, 0.0036, 0.15], [0.52, 1.75, WHITE, 0.0030, 0.06], [0.30, 2.05, RED, 0.0028, 0.045], [-0.12, 1.8, BLACK, 0.0034, 0.03], [-0.48, 1.95, WHITE, 0.0028, 0.02]] as const).filter(([k]) => !one || Math.abs(L * k - lone.x) > lone.half + 0.022)) { // from sensors on the case, clear of the clamp; they go when it bursts
    const x = x0 + L * k, low = Math.max(th, 1.68 + 0.011 / R), p = side(x, low), out = (h: number, along = 0, round = 0): V3 => [p[0] + along, p[1] + h * Math.cos(low) - round * Math.sin(low), p[2] + h * Math.sin(low) + round * Math.cos(low)]; /* below the name of the company. `out`: a place h above the skin, `round` along it */
    // a sensor as it is put on a case: a patch of foil tape, a small machined body on it, and the lead that leaves it in a sleeve
    box('lead', 0x8f8c82, 0.05, 0.03, 0.0012, out(-0.0034), [low - Math.PI / 2, 0, 0]); put('lead', new THREE.CylinderGeometry(0.0075, 0.0085, 0.007, 6), color === RED ? 0x3a3d40 : 0x9ea3a5, out(0.0006), [low, 0, 0]); put('lead', new THREE.CylinderGeometry(0.0042, 0.0042, 0.0022, 10), 0x1b1c1e, out(0.0052), [low, 0, 0]);
    rod('lead', 0x1a1b1d, out(0.002, 0.002, 0.006), out(0.008, 0.004, 0.03), d * 1.9, 6); cable([out(0.002, 0.002, 0.006), out(0.008, 0.004, 0.03), [x + 0.01, p[1] - 0.03 - 0.3 * R, Math.max(p[2], half * 0.8)], ...hang([x + 0.015, top + 0.012, edge + 0.01], [jb[0] + 0.05 * k, jy - 0.08, jb[2]], sag), [jb[0] + 0.05 * k, jy - 0.055, jb[2]]], color, d, 14, 'lead');
    box('dark', 0x202326, 0.02, 0.006, 0.016, [x + 0.015, top + 0.004, edge - 0.012]); bolt(x + 0.015, top + 0.008, edge - 0.014, 0.004); } // and a clip on the edge of the bed, where the lead goes over it
  cable([[x0 + L + 0.05, axis - R * 0.9, 0.03], [x0 + L + 0.04, top - 0.02, half * 0.75], ...hang([end + 0.03, top - 0.06, half + 0.03], [jx + 0.13, jy - 0.02, jb[2]], 0.30, 6), [jx + 0.07, jy - 0.02, jb[2]]], WHITE, 0.0048, 14, 'lead'); // the long loop from the nozzle end
  for (const [dz, color, d] of [[0, BLACK, 0.008], [0.03, RED, 0.0045], [0.055, WHITE, 0.0045], [0.08, BLACK, 0.006]] as const) cable([[jx - 0.04 - dz * 0.4, jy - 0.07, jb[2]], [jx - 0.045 - dz, plinth + 0.012, half + 0.13], [jx - 0.05 - 1.1 * dz, plinth - 0.03, half + 0.185], [jx - 0.09 - 1.6 * dz, plinth * 0.45, half + 0.195 + 0.3 * dz], [jx - 0.16 - 2 * dz, 0.014, half + 0.23 + dz * 1.4], [Math.min(jx - 0.5, from + 0.55) - 2 * dz, 0.009, half + 0.26 + dz * 1.6 + 0.05 * Math.sin(40 * dz)], [from - 0.35, 0.009, cab[2] - 0.22 + dz], [cab[0] - dz, 0.03, cab[2] + 0.02], [cab[0] - 0.04 - dz, cab[1], cab[2]]], color, d);

  if (reelToo) { // the reel of orange cable, hung on the bed by its frame
    const ox = Math.max(from + 0.30, x0 - L * 0.62), rr = 0.15, oz = edge + rr + 0.02, oy = top - 0.10, turn: V3 = [0, 0.20, 0], reel = new THREE.Matrix4().makeRotationY(0.20), on = (x: number, y: number, z: number): V3 => { const v = new THREE.Vector3(x, y, z).applyMatrix4(reel); return [ox + v.x, oy + v.y, oz + v.z]; };
    for (const s of [-1, 1]) put('soft', revolve([[-3, 30], [-3, rr * 1000 - 3], [-5, rr * 1000], [5, rr * 1000], [3, rr * 1000 - 3], [3, 30]], { from: 0, to: 2 * Math.PI }, 48), 0xb8461e, on(s * 0.058, 0, 0), turn);
    for (let k = 0; k < 3; k++) for (let i = 0; i < 8 - k; i++) put('soft', new THREE.TorusGeometry(0.092 + 0.0125 * k + 0.003 * r(), 0.0066, 5, 30).rotateY(Math.PI / 2), [0xc4602a, 0xb05424, 0xd0702e][(i + k) % 3], on(-0.043 + 0.0062 * k + 0.0122 * i, 0.003 * (r() - 0.5), 0.003 * (r() - 0.5)), [0, 0.20 + 0.05 * (r() - 0.5), 0.05 * (r() - 0.5)]);
    put('dark', new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.078, 0, 0], [-0.080, 0.14, 0.01], [-0.070, 0.212, 0.01], [-0.02, 0.226, 0], [0.04, 0.226, 0], [0.074, 0.20, 0.01], [0.080, 0.12, 0.01], [0.078, 0, 0]].map(([x, y, z]) => new THREE.Vector3(...on(x, y, z))), false), 40, 0.0085, 7), 0x101214); rod('dark', 0x101214, on(-0.09, 0, 0), on(0.09, 0, 0), 0.022, 14); rod('dark', 0x101214, on(-0.02, 0.226, 0), [ox, top - 0.02, half - 0.02], 0.008);
    cable([on(0.02, -0.11, 0.03), on(0.05, -0.24, 0.05), [ox + 0.07, plinth * 0.35, oz + 0.05], [ox - 0.06, 0.012, oz + 0.16], [ox - 0.42, 0.010, oz + 0.36], [ox - 1.05, 0.010, oz + 0.28], [from - 1.2, 0.012, oz + 0.70], [-2.9, 0.010, 1.75]], 0xc4602a, 0.0066);
  }
  rod('steel', ZINC, [x0 - L - 0.02, axis + R * 0.5, 0], [x0 - L - 0.05, axis + R + 0.11, 0], 0.006); rod('steel', ZINC, [x0 - L - 0.05, axis + R + 0.11, 0], [from + 0.02, axis + R + 0.12, 0.05], 0.006); put('steel', new THREE.CylinderGeometry(0.017, 0.017, 0.09, 12), 0xb8bdc0, [x0 - L - 0.05, axis + R + 0.16, 0]); // the pressure line and its gauge
  return kit.done();
}

/** The three cables from the cabinet to the cabin, on the ground. */
export function trunkLine(cab: V3): THREE.BufferGeometry {
  const kit = makeKit(), [x, , z] = cab; for (let i = 0; i < 3; i++) kit.put('soft', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(([[x - 0.38 - 0.05 * i, 0.2, z - 0.18], [x - 0.53 - 0.05 * i, 0.012, z - 0.32], [x - 1.58, 0.010, z - 0.12 + 0.05 * i], [x - 3.68, 0.010, z - 0.74 + 0.08 * i], [Math.min(x - 5.2, -7.6), 0.010, -2.2 + 0.06 * i], [Math.min(x - 6.2, -9.1) + 0.1 * i, 0.02, -5.7]] as V3[]).map((p) => new THREE.Vector3(...p)), false, 'centripetal'), 70, 0.011, 5), [0x141517, 0x141517, 0xc4571a][i]); return kit.done().soft;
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
