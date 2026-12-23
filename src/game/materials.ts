// Materials of the motor and the range. Every texture is made in code, so nothing has to be downloaded.
import * as THREE from 'three';

/** A repeatable random number generator, so that a texture is the same on every visit. */
export const rng = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** Tileable value noise in several octaves, 0–1. */
export function noise(size: number, cells: number, octaves: number, seed: number, stretch = 1) {
  const out = new Float32Array(size * size), rand = rng(seed);
  let amp = 1, sum = 0;
  for (let o = 0; o < octaves; o++) {
    const nx = Math.max(1, Math.round((cells << o) / stretch)), ny = cells << o, g = Float32Array.from({ length: nx * ny }, rand);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const u = (x / size) * nx, v = (y / size) * ny, i = Math.floor(u), j = Math.floor(v), s = (t: number) => t * t * (3 - 2 * t), fu = s(u - i), fv = s(v - j);
      const a = g[(j % ny) * nx + (i % nx)], b = g[(j % ny) * nx + ((i + 1) % nx)], c = g[((j + 1) % ny) * nx + (i % nx)], d = g[((j + 1) % ny) * nx + ((i + 1) % nx)];
      out[y * size + x] += amp * (a + (b - a) * fu + (c - a) * fv + (a - b - c + d) * fu * fv);
    }
    sum += amp; amp *= 0.5;
  }
  return out.map((v) => v / sum);
}

/** A texture from a function of the pixel that returns 0–1 values. */
export function texture(size: number, px: (i: number, x: number, y: number) => [number, number, number, number?], srgb = false) {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, [r, g, b, a = 1] = px(i, x, y);
    data.set([r, g, b, a].map((v) => Math.max(0, Math.min(255, Math.round(v * 255)))), i * 4);
  }
  const t = new THREE.DataTexture(data, size, size);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** A normal map from a height field. */
export const normalMap = (h: Float32Array, size: number, k: number) => texture(size, (_, x, y) => {
  const at = (i: number, j: number) => h[((j + size) % size) * size + ((i + size) % size)];
  const v = new THREE.Vector3((at(x - 1, y) - at(x + 1, y)) * k, (at(x, y - 1) - at(x, y + 1)) * k, 1).normalize();
  return [v.x / 2 + 0.5, v.y / 2 + 0.5, v.z / 2 + 0.5];
});

export type Materials = ReturnType<typeof makeMaterials>;

export function makeMaterials() {
  // turned metal: fine lines that run round the part (u), with slow variation along it
  const lines = noise(256, 64, 2, 1, 40), smudge = noise(256, 4, 4, 2), grit = noise(256, 48, 3, 3);
  const turned = texture(256, (i) => { const v = 0.55 + 0.35 * (lines[i] - 0.5) + 0.5 * (smudge[i] - 0.5); return [v, v, v]; });
  const turnedN = normalMap(lines, 256, 0.35), gritN = normalMap(grit, 256, 1.6);
  const speck = texture(256, (i) => { const v = 0.74 + 0.5 * (grit[i] - 0.5) + 0.22 * (smudge[i] - 0.5); return [v, v * 0.98, v * 0.95]; }, true);
  const weave = texture(128, (_, x, y) => { const a = ((x >> 3) + (y >> 3)) % 2, s = Math.abs(((a ? x : y) % 8) - 3.5) / 3.5, v = (a ? 0.82 : 0.6) - 0.22 * s * s; return [v, v, v]; }, true);
  const metal = (color: number, roughness: number, o: THREE.MeshPhysicalMaterialParameters = {}) => new THREE.MeshPhysicalMaterial({
    color, metalness: 1, roughness, roughnessMap: turned, normalMap: turnedN, normalScale: new THREE.Vector2(0.35, 0.35), anisotropy: 0.55, ...o,
  });
  const m = {
    steel: metal(0xb9c2ca, 0.5),
    case: metal(0xb9c2ca, 0.5), // its colour follows the case metal
    alloy: metal(0xd8dde0, 0.42),
    black: new THREE.MeshPhysicalMaterial({ color: 0x17191c, metalness: 0.85, roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.4 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x15171a, metalness: 0, roughness: 0.82, normalMap: gritN, normalScale: new THREE.Vector2(0.3, 0.3) }),
    charge: new THREE.MeshStandardMaterial({ color: 0xa8704a, map: speck, metalness: 0, roughness: 0.78, normalMap: gritN, normalScale: new THREE.Vector2(0.5, 0.5), side: THREE.DoubleSide }),
    burning: new THREE.MeshStandardMaterial({ color: 0x8f5a3a, metalness: 0, roughness: 0.8, emissive: new THREE.Color(1, 0.32, 0.07), emissiveIntensity: 0, side: THREE.DoubleSide }),
    graphite: new THREE.MeshStandardMaterial({ color: 0x3a3d42, metalness: 0.55, roughness: 0.5, normalMap: gritN, normalScale: new THREE.Vector2(0.15, 0.15) }),
    phenolic: new THREE.MeshStandardMaterial({ color: 0x6b4327, map: weave, metalness: 0, roughness: 0.6 }),
    // the exit cone heats up in the firing: `emissiveIntensity` is driven by the scene
    cone: new THREE.MeshStandardMaterial({ color: 0x33302e, map: weave, metalness: 0.15, roughness: 0.55, emissive: new THREE.Color(1, 0.22, 0.04), emissiveIntensity: 0 }),
    seal: new THREE.MeshStandardMaterial({ color: 0xd8432a, metalness: 0, roughness: 0.45 }),
    paint: new THREE.MeshPhysicalMaterial({ color: 0xc8871c, metalness: 0, roughness: 0.55, clearcoat: 0.35, clearcoatRoughness: 0.45, normalMap: gritN, normalScale: new THREE.Vector2(0.12, 0.12) }),
    concrete: new THREE.MeshStandardMaterial({ color: 0x7d7f80, map: speck, roughness: 0.92, normalMap: gritN, normalScale: new THREE.Vector2(0.4, 0.4) }),
  };
  return m;
}
