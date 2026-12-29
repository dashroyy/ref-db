// The floor of the hall: power-trowelled concrete with a worn sealer, saw cuts each three metres, painted lines, tyre marks, and stains where the machines stand. On medium and
// above it mirrors the hall softly, as such a floor does: most where it is seen at a low angle, and less where it is worn.
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { HALL, type HallPlan } from '../../lib/game/hallplan.ts';
import type { Surface } from './surface.ts';

const AREAS = 16;
export function makeFloor(S: Surface) {
  const u = { uAreas: { value: Array.from({ length: AREAS }, () => new THREE.Vector4(0, 0, -1, 0)) }, uKinds: { value: new Array(AREAS).fill(0) as number[] }, uGlass: { value: 1 } };
  const LOOK = /* glsl */ `
    float worn_(vec2 p){ return 0.55 * texture2D(uTile, p / 6.7 + 0.13).r + 0.45 * texture2D(uTile, mat2(0.8, 0.6, -0.6, 0.8) * p / 2.3).r; }`;
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 }); m.userData.more = u; m.userData.key = 'floor'; m.defines = { ...m.defines, OWN_WET: 1 }; /* its mirror is its own: no reflections of the screen on top (shade.ts) */
  S.take(m, false, { head: /* glsl */ `uniform vec4 uAreas[${AREAS}]; uniform float uKinds[${AREAS}], uGlass; ${LOOK}
      float strip(float d, float w, float px){ return (1.0 - smoothstep(w - 0.6 * px, w + 0.6 * px, d)) * min(1.0, 2.0 * w / px); }`,
    map: /* glsl */ `vec2 P = vHall.xz; float px = max(length(dFdx(P)), length(dFdy(P))) + 1e-5; vec4 near_ = texture2D(uTile, P / 0.83), mid_ = texture2D(uTile, mat2(0.6, -0.8, 0.8, 0.6) * P / 3.1); float wide_ = texture2D(uTile, P / 13.0 + 0.4).r, worn = worn_(P);
      vec3 col = vec3(0.235, 0.228, 0.212) * (0.80 + 0.26 * mid_.r + 0.20 * wide_) * (0.93 + 0.14 * near_.g); col *= 1.0 - 0.16 * smoothstep(0.55, 0.72, mid_.r) * smoothstep(0.42, 0.6, wide_); // cloudy, as the trowel left it
      { vec2 r = P / 1.9, c = floor(r), f = fract(r) - 0.5; float h = fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453); float a = length(f + 0.3 * vec2(h - 0.5, fract(h * 7.7) - 0.5)) * 1.9; col *= 1.0 + 0.030 * sin(a * 46.0) * smoothstep(0.62, 0.30, a) * smoothstep(0.02, 0.006, px); } // the rings of the trowel, only in glancing light
      vec2 cut = abs(fract((P + vec2(0.0, 0.6)) / 3.0 - 0.5) - 0.5) * 3.0; float joint = max(strip(cut.x, 0.0025, px), strip(cut.y, 0.0025, px)); col *= 1.0 - 0.10 * exp(-min(cut.x, cut.y) / 0.05); col *= 1.0 - 0.72 * joint;
      float rough = 0.44 + 0.30 * (worn - 0.5) + 0.12 * (near_.g - 0.5), paint = 0.0; vec3 ink = vec3(0.0);
      // tyres of a fork lift, in long bends along the aisle
      for (int i = 0; i < 3; i++) { float z0 = i == 0 ? 0.35 : i == 1 ? 1.7 : 2.2, o = P.y - z0 - (0.25 + 0.2 * float(i)) * sin(P.x * (0.21 + 0.07 * float(i)) + float(i) * 2.0), a = abs(abs(o) - 0.48) - 0.07; col *= 1.0 - (i == 1 ? 0.17 : 0.11) * (1.0 - smoothstep(-0.03, 0.035, a)) * smoothstep(0.32, 0.62, mid_.r + 0.4 * (near_.g - 0.4)); }
      // lines: the aisle in yellow, the areas of the stations in white, a hatched area in front of what must stay free
      float chip = smoothstep(0.30, 0.44, near_.g * 0.55 + mid_.r * 0.45 + 0.10 * (worn - 0.5));
      for (int i = 0; i < 2; i++) { float d = abs(P.y - (i == 0 ? ${HALL.aisle[0].toFixed(2)} : ${HALL.aisle[1].toFixed(2)})); float s = strip(d, 0.05, px); paint = max(paint, s); ink = mix(ink, vec3(0.62, 0.36, 0.022), s); }
      for (int i = 0; i < ${AREAS}; i++) { vec4 a = uAreas[i]; if (a.z <= 0.0) continue; vec2 d = abs(P - a.xy) - a.zw; float o = max(d.x, d.y); if (o > 0.08) continue; float s = strip(abs(o), 0.035, px), k = uKinds[i]; if (k > 0.5 && o < 0.0) { float w = fract((P.x + P.y) / 0.42), ha = (1.0 - smoothstep(0.32, 0.32 + px * 3.0, abs(w - 0.5) * 2.0)); s = max(s, ha); } vec3 c = k > 0.5 ? vec3(0.62, 0.36, 0.022) : vec3(0.60, 0.60, 0.56); ink = mix(ink, c, s); paint = max(paint, s); }
      paint *= 0.90 * chip; col = mix(col, ink * (0.80 + 0.30 * near_.g), paint); rough = mix(rough, 0.50, paint);
      float under_ = underAt(P); col *= mix(0.80, 1.0, smoothstep(0.35, 0.95, under_ + 0.35 * (mid_.r - 0.5))); // oil and dust gather round the machines
      { float d = texture2D(uTile, P / 1.7 + 0.77).r * 0.6 + 0.4 * near_.r; col *= 1.0 - 0.30 * smoothstep(0.70, 0.78, d) * smoothstep(0.98, 0.7, under_); rough -= 0.12 * smoothstep(0.70, 0.78, d) * smoothstep(0.98, 0.7, under_); }
      vec2 slope = (near_.ba - 0.5) * 0.10 * smoothstep(0.03, 0.004, px) + (mid_.ba - 0.5) * 0.02; diffuseColor.rgb = col;`,
    after: 'reflectedLight.indirectSpecular *= mix(1.0, 0.12, uGlass);', vertex: ['', ''] });
  { const was = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { was.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(rough, 0.2, 0.9);').replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(slope.x, 1.0, slope.y, 0.0)).xyz);'); }; }
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
  const mirror = new Reflector(new THREE.PlaneGeometry(1, 1), { textureWidth: 960, textureHeight: 540, clipBias: 0.001, multisample: 0, shader: {
    name: 'HallFloor', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uTile: S.u.uTile, uDim: S.u.uDim },
    vertexShader: 'uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW; void main(){ vUv = textureMatrix * vec4(position, 1.0); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */ `uniform sampler2D tDiffuse, uTile; varying vec4 vUv; varying vec3 vW; ${LOOK}
      void main(){ vec2 P = vW.xz; float d = length(cameraPosition - vW), cosE = max((cameraPosition.y - vW.y) / d, 0.0), F = 0.035 + 0.80 * pow(1.0 - cosE, 4.2), worn = worn_(P); vec4 t = texture2D(uTile, P / 0.83); float k = F * mix(1.15, 0.42, smoothstep(0.34, 0.66, worn)) * (0.85 + 0.3 * t.g);
        vec2 cut = abs(fract((P + vec2(0.0, 0.6)) / 3.0 - 0.5) - 0.5) * 3.0; float px = max(length(dFdx(P)), length(dFdy(P))); k *= mix(1.0, smoothstep(0.002, 0.007, min(cut.x, cut.y)), clamp(0.010 / px - 0.6, 0.0, 1.0)); if (k < 0.004) discard;
        vec2 uv = vUv.xy / vUv.w, n = (t.ba - 0.5) * 0.010; float wide = mix(0.010, 0.026, smoothstep(0.3, 0.7, worn)) * (0.6 + 1.6 / max(d, 1.0)), h = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); vec3 c = vec3(0.0); float s = 0.0; // drawn out along the way to the lamp, as on every rough floor
        for (int i = 0; i < 8; i++) { float f = (float(i) + h) / 4.0 - 1.0, q = 1.0 - 0.7 * f * f; c += q * min(textureLod(tDiffuse, uv + n + vec2(0.30 * sin(f * 9.0 + 6.28 * h), 1.5 * f) * wide, 2.0).rgb, vec3(7.0)); s += q; }
        gl_FragColor = vec4(c / s * k, 1.0); }` } });
  const mm = mirror.material as THREE.ShaderMaterial; mm.transparent = true; mm.blending = THREE.AdditiveBlending; mm.depthWrite = false; mm.uniforms.uTile = S.u.uTile; mirror.rotation.x = -Math.PI / 2; mirror.position.y = 0.0012; mirror.renderOrder = 1; const rt = mirror.getRenderTarget(); rt.texture.generateMipmaps = true; rt.texture.minFilter = THREE.LinearMipmapLinearFilter;
  mirror.camera.layers.enable(3); // and not 2: see scene.ts
  // what the floor mirrors is blurred by it: small things need not be drawn twice
  const draw = mirror.onBeforeRender; let first = () => {}, after = () => {}; mirror.onBeforeRender = (...a) => { first(); draw.apply(mirror, a); after(); };
  return {
    floor, mirror, around(before: () => void, then: () => void) { first = before; after = then; },
    lay(q: HallPlan, areas: readonly { x: number; z: number; w: number; d: number; free?: boolean }[]) { for (const o of [floor, mirror]) { o.scale.set(q.x1 - q.x0, q.z1 - q.z0, 1); o.position.x = (q.x0 + q.x1) / 2; o.position.z = (q.z0 + q.z1) / 2; o.updateMatrixWorld(); } u.uAreas.value.forEach((v, i) => { const a = areas[i]; if (a) v.set(a.x, a.z, a.w / 2, a.d / 2); else v.set(0, 0, -1, 0); u.uKinds.value[i] = a?.free ? 1 : 0; }); },
    quality(on: boolean, size: number) { mirror.visible = on; u.uGlass.value = on ? 1 : 0; rt.setSize(size, Math.round((size * 9) / 16)); },
  };
}
