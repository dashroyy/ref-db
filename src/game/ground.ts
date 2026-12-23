// The ground of the test range: a concrete apron with joints, stains and puddles, gravel round it and dry grass beyond. One
// shader draws all of it in metres, from noise at scales that do not fit into each other, so no tile repeats and nothing has to
// be downloaded. Three layers of hills close the view. The mirrored picture lies over the apron only, the one place that is wet.
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { noise, normalMap, rng, texture } from './materials.ts';

const X0 = -16, X1 = 30, Z0 = -5.4, Z1 = 12; // the apron, m

export function makeGround(scene: THREE.Scene) {
  const S = 512, fine = noise(S, 40, 3, 32), broad = noise(S, 5, 5, 31);
  const nor = normalMap(fine, S, 1.3), n8 = nor.image.data as Uint8Array, tile = texture(S, (i) => [broad[i], fine[i], n8[4 * i] / 255, n8[4 * i + 1] / 255]); nor.dispose(); tile.anisotropy = 4; // wide patches, fine grain, and the slope of the grain, in one read
  const u = { uTile: { value: tile }, uJet: { value: new THREE.Vector4(0.71, 0, 0, 1) }, uDamp: { value: 1 } }; // uJet: x of the exit, x of the middle of the motor, burn mark of a burst, size of the jet
  const LAND = /* glsl */ `uniform sampler2D uTile; uniform float uDamp;
    float onApron(vec2 p){ vec2 a = min(p - vec2(${X0}.0, ${Z0}), vec2(${X1}.0, ${Z1}.0) - p), b = min(p - vec2(-12.4, -11.2), vec2(-5.6, -5.0) - p); return max(min(a.x, a.y), min(b.x, b.y)); } // m inside the edge of the concrete; the bunker has a pad of its own
    float patch_; float puddle(vec2 p){ patch_ = texture2D(uTile, mat2(0.8, 0.6, -0.6, 0.8) * p / 9.3 + 0.41).r; float n = 0.6 * texture2D(uTile, p / 12.7).r + 0.4 * patch_; return smoothstep(0.0, 0.10, n - 0.612 + 0.050 * uDamp); }`;
  const groundM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 });
  groundM.onBeforeCompile = (q) => {
    Object.assign(q.uniforms, u);
    q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vLand;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLand = vec2(position.x, -position.y);');
    q.fragmentShader = q.fragmentShader.replace('#include <common>', /* glsl */ `#include <common>
      varying vec2 vLand; uniform vec4 uJet; ${LAND}
      float any2(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float line(float d, float w, float px){ return (1.0 - smoothstep(w - 0.5 * px, w + 0.8 * px, d)) * min(1.0, 2.0 * w / px); }`)
      .replace('#include <map_fragment>', /* glsl */ `
      vec2 P = vLand; float away = length(vViewPosition), px = max(length(vec2(dFdx(P.x), dFdy(P.x))), length(vec2(dFdx(P.y), dFdy(P.y)))) + 1e-5, inside = onApron(P), rough = 1.0, bumpy, wet = 0.0, sheen = 0.0; vec2 slope;
      vec4 near_ = texture2D(uTile, P / 2.3); float wide = texture2D(uTile, mat2(0.6, -0.8, 0.8, 0.6) * P / 19.0).r; vec3 col;
      if (inside + 0.10 * (near_.g - 0.5) > 0.0) { // concrete, cast in slabs of 3 m
        vec2 cell = floor(P / 3.0), e = (0.5 - abs(fract(P / 3.0) - 0.5)) * 3.0; float d = min(e.x, e.y);
        wet = puddle(P); col = vec3(0.240, 0.235, 0.222) * (0.88 + 0.24 * any2(cell)) * (0.70 + 0.60 * patch_) * (0.84 + 0.32 * near_.g);
        col *= 1.0 - 0.45 * smoothstep(0.56, 0.72, near_.r) * smoothstep(0.50, 0.62, wide); // old stains
        col *= 1.0 - 0.30 * exp(-d / 0.05) - 0.55 * line(d, 0.006, px); // dirt gathers along the joints
        vec2 r = abs(P - vec2(2.6, 0.0)) - vec2(7.4, 2.9); float stripe = line(abs(max(r.x, r.y)), 0.045, px) * smoothstep(0.30, 0.52, near_.g + 0.35 * near_.r); // the painted line round the stand
        col = mix(col, vec3(0.42, 0.30, 0.07) * (0.7 + 0.5 * near_.g), 0.75 * stripe);
        vec2 s = (P - vec2(uJet.x + 3.6 * uJet.w, 0.0)) / (vec2(4.6, 1.25) * uJet.w), b = (P - vec2(uJet.y, 0.0)) / vec2(2.3, 1.8); // soot under the jet, and the mark of a burst
        col *= 1.0 - 0.62 * exp(-dot(s, s)) * (0.6 + 0.8 * patch_) - 0.80 * uJet.z * smoothstep(1.15, 0.25, length(b) * (0.72 + 0.56 * near_.r));
        sheen = smoothstep(0.55, 0.9, wet); col *= 1.0 - (0.16 + 0.30 * uDamp) * smoothstep(0.0, 0.45, wet); rough = mix(0.92 - 0.25 * (near_.g - 0.5), 0.30, sheen); slope = near_.ba; bumpy = 0.24 * (1.0 - sheen) * exp(-away * 0.09); // the rim of a puddle is damp and dark before it shines
      } else {
        vec4 pebbles = texture2D(uTile, P / 0.83); float stones = pebbles.g, out_ = -inside + 2.4 * (wide - 0.5) + 0.8 * (near_.r - 0.5), green = smoothstep(1.5, 3.4, out_), clump = smoothstep(0.36, 0.66, near_.r * 0.6 + stones * 0.4);
        vec3 gravel = vec3(0.205, 0.192, 0.170) * (0.35 + 1.3 * stones), grass = mix(vec3(0.115, 0.095, 0.058), mix(vec3(0.060, 0.078, 0.030), vec3(0.150, 0.138, 0.062), smoothstep(0.38, 0.62, wide)), clump) * (0.62 + 0.76 * stones);
        col = mix(gravel, grass, green) * (0.80 + 0.40 * near_.r); slope = pebbles.ba; bumpy = 1.1 * exp(-away * 0.05);
      }
      diffuseColor.rgb = col;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough;')
      .replace('#include <normal_fragment_maps>', '{ vec2 n = (slope * 2.0 - 1.0) * bumpy; normal = normalize((viewMatrix * vec4(n.x, 1.0, n.y, 0.0)).xyz); }')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor *= mix(0.35, 1.0, sheen * sheen);');
  };
  const ground = new THREE.Mesh(new THREE.CircleGeometry(150, 72), groundM); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; ground.renderOrder = 1; scene.add(ground); // ground, hills and sky are drawn last, near to far, so that nothing hidden is worked out

  const mirror = new Reflector(new THREE.PlaneGeometry(X1 - X0, Z1 - Z0), {
    textureWidth: 960, textureHeight: 540, clipBias: 0.002, multisample: 0,
    shader: {
      name: 'WetGround', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uTile: u.uTile, uDamp: u.uDamp },
      vertexShader: 'uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW; void main(){ vUv = textureMatrix * vec4(position, 1.0); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: /* glsl */ `uniform sampler2D tDiffuse; varying vec4 vUv; varying vec3 vW; ${LAND}
        void main(){ float w = smoothstep(0.55, 0.9, puddle(vW.xz)), d = length(cameraPosition - vW), F = 0.03 + 0.97 * pow(1.0 - max((cameraPosition.y - vW.y) / d, 0.0), 5.0), k0 = F * mix(0.13 * uDamp, 1.0, w) * exp(-d * 0.028) * smoothstep(0.0, 0.5, onApron(vW.xz)); if (k0 < 0.002) discard;
          vec2 n = texture2D(uTile, vW.xz / 1.7).ba - 0.5, uv = vUv.xy / vUv.w; float rough = mix(0.055, 0.004, w); vec3 c = vec3(0.0); float s = 0.0;
          for (int i = -2; i <= 2; i++){ float f = float(i) / 2.0, k = 1.0 - 0.6 * f * f; c += k * min(texture2D(tDiffuse, uv + n * rough * 1.6 + vec2(f * 0.25, f) * rough).rgb, vec3(24.0)); s += k; }
          gl_FragColor = vec4(c / s * k0, 1.0); }`,
    },
  });
  const mm = mirror.material as THREE.ShaderMaterial; mm.transparent = true; mm.blending = THREE.AdditiveBlending; mm.depthWrite = false; mm.uniforms.uTile = u.uTile; mm.uniforms.uDamp = u.uDamp; // the reflector copies its uniforms
  mirror.rotation.x = -Math.PI / 2; mirror.position.set((X0 + X1) / 2, 0.004, (Z0 + Z1) / 2); mirror.renderOrder = 1; scene.add(mirror);

  // Hills all round, the far ones higher and closer to the colour of the sky, and a dark edge of trees at their foot
  const ridge = (R: number, base: number, high: number, waves: number, seed: number, rag: number) => {
    const N = rag > 1 ? 1500 : 540, r = rng(seed), a = [1, 1.7, 2.9, 5.3, 9.1].map((f) => [Math.round(f * waves), r() * 6.28, (0.55 + 0.45 * r()) / f ** 0.9]), sum = a.reduce((s, q) => s + q[2], 0), pos: number[] = [], nor: number[] = [], col: number[] = [], idx: number[] = [];
    const top = Array.from({ length: N }, (_, i) => { const t = (i / N) * 2 * Math.PI; return base + high * (0.5 + 0.5 * a.reduce((s, [f, p, k]) => s + k * Math.sin(f * t + p), 0) / sum) ** 1.3 + rag * (0.45 * r() + 0.55 * Math.abs(Math.sin(i * 0.31) * Math.sin(i * 0.113 + 1))); }); // rag: the crowns of the trees
    for (let i = 0; i <= N; i++) { const t = (i / N) * 2 * Math.PI, h = top[i % N], slope = (top[(i + 2) % N] - top[(i + N - 2) % N]) * 0.16; for (const [k, c] of [[0, 1.16], [0.55, 1 + slope], [1, 0.94 + slope]]) { pos.push(R * Math.cos(t), -1.5 + (h + 1.5) * k, R * Math.sin(t)); nor.push(-0.8 * Math.cos(t), 0.6, -0.8 * Math.sin(t)); col.push(c, c, c); } }
    for (let i = 0; i < N; i++) for (const k of [0, 1]) { const q = 3 * i + k; idx.push(q, q + 1, q + 3, q + 1, q + 4, q + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
    const m = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }), o = new THREE.Mesh(g, m); o.userData.hot = 9; o.renderOrder = 2 + seed / 100; scene.add(o); return m;
  };
  const hills = [ridge(96, 0.2, 1.3, 7, 21, 1.3), ridge(122, 1.0, 8, 4, 22, 0.35), ridge(140, 3.5, 12, 3, 23, 0), ridge(158, 8, 17, 2, 24, 0)];
  return {
    mirror, u,
    /** The colours of the trees and the three ridges, and how wet the apron is (1 after rain, 0 nearly dry). */
    world(colours: readonly number[], damp: number) { hills.forEach((m, i) => m.color.set(colours[i])); u.uDamp.value = damp; },
  };
}
