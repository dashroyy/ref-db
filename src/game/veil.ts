// The smoke that stays: one body of smoke over the range, not a crowd of cards. Parcels of smoke fly out of the jet, slow down in
// the air, sink to the ground, spread and drift with the wind (simple physics, on the processor). They are poured into a coarse
// box of cells, the light of the sun is let down through it, and the graphics card walks through that box along each line of
// sight, at a part of the size of the picture. Noise that moves with the smoke gives it its folds. The depth of the picture is
// read first, so the smoke lies behind a post and in front of a tree without a hard edge. Thin smoke scatters blue light best:
// it is blue-grey before a dark wood and nearly gone before the sky. The light of the flame comes to a point straight, weakened by
// the smoke between, and it diffuses from cell to cell (computed, scatter.ts): thick smoke glows deep and soft near the flame and is
// dark behind, clean smoke spreads the light and soot swallows it. The same pass lays on the light in the air (air.ts). How much smoke there is comes from the motor (range.ts).
// Warm smoke climbs: once the jet has slowed a parcel rises as the heat of the motor says (`lift`, by liftOf in exhaust.ts), and the box of cells grows and goes with the smoke, up and down the wind, so that a cloud can
// stand over the range and a thin bank can drift away for a minute.
import * as THREE from 'three';
import { rng } from './materials.ts';
import { noise3 } from './plume.ts';
import { AIR, airUniforms, CURTAIN } from './air.ts';
import { makeSpread } from '../lib/game/scatter.ts';
import { COLD, HOT, cooled, heatOfK, rolled, shineOf, type Ring } from '../lib/game/fireball.ts';
import { drift, reachOf, windAt, type Solid } from '../lib/game/around.ts';
import { BANDS, GLOW_AT, WHITE } from '../lib/game/radiate.ts';
import { liftAt } from '../lib/game/exhaust.ts';

export interface Parcel { x: number; y: number; z: number; vx: number; vy: number; vz: number; r: number; grow: number; m: number; life: number; soot: number; rise?: number; brake?: number; T?: number; slow?: number; lift?: number; bank?: boolean } // brake, T, slow: see fireball.ts. m: what it hides, m² (its mass times the extinction); soot: 0 the smoke of this motor, 0.5 dust, 1 soot. rise: a speed upwards that it keeps, m/s; lift: warm smoke, the speed at which it climbs 1 s after it has slowed (liftAt). bank: smoke that stays low for long, and goes when the sight of the motor is needed
/** The most parcels of all, and of those that stay as a bank: an old one goes for each new one past that. */
export const MOST = 1000, BANK = 150;

const GLOW = 4.6; // how bright the smoke is for the flame that lights it: matched by eye to the ground beside it
const CAP = 1.5; // smoke that a flame lights is never brighter than the flame: the most that it can reach, on the same scale
const TOP = 6; // the thickest smoke that a cell can hold, 1/m
const V = 'varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
/** Where a point lies in the box: the cells are small near the jet and near the ground, and grow away from them. */
export const PLACE = /* glsl */ `uniform vec3 uO, uS; uniform vec2 uBend;
  vec3 place(vec3 p){ vec3 q = clamp((p - uO) / uS, 0.0, 1.0); q.xy = (sqrt(uBend * uBend + 4.0 * (1.0 - uBend) * q.xy) - uBend) / (2.0 * (1.0 - uBend)); return q; }`;
/** The box as the jet needs it, in units of its size k: length, height and width, m; and how much smaller its first cells are than even ones (along the jet, and upwards). A larger box keeps its first cells as small as these. */
const BOX = [46, 9, 18] as const, BEND = [0.4, 0.5] as const, LARGEST = [150, 60, 84] as const;
const DEPTH = /* glsl */ `uniform sampler2D tD; uniform vec2 uPz; uniform float uSoft; float away(vec2 uv){ return uSoft < 0.5 ? 1e4 : uPz.y / min(texture2D(tD, uv).r * 2.0 - 1.0 + uPz.x, -1e-6); }`; // m in front of the camera

const WALK = /* glsl */ `precision highp sampler3D; uniform sampler3D tG, tI, uN; uniform vec3 uEye, uX, uY, uZ, uLo, uHi, uDrift, uL1, uC1, uC2, uSky, uTone, uFrom, uFlashAt, uHue; uniform vec4 uRay; uniform float uN_, uGlow, uFlash, uReach, uK, uWide, uTime, uCoarse, uView, uFine, uAir, uPix, uHeat, uBurn; varying vec2 vUv; ${PLACE} ${DEPTH}
  const mat3 TURN = mat3(0.6465, 0.3964, -0.6518, -0.1025, 0.8918, 0.4406, 0.7560, -0.2181, 0.6172); // the noise is made of rows of points: turned away from the lines of sight, the rows do not show as stripes
  float lobe(float c, float g){ return (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * c, 1.5); }
  void main(){
    vec2 s = vUv * 2.0 - 1.0; vec3 v = vec3((s + uRay.zw) * uRay.xy, -1.0), d = normalize(uX * v.x + uY * v.y + uZ * v.z), i = 1.0 / (abs(d) + 1e-5) * (step(0.0, d) * 2.0 - 1.0), a = (uLo - uEye) * i, b = (uHi - uEye) * i, n = min(a, b), f = max(a, b);
    float t0 = max(max(n.x, n.y), max(n.z, 0.25)), t1 = min(min(f.x, f.y), min(f.z, away(vUv) * length(v))); gl_FragColor = vec4(0.0); if (t1 <= t0 || (uView > 1.5 && uHeat < 0.5)) return;
    // the jet hides what is behind it
    vec2 e = uEye.yz - uFrom.yz; float tj = -dot(e, d.yz) / max(dot(d.yz, d.yz), 1e-5), xj = (uEye.x + d.x * tj - uFrom.x) / uReach, off = length(e + d.yz * tj), body = smoothstep(0.2, 0.1, off / uK) * smoothstep(-0.02, 0.02, xj) * smoothstep(1.0, 0.7, xj) * step(0.02, uGlow);
    // the steps lie closer together near the axis of the jet, where the smoke is young, thin and dense, and further apart where it is old and wide
    float tc = clamp(tj, t0, t1), wt = (1.8 * uK + off + 0.12 * max(0.0, uEye.x + d.x * tc - uFrom.x)) / sqrt(max(dot(d.yz, d.yz), 1e-3)), ua = asinh((t0 - tc) / wt), du = (asinh((t1 - tc) / wt) - ua) / uN_, eu = exp(du);
    vec2 o = floor(mod(gl_FragCoord.xy, 2.0)); float ew = exp(ua + du * (0.125 + 0.25 * mod(2.0 * o.x + 3.0 * o.y, 4.0))), /* the four samples that are laid together (LAY) share out a whole step: with less than that a thin body of smoke shows stripes */ T = 1.0, sun = dot(d, uL1), p0 = 0.40 * lobe(sun, 0.62) + 0.12 * lobe(sun, -0.3), p1 = 0.56 * lobe(sun, 0.31), p2 = 0.52 * lobe(sun, 0.15); // smoke is brightest when the sun is behind it. Light that has been scattered two and four times comes in deeper and from all sides (the octaves of Wrenninge), so lit smoke is not grey inside
    float hotT = 0.0; vec3 L = vec3(0.0), ext = mix(vec3(0.76, 1.0, 1.28), vec3(0.94, 1.0, 1.06), uCoarse); vec2 g2 = fract(uTime / 0.6 + vec2(0.0, 0.5)), w2 = 1.0 - abs(2.0 * g2 - 1.0);
    for (int j = 0; j < 64; j++){ if (float(j) >= uN_ || T < 0.02) break; float at = tc + 0.5 * wt * (ew - 1.0 / ew), ds = 0.5 * wt * (ew + 1.0 / ew) * du; ew *= eu;
      vec3 p = uEye + d * at, q = place(p); vec4 g = texture(tG, q); float m = g.r * g.r * ${TOP}.0; if (m < 0.0015) continue;
      // the folds ride with the smoke: two copies of the noise, each carried along for a moment and then faded for the other
      vec3 in_ = texture(tI, q).rgb; float fast = in_.b; vec3 c = p - uDrift; c += 0.30 * sin(c.yzx * vec3(1.3, 0.9, 1.1) + uTime * vec3(0.31, 0.23, 0.27)); c = TURN * c / uWide; float lod = max(0.0, log2(uPix * at / uWide) + 0.4); /* folds finer than a pixel of the small picture would show as stripes */ vec3 along = TURN[0] * (3.8 * (1.0 - exp(-fast / 9.0)) / uWide); // never so far that a change of speed shows as an edge
      vec2 na = textureLod(uN, c - along * (g2.x - 0.5), lod).rg, nb = textureLod(uN, c - along * (g2.y - 0.5) + 0.37 * smoothstep(1.0, 14.0, fast), lod).rg, nn = na * w2.x + nb * w2.y; float z = 0.49 + (dot(nn, vec2(0.52, 0.48)) - 0.49) * mix(1.0, inversesqrt(dot(w2, w2)), smoothstep(1.0, 9.0, fast) * smoothstep(24.0, 12.0, fast)); /* two copies mixed are flatter than one: give the folds their depth back, but not where the speed changes quickly from place to place and would draw stripes */
      float full = 1.0 - exp(-1.7 * m), edge = mix(mix(0.66, 0.29, full), mix(0.58, 0.29, full), smoothstep(4.0, 18.0, fast)), lump = smoothstep(edge - 0.13, edge + 0.15, z), k = m * lump * (0.55 + 1.75 * lump) * /* the smoke stands in lumps with clear edges, not as a haze: thick smoke is thicker for it, and the thin rim is thinner */ smoothstep(0.3, 2.6, at) * (at > tj ? 1.0 - body : 1.0), hot = 0.0;
      if (uHeat > 0.5 && g.b > 0.03) { float w = smoothstep(0.08, 0.30, g.b), fine = textureLod(uN, c * 2.7 + 0.21, max(lod + 1.4, log2(ds * 130.0 / uWide) - 0.7)).r, skin = 0.85 * full + 1.5 * (z - 0.49) + 0.40 * (fine - 0.5) - 0.38; /* fire is a solid body with a crinkled skin. How far a point lies under that skin says how hot it is: outside the gas has cooled, and its soot is dark */
        k = mix(k, 5.0 * smoothstep(0.0, 0.22, skin) * smoothstep(0.3, 1.6, at), w); hot = g.b * clamp(0.78 + 0.85 * skin + 0.8 * (fine - 0.5), 0.35, 1.18); }
      if (k < 0.001) continue;
      float xa = uFrom.x + 0.06 * uReach - p.x, xb = xa + 0.86 * uReach; vec2 lyz = uFrom.yz - p.yz; float r2 = dot(lyz, lyz) + 0.16 * uK * uK, rr = sqrt(r2), lx = clamp(0.0, xa, xb), ll = sqrt(lx * lx + r2), cs = (lx * d.x + dot(lyz, d.yz)) / ll, fw = 1.0 / (1.0 - 0.55 * cs); /* in_: light that has diffused here, and what the smoke between leaves of the straight light. cs, fw: smoke before the flame is lit through, and is brighter than smoke behind it */
      float direct = in_.g * atan(rr * (xb - xa), r2 + xa * xb) / (rr * (xb - xa)) * 0.45 * fw * fw, spread = 2.2 * in_.r * in_.r, clean = 1.0 - 0.75 * g.a, near = min(1.0, 4.0 * uGlow * (direct + 0.5 * spread));
      float shade = g.g, fold = 1.0; if (uFine > 0.5) { vec3 to = normalize(mix(uL1, vec3(lx, lyz) / ll, near)); fold = mix(1.0, clamp(1.0 + mix(6.5, 9.0, near) * (z - dot(textureLod(uN, c - along * (g2.x - 0.5) + TURN * to * 0.32 / uWide, lod).rg, vec2(0.52, 0.48))), 0.30, 1.8), full); } shade *= fold; // folds that face the sun are lighter, or those that face the flame where that is the stronger light (near). The light of the sky and of the jet gets into the creases less
      vec3 h = uFlashAt - p; float hd = dot(h, h);
      vec3 J = (uC1 * fold * (p0 * g.g * g.g + clean * (p1 * g.g + p2 * sqrt(g.g))) + uC2 * (0.35 + 0.4 * shade) + uSky * mix(1.0, fold, 0.35) * (0.55 + 0.65 * q.y + 0.35 * shade) * (0.55 + 0.45 * sqrt(shade))) * (g.a < 0.5 ? mix(uTone, vec3(0.66, 0.55, 0.42), 2.0 * g.a) : mix(vec3(0.66, 0.55, 0.42), vec3(0.09, 0.082, 0.078), sqrt(2.0 * g.a - 1.0))) + uGlow * ${GLOW.toFixed(2)} / (1.0 + uGlow * ${(GLOW / CAP).toFixed(2)} * (direct + spread)) * uHue * (vec3(1.0, 0.52, 0.22) * direct * fold + vec3(1.0, 0.43, 0.14) * spread * mix(1.0, fold, 0.4)) * mix(1.0, 0.35, g.a) + vec3(1.0, 0.66, 0.36) * uFlash / (0.8 + hd) * mix(1.0, 0.35, g.a);
      vec3 part = 1.0 - exp(-k * ds * ext);
      if (uHeat > 0.5) { float K = max(400.0, ${COLD}.0 + ${HOT - COLD}.0 * hot);
        vec3 B = uBurn * exp(-vec3(${BANDS.map((v) => v.toFixed(1)).join()}) * (1.0 / K - 1.0 / ${GLOW_AT}.0)) * vec3(${WHITE.join()}); J += 11.0 * (1.0 - exp(-B / 11.0)); hotT += T * part.g * (uView > 1.5 ? hot * hot : K - 273.0); } else hotT += T * part.g * 27.0;
      L += T * J * part; T *= 1.0 - part.g; }
    float al = 1.0 - T; if (uView > 0.5) { gl_FragColor = uView > 1.5 ? vec4(vec3(0.5, 0.35, 1.0) * hotT * 2.0, 0.0) : vec4(hotT * 0.7, 0.0, 0.0, al * 0.7); return; } gl_FragColor = vec4(L * uAir, al); }`;

const LAY = /* glsl */ `uniform sampler2D tS; uniform vec2 uLow; uniform float uFar, uAny; uniform vec3 uEye, uX, uY, uZ; uniform vec4 uRay; varying vec2 vUv; ${DEPTH} ${AIR} ${CURTAIN}
  void main(){ float deep = away(vUv), z = min(uFar, deep), sum = 1e-5; vec4 s = vec4(0.0); // four soft samples of the small picture, which together even out the pattern of the steps. Those at the same depth count most; what lies behind all the smoke (uFar) is all one depth
    if (uAny > 0.5) for (int j = 0; j < 4; j++){ vec2 uv = vUv + (vec2(float(j & 1), float(j >> 1)) - 0.5) / uLow; float w = uSoft < 0.5 ? 1.0 : 0.004 + exp(-abs(min(uFar, away(uv)) - z) / (0.05 + 0.04 * z)); s += w * texture2D(tS, uv); sum += w; }
    s /= sum; if (uMist > 0.0) { vec2 c = vUv * 2.0 - 1.0; vec3 v = vec3((c + uRay.zw) * uRay.xy, -1.0); float l = length(v); vec3 way = (uX * v.x + uY * v.y + uZ * v.z) / l; s.rgb += inAir(uEye, way, min(deep * l, 90.0)) * (1.0 - 0.5 * s.a) * (uFall.w > 0.5 ? curtain(way, deep * l) : 1.0); } // about half of the lit air stands before the smoke
    if (max(s.a, dot(s.rgb, vec3(1.0))) < 0.0015) discard; gl_FragColor = s; }`;

export function makeVeil() {
  const P: (Parcel & { age: number; seed: number; calm: number })[] = [], rand = rng(15), noise = noise3(), tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  noise.minFilter = THREE.LinearMipmapNearestFilter; noise.generateMipmaps = true; const v3 = (x = 0, y = 0, z = 0) => ({ value: new THREE.Vector3(x, y, z) }), n1 = (value = 0) => ({ value }), none = { value: null as THREE.Texture | null };
  const box = { uO: v3(), uS: v3(44, 9, 17), uBend: { value: new THREE.Vector2(...BEND) } }, deep = { tD: { value: null as THREE.Texture | null }, uPz: { value: new THREE.Vector2() }, uSoft: n1() }, tG = { value: null as THREE.Data3DTexture | null }, tI = { value: null as THREE.Data3DTexture | null }, air = airUniforms();
  const u = { ...box, ...deep, tG, tI, uN: { value: noise }, uEye: v3(), uX: v3(), uY: v3(), uZ: v3(), uRay: { value: new THREE.Vector4() }, uLo: v3(), uHi: v3(), uDrift: v3(), uL1: v3(-0.55, 0.6, -0.55), uC1: v3(), uC2: v3(), uSky: v3(), uTone: v3(0.8, 0.79, 0.78), uFrom: v3(), uFlashAt: v3(), uN_: n1(24), uGlow: n1(), uFlash: n1(), uReach: n1(3), uK: n1(1), uWide: n1(4.6), uTime: n1(), uCoarse: n1(), uView: n1(), uFine: n1(), uAir: n1(1), uPix: n1(), uHue: v3(1, 1, 1), uHeat: n1(), uBurn: n1(100) };
  const walkM = new THREE.ShaderMaterial({ uniforms: u, vertexShader: V, fragmentShader: WALK, depthTest: false, depthWrite: false }), inner = new THREE.Scene(), eye = new THREE.Camera(), quad = new THREE.Mesh(tri, walkM); quad.frustumCulled = false; inner.add(quad);
  const layU = { ...deep, ...air, uMist: n1(), uFall: { value: new THREE.Vector4() }, tS: none, uFar: n1(99), uAny: n1(), uLow: { value: new THREE.Vector2(1, 1) }, uView: u.uView, uEye: u.uEye, uX: u.uX, uY: u.uY, uZ: u.uZ, uRay: u.uRay }, mesh = new THREE.Mesh(tri, new THREE.ShaderMaterial({ uniforms: layU, vertexShader: V, fragmentShader: LAY, transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); mesh.frustumCulled = false; mesh.renderOrder = 5.5; mesh.visible = false;
  // its shadow on the ground: what is left of the light in the lowest cells
  const shadeU = { ...box, tG, uK: n1(0.6) }, shade = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0.5, 0, 0.5), new THREE.ShaderMaterial({ uniforms: shadeU, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `precision highp sampler3D; uniform sampler3D tG; uniform float uK; varying vec3 vW; ${PLACE} void main(){ vec3 q = place(vW); vec2 e = min(q.xz, 1.0 - q.xz); float s = (1.0 - texture(tG, vec3(q.x, 0.02, q.z)).g) * uK * smoothstep(0.0, 0.08, min(e.x, e.y)); if (s < 0.004) discard; gl_FragColor = vec4(vec3(0.010, 0.016, 0.028), s); }` })); /* the light of the sky is left in it */ shade.renderOrder = 1.4; shade.visible = false;

  // the box of cells, and a second one with cells twice as large for the big old parcels, which have no fine shape: an eighth of the work
  interface Box { nx: number; ny: number; nz: number; X: Float32Array; Y: Float32Array; Z: Float32Array; D: Float32Array; F: Float32Array; S: Float32Array; H: Float32Array | null; used: number } // D: smoke, F: smoke times speed, S: smoke times soot, H: smoke times heat (only while something burns); used: 1 smoke in it, 2 fast smoke, 4 soot, 8 heat
  const boxOf = (nx: number, ny: number, nz: number): Box => { const f = (n: number) => new Float32Array(n), n = nx * ny * nz; return { nx, ny, nz, X: f(nx), Y: f(ny), Z: f(nz), D: f(n), F: f(n), S: f(n), H: null, used: 0 }; };
  let spread = makeSpread(2, 2, 2), soft = new Uint16Array(16), lamp = 0, settled = false, fires = new Float32Array(8), ablaze = false; const half = THREE.DataUtils.toHalfFloat, dark = () => { spread.clear(); settled = false; for (let i = 0; i < soft.length; i += 4) { soft[i] = 0; soft[i + 1] = 0x3c00; } }; // the light of the flame in the cells of the wide box (0x3c00 is 1). lamp: which part of that work is next
  let NX = 0, NY = 0, NZ = 0, fine = boxOf(2, 2, 2), wide = fine, light = new Float32Array(1), bytes = new Uint8Array(4), pace = light, every = 0.025, due = 0, part = 2, steps = 24, bare = true, live = false, clock = 0, gust = 0, last = 0;
  // the box that is being poured: the one in the picture (`box`) takes its place when the round is done, with its smoke. `home`: the box that the jet needs, where stand() has put it
  const cell = { o: new THREE.Vector3(), s: new THREE.Vector3(44, 9, 17) }, home = { o: new THREE.Vector3(), s: new THREE.Vector3(44, 9, 17), fixed: false }; let bendX: number = BEND[0], bendY: number = BEND[1], free = false, going = false; // free: nothing leaves the nozzle, so the box may leave it too. going: the bank is being cleared
  const out = (s: number, b: number) => b * s + (1 - b) * s * s, back = (q: number, b: number) => (Math.sqrt(b * b + 4 * (1 - b) * Math.max(0, q)) - b) / (2 * (1 - b));
  const cells = (nx: number, ny: number, nz: number) => { if (nx === NX) return; NX = nx; NY = ny; NZ = nz; const n = nx * ny * nz; fine = boxOf(nx, ny, nz); wide = boxOf(nx / 2, ny / 2, nz / 2); light = new Float32Array(n); bytes = new Uint8Array(4 * n); tG.value?.dispose(); const t = new THREE.Data3DTexture(bytes, nx, ny, nz); t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; tG.value = t; was = NY - 1; { const { nx: a, ny: b, nz: c } = wide; spread = makeSpread(a, b, c); pace = new Float32Array(a * b * c); soft = new Uint16Array(4 * a * b * c); fires = new Float32Array(a * b * c); dark(); tI.value?.dispose(); const w = new THREE.Data3DTexture(soft, a, b, c); w.type = THREE.HalfFloatType; w.minFilter = w.magFilter = THREE.LinearFilter; w.unpackAlignment = 1; w.needsUpdate = true; tI.value = w; } rule(); bare = false; pour(); };
  const rule = () => { at = -1; const o = cell.o, s = cell.s; bendX = Math.min(BEND[0], Math.max(0.1, (BEND[0] * home.s.x) / s.x)); bendY = Math.min(BEND[1], Math.max(0.08, (BEND[1] * home.s.y) / s.y)); for (const b of [fine, wide]) { for (let i = 0; i < b.nx; i++) b.X[i] = o.x + s.x * out((i + 0.5) / b.nx, bendX); for (let i = 0; i < b.ny; i++) b.Y[i] = o.y + s.y * out((i + 0.5) / b.ny, bendY); for (let i = 0; i < b.nz; i++) b.Z[i] = o.z + (s.z * (i + 0.5)) / b.nz; } spread.grid(wide); };
  /** The box of the picture becomes the one that was poured. */
  const show = () => { const o = cell.o, s = cell.s; box.uO.value.copy(o); box.uS.value.copy(s); box.uBend.value.set(bendX, bendY); shade.position.set(o.x, 0.016, o.z); shade.scale.set(s.x, 1, s.z); };
  /** Before a round: the box goes a part of the way to where the smoke of the last round was. While the jet burns it stays at the stand and keeps its width, so that the young smoke has cells as small as ever: it only grows
   * upwards, to three times its height, and a little down the range. Once nothing leaves the nozzle it lets go of the stand and goes with what is left, as high and as far as LARGEST. The smoke fades out before the walls, so the box is larger than the smoke by those margins. */
  const fit = () => {
    if (home.fixed || hi.x <= lo.x) return; const h = home, o = cell.o, s = cell.s, ease = (now: number, to: number) => (Math.abs(to - now) < 0.02 ? now : now + 0.14 * (to - now));
    const x0 = free ? Math.max(h.o.x, Math.min(lo.x - 0.06 * (hi.x - lo.x) - 1, h.o.x + LARGEST[0])) : h.o.x, long = x0 + (hi.x - x0) * 1.16 + 1, x1 = free ? Math.min(x0 + LARGEST[0], Math.max(x0 + 0.5 * h.s.x, long)) : Math.min(h.o.x + 1.6 * h.s.x, Math.max(h.o.x + h.s.x, long));
    const top = Math.min(free ? LARGEST[1] : 3 * h.s.y, Math.max(h.s.y, 1.28 * hi.y + 1)), mid = (lo.z + hi.z) / 2, half = Math.max(0.3 * h.s.z, Math.min(LARGEST[2] / 2, 0.75 * (hi.z - lo.z) + 1)), z0 = free ? mid - half : h.o.z, z1 = free ? mid + half : h.o.z + h.s.z;
    const nx = ease(o.x, x0), nz = ease(o.z, z0); s.set(ease(o.x + s.x, x1) - nx, ease(s.y, top), ease(o.z + s.z, z1) - nz); o.set(nx, 0, nz); rule();
  };
  const wx = new Float32Array(160), wy = new Float32Array(64), line = new Float32Array(100);
  // Pour the parcels into the cells, let the light down through them, and send the box to the graphics card. This is the work of a few ms, forty times a second, so each frame does only its share of a round, and the box is sent when the round is done
  const lo = new THREE.Vector3(), hi = new THREE.Vector3(), si = new Int32Array(160), sf = new Float32Array(160); let round: Parcel[] = [], at = -1, high = 0, was = 0; // at: how far the round has come, -1 before it starts; high: the highest row with smoke in it, was: that of the last round
  const rowOf = (y: number, n: number) => Math.min(n - 1, Math.max(0, Math.floor(back((y - cell.o.y) / cell.s.y, bendY) * n))), colOf = (x: number, n: number) => Math.min(n - 1, Math.max(0, Math.floor(back((x - cell.o.x) / cell.s.x, bendX) * n)));
  let solids: readonly Solid[] = []; // what the smoke goes round (around.ts)
  let least = 0.35; // no parcel is drawn with a smaller radius, m: the cells of the box are too large for it
  const bell = (d: number, r: number) => { const q = 1 - (d * d) / (r * r); return q > 0 ? q * q : 0; };
  const drop = (p: Parcel & { age: number }) => {
    const o = cell.o, s = cell.s, f = p.age / p.life, i0 = colOf(p.x, NX), dx = (fine.X[Math.min(NX - 1, i0 + 1)] - fine.X[Math.max(0, i0 - 1)]) * 0.5, dz = s.z / NZ, R = Math.max(p.r, 1.3 * dx, 1.2 * dz, least), L = R * (1 + Math.abs(p.vx) / 13), m = (p.m * Math.min(1, p.age * 14) * (1 - f * f) ** 1.5) / (1.2136 * R * R * L), go = p.vx - gust; /* fast smoke is drawn out along its way */
    if (!(m > 0)) return; if (m > 0.003) { lo.x = Math.min(lo.x, p.x - L); lo.y = Math.min(lo.y, p.y - R); lo.z = Math.min(lo.z, p.z - R); hi.x = Math.max(hi.x, p.x + L); hi.y = Math.max(hi.y, p.y + R); hi.z = Math.max(hi.z, p.z + R); } // where there is smoke to see, also outside the box: the box goes there (fit)
    if (p.x + L < o.x || p.x - L > o.x + s.x || p.z + R < o.z || p.z - R > o.z + s.z) return;
    const big = R > 4.4 * Math.max(dx, dz), { nx, ny, nz, X, Y, Z, D, F, S } = big ? wide : fine, way = reachOf(p, R, L, solids), a0 = colOf(way[0], nx), a1 = colOf(way[1], nx), b1 = rowOf(way[3], ny), b0 = rowOf(way[2], ny), c0 = Math.max(0, Math.floor(((way[4] - o.z) / s.z) * nz)), c1 = Math.min(nz - 1, Math.floor(((way[5] - o.z) / s.z) * nz)), quick = Math.abs(go) > 0.4, soot = p.soot, hot = p.T ? heatOfK(p.T) : 0, H = hot > 0.02 ? (big ? (wide.H ??= new Float32Array(D.length)) : (fine.H ??= new Float32Array(D.length))) : null;
    for (let i = a0; i <= a1; i++) wx[i] = bell(X[i] - p.x, L) * m; for (let j = b0; j <= b1; j++) wy[j] = bell(Y[j] - p.y, R) + bell(Y[j] + p.y, R); // the ground turns the lower half of a parcel back up
    for (let k = c0; k <= c1; k++) { const wz = bell(Z[k] - p.z, R); for (let j = b0; j <= b1; j++) { const w = wz * wy[j], n = nx * (j + ny * k); if (w < 0.002) continue; for (let i = a0; i <= a1; i++) D[n + i] += w * wx[i]; if (quick) for (let i = a0, v = w * go; i <= a1; i++) F[n + i] += v * wx[i]; if (soot) for (let i = a0, v = w * soot; i <= a1; i++) S[n + i] += v * wx[i]; if (H) for (let i = a0, v = w * hot; i <= a1; i++) H[n + i] += v * wx[i]; } } // most parcels are slow and clean, and need the first sum only
    if (H) { fine.used |= 8; fine.H ??= new Float32Array(fine.D.length); } if (big) wide.used |= 1 | (quick ? 2 : 0) | (soot ? 4 : 0) | (H ? 8 : 0); high = Math.max(high, big ? Math.min(NY - 1, 2 * b1 + 2) : b1);
  };
  /** Add one line of cells of the wide box to the fine one, evened out between its cells. */
  const add = (from: Float32Array, to: Float32Array, j: number, k: number) => {
    const { nx, ny, nz } = wide, near = (i: number, n: number): [number, number] => { const a = i >> 1, b = i & 1 ? a + 1 : a - 1; return [a, Math.min(n - 1, Math.max(0, b))]; }, [j0, j1] = near(j, ny), [k0, k1] = near(k, nz), a = nx * (j0 + ny * k0), b = nx * (j1 + ny * k0), c = nx * (j0 + ny * k1), d = nx * (j1 + ny * k1), n = NX * (j + NY * k);
    for (let i = 0; i < nx; i++) line[i] = 0.5625 * from[a + i] + 0.1875 * (from[b + i] + from[c + i]) + 0.0625 * from[d + i]; for (let i = 0; i < nx; i++) { const v = 0.75 * line[i]; to[n + 2 * i] += v + 0.25 * line[i ? i - 1 : 0]; to[n + 2 * i + 1] += v + 0.25 * line[i < nx - 1 ? i + 1 : i]; }
  };
  const row = (j: number) => { // one row of cells, from the top down: the light that is left in it, and its bytes
    const o = cell.o, s = cell.s, { X, Y, D, F, S, H } = fine, burns = (fine.used & 8) > 0, l = u.uL1.value, slab = NX * NY, top = j === NY - 1, open = j > high, path = (top ? 0.5 : Y[j + 1] - Y[j]) / Math.max(0.16, l.y), kz = ((l.z * path) / s.z) * NZ, kf = Math.floor(kz), kw = kz - kf, ey = Math.min(1, (5 * (NY - j - 0.5)) / NY);
    if (!open) for (let i = 0; i < NX; i++) { const q = Math.min(NX - 1.001, Math.max(0, back((X[i] + l.x * path - o.x) / s.x, bendX) * NX - 0.5)); si[i] = q | 0; sf[i] = q - (q | 0); }
    for (let k = 0; k < NZ; k++) {
      const n = NX * (j + NY * k), a = NX * (j + 1) + slab * Math.min(NZ - 1, Math.max(0, k + kf)), b = NX * (j + 1) + slab * Math.min(NZ - 1, Math.max(0, k + kf + 1)), e0 = ey * Math.min(1, 6 * Math.min(k + 0.5, NZ - k - 0.5) / NZ);
      if (!open && wide.used) { add(wide.D, D, j, k); if (wide.used & 2) add(wide.F, F, j, k); if (wide.used & 4) add(wide.S, S, j, k); if (wide.used & 8) add(wide.H!, (fine.H ??= new Float32Array(D.length)), j, k); }
      for (let i = 0; i < NX; i++) {
        const c = n + i, q = 4 * c, d = D[c]; if (open) { light[c] = 1; bytes[q] = bytes[q + 2] = bytes[q + 3] = 0; bytes[q + 1] = 255; continue; }
        const w = sf[i], x = a + si[i], y = b + si[i], from = top ? 1 : (light[x] * (1 - w) + light[x + 1] * w) * (1 - kw) + (light[y] * (1 - w) + light[y + 1] * w) * kw, h = d * path * 0.5, left = (light[c] = from / (1 + h + 0.5 * h * h)); /* the root of what is left of the sun: the shader needs it and its powers */ bytes[q + 1] = 255 * left; if (d < 1e-5) { bytes[q] = bytes[q + 2] = bytes[q + 3] = 0; continue; }
        const e = e0 * Math.min(1, (8 * (NX - i - 0.5)) / NX, (i + 0.5) / 4); // it fades out before the walls of the box
        bytes[q] = 255 * Math.min(1, Math.sqrt((d * e) / TOP)) + 0.5; bytes[q + 3] = 255 * Math.min(1, S[c] / d); bytes[q + 2] = burns ? 255 * Math.min(1, H![c] / d) : 0; } }
  };
  /** Even out a and b over the neighbours of each cell of the wide box, along one way after the other. */
  const even = (a: Float32Array, b: Float32Array) => { const { nx, ny, nz } = wide; for (const [st, n, s1, n1, s2, n2] of [[1, nx, nx, ny, nx * ny, nz], [nx, ny, 1, nx, nx * ny, nz], [nx * ny, nz, 1, nx, nx, ny]]) for (let p = 0; p < n2; p++) for (let q = 0; q < n1; q++) { let c = p * s2 + q * s1, la = a[c], lb = b[c]; for (let i = 0; i < n; i++, c += st) { const e = i < n - 1 ? c + st : c, va = a[c], vb = b[c]; a[c] = 0.25 * (la + a[e]) + 0.5 * va; b[c] = 0.25 * (lb + b[e]) + 0.5 * vb; la = va; lb = vb; } } };
  /** What the wide cells know: the speed of the smoke, evened out (a speed that jumps from cell to cell presses the folds together), and the light of the flame: how thick the smoke is, the straight light, the exchange between the cells, and then a few sweeps, on which it goes on from the last answer. One part of this in each call, all of it in two rounds. Returns true while this round has more to do. */
  const flame = { x0: 0, x1: 1, y: 1, z: 0 }, bright = () => {
    const { nx, ny, nz } = wide, q = spread, burns = lamp ? ablaze : (fine.used & 8) > 0, on = burns || u.uGlow.value > 0.003; if (lamp === 0) { ablaze = burns; let all = 0;
      const { D, F, S } = fine, A = wide.D, B = wide.F, slab = NX * NY, black = Math.min(1, Math.max(0, (0.8 - u.uTone.value.x) / 0.62)); for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const c = i + nx * (j + ny * k), f = 2 * i + NX * (2 * j + 2 * NY * k), g = f + NX, h = f + slab, e = g + slab, d = 0.125 * (D[f] + D[f + 1] + D[g] + D[g + 1] + D[h] + D[h + 1] + D[e] + D[e + 1]);
        A[c] = d + 1e-6; B[c] = 0.125 * (F[f] + F[f + 1] + F[g] + F[g + 1] + F[h] + F[h + 1] + F[e] + F[e + 1]); if (d < 1e-4) { q.ext[c] = q.soak[c] = fires[c] = 0; continue; } const s = Math.min(1, (S[f] + S[f + 1] + S[g] + S[g + 1] + S[h] + S[h + 1] + S[e] + S[e + 1]) / (8 * d)), eat = 0.012 + 0.25 * black + 0.5 * s * s; q.soak[c] = d * eat; q.ext[c] = d * (0.35 + eat); if (burns) all += fires[c] = d * eat * q.volume(i, j, k) * shineOf(COLD + (HOT - COLD) * Math.min(1, (fine.H![f] + fine.H![f + 1] + fine.H![g] + fine.H![g + 1] + fine.H![h] + fine.H![h + 1] + fine.H![e] + fine.H![e + 1]) / (8 * d))); } // droplets and dust throw light forwards: seen as light that goes every way, a third of the smoke does it. eat: what they swallow, a game value for each kind of smoke
      if (burns) { const k = all > 0 ? 12.566 / all : 0; for (let c = fires.length - 1; c >= 0; c--) fires[c] *= k; } // the light of the fire is 1 cd to every side in all, as that of the flame is
      even(A, B); for (let c = pace.length - 1, v = 0; c >= 0; c--) { if (c % nx === nx - 1) v = 0; if (A[c] > 1e-4) v = Math.max(0, B[c] / A[c]); pace[c] += 0.4 * (v - pace[c]); } /* a cell without smoke takes the speed of the next one down the range: where the smoke of the jet begins, a fall to nothing pressed the folds into a comb */ lamp = on ? 1 : 3; return on; } // the wide box has given its smoke to the fine one, and its cells are free for this
    if (lamp === 1 && burns) { q.burn(fires); lamp = 2; return false; }
    if (lamp === 1) { flame.x0 = u.uFrom.value.x + 0.06 * u.uReach.value; flame.x1 = flame.x0 + 0.86 * u.uReach.value; flame.y = u.uFrom.value.y; flame.z = u.uFrom.value.z; q.trace(flame); lamp = 2; return false; }
    if (lamp === 2) { q.join(); lamp = 3; return true; }
    if (on) { for (let i = settled ? 4 : 16; i; i--) q.sweep(); settled = true; } for (let c = 0, i = 0; i < soft.length; c++, i += 4) { if (on) { soft[i] = half(Math.sqrt(Math.max(0, q.phi[c]))) /* the sweeps push a little too far: where the light goes out quickly in thick smoke, φ is below 0 for a moment, and its root is no number */; soft[i + 1] = half(Math.exp(-q.depth[c])); } soft[i + 2] = half(pace[c]); } tI.value!.needsUpdate = true; lamp = 0; return false;
  };
  /** Bring the round to this share of its work (1: finish it). */
  const pour = (share = 1) => {
    if (at < 0) { if (!P.length && bare) return; bare = !P.length; fit(); round = P.slice(); at = high = 0; lo.set(1e9, 1e9, 1e9); hi.set(-1e9, -1e9, -1e9); for (const b of [fine, wide]) { b.D.fill(0); b.F.fill(0); b.S.fill(0); if (b.used & 8) b.H!.fill(0); b.used = 0; } }
    const n = round.length, end = share * (n + NY); while (at < n && at < end) drop(round[at++] as Parcel & { age: number }); // a parcel costs about as much as a row
    while (at >= n && at < n + NY && at < end) { const j = NY - 1 - (at++ - n); if (j <= Math.max(high + 1, was)) row(j); } if (at < n + NY) return; if (bright() && share < 1) return; // what is above the smoke, now and in the last round, is empty already
    was = high; at = -1; u.uHeat.value = fine.used & 8 ? 1 : 0; show(); const o = box.uO.value, s = box.uS.value; u.uLo.value.set(Math.max(lo.x, o.x), Math.max(lo.y, o.y), Math.max(lo.z, o.z)); u.uHi.value.set(Math.min(hi.x, o.x + s.x), Math.min(hi.y, o.y + s.y), Math.min(hi.z, o.z + s.z)); tG.value!.needsUpdate = true;
  };

  // the depth of the picture so far, copied from the one that is being drawn
  let copy: THREE.WebGLRenderTarget | null = null, fits = true, tried = false; const small = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }));
  const grab = (r: THREE.WebGLRenderer, from: THREE.WebGLRenderTarget) => {
    if (!fits) return false; const w = from.width, h = from.height, gl = r.getContext() as WebGL2RenderingContext, read = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING), draw = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING);
    if (!copy || copy.width !== w || copy.height !== h) { copy?.depthTexture?.dispose(); copy?.dispose(); copy = new THREE.WebGLRenderTarget(w, h, { depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) }); r.initRenderTarget(copy); deep.tD.value = copy.depthTexture; }
    const to = (r.properties.get(copy) as { __webglFramebuffer: WebGLFramebuffer }).__webglFramebuffer; if (!tried) gl.getError();
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, draw); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.DEPTH_BUFFER_BIT, gl.NEAREST); if (!tried) { fits = gl.getError() === 0; tried = true; } // a card that cannot do this draws the smoke without it
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, read); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, draw); return fits;
  };
  const aim = (cam: THREE.Camera) => { const m = cam.projectionMatrix.elements; u.uEye.value.setFromMatrixPosition(cam.matrixWorld); cam.matrixWorld.extractBasis(u.uX.value, u.uY.value, u.uZ.value); u.uRay.value.set(1 / m[0], 1 / m[5], m[8], m[9]); u.uPz.value.set(m[10], m[14]); };
  const walk = (r: THREE.WebGLRenderer, cam: THREE.Camera, to: THREE.WebGLRenderTarget, n: number) => {
    const m = cam.projectionMatrix.elements; aim(cam); u.uN_.value = n; u.uPix.value = 96 / (to.height * m[5]); /* cells of the noise (48 wide) in a pixel, at 1 m */
    const was = r.getRenderTarget(), shadows = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.setRenderTarget(to); r.render(inner, eye); r.setRenderTarget(was); r.shadowMap.autoUpdate = shadows;
  };
  mesh.onBeforeRender = (r, _s, cam) => {
    const from = r.getRenderTarget(); if (!from) return; const mirror = !(cam as THREE.PerspectiveCamera).isPerspectiveCamera || from.texture.name === 'mirror' || cam !== seen, q = small[mirror ? 1 : 0], cut = mirror ? part * 1.5 : part, w = Math.ceil(from.width / cut), h = Math.ceil(from.height / cut); if (q.width !== w || q.height !== h) q.setSize(w, h);
    deep.uSoft.value = !mirror && grab(r, from) ? 1 : 0; if (P.length) walk(r, cam, q, mirror ? Math.ceil(steps * 0.5) : steps); else aim(cam); layU.uAny.value = P.length ? 1 : 0; layU.uMist.value = mirror || !misty || u.uView.value > 0.5 ? 0 : air.uMist.value; layU.tS.value = q.texture; layU.uLow.value.set(w, h); (mesh.material as THREE.ShaderMaterial).uniformsNeedUpdate = true;
  };
  let seen: THREE.Camera | null = null, misty = false, ring: Ring | null = null, time = 1, since = 0, wide_ = 0; const embers = { x: 0, y: 0, z: 0, r: 1, light: 0, first: 0 }; const inside = { uO: box.uO, uS: box.uS, uBend: box.uBend, tI };
  return {
    mesh, shade, u, shadeU, air, /** Rain in the lit air: the wind, the time, and whether it rains. */ fall: layU.uFall.value, /** The light of the flame in the box, for other smoke that stands in it. */ inside, /** Whether the light in the air is drawn. */ get misty() { return misty; }, count: () => P.length, deep,
    /** The graphics card has lost the copy of the depth: the next picture makes another one. */
    forget() { copy = null; },
    /** What the quality costs: size of the box, steps along each line of sight, and the share of the picture's size at which it is worked out. */
    quality(level: number) { const q = ([[52, 16, 24, 16, 4], [64, 18, 28, 20, 3], [92, 24, 40, 28, 2], [112, 28, 48, 44, 2]] as const)[level]; steps = q[3]; part = q[4]; every = level > 1 ? 1 / 40 : 1 / 24; misty = level > 1; u.uFine.value = level > 1 ? 1 : 0; cells(q[0], q[1], q[2]); },
    /** What stands in the way of the smoke. */
    round(list: readonly Solid[]) { solids = list; },
    /** Where the box stands: the exit of the nozzle, the size of the jet, the wind that will carry the smoke, and how far it reaches behind the exit, m. */
    stand(exit: THREE.Vector3, K: number, wind: THREE.Vector3, behind = 1.5, fire = 0) { ring = null; const k = K < 0.4 ? 0.85 * (K / 0.4) ** 0.7 : Math.min(3, Math.max(0.85, K ** 0.7)), side = Math.min(5, Math.max(-5, wind.z * 3)), o = home.o, s = home.s; least = Math.min(0.35, 0.41 * k); s.set(BOX[0] * k, BOX[1] * k, BOX[2] * k); o.set(exit.x - behind, 0, -9 * k - 1 + side * k); home.fixed = fire > 0; free = false; if (fire) { const near = Math.max(20, 14 * fire), w = Math.max(near, P.length > 120 ? 42 * k : 0) /* the smoke of the burn is still down the range */, d = Math.max(13, 9 * fire); s.set(w, Math.max(9, 6.4 * fire), d); o.set(behind - near * (0.42 - 0.03 * Math.min(8, wind.x)), 0, -d * (0.5 + 0.03 * Math.min(8, -wind.z))); } /* for a burst (`fire`: how far it reaches, m; `behind`: where it stands) the box is shorter and higher, and stays where it is */ cell.o.copy(o); cell.s.copy(s); u.uFrom.value.copy(exit); u.uK.value = K; if (!fire) u.uWide.value = 4.6 * Math.sqrt(k); if (NX) { rule(); show(); bare = false; } },
    /** Whether anything leaves the nozzle. When nothing does, the box goes with the smoke that is left. */
    jet(on: boolean) { free = !on; },
    /** The parcels as they are: for a test. */
    peek: () => P,
    /** How many parcels of the bank there are. */
    banked: () => { let n = 0; for (const p of P) if (p.bank) n++; return n; },
    /** The sight of the motor is needed: the bank thins away within about a second. */
    part() { going = true; },
    /** Work out one empty box now, so that the first smoke does not make the picture stutter. */
    warm(r: THREE.WebGLRenderer) { walk(r, new THREE.PerspectiveCamera(), small[1], 1); },
    /** A burst: a ring of gas that rolls and rises with the fire, and how long that burns (fireball.ts). */
    rolls(at: Ring, burn: number, folds: number) { ring = at; time = burn; embers.first = 0; since = 0; wide_ = folds; u.uDrift.value.set(at.x, at.y, at.z); }, // folds: their size, m. They open out from the middle as the gas does, and go up with it
    /** The fire that is still in the smoke: its middle, its radius, m, and its light against that of its brightest moment. */ embers,
    add(p: Parcel) { if (P.length >= MOST) P.shift(); P.push({ ...p, age: 0, seed: rand() * 40, calm: 0 }); }, clear() { P.length = 0; going = false; if (NX) { pace.fill(0); bare = false; at = -1; pour(); dark(); tI.value!.needsUpdate = true; lamp = 0; } mesh.visible = shade.visible = false; },
    step(dt: number, wind: THREE.Vector3) {
      const now = performance.now(); if (dt > 0) { due += Math.max(dt, Math.min(0.1, (now - last) / 1000)); last = now; } // in slow motion the box is still poured as often in real time, or the smoke would move in jumps
      if (free && u.uView.value > 0.5 && u.uHeat.value < 0.5) going = true; /* an infrared or ultraviolet camera looks at the motor once it has burned: the bank must not stand before it */ clock += dt; u.uTime.value = clock % 400; u.uDrift.value.addScaledVector(wind, dt); u.uDrift.value.y += 0.10 * dt; gust = wind.x; const drag = Math.exp(-1.25 * dt); let sum = 0, X = 0, Y = 0, Z = 0, W = 0;
      for (let i = P.length - 1; i >= 0; i--) {
        const p = P[i]; p.age += dt; if (going && p.bank) p.m *= Math.exp(-3 * dt); if (p.age > p.life || p.m < 1e-4) { P[i] = P[P.length - 1]; P.pop(); continue; }
        const s = Math.hypot(p.vx - wind.x, p.vy, p.vz - wind.z), e = (0.45 + 0.30 * s) * dt * 2.2, w = 1.3 / Math.max(0.6, p.r), c = clock * 0.8; let rise = p.rise ?? 0.16; // the same large eddies carry parcels that are close together
        if (p.lift) { const slow = Math.min(1, Math.max(0, (10 - Math.hypot(p.vx - wind.x, p.vz - wind.z)) / 6)); p.calm += dt * slow; rise = slow * liftAt(p.lift, p.calm); } // warm smoke: while the jet still drives it, it goes down the range; then it climbs, fast at first and slower as it takes in air
        p.vx += e * 0.5 * Math.sin(p.y * w + p.seed * 0.3 + c); p.vy += e * 0.6 * (Math.sin(p.x * w * 0.8 - c * 1.3 + p.seed) + 0.3 * Math.sin(p.z * w * 1.9 + c)); p.vz += e * Math.sin(p.x * w * 0.7 + c * 0.9 + p.seed * 1.7);
        if (p.T) { p.T = cooled(p.T, dt / (p.slow ?? 1), time); const w = p.r * p.r * shineOf(p.T); sum += w; X += w * p.x; Y += w * p.y; Z += w * p.z; W = Math.max(W, p.r); }
        const stop = p.brake ? drag * Math.exp(-p.brake * dt * Math.exp(-2.2 * p.age)) : drag; if (ring) { const [a, b, q] = rolled(ring, p.x, p.y, p.z); p.x += a * dt; p.y += b * dt; p.z += q * dt; }
        const low = windAt(p.y), ax = wind.x * low, az = wind.z * low; p.vx = ax + (p.vx - ax) * stop; p.vz = az + (p.vz - az) * stop; p.vy = rise + (p.vy - rise) * stop; drift(p, dt, solids);
        const floor = p.r * 0.22; if (p.y < floor) { p.y = floor; if (p.vy < 0) { p.vz += Math.sign(Math.sin(p.seed * 7)) * -p.vy * 0.6; p.vy *= 0.1; } } p.r += (dt * (p.grow * 0.5 + 0.045 * s)) / (0.7 + 0.10 * p.age);
      }
      if (sum > 0) { embers.x = X / sum; embers.y = Y / sum; embers.z = Z / sum; embers.r = W; embers.first = Math.max(embers.first, sum); embers.light = sum / embers.first; } else embers.light = 0;
      if (ring) { since += dt; u.uWide.value = wide_ * (1 - 0.65 * Math.exp(-since / (0.16 * time))); const e = Math.exp(-dt / (1.6 * time)), up = dt * (0.42 * ring.spin / ring.R); ring.y += up; u.uDrift.value.y += up; ring.x += wind.x * dt; ring.z += wind.z * dt; ring.R += dt * 0.5 * ring.spin / ring.R * 0.35; ring.spin *= e; if (ring.spin < 0.05) ring = null; } // it lifts itself, widens and tires
    },
    draw(cam: THREE.Camera) { seen = cam; if (!P.length) { mesh.visible = misty && air.uMist.value > 0 && u.uView.value < 0.5; live = shade.visible = false; deep.uSoft.value = 0; return; } if (!live) { at = -1; due = every; live = true; } if (due > 0) pour(Math.min(1, due / every)); if (due >= every) due = 0; mesh.visible = true; layU.uFar.value = Math.hypot(...(['x', 'y', 'z'] as const).map((k) => Math.max(Math.abs(cam.position[k] - u.uLo.value[k]), Math.abs(cam.position[k] - u.uHi.value[k])))); shade.visible = shadeU.uK.value > 0.02; },
  };
}
