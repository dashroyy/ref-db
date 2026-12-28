// The range remembers its firings until the page is opened again. Drawn, not computed: soot on the apron behind the nozzle, which grows with the seconds
// fired and with the smoke of the motor, the brown of baked concrete, a clean fan where the jet has blown the dust away, soot on the nozzle of the motor
// that fired, and dry leaves that fly off and lie elsewhere afterwards. The numbers are in lib/game/leftover.ts; the ground and the nozzle draw them in their own shaders.
import * as THREE from 'three';
import { rng } from './materials.ts';
import { baked, drift, stained, washAt, type Loose } from '../lib/game/leftover.ts';

const MANY = 260;
/** Where the wind has left leaves in small drifts: against the two long edges of the apron, x and z of the middle of each, m, and to which side of the edge they lie. A leaf that lies alone in the open looks strewn by hand. */
const DRIFTS: readonly (readonly [number, number, number])[] = [[-3.5, 8.5, 1], [4.2, 8.5, 1], [13.5, 8.5, 1], [20.5, 8.5, 1], [0.5, -4.3, -1], [9.5, -4.3, -1], [17.5, -4.3, -1]];
/** GLSL for the ground, after its fan of old burns: `uTrace` is soot, baking, how far the jet has swept, m, and the x where it began. `clean` is 1 where no dust and no leaf is left. */
export const TRACE_GLSL = /* glsl */ `if (uTrace.z > 0.0) { vec2 j = P - vec2(uTrace.w, 0.0); float l = length(j), jr = l / uJet.w; if (j.x > 0.0 && jr < 19.0) { float ja = atan(j.y, j.x), ray = texture2D(uTile, vec2(ja * 2.9 + 0.37, jr * 0.026)).r, ray2 = texture2D(uTile, vec2(ja * 9.0, jr * 0.041 + 0.3)).g, off = abs(ja) + 0.30 * (ray - 0.5);
          clean = smoothstep(0.36, 0.22, abs(ja) + 0.16 * (ray - 0.5)) * smoothstep(-0.8, 0.8, uTrace.z - l) * smoothstep(1.0, 3.0, jr); col *= 1.0 + 0.16 * clean * (0.4 + ray2);
          col = mix(col, col * vec3(0.70, 0.50, 0.36), 0.75 * uTrace.y * smoothstep(0.20, 0.02, off) * smoothstep(2.6, 4.6, jr) * smoothstep(11.0, 5.5, jr));
          col = mix(col, vec3(0.040, 0.037, 0.034), min(0.88, uTrace.x * smoothstep(0.34, 0.03, off) * smoothstep(1.4, 5.0, jr) * smoothstep(18.0, 6.0, jr) * (0.45 + 0.65 * ray + 0.45 * ray2))); } }`;

/** Soot on the outside and the lip of a nozzle: `u` is x of the exit in the axes of the motor, m, how far up it reaches, m, and how much. It is thickest at the lip and comes in streaks. */
export function sooty(m: THREE.MeshStandardMaterial, u: { uSmut: { value: THREE.Vector3 } }) {
  const was = m.onBeforeCompile, old = Object.hasOwn(m, 'customProgramCacheKey') ? m.customProgramCacheKey : () => was.toString();
  m.onBeforeCompile = (s, r) => { was.call(m, s, r); Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSmut;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSmut = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vSmut; uniform vec3 uSmut; float sh(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); } float sn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(sh(i), sh(i + vec2(1, 0)), f.x), mix(sh(i + vec2(0, 1)), sh(i + vec2(1, 1)), f.x), f.y); }`)
      .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
      if (uSmut.z > 0.0) { vec2 q = vSmut.yz / max(length(vSmut.yz), 1e-5); float up = (uSmut.x - vSmut.x) / uSmut.y, n = 0.6 * sn(vec2(q.x * 7.0 + 11.0, q.y * 7.0 + up * 1.3)) + 0.4 * sn(vec2(q.x * 19.0 + 40.0, q.y * 19.0 + up * 3.0)), k = clamp(uSmut.z * smoothstep(1.0, 0.0, up + 0.7 * (n - 0.5)) * (0.55 + 0.7 * n), 0.0, 0.94), d = 1.0 - (1.0 - k) * (1.0 - k); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.017, 0.016, 0.015), d); metalnessFactor *= 1.0 - smoothstep(0.75, 0.98, d); roughnessFactor = mix(roughnessFactor, 0.9, d); }`); };
  m.customProgramCacheKey = () => `${old.call(m)}|smut`; m.needsUpdate = true;
}

/** `ground`: the uniforms of the ground (ground.ts). */
export function makeTrace(scene: THREE.Scene, ground: { uTrace: { value: THREE.Vector4 }; uJet: { value: THREE.Vector4 } }) {
  let high = 1.25; // height of the axis of the motor, m
  const r = rng(41), smut = { uSmut: { value: new THREE.Vector3(0.7, 0.4, 0) } }, T = ground.uTrace.value;
  // a dry leaf: an oval with a point, folded along its rib and curled. Six corners
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0.10, 0, -0.35, 0.16, 0.46, 0.45, 0.10, 0.36, 1.1, 0.22, 0, 0.45, 0.06, -0.36, -0.35, 0.18, -0.46, 0, 0, 0], 3)); g.setIndex([0, 1, 6, 1, 2, 6, 2, 3, 6, 3, 4, 6, 4, 5, 6, 5, 0, 6]); g.computeVertexNormals();
  const mesh = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ roughness: 0.85, side: THREE.DoubleSide }), MANY), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), O = new THREE.Vector3(), W = new THREE.Vector3(), C = new THREE.Color(); mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = true; mesh.name = 'leaves'; scene.add(mesh);
  const L: (Loose & { size: number })[] = Array.from({ length: MANY }, (_, i) => { const near = i < 150, drift = !near && i % 5 < 2, at = DRIFTS[i % DRIFTS.length], x = near ? 2.5 + 15 * r() : drift ? at[0] + 1.7 * (r() - 0.5) : -6 + 29 * r(), z = near ? (r() + r() - 1) * (0.8 + 0.34 * x) : drift ? at[1] - at[2] * 0.3 * r() * r() : -4.2 + 12.6 * r(); return { x, y: 0.008, z, vx: 0, vy: 0, vz: 0, turn: r() * 6.28, spin: 0, lies: true, size: 0.026 + 0.022 * r() }; });
  const put = (p: (typeof L)[number], i: number) => { const f = p.lies ? 0 : Math.min(1, p.y * 6); mesh.setMatrixAt(i, M.compose(O.set(p.x, p.y, p.z), Q.setFromEuler(E.set(f * 1.3 * Math.sin(p.turn * 1.7 + i), p.turn, f * 1.1 * Math.cos(p.turn * 1.3 + 2 * i))), W.setScalar(p.size))); };
  L.forEach((p, i) => { put(p, i); mesh.setColorAt(i, C.setRGB(...(r() < 0.6 ? [0.26 + 0.1 * r(), 0.125 + 0.05 * r(), 0.024] : [0.13 + 0.05 * r(), 0.055, 0.016]) as [number, number, number])); });
  let front = 0, busy = false; const D = { x: 0.7, size: 1 };
  return {
    smut, mesh, get soot() { return T.x; },
    raise(h: number) { high = h; },
    /** Another motor, or a new one: its nozzle is clean. The marks on the ground stay. */
    clean() { smut.uSmut.value.z = 0; },
    /** `dt`: seconds of the firing, `own`: seconds for the player. `power`: thrust over the greatest. `thick`: how dense the smoke is (exhaust.ts). `x`: the exit on the range, `tip`: the same in the axes of the motor, m. `size`: of the jet. */
    step(dt: number, own: number, power: number, thick: number, x: number, tip: number, size: number) {
      D.x = x; D.size = size; smut.uSmut.value.x = tip; smut.uSmut.value.y = 0.27 * size; if (!T.z) T.w = x;
      if (power > 0.03) { const smoky = 1 - Math.exp(-0.45 * thick); if (Math.abs(T.w - D.x) > 1e-3) T.w += (D.x - T.w) * Math.min(1, dt * 0.5); T.x = stained(T.x, dt * Math.min(1, power), smoky); T.y = baked(T.y, dt, Math.min(1, power)); front = Math.min(20 * D.size, front + dt * 26 * power); T.z = Math.max(T.z, front); smut.uSmut.value.z = stained(smut.uSmut.value.z, dt * Math.min(1, power) * 2.6, 0.25 + 0.75 * smoky); busy = true; } else front = 0;
      if (!busy || own <= 0) return; let moved = false; const h = Math.min(own, 0.05); L.forEach((p, i) => { const x = p.x - D.x, w = power > 0.03 && x < front + 4 ? washAt(x, p.z, D.size, power, high) : 0; if (p.lies && w < 3) return; moved = true; drift(p, h, w, Math.sign(p.z || 1), (0.618034 * (i + 1) * (1 + Math.floor(p.turn))) % 1); put(p, i); }); if (moved) mesh.instanceMatrix.needsUpdate = true; else if (power <= 0.03) busy = false;
    },
  };
}
