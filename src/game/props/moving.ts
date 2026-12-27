// What moves or shines among the things on the range: the flag, the glass of the beacon and its glow, the lamp on the cabinet, the birds, the shimmer of heat over a nozzle that has
// just burned, and the soft shade under what stands too far out for the shadow map. Nothing here keeps a state from one picture to the next except what it is told. Metres.
import * as THREE from 'three';
import { weather } from '../kit.ts';
import { rng } from '../materials.ts';
import { RACK } from './things.ts';

/** Paint, galvanised steel, rubber, glass and concrete in one material: the colour of a part lies in its vertices, and its roughness beside it (hall/kit.ts). */
export function bodyMaterial() {
  const m = new THREE.MeshStandardMaterial({ map: weather(0.45), metalness: 0.04 });
  m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 tint; varying vec4 vTint;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTint = vec4(tint.rgb * tint.rgb, tint.a);'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vTint;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= vTint.rgb;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = vTint.a;'); };
  m.customProgramCacheKey = () => 'props'; return m;
}

/** The red flag: cloth that hangs when it is calm, stands out and runs in waves when it blows. Its hoist is at x = 0, and it flies along +x. */
export function makeFlag(long = 1.3, high = 0.82) {
  const u = { uT: { value: 0 }, uRise: { value: 0.3 } }, g = new THREE.PlaneGeometry(long, high, 14, 5).translate(long / 2, 0, 0), m = new THREE.MeshStandardMaterial({ color: 0xa3160d, roughness: 0.86, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); const wave = `float fx = position.x, fw = 0.5 * sin(fx * 5.2 - uT * (2.4 + 5.0 * uRise) + position.y * 1.7) + 0.25 * sin(fx * 9.1 - uT * 7.3 + 1.0), fa = 0.15 * fx * (0.2 + 0.8 * uRise);`;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT, uRise;').replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${wave} objectNormal = normalize(vec3(-fa * (2.6 * cos(fx * 5.2 - uT * (2.4 + 5.0 * uRise) + position.y * 1.7) + 2.3 * cos(fx * 9.1 - uT * 7.3 + 1.0)), 0.0, 1.0));`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed.z += fw * fa; float hang = (1.0 - uRise) * fx; transformed.y -= hang * (0.50 + 0.22 * fx / ${long.toFixed(2)}); transformed.x -= hang * 0.42;`); };
  m.customProgramCacheKey = () => 'props-flag'; const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; return { mesh, u };
}

/** The beacon: a red glass that is brightest where its turning mirror looks at the camera, and the glow of that in the air. `at`: the foot of the glass. */
export function makeBeacon(at: THREE.Vector3) {
  const u = { uA: { value: 0 }, uOn: { value: 0 }, uK: { value: 1 }, uAt: { value: at.clone().setY(at.y + 0.08) } }, head = /* glsl */ `uniform float uA, uOn, uK; uniform vec3 uAt; float facing(){ vec2 d = normalize(cameraPosition.xz - uAt.xz); return pow(max(0.0, d.x * cos(uA) + d.y * sin(uA)), 7.0); }`;
  const glass = new THREE.Mesh(new THREE.LatheGeometry([[0.066, 0], [0.066, 0.10], [0.05, 0.14], [0, 0.155]].map(([r, y]) => new THREE.Vector2(r, y)), 16).translate(at.x, at.y, at.z), new THREE.ShaderMaterial({ uniforms: u, vertexShader: `${head} varying float vF, vN; void main(){ vF = facing(); vec4 p = modelViewMatrix * vec4(position, 1.0); vN = abs(normalize(normalMatrix * normal).z); gl_Position = projectionMatrix * p; }`, fragmentShader: 'uniform float uOn, uK; varying float vF, vN; void main(){ gl_FragColor = vec4(vec3(1.0, 0.07, 0.03) * (0.035 + 0.05 * vN + uOn * uK * (0.5 + 11.0 * vF) * (0.4 + 0.6 * vN)), 1.0); }' }));
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `${head} varying vec2 v; varying float vF; void main(){ v = position.xy; vF = facing(); vec4 c = viewMatrix * vec4(uAt, 1.0); c.xy += v * (0.35 + 0.012 * -c.z); gl_Position = projectionMatrix * c; }`, fragmentShader: 'uniform float uOn, uK; varying vec2 v; varying float vF; void main(){ float r = dot(v, v), a = max(0.0, 1.0 - r); gl_FragColor = vec4(vec3(1.0, 0.10, 0.04) * uOn * uK * (0.10 + 1.6 * vF) * a * a * exp(-r * 5.0), 1.0); }' }));
  glass.frustumCulled = glow.frustumCulled = false; glow.renderOrder = 6; return { glass, glow, u };
}

/** The lamp on the cabinet: three glasses, green at the foot, amber, red on top. One of them is lit. */
export function makeLamp() {
  const parts = [0, 1, 2].map((i) => new THREE.CylinderGeometry(0.034, 0.034, RACK.each - 0.006, 14).translate(0.2, RACK.lamp + RACK.each * (i + 0.5), -0.1).toNonIndexed()), n = parts[0].attributes.position.count, g = new THREE.BufferGeometry(), p = new Float32Array(9 * n), c = new Float32Array(9 * n);
  parts.forEach((q, i) => { p.set(q.attributes.position.array, 3 * n * i); q.dispose(); }); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true }));
  const LIT = [[0.25, 3.6, 0.8], [4.2, 1.9, 0.12], [5.0, 0.28, 0.12]], OFF = [[0.012, 0.07, 0.03], [0.09, 0.05, 0.008], [0.09, 0.012, 0.008]]; let was = -2;
  return { mesh, /** Which glass is lit: 0 green, 1 amber, 2 red, −1 none. `k`: how bright, by the hour. */ set(on: number, k = 1) { const key = on + 10 * k; if (key === was) return; was = key; for (let i = 0; i < 3; i++) { const v = i === on ? LIT[i].map((x) => x * k) : OFF[i]; for (let j = 0; j < n; j++) c.set(v, 3 * (n * i + j)); } g.attributes.color.needsUpdate = true; } };
}

/** Soft shade on the ground under what stands outside the shadow map: [x, z, half length, half width, turn, how dark]. */
export function makeBlobs(list: readonly (readonly [number, number, number, number, number, number])[]) {
  const p: number[] = [], q: number[] = [], idx: number[] = [];
  list.forEach(([x, z, a, b, turn, dark], i) => { const c = Math.cos(turn), s = Math.sin(turn); for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(x + c * u * a + s * v * b, 0.007, z - s * u * a + c * v * b); q.push(u, v, dark); } idx.push(4 * i, 4 * i + 2, 4 * i + 1, 4 * i, 4 * i + 3, 4 * i + 2); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aQ', new THREE.Float32BufferAttribute(q, 3)); g.setIndex(idx);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: { uK: { value: 1 } }, vertexShader: 'attribute vec3 aQ; varying vec3 v; void main(){ v = aQ; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform float uK; varying vec3 v; void main(){ float d = length(max(abs(v.xy) - 0.45, 0.0)) / 0.55; gl_FragColor = vec4(0.0, 0.0, 0.0, uK * v.z * (1.0 - smoothstep(0.0, 1.0, d))); }' })); mesh.renderOrder = 1; return mesh;
}

/** Some birds that leave the trees and wheel away: where each is follows from the time since they rose and from its number, so the picture is the same however fast the computer is. */
export function makeBirds(n = 7, seed = 31) {
  const r = rng(seed), p: number[] = [], a: number[] = [], b: number[] = [];
  for (let i = 0; i < n; i++) { const s = [r(), r(), r(), r()], w = [r(), r(), r(), r()]; for (const [x, y, z] of [[1, 0, 0], [-1, 0, 0], [0, 1, 1], [1, 0, 0], [0, 1, -1], [-1, 0, 0]]) { p.push(x, y, z); a.push(...s); b.push(...w); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(a, 4)); g.setAttribute('aW', new THREE.Float32BufferAttribute(b, 4));
  const u = { uT: { value: -1 }, uFrom: { value: new THREE.Vector3(24, 11, -66) }, uFog: { value: new THREE.Color(0) }, uDens: { value: 0.01 }, uTone: { value: new THREE.Color(0.02, 0.021, 0.024) } };
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, vertexShader: /* glsl */ `attribute vec4 aS, aW; uniform float uT; uniform vec3 uFrom; varying float vD;
    void main(){ float t = uT - 1.3 * aS.x, live = step(0.0, t) * (1.0 - smoothstep(9.5, 11.5, uT)); t = max(t, 0.0); float v = 8.0 + 3.5 * aS.y, om = (aS.z - 0.35) * 0.42, th0 = -0.9 + 1.5 * (aW.x - 0.5), th = th0 + om * t, k = abs(om) < 0.02 ? 0.0 : 1.0;
      vec3 at = uFrom + vec3(26.0 * (aW.y - 0.5), 3.0 * aW.z, 9.0 * (aW.w - 0.5)); vec2 run = k > 0.5 ? (v / om) * vec2(sin(th) - sin(th0), cos(th0) - cos(th)) : v * t * vec2(cos(th0), sin(th0)); at.xz += run; at.y += 3.2 * (1.0 - exp(-t / 1.1)) + (0.5 + 0.7 * aS.w) * t;
      vec3 f = normalize(vec3(cos(th), 0.12, sin(th))), s = normalize(cross(f, vec3(0.0, 1.0, 0.0))), up = cross(s, f); float beat = sin(t * (15.0 + 5.0 * aW.x) + 6.28 * aS.w) * (1.0 - 0.6 * smoothstep(2.0, 5.0, t) * step(0.5, aS.y)), span = 0.30 + 0.10 * aS.z;
      vec3 q = at + live * (f * position.x * 0.13 + position.y * (s * position.z * span * (1.0 - 0.25 * beat * beat) + up * span * 0.75 * beat)); vec4 e = viewMatrix * vec4(q, 1.0); vD = length(e.xyz); gl_Position = projectionMatrix * e; }`,
    fragmentShader: 'uniform vec3 uFog, uTone; uniform float uDens; varying float vD; void main(){ float f = 1.0 - exp(-uDens * uDens * vD * vD); gl_FragColor = vec4(mix(uTone, uFog, f), 1.0); }' }));
  mesh.frustumCulled = false; mesh.visible = false; return { mesh, u };
}

/** Air that wavers over hot metal: it makes what lies behind it a little brighter and darker in streaks that rise, and adds no colour of its own. */
export function makeShimmer() {
  const u = { uT: { value: 0 }, uK: { value: 0 }, uAt: { value: new THREE.Vector3() }, uSize: { value: new THREE.Vector2(0.3, 0.6) } };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2, 1, 1), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: 'uniform vec3 uAt; uniform vec2 uSize; varying vec2 v; void main(){ v = position.xy; vec4 c = viewMatrix * vec4(uAt, 1.0); c.xy += vec2(v.x * uSize.x, (v.y + 0.82) * uSize.y); gl_Position = projectionMatrix * c; }',
    fragmentShader: /* glsl */ `uniform float uT, uK; varying vec2 v; float n1(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec4 h = fract(sin(vec4(dot(i, vec2(12.99, 78.23)), dot(i + vec2(1.0, 0.0), vec2(12.99, 78.23)), dot(i + vec2(0.0, 1.0), vec2(12.99, 78.23)), dot(i + 1.0, vec2(12.99, 78.23)))) * 43758.5453); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
      void main(){ float up = 0.5 * (v.y + 1.0), side = v.x * (1.0 + 0.9 * up) + 0.22 * sin(up * 5.0 - uT * 1.3), e = (1.0 - smoothstep(0.35, 1.0, abs(side))) * smoothstep(0.0, 0.12, up) * (1.0 - up) * (1.0 - up); float w = n1(vec2(v.x * 9.0 + 0.6 * sin(up * 7.0 - uT * 2.0), up * 5.0 - uT * 1.7)) + 0.6 * n1(vec2(v.x * 21.0, up * 11.0 - uT * 3.1)) - 0.8; gl_FragColor = vec4(vec3(0.5 + 0.16 * uK * e * w), 1.0); }` }));
  mesh.frustumCulled = false; mesh.renderOrder = 8; mesh.visible = false; return { mesh, u };
}
