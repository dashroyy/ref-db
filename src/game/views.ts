// The sensor views: an infrared camera, an ultraviolet camera, and a UV lamp for the inspection of the case. In a sensor
// view every solid gets a plain material that writes a signal (a temperature in °C for infrared, light for UV) and the
// last pass of the picture turns the signal into colour. Motor temperatures are computed (src/lib/game/heat.ts). The
// surroundings, the exhaust and the UV light are drawn.
import * as THREE from 'three';
import { ALONG, ANGLES, DEPTHS, ROWS, RUNS, STATIONS, T_AIR, type Heat } from '../lib/game/heat.ts';

export type View = 'normal' | 'ir' | 'uv' | 'lamp';
export const VIEW_ID: Record<View, number> = { normal: 0, ir: 1, uv: 2, lamp: 3 };

const table = (w: number, h: number, format: THREE.PixelFormat = THREE.RedFormat, each = 1, v = 0) => { const t = new THREE.DataTexture(new Float32Array(w * h * each).fill(v), w, h, format, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; }, data = (t: THREE.DataTexture) => t.image.data as unknown as Float32Array;
export const PATH_N = 128;

/** The temperatures of one motor on the graphics card. A scene has one, and its materials read from it. */
export function makeField() {
  const path = table(PATH_N, 1); let of: Heat | null = null;
  const u = {
    uCase: { value: table(DEPTHS, ROWS, THREE.RedFormat, 1, T_AIR) }, uNoz: { value: table(DEPTHS, STATIONS, THREE.RedFormat, 1, T_AIR) }, uPath: { value: path },
    uAngle: { value: table(ANGLES, 1, THREE.RGFormat, 2) }, uAlong: { value: table(ALONG, 1, THREE.RGBAFormat, 4) }, uReach: { value: new THREE.Vector2(-0.46, 0.49) }, // which row of uCase each place takes, and where uAlong starts and ends, m
    uSoak: { value: T_AIR }, // °C, of the parts that are not calculated: the temperature of the motor before ignition
    uRad: { value: new THREE.Vector3(0.094, 0.1, 0.089) }, // bore and outside of the case tube, and bore at the ends, m
    uAx: { value: new THREE.Vector4(-0.46, 0.474, 0.7, 0.0512) }, // head end of the tube, start and end of the nozzle path, depth of the dome, m
    uBurn: { value: 0 }, uFire: { value: new THREE.Vector4(0, 0, 0, 0) }, // flame position and power, for the UV view
    uDev: { value: 0 }, uGlowK: { value: 1 },
  };
  return {
    u,
    shape(rg: number, ro: number, re: number, head: number, x0: number, x1: number, dome: number, wallAt: (x: number) => number) { // mm; rg and re: bore of the insulation, in the tube and at the ends
      u.uRad.value.set(rg / 1000, ro / 1000, re / 1000); u.uAx.value.set(head / 1000, x0 / 1000, x1 / 1000, dome / 1000);
      const a = data(path); for (let i = 0; i < PATH_N; i++) a[i] = wallAt(x0 + ((x1 - x0) * i) / (PATH_N - 1)) / 1000; path.needsUpdate = true;
    },
    set(h: Heat | null, t: number) {
      const c = u.uCase.value, n = u.uNoz.value; if (h && h !== of) { data(u.uAngle.value).set(h.angle); data(u.uAlong.value).set(h.along); u.uAngle.value.needsUpdate = u.uAlong.value.needsUpdate = true; u.uReach.value.set(h.x0 / 1000, h.x1 / 1000); u.uSoak.value = h.tempC; } of = h;
      if (h) { h.rowsAt(t, data(c)); h.nozzleAt(t, data(n)); u.uBurn.value = t > 0 && t < h.end ? 1 : 0; } else { data(c).fill(u.uSoak.value); data(n).fill(u.uSoak.value); u.uBurn.value = 0; }
      c.needsUpdate = n.needsUpdate = true;
    },
    /** A motor that has not been fired yet is at this temperature all through. */
    rest(T: number) { if (of || u.uSoak.value === T) return; u.uSoak.value = T; this.set(null, 0); },
  };
}
export type Field = ReturnType<typeof makeField>;

/** GLSL: the computed temperature at a point p of the motor (m, in the axes of the motor). Kind 1: case; 2: nozzle; 3: charge. */
export const FIELD_GLSL = /* glsl */ `
uniform sampler2D uCase, uNoz, uPath, uAngle, uAlong; uniform vec2 uReach; uniform vec3 uRad; uniform vec4 uAx; uniform float uBurn, uSoak;
float lerpF(sampler2D s, vec2 p, ivec2 n, bool wrapY){ vec2 q = vec2(clamp(p.x, 0.0, 1.0) * float(n.x - 1), wrapY ? fract(p.y) * float(n.y) : clamp(p.y, 0.0, 1.0) * float(n.y - 1)); ivec2 i = ivec2(floor(q)); vec2 f = fract(q);
  ivec2 j = ivec2(min(i.x + 1, n.x - 1), wrapY ? (i.y + 1) % n.y : min(i.y + 1, n.y - 1));
  return mix(mix(texelFetch(s, i, 0).r, texelFetch(s, ivec2(j.x, i.y), 0).r, f.x), mix(texelFetch(s, ivec2(i.x, j.y), 0).r, texelFetch(s, j, 0).r, f.x), f.y); }
float rowF(float row, float d){ return lerpF(uCase, vec2(d, row / ${ROWS - 1}.0), ivec2(${DEPTHS}, ${ROWS}), false); }
float fieldT(vec3 p, float kind){ float r = length(p.yz);
  if (kind < 1.5) { // the row of the time at which the flame gets here, from the port or from a burning end; then the ends of the motor, and the part inside the closure
    float d = (r - uRad.x) / (uRad.y - uRad.x), b = uRad.z, q = r; if (p.x < uAx.x) { q = uRad.y * length(vec2((p.x - uAx.x) / uAx.w, r / uRad.y)); d = (q - uRad.x) / (uRad.y - uRad.x); } float de = (q - b) / (uRad.y - b);
    float s = fract(atan(p.z, p.y) / 6.2831853) * ${ANGLES}.0; int i = int(s) % ${ANGLES}; vec2 w = mix(texelFetch(uAngle, ivec2(i, 0), 0).rg, texelFetch(uAngle, ivec2((i + 1) % ${ANGLES}, 0), 0).rg, fract(s));
    float l = clamp((p.x - uReach.x) / (uReach.y - uReach.x), 0.0, 1.0) * ${ALONG - 1}.0; int n = min(int(l), ${ALONG - 2}); vec4 a = mix(texelFetch(uAlong, ivec2(n, 0), 0), texelFetch(uAlong, ivec2(n + 1, 0), 0), l - float(n));
    return mix(mix(rowF(min(mix(w.x, w.y, a.y), a.x), d), rowF(${RUNS}.0, de), a.z), rowF(${RUNS + 1}.0, d), a.w); }
  if (kind < 2.5) { float s = (p.x - uAx.y) / (uAx.z - uAx.y), w = lerpF(uPath, vec2(s, 0.0), ivec2(${PATH_N}, 1), false); return lerpF(uNoz, vec2((r - w) / 0.06, s), ivec2(${DEPTHS}, ${STATIONS}), false); }
  return uSoak; }`;

const SOLID_V = /* glsl */ `varying vec3 vP, vN, vV, vW; void main(){ vP = position; vN = normalize(normalMatrix * normal);
  #include <begin_vertex>
  #include <project_vertex>
  vV = -mvPosition.xyz; vec4 w = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    w = instanceMatrix * w; vP = w.xyz; vN = normalize(normalMatrix * mat3(instanceMatrix) * normal);
  #endif
  vW = (modelMatrix * w).xyz; }`;
const SOLID_F = /* glsl */ `varying vec3 vP, vN, vV, vW; uniform float uView, uKind, uT, uDev; uniform vec4 uFire; ${FIELD_GLSL}
float h2(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
void main(){ vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N; float e = abs(dot(N, normalize(vV)));
  if (uView < 1.5) { // infrared: temperature, with a little shape so that a cold part can still be read
    float T = uKind > 0.5 && uKind < 2.5 ? fieldT(vP, uKind) : uT; if (uKind > 3.5) T = uBurn > 0.5 ? 620.0 : uT;
    vec3 nw = normalize((vec4(N, 0.0) * viewMatrix).xyz); T += (nw.y * 3.0 + e * 4.0 - 4.0); gl_FragColor = vec4(T, 0.0, 0.0, 1.0); return; }
  if (uView < 2.5) { // ultraviolet camera: only what the flame lights
    vec3 l = uFire.xyz - vW; vec3 nw = normalize((vec4(N, 0.0) * viewMatrix).xyz); float k = uFire.w * max(0.0, dot(nw, normalize(l)) + 0.15) * 0.5 / (0.3 + dot(l, l));
    gl_FragColor = vec4(vec3(0.42, 0.22, 1.0) * k + vec3(0.004, 0.003, 0.009) * (0.4 + e), 1.0); return; }
  // UV lamp: a dark violet part, and penetrant that glows where it bleeds out of an open flaw
  vec3 c = vec3(0.035, 0.012, 0.11) * (0.25 + 0.75 * e) + vec3(0.10, 0.05, 0.28) * pow(1.0 - e, 3.0);
  if (uKind > 0.5 && uKind < 1.5 && vP.x > uAx.x && abs(length(vP.yz) - uRad.y) < 0.0004) { float s = (atan(vP.z, vP.y) - 0.98) * uRad.y, x = vP.x * 0.46 / -uAx.x; // the flaw covers the same share of any case
    c += vec3(0.02, 0.05, 0.015) * exp(-s * s / 9e-6); // the weld seam holds a little of the wash
    float on = smoothstep(-0.27, -0.25, x) * smoothstep(0.13, 0.10, x), wob = (n2(vec2(x * 60.0, 3.0)) - 0.5) * 0.0024, w = (0.0004 + 0.0021 * uDev * n2(vec2(x * 150.0, 8.0)));
    float d = abs(s - wob); c += vec3(0.32, 1.9, 0.22) * on * uDev * (exp(-d * d / (w * w)) + 0.16 * exp(-d / 0.004)) * (0.45 + 0.8 * n2(vec2(x * 90.0, 1.0)));
    c += vec3(0.12, 0.7, 0.1) * step(0.9988, h2(floor(vec2(x, s) * 420.0))) * uDev; }
  gl_FragColor = vec4(c, 1.0); }`;

const NOZZLE = ['throat', 'cone', 'closure', 'bolts', 'seal'];
/** Put a scene in a sensor view, or back. Called on every frame of a sensor view, so that new pieces are caught too. */
export function applyView(scene: THREE.Object3D, view: View, F: Field, warm: { ground: number; lamp: number }) {
  const id = VIEW_ID[view];
  scene.traverse((o) => {
    const m = o as THREE.Mesh, U = m.userData; if (!(m.material || (o as THREE.LineSegments).isLine)) return;
    const own = ((U.plain ?? m.material) as THREE.ShaderMaterial).uniforms?.uView;
    if (own) { own.value = id; return; }
    if (view === 'normal') { if (U.plain) { m.material = U.plain; delete U.plain; } if (U.off) { o.layers.enable(0); delete U.off; } return; }
    const mat = (U.plain ?? m.material) as THREE.MeshStandardMaterial;
    if ((mat as unknown as THREE.ShaderMaterial).isShaderMaterial || !m.isMesh || mat.transparent) { if (!U.off) { U.off = true; o.layers.disable(0); } return; }
    if (!U.plain) {
      const part = U.part as string | undefined, kind = part === 'case' || part === 'insulation' ? 1 : part && NOZZLE.includes(part) ? 2 : part === 'charge' ? (mat.emissive ? (mat.emissive.r > 0.5 ? 4 : 3) : 4) : 0;
      U.plain = mat; m.material = new THREE.ShaderMaterial({ vertexShader: SOLID_V, fragmentShader: SOLID_F, side: mat.side, uniforms: { ...F.u, uView: { value: id }, uKind: { value: kind }, uT: { value: 20 } } });
      U.lit = (mat as unknown as THREE.MeshBasicMaterial).isMeshBasicMaterial;
    }
    const s = (m.material as THREE.ShaderMaterial).uniforms; s.uView.value = id;
    s.uT.value = U.hot !== undefined ? U.hot : U.lit ? warm.lamp : U.chunk ? 300 + 60 * mat.emissiveIntensity : U.part ? F.u.uSoak.value : warm.ground;
  });
}
/** Remove the sensor materials of parts that are about to be thrown away. */
export const dropView = (root: THREE.Object3D) => root.traverse((o) => { const m = o as THREE.Mesh, U = m.userData; if (U.plain) { (m.material as THREE.Material).dispose(); m.material = U.plain; delete U.plain; } });

/** Light from hot carbon and graphite, added to a normal material: it glows where the computed temperature is high. */
export function glowing(m: THREE.MeshStandardMaterial, F: Field) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, F.u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMot;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMot = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vMot; uniform float uGlowK;${FIELD_GLSL}`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { float T = fieldT(vMot, 2.0), k = clamp((T - 520.0) / 1500.0, 0.0, 1.0); totalEmissiveRadiance += (mix(vec3(1.0, 0.13, 0.015), vec3(1.0, 0.55, 0.2), k) * k * k * 8.0 + vec3(1.0, 0.1, 0.01) * k * 0.6) * uGlowK; }`);
  };
  m.customProgramCacheKey = () => 'glow'; m.needsUpdate = true;
}

/** An iron-bow palette: position on the scale, colour. */
const STOPS: [number, number[]][] = [[0, [0, 0, 0.03]], [0.15, [0.07, 0.01, 0.3]], [0.32, [0.4, 0.02, 0.56]], [0.48, [0.74, 0.13, 0.48]], [0.64, [0.93, 0.36, 0.14]], [0.8, [1, 0.64, 0.03]], [0.92, [1, 0.88, 0.38]], [1, [1, 1, 0.94]]];
const f1 = (v: number) => v.toFixed(3), IRON = `vec3 iron(float x){ vec3 c = vec3(${STOPS[0][1].map(f1).join()}); ${STOPS.slice(1).map(([b, q], i) => `c = mix(c, vec3(${q.map(f1).join()}), clamp((x - ${f1(STOPS[i][0])}) / ${f1(b - STOPS[i][0])}, 0.0, 1.0));`).join(' ')} return c; }`;

/** The last pass of a sensor view: signal to colour. */
export const SENSOR = {
  uniforms: { tDiffuse: { value: null }, uMode: { value: 1 }, uSpan: { value: new THREE.Vector2(-20, 3000) }, uLog: { value: 1 }, uT: { value: 0 }, uPx: { value: new THREE.Vector2(1, 1) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: /* glsl */ `uniform sampler2D tDiffuse; uniform float uMode, uLog, uT; uniform vec2 uSpan, uPx; varying vec2 vUv;
    ${IRON}
    float hash(vec2 p){ return fract(sin(dot(p + fract(uT) * 71.3, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb;
      if (uMode < 1.5) { float T = (c.r * 2.0 + texture2D(tDiffuse, vUv + vec2(uPx.x, 0.0)).r + texture2D(tDiffuse, vUv - vec2(uPx.x, 0.0)).r + texture2D(tDiffuse, vUv + vec2(0.0, uPx.y)).r + texture2D(tDiffuse, vUv - vec2(0.0, uPx.y)).r) / 6.0;
        float x = uLog > 0.5 ? log(1.0 + max(T - uSpan.x, 0.0) / 40.0) / log(1.0 + (uSpan.y - uSpan.x) / 40.0) : (T - uSpan.x) / (uSpan.y - uSpan.x); gl_FragColor = vec4(iron(x + (hash(gl_FragCoord.xy) - 0.5) * 0.012), 1.0); return; }
      c = 1.0 - exp(-c * 1.5); c += (hash(gl_FragCoord.xy) - 0.5) * (uMode < 2.5 ? 0.02 : 0.012); vec2 v = vUv - 0.5; gl_FragColor = vec4(pow(max(c, 0.0), vec3(0.4545)) * (1.0 - dot(v, v) * 0.5), 1.0); }`,
};
/** The palette of the infrared view, for its legend. */
export const iron = (x: number) => { let i = 1; while (i < STOPS.length - 1 && x > STOPS[i][0]) i++; const [a, p] = STOPS[i - 1], [b, q] = STOPS[i], k = Math.min(1, Math.max(0, (x - a) / (b - a))); return p.map((v, n) => v + k * (q[n] - v)); };
/** Where a temperature sits on a scale from `lo` to `hi`, 0–1: a logarithmic one for all temperatures, or a plain one for the case. The shader above uses the same. */
export const onScale = (T: number, [lo, hi]: readonly [number, number], log: boolean) => (log ? Math.log(1 + Math.max(0, T - lo) / 40) / Math.log(1 + (hi - lo) / 40) : (T - lo) / (hi - lo));
/** The temperature at a share x of such a scale, rounded for a label. */
export const scaleAt = (x: number, [lo, hi]: readonly [number, number], log: boolean) => { const T = log ? lo + 40 * ((1 + (hi - lo) / 40) ** x - 1) : lo + x * (hi - lo), k = Math.abs(T) >= 200 ? 100 : 10; return `${x === 0 || x === 1 || !log ? Math.round(T) : k * Math.round(T / k)}`.replace('-', '−'); };
