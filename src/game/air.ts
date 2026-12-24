// Light in the air itself. A lamp or a flame is seen from the side because droplets and dust scatter a little of its light. For
// even haze the sum along a line of sight has a closed form once it is taken by the angle at which the lamp sees each point
// (dt ÷ r² = du ÷ D): only the edge of the cone and the lobe of the droplets are left to be read at a few points. How much there
// is follows from the humidity (hazeOf in scatter.ts) and the lamps that are on; one factor for all of it is set by eye (range.ts).
// One picture's worth of sums in the pass that lays the smoke over the picture (veil.ts), at high and ultra quality.
import * as THREE from 'three';

export const AIR = /* glsl */ `uniform vec3 uLampP[3], uLampD[3], uLampC, uFlameC; uniform float uLampI[3], uMist, uFlameI; uniform vec4 uBody; uniform vec2 uCone; // uBody: start of the flame and its length; uCone: cosine at the edge of a lamp's light, and where it is full
  float droplets(float c){ float q = 1.0 - 0.75 * c; return 0.0278 / (q * q) + 0.0159; } // most goes on forwards: a beam that comes towards you is brighter than one that goes away
  vec3 inAir(vec3 eye, vec3 d, float far){ float lamps = 0.0;
    for (int i = 0; i < 3; i++){ if (uLampI[i] <= 0.0) continue; vec3 w = eye - uLampP[i]; float wa = dot(w, uLampD[i]), da = dot(d, uLampD[i]), wd = dot(w, d), c2 = uCone.x * uCone.x, a = da * da - c2, b = wa * da - wd * c2, q = b * b - a * (wa * wa - dot(w, w) * c2); if (q <= 0.0) continue;
      q = sqrt(q); float r0 = (-b - q) / a, r1 = (-b + q) / a, lo = max(0.0, min(r0, r1)), hi = min(far, max(r0, r1)); if (a > 0.0) { if (da > 0.0) { lo = max(0.0, max(r0, r1)); hi = far; } else { hi = min(far, min(r0, r1)); lo = 0.0; } } if (hi <= lo || wa + 0.5 * (lo + hi) * da <= 0.0) continue;
      float D = sqrt(max(dot(w, w) - wd * wd, 0.0) + 0.05), u0 = atan((lo + wd) / D), du = (atan((hi + wd) / D) - u0) * 0.25, sum = 0.0;
      for (int k = 0; k < 4; k++){ float u = u0 + (float(k) + 0.5) * du, s = sin(u), r = D / max(cos(u), 1e-3); sum += smoothstep(uCone.x, uCone.y, (wa + (r * s - wd) * da) / r) * droplets(-s); }
      lamps += uLampI[i] * sum * du / D; }
    vec3 o = eye - vec3(uBody.x, uBody.zw); float s = sqrt(max(dot(d.yz, d.yz), 2e-3)), tc = -dot(o.yz, d.yz) / (s * s); vec2 e = o.yz + d.yz * tc; float D = sqrt(dot(e, e) + 0.02), v0 = clamp(asinh(-tc * s / D), -3.0, 3.0), dv = (clamp(asinh((far - tc) * s / D), -3.0, 3.0) - v0) / 6.0, flame = 0.0; // the same for a line of light: by the angle along the line first, and then along the line of sight
    if (uFlameI > 0.0) for (int k = 0; k < 6; k++){ float v = v0 + (float(k) + 0.5) * dv, h = D * cosh(v), x = o.x + d.x * (tc + D * sinh(v) / s); flame += atan(h * uBody.y, h * h + x * (x - uBody.y)) * droplets(-tanh(v) * s); }
    return uMist * (uLampC * lamps + uFlameC * uFlameI * flame * dv / (s * uBody.y)); }`;

export const airUniforms = () => { const v = () => Array.from({ length: 3 }, () => new THREE.Vector3()); return { uLampP: { value: v() }, uLampD: { value: v() }, uLampC: { value: new THREE.Color() }, uFlameC: { value: new THREE.Color() }, uLampI: { value: [0, 0, 0] }, uMist: { value: 0 }, uFlameI: { value: 0 }, uBody: { value: new THREE.Vector4(0, 1, 0, 0) }, uCone: { value: new THREE.Vector2(0.9, 1) } }; };
export type Air = ReturnType<typeof airUniforms>;
/** Take over the lamps of the range as they stand and shine. Those that are out cost nothing. */
export function lampsIn(u: Air, lamps: readonly THREE.SpotLight[]) {
  lamps.forEach((l, i) => { u.uLampP.value[i].copy(l.position); u.uLampD.value[i].copy(l.target.position).sub(l.position).normalize(); u.uLampI.value[i] = l.visible ? l.intensity : 0; }); const l = lamps[0]; u.uLampC.value.copy(l.color); u.uCone.value.set(Math.cos(l.angle), Math.cos(l.angle * (1 - l.penumbra)));
}
