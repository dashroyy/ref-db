// The exhaust: a volume that is ray-marched inside a cone from the nozzle exit. It is drawn, not solved: the spacing of
// the bright cells follows the exit Mach number and diameter, and the brightness follows the thrust. The rest is art.
import * as THREE from 'three';
import { rng } from './materials.ts';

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

const FRAG = /* glsl */ `
precision highp sampler3D;
uniform sampler3D uN; uniform float uT, uPower, uShock, uR0, uSteps, uLen, uSmoke, uFlame; uniform vec3 uCam; uniform float uView;
varying vec3 vP;
const float SLOPE = 0.175;
float hash(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main(){
  vec3 o = uCam, d = normalize(vP - uCam);
  // the part of the ray inside the cone r = SLOPE (x - xa) and the slab 0 < x < uLen
  float r0 = uR0 * 1.25, xa = -r0 / SLOPE, s2 = SLOPE * SLOPE, ox = o.x - xa;
  float a = dot(d.yz, d.yz) - s2 * d.x * d.x, b = dot(o.yz, d.yz) - s2 * ox * d.x, c = dot(o.yz, o.yz) - s2 * ox * ox;
  float disc = b * b - a * c; if (disc < 0.0 && a > 0.0) discard;
  float q = sqrt(max(disc, 0.0)), t0 = (-b - q) / a, t1 = (-b + q) / a;
  if (a < 0.0){ float lo = min(t0, t1), hi = max(t0, t1); if (disc < 0.0){ t0 = -1e4; t1 = 1e4; } else if (d.x > 0.0){ t0 = hi; t1 = 1e4; } else { t0 = -1e4; t1 = lo; } }
  float dx = abs(d.x) < 1e-5 ? 1e-5 : d.x, sa = (0.0 - o.x) / dx, sb = (uLen - o.x) / dx;
  t0 = max(max(t0, min(sa, sb)), 0.0); t1 = min(t1, max(sa, sb));
  if (t1 <= t0) discard;
  float ds = (t1 - t0) / uSteps, t = t0 + ds * fract(hash(gl_FragCoord.xy) + uT * 7.13);
  vec3 L = vec3(0.0); float T = 1.0;
  for (int i = 0; i < 96; i++){
    if (float(i) >= uSteps || T < 0.02) break;
    vec3 p = o + d * t; t += ds;
    float x = p.x, r = length(p.yz), w = uR0 * 0.95 + 0.085 * x;
    float n1 = texture(uN, vec3(x * 0.42 - uT * 5.2, p.yz * 0.75)).r, n2 = texture(uN, vec3(x * 1.5 - uT * 15.0, p.yz * 2.6 + 0.3)).g;
    float n3 = texture(uN, vec3(x * 3.4 - uT * 26.0, p.yz * 5.6 + 0.6)).g;
    float ridge = 1.0 - abs(2.0 * n2 - 1.0); // folds in the shear layer
    float turb = (n1 - 0.5) * 2.1 * smoothstep(0.2, 2.4, x) + (ridge - 0.62) * 1.0 * smoothstep(0.05, 0.9, x) + (n3 - 0.5) * 0.9 * smoothstep(0.0, 0.5, x);
    float e = r / w + turb, body = 1.0 - smoothstep(0.25, 1.05, e);
    float cw = uR0 * 0.62 + 0.02 * x, core = exp(-r * r / (cw * cw)) * exp(-x * 0.75);
    float cell = pow(0.5 + 0.5 * cos(6.2832 * (x / uShock - 0.55)), 6.0) * exp(-x / (uShock * 2.6)) * smoothstep(0.0, uShock * 0.25, x);
    float dw = uR0 * 0.42; cell *= exp(-r * r / (dw * dw));
    float fade = exp(-x / 1.9) * smoothstep(uLen, uLen * 0.7, x);
    vec3 fl = mix(vec3(1.0, 0.52, 0.17), vec3(1.0, 0.17, 0.022), smoothstep(0.05, 0.85, e)) * body * fade * mix(24.0, 12.0, smoothstep(0.2, 0.9, e)) * uFlame;
    vec3 em = fl + core * vec3(1.0, 0.72, 0.42) * 40.0 + cell * vec3(1.0, 0.88, 0.72) * 420.0;
    float smoke = (1.0 - smoothstep(0.4, 1.2, e)) * smoothstep(0.8, 3.6, x) * 1.5 * uSmoke;
    // smoke lit from inside by the flame, and a little by the floodlights
    em += smoke * (vec3(1.0, 0.36, 0.09) * 2.4 * exp(-x / 2.6) + vec3(0.05, 0.06, 0.075)) * smoothstep(uLen, uLen * 0.6, x);
    float sig = body * fade * 5.0 + smoke * smoothstep(uLen, uLen * 0.6, x);
    L += T * em * uPower * ds; T *= exp(-sig * min(1.0, uPower * 1.5) * ds);
  }
  float al = 1.0 - T, lum = dot(L, vec3(0.3, 0.5, 0.2));
  if (uView > 1.5) { gl_FragColor = vec4(vec3(0.5, 0.3, 1.0) * min(lum * 0.09, 3.0) + vec3(1.0) * pow(min(lum * 0.055, 1.6), 3.0), 0.0); return; } // UV: flame only, smoke is clear
  if (uView > 0.5) { float a2 = clamp(1.0 - exp(-lum * 0.55 - al), 0.0, 1.0); gl_FragColor = vec4((90.0 + 2100.0 * (1.0 - exp(-lum * 0.11))) * a2, 0.0, 0.0, a2); return; } // IR: drawn, not measured
  gl_FragColor = vec4(L, al);
}`;

export function makePlume(exitR: number, shock: number) {
  const LEN = 9, W = exitR * 1.25 + 0.175 * LEN;
  const geo = new THREE.BoxGeometry(LEN, 2 * W, 2 * W); geo.translate(LEN / 2, 0, 0);
  const u = { uN: { value: noise3() }, uT: { value: 0 }, uPower: { value: 0 }, uShock: { value: shock }, uR0: { value: exitR }, uSteps: { value: 40 }, uSmoke: { value: 1 }, uFlame: { value: 1 }, uLen: { value: LEN }, uCam: { value: new THREE.Vector3() }, uView: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, fragmentShader: FRAG, vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    transparent: true, premultipliedAlpha: true, depthWrite: false, side: THREE.FrontSide,
  });
  const mesh = new THREE.Mesh(geo, mat), box = new THREE.Box3(new THREE.Vector3(0, -W, -W), new THREE.Vector3(LEN, W, W));
  mesh.renderOrder = 5; mesh.frustumCulled = false;
  mesh.onBeforeRender = (_r, _s, cam) => { // also called for the mirrored camera of the wet ground
    u.uCam.value.setFromMatrixPosition(cam.matrixWorld); mesh.worldToLocal(u.uCam.value);
    const inside = box.containsPoint(u.uCam.value);
    mat.side = inside ? THREE.BackSide : THREE.FrontSide; mat.depthTest = !inside;
    mat.uniformsNeedUpdate = true;
  };
  return { mesh, u, set(power: number, t: number) { u.uPower.value = power; u.uT.value = t % 1000; mesh.visible = power > 0.002; }, dispose() { geo.dispose(); mat.dispose(); u.uN.value.dispose(); } };
}
