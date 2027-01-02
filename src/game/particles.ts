// Sparks and debris. Simple physics on the CPU: drag, gravity, and a bounce on the ground at y = 0.
import * as THREE from 'three';

const QUAD = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };

/** Points of light: sparks and burning crumbs. A camera sees each as a point of one to three pixels, drawn out only by the way it flies while the shutter is open. */
export function makeSparks(max: number) {
  const g = QUAD(), A = new Float32Array(max * 4), B = new Float32Array(max * 4);
  const aA = new THREE.InstancedBufferAttribute(A, 4).setUsage(THREE.DynamicDrawUsage), aB = new THREE.InstancedBufferAttribute(B, 4).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aA', aA); g.setAttribute('aB', aB);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uView: { value: 0 }, uTall: { value: 540 }, uGain: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `attribute vec4 aA, aB; uniform float uTall; varying vec2 vQ; varying float vH, vK; // aA: position, heat; aB: streak, width
      void main(){ vQ = position.xy; vH = aA.w; vec4 c = viewMatrix * vec4(aA.xyz, 1.0); vec3 v = (viewMatrix * vec4(aB.xyz, 0.0)).xyz;
        vec2 d = length(v.xy) > 1e-5 ? normalize(v.xy) : vec2(1.0, 0.0), n = vec2(-d.y, d.x);
        float px = -c.z * 2.0 / (projectionMatrix[1][1] * uTall), w = clamp(aB.w, 0.8 * px, 1.3 * px); vK = 1.3 * min(1.0, aB.w / (0.8 * px)) * inversesqrt(1.0 + length(v.xy) / (7.0 * px)); // a spark that is thinner than a pixel is drawn one pixel wide, and dimmer. A fast one spreads its light over a longer streak, so it is fainter than a slow one
        c.xyz += v * position.x * 0.5; c.xy += (d * position.x + n * position.y * (0.72 + 0.28 * position.x)) * w; /* thin at the tail */ gl_Position = projectionMatrix * c; }`,
    fragmentShader: /* glsl */ `uniform float uView, uGain; varying vec2 vQ; varying float vH, vK; void main(){ float a = max(0.0, 1.0 - vQ.y * vQ.y) * max(0.0, 1.0 - vQ.x * vQ.x) * (0.62 + 0.38 * vQ.x); a *= vK; /* with several samples per pixel vQ can run past the edge of a thin streak */ if (uView > 1.5) { gl_FragColor = vec4(vec3(0.7, 0.5, 1.0) * vH * a, 1.0); return; } if (uView > 0.5) { gl_FragColor = vec4(1300.0 * vH * a, 0.0, 0.0, 1.0); return; } gl_FragColor = vec4(vec3(16.0, 9.0 * vH, 4.6 * vH * vH) * vH * a * uGain, 1.0); }`,
  });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 7;
  const S: { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; age: number; w: number }[] = [];
  return {
    mesh, u: mat.uniforms,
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
    draw(exposure = 1 / 60) {
      S.forEach((p, i) => { const h = 1 - p.age / p.life; A.set([p.x, p.y, p.z, h], 4 * i); B.set([p.vx * exposure, p.vy * exposure, p.vz * exposure, p.w], 4 * i); });
      g.instanceCount = S.length; aA.needsUpdate = aB.needsUpdate = true; mesh.visible = S.length > 0;
    },
    dispose() { g.dispose(); mat.dispose(); },
  };
}

/** Loose bits that the first blow of the jet lifts from the concrete: they fly, bounce and lie still. One draw call. */
export function makeGrit(max: number) {
  const g = new THREE.TetrahedronGeometry(1), m = new THREE.MeshStandardMaterial({ color: 0x8d8375, roughness: 1 }), mesh = new THREE.InstancedMesh(g, m, max), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), A = new THREE.Vector3(), O = new THREE.Vector3(), W = new THREE.Vector3(); mesh.frustumCulled = false; mesh.count = 0; mesh.castShadow = false;
  const S: { x: number; y: number; z: number; vx: number; vy: number; vz: number; r: number; turn: number; floor: number }[] = [];
  return {
    mesh, add(x: number, y: number, z: number, vx: number, vy: number, vz: number, r: number) { if (S.length < max) S.push({ x, y, z, vx, vy, vz, r, turn: S.length, floor: y }); }, clear() { S.length = 0; mesh.count = 0; },
    step(dt: number) {
      if (!S.length) return; const k = Math.exp(-0.5 * dt);
      S.forEach((p, i) => {
        if (p.vx || p.vy) { p.vx *= k; p.vz *= k; p.vy -= 9.81 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.turn += dt * 20; if (p.y < p.floor && p.vy < 0) { p.y = p.floor; p.vy *= -0.35; p.vx *= 0.6; p.vz *= 0.6; if (Math.abs(p.vy) < 0.35) p.vx = p.vy = p.vz = 0; } }
        M.compose(O.set(p.x, p.y, p.z), Q.setFromAxisAngle(A.set(Math.sin(i * 1.7), Math.cos(i * 2.3), Math.sin(i * 3.1 + 1)).normalize(), p.turn), W.set(p.r, p.r * 0.6, p.r * 1.3)); mesh.setMatrixAt(i, M);
      }); mesh.count = S.length; mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

/** Thin trails of smoke behind the pieces of a burst: one ribbon each, turned to the camera, that widens, drifts and fades. One draw call. */
export function makeTrails(max: number, light: Record<'uC1' | 'uSky', { value: THREE.Vector3 }> & { uAir: { value: number } }) {
  const LEN = 30, n = max * LEN * 2, A = new Float32Array(n * 4), B = new Float32Array(n * 4), g = new THREE.BufferGeometry(), idx: number[] = []; for (let t = 0; t < max; t++) for (let i = 0; i < LEN - 1; i++) { const a = 2 * (t * LEN + i); idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const aA = new THREE.BufferAttribute(A, 4).setUsage(THREE.DynamicDrawUsage), aB = new THREE.BufferAttribute(B, 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aA', aA); g.setAttribute('aB', aB); g.setIndex(idx);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: light, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    vertexShader: /* glsl */ `attribute vec4 aA, aB; varying vec4 vC; void main(){ // aA: place, width; aB: the way along the ribbon, alpha. The side is the parity of the vertex
      float side = float(gl_VertexID & 1) * 2.0 - 1.0; vec4 c = viewMatrix * vec4(aA.xyz, 1.0); vec3 v = (viewMatrix * vec4(aB.xyz, 0.0)).xyz; vec2 d = length(v.xy) > 1e-4 ? normalize(v.xy) : vec2(1.0, 0.0); c.xy += vec2(-d.y, d.x) * side * aA.w; vC = vec4(side, aB.w, aA.x * 2.1 + aA.y * 3.7, aA.z * 2.9); gl_Position = projectionMatrix * c; }`,
    fragmentShader: /* glsl */ `uniform vec3 uC1, uSky; uniform float uAir; varying vec4 vC; void main(){ float e = 1.0 - vC.x * vC.x, a = e * e * vC.y * (0.62 + 0.38 * sin(vC.z * 3.1 + vC.x) * sin(vC.w * 4.3 + vC.z)); if (a < 0.004) discard; gl_FragColor = vec4((uC1 * 0.42 + uSky * 1.1) * 0.17 * uAir, a); }` })); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 6.5;
  type Trail = { on: THREE.Vector3; left: number; p: { x: number; y: number; z: number; age: number; s: number }[] }; let T: Trail[] = [];
  return {
    mesh, clear() { T = []; mesh.visible = false; }, follow(on: THREE.Vector3, left: number) { if (T.length < max) T.push({ on, left, p: [] }); },
    step(dt: number, wind: THREE.Vector3) {
      if (!T.length) return; let live = false;
      T.forEach((t, k) => {
        t.left -= dt; for (const q of t.p) { q.age += dt; q.x += dt * (wind.x * 0.8 + 0.10 * Math.sin(q.s * 0.9)); q.y += dt * (0.15 + 0.10 * Math.sin(q.s * 1.2 + 1)); q.z += dt * (wind.z * 0.8 + 0.10 * Math.sin(q.s * 0.7 + 2)); }
        const last = t.p[t.p.length - 1]; if (t.left > 0 && (!last || Math.hypot(last.x - t.on.x, last.y - t.on.y, last.z - t.on.z) > 0.28)) { t.p.push({ x: t.on.x, y: t.on.y, z: t.on.z, age: 0, s: (last?.s ?? k * 9) + 0.6 }); if (t.p.length > LEN - 1) t.p.shift(); }
        const m = t.p.length; for (let i = 0; i < LEN; i++) { // the head of the ribbon is the piece itself while it still smokes
          const q = i < m ? t.p[i] : null, x = q ?? (t.left > 0 || !m ? t.on : t.p[m - 1]), before = i ? (i - 1 < m ? t.p[i - 1] : x) : x, after = i + 1 < m ? t.p[i + 1] : t.left > 0 ? t.on : x, a = q ? 0.42 * Math.exp(-q.age * 1.9) * Math.min(1, i / 4) : t.left > 0 && i === m ? 0.6 : 0; if (a > 0.01) live = true;
          for (const s of [0, 1]) { const v = 4 * (2 * (k * LEN + i) + s); A[v] = x.x; A[v + 1] = x.y; A[v + 2] = x.z; A[v + 3] = q ? 0.02 + 0.13 * q.age ** 0.7 : 0.015; B[v] = after.x - before.x; B[v + 1] = after.y - before.y; B[v + 2] = after.z - before.z; B[v + 3] = a; }
        }
      }); g.setDrawRange(0, T.length * (LEN - 1) * 6); aA.needsUpdate = aB.needsUpdate = true; mesh.visible = live;
    },
  };
}

/** Rigid pieces: they fly, spin, hit the ground, lose energy and come to rest. */
export interface Piece { mesh: THREE.Object3D; v: THREE.Vector3; w: THREE.Vector3; r: number; hot: number; rest: boolean; /** A round plate, whose axis is its own x: half as thick and half as wide as this, m. It falls over and lies flat. */ disc?: { half: number; wide: number }; /** What stops it on its way forwards, and how that throws it aside the first time, m/s. */ walls?: readonly Wall[]; kick?: THREE.Vector3 }
/** An upright face that looks along x, from y0 to y1, and as far as z to both sides. */
export interface Wall { x: number; y0: number; y1: number; z: number }
export function stepPieces(all: Piece[], dt: number) {
  const q = new THREE.Quaternion(), ax = new THREE.Vector3(), up = new THREE.Vector3();
  for (const p of all) {
    if (p.rest) continue; const from = p.mesh.position.x; let r = p.r;
    p.v.y -= 9.81 * dt; p.v.multiplyScalar(Math.exp(-0.12 * dt)); p.mesh.position.addScaledVector(p.v, dt);
    const s = p.w.length();
    if (s > 1e-3) p.mesh.quaternion.premultiply(q.setFromAxisAngle(ax.copy(p.w).divideScalar(s), s * dt));
    if (p.disc) { ax.set(1, 0, 0).applyQuaternion(p.mesh.quaternion); const c = Math.min(1, Math.abs(ax.y)); r = p.disc.half * c + p.disc.wide * Math.sqrt(1 - c * c); }
    if (p.walls) { const thick = p.disc ? p.disc.half * Math.abs(ax.x) + p.disc.wide * Math.sqrt(Math.max(0, 1 - ax.x * ax.x)) * 0.5 : p.r; for (const w of p.walls) if (p.v.x < 0 && from - thick >= w.x - 0.02 && p.mesh.position.x - thick < w.x && p.mesh.position.y > w.y0 && p.mesh.position.y < w.y1 && Math.abs(p.mesh.position.z) < w.z) { p.mesh.position.x = Math.max(p.mesh.position.x, Math.min(from, w.x + thick)); p.v.x *= -0.18; if (p.kick) { p.v.add(p.kick); p.kick = undefined; } break; } }
    if (p.mesh.position.y < r) {
      p.mesh.position.y = r; if (p.disc) { const c = Math.abs(ax.y); if (c < 0.99999) { up.set(0, ax.y < 0 ? -1 : 1, 0); const turn = Math.acos(Math.min(1, c)); up.crossVectors(ax, up).normalize(); p.mesh.quaternion.premultiply(q.setFromAxisAngle(up, Math.min(turn, dt * (1.2 + 5 * Math.sqrt(c))))); p.w.multiplyScalar(Math.exp(-6 * dt)); } p.v.x *= Math.exp(-2 * dt); p.v.z *= Math.exp(-2 * dt); if (Math.abs(p.v.y) < 0.6) { p.v.y = 0; if (c < 0.99999) continue; } } // it rocks onto its face
      if (p.v.y < 0) { p.v.y *= -0.32; p.v.x *= 0.66; p.v.z *= 0.66; p.w.multiplyScalar(0.6); }
      if (p.v.length() < 0.35 && !(p.disc && Math.abs(ax.y) < 0.99999)) { p.rest = true; } // a plate is not at rest on its edge
    }
  }
}
