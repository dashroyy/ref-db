// Smoke, sparks and debris. Simple physics on the CPU: drag, buoyancy, gravity, and a bounce on the ground at y = 0.
import * as THREE from 'three';
import { noise, rng, texture } from './materials.ts';

const QUAD = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };

export interface Puff { x: number; y: number; z: number; vx: number; vy: number; vz: number; size: number; grow: number; life: number; heat: number; alpha: number }

export function makeSmoke(max: number) {
  const g = QUAD(), A = new Float32Array(max * 4), B = new Float32Array(max * 4);
  const aA = new THREE.InstancedBufferAttribute(A, 4).setUsage(THREE.DynamicDrawUsage), aB = new THREE.InstancedBufferAttribute(B, 4).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aA', aA); g.setAttribute('aB', aB);
  const n1 = noise(256, 5, 5, 21), n2 = noise(256, 9, 4, 22);
  const tex = texture(256, (i) => [n1[i], n2[i], 0]);
  const u = { uTex: { value: tex }, uFrom: { value: new THREE.Vector3() }, uGlow: { value: 0 }, uFlash: { value: 0 }, uFlashAt: { value: new THREE.Vector3() } };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, premultipliedAlpha: true, depthWrite: false,
    vertexShader: /* glsl */ `
      attribute vec4 aA, aB; varying vec2 vQ; varying vec4 vB; varying vec3 vW, vR, vU, vN; 
      void main(){ // aA: centre, size; aB: alpha, heat, turn, seed
        float c = cos(aB.z), s = sin(aB.z); vQ = position.xy; vB = aB;
        vR = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]); vU = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); vN = cross(vR, vU);
        vec2 q = position.xy; vW = aA.xyz + (vR * q.x + vU * q.y) * aA.w; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); vQ = q; vB.z = c; vB.w = s + floor(aB.w * 97.0) * 4.0; }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTex; uniform vec3 uFrom, uFlashAt; uniform float uGlow, uFlash; varying vec2 vQ; varying vec4 vB; varying vec3 vW, vR, vU, vN;
      void main(){
        float seed = floor((vB.w + 2.0) / 4.0), s = vB.w - seed * 4.0, c = vB.z; vec2 q = mat2(c, s, -s, c) * vQ; float r2 = dot(vQ, vQ); if (r2 > 1.0) discard;
        vec2 uv = q * 0.34 + vec2(fract(seed * 0.377), fract(seed * 0.619));
        float n = texture2D(uTex, uv).r * 0.65 + texture2D(uTex, uv * 2.3).g * 0.35;
        float a = smoothstep(0.0, 0.55, (1.0 - sqrt(r2)) * 0.95 + (n - 0.55) * 1.5) * vB.x * smoothstep(-0.05, 0.55, vW.y);
        if (a < 0.003) discard;
        vec3 N = normalize(vR * vQ.x + vU * vQ.y + vN * sqrt(1.0 - r2) + (n - 0.5) * 0.9);
        vec3 seg = vec3(uFrom.x + clamp(vW.x - uFrom.x, 0.2, 3.2), uFrom.yz), l = seg - vW; float d2 = dot(l, l);
        vec3 plume = vec3(1.0, 0.40, 0.11) * uGlow * 9.0 / (0.7 + d2) * (0.45 + 0.55 * dot(N, l / sqrt(d2 + 1e-4)));
        vec3 f = uFlashAt - vW; plume += vec3(1.0, 0.62, 0.3) * uFlash / (0.6 + dot(f, f));
        float key = max(0.0, dot(N, normalize(vec3(-0.55, 0.6, -0.55)))), key2 = max(0.0, dot(N, normalize(vec3(0.5, 0.55, 0.65))));
        vec3 col = vec3(0.62, 0.61, 0.60) * (vec3(0.02, 0.025, 0.035) + vec3(0.20, 0.23, 0.28) * key + vec3(0.07, 0.08, 0.10) * key2 + max(plume, 0.0));
        float h = vB.y * clamp(n * 3.4 - 1.05, 0.0, 1.6); col += vec3(9.0 * h * h, 3.0 * h * h * h, 0.7 * h * h * h * h);
        gl_FragColor = vec4(col * a, a);
      }`,
  });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 6;
  const P: (Puff & { age: number; turn: number; spin: number; seed: number })[] = [], rand = rng(5);
  const key = new THREE.Vector3();
  return {
    mesh, u, count: () => P.length,
    add(p: Puff) { if (P.length >= max) P.shift(); P.push({ ...p, age: 0, turn: rand() * 6.28, spin: (rand() - 0.5) * 0.5, seed: rand() }); },
    clear() { P.length = 0; },
    step(dt: number, wind: THREE.Vector3) {
      for (let i = P.length - 1; i >= 0; i--) {
        const p = P[i]; p.age += dt;
        if (p.age > p.life) { P.splice(i, 1); continue; }
        const k = Math.exp(-1.5 * dt);
        p.vx = wind.x + (p.vx - wind.x) * k; p.vz = wind.z + (p.vz - wind.z) * k; p.vy = 0.62 + (p.vy - 0.62) * k;
        p.x += p.vx * dt; p.y = Math.max(p.size * 0.25, p.y + p.vy * dt); p.z += p.vz * dt;
        p.size += p.grow * dt / (1 + p.age * 0.35); p.turn += p.spin * dt; p.heat *= Math.exp(-3.4 * dt);
      }
    },
    draw(cam: THREE.Camera) { // far to near
      key.setFromMatrixPosition(cam.matrixWorld);
      const d = (p: Puff) => (p.x - key.x) ** 2 + (p.y - key.y) ** 2 + (p.z - key.z) ** 2;
      const order = P.map((p) => [d(p), p] as const).sort((a, b) => b[0] - a[0]);
      order.forEach(([, p], i) => {
        const f = p.age / p.life;
        A.set([p.x, p.y, p.z, p.size], 4 * i); B.set([p.alpha * Math.min(1, p.age * 5) * (1 - f) ** 1.4, p.heat, p.turn, p.seed], 4 * i);
      });
      g.instanceCount = order.length; aA.needsUpdate = aB.needsUpdate = true; mesh.visible = order.length > 0;
    },
    dispose() { g.dispose(); mat.dispose(); tex.dispose(); },
  };
}

/** Streaks of light: sparks and burning crumbs, stretched along their velocity. */
export function makeSparks(max: number) {
  const g = QUAD(), A = new Float32Array(max * 4), B = new Float32Array(max * 4);
  const aA = new THREE.InstancedBufferAttribute(A, 4).setUsage(THREE.DynamicDrawUsage), aB = new THREE.InstancedBufferAttribute(B, 4).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aA', aA); g.setAttribute('aB', aB);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `attribute vec4 aA, aB; varying vec2 vQ; varying float vH; // aA: position, heat; aB: streak, width
      void main(){ vQ = position.xy; vH = aA.w; vec4 c = viewMatrix * vec4(aA.xyz, 1.0); vec3 v = (viewMatrix * vec4(aB.xyz, 0.0)).xyz;
        vec2 d = length(v.xy) > 1e-5 ? normalize(v.xy) : vec2(1.0, 0.0), n = vec2(-d.y, d.x);
        c.xyz += v * position.x * 0.5; c.xy += (d * position.x + n * position.y) * aB.w; gl_Position = projectionMatrix * c; }`,
    fragmentShader: /* glsl */ `varying vec2 vQ; varying float vH; void main(){ float a = (1.0 - vQ.y * vQ.y) * (1.0 - vQ.x * vQ.x); a *= a; gl_FragColor = vec4(vec3(16.0, 6.5 * vH, 2.2 * vH * vH) * vH * a, 1.0); }`,
  });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 7;
  const S: { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; age: number; w: number }[] = [];
  return {
    mesh,
    add(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, w = 0.006) { if (S.length >= max) S.shift(); S.push({ x, y, z, vx, vy, vz, life, age: 0, w }); },
    clear() { S.length = 0; },
    step(dt: number) {
      for (let i = S.length - 1; i >= 0; i--) {
        const p = S[i]; p.age += dt;
        if (p.age > p.life) { S.splice(i, 1); continue; }
        const k = Math.exp(-0.9 * dt); p.vx *= k; p.vz *= k; p.vy = p.vy * k - 9.81 * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (p.y < 0.01) { p.y = 0.01; p.vy = Math.abs(p.vy) * 0.42; p.vx *= 0.7; p.vz *= 0.7; }
      }
    },
    draw(exposure = 0.018) {
      S.forEach((p, i) => { const h = 1 - p.age / p.life; A.set([p.x, p.y, p.z, h], 4 * i); B.set([p.vx * exposure, p.vy * exposure, p.vz * exposure, p.w], 4 * i); });
      g.instanceCount = S.length; aA.needsUpdate = aB.needsUpdate = true; mesh.visible = S.length > 0;
    },
    dispose() { g.dispose(); mat.dispose(); },
  };
}

/** Rigid pieces: they fly, spin, hit the ground, lose energy and come to rest. */
export interface Piece { mesh: THREE.Object3D; v: THREE.Vector3; w: THREE.Vector3; r: number; hot: number; rest: boolean }
export function stepPieces(all: Piece[], dt: number) {
  const q = new THREE.Quaternion(), ax = new THREE.Vector3();
  for (const p of all) {
    if (p.rest) continue;
    p.v.y -= 9.81 * dt; p.v.multiplyScalar(Math.exp(-0.12 * dt)); p.mesh.position.addScaledVector(p.v, dt);
    const s = p.w.length();
    if (s > 1e-3) p.mesh.quaternion.premultiply(q.setFromAxisAngle(ax.copy(p.w).divideScalar(s), s * dt));
    if (p.mesh.position.y < p.r) {
      p.mesh.position.y = p.r;
      if (p.v.y < 0) { p.v.y *= -0.32; p.v.x *= 0.66; p.v.z *= 0.66; p.w.multiplyScalar(0.6); }
      if (p.v.length() < 0.35) { p.rest = true; }
    }
  }
}
