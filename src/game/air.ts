// Light in the air itself. A lamp or a flame is seen from the side because droplets and dust scatter a little of its light. For
// even haze the sum along a line of sight has a closed form once it is taken by the angle at which the lamp sees each point
// (dt ÷ r² = du ÷ D): only the edge of the cone and the lobe of the droplets are left to be read at a few points. How much there
// is follows from the humidity (hazeOf in scatter.ts) and the lamps that are on; one factor for all of it is set by eye (range.ts).
// One picture's worth of sums in the pass that lays the smoke over the picture (veil.ts), at high and ultra quality.
import * as THREE from 'three';
import { CONE_GLSL } from '../lib/game/scatter.ts';

export const AIR = /* glsl */ `uniform vec3 uLampP[3], uLampD[3], uLampC, uFlameC; uniform float uLampI[3], uMist, uFlameI; uniform vec4 uBody; uniform vec2 uCone; // uBody: start of the flame and its length; uCone: cosine at the edge of a lamp's light, and where it is full
  ${CONE_GLSL}
  float droplets(float c){ float q = 1.0 - 0.75 * c; return 0.0278 / (q * q) + 0.0159; } // most goes on forwards: a beam that comes towards you is brighter than one that goes away
  vec3 inAir(vec3 eye, vec3 d, float far){ float lamps = 0.0;
    for (int i = 0; i < 3; i++){ if (uLampI[i] <= 0.0) continue; vec3 w = eye - uLampP[i]; float wa = dot(w, uLampD[i]), da = dot(d, uLampD[i]), wd = dot(w, d); vec2 way = inCone(w, d, uLampD[i], uCone.x, far); if (way.y <= way.x) continue;
      float D = sqrt(max(dot(w, w) - wd * wd, 0.0) + 0.05), u0 = atan((way.x + wd) / D), du = (atan((way.y + wd) / D) - u0) * 0.25, sum = 0.0;
      for (int k = 0; k < 4; k++){ float u = u0 + (float(k) + 0.5) * du, s = sin(u), r = D / max(cos(u), 1e-3); sum += smoothstep(uCone.x, uCone.y, (wa + (r * s - wd) * da) / r) * droplets(-s); }
      lamps += uLampI[i] * sum * du / D; }
    vec3 o = eye - vec3(uBody.x, uBody.zw); float s = sqrt(max(dot(d.yz, d.yz), 2e-3)), tc = -dot(o.yz, d.yz) / (s * s); vec2 e = o.yz + d.yz * tc; float D = sqrt(dot(e, e) + 0.02 + 0.01 * uBody.y * uBody.y) /* a wide flame is no thin line: without this the haze beside its end stays dark */, v0 = clamp(asinh(-tc * s / D), -3.0, 3.0), dv = (clamp(asinh((far - tc) * s / D), -3.0, 3.0) - v0) / 6.0, flame = 0.0; // the same for a line of light: by the angle along the line first, and then along the line of sight
    if (uFlameI > 0.0) for (int k = 0; k < 6; k++){ float v = v0 + (float(k) + 0.5) * dv, h = D * cosh(v), x = o.x + d.x * (tc + D * sinh(v) / s); flame += atan(h * uBody.y, h * h + x * (x - uBody.y)) * droplets(-tanh(v) * s); }
    return uMist * (uLampC * lamps + uFlameC * uFlameI * flame * dv / (s * uBody.y)); }`;

/** Rain far off is no longer drops but a curtain of fine streaks, and at night it is seen only where a lamp or the flame lights it: so the light in the air is broken up by it, for no light of its own. Three sheets, 8, 17 and 34 m away, of
 * which each falls as fast as it is far, and leans with the wind. `fall`: the wind along x and z, m/s, the time, s, and 1 while it rains. The mean stays 1. */
export const CURTAIN = /* glsl */ `uniform vec4 uFall;
  float drop1(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  float curtain(vec3 d, float far){ float flat_ = max(length(d.xz), 0.2), az = atan(d.z, d.x), up = d.y / flat_, lean = (uFall.y * d.x - uFall.x * d.z) / flat_ / 6.5, px = length(vec2(dFdx(up), dFdy(up))) + 1e-5, sum = 0.0, R = 8.0;
    for (int i = 0; i < 3; i++) { if (R < far) { vec2 q = vec2(az * R + up * R * lean, up * R + uFall.z * (6.0 + float(i))); float w = 0.085 + 0.02 * float(i), c = floor(q.x / w), h = drop1(vec2(c, 3.0 + float(i))), y = q.y / 1.1 + h * 9.0, n = floor(y), k = drop1(vec2(c + 0.5 * n, n + 17.0 * float(i))), x = (fract(q.x / w) - 0.2 - 0.6 * k) * w, wide = max(0.0022, 0.75 * px * R), long_ = 0.10 + 0.12 * h;
        sum += min(1.0, 0.0022 / (0.75 * px * R) + 0.25) * smoothstep(wide, 0.0, abs(x)) * smoothstep(long_, 0.6 * long_, abs(fract(y) - 0.5)) * (0.4 + 0.9 * k); } R *= 2.07; }
    return 0.80 + 3.4 * sum; }`;

export const airUniforms = () => { const v = () => Array.from({ length: 3 }, () => new THREE.Vector3()); return { uLampP: { value: v() }, uLampD: { value: v() }, uLampC: { value: new THREE.Color() }, uFlameC: { value: new THREE.Color() }, uLampI: { value: [0, 0, 0] }, uMist: { value: 0 }, uFlameI: { value: 0 }, uBody: { value: new THREE.Vector4(0, 1, 0, 0) }, uCone: { value: new THREE.Vector2(0.9, 1) } }; };
export type Air = ReturnType<typeof airUniforms>;
/** Take over the lamps of the range as they stand and shine. Those that are out cost nothing. */
export function lampsIn(u: Air, lamps: readonly THREE.SpotLight[]) {
  lamps.forEach((l, i) => { u.uLampP.value[i].copy(l.position); u.uLampD.value[i].copy(l.target.position).sub(l.position).normalize(); u.uLampI.value[i] = l.visible ? l.intensity : 0; }); const l = lamps[0]; u.uLampC.value.copy(l.color); u.uCone.value.set(Math.cos(l.angle), Math.cos(l.angle * (1 - l.penumbra)));
}
