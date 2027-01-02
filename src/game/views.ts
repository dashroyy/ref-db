// The sensor views: an infrared camera, an ultraviolet camera, and a UV lamp for the inspection of the case. In a sensor
// view every solid gets a plain material that writes a signal (a temperature in °C for infrared, light for UV) and the
// last pass of the picture turns the signal into colour. Motor temperatures are computed (src/lib/game/heat.ts). The
// surroundings, the exhaust and the UV light are drawn. Here too: the light that hot parts send out in the normal view, by their
// temperature and by what their surface is made of (src/lib/game/radiate.ts).
import * as THREE from 'three';
import { AFT, ALONG, ANGLES, DEPTHS, ROWS, RUNS, STATIONS, T_AIR, type Heat } from '../lib/game/heat.ts';
import { NOZZLE_GLSL, POINTS, nozzleWay, readNozzle } from '../lib/game/nozzleread.ts';
import { BURNT, RADIATE_GLSL, SCORCH, SCORCH_GLSL, TEMPER, TEMPER_GLSL, glow, openTo, skinsOf, slopeFor, surfaceOf, temperOf, type Has, type Skin, type Surface } from '../lib/game/radiate.ts';
import { aftInsulOf, caseRi, type MotorDesign } from '../lib/game/motor.ts';
import { closureOf, metalOf } from '../lib/game/motor.ts';
import { frontShape } from '../lib/game/front.ts';
import { sizeOf } from '../lib/game/size.ts';
import type { Materials } from './materials.ts';
import { DISC } from './firelight.ts';

/**
 * The heat of a front that is no dome, for the picture. The heat model has the front as wall metal behind the insulation of the ends. A lid is many times as thick, so the same heat warms it that much less: `share` of the rise of the wall. Its lining is as
 * the model has it. `x`: the inner face of the lining of a flat front, or the middle of the ellipse of a dish, whose outside has the half axes `deep` and `wide`. `fade`: how far in front of that place the metal is all lid. mm
 */
export function frontHeat(d: MotorDesign): { x: number; share: number; fade: number; deep: number; wide: number; t: number } | null {
  const q = frontShape(d); if (!q) return null; const k = sizeOf(d), S = q.s, c = metalOf(d).heat, l = S.kind === 'flat' ? c : closureOf(d).heat, dish = S.kind !== 'flat' && !S.flat, edge = Math.max(...q.lining?.map((p) => p[0]) ?? [q.x]), rim = S.a - S.rimT;
  return { x: dish ? q.x * k - (S.kind === 'bolts' ? 0 : S.seal) : S.kind === 'flat' ? q.bare[1][0] * k + (q.bare[2][0] - q.bare[1][0]) * k : edge * k, share: Math.min(1, (d.wall * c.rho * c.cp) / (S.t * l.rho * l.cp)), fade: 0.06 * d.caseOd, deep: dish ? rim / 2 + S.t : 0, wide: dish ? rim + S.t : 1, t: S.t };
}
export type View = 'normal' | 'ir' | 'uv' | 'lamp';
export const VIEW_ID: Record<View, number> = { normal: 0, ir: 1, uv: 2, lamp: 3 };

const table = (w: number, h: number, format: THREE.PixelFormat = THREE.RedFormat, each = 1, v = 0) => { const t = new THREE.DataTexture(new Float32Array(w * h * each).fill(v), w, h, format, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; }, data = (t: THREE.DataTexture) => t.image.data as unknown as Float32Array;

/** The temperatures of one motor on the graphics card. A scene has one, and its materials read from it. Each place has two: °C now, and the hottest so far. */
export function makeField() {
  const path = table(POINTS, 2, THREE.RGBAFormat, 4), two = (h: number) => table(DEPTHS, h, THREE.RGFormat, 2, T_AIR), now = [new Float32Array(ROWS * DEPTHS), new Float32Array(STATIONS * DEPTHS)], top = now.map((a) => new Float32Array(a)); let of: Heat | null = null, seen = 0;
  const u = {
    uCase: { value: two(ROWS) }, uNoz: { value: two(STATIONS) }, uPath: { value: path },
    uAngle: { value: table(ANGLES, 1, THREE.RGFormat, 2) }, uAlong: { value: table(ALONG, 1, THREE.RGBAFormat, 4) }, uReach: { value: new THREE.Vector2(-0.46, 0.49) }, // which row of uCase each place takes, and where uAlong starts and ends, m
    uSoak: { value: T_AIR }, // °C, of the parts that are not calculated: the temperature of the motor before ignition
    uRad: { value: new THREE.Vector3(0.094, 0.1, 0.089) }, uAft: { value: 0.089 }, // bore and outside of the case tube, and bore at the front end and at the aft end, m
    uAx: { value: new THREE.Vector4(-0.46, 0.474, 0.7, 0.0512) }, // head end of the tube, start and end of the nozzle path, depth of the dome, m
    uLid: { value: new THREE.Vector4(-1e3, 1, 1, 0) }, uDish: { value: new THREE.Vector4(1, 1, 1, 1) }, // a front without a dome (frontHeat): where its lining starts, m, how much of the rise of the wall its metal has, over what length that sets in, m, and the depth of a dish, m, or 0 for a flat one; then the half width of the dish, the bore of the case, the thickness of the lid and that of the wall, m
    uBurn: { value: 0 }, uFire: { value: new THREE.Vector4(0, 0, 0, 0) }, uJet: { value: new THREE.Vector2(2.8, 0.12) }, // flame position and power, for the UV view; its length and half width, m, for what mirrors it
    uDev: { value: 0 }, uGlow: { value: new THREE.Vector2(0, 1) }, uTinted: { value: 0 }, // uGlow: how bright the light of the hot parts is in this picture, 0 while none is hot enough to be seen, and the slope of its shoulder. uTinted: the hottest that the metal of the case has been, °C
    uBars: { value: T_AIR }, // °C, what the steel of a support grid may have reached by now. Drawn, not calculated: see `warming`
    uRead: { value: 0 }, uRound: { value: new THREE.Vector2(20, 20) }, // the emissivity that is set in the infrared camera, or 0 for the temperature itself; what bare metal mirrors from below and from above, °C
  };
  const skins = {} as Record<Has, { skin: Skin; surface: Surface; eye: { value: THREE.Vector4 }; camera: { value: THREE.Vector4 }; metal: { value: number }; temper: { value: THREE.Vector2 } }>, stuff = new WeakMap<THREE.Material, Has>(), parts: THREE.Mesh[] = [];
  const skin = (d: MotorDesign | null) => { const of = d ?? ({} as MotorDesign); for (const [k, s] of Object.entries(skinsOf(of)) as [Has, Skin][]) { const f = surfaceOf(of, k), q = (skins[k] ??= { skin: s, surface: f, eye: { value: new THREE.Vector4() }, camera: { value: new THREE.Vector4() }, metal: { value: 0 }, temper: { value: new THREE.Vector2() } }); q.skin = s; q.surface = f; q.eye.value.set(f.fresh.eye, f.hot.eye, f.from, f.to); q.camera.value.set(f.fresh.camera, f.hot.camera, f.from, f.to); q.metal.value = +f.metal; q.temper.value.set(...temperOf(s)); } }; skin(null);
  /** The hottest so far. It goes on from the last time, and starts again when the time goes back or the motor changes. */
  const climb = (h: Heat, t: number, again: boolean) => { if (again || t < seen) { seen = 0; for (const a of top) a.fill(-273); } const n = Math.min(24, Math.max(1, Math.ceil((t - seen) / 0.3))); for (let i = 1; i <= n; i++) { const s = seen + (t - seen) * (i / n) ** 2.5; h.rowsAt(s, now[0]); h.nozzleAt(s, now[1]); now.forEach((a, k) => { const b = top[k]; for (let j = 0; j < a.length; j++) if (a[j] > b[j]) b[j] = a[j]; }); } seen = t; };
  const send = () => [u.uCase.value, u.uNoz.value].forEach((q, k) => { const o = data(q), a = now[k], b = top[k]; for (let j = 0; j < a.length; j++) { o[2 * j] = a[j]; o[2 * j + 1] = b[j]; } q.needsUpdate = true; });
  /** The value between the points of a table, as the shader reads it. */
  const read = (a: Float32Array, w: number, x: number, y: number) => { const n = a.length / w, p = Math.min(1, Math.max(0, x)) * (w - 1), q = Math.min(n - 1, Math.max(0, y)), i = Math.min(w - 2, Math.floor(p)), j = Math.min(Math.max(0, n - 2), Math.floor(q)), f = p - i, g = q - j, k = Math.min(n - 1, j + 1); return (a[j * w + i] * (1 - f) + a[j * w + i + 1] * f) * (1 - g) + (a[k * w + i] * (1 - f) + a[k * w + i + 1] * f) * g; };
  return {
    u, skins, stuff, /** The parts of the motor in a sensor view, for the pointer. */ parts, skin,
    /** The temperatures of the nozzle now, °C: rows of DEPTHS values, as nozzleAt() gives them. The table of the graphics card holds the hottest so far beside each, so nothing else may read from it. */
    nozzle: now[1] as Readonly<Float32Array>,
    shape(rg: number, ro: number, re: number, head: number, x0: number, x1: number, dome: number, d: MotorDesign) { // mm; rg and re: bore of the insulation, in the tube and at the front end
      u.uRad.value.set(rg / 1000, ro / 1000, re / 1000); u.uAft.value = (caseRi(d) - aftInsulOf(d)) / 1000; u.uAx.value.set(head / 1000, x0 / 1000, x1 / 1000, dome / 1000); const lid = frontHeat(d); if (lid) u.uLid.value.set(lid.x / 1000, lid.share, lid.fade / 1000, lid.deep / 1000); else u.uLid.value.set(-1e3, 1, 1, 0); if (lid) u.uDish.value.set(lid.wide / 1000, caseRi(d) / 1000, lid.t / 1000, d.wall / 1000);
      nozzleWay(d, data(path) as Float32Array<ArrayBuffer>); path.needsUpdate = true;
    },
    set(h: Heat | null, t: number) {
      const again = h !== of; if (h && again) { data(u.uAngle.value).set(h.angle); data(u.uAlong.value).set(h.along); u.uAngle.value.needsUpdate = u.uAlong.value.needsUpdate = true; u.uReach.value.set(h.x0 / 1000, h.x1 / 1000); u.uSoak.value = h.tempC; } of = h;
      u.uBars.value = h && t > 0 ? u.uSoak.value + 1150 * (1 - Math.exp((-0.11 * t) / u.uRad.value.y)) : u.uSoak.value;
      if (h) { climb(h, t, again); u.uBurn.value = t > 0 && t < h.end ? 1 : 0; } else { for (const a of [...now, ...top]) a.fill(u.uSoak.value); u.uBurn.value = 0; seen = 0; }
      let m = 0; for (let r = 0; r < ROWS; r++) m = Math.max(m, top[0][r * DEPTHS + DEPTHS - 1], top[0][r * DEPTHS + DEPTHS - 5]); u.uTinted.value = m; send();
    },
    /** A motor that has not been fired yet is at this temperature all through. */
    rest(T: number) { if (of || u.uSoak.value === T) return; u.uSoak.value = T; this.set(null, 0); },
    /** The hottest wall that the gas has touched, °C: the brightest place of the motor. */
    hottest() { let m = -273; for (const a of now) for (let i = 0; i < a.length; i += DEPTHS) m = Math.max(m, a[i]); return m; },
    /** Set how bright the hot parts are. `open`: the light of `glow` in this picture, with the camera set for what lies round the motor. It closes for a part that is far too bright, as an automatic one does, and the hottest place comes out no brighter than `hold`: so a hot nozzle keeps its form and its colour. */
    shine(open: number, hold: number, most = 100) { const T = this.hottest(), top = glow(T + 273)[0], k = Math.min(open, most / top); /* most: how far too bright it may be */ u.uGlow.value.set(T < 480 ? 0 : k, slopeFor(k * top, hold)); },
    /** The light, red, green and blue, that leaves the wall of the cone `far` of the way from the throat to the exit. */
    mouth(far = 0.6) { const s = u.uAx.value, x = s.y + (s.z - s.y) * (1 / 3 + (2 / 3) * far), T = readNozzle(now[1], data(path), (x - s.y) / (s.z - s.y), 0); return glow(T + 273).map((v) => v * 0.9) as [number, number, number]; },
    /** The computed temperature at a point of a part, in the axes of the motor (m): °C now, and the hottest so far. The same sums as in the shader below. `on`: the part that the piece belongs to: the metal boss and the end ring of a wound case take the heat of the case. */
    at(p: THREE.Vector3, k: Has, on?: string): [now: number, top: number] {
      const x = u.uAx.value, q = u.uRad.value, r = Math.hypot(p.y, p.z); if (k === 'charge' || on === 'plug') return [u.uSoak.value, u.uSoak.value];
      if (k !== 'case' && k !== 'insulation' && k !== 'coat' && on !== 'case' && on !== 'lid') { if (p.x < 0) return [u.uSoak.value, u.uSoak.value]; const s = (p.x - x.y) / (x.z - x.y); return [now, top].map((a) => readNozzle(a[1], data(path), s, r)) as [number, number]; }
      const F = u.uLid.value, D = u.uDish.value, intoLid = (x: number, r: number) => { if (F.w <= 0) return Math.hypot(x, Math.max(0, r - q.z)) - (D.y - q.z); const a = x / F.w, b = r / D.x, l = Math.max(Math.hypot(a, b), 1e-4); return D.z - ((1 - l) * l) / Math.max(1e-3, Math.hypot(a / F.w, b / D.x)); }; let d = (r - q.x) / (q.y - q.x), e = r, part = 1; if (F.x > -100) { if (p.x < F.x) { const s = intoLid(p.x - F.x, r); e = D.y + (s > 0 ? (s * D.w) / D.z : s); d = (e - q.x) / (q.y - q.x); if (s > 0) { const v = Math.min(1, (F.x - p.x) / F.z); part = 1 + (F.y - 1) * v * v * (3 - 2 * v); } } } else if (p.x < x.x) { e = q.y * Math.hypot((p.x - x.x) / x.w, r / q.y); d = (e - q.x) / (q.y - q.x); } const rim = p.x > 0 ? u.uAft.value : q.z, de = (e - rim) / (q.y - rim), an = data(u.uAngle.value), al = data(u.uAlong.value), f = ((((Math.atan2(p.z, p.y) / (2 * Math.PI)) % 1) + 1) % 1) * ANGLES, i = Math.floor(f) % ANGLES, j = (i + 1) % ANGLES, mix = (a: number, b: number, c: number) => a + c * (b - a);
      const l = Math.min(1, Math.max(0, (p.x - u.uReach.value.x) / (u.uReach.value.y - u.uReach.value.x))) * (ALONG - 1), n = Math.min(ALONG - 2, Math.floor(l)), a = (c: number) => mix(al[4 * n + c], al[4 * n + 4 + c], l - n), w = (c: number) => mix(an[2 * i + c], an[2 * j + c], f - Math.floor(f));
      return [now, top].map((t) => mix(mix(read(t[0], DEPTHS, d, Math.min(mix(w(0), w(1), a(1)), a(0))), read(t[0], DEPTHS, de, p.x > 0 ? AFT : RUNS), a(2)), read(t[0], DEPTHS, d, RUNS + 1), a(3))).map((T) => (part < 1 ? u.uSoak.value + part * (T - u.uSoak.value) : T)) as [number, number];
    },
  };
}
export type Field = ReturnType<typeof makeField>;

/** GLSL: the computed temperature at a point p of the motor (m, in the axes of the motor), now and the hottest so far. Each has a start value and one return, or Direct3D warns. `nozF`: the nozzle and the closure round it; `caseF`: the case and its insulation. */
const LERP_GLSL = /* glsl */ `uniform vec4 uAx; uniform float uSoak;
vec2 lerpF(sampler2D s, vec2 p, ivec2 n){ vec2 q = clamp(p, 0.0, 1.0) * vec2(n - 1); ivec2 i = ivec2(q), j = min(i + 1, n - 1); vec2 f = fract(q);
  return mix(mix(texelFetch(s, i, 0).rg, texelFetch(s, ivec2(j.x, i.y), 0).rg, f.x), mix(texelFetch(s, ivec2(i.x, j.y), 0).rg, texelFetch(s, j, 0).rg, f.x), f.y); }`;
const CASE_GLSL = /* glsl */ `uniform sampler2D uCase, uAngle, uAlong; uniform vec2 uReach; uniform vec3 uRad; uniform float uAft; uniform vec4 uLid, uDish;
// how deep a place lies in the metal of a front without a dome, m: less than 0 in its lining. A dish: by the distance from its outside
float intoLid(float x, float r){ if (uLid.w <= 0.0) return length(vec2(x, max(0.0, r - uRad.z))) - (uDish.y - uRad.z); vec2 e = vec2(x / uLid.w, r / uDish.x); float l = max(length(e), 1e-4); return uDish.z - (1.0 - l) * l / max(1e-3, length(e / vec2(uLid.w, uDish.x))); }
vec2 rowF(float row, float d){ return lerpF(uCase, vec2(d, row / ${ROWS - 1}.0), ivec2(${DEPTHS}, ${ROWS})); }
vec2 caseF(vec3 p){ float r = length(p.yz); // the row of the time at which the flame gets here, from the port or from a burning end; then the ends of the motor, and the part inside the closure
    float d = (r - uRad.x) / (uRad.y - uRad.x), b = p.x > 0.0 ? uAft : uRad.z, q = r, part = 1.0; if (uLid.x > -100.0) { if (p.x < uLid.x) { float s = intoLid(p.x - uLid.x, r); q = uDish.y + (s > 0.0 ? s * uDish.w / uDish.z : s); d = (q - uRad.x) / (uRad.y - uRad.x); if (s > 0.0) part = mix(1.0, uLid.y, smoothstep(0.0, uLid.z, uLid.x - p.x)); } } else if (p.x < uAx.x) { q = uRad.y * length(vec2((p.x - uAx.x) / uAx.w, r / uRad.y)); d = (q - uRad.x) / (uRad.y - uRad.x); } float de = (q - b) / (uRad.y - b);
    float s = fract(atan(p.z, p.y) / 6.2831853) * ${ANGLES}.0; int i = int(s) % ${ANGLES}; vec2 w = mix(texelFetch(uAngle, ivec2(i, 0), 0).rg, texelFetch(uAngle, ivec2((i + 1) % ${ANGLES}, 0), 0).rg, fract(s));
    float l = clamp((p.x - uReach.x) / (uReach.y - uReach.x), 0.0, 1.0) * ${ALONG - 1}.0; int n = min(int(l), ${ALONG - 2}); vec4 a = mix(texelFetch(uAlong, ivec2(n, 0), 0), texelFetch(uAlong, ivec2(n + 1, 0), 0), l - float(n));
    vec2 T = vec2(0.0); if (a.w < 0.999) T = rowF(min(mix(w.x, w.y, a.y), a.x), d); if (a.z > 0.001) T = mix(T, rowF(p.x > 0.0 ? ${AFT}.0 : ${RUNS}.0, de), a.z); if (a.w > 0.001) T = mix(T, rowF(${RUNS + 1}.0, d), a.w); return part < 1.0 ? uSoak + part * (T - uSoak) : T; }`;

/** GLSL: no surface takes the heat evenly. A slow noise over the case, to be read with `caseF`, so that the edge of a colour is not ruled. Drawn. */
const UNEVEN_GLSL = /* glsl */ `float bitOf(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); } vec2 overCase(vec3 p){ return vec2(p.x / uRad.y, atan(p.z, p.y)); }
float softOf(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(bitOf(i), bitOf(i + vec2(1.0, 0.0)), f.x), mix(bitOf(i + vec2(0.0, 1.0)), bitOf(i + vec2(1.0, 1.0)), f.x), f.y); }
float flakes(vec2 p){ return 0.5 * softOf(p) + 0.3 * softOf(mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3) + 0.2 * softOf(mat2(1.5, -3.7, 3.7, 1.5) * p + 2.9); } // three layers, each turned against the last, or one sees the squares that they are made of
float hottestF(vec3 p){ return caseF(p).y + 44.0 * (flakes(overCase(p) * 5.0) - 0.5); }`;

const SOLID_V = /* glsl */ `varying vec3 vP, vN, vV, vW; void main(){ vP = position; vN = normalize(normalMatrix * normal);
  #include <begin_vertex>
  #include <project_vertex>
  vV = -mvPosition.xyz; vec4 w = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    w = instanceMatrix * w; vP = w.xyz; vN = normalize(normalMatrix * mat3(instanceMatrix) * normal);
  #endif
  vW = (modelMatrix * w).xyz; }`;
const SOLID_F = /* glsl */ `varying vec3 vP, vN, vV, vW; uniform float uView, uKind, uT, uDev, uBurn, uRead, uBare, uBars; uniform vec2 uJet, uRound; uniform vec4 uFire, uSkin; ${LERP_GLSL} ${NOZZLE_GLSL} ${CASE_GLSL} ${RADIATE_GLSL}
float h2(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
// what a surface mirrors, as the camera gets it: the ground below, the roof and a cold sky above, and the flame, blurred by the marks of the tool. Drawn
float mirrored(vec3 n, vec3 v){ vec3 r = reflect(-v, n), a = vec3(uFire.x - 0.6, uFire.yz), w = vW - a; float s = inBand(mix(uRound.x, uRound.y, smoothstep(-0.2, 0.7, r.y))); if (uFire.w >= 0.02) {
  float t = max(0.0, (r.x * w.x - dot(r, w)) / max(1.0 - r.x * r.x, 1e-3)); vec3 q = a + vec3(clamp(w.x + r.x * t, 0.0, uJet.x), 0.0, 0.0); t = max(0.0, dot(q - vW, r)); float wide = uJet.y + 0.3 * t, d = length(vW + r * t - q) / wide;
  s = mix(s, inBand(1500.0), min(1.0, uFire.w) * uJet.y / wide * exp(-d * d)); } return s; }
void main(){ vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N; float e = abs(dot(N, normalize(vV)));
  if (uView < 1.5) { // infrared: temperature, with a little shape so that a cold part can still be read
    vec2 F = uKind < 0.5 || uKind > 2.5 ? vec2(uT) : uKind < 1.5 ? caseF(vP) : nozF(vP); float T = F.x; if (uKind > 2.5 && uKind < 3.5) T = uSoak; if (uKind > 3.5) T = uKind > 4.5 ? min(uBars, caseF(vP).x) : uBurn > 0.5 ? 620.0 : uT;
    vec3 nw = normalize((vec4(N, 0.0) * viewMatrix).xyz); T += (nw.y * 3.0 + e * 4.0 - 4.0);
    if (uKind < 0.5) T += 0.5 * abs(uRound.x - uRound.y) * (0.6 * n2(vW.xz * 0.7 + vW.y) + 0.4 * n2(vW.xz * 3.1 + 2.0 * vW.y) - 0.5); // outdoors no two metres of ground or wall are equally warm. Drawn
    if (uRead > 0.0) { float k = aslant(mix(uSkin.x, uSkin.y, smoothstep(uSkin.z, uSkin.w, F.y)), e, uBare); T = fromBand((k * inBand(T) + (1.0 - k) * mirrored(nw, normalize(cameraPosition - vW)) - (1.0 - uRead) * inBand(20.0)) / uRead); } // what the camera reads, by the emissivity that is set in it
    gl_FragColor = vec4(T, 0.0, 0.0, 1.0); return; }
  if (uView < 2.5) { // ultraviolet camera: only what the flame lights
    vec3 l = uFire.xyz - vW; vec3 nw = normalize((vec4(N, 0.0) * viewMatrix).xyz); float k = uFire.w * max(0.0, dot(nw, normalize(l)) + 0.15) * 0.5 / (0.3 + dot(l, l));
    gl_FragColor = vec4(vec3(0.42, 0.22, 1.0) * k + vec3(0.004, 0.003, 0.009) * (0.4 + e), 1.0); return; }
  // UV lamp: a dark violet part, and penetrant that glows where it bleeds out of an open flaw. The lamp is held over the motor, on the side of the viewer, so the floor and the room behind it are nearly black
  vec3 lw = vec3(-0.35, 1.25, 1.35) - vW, no = normalize((vec4(N, 0.0) * viewMatrix).xyz); float near = 2.4 * max(0.0, dot(no, normalize(lw))) / dot(lw, lw); vec3 c = vec3(0.036, 0.012, 0.115) * (uKind < 0.5 ? 0.10 * exp(-0.3 * dot(vW, vW)) + 0.30 * near : 0.10 + near); if (uKind > 0.5) c += vec3(0.07, 0.035, 0.2) * pow(1.0 - e, 3.0);
  if (uKind > 0.5 && uKind < 1.5 && vP.x > uAx.x && abs(length(vP.yz) - uRad.y) < 0.0004) { float s = (atan(vP.z, vP.y) - 0.98) * uRad.y, x = vP.x * 0.46 / -uAx.x; // the flaw covers the same share of any case
    float wash = exp(-s * s / 9e-6); c = c * (1.0 - 0.45 * wash) + vec3(0.030, 0.075, 0.004) * wash; // the weld seam holds a little of the wash
    float on = smoothstep(-0.27, -0.25, x) * smoothstep(0.13, 0.10, x), wob = (n2(vec2(x * 60.0, 3.0)) - 0.5) * 0.0024, w = (0.0004 + 0.0021 * uDev * n2(vec2(x * 150.0, 8.0)));
    float d = abs(s - wob); c += vec3(0.80, 2.0, 0.08) * on * uDev * (exp(-d * d / (w * w)) + 0.16 * exp(-d / 0.004)) * (0.45 + 0.8 * n2(vec2(x * 90.0, 1.0)));
    vec2 g = vec2(x, s) * 420.0; c += vec3(0.30, 0.75, 0.04) * step(0.9988, h2(floor(g))) * smoothstep(0.48, 0.15, length(fract(g) - 0.5)) * uDev; }
  gl_FragColor = vec4(c, 1.0); }`;

const NOZZLE = ['throat', 'cone', 'closure', 'bolts', 'seal'];
/** Put a scene in a sensor view, or back. Called on every frame of a sensor view, so that new pieces are caught too. */
export function applyView(scene: THREE.Object3D, view: View, F: Field, warm: { ground: number; lamp: number; sky?: number; read?: number }) {
  const id = VIEW_ID[view]; F.parts.length = 0; F.u.uRead.value = warm.read ?? 0; F.u.uRound.value.set(warm.ground, warm.sky ?? warm.ground);
  scene.traverse((o) => {
    const m = o as THREE.Mesh, U = m.userData; if (!(m.material || (o as THREE.LineSegments).isLine)) return;
    const own = ((U.plain ?? m.material) as THREE.ShaderMaterial).uniforms;
    if (own?.uView) { own.uView.value = id; if (own.uChill) for (const k of ['uRead', 'uRound', 'uFire'] as const) own[k].value = F.u[k].value; /* the people (crew.ts) */ return; }
    if (view === 'normal') { if (U.plain) { m.material = U.plain; delete U.plain; } if (U.off) { o.layers.enable(0); delete U.off; } return; }
    const all = U.plain ?? m.material, mat = (Array.isArray(all) ? all[0] : all) as THREE.MeshStandardMaterial, coat = U.coat as string | undefined; // a plate or a band can only be told from its case by what it sends out, so it is there in the picture of what the camera reads. The UV lamp looks at the case before anything stands on it
    if ((mat as unknown as THREE.ShaderMaterial).isShaderMaterial || !m.isMesh || (coat ? coat === 'paint' || id !== 1 || !(warm.read! > 0) : mat.transparent)) { if (!U.off) { U.off = true; o.layers.disable(0); } return; }
    if (U.off) { delete U.off; o.layers.enable(0); }
    if (!U.plain) {
      const part = U.part as string | undefined, kind = part === 'case' || part === 'insulation' || (part === 'lid' && F.stuff.get(mat) === 'closure') ? 1 : part && NOZZLE.includes(part) ? 2 : part === 'grid' ? (F.stuff.get(mat) === 'insulation' ? 1 : 5) : part === 'charge' ? (mat.emissive ? (mat.emissive.r > 0.5 ? 4 : 3) : 4) : 0;
      const has = part === 'charge' ? 'charge' : F.stuff.get(mat), own = has && F.skins[has]; // what stands on the range is painted, wood, stone or bare metal
      U.plain = all; /* a board has a material for each side, and a sensor sees one thing */ m.material = new THREE.ShaderMaterial({ vertexShader: SOLID_V, fragmentShader: SOLID_F, side: mat.side, polygonOffset: mat.polygonOffset, polygonOffsetFactor: mat.polygonOffsetFactor, polygonOffsetUnits: mat.polygonOffsetUnits, uniforms: { ...F.u, uView: { value: id }, uKind: { value: kind }, uT: { value: 20 }, uSkin: own ? own.camera : { value: new THREE.Vector4(0.92 - 0.72 * (mat.metalness ?? 0), 0.92, 1e4, 2e4) }, uBare: own ? own.metal : { value: mat.metalness > 0.6 ? 1 : 0 } } });
      U.lit = (mat as unknown as THREE.MeshBasicMaterial).isMeshBasicMaterial;
    }
    if (U.part) F.parts.push(m); const s = (m.material as THREE.ShaderMaterial).uniforms; s.uView.value = id;
    s.uT.value = U.hot !== undefined ? U.hot : U.lit ? warm.lamp : U.chunk ? 300 + 60 * mat.emissiveIntensity : U.part ? F.u.uSoak.value : warm.ground;
  });
}
/** Remove the sensor materials of parts that are about to be thrown away. */
export const dropView = (root: THREE.Object3D) => root.traverse((o) => { const m = o as THREE.Mesh, U = m.userData; if (U.plain) { (m.material as THREE.Material).dispose(); m.material = U.plain; delete U.plain; } });

/**
 * The light of the hot parts, added to their normal materials: Planck's law for three colours, times the emissivity of the surface, at the computed temperature of every point. A bore shows its own light many
 * times over, so it acts like a blacker body the deeper one looks into it. Steel and titanium keep the colours of a thin oxide where they have been hot enough. Drawn, not computed: fine streaks of ±1% in
 * the temperature along the flow, and the weaker glow of a cut face, which is not there on a real motor.
 */
export function radiating(M: Materials, F: Field) {
  warming(M.grid, F);
  cases.set(M, F); for (const [m, k] of [[M.case, 'case'], [M.closure, 'closure'], [M.rubber, 'insulation'], [M.wrap, 'wrap'], [M.graphite, 'insert'], [M.backing, 'backing'], [M.cone, 'cone'], [M.seal, 'seal'], [M.black, 'bolts'], [M.pin, 'steel'], [M.lock, 'steel'], [M.steel, 'steel'], [M.sleeve, 'insulation'], [M.filler, 'insulation']] as [THREE.MeshStandardMaterial, Has][]) { // a sleeve or a filler takes the heat of the insulation behind it: its own is not calculated
    F.stuff.set(m, k); if (k === 'seal' || k === 'bolts' || k === 'steel') continue; const s_ = F.skins[k], tube = k === 'case' || k === 'insulation', at = tube ? 'caseF' : 'nozF', tints = k === 'case';
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, F.u, { uSkin: s_.eye, uBare: s_.metal, uTemper: s_.temper });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMot, vMotN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMot = position; vMotN = normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vMot, vMotN; uniform float uTinted, uBare; uniform vec2 uGlow, uTemper; uniform vec4 uSkin; ${LERP_GLSL} ${tube ? CASE_GLSL : NOZZLE_GLSL} ${RADIATE_GLSL} ${tints ? `${UNEVEN_GLSL} ${TEMPER_GLSL} ${SCORCH_GLSL} float charF = 0.0;` : ''}
      float streakF(float a){ float i = floor(a), f = fract(a); vec2 h = fract(sin(vec2(i, i + 1.0) * 12.9898) * 43758.5453); return mix(h.x, h.y, f * f * (3.0 - 2.0 * f)) - 0.5; }`)
        .replace('#include <roughnessmap_fragment>', `${tints ? `if (uTinted > ${TEMPER[0][0]}.0 && uTemper.y != 0.0) { float T = hottestF(vMot); if (uTemper.y > 0.0) diffuseColor.rgb *= temper(uTemper.x + uTemper.y * T); else { charF = smoothstep(240.0, 350.0, T); diffuseColor.rgb = scorched(diffuseColor.rgb, T) * mix(1.0, 0.5 + flakes(overCase(vMot) * 6.0), charF); } }` : ''}\n#include <roughnessmap_fragment>${tints ? '\nroughnessFactor = mix(roughnessFactor, 0.95, charF);' : ''}`)
        .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>${tints ? '\n#ifdef USE_CLEARCOAT\n material.clearcoat *= 1.0 - charF;\n#endif' : ''}`)
        .replace('#include <opaque_fragment>', `if (uGlow.x > 0.0${k === 'case' ? ' && uTinted > 480.0' : ''}) { vec2 F = ${at}(vMot); if (F.x > 480.0) {
          float r = length(vMot.yz), e = aslant(mix(uSkin.x, uSkin.y, smoothstep(uSkin.z, uSkin.w, F.y)), abs(dot(normal, normalize(vViewPosition))), uBare), k = 1.0, K = F.x + 273.0;
          if (abs(dot(vMotN.yz, vec2(-vMot.z, vMot.y))) > 0.7 * r) k = 0.55; // a cut face
          else { float a = atan(vMot.z, vMot.y) / 6.2832; K *= 1.0 + 0.016 * streakF((a + 0.5) * 61.0) + 0.012 * streakF((a + 0.5) * 173.0 + 3.0 * vMot.x); if (dot(vMotN.yz, vMot.yz) < 0.1 * r) e = cavityOf(e, ${tube ? '0.05' : 'openingOf((uAx.z - vMot.x) / (2.0 * r))'}); }
          outgoingLight += k * shoulderOf(e * uGlow.x * glowOf(K), uGlow.y); } }\n#include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => `glow ${at} ${tints}`; m.needsUpdate = true;
  }
}
/**
 * The steel that holds propellant which stands free (grid.ts) glows as well. How hot it gets is not calculated, only drawn: it follows the burn with the delay of a bar of some millimetres, never above what steel
 * bears, and after the burn it is no hotter than the insulation beside it.
 */
function warming(m: THREE.MeshStandardMaterial, F: Field) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, F.u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMot;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMot = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vMot; uniform float uBars; uniform vec2 uGlow; ${LERP_GLSL} ${CASE_GLSL} ${RADIATE_GLSL}`)
      .replace('#include <opaque_fragment>', `if (uGlow.x > 0.0 && uBars > 480.0) { float K = min(uBars, caseF(vMot).x) + 273.0; if (K > 753.0) outgoingLight += 0.6 * shoulderOf(uGlow.x * glowOf(K), uGlow.y); }\n#include <opaque_fragment>`);
  }; m.customProgramCacheKey = () => 'warm bars'; m.needsUpdate = true;
}
const cases = new WeakMap<Materials, Field>(); // whose heat the case of a set of materials shows
/** What stands on a case, such as the name of its maker: it takes the heat of the case below it. It turns brown and black, and then flakes and burns off, so that the hot metal shows. It gives no light of its own, for it is gone before one could see that. */
export function onCase<T extends THREE.MeshStandardMaterial>(M: Materials, m: T): T {
  const F = cases.get(M); if (!F) return m; F.stuff.set(m, 'coat');
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, F.u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMot;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMot = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vMot; uniform float uTinted; ${LERP_GLSL} ${CASE_GLSL} ${UNEVEN_GLSL} ${SCORCH_GLSL}`)
      .replace('#include <roughnessmap_fragment>', `if (uTinted > ${SCORCH[0][0]}.0) { float T = hottestF(vMot); diffuseColor.rgb = scorched(diffuseColor.rgb, T); if (T > ${BURNT[0]}.0) { if (flakes(overCase(vMot) * 26.0) < mix(0.12, 1.01, smoothstep(${BURNT[0]}.0, ${BURNT[1]}.0, T))) discard; } }\n#include <roughnessmap_fragment>`);
  };
  m.customProgramCacheKey = () => 'on the case'; return m;
}

/** What the light of each hour on the range is, lux, beside its strength in the scene (night: the floodlights, 1710 cd at 20 m). The flame is far brighter than that, and the picture shows it closed down; without it the camera opens, and hot parts show against what these lamps light. Game values: usual ones for floodlights, for dusk and for the sun. */
const HOURS = [openTo(200, 4.3), openTo(400, 1.9), openTo(1e5, 3.5)];
/** The bench stands in a bright room. */
export const BENCH = openTo(1000, 3);
/** The camera after the burn, and the light that the hot nozzle throws on what is beside it. It borrows a lamp of the scene that is out then, so no picture gets dearer before that. */
export function makeEmber(F: Field, lamp: THREE.PointLight) {
  let opened = 0, on = false; const was = lamp.color.clone(), home = lamp.position.clone(), spot = new THREE.Vector3();
  return {
    /** `closed`: how bright `glow` is while the flame burns; `expo`: the exposure of the hour; `free`: the lamp is out; `K`: size of the exhaust; `reach`: length of the flame, m. */
    step(dt: number, hour: number, power: number, closed: number, expo: number, free: boolean, exit: THREE.Vector3, K: number, reach: number) {
      opened = power > 0.02 ? 0 : Math.min(1, opened + dt / 4); const s = opened * opened * (3 - 2 * opened); F.u.uJet.value.set(reach, 0.12 * K); F.shine(Math.exp(Math.log(closed) * (1 - s) + Math.log(HOURS[hour]) * s), 7 / expo);
      const c = free && power < 0.02 && F.u.uGlow.value.x > 0 ? F.mouth() : null, area = Math.PI * (0.061 * K) ** 2; // the candela of a disc: what it sends out × its area. It lights the floor behind the nozzle. In the first seconds it would outshine the lamps, and is held back
      if (c && c[0] * HOURS[hour] > 1) { if (!on) { on = true; was.copy(lamp.color); home.copy(lamp.position); lamp.decay = DISC; } lamp.color.setRGB(1, c[1] / c[0], c[2] / c[0]); lamp.intensity = s * Math.min(14, c[0] * HOURS[hour] * area); spot.copy(exit).x += 0.02 * K; lamp.position.copy(spot); } else if (on) { on = false; lamp.decay = 2; lamp.color.copy(was); if (lamp.position.equals(spot)) lamp.position.copy(home); } // another motor may have moved it by now
    },
  };
}

/** An iron-bow palette: position on the scale, colour. */
const STOPS: [number, number[]][] = [[0, [0, 0, 0.03]], [0.15, [0.07, 0.01, 0.3]], [0.32, [0.4, 0.02, 0.56]], [0.48, [0.74, 0.13, 0.48]], [0.64, [0.93, 0.36, 0.14]], [0.8, [1, 0.64, 0.03]], [0.92, [1, 0.88, 0.38]], [1, [1, 1, 0.94]]];
const f1 = (v: number) => v.toFixed(3), IRON = `vec3 iron(float x){ vec3 c = vec3(${STOPS[0][1].map(f1).join()}); ${STOPS.slice(1).map(([b, q], i) => `c = mix(c, vec3(${q.map(f1).join()}), clamp((x - ${f1(STOPS[i][0])}) / ${f1(b - STOPS[i][0])}, 0.0, 1.0));`).join(' ')} return c; }`;

/** °C from the cold end over which the logarithmic scale is still nearly even. With 12 the yard and the trees, a few degrees apart, get a quarter of the colours; with more they are one flat purple. */
const WIDE = 12;
/** The last pass of a sensor view: signal to colour. */
export const SENSOR = {
  uniforms: { tDiffuse: { value: null }, uMode: { value: 1 }, uSpan: { value: new THREE.Vector2(-20, 3000) }, uLog: { value: 1 }, uT: { value: 0 }, uPx: { value: new THREE.Vector2(1, 1) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: /* glsl */ `uniform sampler2D tDiffuse; uniform float uMode, uLog, uT; uniform vec2 uSpan, uPx; varying vec2 vUv;
    ${IRON}
    float hash(vec2 p){ return fract(sin(dot(p + fract(uT) * 71.3, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb;
      if (uMode < 1.5) { vec2 a = uPx * vec2(1.6, 0.6), b = uPx * vec2(-0.6, 1.6); float ring = 0.25 * (texture2D(tDiffuse, vUv + a).r + texture2D(tDiffuse, vUv - a).r + texture2D(tDiffuse, vUv + b).r + texture2D(tDiffuse, vUv - b).r), T = mix(c.r, ring, 0.7); // such a camera has few and large points, so no edge in it is sharp
        float x = uLog > 0.5 ? log(1.0 + max(T - uSpan.x, 0.0) / ${WIDE}.0) / log(1.0 + (uSpan.y - uSpan.x) / ${WIDE}.0) : (T - uSpan.x) / (uSpan.y - uSpan.x); float cold = 1.0 - smoothstep(0.24, 0.42, x); x += cold * (0.07 * clamp((c.r - ring) / 7.0, -1.0, 1.0) + 0.006 * (hash(vec2(floor(gl_FragCoord.x), 7.0) - fract(uT) * 71.3) - 0.5)); // where all is about as warm as the air, it draws the edges out and shows its own faint columns, as thermal cameras do
        gl_FragColor = vec4(iron(x + (hash(gl_FragCoord.xy) - 0.5) * (0.010 + 0.014 * cold)), 1.0); return; }
      vec2 v = vUv - 0.5; c = pow(1.0 - exp(-c * 1.5), vec3(0.4545)) * (1.0 - dot(v, v) * 0.5); gl_FragColor = vec4(c + (hash(gl_FragCoord.xy) - 0.5) * (uMode < 2.5 ? 0.034 : 0.022), 1.0); }`, // the grain is that of the finished picture: under the root it would be coarse in the dark, and most of the picture is dark
};
/** The palette of the infrared view, for its legend. */
export const iron = (x: number) => { let i = 1; while (i < STOPS.length - 1 && x > STOPS[i][0]) i++; const [a, p] = STOPS[i - 1], [b, q] = STOPS[i], k = Math.min(1, Math.max(0, (x - a) / (b - a))); return p.map((v, n) => v + k * (q[n] - v)); };
/** The scale of the infrared camera before the ignition, °C, for a motor at `soak`: people stand out from the yard. */
export const coolSpan = (soak: number): [number, number] => [Math.min(0, soak - 10), Math.max(50, soak + 10)];
/** Where a temperature sits on a scale from `lo` to `hi`, 0–1: a logarithmic one for all temperatures, or a plain one for the case. The shader above uses the same. */
export const onScale = (T: number, [lo, hi]: readonly [number, number], log: boolean, wide = WIDE) => (log ? Math.log(1 + Math.max(0, T - lo) / wide) / Math.log(1 + (hi - lo) / wide) : (T - lo) / (hi - lo));
/** The temperature at a share x of such a scale, rounded for a label. */
export const scaleAt = (x: number, [lo, hi]: readonly [number, number], log: boolean) => { const T = log ? lo + WIDE * ((1 + (hi - lo) / WIDE) ** x - 1) : lo + x * (hi - lo), k = Math.abs(T) >= 200 ? 100 : 10; return `${x === 0 || x === 1 || !log ? Math.round(T) : k * Math.round(T / k)}`.replace('-', '−'); };
