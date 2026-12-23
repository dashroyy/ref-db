// Sparks and debris. Simple physics on the CPU: drag, gravity, and a bounce on the ground at y = 0.
import * as THREE from 'three';

const QUAD = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };

/** Streaks of light: sparks and burning crumbs, stretched along their velocity. */
export function makeSparks(max: number) {
  const g = QUAD(), A = new Float32Array(max * 4), B = new Float32Array(max * 4);
  const aA = new THREE.InstancedBufferAttribute(A, 4).setUsage(THREE.DynamicDrawUsage), aB = new THREE.InstancedBufferAttribute(B, 4).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aA', aA); g.setAttribute('aB', aB);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uView: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `attribute vec4 aA, aB; varying vec2 vQ; varying float vH; // aA: position, heat; aB: streak, width
      void main(){ vQ = position.xy; vH = aA.w; vec4 c = viewMatrix * vec4(aA.xyz, 1.0); vec3 v = (viewMatrix * vec4(aB.xyz, 0.0)).xyz;
        vec2 d = length(v.xy) > 1e-5 ? normalize(v.xy) : vec2(1.0, 0.0), n = vec2(-d.y, d.x);
        c.xyz += v * position.x * 0.5; c.xy += (d * position.x + n * position.y) * aB.w; gl_Position = projectionMatrix * c; }`,
    fragmentShader: /* glsl */ `uniform float uView; varying vec2 vQ; varying float vH; void main(){ float a = max(0.0, 1.0 - vQ.y * vQ.y) * max(0.0, 1.0 - vQ.x * vQ.x); a *= a; /* with several samples per pixel vQ can run past the edge of a thin streak */ if (uView > 1.5) { gl_FragColor = vec4(vec3(0.7, 0.5, 1.0) * vH * a, 1.0); return; } if (uView > 0.5) { gl_FragColor = vec4(1300.0 * vH * a, 0.0, 0.0, 1.0); return; } gl_FragColor = vec4(vec3(16.0, 6.5 * vH, 2.2 * vH * vH) * vH * a, 1.0); }`,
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
