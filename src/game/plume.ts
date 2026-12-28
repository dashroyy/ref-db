// The exhaust: a volume that is ray-marched inside a cone from the nozzle exit. Pressure, temperature and the share of
// exhaust at each point come from the flow solver (cfd.ts), so the bright cells and the length of the flame are results.
// The glow follows temperature and density, on an eased scale so that the screen does not run into white. Hot particles hide
// the cells: a clean propellant shows them, a smoky one shows a dense body. The ragged edge and the burning with the air are drawn.
// How far the flame reaches and whether its second fire lights at all are numbers of the motor (reachOf and flameOf in exhaust.ts). The infrared camera gets the heat of each layer through its own particles, by the band formula of radiate.ts.
import { CAUGHT_GLSL } from '../lib/game/seen.ts';
import { TONE_GLSL } from '../lib/game/tone.ts';
import * as THREE from 'three';
import { rng } from './materials.ts';
import { GRID_END, HEIGHT, JET, LENGTH, NOZ, type Level } from '../lib/game/exhaust.ts';
import { RADIATE_GLSL } from '../lib/game/radiate.ts';
import { oneOf } from '../lib/game/nozzlepath.ts';
import { nozzlesOf, sizeOf } from '../lib/game/size.ts';
import type { MotorDesign } from '../lib/game/motor.ts';

// ---- several nozzles ----
/** Several nozzles, in exit radii of one nozzle as large as all of them: how many, how far their axes stand from that of the motor, the radius of one exit, and how far down the range the jets have joined for the most part. */
export interface Crowd { n: number; at: number; own: number; join: number }
export function crowdOf(d: MotorDesign): Crowd { const n = nozzlesOf(d), at = n > 1 ? (2 * oneOf(d).pitch * sizeOf(d)) / d.exitD : 0; return { n, at, own: 1 / Math.sqrt(n), join: 3.2 * at }; }
/**
 * Where a point lies in the jets of several nozzles, as [x, r] in the flow of one jet. Every jet is the same, so one solved jet serves for all, and the picture costs what one costs. At the exits a point belongs to the
 * nearest nozzle and is counted in its small radii. Further down all of them count (the momentum of jets that overlap adds up: 1 ÷ r² = Σ 1 ÷ r²) and they draw together, which far away is just one jet as large as all.
 * The flow of one jet is solved; that the jets join is drawn. The shader has the same lines (JOINED).
 */
export function joined(c: Crowd, x: number, y: number, z: number): [x: number, r: number] {
  if (c.n < 2) return [x, Math.hypot(y, z)]; const g = 1 / (1 + (x / c.join) ** 2 / 4), h = 1 / (1 + (x / c.join) ** 2) ** 2; let near = 0, all = 0; // g: how far they still are from one jet, h: how much the nearest one still counts for all
  for (let k = 0; k < c.n; k++) { const t = (2 * Math.PI * k) / c.n, a = c.own ** 2 / Math.max((y - g * c.at * Math.cos(t)) ** 2 + (z - g * c.at * Math.sin(t)) ** 2, 1e-3); all += a; near += a ** 8; }
  return [x * (1 + (1 / c.own - 1) * g), all ** -0.5 + (near ** -0.0625 - all ** -0.5) * h];
}
const JOINED = /* glsl */ `uniform float uJets, uOwn, uJoin; uniform vec2 uAxes[6];
vec2 joined(vec3 p){ float near = 0.0, all = 0.0, q = p.x / uJoin, g = 1.0 / (1.0 + 0.25 * q * q), h = 1.0 / (1.0 + q * q);
  for (int k = 0; k < 6; k++){ if (float(k) >= uJets) break; vec2 e = p.yz - g * uAxes[k]; float a = uOwn * uOwn / max(dot(e, e), 1e-3); all += a; a *= a; a *= a; near += a * a; }
  return vec2(p.x * (1.0 + (1.0 / uOwn - 1.0) * g), mix(inversesqrt(all), pow(near, -0.0625), h * h)); }`;

/** Tileable 3D noise, two channels: soft and fine. */
export function noise3(size = 48) {
  const layer = (cells: number, seed: number) => {
    const g = Float32Array.from({ length: cells ** 3 }, rng(seed)), s = (t: number) => t * t * (3 - 2 * t);
    const at = (x: number, y: number, z: number) => g[(z % cells) * cells * cells + (y % cells) * cells + (x % cells)];
    return (x: number, y: number, z: number) => {
      const u = x * cells, v = y * cells, w = z * cells, i = Math.floor(u), j = Math.floor(v), k = Math.floor(w), a = s(u - i), b = s(v - j), c = s(w - k);
      const m = (p: number, q: number, t: number) => p + (q - p) * t;
      return m(m(m(at(i, j, k), at(i + 1, j, k), a), m(at(i, j + 1, k), at(i + 1, j + 1, k), a), b), m(m(at(i, j, k + 1), at(i + 1, j, k + 1), a), m(at(i, j + 1, k + 1), at(i + 1, j + 1, k + 1), a), b), c);
    };
  };
  const a = layer(4, 11), b = layer(8, 12), c = layer(16, 13), d = layer(24, 14), data = new Uint8Array(size ** 3 * 2);
  let i = 0;
  for (let z = 0; z < size; z++) for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const X = x / size, Y = y / size, Z = z / size;
    data[i++] = 255 * (0.55 * a(X, Y, Z) + 0.3 * b(X, Y, Z) + 0.15 * c(X, Y, Z));
    data[i++] = 255 * (0.5 * b(X, Y, Z) + 0.3 * c(X, Y, Z) + 0.2 * d(X, Y, Z));
  }
  const t = new THREE.Data3DTexture(data, size, size, size);
  t.format = THREE.RGFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
  return t;
}

const FIELD = /* glsl */ `
uniform sampler2D tA, tB; uniform float uK, uFa, uFb, uR0;
// Mach number, ln(p ÷ outside), T in 1000 K, share of exhaust, at a point in exit radii. The two solved cases are stretched so that their first shocks meet.
vec4 field(float x, float r){
  float far = max(1.0, x / ${GRID_END.toFixed(1)}), q = min(x, ${GRID_END.toFixed(1)}), v = pow(clamp(r / far / 7.0, 0.0, 1.0), ${(1 / JET.bend).toFixed(4)});
  vec4 f = mix(texture2D(tA, vec2(q * uFa / 40.0, v)), texture2D(tB, vec2(q * uFb / 40.0, v)), uK);
  if (far > 1.0) f = vec4(f.x / far, f.y / (far * far), 0.293 + (f.z - 0.293) / far, f.a / far); // past the end of the grid a jet widens and thins evenly
  return f;
}`;

const FRAG = /* glsl */ `
precision highp sampler3D;
uniform sampler3D uN; uniform float uT, uPower, uSteps, uLen, uFlame, uAsh, uHaze, uSoot, uClean, uReach, uWet, uGrow, uCool, uHot, uThin, uVeil, uGain, uWarm, uRag, uAir, uKeep, uOut, uFlare, uBody, uAfter, uBand; uniform vec3 uCam, uAmb, uTone, uTint; uniform float uView;
varying vec3 vP; ${FIELD}
${JOINED}
${RADIATE_GLSL}
const float SLOPE = 0.24;
float hash(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
${CAUGHT_GLSL}
// the light of a glowing body in red, green and blue, 1 in red at 2500 K. It falls ten times by 2000 K: so a camera that is set for daylight sees white, then a thin rim of yellow and orange, and then nothing
vec3 glow(float K){ return exp(-vec3(23600.0, 26400.0, 31200.0) * (1.0 / K - 1.0 / 2500.0)) * vec3(1.0, 0.44, 0.125); }
void main(){
  vec3 o = uCam, d = normalize(vP - uCam);
  // the part of the ray inside the cone r = SLOPE (x - xa) and the slab 0 < x < uLen
  float r0 = uR0 * uFlare, xa = -r0 / SLOPE, s2 = SLOPE * SLOPE, ox = o.x - xa;
  float a = dot(d.yz, d.yz) - s2 * d.x * d.x, b = dot(o.yz, d.yz) - s2 * ox * d.x, c = dot(o.yz, o.yz) - s2 * ox * ox;
  float disc = b * b - a * c; if (disc < 0.0 && a > 0.0) discard;
  float q = sqrt(max(disc, 0.0)), t0 = (-b - q) / a, t1 = (-b + q) / a;
  if (a < 0.0){ float lo = min(t0, t1), hi = max(t0, t1); if (disc < 0.0){ t0 = -1e4; t1 = 1e4; } else if (d.x > 0.0){ t0 = hi; t1 = 1e4; } else { t0 = -1e4; t1 = lo; } }
  float dx = abs(d.x) < 1e-5 ? 1e-5 : d.x, sa = (0.0 - o.x) / dx, sb = (uLen - o.x) / dx;
  t0 = max(max(t0, min(sa, sb)), 0.0); t1 = min(t1, max(sa, sb));
  if (t1 <= t0) discard;
  // the steps lie closer together near the axis, where the cells are
  float aa = max(dot(d.yz, d.yz), 1e-4), tc = clamp(-dot(o.yz, d.yz) / aa, t0, t1), w = uR0 * (uBody + 0.16 * max(0.0, o.x + d.x * tc) / uR0) / sqrt(aa), ua = asinh((t0 - tc) / w), du = (asinh((t1 - tc) / w) - ua) / uSteps, h = fract(hash(gl_FragCoord.xy) + uT * 7.13), e = exp(ua + du * (uView < 0.5 ? 0.375 + 0.25 * h : h)), eu = exp(du); // a full step of chance would show as a hatch along the rim
  vec3 L = vec3(0.0); float T = 1.0, on = min(1.0, uPower * 2.2), reach = uReach * uGrow, band = 0.0, clear = 1.0; // band, clear: for the infrared camera, the signal so far and what the exhaust so far lets through
  for (int i = 0; i < 96; i++){
    if (float(i) >= uSteps || T < 0.02 || clear < 0.02) break;
    vec3 p = o + d * (tc + 0.5 * w * (e - 1.0 / e)); float ds = 0.5 * w * (e + 1.0 / e) * du; e *= eu;
    float x = p.x, X = x / uR0, q = X / reach; if (uView < 0.5) p.yz += uR0 * min(0.016 * X, 0.7) * uRag * vec2(sin(x * 3.1 - uT * 41.0) + 0.6 * sin(x * 7.7 - uT * 83.0), 0.8 * cos(x * 3.7 - uT * 47.0)); // the jet snakes a little
    float r = length(p.yz) / uR0; if (uJets > 1.5) { vec2 j = joined(p / uR0); X = j.x; r = j.y; q = X / reach; }
    float n1, n2, n3; if (uView < 0.5) { n1 = texture(uN, vec3(x * 0.25 - uT * 3.9, p.yz * 0.80)).r; n2 = texture(uN, vec3(x * 0.52 - uT * 8.2, p.yz * 2.7 + 0.3)).g; n3 = texture(uN, vec3(x * 0.85 - uT * 13.0, p.yz * 6.0 + 0.6)).g; } // the gas runs many metres while the shutter is open, so the eddies show as streaks along the jet
    else { n1 = texture(uN, vec3(x * 0.42 - uT * 5.2, p.yz * 0.75)).r; n2 = texture(uN, vec3(x * 1.5 - uT * 15.0, p.yz * 2.6 + 0.3)).g; n3 = texture(uN, vec3(x * 3.4 - uT * 26.0, p.yz * 5.6 + 0.6)).g; }
    float ridge = 1.0 - abs(2.0 * n2 - 1.0), c2 = smoothstep(0.03, 0.12, ds), c3 = smoothstep(0.01, 0.05, ds); // folds in the shear layer. Detail finer than a step would turn into dots, so it fades out where the steps are long
    float turb = (n1 - 0.5) * mix(1.5, 3.4, smoothstep(25.0, 80.0, X)) * smoothstep(6.0, 40.0, X) + (ridge - 0.62) * 0.75 * (1.0 - 0.8 * c2) * smoothstep(1.0, 14.0, X) + (n3 - 0.5) * 0.6 * (1.0 - c3) * smoothstep(0.0, 7.0, X);
    if (uView < 0.5) { // as the eye sees it
      turb = ((n1 - 0.5) * mix(0.55, 1.5, smoothstep(12.0, 44.0, X)) + (n2 - 0.5) * 0.62 * (1.0 - 0.6 * c2) + (n3 - 0.5) * 0.34 * (1.0 - c3)) * smoothstep(0.0, 12.0, X); if (turb < 0.0) turb *= 1.0 - 0.7 * smoothstep(0.42, 0.85, q); /* outwards the folds get weaker towards the tail, or the flame would open like a trumpet */ vec4 f = field(X / uGrow, max(0.0, r * (1.0 + turb * uRag * smoothstep(0.1, 1.1, r)))); float soft = 0.05 + 0.35 * min(ds / uR0, 1.0), Y = clamp(f.a, 0.0, 1.0) * smoothstep(1.0, 0.8, r / (1.7 + SLOPE * X)) * smoothstep(soft, -soft, r - 0.97 - 0.55 * X); if (Y < 0.004) continue; // it leaves the nozzle inside the lip, however coarse the grid of the solver is there
      // the exhaust burns with the air where enough of it is left. That share rises along the jet, so the outline of the flame closes, and its end is torn
      float lean = uOut > 0.99 ? 1.0 : min(1.0, uOut * exp(f.y)), rho = 0.352 / f.z * exp(f.y) * uOut, load = Y * rho, tear = (n1 - 0.5) * 1.3 + (n2 - 0.5) * 0.8 * (1.0 - 0.6 * c2), th = max(0.03, (0.050 + 0.20 * q * q * q) * (1.0 + tear * uRag * smoothstep(0.3, 1.0, q) * 1.2));
      float hot = smoothstep(th, th * 2.6, Y) * smoothstep(1.30, 0.94, q + 0.9 * (n1 - 0.5) + 0.35 * (n2 - 0.5)), core = smoothstep(0.80, 0.98, Y) * exp(-X / 24.0);
      float cell = clamp(f.y, -2.0, 1.4), K = mix(1500.0, uHot - 100.0 * (1.0 - uClean), sqrt(hot) * (0.73 + 0.27 * smoothstep(th * 1.4, th * 1.4 + 0.42, Y))) + mix(1.0, 0.45, uClean) * smoothstep(0.5, mix(6.0, 12.0, uClean), X) * (800.0 * (n1 - 0.5) + 820.0 * (n2 - 0.5) + 560.0 * (n3 - 0.5) * (1.0 - c3)) + 70.0 * cell * exp(-X / 16.0) - 420.0 * smoothstep(0.6, 1.1, q) - 1150.0 * uCool; /* the eddies that burn are not all equally hot, and the cells press on them too */ K = mix(K, clamp(mix(uHot - 140.0 + 520.0 * (f.z - 1.6), uHot - 640.0 + 1150.0 * (f.z - 1.25), uClean), 1300.0, 2900.0) - 1150.0 * uCool, mix(0.7, 0.92, uClean) * core); // in the core, before it burns, the cells of the solver: hot where a shock has pressed the gas together
      float kh = hot * mix(mix(0.34 + 0.76 * smoothstep(2.0, 18.0, X), 0.004 + 1.2 * pow(smoothstep(3.0, 30.0, X), 1.7), uClean), mix(1.0, 0.4, uClean), core) * (uThin + uAsh * load * (1.0 - 0.75 * smoothstep(0.6, 1.0, q))) * mix(1.0, clamp(exp(0.8 * f.y), 0.2, 3.0), core) * (0.55 + 0.9 * n2) * lean, ks = lean * uVeil * Y * (1.0 - hot) * smoothstep(0.35, 1.0, q) * smoothstep(0.02, 0.10 + 0.2 * n1, Y); // ks: what the flame leaves is smoke. lean: high up the jet spreads out until it is as thin as the air there, so it glows less and hides less
      if (uAfter < 0.999) { kh *= mix(0.15, 1.0, uAfter); ks = lean * uVeil * Y * (1.0 - hot * uAfter) * mix(smoothstep(0.05, 0.5, q), smoothstep(0.35, 1.0, q), uAfter) * smoothstep(0.02, 0.10 + 0.2 * n1, Y); } // an exhaust that leaves too cold to catch fire has no second flame (uAfter): what is left of the body is smoke from the nozzle on
      kh *= smoothstep(uLen, uLen * 0.45, x); ks *= smoothstep(9.0, 4.05, x); /* both fade out before the end of the box. The smoke of the body goes over into that of the range (veil.ts) where it always did; the flame has more room, for a jet that swells outside a short cone is many exit radii long */ float k = (kh + ks) * on, past = max(0.0, q - 0.80) * 2.6, near = 1.0 / (1.0 + past * past);
      vec3 hue = glow(max(K, 900.0)); if (uAfter < 0.999) hue = mix(glow(clamp(1000.0 * f.z, 900.0, 2600.0)), hue, uAfter); /* and its particles glow no hotter than the gas that carries them */ hue = mix(hue, hue.r * vec3(1.0, 0.64, 0.36), 0.6 * uClean * core); /* gas with little ash in it glows paler than ash does */ vec3 em = kh * hue * uTint * uGain + ks * uTone * (uAmb * (0.75 + 0.5 * n1) + vec3(1.0, 0.46, 0.17) * uWarm * near * (0.55 + 0.9 * n2));
      L += T * em * on * (1.0 - exp(-k * ds)) / max(k, 1e-4); T *= exp(-k * ds); continue;
    }
    vec4 f = field(X, max(0.0, r * (1.0 + turb * smoothstep(0.1, 1.1, r)) ));
    // for the sensors. The solution is a mean. A real edge is made of eddies: smoke or clean air, and little in between
    float far = max(1.0, X / 37.0), wide = r / far, edge = 0.05 + 0.34 * smoothstep(3.0, 30.0, X) * n1 + 0.16 * smoothstep(1.0, 12.0, X) * (1.0 - n2);
    float Y = clamp(f.a, 0.0, 1.0); Y *= smoothstep(edge * (0.55 - 0.25 * c2), edge * (1.25 + 0.9 * c2), Y * far) * smoothstep(1.0, 0.75, r / (1.7 + SLOPE * X)) * smoothstep(6.5, 4.5, wide); Y *= smoothstep(-0.1, 0.9, X + 0.5 * (n2 - 0.5)); if (Y < 0.006) continue; // the lip hides the first of it: the jet comes out of the nozzle and does not begin as a wall. Drawn
    float fade = smoothstep(uLen, uLen * 0.4, x), Tk = 1000.0 * f.z + 3400.0 * uFlame * Y * (1.0 - Y) * smoothstep(0.02, 0.3, Y) * exp(-X / 75.0), rho = 352.0 / Tk * exp(f.y);
    float load = Y * rho, cold = 1.0 - smoothstep(330.0, 520.0, Tk), sig = load * (uAsh + uHaze * cold) + uSoot * Y * 0.2, gas = load * 1.6, k = (sig + gas * 0.15) * fade * on;
    if (uView < 1.5) { float e = 1.0 - exp(-(load * uOut * (uBand + 0.05 * uHaze * cold) + 0.01 * uSoot * Y) * fade * on * ds); band += clear * e * inBand(Tk - 273.0); clear *= 1.0 - e; continue; } // infrared, 8 to 14 µm: each layer sends out what a black body of its temperature would, times its emissivity, 1 − exp(−what its particles take up), and hides that share of the layers behind it
    vec3 em = (sig * 0.5 + gas) * exp(-vec3(13300.0, 15700.0, 19300.0) * (1.0 / Tk - 1.0 / 2400.0)) * vec3(1.0, 0.50, 0.17) * uFlame * 62.0; // black body
    L += T * em * fade * on * (1.0 - exp(-k * ds)) / max(k, 1e-4); T *= exp(-k * ds);
  }
  float al = 1.0 - T, lum = dot(L, vec3(0.3, 0.5, 0.2));
  if (uView > 1.5) { gl_FragColor = vec4(vec3(0.5, 0.3, 1.0) * min(lum * 0.09, 3.0) + vec3(1.0) * pow(min(lum * 0.055, 1.6), 3.0), 0.0); return; } // UV: flame only, smoke is clear
  if (uView > 0.5) { if (clear > 0.997) discard; gl_FragColor = vec4(fromBand(band + clear * inBand(20.0)) - clear * 20.0, 0.0, 0.0, 1.0 - clear); return; } // IR: what a camera reads through all the layers before air and ground at 20 °C; what is behind shows through by the share that is left
  gl_FragColor = caught(L, T, uKeep); gl_FragColor.rgb *= uAir; gl_FragColor.rgb *= uWet; // the sensor fills up only after the water has thrown back its small share, so the flame loses less light in a puddle than dimmer things do
}`;

/** The section: a flat cut through the chamber, the nozzle and the jet, in the false colours of the flow panel. In the chamber the state of the gas changes along the axis only.
 * `uSee` 1 draws the pressure in the chamber on its own scale, 2 a sound wave, and 3 the hot gas as the eye might see it. */
const CUT = /* glsl */ `${TONE_GLSL} uniform float uOf, uLow, uTop, uOn, uIn, uShift, uGain; uniform float uSee, uHead, uPhase, uSide, uClock; uniform vec3 uRoom; uniform vec2 uPort; uniform float uHeat, uWide; uniform sampler2D nA, nB, tRoom; varying vec3 vP; varying vec2 vS; ${FIELD}
${JOINED}
vec3 turbo(float t){ t = clamp(t, 0.0, 1.0); vec4 a = vec4(1.0, t, t * t, t * t * t); vec2 b = a.zw * a.z; return clamp(vec3(dot(a, vec4(0.1357, 4.6154, -42.6603, 132.1311)) + dot(b, vec2(-152.9424, 59.2864)), dot(a, vec4(0.0914, 2.1942, 4.843, -14.185)) + dot(b, vec2(4.2773, 2.8296)), dot(a, vec4(0.1067, 12.6419, -60.5820, 110.3628)) + dot(b, vec2(-89.9031, 27.3482))), 0.0, 1.0); }
float h1(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float n1(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }
vec3 swing(float v){ float a = abs(v); return mix(vec3(0.10, 0.13, 0.17), v > 0.0 ? mix(vec3(0.95, 0.30, 0.16), vec3(1.0, 0.86, 0.62), smoothstep(0.55, 1.0, a)) : mix(vec3(0.13, 0.47, 0.95), vec3(0.70, 0.92, 1.0), smoothstep(0.55, 1.0, a)), smoothstep(0.0, 0.6, a)); }
void main(){ vec4 f, room = texture2D(tRoom, vec2(1.0 - vP.x / uHead, 0.25)); float al = uOn, rho = min(1.0, abs(vS.y));
  if (uSee > 2.5) { // the hot gas, mostly clear, so that the charge can be seen as it burns back. The middle of the port runs ahead of the walls, as the flow in a burning port does (cos πρ²/2), and faster towards the nozzle: the wisps bend into arrows
    float X = clamp((vP.x - uPort.x) / (uPort.y - uPort.x), 0.0, 1.0), M = room.x, v = (0.05 + 0.10 * X + 0.55 * min(M, 0.9)) * (0.12 + 0.88 * cos(1.5708 * rho * rho)), s = 0.0;
    for (int j = 0; j < 2; j++) { float ph = fract(uClock * 1.7 + 0.5 * float(j)), q = vP.x - v * ph + 7.3 * float(j) - floor(uClock * 1.7 + 0.5 * float(j)) * 0.37, a = n1(vec2(q * 15.0, vP.y * 21.0 + 40.0)), b = n1(vec2(q * 34.0 + 3.0 * a, vP.y * 52.0 + 90.0)); s += (1.0 - abs(2.0 * ph - 1.0)) * (0.62 * a + 0.38 * (1.0 - abs(2.0 * b - 1.0))); }
    float st = smoothstep(0.40, 0.82, s), choke = smoothstep(0.10, 0.75, M) * smoothstep(3.0, 1.2, M), deep = sqrt(max(0.0, 1.0 - rho * rho)), skin = pow(rho, 7.0);
    vec3 c = mix(vec3(1.0, 0.25, 0.035), vec3(1.0, 0.56, 0.19), clamp(st * 0.6 + choke, 0.0, 1.0)) * (0.10 + 0.34 * st + 0.10 * skin + 1.25 * choke * (0.55 + 0.7 * s)) * (0.45 + 0.55 * deep);
    gl_FragColor = vec4(c * al * uGain * uHeat, al * (0.07 + 0.13 * st + 0.40 * choke)); return; }
  if (uSee > 0.5) { vec3 c; if (uSee < 1.5) { c = turbo(clamp((exp(room.y) - uLow) / (uTop - uLow), 0.015, 0.985)); al *= smoothstep(-1.5, -0.4, (exp(room.y) - uLow) / (uTop - uLow)) * 0.96 + 0.04; }
    else { float side = vS.y; if (uWide > 0.0 && vP.x > uPort.x && vP.x < uPort.y) { rho = min(1.0, abs(vP.y) / uWide); side = vP.y; } // between loose bodies the place in the case counts, not that in the gap
      c = swing(room.w * uPhase * (uSide != 0.0 ? texture2D(tRoom, vec2(rho, 0.75)).x * (uSide < 0.0 ? sign(side) : 1.0) : 1.0)); }
    gl_FragColor = vec4(untoned(c) * al * uGain, al); return; }
  if (uIn < 0.5) { vec2 j = uJets > 1.5 ? joined(vP / uR0) : vec2(vP.x, length(vP.yz)) / uR0; f = field(j.x, j.y); al *= max(smoothstep(0.05, 0.3, f.a), smoothstep(0.05, 0.25, abs(f.y))) * smoothstep(1.0, 0.85, vP.x / (40.0 * uR0)); }
  else if (vS.x < 0.0) f = vec4(room.x, uRoom.x + room.y, uRoom.y * room.z, 1.0);
  else { vec2 q = vec2(vS.x, abs(vS.y)); f = mix(texture2D(nA, q), texture2D(nB, q), uK); f.y += uShift; }
  if (al < 0.01) discard; float v = uOf < 0.5 ? f.x : uOf < 1.5 || uOf > 3.5 ? f.y : uOf < 2.5 ? f.z : f.a; v = clamp((v - uLow) / (uTop - uLow), 0.015, 0.985);
  gl_FragColor = vec4(untoned(turbo(v)) * al * al * uGain, al); }`; // a thin rim is weaker than its share: light adds up, and it would shine over a pale ground

const upload = (d: Float32Array, w: number, h: number) => { const t = new THREE.DataTexture(Uint16Array.from(d, (v) => THREE.DataUtils.toHalfFloat(v)), w, h, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };

export function makePlume(exitR: number) {
  const LEN = 12, W = exitR * 1.7 + 0.24 * LEN; // long enough for FLAME_MOST exit radii before the flame fades
  const geo = new THREE.BoxGeometry(LEN, 2 * W, 2 * W); geo.translate(LEN / 2, 0, 0);
  const none = new THREE.DataTexture(new Uint16Array(4), 1, 1, THREE.RGBAFormat, THREE.HalfFloatType); none.needsUpdate = true;
  const shared = { tA: { value: none as THREE.Texture }, tB: { value: none as THREE.Texture }, uK: { value: 0 }, uFa: { value: 1 }, uFb: { value: 1 }, uR0: { value: exitR }, uPower: { value: 0 }, uJets: { value: 1 }, uOwn: { value: 1 }, uJoin: { value: 1 }, uAxes: { value: Array.from({ length: 6 }, () => new THREE.Vector2()) } };
  const u = { ...shared, uN: { value: noise3() }, uT: { value: 0 }, uSteps: { value: 40 }, uFlame: { value: 1 }, uAsh: { value: 30 }, uHaze: { value: 0 }, uSoot: { value: 0 }, uClean: { value: 0 }, uAir: { value: 1 }, uKeep: { value: 1 }, uOut: { value: 1 }, uFlare: { value: 1.7 }, uBody: { value: 1.3 }, uReach: { value: 44 }, uWet: { value: 1 }, uGrow: { value: 1 }, uCool: { value: 0 }, uHot: { value: 2500 }, uThin: { value: 6 }, uVeil: { value: 0 }, uGain: { value: 40 }, uWarm: { value: 1 }, uRag: { value: 1 }, uAfter: { value: 1 }, uBand: { value: 12 }, uTint: { value: new THREE.Vector3(1, 1, 1) }, uTone: { value: new THREE.Vector3(0.8, 0.79, 0.78) }, uAmb: { value: new THREE.Vector3(0.1, 0.11, 0.14) }, uLen: { value: LEN }, uCam: { value: new THREE.Vector3() }, uView: { value: 0 } };
  const vertexShader = 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
  const mat = new THREE.ShaderMaterial({ uniforms: u, fragmentShader: FRAG, vertexShader, transparent: true, premultipliedAlpha: true, depthWrite: false, side: THREE.FrontSide });
  const mesh = new THREE.Mesh(geo, mat), box = new THREE.Box3(new THREE.Vector3(0, -W, -W), new THREE.Vector3(LEN, W, W));
  mesh.renderOrder = 5; mesh.frustumCulled = false;
  mesh.onBeforeRender = (_r, _s, cam) => { // also called for the mirrored camera of the wet ground
    u.uCam.value.setFromMatrixPosition(cam.matrixWorld); mesh.worldToLocal(u.uCam.value);
    const inside = box.containsPoint(u.uCam.value), under = cam.matrixWorld.elements[13] < 0; // seen from under the ground, as the puddles see it, the near side of the box is under the ground too and cut away with it: there its far side is drawn, or no puddle would show the flame. Half the steps do for that
    u.uWet.value = under ? 2.6 : 1; u.uSteps.value = Math.round(under ? 0.5 * steps : steps); mat.side = inside || under ? THREE.BackSide : THREE.FrontSide; mat.depthTest = !inside;
    mat.uniformsNeedUpdate = true;
  };
  let steps = 40;
  const cutU = { ...shared, uOf: { value: 0 }, uLow: { value: 0 }, uTop: { value: 4 }, uOn: { value: 1 }, uIn: { value: 0 }, uShift: { value: 0 }, uGain: { value: 1 }, uRoom: { value: new THREE.Vector3() }, uSee: { value: 0 }, uHead: { value: -1 }, uPhase: { value: 0 }, uSide: { value: 0 }, uClock: { value: 0 }, uPort: { value: new THREE.Vector2(-1, 0) }, uHeat: { value: 1 }, uWide: { value: 0 }, tRoom: { value: none as THREE.Texture }, nA: { value: none as THREE.Texture }, nB: { value: none as THREE.Texture } };
  const cutM = new THREE.ShaderMaterial({ uniforms: cutU, vertexShader: 'attribute vec2 side; varying vec3 vP; varying vec2 vS; void main(){ vP = position; vS = side; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: CUT, transparent: true, premultipliedAlpha: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, toneMapped: false });
  const insideM = cutM.clone(); insideM.uniforms = { ...cutU, uIn: { value: 1 } }; const gasM = cutM.clone(), gasU = { ...cutU, uIn: { value: 1 }, uSee: { value: 0 }, uLow: { value: 0 }, uTop: { value: 1 }, uOn: { value: 1 }, uGain: { value: 1 } }; gasM.uniforms = gasU;
  const jetCut = new THREE.Mesh(new THREE.BufferGeometry(), cutM), inner = new THREE.Mesh(new THREE.BufferGeometry(), insideM), gas = new THREE.Mesh(new THREE.BufferGeometry(), gasM), cut = new THREE.Group(); cut.add(jetCut, inner, gas); cut.visible = false; let showCut = false, ready = false, walls: Level | null = null, room: [number, number][] = [], leg: [number, number][] = [], crowd: Crowd = { n: 1, at: 0, own: 1, join: 1 }, bore = 0, under = 0, see = 0;
  for (const m of [jetCut, inner, gas]) { m.renderOrder = 8; m.frustumCulled = false; }
  type Row = [x: number, up: number, down: number, u: number]; // radius above and below the axis, and the place in the nozzle
  const strip = (mesh: THREE.Mesh, ...all: { y: number; pts: Row[] }[]) => { // y: where the axis lies
    const pos: number[] = [], side: number[] = [], idx: number[] = []; for (const { y, pts } of all) { const n = pos.length / 3; for (const [x, r, s, u] of pts) { pos.push(x, y - s, 0, x, y, 0, x, y + r, 0); side.push(u, -1, u, 0, u, 1); } for (let i = 0; i < pts.length - 1; i++) for (const k of [0, 1]) { const a = n + 3 * i + k; idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); } }
    mesh.geometry.dispose(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('side', new THREE.Float32BufferAttribute(side, 2)); g.setIndex(idx); mesh.geometry = g;
  };
  const outline = (upTo: number, of = room) => of.filter(([x]) => x < upTo).map(([x, r]): Row => (r < 0 ? [x, bore, under, -1] : [x, r, r, -1]));
  let lanes: [x0: number, x1: number, y0: number, y1: number][] = [], held: [from: number, to: number] = [0, 0]; // held: from the front of the spider to the back of the grid
  /** The chamber up to a place, and what follows it. Beside propellant that stands free, and through its grid, the gas has several ways: each is a strip of its own, with its own middle and its own walls. */
  const chamber = (upTo: number, then: Row[] = []): { y: number; pts: Row[] }[] => {
    const all = outline(upTo); if (!lanes.length) return [{ y: 0, pts: [...all, ...then] }]; const [a, b] = held, wall = room.filter(([, r]) => r >= 0), at = (x: number): Row => { const i = Math.max(1, wall.findIndex((p) => p[0] >= x)), [p, q] = [wall[i - 1], wall[i]], r = p[1] + ((q[1] - p[1]) * (x - p[0])) / Math.max(1e-9, q[0] - p[0]); return [x, r, r, -1]; };
    const n = then.findIndex((p) => p[0] > b), [p, q] = [then[n - 1], then[n]], t = p && q ? (b - p[0]) / (q[0] - p[0]) : 0, join = p && q && p[3] >= 0 ? [p.map((v, i) => v + t * (q[i] - v)) as Row] : []; // a wide throat has its solved flow begin beside the charge: it is shown from the grid on
    return [{ y: 0, pts: [...all.filter((p) => p[0] < a), at(a)] }, ...lanes.map(([x0, x1, y0, y1]) => { const h = (y1 - y0) / 2; return { y: (y0 + y1) / 2, pts: [[x0, h, h, -1], [x1, h, h, -1]] as Row[] }; }), { y: 0, pts: [at(b), ...all.filter((p) => p[0] > b), ...join, ...then.filter((p) => p[0] > b)] }];
  };
  /** The inside of the motor as a strip of columns: the chamber as it is cut on the upright plane, then the solved nozzle. */
  const line = () => {
    const port = room.filter(([, r]) => r < 0); if (port.length) cutU.uPort.value.set(port[0][0], port[port.length - 1][0]);
    const own = shared.uR0.value * crowd.own, l = walls, solved: Row[] = []; if (l) { const n = l.x.length - 1; solved.push([l.x[0] * own, l.r[0] * own, l.r[0] * own, -1]); for (let i = 0; i <= n; i++) solved.push([l.x[i] * own, l.r[i] * own, l.r[i] * own, i / n]); }
    if (crowd.n < 2) { strip(gas, ...chamber(Infinity)); if (l) strip(inner, ...chamber(l.x[0] * own - 1e-4, solved)); return; }
    const y = crowd.at * shared.uR0.value, axes = crowd.n % 2 ? [y] : [y, -y], start = chamber(Infinity); // the upright plane cuts the nozzle at the top, and with an even number the one at the bottom too
    strip(gas, ...start, ...axes.map((y) => ({ y, pts: outline(Infinity, leg) }))); if (l) strip(inner, ...start, ...axes.map((y) => ({ y, pts: [...outline(l.x[0] * own - 1e-4, leg), ...solved] })));
  };
  // The stand-in of the solver keeps a core of 22 exit radii, where a solved jet has mixed after about 10, and it has no long shoulders: the flame would open like a cone until the first case is solved. So its mixing is drawn again here, after the solved ones
  const drafts = new WeakMap<Float32Array, Float32Array>(), mixed = (l: Level) => {
    if (l.solved) return l.jet; let d = drafts.get(l.jet); if (d) return d; drafts.set(l.jet, (d = l.jet.slice()));
    for (let a = 0; a < JET.w; a++) for (let b = 0; b < JET.h; b++) { const q = 4 * (b * JET.w + a), x = (LENGTH * (a + 0.5)) / JET.w, r = Math.max(0, HEIGHT * ((b + 0.5) / JET.h) ** JET.bend - Math.max(0, 1.1 - 0.065 * x)) / (0.05 + 0.053 * x), y = 1 / (1 + r * r) / (1 + (x / 27) ** 2.6), old = l.jet[q + 3], own = old > 0.05 ? (l.jet[q + 2] - (1 - old) * 0.293) / old : 0.55 * (l.tc / 1000); d[q] = l.jet[0] * y; d[q + 2] = y * own + (1 - y) * 0.293; d[q + 3] = y; } return d; };
  const maps = new Map<Float32Array, THREE.Texture>(), tex = (l: Float32Array, w = JET.w, hh = JET.h) => { let t = maps.get(l); if (!t) { t = upload(l, w, hh); maps.set(l, t); if (maps.size > 28) { const [k, old] = maps.entries().next().value!; if (![shared.tA.value, shared.tB.value, cutU.nA.value, cutU.nB.value].includes(old)) { old.dispose(); maps.delete(k); } } } return t; };
  return {
    mesh, cut, u, cutU,
    /** How many steps each line of sight takes through the flame. */
    quality(n: number) { steps = n; },
    /** The flow to draw: two solved cases and the place between them. */
    flow(a: Level, b: Level, k: number, shift: number) { cutU.nA.value = tex(a.noz, NOZ.w, NOZ.h); cutU.nB.value = tex(b.noz, NOZ.w, NOZ.h); cutU.uShift.value = shift; ready = a.solved; if (!walls || walls.key !== a.key || walls.solved !== a.solved) { walls = a; line(); } const L = a.first + (b.first - a.first) * k; shared.tA.value = tex(mixed(a)); shared.tB.value = tex(mixed(b)); shared.uK.value = k; shared.uFa.value = a.first / L; shared.uFb.value = b.first / L; },
    /** The radius of the exit, and the outline of the chamber from the head to the nozzle (x from the exit, radius); a radius below 0 stands for the bore of the charge. With several nozzles `one` is the path of one of them about its own axis, and the chamber ends where they begin. */
    size(r0: number, chamber: [number, number][], c: Crowd, one: [number, number][] = []) {
      shared.uR0.value = r0; crowd = c; leg = one; shared.uJets.value = c.n; shared.uOwn.value = c.own; shared.uJoin.value = c.join; shared.uAxes.value.forEach((v, k) => v.set(Math.cos((2 * Math.PI * k) / c.n), Math.sin((2 * Math.PI * k) / c.n)).multiplyScalar(c.at)); u.uFlare.value = Math.max(1.7, c.at + 1.7 * c.own); u.uBody.value = 1.3 * Math.max(1, c.at + c.own); room = chamber; walls = null; gasU.uHead.value = cutU.uHead.value = chamber[0][0]; line(); jetCut.geometry.dispose(); jetCut.geometry = new THREE.PlaneGeometry(40 * r0, 14 * r0).translate(20 * r0, 0, 0); },
    /** The outline of the chamber again, when the ends of the charge have burned back. */
    room(chamber: [number, number][]) { room = chamber; line(); },
    /** The ways of the gas beside propellant that stands free: x from the exit, and y from the axis. `wide`: the radius of the charge. `span`: from where to where these ways reach. None for a port in one body. */
    lanes(all: [number, number, number, number][], wide: number, span: [number, number]) { if (!all.length && !lanes.length) return; lanes = all; held = span; gasU.uWide.value = all.length ? wide : 0; line(); },
    /** The state of the chamber: ln(p ÷ outside), temperature in 1000 K, and the radius of the bore above and below the axis. */
    chamber(lnp: number, T: number, r: number, s: number) { cutU.uRoom.value.set(lnp, T, 0); if (Math.abs(r - bore) + Math.abs(s - under) > 0.0003) { bore = r; under = s; line(); } },
    /** The gas along the axis: Mach number, ln(p ÷ p at the nozzle), temperature ÷ flame and the shape of the wave; then the wave across the port. */
    profile(d: Float32Array, w: number) { cutU.tRoom.value.dispose(); cutU.tRoom.value = gasU.tRoom.value = upload(d, w, 2); },
    /** What the space in the motor shows: 0 nothing, 1 pressure, 2 a wave, 3 the hot gas. */
    see(v: number) { see = v; },  gasU,
    section(on: boolean) { showCut = on; },
    /** `still`: no firing yet, so the section shows the flow just after ignition. `whole`: the thrust that says how solid the flame looks. */
    set(power: number, t: number, still: boolean, whole = power) { shared.uPower.value = whole; u.uT.value = t % 1000; mesh.visible = power > 0.002 && !(showCut && ready); cutU.uOn.value = still ? 1 : Math.min(1, power * 3); const solved = showCut && ready && cutU.uOn.value > 0.01; jetCut.visible = inner.visible = solved; gasU.uSee.value = see; gasM.depthTest = see === 3; // the straps and the stand are in front of the gas
      gasU.uClock.value = t % 1000; gasU.uOn.value = see === 3 ? Math.min(1, power * 1.6) : cutU.uOn.value; gas.visible = see > 0 && gasU.uOn.value > 0.01 && !(showCut && ready && see === 3); cut.visible = solved || gas.visible; },
    dispose() { geo.dispose(); mat.dispose(); cutM.dispose(); insideM.dispose(); jetCut.geometry.dispose(); inner.geometry.dispose(); u.uN.value.dispose(); for (const m of maps.values()) m.dispose(); },
  };
}
