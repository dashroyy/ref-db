// Rain at the range. The drops are worked out on the graphics card alone: each has a place in a box round the camera that it falls through again and again, so nothing is sent while it rains. A camera sees a drop as a
// short streak, as long as it falls while the shutter is open, and in the light that it sends on: a little of the sky, and most of what comes from a lamp or a flame behind it. Under the roof it is dry: a drop whose way
// down has crossed the roof is not drawn. A second set of small cards are the splashes on the ground and on the roof. Two draw calls, no texture. The wet ground is in ground.ts, the steam and the sky in range.ts and sky.ts.
import * as THREE from 'three';
import type { Air } from './air.ts';
import type { Roof } from '../lib/game/site.ts';
import { rng } from './materials.ts';

/** Drops and splashes for the four picture qualities. */
export const MANY = [[900, 0], [2200, 500], [5000, 1200], [9000, 2400]] as const;
/** How fast drops of 1 to 3 mm fall in still air, m/s (Gunn and Kinzer, 1949: 4.0 and 8.1). */
export const FALL = [4.0, 8.1] as const;

const LIT = /* glsl */ `uniform vec3 uLampP[3], uLampD[3], uLampC, uFlameC, uSkyC; uniform float uLampI[3], uFlameI, uAir; uniform vec4 uBody, uRoof, uRoofY; uniform vec2 uCone;
  float ahead(float c){ float q = 1.0 - 0.72 * c; return 0.10 + 0.32 / (q * q) * 0.25; } // a drop sends most of the light on, a little to the side: a lamp behind the rain shows it best
  vec3 lit(vec3 p){ vec3 e = normalize(p - cameraPosition), c = uSkyC; for (int i = 0; i < 3; i++) if (uLampI[i] > 0.0) { vec3 l = p - uLampP[i]; float r2 = dot(l, l), a = dot(l, uLampD[i]) * inversesqrt(r2); c += uLampC * uLampI[i] * smoothstep(uCone.x, uCone.y, a) * ahead(-dot(l, e) * inversesqrt(r2)) / r2; }
    if (uFlameI > 0.0) { vec3 l = p - vec3(uBody.x + clamp(p.x - uBody.x, 0.0, uBody.y), uBody.zw); float r2 = dot(l, l); c += uFlameC * uFlameI * 1.5 * ahead(-dot(l, e) * inversesqrt(r2)) / (r2 + 0.5); } return c; }
  float roofAt(float x){ return mix(uRoofY.x, uRoofY.y, (x - uRoof.x) / (uRoof.y - uRoof.x)); }
  bool dry(vec3 p, vec3 v){ float h = roofAt(p.x); if (p.y >= h) return false; vec2 q = p.xz - v.xz / v.y * (p.y - h); return q.x > uRoof.x && q.x < uRoof.y && abs(q.y) < uRoof.z; }`;
const END = /* glsl */ `if (uView > 0.5) discard;`;

export function makeRain(air: Air) {
  const r = rng(61), card = (n: number) => { const g = new THREE.InstancedBufferGeometry(), a = new Float32Array(4 * n); for (let i = 0; i < a.length; i++) a[i] = r(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aS', new THREE.InstancedBufferAttribute(a, 4)); return g; };
  const u = { ...air, uSkyC: { value: new THREE.Vector3() }, uAir: { value: 1 }, uT: { value: 0 }, uWind: { value: new THREE.Vector3() }, uTall: { value: 540 }, uOpen: { value: 1 / 60 }, uView: { value: 0 }, uRoof: { value: new THREE.Vector4(-8, 0.3, 3.55, 0) }, uRoofY: { value: new THREE.Vector4(2.9, 3.4, 0, 0) } };
  const look = (vertexShader: string, fragmentShader: string) => new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader, fragmentShader });
  const drops = new THREE.Mesh(card(MANY[3][0]), look(/* glsl */ `attribute vec4 aS; uniform float uT, uTall, uOpen; uniform vec3 uWind; varying vec3 vC; varying vec2 vQ; ${LIT}
    void main(){ float big = aS.w * aS.w, wide = fract(aS.w * 57.0) < 0.30 ? 9.0 : 30.0, fall = mix(${FALL[0].toFixed(1)}, ${FALL[1].toFixed(1)}, sqrt(aS.w)); vec3 B = vec3(wide, min(wide, 14.0), wide), v = vec3(uWind.x * 0.9, -fall, uWind.z * 0.9), o = cameraPosition - vec3(0.5 * B.x, 0.45 * B.y, 0.5 * B.z);
      vec3 p = o + mod(aS.xyz * B + v * uT - o, B); vQ = position.xy; vC = vec3(0.0); gl_Position = vec4(2.0, 2.0, 2.0, 1.0); // out of the picture
      float back = length(p.xz - cameraPosition.xz); vec3 f = p - vec3(uBody.x + clamp(p.x - uBody.x, 0.0, 2.0 * uBody.y), uBody.zw);
      if (p.y > 0.0 && back > 0.7 && !dry(p, v) && (uFlameI <= 0.0 || dot(f, f) > 0.004 * uBody.y * uBody.y)) { // in the flame a drop is steam
        vec4 a = viewMatrix * vec4(p, 1.0), b = viewMatrix * vec4(p - v * uOpen, 1.0); vec2 d = b.xy / -b.z - a.xy / -a.z; d = length(d) > 1e-6 ? normalize(d) : vec2(0.0, 1.0); float px = -a.z * 2.0 / (projectionMatrix[1][1] * uTall), w0 = 0.0006 + 0.0008 * big, w = max(w0, 0.55 * px); vec4 c = mix(a, b, position.y * 0.5 + 0.5); c.xy += vec2(d.y, -d.x) * position.x * w; gl_Position = projectionMatrix * c;
        float room = 0.5 * wide; vC = lit(p) * uAir * min(1.0, w0 / (0.55 * px) + 0.12) * smoothstep(room, 0.6 * room, back) * (wide > 10.0 ? smoothstep(3.0, 6.0, back) * 1.6 : smoothstep(1.0, 3.0, back)); } }`,
    `uniform float uView; varying vec3 vC; varying vec2 vQ; void main(){ ${END} float a = max(0.0, 1.0 - vQ.x * vQ.x) * (0.35 + 0.65 * max(0.0, 1.0 - vQ.y * vQ.y)); gl_FragColor = vec4(vC * a, 1.0); }`));
  const splash = new THREE.Mesh(card(MANY[3][1]), look(/* glsl */ `attribute vec4 aS; uniform float uT, uTall; uniform vec3 uWind; varying vec3 vC; varying vec3 vQ; ${LIT}
    void main(){ float t = uT * (4.5 + 2.0 * aS.w) + aS.z * 17.0, n = floor(t), age = t - n; vec2 h = fract(vec2(aS.x + n * 0.754877, aS.y + n * 0.569840)); float R = 3.0 + 15.0 * aS.z; vec3 fwd = -vec3(viewMatrix[0][2], 0.0, viewMatrix[2][2]); fwd = normalize(fwd + vec3(1e-4, 0.0, 0.0)); vec2 at = cameraPosition.xz + fwd.xz * R * 0.7 + (h - 0.5) * 2.0 * R; // each lives for a fifth of a second, and then comes up somewhere else before the camera
      bool top = fract(aS.w * 91.0) < 0.22; if (top) at = vec2(mix(uRoof.x, uRoof.y, h.x), (2.0 * h.y - 1.0) * uRoof.z); vec3 p = vec3(at.x, top ? roofAt(at.x) + 0.03 : 0.004, at.y); vC = vec3(0.0); vQ = vec3(position.xy, age); gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      if (top || !dry(p + vec3(0.0, 0.02, 0.0), vec3(uWind.x * 0.9, -7.0, uWind.z * 0.9))) { vec4 c = viewMatrix * vec4(p, 1.0); float px = -c.z * 2.0 / (projectionMatrix[1][1] * uTall), s = (0.004 + 0.011 * aS.w * aS.w) * (0.5 + age), w = max(s, 0.7 * px); c.xyz += viewMatrix[1].xyz * (position.y + 1.0) * w * 0.8; c.x += position.x * w; gl_Position = projectionMatrix * c; vC = lit(p) * uAir * (1.0 - age) * min(1.0, 0.15 + s / (0.7 * px)) * 0.9; } }`,
    `uniform float uView; varying vec3 vC; varying vec3 vQ; void main(){ ${END} float x = abs(vQ.x), y = 0.5 * (vQ.y + 1.0), rim = 0.25 + 0.65 * vQ.z, wall = smoothstep(0.30, 0.05, abs(x - rim * (0.7 + 0.4 * y))) * smoothstep(1.0, 0.35, y + 0.5 * vQ.z), foot = smoothstep(0.25, 0.0, y) * smoothstep(rim + 0.2, rim - 0.2, x); gl_FragColor = vec4(vC * (0.8 * wall + 0.6 * foot), 1.0); }`)); // a small crown of water, seen from the side
  for (const m of [drops, splash]) { m.frustumCulled = false; m.renderOrder = 6.8; m.visible = false; } const group = new THREE.Group(); group.add(drops, splash); group.visible = false; let level = 3;
  return {
    group, u, get on() { return group.visible; },
    /** 0 low to 3 ultra. */
    quality(q: number) { level = q; (drops.geometry as THREE.InstancedBufferGeometry).instanceCount = MANY[q][0]; (splash.geometry as THREE.InstancedBufferGeometry).instanceCount = MANY[q][1]; splash.visible = MANY[q][1] > 0; drops.visible = true; },
    /** Whether it rains, the light of the sky in a drop, and the wind that drives it. */
    set(on: boolean, sky: readonly number[], wind: THREE.Vector3) { group.visible = on; u.uSkyC.value.set(sky[0], sky[1], sky[2]); u.uWind.value.copy(wind); drops.visible = true; splash.visible = MANY[level][1] > 0; },
    roof(q: Roof) { u.uRoof.value.set(q.x0, q.x1 + 0.1, q.z, 0); u.uRoofY.value.set(q.low + 0.2, q.high + 0.2, 0, 0); },
    /** `open`: how long the shutter is open, s. `tall`: the height of the picture, px. */
    step(dt: number, bright: number) { u.uT.value = (u.uT.value + dt) % 600; u.uAir.value = bright; }, draw(tall: number, open: number) { u.uTall.value = tall; u.uOpen.value = Math.max(1 / 140, 0.6 * open); /* a drop is a short dash. As long as the shutter of the flame is open the near ones were needles */ },
  };
}
