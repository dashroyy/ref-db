// What flies, glows and drifts in the hall: sparks, the arc of a welding torch, its smoke, drops of a cutting fluid. Nothing here is stored from one picture to the next: where each
// spark is follows from the clock and from its number, so the pictures are the same however fast the computer is.
import * as THREE from 'three';
import { rng } from '../materials.ts';

const quad = (n: number, seed: number) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const r = rng(seed); g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: 4 * n }, r), 4)); g.instanceCount = n; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e3); return g; };
const mesh = (g: THREE.BufferGeometry, m: THREE.Material, order = 5) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; o.visible = false; return o; };

/** Sparks or drops that leave a point which itself moves along x, fall, and jump once on the floor. `hot`: they glow and cool; otherwise they are drops that catch the light. */
export function makeSpray(n: number, o: { seed?: number; hot: boolean; life: number; /** m/s */ speed: number; /** the mean way that they go */ way: readonly [number, number, number]; /** how far they part from it, 0–1 */ wide: number; /** m */ thick: number; color?: number }) {
  const u = { uT: { value: 0 }, uFrom: { value: new THREE.Vector3() }, uDrift: { value: 0 }, uK: { value: 1 }, uFloor: { value: 0.004 }, uWay: { value: new THREE.Vector3(...o.way).normalize() }, uC: { value: new THREE.Color(o.color ?? 0xffffff) } };
  const m = new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: o.hot ? THREE.AdditiveBlending : THREE.NormalBlending, vertexShader: /* glsl */ `attribute vec4 aSeed; uniform float uT, uDrift, uK, uFloor; uniform vec3 uFrom, uWay; varying vec2 vQ; varying float vAge, vOn;
      vec3 at(float a, vec3 v, float x){ vec3 p = vec3(uFrom.x - uDrift * x, uFrom.y, uFrom.z) + v * a * (1.0 - 0.22 * a) + vec3(0.0, -4.9 * a * a, 0.0); float d = p.y - uFloor; if (d < 0.0) { p.y = uFloor + min(0.09, -d * 0.35) * abs(sin(min(-d * 9.0, 9.4))) * exp(d * 1.6); } return p; }
      void main(){ float life = ${o.life.toFixed(2)} * (0.35 + 0.65 * aSeed.x), c = uT / life + aSeed.w * 31.0, age = fract(c) * life, k = floor(c); vec3 h = fract(sin(vec3(k * 12.99, k * 78.23, k * 37.72) + aSeed.xyz * 437.58) * 43758.5453); vOn = step(aSeed.y, uK);
        vec3 v = normalize(uWay + ${o.wide.toFixed(2)} * (h * 2.0 - 1.0)) * ${o.speed.toFixed(2)} * (0.25 + 0.75 * h.x * h.x + 0.2 * h.y); vec3 a = at(age, v, age), b = at(max(0.0, age - ${o.hot ? '0.022' : '0.014'}), v, age); vec4 A = viewMatrix * vec4(a, 1.0), B = viewMatrix * vec4(b, 1.0); vec2 d = A.xy - B.xy; float l = length(d); d = l > 1e-5 ? d / l : vec2(0.0, 1.0); float w = max(${(o.thick / 2).toFixed(5)}, 0.00055 * -A.z);
        vec4 p = mix(B, A, position.y * 0.5 + 0.5); p.xy += (vec2(-d.y, d.x) * position.x + d * position.y) * w; vQ = position.xy; vAge = age / life; gl_Position = projectionMatrix * p; if (vOn < 0.5) gl_Position = vec4(0.0, 0.0, 9.0, 1.0); }`,
    fragmentShader: o.hot ? 'varying vec2 vQ; varying float vAge, vOn; void main(){ float f = (1.0 - vQ.x * vQ.x) * (0.35 + 0.65 * smoothstep(-1.0, 0.8, vQ.y)), c = 1.0 - vAge; gl_FragColor = vec4(mix(vec3(1.0, 0.16, 0.02), vec3(1.0, 0.62, 0.28), c) * f * 11.0 * c * sqrt(c), 1.0); }'
      : 'uniform vec3 uC; varying vec2 vQ; varying float vAge, vOn; void main(){ float f = 1.0 - vQ.x * vQ.x; gl_FragColor = vec4(uC * (0.5 + 0.9 * smoothstep(0.2, 0.9, f)), 0.6 * f * (1.0 - vAge * vAge)); }' });
  const e = mesh(quad(n, o.seed ?? 3), m); return { mesh: e, u, set(t: number, from: readonly [number, number, number], drift: number, k = 1) { u.uT.value = t; u.uFrom.value.set(...from); u.uDrift.value = drift; u.uK.value = k; } };
}

/** The light of an arc: a hard core, a wide glow, and rays that flicker. It turns to the camera and lies a little in front of what it burns on. */
export function makeArc() {
  const u = { uT: { value: 0 }, uK: { value: 1 }, uSize: { value: 0.2 }, uC: { value: new THREE.Color(0.62, 0.78, 1) } }, m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending,
    vertexShader: 'uniform float uSize; varying vec2 vQ; void main(){ vQ = position.xy; vec4 p = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); p.xyz *= 1.0 - 0.10 * uSize / max(0.1, -p.z) * 2.0; p.xy += position.xy * uSize; gl_Position = projectionMatrix * p; }',
    fragmentShader: /* glsl */ `uniform float uT, uK; uniform vec3 uC; varying vec2 vQ; void main(){ float r = length(vQ); if (r > 1.0) discard; float a = atan(vQ.y, vQ.x), f = 0.86 + 0.14 * sin(uT * 173.0) * sin(uT * 97.0), ray = pow(0.5 + 0.5 * sin(a * 6.0 + 1.3), 18.0) + 0.45 * pow(0.5 + 0.5 * sin(a * 10.0 + uT * 3.0), 26.0), e = 1.0 - smoothstep(0.55, 1.0, r);
      vec3 c = vec3(1.0) * 90.0 * exp(-r * r / 0.0011) + uC * (2.2 * exp(-r / 0.050) + 0.20 * exp(-r / 0.17)) + uC * ray * 1.0 * exp(-r / 0.13); gl_FragColor = vec4(c * e * uK * f, 1.0); }` });
  return { mesh: mesh(new THREE.PlaneGeometry(2, 2), m, 7), u };
}

/** Thin smoke that rises from a point, lit from below by what makes it. */
export function makeWisp(n = 26, seed = 8) {
  const u = { uT: { value: 0 }, uFrom: { value: new THREE.Vector3() }, uDrift: { value: 0 }, uK: { value: 0.1 }, uLit: { value: new THREE.Color(1, 1, 1) }, uTo: { value: new THREE.Vector3(-0.1, 0.5, -0.25) }, uSize: { value: 0.1 } }, m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: 'attribute vec4 aSeed; uniform float uT, uDrift, uSize; uniform vec3 uFrom, uTo; varying vec2 vQ; varying float vAge; varying vec4 vS; void main(){ float life = 1.7 + 0.9 * aSeed.x, c = uT / life + aSeed.w * 17.0, a = fract(c); vAge = a; vS = aSeed + floor(c) * 0.37; float s = a * life; vec3 p = vec3(uFrom.x - uDrift * s, uFrom.yz) + uTo * s * (0.75 + 0.5 * aSeed.y) + 0.10 * a * vec3(sin(s * 2.1 + aSeed.x * 40.0), 0.0, cos(s * 1.7 + aSeed.y * 40.0)); vec4 q = viewMatrix * vec4(p, 1.0); q.xy += position.xy * uSize * (0.25 + 2.1 * a); vQ = position.xy; gl_Position = projectionMatrix * q; }',
    fragmentShader: 'uniform float uK; uniform vec3 uLit; varying vec2 vQ; varying float vAge; varying vec4 vS; float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec4 h = fract(sin(vec4(dot(i, vec2(12.99, 78.23)), dot(i + vec2(1.0, 0.0), vec2(12.99, 78.23)), dot(i + vec2(0.0, 1.0), vec2(12.99, 78.23)), dot(i + 1.0, vec2(12.99, 78.23)))) * 43758.5453); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); } void main(){ float r = length(vQ), n = 0.6 * n2(vQ * 1.7 + vS.xy * 19.0) + 0.4 * n2(vQ * 3.9 + vS.zw * 23.0); float a = smoothstep(1.0, 0.15, r + 0.7 * (n - 0.5)) * smoothstep(0.0, 0.12, vAge) * (1.0 - vAge) * uK; gl_FragColor = vec4(uLit * mix(1.6, 0.75, vAge), a); }' });
  return { mesh: mesh(quad(n, seed), m, 6), u };
}
