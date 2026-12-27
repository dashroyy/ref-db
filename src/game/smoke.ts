// Smoke. Each puff is a flat card, but its picture comes from a small cloud that is ray-marched once, at the start, with
// the light let in from six sides. A puff can then be lit from any direction (floodlights, sun, flame) and shades itself,
// at the cost of two texture reads. The motion is simple physics: drag to the wind, buoyancy, swirl, and the ground.
import * as THREE from 'three';
import { rng } from './materials.ts';
import { noise3 } from './plume.ts';
import { PLACE } from './veil.ts';

const QUAD = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
export interface Puff { x: number; y: number; z: number; vx: number; vy: number; vz: number; size: number; grow: number; life: number; heat: number; alpha: number; tone?: number[]; calm?: number } // tone: its colour, else that of the smoke of this motor; calm: 1 for smoke that hangs in the air

const NX = 4, NY = 2;
const BAKE = /* glsl */ `precision highp sampler3D; uniform sampler3D uN; uniform float uSide; varying vec2 vUv;
  float dens(vec3 q, float s){ float r = length(q * vec3(1.0, 1.0, 1.1)); if (r > 1.0) return 0.0; vec3 o = vec3(s * 0.37, s * 0.71, s * 0.13);
    float a = texture(uN, q * 0.23 + o).r, b = texture(uN, q * 0.62 + o.zxy + a * 0.12).r, c = texture(uN, q * 1.35 + o.yzx).g;
    float n = a * 0.55 + (1.0 - abs(2.0 * b - 1.0)) * 0.30 + c * 0.22; return clamp((n - 0.30 - 0.62 * r * r) * 7.0, 0.0, 1.0); }
  float lit(vec3 p, vec3 d, float s){ float o = 0.0; for (int i = 1; i <= 6; i++) o += dens(p + d * (float(i) - 0.4) * 0.17, s); return exp(-o * 0.62); }
  void main(){ vec2 g = vUv * vec2(${NX}.0, ${NY}.0), c = floor(g), p = (fract(g) * 2.0 - 1.0) * 1.04; float s = c.x + c.y * ${NX}.0 + 1.0, T = 1.0; vec3 L = vec3(0.0);
    for (int i = 0; i < 28; i++){ vec3 q = vec3(p, 1.0 - (float(i) + 0.5) / 14.0); float d = dens(q, s); if (d < 0.01) continue; float a = 1.0 - exp(-d * 0.42);
      vec3 l = uSide > 0.0 ? vec3(lit(q, vec3(1, 0, 0), s), lit(q, vec3(0, 1, 0), s), lit(q, vec3(0, 0, 1), s)) : vec3(lit(q, vec3(-1, 0, 0), s), lit(q, vec3(0, -1, 0), s), lit(q, vec3(0, 0, -1), s)); L += T * a * l; T *= 1.0 - a; if (T < 0.02) break; }
    float al = 1.0 - T; gl_FragColor = vec4(L / max(al, 1e-3), al); }`;

export function makeSmoke(max: number, deep: { tD: { value: THREE.Texture | null }; uPz: { value: THREE.Vector2 }; uSoft: { value: number }; uO: { value: THREE.Vector3 }; uS: { value: THREE.Vector3 }; uBend: { value: THREE.Vector2 }; tI: { value: THREE.Texture | null } }) { // deep: the depth of the picture, where veil.ts has read it, and the light of the flame in its box of cells
  const g = QUAD(), A = new Float32Array(max * 4), B = new Float32Array(max * 4), C = new Float32Array(max), D = new Float32Array(max * 3);
  const at = (a: Float32Array, n: number) => new THREE.InstancedBufferAttribute(a, n).setUsage(THREE.DynamicDrawUsage), aA = at(A, 4), aB = at(B, 4), aC = at(C, 1), aD = at(D, 3);
  g.setAttribute('aA', aA); g.setAttribute('aB', aB); g.setAttribute('aC', aC); g.setAttribute('aD', aD);
  const v3 = (x = 0, y = 0, z = 0) => ({ value: new THREE.Vector3(x, y, z) });
  const u = {
    uP: { value: null as THREE.Texture | null }, uQ: { value: null as THREE.Texture | null }, uFrom: v3(), uGlow: { value: 0 }, uFlash: { value: 0 }, uFlashAt: v3(), uView: { value: 0 }, uAir: { value: 1 }, uHue: v3(1, 1, 1), ...deep, // uAir: see SEEN in range.ts
    uL1: v3(-0.55, 0.6, -0.55), uC1: v3(0.30, 0.35, 0.43), uL2: v3(0.5, 0.55, 0.65), uC2: v3(0.12, 0.14, 0.17), uSky: v3(0.030, 0.036, 0.050),
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, premultipliedAlpha: true, depthWrite: false,
    vertexShader: /* glsl */ `attribute vec4 aA, aB; attribute float aC; attribute vec3 aD; varying vec3 vD; varying float vFar; varying vec2 vQ, vT; varying vec4 vB; varying vec3 vW, vR, vU, vN; varying float vS, vBig; varying vec2 vI; uniform highp sampler3D tI; ${PLACE}
      void main(){ vI = texture(tI, place(aA.xyz)).rg; vI.r *= vI.r; // aA: centre, size; aB: alpha, heat, turn, age 0–1; aC: which cloud
        float c = cos(aB.z), s = sin(aB.z); vQ = position.xy; vB = aB; vD = aD; vT = vec2(c, s); vS = aC; vBig = aA.w;
        vR = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]); vU = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); vN = cross(vR, vU);
        vW = aA.xyz + (vR * vQ.x + vU * vQ.y) * aA.w; vec4 e = viewMatrix * vec4(vW, 1.0); vFar = -e.z; gl_Position = projectionMatrix * e; }`,
    fragmentShader: /* glsl */ `uniform sampler2D uP, uQ, tD; uniform vec2 uPz; uniform float uSoft; varying vec3 vD; varying float vFar; uniform vec3 uFrom, uFlashAt, uL1, uC1, uL2, uC2, uSky; uniform vec3 uHue; uniform float uGlow, uFlash, uView, uAir; varying vec2 vQ, vT; varying vec4 vB; varying vec3 vW, vR, vU, vN; varying float vS, vBig; varying vec2 vI;
      vec4 a, b;
      float six(vec3 l){ vec3 q = vec3(dot(l, vR), dot(l, vU), dot(l, vN)); q.xy = vec2(vT.x * q.x + vT.y * q.y, -vT.y * q.x + vT.x * q.y); vec3 w = q * q; // into the turned frame of the puff
        return w.x * (q.x > 0.0 ? a.r : b.r) + w.y * (q.y > 0.0 ? a.g : b.g) + w.z * (q.z > 0.0 ? a.b : b.b); }
      void main(){
        vec2 q = vec2(vT.x * vQ.x + vT.y * vQ.y, -vT.y * vQ.x + vT.x * vQ.y); if (dot(vQ, vQ) > 0.995) discard;
        float age = vB.w; q += 0.075 * age * vec2(sin(q.y * 5.3 + vS * 2.1 + vT.x * 3.0), sin(q.x * 6.1 + vS * 1.3 + vT.y * 4.0)); q = clamp(q, -0.99, 0.99); // an old puff loses its shape
        float kind = floor(vS + 0.5); /* a whole number again: the card is off by a hair after the triangle is filled in, and took the wrong cloud */ vec2 uv = (vec2(mod(kind, ${NX}.0), floor(kind / ${NX}.0)) + (q / 1.04) * 0.5 + 0.5) / vec2(${NX}.0, ${NY}.0); a = texture2D(uP, uv); b = texture2D(uQ, uv);
        float th = atan(q.y, q.x + 1e-5), rim = length(vQ) * (1.12 + 0.16 * sin(3.0 * th + vS * 1.7) + 0.11 * sin(5.0 * th + vS * 2.9 + 1.0)); /* no puff is a disc */ float er = age * 0.16, al = pow(max(0.0, (a.a - er) / (1.0 - er)), mix(1.35, 1.0, age)) * vB.x * smoothstep(1.0, mix(0.35, 0.0, sqrt(age)), rim) * smoothstep(-0.02, 0.5, vW.y + 0.05); // it thins, and its edge softens as it ages
        if (al < 0.003) discard;
        if (uSoft > 0.5) { ivec2 at = min(ivec2(gl_FragCoord.xy), textureSize(tD, 0) - 1); al *= smoothstep(0.0, clamp(1.6 * vBig, 0.03, 0.45), uPz.y / min(texelFetch(tD, at, 0).r * 2.0 - 1.0 + uPz.x, -1e-6) - vFar); } // no hard line where a flat card cuts something. A small puff fades over its own size, or a flame on the ground would not be seen
        if (uView > 1.5) { gl_FragColor = vec4(vec3(0.5, 0.35, 1.0) * vB.y * vB.y * al * 2.0, 0.0); return; }
        if (uView > 0.5) { gl_FragColor = vec4((26.0 + 1500.0 * vB.y * vB.y + 60.0 * vB.y) * al * 0.7, 0.0, 0.0, al * 0.7); return; }
        vec3 seg = vec3(uFrom.x + clamp(vW.x - uFrom.x, 0.2, 3.4), uFrom.yz), l = seg - vW; float d2 = dot(l, l);
        vec3 c = uC1 * (0.12 + 1.15 * six(normalize(uL1))) + uC2 * (0.12 + 1.1 * six(normalize(uL2))) + uSky * (0.55 + a.g + 0.35 * b.g);
        c += vec3(1.0, 0.52, 0.22) * uHue * uGlow * (vI.g * 5.5 / (0.9 + d2) * (0.10 + 0.95 * six(l / sqrt(d2 + 1e-4))) + 5.0 * vI.r); // vI: diffused light, and what the smoke between leaves of the straight light (veil.ts)
        vec3 f = uFlashAt - vW; float f2 = dot(f, f); c += vec3(1.0, 0.62, 0.3) * uFlash / (0.6 + f2) * (0.2 + 0.9 * six(f / sqrt(f2 + 1e-4)));
        c *= vD; float fold = clamp(1.45 - 1.35 * a.b, 0.0, 1.3), h = max(0.0, vB.y * (0.30 + 0.95 * fold * fold) - 0.17 * smoothstep(1.0, 0.2, vB.y)) * mix(1.0, smoothstep(1.0, 0.25, rim + 0.55 * (a.b - 0.45)), smoothstep(0.8, 0.25, vB.y)); c += vec3(12.0 * h * h, 4.2 * pow(h, 2.2), 0.5 * pow(h, 3.2)); // fire shows in the folds, and only in the deepest ones as it cools, from the rim inwards
        gl_FragColor = vec4(c * al * uAir, al); }`,
  });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 6;
  type Live = Puff & { age: number; turn: number; spin: number; seed: number; kind: number };
  const P: Live[] = [], rand = rng(5), key = new THREE.Vector3(), targets: THREE.WebGLRenderTarget[] = []; let clock = 0;
  return {
    mesh, u, tint: new THREE.Vector3(0.8, 0.79, 0.78), count: () => P.length,
    /** Make the clouds. `px` is the size of one, in pixels. A second call makes them again, for a graphics card that has lost them. */
    bake(renderer: THREE.WebGLRenderer, px: number) {
      targets.length = 0;
      const n = noise3(), m = new THREE.ShaderMaterial({ uniforms: { uN: { value: n }, uSide: { value: 1 } }, fragmentShader: BAKE, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', depthTest: false, toneMapped: false });
      const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), s = new THREE.Scene(), cam = new THREE.Camera(); quad.frustumCulled = false; s.add(quad);
      [1, -1].forEach((side) => { const t = new THREE.WebGLRenderTarget(px * NX, px * NY, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false }); m.uniforms.uSide.value = side; renderer.setRenderTarget(t); renderer.render(s, cam); targets.push(t); });
      renderer.setRenderTarget(null); u.uP.value = targets[0].texture; u.uQ.value = targets[1].texture; n.dispose(); m.dispose(); quad.geometry.dispose();
    },
    add(p: Puff) { if (P.length >= max) P.shift(); P.push({ ...p, tone: p.tone ?? this.tint.toArray(), age: 0, turn: rand() * 6.28, spin: (rand() - 0.5) * 0.7, seed: rand() * 40, kind: Math.floor(rand() * NX * NY) }); },
    clear() { P.length = 0; },
    step(dt: number, wind: THREE.Vector3) {
      clock += dt;
      for (let i = P.length - 1; i >= 0; i--) {
        const p = P[i]; p.age += dt; if (p.age > p.life) { P.splice(i, 1); continue; }
        // swirl: large eddies that move with the smoke, strong while it is young and fast
        const k = Math.exp(-1.35 * dt), s = Math.hypot(p.vx - wind.x, p.vy, p.vz - wind.z), e = (0.7 + 0.42 * s) * dt * 3, w = 1.5 / Math.max(0.35, p.size), c = clock * 1.1;
        p.vx += e * 0.6 * Math.sin(p.y * w + p.seed + c); p.vy += e * (Math.sin(p.x * w * 0.8 - c * 1.3 + p.seed * 1.7) + 0.35 * Math.sin(p.z * w * 1.9 + c)); p.vz += e * Math.sin(p.x * w * 0.7 + c * 0.9 + p.seed * 2.3);
        const rise = (0.35 + 0.9 * Math.exp(-p.age * 0.25)) * (1 - (p.calm ?? 0));
        p.vx = wind.x + (p.vx - wind.x) * k; p.vz = wind.z + (p.vz - wind.z) * k; p.vy = rise + (p.vy - rise) * k;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        const floor = p.size * 0.3; if (p.y < floor) { p.y = floor; if (p.vy < 0) { const out = -p.vy * 0.5; p.vy *= 0.1; p.vz += Math.sign(p.vz || 1) * out; } } // it spreads where it meets the ground
        p.size += (p.grow * dt * (0.35 + 0.065 * s)) / (0.6 + p.age * 0.12); p.turn += p.spin * dt; p.heat *= Math.exp(-2.6 * dt);
      }
    },
    draw(cam: THREE.Camera) { // far to near
      key.setFromMatrixPosition(cam.matrixWorld);
      const order = P.map((p) => [(p.x - key.x) ** 2 + (p.y - key.y) ** 2 + (p.z - key.z) ** 2, p] as const).sort((a, b) => b[0] - a[0]);
      order.forEach(([d2, p], i) => {
        const f = p.age / p.life, n0 = Math.min(1, Math.max(0, (Math.sqrt(d2) / p.size - 0.7) / 1.9)), near = n0 * n0 * (3 - 2 * n0); // thin out in front of the lens
        A[4 * i] = p.x; A[4 * i + 1] = p.y; A[4 * i + 2] = p.z; A[4 * i + 3] = p.size * 1.25; B[4 * i] = p.alpha * Math.min(1, p.age * 5) * (1 - f * f) * near; B[4 * i + 1] = p.heat; B[4 * i + 2] = p.turn; B[4 * i + 3] = f; C[i] = p.kind; const q = p.tone; D[3 * i] = q![0]; D[3 * i + 1] = q![1]; D[3 * i + 2] = q![2];
      });
      g.instanceCount = order.length; aA.needsUpdate = aB.needsUpdate = aC.needsUpdate = aD.needsUpdate = true; mesh.visible = order.length > 0;
    },
  };
}
