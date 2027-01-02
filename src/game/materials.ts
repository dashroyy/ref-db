// Materials of the motor and the range. Every texture is made in code, so nothing has to be downloaded.
import * as THREE from 'three';
import { closureOf, coneOf, insertOf, metalOf, sealOf, type MotorDesign } from '../lib/game/motor.ts';
import { PAINTS } from '../lib/game/stock.ts';
import { MARKS, routeOf } from '../lib/game/radiate.ts';

/** A repeatable random number generator, so that a texture is the same on every visit. */
export const rng = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** Tileable value noise in several octaves, 0–1. */
export function noise(size: number, cells: number, octaves: number, seed: number, stretch = 1) {
  const out = new Float32Array(size * size), rand = rng(seed);
  const s = (t: number) => t * t * (3 - 2 * t), X0 = new Int32Array(size), X1 = new Int32Array(size), F = new Float64Array(size); // what is the same in every row
  let amp = 1, sum = 0;
  for (let o = 0; o < octaves; o++) {
    const nx = Math.max(1, Math.round((cells << o) / stretch)), ny = cells << o, g = Float32Array.from({ length: nx * ny }, rand);
    for (let x = 0; x < size; x++) { const u = (x / size) * nx, i = Math.floor(u); X0[x] = i % nx; X1[x] = (i + 1) % nx; F[x] = s(u - i); }
    for (let y = 0, k = 0; y < size; y++) {
      const v = (y / size) * ny, j = Math.floor(v), fv = s(v - j), r0 = (j % ny) * nx, r1 = ((j + 1) % ny) * nx;
      for (let x = 0; x < size; x++, k++) { const fu = F[x], a = g[r0 + X0[x]], b = g[r0 + X1[x]], c = g[r1 + X0[x]], d = g[r1 + X1[x]]; out[k] += amp * (a + (b - a) * fu + (c - a) * fv + (a - b - c + d) * fu * fv); }
    }
    sum += amp; amp *= 0.5;
  }
  return out.map((v) => v / sum);
}

/** A texture from a function of the pixel that returns 0–1 values. */
export function texture(size: number, px: (i: number, x: number, y: number) => [number, number, number, number?], srgb = false) {
  const data = new Uint8Array(size * size * 4), byte = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, [r, g, b, a = 1] = px(i, x, y);
    const o = i * 4; data[o] = byte(r); data[o + 1] = byte(g); data[o + 2] = byte(b); data[o + 3] = byte(a);
  }
  const t = new THREE.DataTexture(data, size, size);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** A normal map from a height field. */
export const normalMap = (h: Float32Array, size: number, k: number) => { const e = size - 1; return texture(size, (_, x, y) => { // size: a power of two
  const a = (h[y * size + ((x - 1) & e)] - h[y * size + ((x + 1) & e)]) * k, b = (h[((y - 1) & e) * size + x] - h[((y + 1) & e) * size + x]) * k, l = 0.5 / Math.sqrt(a * a + b * b + 1);
  return [a * l + 0.5, b * l + 0.5, l + 0.5];
}); };

export type Materials = ReturnType<typeof makeMaterials>;

export function makeMaterials() {
  // turned metal: the lines run round the part, so they change along v only. Fine lines, wider bands, and a trace of handling
  const strip = (cells: number, seed: number) => { const r = rng(seed), g = Float32Array.from({ length: cells }, r), s = (t: number) => t * t * (3 - 2 * t); return Float32Array.from({ length: 256 }, (_, y) => { const u = (y / 256) * cells, i = Math.floor(u); return g[i] + (g[(i + 1) % cells] - g[i]) * s(u - i); }); };
  const s1 = strip(128, 1), s2 = strip(44, 4), s3 = strip(9, 6), cut = s1.map((v, i) => 0.5 * v + 0.32 * s2[i] + 0.18 * s3[i]), smudge = noise(256, 4, 4, 2), grit = noise(256, 48, 3, 3);
  const lined = (at: (x: number, y: number) => number) => [texture(256, (i, x, y) => { const v = 0.8 + 0.2 * (cut[at(x, y)] - 0.5) + 0.12 * (smudge[i] - 0.5); return [v, v, v]; }), normalMap(Float32Array.from({ length: 65536 }, (_, i) => cut[at(i % 256, i >> 8)]), 256, 0.8)];
  const [turned, turnedN] = lined((_, y) => y), [drawn, drawnN] = lined((x) => x), // the lines of a die run along the part
     gritN = normalMap(grit, 256, 1.6);
  // the charge: fine, even grains (red), and a soft pattern for the flame on its surface (green)
  const grain = noise(256, 90, 2, 7), soft = noise(256, 6, 4, 8), speck = texture(256, (i) => [0.5 + 1.5 * (grain[i] - 0.5) + 0.25 * (smudge[i] - 0.5), soft[i], 0]);
  // cast concrete, 2.4 m to a tile: pores, stains that ran down, and the faint lines of the boards
  const run = noise(256, 5, 4, 12, 0.3), pore = noise(256, 60, 2, 13), concrete = texture(256, (i, _, y) => { const v = 0.8 + 0.2 * (smudge[i] - 0.5) + 0.26 * (run[i] - 0.5) + 0.1 * (grit[i] - 0.5) - 0.16 * Math.max(0, pore[i] - 0.66) - (y % 32 === 0 ? 0.07 : 0); return [v, v * 0.985, v * 0.955]; }, true); concrete.repeat.set(1 / 2.4, 1 / 2.4);
  // old paint, 1 m to a tile: dull patches, dirt in runs, and chips down to grey primer
  const chip = noise(256, 40, 3, 14), worn = texture(256, (i) => { const c = Math.min(1, Math.max(0, (chip[i] + 0.25 * (smudge[i] - 0.5) - 0.725) * 20)), v = 0.93 + 0.22 * (smudge[i] - 0.5) + 0.22 * (run[i] - 0.5) + 0.08 * (grit[i] - 0.5); return [v * (1 - 0.5 * c), v * (1 - 0.42 * c), v * (1 - 0.1 * c)]; }, true);
  // a wound case: flat bands of tow that cross in a diamond pattern, each with its strands along it
  const band = (x: number, y: number) => { const u = (x + y) / 64, v = (x - y + 256) / 64, over = (Math.floor(u) + Math.floor(v)) % 2, f = over ? u % 1 : v % 1, e = Math.min(f, 1 - f), tow = Math.sin(f * Math.PI * 2 * 6); return { v: (over ? 0.92 : 0.84) * (0.94 + 0.05 * tow) * (0.78 + 0.22 * Math.min(1, e * 14)) + 0.08 * (grit[y * 256 + x] - 0.5), h: 0.6 * Math.min(1, e * 9) + 0.12 * tow }; };
  const winding = texture(256, (_, x, y) => { const { v } = band(x, y); return [v, v, v]; }, true), windingN = normalMap(Float32Array.from({ length: 65536 }, (_, i) => band(i % 256, i >> 8).h), 256, 0.55); for (const t of [winding, windingN]) t.repeat.set(2, 1.1); // the bands lie about 30° from the axis
  // which way the strands of each band run, for the light on them, which is drawn out across a strand: they cross 30° to each side of the axis (u runs round the part and v along it)
  const windingA = texture(256, (_, x, y) => { const u = (x + y) / 64, v = (x - y + 256) / 64, over = (Math.floor(u) + Math.floor(v)) % 2, e = over ? u % 1 : v % 1; return [0.933, over ? 0.75 : 0.25, Math.min(1, Math.min(e, 1 - e) * 12)]; }); windingA.repeat.set(2, 1.1);
  // tape-wrapped phenolic: the plies end at the surface as fine rings round the part, a little uneven, with the threads of the cloth across them
  const plies = strip(96, 21), ply = texture(256, (i, x, y) => { const v = 0.72 + 0.32 * (plies[y] - 0.5) + 0.10 * Math.sin((x / 256) * 6.2832 * 48 + (y >> 2)) * plies[y] + 0.16 * (smudge[i] - 0.5); return [v, v, v]; }, true);
  // carbon-carbon: a coarse woven cloth, one thread over the next, open at the corners, grey where the threads turn to the light
  const cross = (x: number, y: number) => { const a = ((x >> 4) + (y >> 4)) % 2, p = ((a ? x : y) % 16) / 16, q = ((a ? y : x) % 16) / 16, w = Math.sin(Math.PI * p) ** 0.6, long = Math.sin(Math.PI * q); return { v: (a ? 1 : 0.72) * (0.35 + 0.65 * w) * (0.72 + 0.28 * long) * (0.93 + 0.07 * Math.sin(p * 6.2832 * 4)), h: w * (0.55 + 0.45 * long) }; };
  const cloth = texture(128, (_, x, y) => { const { v } = cross(x, y); return [v, v, v]; }, true), clothN = normalMap(Float32Array.from({ length: 16384 }, (_, i) => cross(i % 128, i >> 7).h), 128, 1.1); for (const t of [cloth, clothN]) t.repeat.set(1.5, 1.5);
  // sprayed paint: low, wide waves in the coat, which only the light on it shows; and the skin of a steel that was heated in a furnace: soft clouds
  const peel = noise(256, 34, 2, 19), peelN = normalMap(peel, 256, 1.1), cloud = noise(256, 7, 5, 23), skin = texture(256, (i) => { const v = 0.86 + 0.34 * (cloud[i] - 0.5) + 0.10 * (grit[i] - 0.5); return [v, v, v]; }, true);
  const metal = (color: number, roughness: number, o: THREE.MeshPhysicalMaterialParameters = {}) => new THREE.MeshPhysicalMaterial({
    color, metalness: 1, roughness, roughnessMap: turned, normalMap: turnedN, normalScale: new THREE.Vector2(0.07, 0.07), anisotropy: 0.5, anisotropyRotation: Math.PI / 2, ...o, // the light spreads across the lines, so along the part
  });
  const m = {
    steel: metal(0xb9c2ca, 0.5),
    case: metal(0xb9c2ca, 0.5), // its colour follows the case metal
    alloy: metal(0xd8dde0, 0.42),
    closure: metal(0xd8dde0, 0.42), // closures and plug, in the chosen metal
    wrap: new THREE.MeshStandardMaterial({ color: 0x6b4327, map: ply, metalness: 0, roughness: 0.6 }), // the ablative round the insert
    black: new THREE.MeshPhysicalMaterial({ color: 0x17191c, metalness: 0.85, roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.4 }),
    rubber: new THREE.MeshPhysicalMaterial({ color: 0x15171a, metalness: 0, roughness: 0.86, sheen: 0.5, sheenRoughness: 0.42, sheenColor: new THREE.Color(0.30, 0.31, 0.33), /* soft: it is paler where one looks along it */ normalMap: gritN, normalScale: new THREE.Vector2(0.3, 0.3) }),
    charge: new THREE.MeshStandardMaterial({ color: 0xa8704a, metalness: 0, roughness: 0.82, side: THREE.DoubleSide }), // its grain and its flame: see `burnable`
    burning: new THREE.MeshStandardMaterial({ color: 0x8f5a3a, metalness: 0, roughness: 0.8, emissive: new THREE.Color(1, 0.32, 0.07), emissiveIntensity: 0, side: THREE.DoubleSide }),
    graphite: new THREE.MeshStandardMaterial({ color: 0x3a3d42, metalness: 0.55, roughness: 0.5, normalMap: gritN, normalScale: new THREE.Vector2(0.15, 0.15) }),
    backing: new THREE.MeshStandardMaterial({ color: 0x3a3d42, metalness: 0.55, roughness: 0.5 }), // the graphite behind a tungsten sleeve
    cone: new THREE.MeshStandardMaterial({ color: 0x33302e, map: ply, metalness: 0.15, roughness: 0.55 }),
    grid: new THREE.MeshStandardMaterial({ color: 0x6f7880, metalness: 0.9, roughness: 0.48, normalMap: gritN, normalScale: new THREE.Vector2(0.12, 0.12) }), // the steel that holds propellant that stands free
    sleeve: new THREE.MeshStandardMaterial({ color: 0xa98d5a, map: ply, metalness: 0, roughness: 0.66 }), // the wound sleeve of a charge that lies loose in its case
    filler: new THREE.MeshPhysicalMaterial({ color: 0x5d8092, metalness: 0, roughness: 0.7, sheen: 0.4, sheenRoughness: 0.5, sheenColor: new THREE.Color(0.32, 0.38, 0.42), normalMap: gritN, normalScale: new THREE.Vector2(0.18, 0.18) }), // the soft filler round a potted one
    pin: new THREE.MeshStandardMaterial({ color: 0x9aa3ab, metalness: 1, roughness: 0.52, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), // ground pins of a pinned joint. Their cut faces lie on those of the case, so they are drawn a little in front
    lock: new THREE.MeshPhysicalMaterial({ color: 0xb9863a, metalness: 1, roughness: 0.36, clearcoat: 0.25, clearcoatRoughness: 0.3, normalMap: gritN, normalScale: new THREE.Vector2(0.05, 0.05), polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), // what holds a front lid: the spring ring, its bolts or its pins, and the turns of a thread. Steel with a yellow zinc coat, so that it can be told from the lid and from the case at a glance
    seal: new THREE.MeshStandardMaterial({ color: 0xd8432a, metalness: 0, roughness: 0.45 }),
    paint: new THREE.MeshStandardMaterial({ color: 0xb98a34, map: worn, metalness: 0, roughness: 0.58, normalMap: gritN, normalScale: new THREE.Vector2(0.04, 0.04) }), // the frame of the stand
    concrete: new THREE.MeshStandardMaterial({ color: 0x8b8c8a, map: concrete, roughness: 0.92, normalMap: gritN, normalScale: new THREE.Vector2(0.14, 0.14) }),
  };
  return Object.assign(m, { maps: { winding, windingN, windingA, turned, turnedN, gritN, peelN, ply, cloth, clothN, skin, drawn, drawnN, speck } });
}

/** Time for the surfaces that move on their own, s. The scenes advance it. */
export const clock = { value: 0 };

/** Add to the shader of a lit material. Every patch gets the place and the normal in the axes of the part. */
function patch(m: THREE.MeshStandardMaterial, key: string, uniforms: Record<string, THREE.IUniform>, head: string, body: string, after = '', vertex = ['', ''], first = '') {
  const was = m.onBeforeCompile, old = Object.hasOwn(m, 'customProgramCacheKey') ? m.customProgramCacheKey() : '';
  m.onBeforeCompile = (s, r) => {
    was.call(m, s, r); Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vObj, vObjN; ${vertex[0]}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvObj = position; vObjN = normal; ${vertex[1]}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vObj, vObjN; ${head}`).replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>\n${first}`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${body}`).replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n${after}`);
  };
  m.customProgramCacheKey = () => `${old}|${key}`; m.needsUpdate = true;
}

// A cut face is the only surface of a revolved part whose normal points round the axis, so the shader can find it by itself.
// It gets the section colour of its material and ruled lines, as in a drawing: fine, and never closer than some 8 pixels.
const SECTION = /* glsl */ `uniform vec3 uCut; uniform vec4 uHatch; uniform float uLit;
float ruled(float q, float w, float gap){ float l = max(0.0, log2(8.0 * w / gap)), s = gap * exp2(floor(l)); vec2 k = s * vec2(1.0, 2.0), d = 1.0 - smoothstep(0.35, 1.2, abs(fract(q / k - 0.5) - 0.5) * k / w); return max(d.y, d.x * (1.0 - fract(l))); }`;
const FACE = /* glsl */ `float rO = length(vObj.yz); bool cutF = abs(dot(vObjN.yz, vec2(-vObj.z, vObj.y))) > 0.7 * rO;
  { vec2 hq = vec2(rO + vObj.x * uHatch.x, rO - vObj.x * uHatch.x), hw = max(sqrt(dFdx(hq) * dFdx(hq) + dFdy(hq) * dFdy(hq)), 1e-7);
    if (cutF) { float h = max(ruled(hq.x, hw.x, uHatch.y), uHatch.z * ruled(hq.y, hw.y, uHatch.y)); diffuseColor.rgb = uCut * (1.0 + (uHatch.w - 1.0) * h); roughnessFactor = 0.9; metalnessFactor = 0.0; normal = nonPerturbedNormal; totalEmissiveRadiance += diffuseColor.rgb * uLit; } }`;
const PLAIN = /* glsl */ `if (!cutF) totalEmissiveRadiance *= 0.45 + 1.1 * (1.0 - abs(dot(normal, normalize(vViewPosition)))); // a hot wall is brighter towards its edge, which shows its form
  if (cutF) { material.specularColor *= 0.4;
  #ifdef USE_CLEARCOAT
    material.clearcoat = 0.0;
  #endif
  #ifdef USE_ANISOTROPY
    material.anisotropy = 0.0; material.alphaT = pow2(material.roughness); material.anisotropyB = normalize(cross(normal, vec3(0.31, 0.71, 0.63))); material.anisotropyT = cross(material.anisotropyB, normal); // the texture gives no direction here, and a length of zero would make the picture burst
  #endif
  }`;
// The weld of a rolled case: a low bead with ripples, and the colours that the heat leaves beside it on steel and titanium.
// It lies where the UV lamp looks for the flaw (views.ts).
const SEAM = /* glsl */ `{ float k = uSeam.z * 10.0, s = (atan(vObj.z, vObj.y) - 0.98) * rO / k, a = abs(s), on = step(0.1, uSeam.w) * step(uSeam.z - 0.0004 * k, rO) * smoothstep(uSeam.x, uSeam.x + 0.01 * k, vObj.x) * smoothstep(uSeam.y, uSeam.y - 0.01 * k, vObj.x);
    if (on > 0.0 && a < 0.03 && !cutF) { float bead = smoothstep(0.0036, 0.0026, a) * on, rip = sin(vObj.x / k * 2100.0 + a * a * 5.0e5), far = smoothstep(4.0, 1.0, fwidth(vObj.x / k * 2100.0));
      diffuseColor.rgb *= mix(vec3(1.0), mix(mix(vec3(0.94, 0.80, 0.58), vec3(0.62, 0.66, 0.86), smoothstep(0.004, 0.009, a)), vec3(1.0), smoothstep(0.009, 0.015, a)), 0.75 * on * step(0.6, uSeam.w) * (1.0 - bead));
      normal = normalize(normal + normalize(vRound) * bead * (s / 0.0032) * 0.55 + normalize(vAlong) * bead * rip * 0.22 * far); roughnessFactor = mix(roughnessFactor, 0.42, bead); }
    if (uSeam.w < 0.0 && !cutF) { // no seam: the marks of the route. Rollers leave a screw line of shallow bands, and a turning tool fine rings
      float tube = step(uSeam.z - 0.0004 * k, rO) * smoothstep(uSeam.x, uSeam.x + 0.01 * k, vObj.x) * smoothstep(uSeam.y, uSeam.y - 0.01 * k, vObj.x), roll = step(uSeam.w, -1.5) < 0.5 ? 1.0 : 0.0, q = vObj.x / k * mix(520.0, 125.0, roll) + roll * atan(vObj.z, vObj.y) / 6.2832, w = fwidth(vObj.x / k * mix(520.0, 125.0, roll)), near = tube * smoothstep(0.55, 0.15, w), u = fract(q);
      normal = normalize(normal + normalize(vAlong) * near * mix(0.10, 0.16, roll) * (roll > 0.5 ? sin(6.2832 * u) + 0.35 * sin(12.566 * u) : sin(6.2832 * u))); diffuseColor.rgb *= 1.0 - near * mix(0.05, 0.13, roll) * smoothstep(0.80, 0.97, u); roughnessFactor *= 1.0 - 0.15 * near * roll; } }`;

// The way round a turned part, for its lines and for the light that they stretch. three.js takes it from the change of the texture over a triangle, and then each triangle shines on its own
const ROUND = /* glsl */ `#if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY )
    { vec3 way = vRound - normal * dot(vRound, normal); float l = length(way); if (l > 1e-4) { tbn[0] = way / l; tbn[1] = cross(tbn[0], normal); }
    #ifdef USE_CLEARCOAT_NORMALMAP
      tbn2 = tbn;
    #endif
    }
  #endif`;
// The broken edge of a turned part: some 0.8 mm where the surface turns halfway to its neighbour, so that it catches light from elsewhere. From afar it is wider than a pixel, so that it does not break into dots, and weaker.
const BREAK = /* glsl */ `{ vec3 px = -dFdx(vViewPosition), py = -dFdy(vViewPosition); bool one = vEdge.x > vEdge.y; float e = max(vEdge.x, vEdge.y); vec4 g = vec4(dFdx(vEdge), dFdy(vEdge)); vec2 to = one ? g.xz : g.yw;
    if (e > 0.99) { vec3 r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1), foot = length(to), w = clamp(1.8 * foot, 0.0008, 0.005); vec3 out_ = (to.x * r1 + to.y * r2) / (abs(det) > 1e-14 ? det : 1e-14); // foot: metres from pixel to pixel. out_: towards the corner
      normal = normalize(normal + out_ / max(length(out_), 1.0) * smoothstep(1.0, 0.3, (1.0 - e) / w) * mix(1.0, 0.3, smoothstep(0.0004, 0.0028, foot))); } }`;

type Face = { uCut: { value: THREE.Color }; uHatch: { value: THREE.Vector4 }; uLit: { value: number }; uSeam?: { value: THREE.Vector4 } };
const FACES = new WeakMap<THREE.Material, Face>();
/** Where the seam of a case lies: from x, to x, radius (m), and how it looks (see SEAM). The machine hall moves its end with the torch (hall/work.ts). */
export const seamOf = (m: THREE.Material) => FACES.get(m)?.uSeam;
/** The colour of a cut face as the page writes it, for a key beside the picture. */
export const cutTone = (m: THREE.Material) => `#${(FACES.get(m)?.uCut.value ?? new THREE.Color(0.5, 0.5, 0.5)).getHexString()}`;
/** Section colours for the cut faces of a set of materials. `lit` is the share of its colour that a face shows without light, so that a section can always be read. */
export function faces(M: Materials, lit: number) {
  const WAY = 'vRound = normalMatrix * vec3(0.0, -position.z, position.y);', metal = [1, 0.0032, 0, 0.72], back = [-1, 0.0032, 0, 0.72], rubber = [1, 0.0026, 1, 1.75], ply = [0, 0.0022, 0, 0.72];
  for (const [m, h] of [[M.case, metal], [M.closure, back], [M.rubber, rubber], [M.wrap, ply], [M.graphite, back], [M.backing, metal], [M.cone, ply], [M.seal, metal], [M.pin, back], [M.lock, metal], [M.grid, metal], [M.sleeve, ply], [M.filler, back]] as const) {
    const u: Face = { uCut: { value: new THREE.Color(1, 1, 1) }, uHatch: { value: new THREE.Vector4(...(h as [number, number, number, number])) }, uLit: { value: lit } }; FACES.set(m, u);
    if (m === M.case) { u.uSeam = { value: new THREE.Vector4() }; patch(m, 'seam', u, `${SECTION} uniform vec4 uSeam; varying vec3 vRound, vAlong; varying vec2 vEdge;`, `${BREAK}\n${FACE}\n${SEAM}`, PLAIN, ['attribute vec2 aEdge; varying vec2 vEdge; varying vec3 vRound, vAlong;', `vEdge = aEdge; ${WAY} vAlong = normalMatrix * vec3(1.0, 0.0, 0.0);`], ROUND); }
    else if (m === M.closure) patch(m, 'edge', u, `${SECTION} varying vec3 vRound; varying vec2 vEdge;`, `${BREAK}\n${FACE}`, PLAIN, ['attribute vec2 aEdge; varying vec2 vEdge; varying vec3 vRound;', `vEdge = aEdge; ${WAY}`], ROUND);
    else patch(m, 'face', u, SECTION, FACE, PLAIN);
  }
}

/** GLSL: the web, m, that burns before the flame comes to a place on a cut face (x, radius): a table with one block for each of the two faces, read between its points. */
const AHEAD = /* glsl */ ` uniform sampler2D uAhead; uniform vec3 uGrid;
  float ahead(vec2 p){ ivec2 n = textureSize(uAhead, 0); int h = n.y / 2; vec2 q = clamp(vec2((p.x - uGrid.x) / uGrid.y, p.y / uGrid.z), 0.0, 1.0) * vec2(float(n.x - 1), float(h - 1)); ivec2 i = min(ivec2(q), ivec2(n.x - 2, h - 2)); vec2 f = q - vec2(i); i.y += vFront.z > 0.5 ? h : 0;
    return mix(mix(texelFetch(uAhead, i, 0).r, texelFetch(uAhead, i + ivec2(1, 0), 0).r, f.x), mix(texelFetch(uAhead, i + ivec2(0, 1), 0).r, texelFetch(uAhead, i + ivec2(1, 1), 0).r, f.x), f.y); }`;
/** A burning piece of the charge that a burst has thrown out: a dark crust with bright gaps, and not one even light that has no form. For a material of its own. */
export function lump(m: THREE.MeshStandardMaterial) {
  patch(m, 'lump', { uClock: clock }, 'uniform float uClock;', /* glsl */ `{ vec3 q = vObj * 105.0; float w = sin(q.x + 2.1 * sin(q.y * 0.7 + 1.0)) * sin(q.y * 1.1 + 1.9 * sin(q.z * 0.8)) + 0.7 * sin(q.z * 1.7 + 2.3 * sin(q.x * 0.9)) * sin(q.x * 1.3 + q.y + 0.6), fine = sin(q.x * 4.3 + 3.0 * w) * sin(q.y * 4.9 - 2.0 * w) * sin(q.z * 4.1 + 1.7), gap = smoothstep(-0.85, 0.95, w + 0.45 * fine + 0.10 * sin(9.0 * uClock + 3.0 * q.x));
    diffuseColor.rgb *= mix(0.05, 0.35, gap); totalEmissiveRadiance *= mix(vec3(0.022, 0.012, 0.008), vec3(1.5, 1.7, 1.9), gap * gap * gap) * (0.55 + 0.45 * abs(dot(normal, normalize(vViewPosition)))); }`); return m;
}
/** The charge: fine grain that stays in place as the surface moves back, with no texture coordinates, and the fire. On the
 * `front` (the burning surface) flames lie over it. On the body the front is a thin bright line, at the distance `aFront` (m).
 * `way`: the flames of a round body that stands free change round it too, and start somewhere else on each: a shift along the axis (m), and a direction across it. */
export function burnable(m: THREE.MeshStandardMaterial, M: Materials, front: boolean, ahead?: { map: THREE.DataTexture; x: number; length: number; r: number }, way = new THREE.Vector3()) {
  const fire = { value: 0 }, u = { uSpeck: { value: M.maps.speck }, uClock: clock, uFire: fire, uWay: { value: way }, ...(ahead ? { uAhead: { value: ahead.map }, uGrid: { value: new THREE.Vector3(ahead.x, ahead.length, ahead.r) } } : {}) };
  const head = 'uniform sampler2D uSpeck; uniform float uClock, uFire; uniform vec3 uWay;';
  if (front) patch(m, 'front', u, head, /* glsl */ `vec2 w2 = vObjN.yz * vObjN.yz; bool endF = abs(vObjN.x) > 0.6; float gr = endF ? texture2D(uSpeck, vObj.yz * 9.0).r : (texture2D(uSpeck, vObj.xz * 9.0).r * w2.x + texture2D(uSpeck, vObj.xy * 9.0).r * w2.y) / max(w2.x + w2.y, 1e-4);
    diffuseColor.rgb *= (0.62 + 0.42 * gr) * (1.0 - 0.75 * uFire);
    if (uFire > 0.001) { float s = (endF ? vObj.y : vObj.y * vObjN.z - vObj.z * vObjN.y) + dot(vObj.yz, uWay.yz), x = (endF ? vObj.z : vObj.x) + uWay.x, sw = s + 0.0011 * sin(x * 21.0 - uClock * 3.0 + 40.0 * s) + 0.0016 * sin(x * 8.3 + 17.0 * s); // the gas is drawn out along the port in streaks that run to the nozzle, and wave a little. A burning end has none: there it leaves the surface
      vec4 k = endF ? vec4(5.0, 8.0, 13.0, 19.0) : vec4(1.15, 13.0, 2.7, 33.0); float a = texture2D(uSpeck, vec2(x * k.x - uClock * 1.5, sw * k.y)).g, b = texture2D(uSpeck, vec2(x * k.z - uClock * 3.4, sw * k.w + 0.4)).g, n = smoothstep(0.28, 0.72, 0.5 * a + 0.5 * b), g = 1.0 - abs(dot(normal, normalize(vViewPosition))), form = 0.72 + 0.5 * dot(vObjN, vec3(0.0, 0.5, 0.85));
      totalEmissiveRadiance = uFire * form * (vec3(1.0, 0.19, 0.018) * (0.40 + 0.34 * n + 0.9 * g * g) + vec3(1.0, 0.44, 0.09) * 0.95 * n * n * n * (0.45 + g)); } else totalEmissiveRadiance = vec3(0.0);`);
  else patch(m, ahead ? 'grain3' : 'grain', u, `${head} varying vec3 vFront;${ahead ? AHEAD : ''}`, /* glsl */ `float rO = length(vObj.yz); bool cutF = abs(dot(vObjN.yz, vec2(-vObj.z, vObj.y))) > 0.7 * rO; vec2 q = cutF ? vec2(vObj.x, rO) : abs(vObjN.x) > 0.6 ? vObj.yz : vec2(vObj.x, atan(vObj.z, vObj.y) * rO);
    diffuseColor.rgb *= 0.72 + 0.56 * texture2D(uSpeck, q * 9.0).r;
    { float d = ${ahead ? 'max(0.0, vFront.x < 0.0 ? ahead(vec2(vObj.x, rO)) - vFront.y : vFront.x)' : 'max(0.0, min(vFront.x, min(vFront.y, vFront.z)))'}, px = fwidth(d); if (uFire > 0.001) { float n = texture2D(uSpeck, vec2(q.x * 3.0 - uClock * 1.3, q.y * 3.0 + uClock * 0.21)).g, w = clamp(1.1 * px, 0.0009, 0.003), l = d / w;
      diffuseColor.rgb *= 1.0 - 0.45 * uFire * exp(-d / 0.0035); totalEmissiveRadiance += uFire * (vec3(6.5, 3.1, 0.95) * exp(-l * l) * (0.55 + 0.9 * n) * min(1.0, 0.003 / max(px, 1e-5)) + vec3(1.0, 0.24, 0.035) * 0.5 * exp(-d / 0.0065) * (0.4 + 1.2 * n)); } }`, '', ['attribute vec3 aFront; varying vec3 vFront;', 'vFront = aFront;']);
  return { m, fire, dispose: () => ahead?.map.dispose() };
}

export const CHARGE: Record<string, number> = { a: 0xa8704a, b: 0x93897f, c: 0xcbb083, d: 0x8a573d, e: 0x6d4a40, f: 0xd6c39a, g: 0x7d7672, h: 0xddd2b4, i: 0xb98d5e, j: 0x9c6350, k: 0xc7a56a, l: 0x98795f };
/** The materials of a motor, as copies: the studio and the range can show different ones, and each takes the shadows of its own scene (shade.ts). */
export function ownMaterials(M: Materials): Materials {
  M = { ...M, grid: M.grid.clone(), sleeve: M.sleeve.clone(), filler: M.filler.clone() };
  return { ...M, steel: M.steel.clone(), black: M.black.clone(), case: M.case.clone(), closure: M.closure.clone(), wrap: M.wrap.clone(), graphite: M.graphite.clone(), cone: M.cone.clone(), charge: M.charge.clone(), burning: M.burning.clone(), seal: M.seal.clone(), rubber: M.rubber.clone(), backing: M.backing.clone(), pin: M.pin.clone(), lock: M.lock.clone() };
}
/** How each metal looks as it comes from the shop, so that it can be told at a glance: `rough`; `tint` on its own colour; `pull`: how far the lines of the tool stretch the light; `along`: lines of a die along
 * the part instead of the rings of a lathe; `skin`: the clouded skin of the furnace. Drawn from how such parts usually look: maraging steel is brown and purple from its ageing, 4130 dark from the furnace,
 * 2219 has the pale gold of a conversion coat, 6061 comes drawn through a die, aged titanium is etched dull, stainless 17-4PH is the brightest, and magnesium has the brown of a chromate dip. */
const FINISH: Record<string, { rough: number; tint?: readonly [number, number, number]; pull?: number; along?: boolean; skin?: boolean }> = {
  d6ac: { rough: 0.44, tint: [0.90, 0.97, 1.08] }, maraging: { rough: 0.50, tint: [1.06, 0.80, 0.70], skin: true }, s4130: { rough: 0.64, tint: [0.56, 0.60, 0.68], pull: 0.25, skin: true }, cdv: { rough: 0.30, tint: [0.76, 0.77, 0.78], pull: 0.7 },
  titanium: { rough: 0.50, tint: [1.02, 0.95, 0.86] }, tista: { rough: 0.72, tint: [0.98, 0.90, 0.84], pull: 0.15 }, aluminium: { rough: 0.36, pull: 0.65 }, al6061: { rough: 0.50, tint: [0.88, 0.88, 0.90], along: true, pull: 0.42 }, al2219: { rough: 0.46, tint: [1.12, 0.96, 0.58] }, inconel: { rough: 0.40, tint: [0.84, 0.90, 0.82] },
  s300m: { rough: 0.40, tint: [0.74, 0.77, 0.82], pull: 0.6 }, hp9430: { rough: 0.48, tint: [0.98, 0.94, 0.86] }, ph174: { rough: 0.27, tint: [1.04, 1.04, 1.02], pull: 0.7 }, al7068: { rough: 0.40, tint: [0.92, 0.95, 1.02], pull: 0.65 }, alli: { rough: 0.44, tint: [0.97, 1.0, 0.95] }, mg: { rough: 0.62, tint: [0.62, 0.54, 0.40], pull: 0.3 }, al6082: { rough: 0.42, tint: [0.94, 0.95, 0.96] },
};
/** The finish of each closure, by the names above. The cases that are wound from carbon look alike. */
const ENDS: Record<string, string> = { al: 'aluminium', al7068: 'al7068', al6082: 'al6082', mg: 'mg', ti: 'titanium', steel: 'cdv', d6ac: 'd6ac' }, CARBON = ['carbon', 't800', 'bmi'];
/** Give the materials the look of the chosen ones. */
export function dress(M: Materials, d: MotorDesign) {
  const { winding, windingN, windingA, turned, turnedN, gritN, peelN, ply, cloth, clothN, skin, drawn, drawnN } = M.maps, set = (m: THREE.MeshStandardMaterial, o: THREE.MeshPhysicalMaterialParameters) => { m.setValues(o); m.needsUpdate = true; }, bump = (k: number) => new THREE.Vector2(k, k);
  const none = { map: null, roughnessMap: null, clearcoatNormalMap: null, anisotropyMap: null }, metal = (id: string, color: number, own: boolean): THREE.MeshPhysicalMaterialParameters => { const f = FINISH[id] ?? FINISH.d6ac, c = new THREE.Color(color).multiplyScalar(0.72); if (f.tint) c.multiply(new THREE.Color(...f.tint)); return { ...none, color: c, metalness: 1, roughness: f.rough, map: own && f.skin ? skin : null, roughnessMap: f.along ? drawn : turned, normalMap: f.along ? drawnN : turnedN, normalScale: bump(0.07), clearcoat: 0, anisotropy: f.pull ?? 0.5, anisotropyRotation: f.along ? 0 : Math.PI / 2 }; };
  const c = metalOf(d), isWound = c.look === 'wound', left = MARKS[routeOf(d)]; set(M.case, isWound ? { ...none, color: c.color, metalness: CARBON.includes(d.caseMat!) ? 0.3 : 0, roughness: CARBON.includes(d.caseMat!) ? 0.46 : 0.5, map: winding, normalMap: windingN, normalScale: bump(0.4), clearcoat: 0.85, clearcoatRoughness: 0.12, clearcoatNormalMap: peelN, clearcoatNormalScale: bump(0.05), anisotropy: 0.6, anisotropyRotation: 0, anisotropyMap: windingA }  : metal(d.caseMat ?? 'd6ac', c.color, true)); if (!isWound) { const m = M.case as THREE.MeshPhysicalMaterial; m.roughness = Math.min(0.9, Math.max(0.2, m.roughness + left.rough)); if (left.rough > 0.1) set(m, { normalMap: gritN, normalScale: bump(0.32), anisotropy: 0.05 }); } /* a printed skin is as dull as the powder that it was made from, and shows no lines of a tool (radiate.ts has the same for the infrared camera) */
  if (d.paint && PAINTS[d.paint]) set(M.case, { ...none, color: PAINTS[d.paint].color, metalness: 0, roughness: 0.5, normalMap: isWound ? windingN : null, normalScale: bump(0.3), clearcoat: 0.75, clearcoatRoughness: 0.16, clearcoatNormalMap: peelN, clearcoatNormalScale: bump(0.09), anisotropy: 0 });
  set(M.closure, metal(ENDS[d.closureMat ?? 'al'] ?? 'aluminium', closureOf(d).color, false)); M.seal.color.set(sealOf(d).color);
  const i = insertOf(d), n = coneOf(d), wrapped = (m: THREE.MeshStandardMaterial, k: { look?: string; color: number }, cc: boolean, metalness = 0) => set(m, cc ? { color: new THREE.Color(k.color).multiplyScalar(1.5), map: cloth, normalMap: clothN, normalScale: bump(0.7), metalness: 0.45, roughness: 0.5 } : { color: k.color, map: ply, normalMap: null, metalness, roughness: 0.62 });
  const solid = (k: { color: number }) => ({ color: k.color, map: null, metalness: 0.2, roughness: 0.78, normalMap: gritN, normalScale: bump(0.3) });
  if (d.insert === 'moulded') set(M.graphite, { ...solid(i), metalness: 0 }); else if (i.look === 'weave') wrapped(M.graphite, i, d.insert === 'cc'); else set(M.graphite, i.look === 'metal' ? { color: i.color, map: null, metalness: 0.95, roughness: 0.34, normalMap: gritN, normalScale: bump(0.08) } : d.insert === 'pyro' ? { color: 0x3a3e46, map: null, metalness: 0.6, roughness: 0.32, normalMap: gritN, normalScale: bump(0.04) } : d.insert === 'fine' ? { color: 0x2c2f35, map: null, metalness: 0.35, roughness: 0.52, normalMap: gritN, normalScale: bump(0.06) } : solid(i)); // graphite is dull, the fine-grained one takes a soft shine, and the pyrolytic one looks like dark metal. What is moulded has no layers
  if (n.look === 'graphite') set(M.cone, solid(n)); else wrapped(M.cone, n, d.coneMat === 'cc', 0.05); M.wrap.color.set((d.coneMat ?? 'cphen') === 'cphen' ? 0x6b4327 : n.color);
  const p = CHARGE[d.propellant ?? 'a'] ?? CHARGE.a; M.charge.color.set(p); M.burning.color.set(p).multiplyScalar(0.8);
  M.rubber.color.set({ cork: 0x6e4f33, cotton: 0x5a3a22 }[d.insul!] ?? 0x15171a); // the others are filled rubber, and black
  FACES.get(M.grid)?.uCut.value.set(0x7f8a94); FACES.get(M.sleeve)?.uCut.value.set(0xc9b27a); FACES.get(M.filler)?.uCut.value.set(0x8fb3c4);
  // section colours: near the colour of the material, but never so dark that two neighbours run together
  const face = (m: THREE.Material, color: number) => { const u = FACES.get(m); if (u) u.uCut.value.set(color); return u; }, k = d.caseOd / 200, L = d.grainLength / 2, seam = face(M.case, isWound ? { aramid: 0xa88a3f, glass: 0x8b9a80 }[d.caseMat!] ?? 0x5d6a72 : SHELL[d.caseMat ?? 'd6ac'] ?? 0x7f98ab)?.uSeam;
  if (seam) seam.value.set((-L - 10 * k) / 1000, (L + 2 * k) / 1000, d.caseOd / 2000, isWound || d.paint && d.paint !== 'bare' ? 0 : d.make?.route === 'flow' ? -1 : d.make?.route === 'bar' || d.make?.route === 'lpbf' || d.make?.route === 'waam' ? -2 /* layers, and a deposit that is turned, look like the rings of a tool */ : !d.make && d.jointEff >= 1 ? 0 : c.heat.rho < 3500 ? 0.4 : 1); // -1 and -2: no seam, but the marks of the rollers or of the tool
  if (isWound) FACES.get(M.case)?.uHatch.value.set(0, 0.0016, 0, 0.7); else FACES.get(M.case)?.uHatch.value.set(1, 0.0032, 0, 0.72);
  face(M.closure, { ti: 0xa39482, steel: 0x8c9aa3, d6ac: 0x82969f, mg: 0xb4ab94 }[d.closureMat ?? 'al'] ?? 0xa9b8ae); face(M.rubber, RUBBER[d.insul ?? 'epdm'] ?? 0x2f3b45); face(M.wrap, (d.coneMat ?? 'cphen') === 'cphen' ? 0x9a6236 : n.color); face(M.seal, sealOf(d).color); face(M.pin, 0x7d8c99); face(M.lock, 0xd18a2c);
  face(M.backing, 0x59626e); face(M.graphite, { cc: 0x5a5560, fine: 0x4b545f, pyro: 0x515b6b, tungsten: 0x8f97a6, wcu: 0xa98f7c, moly: 0x969cab, cphen: 0x6b5140, moulded: 0xb89a6a }[d.insert ?? 'graphite'] ?? 0x59626e); face(M.cone, { ldphen: 0x77604f, sphen: 0xb89a6a, gphen: 0x978a55, cc: 0x5a5560, cotton: 0xa5713f, block: 0x59626e }[d.coneMat ?? 'cphen'] ?? 0x6b5140);
}
const SHELL: Record<string, number> = { d6ac: 0x7f98ab, maraging: 0x7d8fa8, s4130: 0x8496a0, cdv: 0x78909c, titanium: 0xa5937f, tista: 0xaa9088, aluminium: 0xabb9bd, al6061: 0xb0bbb6, al2219: 0xa3b0b2, inconel: 0xa8977c, s300m: 0x76858f, hp9430: 0x8a9698, ph174: 0x9aa9b2, al7068: 0xa6b6bf, alli: 0xa8b8ac, mg: 0xb4ab94 }, RUBBER: Record<string, number> = { epdm: 0x2f3b45, epdmc: 0x2b3036, nbr: 0x3c3f3a, silicone: 0x6b4a42, cork: 0x7d7250, cotton: 0x5a332c };
