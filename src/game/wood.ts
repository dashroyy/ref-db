// The wood round the test range, on a bank 45 to 100 m away, and the tufts of grass near the cameras. A crown is made of a few
// round masses, and each mass of small cards with a spray of leaves on them, so it has depth from every side. How much
// sun and sky reaches a card is worked out once, through all the crowns on the way: that gives the light and the dark in the wood.
import * as THREE from 'three';
import { DAY_GRADE, GRADE } from '../lib/game/seen.ts';
import { rng } from './materials.ts';

/** The edge of the wood: its distance from (4, 0), m, at an angle. The ground is drawn with the same line. */
const E0 = [65, 26, 7, -1.5, 2.4, 1.7] as const;
export const edgeAt = (t: number) => E0[0] + E0[1] * Math.cos(t) + E0[2] * Math.cos(2 * t) + E0[3] * Math.sin(t) + E0[4] * Math.sin(5 * t + 1) + E0[5] * Math.sin(9 * t + 4);
export const EDGE_GLSL = `float edgeAt(float t){ return ${E0[0]}.0 + ${E0[1]}.0 * cos(t) + ${E0[2]}.0 * cos(2.0 * t) + (${E0[3]}) * sin(t) + ${E0[4]} * sin(5.0 * t + 1.0) + ${E0[5]} * sin(9.0 * t + 4.0); }`;
const bank = (d: number) => { const k = Math.min(1, Math.max(0, (d + 2) / 30)); return 6 * k * k * (3 - 2 * k); }; // how high the ground is, d metres inside the wood

const CELL = 256, NX = 4, NY = 2;
/** Eight sprays: four of leaves, one of small leaves, one of a bare top, and two tufts of grass. Red: how light a leaf is; green: a number of its own; blue: how deep it lies; alpha: its shape. */
function sprays() {
  const W = CELL * NX, H = CELL * NY, d = new Uint8Array(W * H * 4), r = rng(77);
  const leaf = (cx: number, cy: number, x: number, y: number, a: number, long: number, wide: number, tone: number, own: number, deep: number, tip = 0.5) => { // a pointed oval, with a lighter half and a dark rib
    const c = Math.cos(a), s = Math.sin(a), R = Math.ceil(long / 2 + 1); for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const X = Math.round(x) + i, Y = Math.round(y) + j; if (X < 2 || Y < 2 || X >= CELL - 2 || Y >= CELL - 2) continue; const u = ((i * c + j * s) / long) * 2, v = ((-i * s + j * c) / wide) * 2, w = u > -1 && u < 1 ? (1 - Math.abs(u) ** (u > 0 ? 1.6 : 2.4)) ** tip : 0; if (Math.abs(v) >= w) continue;
      const o = ((cy * CELL + Y) * W + cx * CELL + X) * 4; d[o] = 255 * Math.min(1, Math.max(0, tone * (v > 0 ? 1.1 : 0.88) * (Math.abs(v) < 0.14 ? 0.86 : 1))); d[o + 1] = 255 * own; d[o + 2] = 255 * deep; d[o + 3] = 255; }
  };
  for (let k = 0; k < 6; k++) { // twigs that part from the middle, leaves on both sides, the far ones first
    const small = k === 4 ? 0.62 : k === 3 ? 0.85 : 1, bare = k === 5, n = bare ? 60 : Math.round(330 / small ** 1.3), L: { x: number; y: number; z: number; a: number }[] = [];
    for (let i = 0; i < n; i++) { const t = Math.floor(r() * 11), ta = t * 0.571 + k + 0.5 * Math.sin(t * 7.3 + k), reach = (0.68 + 0.32 * Math.abs(Math.sin(t * 3.7 + k * 1.9))) * (bare ? 1 : 0.98), q = r() ** 0.62 * reach, side = (r() - 0.5) * 0.44 * (1.15 - 0.5 * q); L.push({ x: q * Math.cos(ta) - side * Math.sin(ta), y: q * Math.sin(ta) + side * Math.cos(ta), z: r(), a: ta + (r() < 0.5 ? 0.8 : -0.8) + (r() - 0.5) * 0.9 }); }
    L.sort((a, b) => a.z - b.z); for (const l of L) leaf(k % NX, Math.floor(k / NX), CELL / 2 + l.x * CELL * 0.45, CELL / 2 + l.y * CELL * 0.45, l.a, (15 + 6 * r()) * small, (7.5 + 3 * r()) * small, 0.24 + 0.56 * l.z + 0.20 * r(), r(), 0.30 + 0.70 * l.z);
  }
  for (let k = 6; k < 8; k++) for (let i = 0; i < (k === 6 ? 60 : 44); i++) { // blades: lines that bend outward and grow thin
    const x0 = CELL * (0.5 + (r() - 0.5) * 0.5), tall = CELL * (0.35 + 0.58 * r()), lean = (r() - 0.5) * 0.9 + ((x0 / CELL - 0.5) * 1.3), tone = 0.35 + 0.6 * r(), own = r(), wide = 3.2 + 3 * r();
    for (let q = 0; q < tall; q++) { const f = q / tall, x = x0 + lean * tall * 0.55 * f * f, w = wide * (1 - f * f) * 0.5; for (let i2 = Math.floor(x - w); i2 <= x + w; i2++) { if (i2 < 2 || i2 >= CELL - 2) continue; const o = ((1 * CELL + Math.floor(q * (1 - 0.12 * Math.abs(lean) * f)) + 1) * W + (k % NX) * CELL + i2) * 4; d[o] = 255 * Math.min(1, tone * (0.55 + 0.5 * f)); d[o + 1] = 255 * own; d[o + 2] = 255 * (0.35 + 0.65 * f); d[o + 3] = 255; } }
  }
  // smaller pictures by hand: the colour comes from the leaves alone, and the share that is covered stays the same, so that a far tree does not thin out
  const maps: { data: Uint8Array; width: number; height: number }[] = [{ data: d, width: W, height: H }], share = (a: Uint8Array, k: number) => { let s = 0; for (let i = 3; i < a.length; i += 4) if (a[i] * k >= 127.5) s++; return s / (a.length / 4); }, full = share(d, 1);
  for (let w = W, h = H, a = d; w > 1 || h > 1; ) { const w2 = Math.max(1, w >> 1), h2 = Math.max(1, h >> 1), b = new Uint8Array(w2 * h2 * 4); for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) { let A = 0, c0 = 0, c1 = 0, c2 = 0; for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const o = (Math.min(h - 1, 2 * y + j) * w + Math.min(w - 1, 2 * x + i)) * 4, q = a[o + 3] + 0.01; A += q; c0 += a[o] * q; c1 += a[o + 1] * q; c2 += a[o + 2] * q; } const o = (y * w2 + x) * 4; b[o] = c0 / A; b[o + 1] = c1 / A; b[o + 2] = c2 / A; b[o + 3] = A / 4; }
    if (w2 >= 16) { let lo = 0.5, hi = 4; for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (share(b, m) < full) lo = m; else hi = m; } for (let i = 3; i < b.length; i += 4) b[i] = Math.min(255, b[i] * lo); } maps.push({ data: b, width: w2, height: h2 }); a = b; w = w2; h = h2; }
  const t = new THREE.DataTexture(d, W, H); t.mipmaps = maps as unknown as ImageData[]; t.generateMipmaps = false; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 2; t.needsUpdate = true; return t;
}

/** The front row of the wood as it stands before a light at (CX, CY, 0): for each direction, the share of light that its crowns and trunks let through. 2,048 directions round, and up to a slope of UP. */
/** How much stronger a flame shines on the wood than it does on the concrete beside it. Matched by eye: near the flame its light is held back, or the concrete would be white, and to an eye that has closed for the flame the wood is as bright as this. */
export const FAR_LIGHT = 66;
/** GLSL: the light of a flame of w cd at the distance √d2, m, on what stands far from it. It does not grow without end: a large fire closes the eye, too. */
export const FAR_GLSL = `float farLight(float w, float d2){ float e = w * mix(1.6, ${FAR_LIGHT.toFixed(1)}, smoothstep(14.0, 48.0, sqrt(d2))) / (9.0 + d2); return e / (1.0 + 0.32 * e); }`;
const CX = 4, CY = 1.5, UP = 0.36, AROUND = 2048, HIGH = 64;
export function crownStrip(blobs: readonly (readonly number[])[], trunks: readonly (readonly number[])[], along = AROUND, high = HIGH) {
  const deep = new Float32Array(along * high), out = new Uint8Array(along * high), step = (2 * Math.PI) / along, row = UP / high;
  const lay = (x: number, y: number, z: number, wide: number, tall: number, thick: (i: number, j: number) => number) => { const X = x - CX, R = Math.hypot(X, z), a = Math.atan2(z, X) / step - 0.5, v = (y - CY) / R / row - 0.5, w = wide / R / step, h = tall / R / row; for (let j = Math.max(0, Math.ceil(v - h)); j <= Math.min(high - 1, Math.floor(v + h)); j++) for (let i = Math.ceil(a - w); i <= Math.floor(a + w); i++) deep[j * along + (((i % along) + along) % along)] += thick((i - a) / w, (j - v) / h); };
  for (const [x, y, z, r] of blobs) lay(x, y, z, r, 0.78 * r, (i, j) => 0.8 * r * Math.sqrt(Math.max(0, 1 - i * i - j * j))); // half of a clump is air, seen edge-on more
  for (const [x, z, h, r] of trunks) lay(x, 0.35 * h, z, Math.max(r, 0.09), 0.35 * h, () => 2.5);
  for (let i = 0; i < out.length; i++) out[i] = 255 * Math.exp(-deep[i]); return out;
}

const DULL = DAY_GRADE ? `if (uSunC.g > 0.6) c = mix(c, vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), ${GRADE.dull});` : ''; // by day leaves are less green in a photograph
const LIGHT = /* glsl */ `uniform vec3 uSun, uSunC, uSkyC, uFog, uFireC; uniform vec4 uFire; uniform float uView, uDens, uHard; uniform sampler2D uCrowns; ${EDGE_GLSL} ${FAR_GLSL}
  vec3 airy(vec3 c, float d){ float f = d * uDens;${DULL} return mix(uFog, c, exp(-f * f)); }
  float crowns(vec3 p, float back){ vec3 q = uFire.xyz + (p - uFire.xyz) * back - vec3(${CX}.0, ${CY}, 0.0); vec4 t = textureLod(uCrowns, vec2(atan(q.z, q.x) / 6.28319, q.y / (length(q.xz) * ${UP})), 0.0); return back > 0.0 ? t.r : 1.0; } // what the front row lets through at the place where the light crosses it: when the flame moves, the shadows of the crowns and trunks move in the wood behind
  float passed(vec3 p){ vec2 c = p.xz - vec2(${CX}.0, 0.0); float R = length(c), in_ = R > 25.0 ? R - edgeAt(atan(c.y, c.x)) : 0.0; return mix(1.0, crowns(p, 1.0 - (in_ - 1.5) / R), smoothstep(2.5, 5.0, in_)) * mix(1.0, 0.22, smoothstep(9.0, 20.0, in_)); }
  vec3 fire(vec3 p, vec3 N){ vec3 l = uFire.xyz - p; float d2 = dot(l, l), c = dot(N, l) / sqrt(d2); return uFireC * farLight(uFire.w, d2) * (uHard > 0.5 ? 0.8 : passed(p)) * mix(mix(0.38, 0.07, smoothstep(14.0, 48.0, sqrt(d2))), 1.0, smoothstep(-0.35, 1.0, c)); } // the side of a crown that is turned away is dark: only a little comes through the leaves. A bush close to the flame is thin, and glows through
  bool sensed(float T){ if (uView > 1.5) gl_FragColor = vec4(0.003, 0.002, 0.007, 1.0); else if (uView > 0.5) gl_FragColor = vec4(T, 0.0, 0.0, 1.0); return uView > 0.5; }`;

const NONE = new Float64Array(0);
type Blob = [x: number, y: number, z: number, r: number];
interface Card { x: number; y: number; z: number; s: number; n: [number, number, number]; cell: number; tint: number[]; sun: number; sky: number; up: number; near: Float64Array; more: boolean; key: number }

/** Builds the wood in steps (steps.ts). */
export function* woodSteps(tile: THREE.IUniform) {
  const r = rng(2024), g = () => r() + r() + r() - 1.5, U = { uLeaf: { value: sprays() }, uTile: tile, uT: { value: 0 }, uSway: { value: 1 }, uGrow: { value: 1 }, uLamp: { value: 0 }, uHard: { value: 0 }, uView: { value: 0 }, uSun: { value: new THREE.Vector3(0.45, 0.7, 0.55) }, uSunC: { value: new THREE.Vector3(1, 1, 1) }, uSkyC: { value: new THREE.Vector3(0.2, 0.25, 0.3) }, uFog: { value: new THREE.Color(0) }, uDens: { value: 0 }, uFire: { value: new THREE.Vector4() }, uFireC: { value: new THREE.Vector3(1, 0.44, 0.125) }, uCrowns: { value: null as THREE.Texture | null }, uBlow: { value: 0 } };
  const cards: Card[][] = Array.from({ length: 10 }, () => []), near: Card[] = [], group = new THREE.Group();

  yield;
  // ---- the trees: four rows, closer together and lower at the front, with bushes at their feet ----
  const GREEN = [[0.064, 0.098, 0.014], [0.082, 0.112, 0.016], [0.047, 0.080, 0.014], [0.100, 0.120, 0.017], [0.058, 0.092, 0.024]], TURN = [[0.158, 0.106, 0.015], [0.145, 0.076, 0.014], [0.140, 0.118, 0.016], [0.120, 0.062, 0.015]], DARK = [0.028, 0.048, 0.018];
  const trees: { x: number; z: number; y: number; h: number; a: number; row: number; blobs: Blob[]; crown: Blob }[] = [], mix = (a: number[], b: number[], k: number) => a.map((v, i) => v + (b[i] - v) * k);
  const ROWS = [[1.5, 5.4], [7.2, 5.8], [14, 6.4], [21.5, 7.4]];
  ROWS.forEach(([depth, gap], row) => { for (let a = row * 0.03; a < 2 * Math.PI; ) { const R = edgeAt(a) + depth + g() * 2.6, x = 4 + R * Math.cos(a), z = R * Math.sin(a), low = 0.5 + 0.30 * Math.sin(a * 5 + 2 * Math.sin(a * 3 + 1)) + 0.20 * Math.sin(a * 17 + row), h = (6.4 + 1.5 * row ** 0.7 + 5.2 * low + 2.0 * g()) * (row ? 1 : 0.86); trees.push({ x, z, y: bank(R - edgeAt(a)) - 0.2, h, a, row, blobs: [], crown: [0, 0, 0, 1] }); a += (gap * (0.72 + 0.56 * r())) / R; } });
  const packed = new WeakMap<Blob[], Float64Array>(), pack = (all: Blob[]) => { let f = packed.get(all); if (!f) packed.set(all, (f = Float64Array.from(all.flat()))); return f; }; // the round masses round a tree, one after the other: they are gone through for each of its cards
  const put = (into: Card[], b: Blob, crown: Blob, n: number, size: number, tint: (up: number) => number[], cell: () => number, hood: Blob[], more = 0.4) => { for (let i = 0; i < n; i++) { // cards on the upper and outer shell of a clump
    let nx = g(), ny = g() + 0.25, nz = g(); const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; const f = r(), dim = (0.50 + 0.62 * f) * (0.72 + 0.56 * r()), stray = r() < 0.16 ? 1.32 : 1, q = b[3] * (0.45 + 0.60 * f) * stray * (1 + 0.42 * Math.sin(3.9 * nx + 5 * b[0]) * Math.sin(3.4 * nz + 5 * b[2]) + 0.16 * Math.sin(7.3 * ny + 9 * b[1])), x = b[0] + nx * q, y = b[1] + ny * q * 0.78, z = b[2] + nz * q; // no clump is a ball, and single twigs stand out of it. A leaf faces out of its clump and out of the crown
    let mx = 0.42 * nx + 0.95 * (x - crown[0]) / crown[3], my = 0.42 * ny + 0.95 * (y - crown[1]) / crown[3], mz = 0.42 * nz + 0.95 * (z - crown[2]) / crown[3]; const m = Math.hypot(mx, my, mz) || 1; mx /= m; my /= m; mz /= m; into.push({ x, y, z, s: size * (0.70 + 0.60 * r()) * (stray > 1 ? 0.72 : 1), n: [mx, my, mz], cell: cell(), tint: tint(my).map((c) => c * dim), sun: 1, sky: 1, up: 0, near: pack(hood), more: r() < more, key: 0 }); } };
  for (const t of trees) { // an uneven crown, filled with clumps: most of them on its outside, some that stick out
    const kind = r(), oval = kind > 0.62 && kind < 0.88, w = (0.5 + t.h * (oval ? 0.23 : 0.34)) * (0.88 + 0.32 * r()), n = Math.round((oval ? 20 : 28) * [1, 0.9, 0.7, 0.62][t.row]), foot = t.row ? 0.30 : 0.05 + 0.10 * r(), lean = [g() * 0.5, g() * 0.5], lop = r() * 6.28;
    t.crown = [t.x, t.y + (0.52 + 0.4 * foot) * t.h, t.z, 0.5 * w + 0.27 * t.h];
    for (let i = 0; i < n; i++) { const f = ((i * 0.618) % 1) * 0.94 + 0.06 * r(), up = foot + (0.93 - foot) * f, round = Math.sin(Math.PI * Math.min(1, 0.20 + 0.70 * f)) ** 0.75, a = i * 2.4 + r() * 0.9, off = w * round * (0.50 + 0.55 * Math.sqrt(r())) * (1 + 0.22 * Math.cos(a - lop)); t.blobs.push([t.x + off * Math.cos(a) + lean[0] * f, t.y + up * t.h, t.z + off * Math.sin(a) + lean[1] * f, (0.17 * w + 0.52) * (0.62 + 0.76 * r())]); }
  }
  { const front = trees.filter((t) => !t.row), t = new THREE.DataTexture(crownStrip(front.flatMap((q) => q.blobs), front.map((q) => [q.x, q.z, q.h, q.h * 0.02])), AROUND, HIGH, THREE.RedFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; U.uCrowns.value = t; }
  const grid = new Map<string, typeof trees>(), cellOf = (x: number, z: number) => `${Math.floor(x / 9)} ${Math.floor(z / 9)}`; for (const t of trees) { const k = cellOf(t.x, t.z); if (!grid.has(k)) grid.set(k, []); grid.get(k)!.push(t); }
  const about = (x: number, z: number): Blob[] => { const o: Blob[] = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const t of grid.get(cellOf(x + 9 * i, z + 9 * j)) ?? []) if (Math.hypot(t.x - x, t.z - z) < 8.5) o.push(...t.blobs); return o; };
  const sector = (a: number) => cards[Math.floor((((a / (2 * Math.PI)) % 1) + 1) % 1 * cards.length)];
  yield;
  // (the long loops stand in functions of their own: in a generator the browser does not make a loop fast while it runs)
  const dress = (from: number, to: number) => { for (const t of trees.slice(from, to)) {
    const k = r(), turned = k > 0.91 ? 0.65 + 0.3 * r() : k > 0.70 ? 0.12 + 0.30 * r() : 0.06 * r(), base = k < 0.07 ? DARK : GREEN[Math.floor(r() * GREEN.length)], gold = TURN[Math.floor(r() * TURN.length)], small = r() < 0.4, hood = about(t.x, t.z), bright = 0.82 + 0.36 * r();
    const own = t.blobs.map(() => g() * 0.14), tint = (q: number) => (up: number) => { const v = Math.min(1, Math.max(0, turned + (up * 0.20 + g() * 0.18 + own[q]) * (turned > 0.1 ? 1 : 0.3))); return mix(base, gold, v).map((c) => c * bright * (0.84 + 0.32 * r())); }, per = [13, 12, 9, 9][t.row];
    t.blobs.forEach((b, i) => put(sector(t.a), b, t.crown, t.row > 1 && b[1] - t.y < 0.5 * t.h ? 3 : per, (0.42 * b[3] + 0.36) * (t.row > 1 ? 1.3 : 1), tint(i), () => (small ? 3 + Math.floor(r() * 2) : Math.floor(r() * 4)), hood));
  } };
  for (let i = 0; i < trees.length; i += 60) { dress(i, i + 60); yield; }
  for (let a = 0; a < 2 * Math.PI; ) { // bushes, bracken and brambles
    const R = edgeAt(a) - 0.6 + g() * 2.4, x = 4 + R * Math.cos(a), z = R * Math.sin(a), s = 0.6 + 1.9 * r() ** 1.7, y = bank(R - edgeAt(a)), rust = r() < 0.16, base = rust ? TURN[Math.floor(r() * 4)] : GREEN[Math.floor(r() * 5)], hood = [...about(x, z)], me: Blob = [x, y + s * 0.55, z, s]; hood.push(me);
    put(sector(a), me, me, Math.round(9 + 11 * s), 0.34 + 0.27 * s, () => base.map((c) => c * (0.7 + 0.5 * r())), () => 3 + Math.floor(r() * 2), hood, 0.3); a += (0.8 + 1.0 * r()) / R;
  }

  yield;
  // ---- how much light a card gets ----
  const through = (c: Card, x: number, y: number, z: number, k: number) => { let o = 0; const B = c.near, cx = c.x, cy = c.y, cz = c.z; for (let i = 0; i < B.length; i += 4) { const X = B[i] - cx, Y = B[i + 1] - cy, Z = B[i + 2] - cz, m = X * x + Y * y + Z * z, q = B[i + 3] * B[i + 3] - (X * X + Y * Y + Z * Z - m * m); if (q <= 0) continue; const h = Math.sqrt(q), far = m + h; if (far > 0) o += far - Math.max(0, m - h); } return Math.exp(-o * k); };
  const all = cards.flat(), shine = (from: number, to: number) => { for (const c of all.slice(from, to)) { const a = Math.atan2(c.z, c.x - 4), X = -Math.cos(a) * 0.75, Z = -Math.sin(a) * 0.75; c.sky = 0.5 * through(c, 0, 1, 0, 0.42) + 0.5 * through(c, X, 0.66, Z, 0.42); } };
  for (let i = 0; i < all.length; i += 4000) { shine(i, i + 4000); yield; }

  const mat = new THREE.ShaderMaterial({
    uniforms: U, alphaToCoverage: true,
    vertexShader: /* glsl */ `attribute vec4 aP, aN, aL, aT; uniform float uT, uSway, uGrow, uLamp, uBlow; varying vec4 vUv, vS; varying vec3 vC, vG, vY; varying float vF; ${LIGHT.split('bool sensed')[0]}
      void main(){ // aP: place, size; aN: outward, turn; aL: sun, sky, which spray, phase; aT: colour, stands upright. What is the same all over a spray is worked out here, once for each corner
        float up = aT.w, ph = aL.w * 6.2832, out_ = max(aP.x - uFire.x, 0.0), jet = min(60.0 * uSway, 1.0) * uBlow * smoothstep(1.0, 12.0, out_) * exp(-aP.z * aP.z / (9.0 + 0.09 * out_ * out_)), gust = 0.6 + 0.4 * sin(uT * 0.37 + aP.x * 0.05 + aP.z * 0.04), roll = (1.0 - up) * (aN.w * 3.1416 + uSway * gust * 0.07 * sin(uT * 2.7 + ph) + jet * 0.18 * sin(uT * 9.0 + 1.7 * ph)), c = cos(roll), s = sin(roll);
        vec3 R = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), Up = mix(vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), vec3(0.0, 1.0, 0.0), up); if (up > 0.5) R = normalize(vec3(R.x, 0.0, R.z)) * (aN.w > 0.0 ? 1.0 : -1.0);
        vec2 q = position.xy; vec3 A = R * c + Up * s, B = Up * c - R * s, F = cross(A, B); float size = aP.w * mix(uGrow, 1.0, up); vec3 p = aP.xyz + (A * q.x + B * (q.y + up)) * size;
        float w = uSway * gust * (sin(uT * 1.25 + aP.x * 0.35 + ph * 0.3) + 0.5 * sin(uT * 2.3 + aP.z * 0.6 + ph)); p += vec3(1.0, 0.0, -0.4) * w * mix(0.0045 * aP.y, 0.16 * size * (q.y + 1.0) * 0.5, up); p.x += jet * (0.75 + 0.25 * sin(uT * 3.1 + aP.z * 0.5 + ph * 0.5)) * mix(0.040 * aP.y, 0.5 * size * (q.y + 1.0) * 0.5, up); // where the jet blows into the wood, the crowns lean away from it and the leaves flutter, on a still day too
        float cell = floor(aL.z * 255.0 + 0.5); vUv = vec4((vec2(mod(cell, ${NX}.0), floor(cell / ${NX}.0)) + 0.5 + q * 0.496) / vec2(${NX}.0, ${NY}.0), q); vC = aT.rgb * aT.rgb; vec4 m = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * m;
        float back = max(-dot(normalize(cameraPosition - p), uSun), 0.0); // 1 where the sun stands behind the leaf: a leaf lets about as much light through as it throws back, most of it straight on
        vS = vec4(dot(A, uSun), dot(B, uSun), 0.55 * dot(F, uSun), up); vG = vec3(aL.x * mix(0.30 + 0.70 * smoothstep(-0.75, 0.60, dot(aN.xyz, uSun)), 1.0, up), 0.10 + 0.90 * aL.y, aL.x * (0.34 * back + 1.15 * back * back * back * back * back * back)); vY = vec3(A.y, B.y, mix(aN.y, 1.0, 0.75 * up)); // the sun as a spray sees it; what reaches the spray of sun, sky and light from behind; and which way is up
        float f = m.z * uDens; vF = exp(-f * f); vFire = uFire.w > 0.0 ? fire(p, aN.xyz) : vec3(0.0); if (uLamp > 0.0 && up > 0.5) { vec2 l = p.xz - vec2(8.0, 4.0); vFire += uLamp * vec3(0.30, 0.34, 0.38) * exp(-dot(l, l) / 120.0); } }`.replace('varying float vF;', 'varying float vF; varying vec3 vFire;'),
    fragmentShader: /* glsl */ `uniform sampler2D uLeaf; varying vec4 vUv, vS; varying vec3 vC, vG, vY, vFire; varying float vF; ${LIGHT}
      void main(){ vec4 t = texture2D(uLeaf, vUv.xy, uHard > 0.5 ? 0.0 : -0.6); float a = uHard > 0.5 ? step(0.5, t.a) : clamp((t.a - 0.5) / max(1.7 * fwidth(t.a), 0.02) + 0.5, 0.0, 1.0); /* finer than the size on the screen asks for, with a soft edge: leaves and no flakes */ if (a < 0.04) discard; if (sensed(10.5 + 2.2 * vG.x + 0.8 * t.r)) return;
        vec3 own = vec3(vUv.zw + 0.9 * (vec2(t.g, fract(t.g * 7.3)) - 0.5), 0.55); float nl = (own.x * vS.x + own.y * vS.y + vS.z) * inversesqrt(dot(own, own)), ny = clamp(vY.z + 0.6 * (own.x * vY.x + own.y * vY.y), -1.0, 1.0); // the crown is round, and so is each spray in it: both have a light side and a dark one
        float lit = vG.x * mix(0.16 + 1.10 * smoothstep(-0.45, 0.85, nl), 1.0, vS.w) * (0.42 + 0.95 * t.r) * (0.45 + 0.75 * t.b); vec3 alb = vC * (0.80 + 0.40 * fract(t.g * 3.7)) * mix(vec3(1.0), vec3(1.25, 1.02, 0.7), 0.5 * step(0.86, t.g));
        vec3 c = alb * (uSunC * (lit + vG.z * t.b * vec3(1.5, 1.7, 0.6)) + uSkyC * vG.y * (0.60 + 0.40 * ny) * (0.35 + 0.85 * t.b) + vFire * (0.25 + 0.75 * t.r) * (0.4 + 0.8 * t.b)); ${DULL} gl_FragColor = vec4(mix(uFog, c, vF), a); }`,
  });
  const quad = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], meshes: { m: THREE.Mesh; list: Card[]; main: number; L: THREE.InstancedBufferAttribute }[] = [];
  const mesh = (list: Card[], from: [number, number]) => {
    for (const c of list) c.key = Math.hypot(c.x - from[0], c.z - from[1]) + (c.more ? 1e4 : 0); list.sort((a, b) => a.key - b.key); // the near ones first, so that what they hide is not worked out. The last part of the list is left out at the lower qualities
    const n = list.length, P = new Float32Array(4 * n), N = new Int8Array(4 * n), L = new Uint8Array(4 * n), T = new Uint8Array(4 * n), q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(quad, 3)); q.setIndex([0, 1, 2, 0, 2, 3]);
    list.forEach((c, i) => { P.set([c.x, c.y, c.z, c.s], 4 * i); N.set([...c.n.map((v) => Math.round(127 * v)), Math.round((r() * 2 - 1) * 127)], 4 * i); L.set([255 * c.sun, 255 * c.sky, c.cell, 255 * r()], 4 * i); T.set([...c.tint.map((v) => 255 * Math.sqrt(Math.min(1, v))), 255 * c.up], 4 * i); });
    const aL = new THREE.InstancedBufferAttribute(L, 4, true); q.setAttribute('aP', new THREE.InstancedBufferAttribute(P, 4)); q.setAttribute('aN', new THREE.InstancedBufferAttribute(N, 4, true)); q.setAttribute('aL', aL); q.setAttribute('aT', new THREE.InstancedBufferAttribute(T, 4, true));
    const b = new THREE.Box3(); for (const c of list) b.expandByPoint(new THREE.Vector3(c.x, c.y, c.z)); q.boundingSphere = b.expandByScalar(2).getBoundingSphere(new THREE.Sphere()); q.instanceCount = n; const m = new THREE.Mesh(q, mat); m.renderOrder = 0.5; m.matrixAutoUpdate = false; group.add(m); meshes.push({ m, list, main: list.findIndex((c) => c.more), L: aL }); if (meshes[meshes.length - 1].main < 0) meshes[meshes.length - 1].main = n; return m;
  };
  yield; for (const s of cards) { mesh(s, [4, 0]); yield; }

  // ---- trunks and limbs, the bank, and the dark between the trees, all in one piece ----
  const pos: number[] = [], nor: number[] = [], col: number[] = [], idx: number[] = [], vert = (p: number[], n: number[], c: number[], s: number) => { pos.push(...p); nor.push(...n); col.push(...c, s); return pos.length / 3 - 1; };
  const limb = (a: number[], b: number[], ra: number, rb: number, c: number[], s: number) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), u = new THREE.Vector3(0.3, 0.1, 1).cross(d).normalize(), v = d.clone().cross(u), K = 5, i0 = pos.length / 3; for (let i = 0; i <= K; i++) { const t = (i / K) * 6.2832, n = u.clone().multiplyScalar(Math.cos(t)).addScaledVector(v, Math.sin(t)); vert([a[0] + n.x * ra, a[1] + n.y * ra, a[2] + n.z * ra], n.toArray(), c, s); vert([b[0] + n.x * rb, b[1] + n.y * rb, b[2] + n.z * rb], n.toArray(), c, s); } for (let i = 0; i < K; i++) idx.push(i0 + 2 * i, i0 + 2 * i + 1, i0 + 2 * i + 2, i0 + 2 * i + 1, i0 + 2 * i + 3, i0 + 2 * i + 2); };
  for (const t of trees) if (t.row < 2) { const birch = r() < 0.22, c = birch ? [0.30, 0.29, 0.26] : [0.060, 0.052, 0.040], top = [t.x, t.y + 0.86 * t.h, t.z], th = t.h * (birch ? 0.011 : 0.017), mid = [t.x + 0.3 * g(), t.y + 0.45 * t.h, t.z + 0.3 * g()], s = t.row ? 0.10 : 0.35; limb([t.x, t.y - 0.3, t.z], mid, th * 1.25, th * 0.8, c, s); limb(mid, top, th * 0.8, th * 0.25, c, s); if (!t.row) for (const b of t.blobs.slice(0, 6)) limb([t.x, t.y + (b[1] - t.y) * 0.6, t.z], [t.x + 0.6 * (b[0] - t.x), t.y + 0.85 * (b[1] - t.y), t.z + 0.6 * (b[2] - t.z)], th * 0.45, th * 0.2, c, 0.2); }
  const N = 200, ring = (list: [number, number, number[], number][]) => { const i0 = pos.length / 3, K = list.length; for (let i = 0; i <= N; i++) { const a = (i / N) * 2 * Math.PI, e = edgeAt(a), wob = Math.sin(i * 2.1) + Math.sin(i * 5.7 + 1); for (const [d, y, c, s] of list) vert([4 + (e + d) * Math.cos(a), y + (y > 7 ? 0.5 * wob : 0), (e + d) * Math.sin(a)], [-0.4 * Math.cos(a), 0.9, -0.4 * Math.sin(a)], c, s); } for (let i = 0; i < N; i++) for (let k = 0; k < K - 1; k++) { const q = i0 + i * K + k; idx.push(q, q + 1, q + K, q + 1, q + K + 1, q + K); } };
  const LITTER = [0.052, 0.048, 0.018], BLACK = [0.034, 0.044, 0.016]; ring([[-7, -0.03, [0.060, 0.074, 0.016], 0.9], [-3, 0.0, [0.058, 0.066, 0.016], 0.8], [0, bank(0), LITTER, 0.4], [5, bank(5), BLACK, 0], [9, bank(9), BLACK, 0]]); ring([[8.5, 0, BLACK, 0], [9.5, 6.2, BLACK, 0]]); ring([[17, 2, BLACK, 0], [18, 9.2, BLACK, 0]]);
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); bg.setAttribute('aC', new THREE.Float32BufferAttribute(col, 4)); bg.setIndex(idx);
  const plain = new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, vertexShader: 'attribute vec4 aC; varying vec4 vC; varying vec3 vN, vW; varying float vD; void main(){ vC = aC; vN = normal; vW = position; vec4 m = viewMatrix * vec4(position, 1.0); vD = -m.z; gl_Position = projectionMatrix * m; }',
    fragmentShader: `uniform sampler2D uTile; varying vec4 vC; varying vec3 vN, vW; varying float vD; ${LIGHT} void main(){ if (sensed(9.0 + 2.0 * vC.a)) return; vec3 N = normalize(vN); vec4 t = texture2D(uTile, vW.xz / 3.1 + vW.y * 0.21); float k = 0.45 + 1.1 * t.g; gl_FragColor = vec4(airy(vC.rgb * k * (uSunC * vC.a * smoothstep(-0.2, 1.0, dot(N, uSun)) + uSkyC * (0.30 + 0.5 * vC.a) + fire(vW, N) * (0.25 + 0.75 * step(0.05, vC.a))), vD), 1.0); }` });
  const body = new THREE.Mesh(bg, plain); body.renderOrder = 0.6; body.matrixAutoUpdate = false; group.add(body);

  let tufts: THREE.Mesh | null = null, bushes: THREE.Mesh | null = null, fine = false, cut = false; const known = new THREE.Vector3(); // the sun for which the shade in the crowns was worked out
  return {
    group, u: U, trees: trees.length, cards: all.length, sectors: cards.length,
    /** Tufts of grass at [x, z, height in m, how dry 0–1], and shrubs at [x, z, radius in m]. */
    tufts(list: readonly (readonly number[])[], shrubs: readonly (readonly number[])[]) { for (const [x, z, s] of shrubs) { const me: Blob = [x, 0.5 * s, z, s], base = GREEN[Math.floor(r() * 5)], hood = [me]; for (let i = 0; i < 5; i++) hood.push([x + g() * s * 1.1, (0.5 + 0.5 * r()) * s, z + g() * s * 1.1, s * (0.35 + 0.3 * r())]); for (const b of hood) put(near, b, me, 26, 0.17 + 0.06 * s, () => base.map((c) => c * (0.8 + 0.5 * r())), () => 3 + Math.floor(r() * 2), hood, 0.4); }
      bushes = mesh(near.splice(0), [4, 6]); // apart from the grass, because they can be taken away
      for (const [x, z, h, dry] of list) { const c = mix([0.050, 0.080, 0.011], [0.112, 0.100, 0.032], dry).map((v) => v * (0.8 + 0.4 * r())); near.push({ x, y: -0.012, z, s: h * 0.5, n: [0, 1, 0], cell: 6 + Math.floor(r() * 2), tint: c, sun: 1, sky: 0.9, up: 1, near: NONE, more: r() < 0.5, key: 0 }); } tufts = mesh(near, [4, 6]); },
    /** The light of an hour: which way the sun stands, its colour and that of the sky, the colour and density of the air, and how far the floodlights are on: the tufts near the slabs stand in their light. */
    light(sun: THREE.Vector3, c: readonly number[], sky: readonly number[], fog: THREE.Color, dens: number, lamp = 0) {
      U.uLamp.value = lamp;
      if (sun.distanceTo(known) > 1e-3) for (const q of meshes) { const a = q.L.array as Uint8Array; q.list.forEach((k, i) => { a[4 * i] = 255 * (k.up ? Math.min(1, 1.5 * sun.y) : through(k, sun.x, sun.y, sun.z, 0.70)); }); q.L.needsUpdate = true; }
      known.copy(sun); U.uSun.value.copy(sun); U.uSunC.value.set(c[0], c[1], c[2]); U.uSkyC.value.set(sky[0], sky[1], sky[2]); U.uFog.value.copy(fog); U.uDens.value = dens;
    },
    /** 0 low, 1 medium, 2 high, 3 ultra: how many of the cards are drawn, and whether they move. */
    quality(level: number) { for (const q of meshes) (q.m.geometry as THREE.InstancedBufferGeometry).instanceCount = level > 1 ? q.list.length : q.main; U.uGrow.value = level > 1 ? 1 : 1.22; U.uHard.value = level ? 0 : 1; mat.alphaToCoverage = level > 0; U.uSway.value = level > 0 ? 1 : 0; fine = level > 0; if (tufts) tufts.visible = fine; if (bushes) bushes.visible = fine && !cut; },
    /** The shrubs by the apron are gone while the rockets of the fly-off stand behind them: they hid the names on three of eight. */
    clear(on: boolean) { cut = on; if (bushes) bushes.visible = fine && !cut; },
    /** How strong the wind is that the trees show, 0–1, how hard the jet blows, 0–1 (its blow reaches the trees behind it some seconds later), and what burns: where it is now, its light, cd, and its colour. */
    step(dt: number, sway: number, blow: number, at: THREE.Vector3, light: number, hue: THREE.Color) { U.uT.value = (U.uT.value + dt) % 1000; if (U.uSway.value > 0) U.uSway.value = Math.max(0.02, sway); U.uFire.value.set(at.x, at.y, at.z, light); U.uFireC.value.set(hue.r, hue.g, hue.b); U.uBlow.value += (blow - U.uBlow.value) * (1 - Math.exp(-dt / 1.6)); },
  };
}
