// The ground of the test range: an apron of brushed concrete slabs with joints, a drain slot, stains, tyre marks and a scorched
// fan, asphalt round it, a strip of grass, and rough grass up to the wood. One shader draws all of it in metres, from noise at
// scales that do not fit into each other, so no tile repeats and nothing has to be downloaded. Shadows of the buildings, which
// stand too far out for the shadow map, are worked out from their outlines. On wet hard ground lies a mirrored picture: sharp in the puddles, and drawn out
// into long streaks on the wet film between them (wetlook.ts), by day as at night.
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { DAY_GRADE, GRADE } from '../lib/game/seen.ts';
import { noise, normalMap, rng, texture } from './materials.ts';
import { TRACE_GLSL } from './leftover.ts';
import { EDGE_GLSL, FAR_GLSL } from './wood.ts';
import { DOORS, ISLES } from '../lib/game/crew.ts';
import { TALL, makeStreak } from './wetlook.ts';

const X0 = -10.05, X1 = 23.95, Z0 = -4.4, Z1 = 8.6, SX = 4.25, SZ = 4.3333; // the apron and its slabs, m
const N = 6; // buildings with a shadow of their own
const MX0 = -14, MX1 = 32, MZ0 = -8.6, MZ1 = 18; // where the wet ground mirrors, m: as far as the cameras of the largest motor see it

export function makeGround(scene: THREE.Scene) {
  const S = 512, fine = noise(S, 40, 3, 32), broad = noise(S, 5, 5, 31);
  const nor = normalMap(fine, S, 1.3), n8 = nor.image.data as Uint8Array, tile = texture(S, (i) => [broad[i], fine[i], n8[4 * i] / 255, n8[4 * i + 1] / 255]); nor.dispose(); tile.anisotropy = 6; // wide patches, fine grain, and the slope of the grain, in one read
  const v4 = (n: number) => ({ value: Array.from({ length: n }, () => new THREE.Vector4(0, 0, -1, 0)) });
  const u = { uTile: { value: tile }, uJet: { value: new THREE.Vector4(0.71, 0, 0, 1) }, uTrace: { value: new THREE.Vector4(0, 0, 0, 0.71) }, uDamp: { value: 1 }, uShake: { value: 0 }, uGlass: { value: 1 }, uRain: { value: 0 }, uWet: { value: 0 }, uTime: { value: 0 }, uFar: { value: new THREE.Vector4() }, uPorch: { value: 0 }, uFarC: { value: new THREE.Color() }, uSunS: { value: new THREE.Vector3(0, 0, 0) }, uBox: v4(N), uTall: { value: new Array(N).fill(0) }, uFoot: v4(2), uRoof: { value: new THREE.Vector4(0, 0, 1, 1) } }; // uJet: x of the exit, x of the middle of the motor, burn mark of a burst, size of the jet. uSunS: way along the ground of a shadow for each metre of height, and how dark it is
  const LAND = /* glsl */ `uniform sampler2D uTile; uniform float uDamp, uRain, uTime;
    vec2 rings(vec2 p){ vec2 s = vec2(0.0); for (int i = 0; i < 2; i++) { vec2 q = (i == 0 ? p : mat2(0.6, 0.8, -0.8, 0.6) * p + 7.3) / 0.27, c = floor(q); float h = fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453), t = uTime * 1.9 + h * 9.0, n = floor(t), a = t - n; vec2 o = 0.3 + 0.4 * fract(vec2(h * 57.0 + n * 0.7549, h * 91.0 + n * 0.5698)), d = fract(q) - o; float r = length(d) + 1e-4, w = r - 0.36 * a; s += d / r * sin(w * 46.0) * exp(-w * w * 260.0) * (1.0 - a) * smoothstep(0.5, 0.3, max(abs(fract(q.x) - 0.5), abs(fract(q.y) - 0.5))); } return s; } // rings that the drops draw in a puddle: two in each square of 27 cm, one after the other
    float onApron(vec2 p){ vec2 a = min(p - vec2(${X0}, ${Z0}), vec2(${X1}, ${Z1}) - p); return min(a.x, a.y); } // m inside the edge of the concrete
    float isle(vec2 p){ float o = 99.0; ${ISLES.map((i) => `{ vec2 q = abs(p - vec2(${i.x}, ${i.z})) - vec2(${i.w}, ${i.d.toFixed(2)}); o = min(o, length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - ${i.r}); }`).join(' ')} return o; } // m outside the strips of grass
    const float RIM = 0.016; float patch_, soak_; float puddle(vec2 p){ patch_ = texture2D(uTile, mat2(0.8, 0.6, -0.6, 0.8) * p / 9.3 + 0.41).r; float n = 0.6 * texture2D(uTile, p / 12.7).r + 0.4 * patch_, low = n - 0.622 + 0.060 * uDamp + 0.005 * uRain; soak_ = smoothstep(-0.110, 0.045, low); /* the slab round a puddle is damp far past its edge */
      vec2 grain = texture2D(uTile, p / 2.3).rg - 0.5; return smoothstep(0.0, 0.14, low - RIM + 0.5 * RIM * (1.0 - smoothstep(0.07, 0.16, low)) * (7.0 * grain.y + 3.0 * grain.x)) * smoothstep(0.05, 0.45, uDamp); }`; // at its rim water stands in the low places of the brushed slab: the rim is frayed along the grain, not cut out with a knife. RIM: how much less water there is than slab that could hold it
  const groundM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 }); groundM.defines = { ...groundM.defines, OWN_WET: 1 }; // its water is drawn here and by the mirror: no sheen (bounce.ts) and no reflections of the screen (shade.ts) on top
  groundM.onBeforeCompile = (q) => {
    Object.assign(q.uniforms, u);
    q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vLand;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLand = vec2(position.x, -position.y);');
    q.fragmentShader = q.fragmentShader.replace('#include <common>', /* glsl */ `#include <common>
      varying vec2 vLand; uniform float uGlass, uShake, uPorch, uWet; uniform vec4 uJet, uTrace, uBox[${N}], uFoot[2], uRoof; uniform float uTall[${N}]; uniform vec3 uSunS, uFarC; uniform vec4 uFar; ${LAND} ${EDGE_GLSL} ${FAR_GLSL}
      float any2(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float line(float d, float w, float px){ return (1.0 - smoothstep(w - 0.5 * px, w + 0.8 * px, d)) * min(1.0, 2.0 * w / px); }
      #define LEAF(many) { vec2 g = P / 0.105, c = floor(g), h = vec2(any2(c), any2(c + 5.0)), f = fract(g) - 0.5 - 0.5 * (h - 0.5); float a = h.y * 6.28, on = step(1.0 - 0.13 * many * smoothstep(0.35, 0.75, patch_ + 0.5 * exp(-abs(green - 0.3) * 0.7)), fract(h.x * 91.7)) * smoothstep(0.035, 0.012, px); f = mat2(cos(a), -sin(a), sin(a), cos(a)) * f; on *= smoothstep(0.36, 0.28, length(f * vec2(1.0, 1.9 + 0.8 * sin(f.x * 9.0)))); col = mix(col, mix(vec3(0.24, 0.12, 0.022), vec3(0.13, 0.055, 0.016), h.x), on); }
      float boxOff(vec2 p, vec4 b){ vec2 q = abs(p - b.xy) - b.zw; return length(max(q, 0.0)); }
      #define FILM { film_ = uWet * (1.0 - sheen) * mix(0.4, 1.0, soak_) * smoothstep(0.0, 0.6, boxOff(P, uRoof)); rough = mix(rough, 0.38, film_); tilt *= 1.0 - 0.6 * film_; }`) // FILM: rain lays a film of water on hard ground, thick where the slab lies low: smoother, so that a lamp and the flame draw a long gleam towards the eye, and with the mirrored picture of wetlook.ts in place of the sky's
      .replace('#include <map_fragment>', /* glsl */ `
      vec2 P = vLand, gx = dFdx(P), gy = dFdy(P); float away = length(vViewPosition), px = max(length(gx), length(gy)) + 1e-5, inside = onApron(P), green = isle(P), rough = 1.0, sheen = 0.0, lawn = 0.0, meadow = 0.0, shade = 1.0, open_ = 1.0, gloss = 1.0, film_ = 0.0; vec2 tilt = vec2(0.0);
      vec4 near_ = texture2D(uTile, P / 2.3); float wide = texture2D(uTile, mat2(0.6, -0.8, 0.8, 0.6) * P / 19.0).r; vec3 col; float wet = puddle(P);
      vec2 e4 = (P - vec2(5.0, -4.0)) / vec2(40.0, 29.0); e4 *= e4; float hard = 1.0 - sqrt(sqrt(dot(e4, e4))); // above 0 on the hard ground
      float rim = length(P - vec2(4.0, 0.0)), wood = rim > 25.0 ? rim - edgeAt(atan(P.y, P.x - 4.0)) : -40.0; // m inside the wood
      if (green > 0.0 && inside + 0.05 * (near_.g - 0.5) > 0.0) { // concrete, cast in slabs and brushed across while it was wet
        vec2 g = P - vec2(${X0}, ${Z0}), cell = floor(g / vec2(${SX}, ${SZ})), f = fract(g / vec2(${SX}, ${SZ})), e = min(f, 1.0 - f) * vec2(${SX}, ${SZ}); float d = min(e.x, e.y), own = any2(cell + 3.0);
        bool turn = own > 0.80; vec2 r = turn ? P.yx : P; float w = (turn ? length(vec2(gx.y, gy.y)) : length(vec2(gx.x, gy.x))) / 0.026, rib = smoothstep(0.62, 0.20, w), ph = (r.x + 0.010 * sin(r.y * 1.7 + own * 9.0) + 0.016 * (near_.r - 0.5)) * 241.66; // ribs 26 mm apart. They fade out before they get finer than a pixel
        vec2 both = texture2D(uTile, vec2(r.x * 2.9, r.y * 0.11) + own).rg; float brush = both.g, brush2 = both.r, full = smoothstep(0.02, 0.16, d) * smoothstep(0.30, 0.62, 0.55 * near_.r + 0.45 * patch_ + 0.25 * (near_.g - 0.5)) * 1.25;
        col = vec3(0.375, 0.312, 0.228) * (0.91 + 0.18 * any2(cell)) * (0.80 + 0.40 * patch_) * (0.84 + 0.32 * near_.g) * (0.82 + 0.22 * brush + 0.16 * brush2);
        float comb = rib * full * smoothstep(0.25, 0.75, brush2); col *= mix(1.0, 0.975 + 0.05 * sin(ph), comb); tilt.x += cos(ph) * 0.055 * comb; /* the broom pressed harder in some strokes than in others: with the same depth everywhere the slab looks like corduroy */ tilt = turn ? tilt.yx : tilt; tilt += (near_.ba - 0.5) * 0.30 * exp(-away * 0.08);
        col *= 1.0 - 0.26 * smoothstep(0.52, 0.74, near_.r) * smoothstep(0.46, 0.62, wide); col = mix(col, col * vec3(0.80, 0.63, 0.47), 0.40 * smoothstep(0.54, 0.74, texture2D(uTile, P / 5.3 + 0.7).r)); // old stains, dark and rusty
        float moss = smoothstep(0.40, 0.62, wide + 0.3 * (near_.g - 0.5)) * smoothstep(3.0, 7.0, length(P - vec2(1.0, 1.0))); col *= 1.0 - 0.34 * exp(-d / 0.07); col = mix(col, vec3(0.045, 0.052, 0.014), 0.8 * moss * line(d, 0.022 * near_.g + 0.012, px)); col *= 1.0 - 0.80 * line(d, 0.008, px); // dirt gathers along the joints, and weeds grow in them
        vec2 k = abs(P - vec2(0.62, 2.1)); float slot = max(k.x - 0.075, k.y - 6.5), bar = abs(fract(P.y * 7.0) - 0.5) * 0.1429; col = mix(col, vec3(0.115, 0.105, 0.095) * (0.7 + 0.6 * near_.g), 1.0 - smoothstep(-0.5 * px, 0.8 * px, slot)); col *= 1.0 - 0.93 * line(k.x, 0.030, px) * step(k.y, 6.45) * mix(1.0, smoothstep(0.004, 0.012, bar), smoothstep(0.03, 0.01, px)); // the drain: a steel channel with slots
        for (int i = 0; i < 2; i++) { vec2 o = i == 0 ? vec2(-6.0, 31.0) : vec2(27.0, -19.0); float R = i == 0 ? 27.6 : 30.0, a = abs(abs(length(P - o) - R) - 0.82) - 0.105; col *= 1.0 - 0.33 * (1.0 - smoothstep(-0.03, 0.03, a)) * smoothstep(0.30, 0.62, near_.r + 0.5 * (patch_ - 0.4)) * (0.7 + 0.6 * brush2); } // tyre marks
        vec2 j = P - vec2(uJet.x, 0.0); float jr = length(j) / uJet.w; if (j.x > 0.0 && jr < 15.0 && abs(j.y) < j.x) { float ja = atan(j.y, max(j.x, 0.01)), ray = texture2D(uTile, vec2(ja * 2.3, jr * 0.030)).r, ray2 = texture2D(uTile, vec2(ja * 7.0, jr * 0.05)).g, fan = smoothstep(0.50, 0.12, abs(ja) + 0.35 * (ray - 0.5)) * smoothstep(1.0, 3.2, jr) * smoothstep(15.0, 4.5, jr); // the fan that many jets have burnt
        col = mix(col, col * vec3(0.80, 0.62, 0.45), 0.70 * fan * (0.5 + 0.8 * ray)); col *= 1.0 - 0.40 * fan * smoothstep(0.42, 0.68, ray2 * 0.6 + ray * 0.45) * smoothstep(9.0, 3.0, jr); }
        vec2 b = (P - vec2(uJet.y, 0.0)) / vec2(2.3, 1.8); col *= 1.0 - 0.80 * uJet.z * smoothstep(1.15, 0.25, length(b) * (0.72 + 0.56 * near_.r)); // the mark of a burst
        float clean = 0.0; ${TRACE_GLSL}
        LEAF(0.09 * (1.0 - clean))
        sheen = smoothstep(0.30, 0.95, wet); col *= 1.0 - (0.06 + 0.36 * uDamp) * mix(soak_, 1.0, sheen) - 0.32 * uDamp; rough = mix(0.90 - 0.25 * (near_.g - 0.5), 0.30, sheen); tilt *= 1.0 - sheen; FILM // the slab gets darker long before it shines, with no edge between dry and damp
      } else if (green > 0.0 && hard * 30.0 + 1.6 * (wide - 0.5) + 0.7 * (near_.r - 0.5) > 0.0) { // asphalt
        vec4 stone = texture2D(uTile, P / 0.61); vec2 cell = floor(P / vec2(6.3, 4.1) + 0.3 * wide); float mend = step(0.80, any2(cell + 7.0)), crack = texture2D(uTile, P / 8.7 + 0.13).r, cw = 0.0012 + 0.05 * px; float grit = mix(1.0, 0.55 + 0.90 * stone.g, smoothstep(0.05, 0.008, px));
        col = mix(vec3(0.092, 0.087, 0.088), vec3(0.110, 0.104, 0.103), smoothstep(0.36, 0.62, wide)) * (0.86 + 0.28 * patch_) * grit; col *= mix(1.0, 0.88, mend) * (1.0 - 0.45 * (1.0 - smoothstep(cw, cw + 0.004, abs(crack - 0.52))) * smoothstep(0.46, 0.56, wide) * smoothstep(0.05, 0.015, px));
        float edge = min(-inside, green); col = mix(col, vec3(0.120, 0.105, 0.074) * (0.6 + 0.8 * near_.g), 0.75 * smoothstep(0.65, 0.0, edge + 0.5 * (near_.r - 0.5))); // grit and dust along the edges
        col = mix(col, vec3(0.52, 0.50, 0.44) * (0.7 + 0.5 * near_.g), 0.72 * line(abs(P.y + 5.35), 0.055, px) * smoothstep(0.33, 0.50, near_.g + 0.4 * near_.r) * step(-9.0, P.x) * step(P.x, 24.0)); // a worn white line
        LEAF(0.25) // leaves from the wood
        gloss = 0.35 + 1.1 * (0.6 * near_.r + 0.4 * wide); /* where it is worn it shines more */ tilt = (stone.ba - 0.5) * 0.7 * exp(-away * 0.07); sheen = smoothstep(0.30, 0.95, wet); col *= 1.0 - 0.45 * uDamp - 0.10 * soak_; rough = mix(0.86 - 0.22 * uDamp, 0.30, sheen); tilt *= 1.0 - sheen; FILM
      } else { // grass: short in the strip, rough and full of leaves towards the wood
        vec4 blade = texture2D(uTile, P / vec2(0.71, 0.93)); float far_ = green > 0.0 ? 1.0 : 0.0; meadow = far_; float dry = smoothstep(0.42, 0.66, wide * 0.6 + near_.r * 0.4 + 0.05 * far_), clump = 0.45 + 0.75 * blade.g + 0.35 * (near_.g - 0.5);
        col = mix(vec3(0.082, 0.124, 0.016), vec3(0.118, 0.128, 0.026), dry) * clump * (0.75 + 0.5 * near_.r); col = mix(col, vec3(0.105, 0.062, 0.020) * clump, 0.75 * smoothstep(-13.0, -1.0, wood + 7.0 * (near_.r - 0.5)) * far_); // fallen leaves near the trees
        col = mix(col, vec3(0.105, 0.085, 0.055) * (0.6 + 0.8 * blade.g), smoothstep(0.14, 0.02, far_ > 0.5 ? hard * -30.0 + 0.3 * (near_.r - 0.3) : -green + 0.05) * 0.8); tilt = (blade.ba - 0.5) * 1.5 * exp(-away * 0.03); col *= 1.0 - 0.35 * uDamp;${DAY_GRADE ? ` if (uDamp < 0.01) col = mix(col, vec3(dot(col, vec3(0.2126, 0.7152, 0.0722))), ${GRADE.dull});` : ''} gloss = 0.14; { vec2 to = vec2(4.0, 0.0) - P; tilt += 1.2 * uDamp * to / (length(to) + 1.0); lawn = 0.55 * uDamp * uDamp; } /* where the lamps and the flame are the only light it comes in low, and the blades catch it as the tufts do (wood.ts): a flat lawn was black under bright tufts */ // blades stand up and shade each other, so a low sun makes no sheet of light on them as it does on the asphalt
      }
      // shadows of what stands far out, and the shade of the wood on the grass in front of it
      if (uSunS.z > 0.0) { for (int i = 0; i < ${N}; i++) { if (uTall[i] <= 0.0) continue; vec4 b = uBox[i]; vec2 a0 = (b.xy - b.zw - P) / uSunS.xy, a1 = (b.xy + b.zw - P) / uSunS.xy, lo = min(a0, a1), hi = max(a0, a1); float t0 = max(max(lo.x, lo.y), 0.0), t1 = min(min(hi.x, hi.y), uTall[i]); shade *= 1.0 - uSunS.z * smoothstep(-0.03, 0.10, t1 - t0); }
        vec2 q = P + uSunS.xy * 5.5; if (rim > 25.0) shade *= 1.0 - 0.92 * uSunS.z * smoothstep(-2.2, 2.6, length(q - vec2(4.0, 0.0)) - edgeAt(atan(q.y, q.x - 4.0)) + 7.0 * (near_.r - 0.5)); }
      for (int i = 0; i < 2; i++) open_ *= 1.0 - 0.62 * exp(-boxOff(P, uFoot[i]) / 0.22) * step(0.0, uFoot[i].z); float foot = 99.0; for (int i = 0; i < ${N}; i++) if (uTall[i] > 0.0) foot = min(foot, boxOff(P, uBox[i])); open_ *= 1.0 - 0.5 * exp(-foot / 0.6); open_ *= 1.0 - 0.66 * exp(-boxOff(P, uRoof) / 1.4); // less of the sky reaches the foot of a wall and the floor under the roof
      diffuseColor.rgb = col;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(tilt.x, 1.0, tilt.y, 0.0)).xyz);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor *= mix(0.30, 1.0, max(max(sheen * sheen, 0.5 * uDamp), film_));')
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>\nreflectedLight.directDiffuse *= shade; if (uPorch > 0.0 && P.y < -5.0) { ${DOORS.map((q) => `{ vec2 l = P - vec2(${q.x.toFixed(2)}, ${(q.z + 0.3).toFixed(2)}); float d2 = dot(l, l) + 5.2, e2 = d2 + 36.0; if (l.y > -0.31) reflectedLight.directDiffuse += uPorch * diffuseColor.rgb * (vec3(1.0, 0.72, 0.42) * 14.0 / (d2 * sqrt(d2)) + vec3(1.0, 0.84, 0.64) * 330.0 / (e2 * sqrt(e2))); }`).join(' ')} vec2 yard = (P - vec2(-4.2, -15.0)) / vec2(6.0, 8.0); reflectedLight.directDiffuse += uPorch * diffuseColor.rgb * vec3(1.0, 0.93, 0.80) * 1.5 * exp(-dot(yard, yard)); } /* the lamps over the doors (place.ts), and light on the yard, so that somebody who crosses it is seen */ if (lawn > 0.0) { vec2 l = P - vec2(8.0, 4.0); reflectedLight.directDiffuse += lawn * diffuseColor.rgb * vec3(0.30, 0.34, 0.38) * exp(-dot(l, l) / 120.0); } if (meadow > 0.0 && uFar.w > 0.0) { vec2 l = P - uFar.xz; float d2 = dot(l, l); reflectedLight.directDiffuse += diffuseColor.rgb * uFarC * farLight(uFar.w, d2) * smoothstep(14.0, 40.0, sqrt(d2)) * 0.22; } /* the rough grass before the wood, in the same light as the wood (wood.ts) */ reflectedLight.directSpecular *= shade * gloss * (1.0 - 0.6 * film_) /* the film lies in the grain and covers a part of the slab only: without this a floodlight draws a white sheet, not a gleam (set by eye) */ * (1.0 - mix(0.94, 1.0, uGlass * smoothstep(0.0, 2.5, min(min(P.x - (${MX0}.0), ${MX1}.0 - P.x), min(P.y - (${MZ0}), ${MZ1}.0 - P.y)))) * smoothstep(0.0, 0.30, sheen) * (1.0 - 0.3 * uShake)); /* shaken by the noise of a large motor, the water glitters as the wet slab does */ /* cut before the ground gets smooth, or the lamp draws a white line round every wet patch */ /* a puddle shows the lamp as a small glint, which the mirror draws, and not as a white sheet: any rest of that sheet left a dark line along the edge of the water */ reflectedLight.indirectDiffuse *= open_; reflectedLight.indirectSpecular *= open_ * mix(gloss, 1.0, 0.3) * (1.0 - film_ * uGlass * smoothstep(0.0, 2.5, min(min(P.x - (${MX0}.0), ${MX1}.0 - P.x), min(P.y - (${MZ0}), ${MZ1}.0 - P.y)))); /* on the film the mirrored picture stands for the sky */`);
  };
  const ground = new THREE.Mesh(new THREE.CircleGeometry(150, 72), groundM); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; ground.renderOrder = 1; scene.add(ground); // ground, hills and sky are drawn last, near to far, so that nothing hidden is worked out

  const mirror = new Reflector(new THREE.PlaneGeometry(MX1 - MX0, MZ1 - MZ0), {
    textureWidth: 960, textureHeight: Math.round(540 * TALL), clipBias: 0.002, multisample: 0,
    shader: {
      name: 'WetGround', uniforms: { color: { value: null }, tDiffuse: { value: null }, tStreak: { value: null }, textureMatrix: { value: null }, uTile: u.uTile, uDamp: u.uDamp, uShake: u.uShake, uRain: u.uRain, uWet: u.uWet, uRoof: u.uRoof, uSpread: { value: 0 }, uTime: u.uTime },
      vertexShader: 'uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW; void main(){ vUv = textureMatrix * vec4(position, 1.0); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: /* glsl */ `uniform sampler2D tDiffuse, tStreak; uniform float uShake, uWet, uSpread; uniform vec4 uRoof; varying vec4 vUv; varying vec3 vW; ${LAND}
        void main(){ vec2 rim = min(vW.xz - vec2(${MX0}.0, ${MZ0}), vec2(${MX1}.0, ${MZ1}.0) - vW.xz), under = abs(vW.xz - uRoof.xy) - uRoof.zw; float p = puddle(vW.xz), w = smoothstep(0.30, 0.95, p), d = length(cameraPosition - vW), F = 0.03 + 0.97 * pow(1.0 - max((cameraPosition.y - vW.y) / d, 0.0), 5.0), edge = smoothstep(0.0, 2.5, min(rim.x, rim.y)) * step(0.0, isle(vW.xz)), pool = smoothstep(0.30, 0.85, p);
          float film = (1.0 - pool) * max(0.15 * uDamp, 0.8 * uWet * smoothstep(0.0, 0.6, length(max(under, 0.0))) * mix(0.4, 1.0, soak_)), k0 = F * pool * exp(-d * 0.028) * edge, k1 = F * film * exp(-d * 0.018) * edge; if (k0 + k1 < 0.002) discard; // pool: before the lamps have faded from the ground, or each puddle has a black line round it. film: the wet between the puddles. Rain lays it everywhere but under the roof, thick where the slab lies low and thin on its high places; damp ground has a little of it
          vec2 n = texture2D(uTile, vW.xz / 1.7).ba - 0.5, uv = vUv.xy / vUv.w, ring = vec2(0.0); float rough = mix(0.055, 0.004 + 0.016 * uShake, w); /* the noise of a large motor shakes the water */ if (uRain > 0.0) { ring = rings(vW.xz) * smoothstep(26.0, 8.0, d); /* the slope of a ring shows what stands far beside: the lamp, or the sky over the wood */ rough += 0.006 * uRain; } vec3 c = vec3(0.0); float s = 0.0;
          if (k0 > 0.0) { vec2 at = uv + ring * 0.11 * w; for (int i = -2; i <= 2; i++){ float f = float(i) / 2.0, k = 1.0 - 0.6 * f * f; c += k * min(textureLod(tDiffuse, at + n * rough * 1.6 + vec2(f * 0.25, f) * rough, 0.0).rgb, vec3(24.0)); s += k; } c *= k0 / s; }
          if (k1 > 0.0) { float low = cameraPosition.y - vW.y; c += k1 * textureLod(tStreak, uv + n * 0.012 + ring * 0.035, log2(max(1.0, uSpread * low * inversesqrt(max(d * d - low * low, 0.01))))).rgb; } // the film: long streaks (wetlook.ts), wider and paler towards the eye, broken up by the grain and by the drops
          gl_FragColor = vec4(c, 1.0); }`,
    },
  });
  const mm = mirror.material as THREE.ShaderMaterial; mm.transparent = true; mm.blending = THREE.AdditiveBlending; mm.depthWrite = false; mm.uniforms.uTile = u.uTile; mm.uniforms.uDamp = u.uDamp; mm.uniforms.uShake = u.uShake; mm.uniforms.uRain = u.uRain; mm.uniforms.uTime = u.uTime; mm.uniforms.uWet = u.uWet; mm.uniforms.uRoof = u.uRoof; const streak = makeStreak(mirror); mm.uniforms.tStreak.value = streak.texture; mm.uniforms.uSpread = streak.spread; // the reflector copies its uniforms
  mirror.rotation.x = -Math.PI / 2; mirror.position.set((MX0 + MX1) / 2, 0.004, (MZ0 + MZ1) / 2); mirror.renderOrder = 1; scene.add(mirror);

  // Hills over the wood, each one higher and closer to the colour of the sky. They are highest down the range, where the valley opens
  const ridge = (R: number, base: number, high: number, waves: number, seed: number, rag: number) => {
    const N = 540, r = rng(seed), a = [1, 1.7, 2.9, 5.3, 9.1].map((f) => [Math.round(f * waves), r() * 6.28, (0.55 + 0.45 * r()) / f ** 0.9]), sum = a.reduce((s, q) => s + q[2], 0), pos: number[] = [], col: number[] = [], idx: number[] = [];
    const top = Array.from({ length: N }, (_, i) => { const t = (i / N) * 2 * Math.PI; return base + high * (0.5 + 0.5 * a.reduce((s, [f, p, k]) => s + k * Math.sin(f * t + p), 0) / sum) ** 1.3 * (0.75 + 0.25 * Math.cos(t)) + rag * (0.45 * r() + 0.55 * Math.abs(Math.sin(i * 0.31) * Math.sin(i * 0.113 + 1))); }); // rag: the crowns of the trees on it
    for (let i = 0; i <= N; i++) { const t = (i / N) * 2 * Math.PI, h = top[i % N], slope = (top[(i + 2) % N] - top[(i + N - 2) % N]) * 0.16; for (const [k, c] of [[0, 1.16], [0.55, 1 + slope], [1, 0.94 + slope]]) { pos.push(R * Math.cos(t), -1.5 + (h + 1.5) * k, R * Math.sin(t)); col.push(c, c, c); } }
    for (let i = 0; i < N; i++) for (const k of [0, 1]) { const q = 3 * i + k; idx.push(q, q + 1, q + 3, q + 1, q + 4, q + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
    const m = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }), o = new THREE.Mesh(g, m); o.userData.hot = 9; o.renderOrder = 2 + seed / 100; scene.add(o); return m;
  };
  const hills = [ridge(142, 8, 9, 4, 22, 0.9), ridge(158, 11, 15, 3, 24, 0.5)];
  return {
    mirror, streak, u,
    /** Fewer readings of the noise for each point on a weak machine. The ribs and the joints are worked out, so they stay sharp. */
    quality(level: number) { u.uGlass.value = level ? 1 : 0; const n = [1, 2, 6, 6][level]; if (tile.anisotropy !== n) { tile.anisotropy = n; tile.needsUpdate = true; } },
    /** The colours of the ridges, how wet the ground is (1 after rain, 0 nearly dry), and the sun: its direction and how dark its shadows are. */
    world(colours: readonly number[], damp: number, sun: THREE.Vector3, dark: number) { hills.forEach((m, i) => m.color.set(colours[i])); u.uDamp.value = damp; u.uSunS.value.set(sun.x / sun.y, sun.z / sun.y, dark); },
    /** The buildings that stand outside the shadow map: [x, z, half width, half depth, height]. */
    far(list: readonly (readonly [number, number, number, number, number])[]) { list.slice(0, N).forEach(([x, z, w, d, h], i) => { u.uBox.value[i].set(x, z, w, d); u.uTall.value[i] = h; }); },
    /** What stands on the apron near the motor, for the soft dark at its foot: [x, z, half width, half depth]. */
    foot(i: number, b: readonly [number, number, number, number]) { u.uFoot.value[i].set(...b); },
  };
}
