// The exhaust: a volume that is ray-marched inside a cone from the nozzle exit. Pressure, temperature and the share of
// exhaust at each point come from the flow solver (cfd.ts), so the bright cells and the length of the flame are results.
// Glow follows the temperature and smoke follows the load of particles. The ragged edge, and the extra heat where the
// exhaust burns with the air, are drawn.
import * as THREE from 'three';
import { rng } from './materials.ts';
import { JET, type Level } from '../lib/game/exhaust.ts';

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
  float far = max(1.0, x / 37.0), q = min(x, 37.0), v = pow(clamp(r / far / 7.0, 0.0, 1.0), ${(1 / JET.bend).toFixed(4)});
  vec4 f = mix(texture2D(tA, vec2(q * uFa / 40.0, v)), texture2D(tB, vec2(q * uFb / 40.0, v)), uK);
  if (far > 1.0) f = vec4(f.x / far, f.y / (far * far), 0.293 + (f.z - 0.293) / far, f.a / far); // past the end of the grid a jet widens and thins evenly
  return f;
}`;

const FRAG = /* glsl */ `
precision highp sampler3D;
uniform sampler3D uN; uniform float uT, uPower, uSteps, uLen, uFlame, uAsh, uHaze, uSoot; uniform vec3 uCam, uAmb, uTone; uniform float uView;
varying vec3 vP; ${FIELD}
const float SLOPE = 0.24;
float hash(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main(){
  vec3 o = uCam, d = normalize(vP - uCam);
  // the part of the ray inside the cone r = SLOPE (x - xa) and the slab 0 < x < uLen
  float r0 = uR0 * 1.7, xa = -r0 / SLOPE, s2 = SLOPE * SLOPE, ox = o.x - xa;
  float a = dot(d.yz, d.yz) - s2 * d.x * d.x, b = dot(o.yz, d.yz) - s2 * ox * d.x, c = dot(o.yz, o.yz) - s2 * ox * ox;
  float disc = b * b - a * c; if (disc < 0.0 && a > 0.0) discard;
  float q = sqrt(max(disc, 0.0)), t0 = (-b - q) / a, t1 = (-b + q) / a;
  if (a < 0.0){ float lo = min(t0, t1), hi = max(t0, t1); if (disc < 0.0){ t0 = -1e4; t1 = 1e4; } else if (d.x > 0.0){ t0 = hi; t1 = 1e4; } else { t0 = -1e4; t1 = lo; } }
  float dx = abs(d.x) < 1e-5 ? 1e-5 : d.x, sa = (0.0 - o.x) / dx, sb = (uLen - o.x) / dx;
  t0 = max(max(t0, min(sa, sb)), 0.0); t1 = min(t1, max(sa, sb));
  if (t1 <= t0) discard;
  float ds = (t1 - t0) / uSteps, t = t0 + ds * fract(hash(gl_FragCoord.xy) + uT * 7.13);
  vec3 L = vec3(0.0); float T = 1.0, on = min(1.0, uPower * 2.2), hot = 0.0;
  for (int i = 0; i < 96; i++){
    if (float(i) >= uSteps || T < 0.02) break;
    vec3 p = o + d * t; t += ds;
    float x = p.x, X = x / uR0, r = length(p.yz) / uR0;
    float n1 = texture(uN, vec3(x * 0.42 - uT * 5.2, p.yz * 0.75)).r, n2 = texture(uN, vec3(x * 1.5 - uT * 15.0, p.yz * 2.6 + 0.3)).g;
    float n3 = texture(uN, vec3(x * 3.4 - uT * 26.0, p.yz * 5.6 + 0.6)).g, ridge = 1.0 - abs(2.0 * n2 - 1.0); // folds in the shear layer
    float turb = (n1 - 0.5) * mix(1.5, 3.4, smoothstep(25.0, 80.0, X)) * smoothstep(6.0, 40.0, X) + (ridge - 0.62) * 0.75 * smoothstep(1.0, 14.0, X) + (n3 - 0.5) * 0.6 * smoothstep(0.0, 7.0, X);
    vec4 f = field(X, max(0.0, r * (1.0 + turb * smoothstep(0.1, 1.1, r)) ));
    // the solution is a mean. A real edge is made of eddies: smoke or clean air, and little in between
    float far = max(1.0, X / 37.0), wide = r / far, edge = 0.05 + 0.34 * smoothstep(3.0, 30.0, X) * n1 + 0.16 * smoothstep(1.0, 12.0, X) * (1.0 - n2);
    float Y = clamp(f.a, 0.0, 1.0); Y *= smoothstep(edge * 0.55, edge * 1.25, Y * far) * smoothstep(1.0, 0.75, r / (1.7 + SLOPE * X)) * smoothstep(6.5, 4.5, wide); if (Y < 0.004) continue;
    float fade = smoothstep(uLen, uLen * 0.4, x), Tk = 1000.0 * f.z + 3400.0 * uFlame * Y * (1.0 - Y) * smoothstep(0.02, 0.3, Y) * exp(-X / 75.0), rho = 352.0 / Tk * exp(f.y);
    float load = Y * rho, cold = 1.0 - smoothstep(330.0, 520.0, Tk), sig = load * (uAsh + uHaze * cold) + uSoot * Y * 0.2, gas = load * 1.6;
    vec3 glow = exp(-vec3(13300.0, 15700.0, 19300.0) * (1.0 / Tk - 1.0 / 2400.0)) * vec3(1.0, 0.50, 0.17); // black body, with the contrast eased for the screen
    vec3 em = (sig * 0.5 + gas) * glow * uFlame * 62.0 + sig * uTone * (uAmb + vec3(1.0, 0.36, 0.09) * 0.55 * uFlame * exp(-X / 26.0));
    float k = (sig + gas * 0.15) * fade * on;
    L += T * em * fade * on * (1.0 - exp(-k * ds)) / max(k, 1e-4); T *= exp(-k * ds); hot = max(hot, Tk * smoothstep(0.02, 0.25, Y));
  }
  float al = 1.0 - T, lum = dot(L, vec3(0.3, 0.5, 0.2));
  if (uView > 1.5) { gl_FragColor = vec4(vec3(0.5, 0.3, 1.0) * min(lum * 0.09, 3.0) + vec3(1.0) * pow(min(lum * 0.055, 1.6), 3.0), 0.0); return; } // UV: flame only, smoke is clear
  if (uView > 0.5) { float a2 = clamp(1.0 - exp(-lum * 0.55 - al), 0.0, 1.0); gl_FragColor = vec4((90.0 + 2100.0 * (1.0 - exp(-lum * 0.11))) * a2, 0.0, 0.0, a2); return; } // IR: drawn, not measured
  gl_FragColor = vec4(L, al);
}`;

/** The section: a flat cut through the jet, in the false colours of the flow panel. */
const CUT = /* glsl */ `uniform float uOf, uTop, uPower; varying vec3 vP; ${FIELD}
vec3 turbo(float t){ t = clamp(t, 0.0, 1.0); vec4 a = vec4(1.0, t, t * t, t * t * t); vec2 b = a.zw * a.z; return clamp(vec3(dot(a, vec4(0.1357, 4.6154, -42.6603, 132.1311)) + dot(b, vec2(-152.9424, 59.2864)), dot(a, vec4(0.0914, 2.1942, 4.843, -14.185)) + dot(b, vec2(4.2773, 2.8296)), dot(a, vec4(0.1067, 12.6419, -60.5820, 110.3628)) + dot(b, vec2(-89.9031, 27.3482))), 0.0, 1.0); }
void main(){ vec4 f = field(vP.x / uR0, length(vP.yz) / uR0); float v = uOf < 0.5 ? f.x / uTop : uOf < 1.5 ? 0.5 + f.y / (2.0 * uTop) : uOf < 2.5 ? f.z / uTop : f.a;
  float al = smoothstep(0.004, 0.06, f.a) * min(1.0, uPower * 3.0) * smoothstep(1.0, 0.85, vP.x / (40.0 * uR0)); if (al < 0.01) discard; gl_FragColor = vec4(pow(turbo(v), vec3(2.2)) * al, al); }`;

const upload = (l: Level) => { const t = new THREE.DataTexture(Uint16Array.from(l.jet, (v) => THREE.DataUtils.toHalfFloat(v)), JET.w, JET.h, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };

export function makePlume(exitR: number) {
  const LEN = 9, W = exitR * 1.7 + 0.24 * LEN;
  const geo = new THREE.BoxGeometry(LEN, 2 * W, 2 * W); geo.translate(LEN / 2, 0, 0);
  const none = new THREE.DataTexture(new Uint16Array(4), 1, 1, THREE.RGBAFormat, THREE.HalfFloatType); none.needsUpdate = true;
  const shared = { tA: { value: none as THREE.Texture }, tB: { value: none as THREE.Texture }, uK: { value: 0 }, uFa: { value: 1 }, uFb: { value: 1 }, uR0: { value: exitR }, uPower: { value: 0 } };
  const u = { ...shared, uN: { value: noise3() }, uT: { value: 0 }, uSteps: { value: 40 }, uFlame: { value: 1 }, uAsh: { value: 30 }, uHaze: { value: 0 }, uSoot: { value: 0 }, uTone: { value: new THREE.Vector3(0.8, 0.79, 0.78) }, uAmb: { value: new THREE.Vector3(0.1, 0.11, 0.14) }, uLen: { value: LEN }, uCam: { value: new THREE.Vector3() }, uView: { value: 0 } };
  const vertexShader = 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
  const mat = new THREE.ShaderMaterial({ uniforms: u, fragmentShader: FRAG, vertexShader, transparent: true, premultipliedAlpha: true, depthWrite: false, side: THREE.FrontSide });
  const mesh = new THREE.Mesh(geo, mat), box = new THREE.Box3(new THREE.Vector3(0, -W, -W), new THREE.Vector3(LEN, W, W));
  mesh.renderOrder = 5; mesh.frustumCulled = false;
  mesh.onBeforeRender = (_r, _s, cam) => { // also called for the mirrored camera of the wet ground
    u.uCam.value.setFromMatrixPosition(cam.matrixWorld); mesh.worldToLocal(u.uCam.value);
    const inside = box.containsPoint(u.uCam.value);
    mat.side = inside ? THREE.BackSide : THREE.FrontSide; mat.depthTest = !inside;
    mat.uniformsNeedUpdate = true;
  };
  const cutU = { ...shared, uOf: { value: 0 }, uTop: { value: 4 } }, cutG = new THREE.PlaneGeometry(1, 1), cutM = new THREE.ShaderMaterial({ uniforms: cutU, vertexShader, fragmentShader: CUT, transparent: true, premultipliedAlpha: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, toneMapped: false });
  const cut = new THREE.Mesh(cutG, cutM); cut.renderOrder = 8; cut.frustumCulled = false; cut.visible = false; let showCut = false;
  const maps = new Map<Level, THREE.Texture>(), tex = (l: Level) => { let t = maps.get(l); if (!t) { t = upload(l); maps.set(l, t); if (maps.size > 14) { const [k, old] = maps.entries().next().value!; if (old !== shared.tA.value && old !== shared.tB.value) { old.dispose(); maps.delete(k); } } } return t; };
  return {
    mesh, cut, u, cutU,
    /** The flow to draw: two solved cases and the place between them. */
    flow(a: Level, b: Level, k: number) { const L = a.first + (b.first - a.first) * k; shared.tA.value = tex(a); shared.tB.value = tex(b); shared.uK.value = k; shared.uFa.value = a.first / L; shared.uFb.value = b.first / L; },
    size(r0: number) { shared.uR0.value = r0; cutG.dispose(); cut.geometry = new THREE.PlaneGeometry(40 * r0, 14 * r0).translate(20 * r0, 0, 0); },
    section(on: boolean) { showCut = on; },
    set(power: number, t: number) { shared.uPower.value = power; u.uT.value = t % 1000; mesh.visible = power > 0.002 && !showCut; cut.visible = showCut && power > 0.002; },
    dispose() { geo.dispose(); mat.dispose(); cutM.dispose(); cut.geometry.dispose(); u.uN.value.dispose(); for (const m of maps.values()) m.dispose(); },
  };
}
