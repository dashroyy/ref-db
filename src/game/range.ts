// The test range at night: a horizontal stand on wet concrete, floodlights in haze, and the firing itself.
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { buildMotor, domeOf, nozzlePath, outlineOf, revolve, sizeOf, wallAt, FULL, HALF, type Motor } from './geometry.ts';
import { dropView, glowing, makeField } from './views.ts';
import { makePlume } from './plume.ts';
import type { Level, Smoke } from '../lib/game/exhaust.ts';
import { makeSparks, stepPieces, type Piece } from './particles.ts';
import { makeSmoke } from './smoke.ts';
import { dress, noise, ownMaterials, rng, texture, normalMap, type Materials } from './materials.ts';
import type { Heat } from '../lib/game/heat.ts';
import { caseRi, endInsulOf, frameAt, grainOd, propOf, P_AMB, type Firing, type MotorDesign } from '../lib/game/motor.ts';

export const AXIS = 1.25; // height of the motor above the ground, m

export function makeRange(first: MotorDesign, shared: Materials, env: THREE.Texture) {
  const field = makeField(), M = ownMaterials(shared); glowing(M.cone, field); glowing(M.graphite, field); let design = first;
  const scene = new THREE.Scene(); scene.environment = env; scene.environmentIntensity = 0.1; scene.background = new THREE.Color(0x05070b); scene.fog = new THREE.FogExp2(0x0a0e15, 0.021);
  const rand = rng(9), add = <T extends THREE.Object3D>(o: T, p?: [number, number, number], shadow = true) => { if (p) o.position.set(...p); if (shadow) o.traverse((q) => { q.castShadow = q.receiveShadow = true; }); scene.add(o); return o; };
  const box = (w: number, h: number, d: number, m: THREE.Material) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  /** A concrete block, with its texture at the same scale on every face. */
  const slab = (w: number, h: number, d: number) => {
    const b = box(w, h, d, M.concrete), uv = b.geometry.attributes.uv, size = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let i = 0; i < uv.count; i++) { const [a, c] = size[i >> 2]; uv.setXY(i, uv.getX(i) * a * 1.3, uv.getY(i) * c * 1.3); }
    return b;
  };
  const rod = (r: number, l: number, m: THREE.Material) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 16), m);

  // Sky: a dim glow on the horizon and stars
  const sky = new THREE.Mesh(new THREE.SphereGeometry(180, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uView: { value: 0 }, uHour: { value: 0 } }, vertexShader: 'varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `uniform float uView, uHour; varying vec3 v; float h(vec3 p){ p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      void main(){ float y = max(v.y, 0.0); if (uView > 1.5) { gl_FragColor = vec4(0.004, 0.003, 0.010, 1.0); return; } if (uView > 0.5) { gl_FragColor = vec4(8.0 - 26.0 * sqrt(y), 0.0, 0.0, 1.0); return; } vec3 c = mix(vec3(0.020, 0.028, 0.046), vec3(0.0022, 0.0034, 0.0075), pow(y, 0.45)) + vec3(0.045, 0.026, 0.012) * exp(-y * 13.0) * (0.45 + 0.55 * v.x);
        vec3 g = floor(v * 210.0); float s = h(g); vec3 f = fract(v * 210.0) - 0.5; c += step(0.9972, s) * smoothstep(0.35, 0.0, length(f)) * smoothstep(0.06, 0.35, y) * vec3(0.75, 0.85, 1.0) * (0.25 + 0.9 * fract(s * 7919.0));
        vec3 S = normalize(vec3(-0.75, 0.13, -0.65)); float sd = max(dot(normalize(v), S), 0.0);
        vec3 dusk = mix(vec3(0.62, 0.27, 0.12), vec3(0.055, 0.085, 0.19), smoothstep(0.0, 0.5, y)) * (0.55 + 0.45 * sd) + vec3(1.4, 0.5, 0.14) * pow(sd, 14.0) * exp(-y * 5.0);
        vec3 day = mix(vec3(0.62, 0.72, 0.82), vec3(0.10, 0.24, 0.52), pow(y, 0.55));
        c = uHour < 1.0 ? mix(c, dusk, uHour) : mix(dusk, day, uHour - 1.0); gl_FragColor = vec4(c, 1.0); }`,
  })); add(sky, undefined, false);
  // Hills on the horizon
  const hill = new THREE.Shape(); hill.moveTo(-320, -2);
  for (let i = 0; i <= 160; i++) { const x = -320 + i * 4; hill.lineTo(x, 3.2 + 2.6 * Math.sin(i * 0.21) + 1.7 * Math.sin(i * 0.53 + 2) + rand() * 0.5); }
  hill.lineTo(320, -2); const hills = new THREE.MeshBasicMaterial({ color: 0x05080c, fog: false }); add(new THREE.Mesh(new THREE.ShapeGeometry(hill), hills), [0, 0, -95], false).userData.hot = 9;

  // Wet concrete: a rough slab with puddles, and a mirrored image of the scene over the wet parts
  const S = 512, big = noise(S, 5, 5, 31), fine = noise(S, 40, 3, 32), wet = (i: number) => Math.min(1, Math.max(0, (big[i] - 0.5) * 7 + 0.3));
  const joint = (x: number, y: number) => (x < 3 || y < 3 ? 0.35 : 1);
  const gCol = texture(S, (i, x, y) => { const v = (0.27 + 0.2 * (fine[i] - 0.5) + 0.12 * (big[i] - 0.5)) * (1 - 0.45 * wet(i)) * joint(x, y); return [v, v * 1.0, v * 1.02]; }, true);
  const gRough = texture(S, (i) => { const v = 0.86 - 0.68 * wet(i) + 0.1 * (fine[i] - 0.5); return [v, v, v]; }), gNor = normalMap(fine, S, 1.3), gWet = texture(S, (i) => { const w = wet(i); return [w, fine[i], 0]; });
  for (const t of [gCol, gRough, gNor]) t.repeat.set(28, 28);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), new THREE.MeshStandardMaterial({ map: gCol, roughnessMap: gRough, normalMap: gNor, normalScale: new THREE.Vector2(0.5, 0.5), roughness: 1, metalness: 0 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const mirror = new Reflector(new THREE.PlaneGeometry(140, 140), {
    textureWidth: 960, textureHeight: 540, clipBias: 0.002, multisample: 0,
    shader: {
      name: 'WetGround', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uWet: { value: gWet } },
      vertexShader: 'uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW; void main(){ vUv = textureMatrix * vec4(position, 1.0); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: /* glsl */ `uniform sampler2D tDiffuse, uWet; varying vec4 vUv; varying vec3 vW;
        void main(){ vec2 q = vW.xz / 5.0 * vec2(1.0, -1.0); vec3 w = texture2D(uWet, q).rgb; vec2 n = vec2(texture2D(uWet, q * 3.1).g, texture2D(uWet, q * 3.1 + 0.37).g) - 0.5;
          vec2 uv = vUv.xy / vUv.w; vec3 V = normalize(cameraPosition - vW); float d = length(cameraPosition - vW), F = 0.03 + 0.97 * pow(1.0 - max(V.y, 0.0), 5.0);
          float rough = mix(0.055, 0.004, w.r); vec3 c = vec3(0.0); float s = 0.0;
          for (int i = -3; i <= 3; i++){ float f = float(i) / 3.0, k = 1.0 - 0.6 * f * f; c += k * min(texture2D(tDiffuse, uv + n * rough * 1.6 + vec2(f * 0.25, f) * rough).rgb, vec3(24.0)); s += k; }
          gl_FragColor = vec4(c / s * F * mix(0.22, 1.0, w.r) * exp(-d * 0.02), 1.0); }`,
    },
  });
  const mm = mirror.material as THREE.ShaderMaterial; mm.transparent = true; mm.blending = THREE.AdditiveBlending; mm.depthWrite = false;
  mm.uniforms.uWet.value = gWet; mirror.rotation.x = -Math.PI / 2; mirror.position.y = 0.004; mirror.renderOrder = 1; scene.add(mirror);

  // The stand: a thrust block, a load cell, two saddles on a painted frame
  let open = false, hidden: string[] = [], motor: Motor = buildMotor(design, M, FULL, 128); motor.group.position.set(0, AXIS, 0); scene.add(motor.group);
  const hx = motor.headX, exit = new THREE.Vector3(motor.exitX, AXIS, 0);
  const block = slab(1.7, 2.1, 1.9); add(block, [hx - 0.42 - 0.85, 1.05, 0]);
  const plate = box(0.06, 0.9, 0.9, M.black); add(plate, [hx - 0.39, AXIS, 0]);
  const cell = rod(0.075, 0.16, M.alloy); cell.rotation.z = Math.PI / 2; add(cell, [hx - 0.27, AXIS, 0]);
  const neck = rod(0.034, 0.2, M.steel); neck.rotation.z = Math.PI / 2; add(neck, [hx - 0.1, AXIS, 0]);
  for (const y of [-0.36, 0.36]) for (const z of [-0.36, 0.36]) { const b = rod(0.024, 0.05, M.black); b.rotation.z = Math.PI / 2; add(b, [hx - 0.345, AXIS + y, z]); }
  // what depends on the size of the motor is built again for each design: slab, saddles, frame and cables
  const stand = new THREE.Group(); scene.add(stand);
  const standFor = (d: MotorDesign, x0: number, exitX: number) => {
    stand.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); stand.clear(); const put = (o: THREE.Mesh, p: [number, number, number]) => { o.position.set(...p); o.castShadow = o.receiveShadow = true; stand.add(o); };
    const Ro = d.caseOd / 2, L = d.grainLength / 2000, R = Ro / 1000, dz = R - 0.1, sx = Math.max(0.05, L * 0.667), right = Math.max(2.4, exitX + 1.7);
    put(slab(right + 2.2, 0.22, 2.0), [(right - 2.2) / 2, 0.11, 0]);
    const saddle = revolve([[-28, Ro + 1], [28, Ro + 1], [28, Ro + 26], [-28, Ro + 26]], { from: Math.PI / 2, to: (3 * Math.PI) / 2 }, 96), strap = revolve([[-14, Ro + 1], [14, Ro + 1], [14, Ro + 5], [-14, Ro + 5]], { from: -Math.PI / 2, to: Math.PI / 2 }, 96), n = Math.max(2, Math.ceil((2 * sx) / 1.3) + 1);
    for (let i = 0; i < n; i++) {
      const x = x0 - sx + (2 * sx * i) / (n - 1); put(new THREE.Mesh(saddle, M.paint), [x, AXIS, 0]); put(new THREE.Mesh(strap, M.steel), [x, AXIS, 0]);
      for (const z of [-1, 1]) {
        const leg = box(0.08, 1.02, 0.08, M.paint); leg.rotation.x = z * -0.2; put(leg, [x, 0.7, z * (0.23 + dz)]);
        put(box(0.09, 0.05, 0.09, M.paint), [x, AXIS - 0.01, z * (R + 0.035)]); put(box(0.2, 0.03, 0.2, M.steel), [x, 0.235, z * (0.34 + dz)]);
      }
      put(box(0.07, 0.07, 0.62 + 2 * dz, M.paint), [x, 0.5, 0]);
    }
    for (const z of [-0.29, 0.29]) put(box(2 * sx + 0.1, 0.06, 0.06, M.paint), [x0, 0.5, z + Math.sign(z) * dz]);
    // instrument cables from the motor to a cabinet
    for (let i = 0; i < 5; i++) {
      const z = 0.12 + i * 0.05, a = Math.asin(Math.min(1, (0.03 * i) / R)), c = new THREE.CatmullRomCurve3([new THREE.Vector3(x0 + L * (-0.933 + i * 0.267), AXIS - 0.03 * i, (R + 0.002) * Math.cos(a)), new THREE.Vector3(x0 + L * (-1 + i * 0.222), 0.82, 0.3 + dz + z * 0.4), new THREE.Vector3(-0.6, 0.27, 0.6 + z), new THREE.Vector3(-1.1, 0.24, 0.95 + z * 0.4), new THREE.Vector3(-1.5, 0.4, 1.3)]);
      put(new THREE.Mesh(new THREE.TubeGeometry(c, 48, 0.007, 6), M.black), [0, 0, 0]);
    }
  };
  add(box(0.55, 0.85, 0.34, new THREE.MeshStandardMaterial({ color: 0x4c5963, roughness: 0.5, metalness: 0.4 })), [-1.7, 0.43, 1.32]);
  const led = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 4, 0.8) }); for (let i = 0; i < 4; i++) add(box(0.018, 0.018, 0.01, led), [-1.82 + i * 0.05, 0.74, 1.495], false);
  // concrete barriers down the range, and a warning light
  const bar = new THREE.Shape(([[-0.3, 0], [0.3, 0], [0.3, 0.12], [0.14, 0.3], [0.09, 0.85], [-0.09, 0.85], [-0.14, 0.3], [-0.3, 0.12]] as const).map(([x, y]) => new THREE.Vector2(x, y)));
  const barrier = new THREE.ExtrudeGeometry(bar, { depth: 2.7, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 }); barrier.rotateY(Math.PI / 2);
  for (let i = 0; i < 8; i++) { const b = new THREE.Mesh(barrier, M.concrete); add(b, [-5.5 + i * 2.95, 0, -4.6 - 0.06 * (i % 2)]); }
  add(slab(3.4, 2.5, 3), [-9, 1.25, -8]); add(slab(3.8, 0.18, 3.4), [-9, 2.6, -8]); // bunker
  const slit = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 0.75, 0.25) }); add(box(1.5, 0.13, 0.03, slit), [-9, 1.65, -6.48], false);
  const beaconM = new THREE.MeshBasicMaterial({ color: 0x300503 }); add(box(0.09, 0.09, 0.09, beaconM), [hx - 0.95, 2.15, 0.7], false);
  const beacon = new THREE.PointLight(0xff2a10, 0, 8, 2); beacon.position.set(hx - 0.95, 2.3, 0.7); scene.add(beacon);

  // Floodlights with visible beams
  const beamM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uK: { value: 1 } },
    vertexShader: 'varying float vL; varying vec3 vN, vV; void main(){ vL = uv.y; vec4 p = modelViewMatrix * vec4(position, 1.0); vV = normalize(-p.xyz); vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform float uK; varying float vL; varying vec3 vN, vV; void main(){ float e = pow(abs(dot(normalize(vN), normalize(vV))), 2.2); gl_FragColor = vec4(vec3(0.62, 0.78, 1.0) * e * pow(vL, 3.0) * 0.10 * uK, 1.0); }' });
  const sun = new THREE.DirectionalLight(0xffffff, 0); sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.02; Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 9, bottom: -9, near: 5, far: 60 }); const dome = new THREE.HemisphereLight(0xffffff, 0x3a3835, 0); scene.add(sun, dome);
  const lamps: THREE.SpotLight[] = [], lampM = new THREE.MeshBasicMaterial({ color: new THREE.Color(11, 13, 16) });
  for (const [x, z, k] of [[-7, -9, 1], [8.5, -10.5, 0.85], [-6, 10.5, 0.6]] as const) {
    const top = new THREE.Vector3(x, 7.2, z), aim = new THREE.Vector3(x > 0 ? 2.2 : 0, 0.7, 0), dir = aim.clone().sub(top).normalize();
    const pole = rod(0.07, 7.2, M.black); add(pole, [x, 3.6, z]);
    for (const o of [-0.34, 0.34]) { const h = box(0.52, 0.4, 0.16, M.black); h.position.set(x + o, 7.2, z); h.lookAt(aim); add(h); const f = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.32), lampM); f.position.copy(h.position).addScaledVector(dir, 0.09); f.lookAt(aim.clone().add(new THREE.Vector3(o, 0, 0))); add(f, undefined, false); }
    const s = new THREE.SpotLight(0xd3e4ff, 950 * k, 0, 0.36, 0.75, 2); s.position.copy(top); s.target.position.copy(aim); s.userData.full = s.intensity; scene.add(s, s.target); lamps.push(s);
    const len = 15, cone = new THREE.Mesh(new THREE.ConeGeometry(4.6, len, 40, 1, true), beamM); cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir); cone.position.copy(top).addScaledVector(dir, len / 2); cone.renderOrder = 4; cone.userData.beam = true; add(cone, undefined, false);
  }
  lamps[0].castShadow = true; lamps[0].shadow.mapSize.set(2048, 2048); lamps[0].shadow.bias = -0.0004; lamps[0].shadow.normalBias = 0.02; lamps[0].shadow.camera.near = 4; lamps[0].shadow.camera.far = 30;

  // The exhaust and its light
  let K = 1, prop = propOf(first); // K: size of the exhaust against that of the sample motor
  const plume = makePlume(design.exitD / 2000);
  plume.mesh.position.copy(exit); scene.add(plume.mesh, plume.cut);
  const fires = [[0.35, 1], [1.7, 1.5], [3.7, 1]].map(([x, k]) => { const l = new THREE.PointLight(0xff7a2c, 0, 0, 2); l.position.copy(exit).add(new THREE.Vector3(x, 0.05, 0)); l.userData.k = k; scene.add(l); return l; });
  fires[1].shadow.mapSize.set(1024, 1024); fires[1].shadow.bias = -0.004; fires[1].shadow.normalBias = 0.03; fires[1].shadow.camera.near = 0.15; fires[1].shadow.camera.far = 22;
  const flash = new THREE.PointLight(0xffb070, 0, 0, 2); flash.position.set(0, AXIS + 0.2, 0.3); scene.add(flash);
  const smoke = makeSmoke(2400), sparks = makeSparks(1200); scene.add(smoke.mesh, sparks.mesh); smoke.u.uFrom.value.copy(exit);
  smoke.u.uFlashAt.value.copy(flash.position);

  const wind = new THREE.Vector3(0.9, 0, -0.35); let density = 1, lit = false, emitS = 0, emitK = 0, flashK = 0, power = 0, burstDone = false, fieldT = -1, chunks: { p: Piece; m: THREE.MeshStandardMaterial }[] = [], pieces: Piece[] = [];
  let cover = 0; // how much one layer of smoke hides, 0 to 1
  let fragMat = M.case.clone(), loose = false; // loose: only the aft end left
  const g = (s: number) => (rand() + rand() + rand() - 1.5) * s; // near-normal scatter

  const burst = () => {
    dropView(motor.group); burstDone = true; flashK = 1;
    for (const k of ['case', 'insulation', 'charge', 'closure', 'throat', 'cone', 'seal', 'bolts'] as const) if (!loose || !['case', 'insulation', 'charge'].includes(k)) { motor.parts[k].visible = false; hidden.push(k); }
    const s = sizeOf(design), mid = motor.group.position.x, r = caseRi(design), L = design.grainLength / 2, nx = loose ? 0 : 5, nt = 7; fragMat.dispose(); fragMat = M.case.clone(); fragMat.side = THREE.DoubleSide;
    for (let i = 0; i < nx; i++) for (let j = 0; j < nt; j++) { // plates of the case
      const x0 = -L + (2 * L * i) / nx, w = (2 * L) / nx, a0 = ((j + 0.4 * (i % 2)) / nt) * 2 * Math.PI, a1 = a0 + (2 * Math.PI) / nt, am = (a0 + a1) / 2, cx = x0 + w / 2, sk = g(26 * s), sj = g(20 * s);
      const outline: [number, number][] = [[-w / 2 + sk, r], [w / 2 - sj, r], [w / 2 - sj, r + design.wall], [-w / 2 + sk, r + design.wall]];
      const geo = revolve(outline, { from: a0, to: a1 }, 60), c = new THREE.Vector3(0, r * 0.9 * Math.cos(am), r * 0.9 * Math.sin(am)).multiplyScalar(0.001); geo.translate(0, -c.y, -c.z);
      const m = new THREE.Mesh(geo, fragMat); m.castShadow = true; m.userData.hot = 65; m.position.set(mid + cx / 1000, AXIS + c.y, c.z); scene.add(m);
      const v = 21 + rand() * 26; pieces.push({ mesh: m, v: new THREE.Vector3(g(11), Math.cos(am) * v + 5, Math.sin(am) * v), w: new THREE.Vector3(g(40), g(60), g(60)), r: 0.02, hot: 0, rest: false });
    }
    const tail = new THREE.Group(); for (const k of ['closure', 'throat', 'cone'] as const) for (const c of motor.parts[k].children) { const m = (c as THREE.Mesh).clone(); m.position.x = -motor.exitX + 0.12; tail.add(m); }
    tail.position.set(exit.x - 0.12, AXIS, 0); scene.add(tail); pieces.push({ mesh: tail, v: new THREE.Vector3(33, 7, 2.2), w: new THREE.Vector3(3, 5, -13), r: 0.1, hot: 0, rest: false });
    for (let i = 0; i < (loose ? 9 : 26); i++) { // burning pieces of the charge
      const geo = new THREE.IcosahedronGeometry((0.018 + rand() * 0.035) * Math.max(0.6, s), 1), pos = geo.attributes.position, seed = rand() * 9; for (let q = 0; q < pos.count; q++) { const k = 0.75 + 0.4 * Math.abs(Math.sin(pos.getX(q) * 170 + pos.getY(q) * 130 + pos.getZ(q) * 90 + seed)); pos.setXYZ(q, pos.getX(q) * k * 1.5, pos.getY(q) * k, pos.getZ(q) * k); } geo.computeVertexNormals();
      const m = M.burning.clone(); m.emissiveIntensity = 9; const mesh = Object.assign(new THREE.Mesh(geo, m), { userData: { chunk: true } }), a = rand() * 2 * Math.PI, v = 5 + rand() * 13; mesh.position.set(loose ? mid + L / 1000 + 0.1 : mid + g(L / 1000), AXIS + 0.07 * s * Math.cos(a), 0.07 * s * Math.sin(a)); scene.add(mesh);
      const p: Piece = { mesh, v: new THREE.Vector3(g(9) + (loose ? 16 : 2), Math.abs(Math.cos(a)) * v * 0.9 + 1.5, Math.sin(a) * v), w: new THREE.Vector3(g(30), g(30), g(30)), r: 0.02, hot: 3 + rand() * 5, rest: false }; pieces.push(p); chunks.push({ p, m });
    }
    for (let i = 0; i < 120 * density; i++) { const a = rand() * 2 * Math.PI, v = 3 + rand() * 15; smoke.add({ x: loose ? mid + L / 1000 + rand() * 0.4 : mid + g(L / 750), y: AXIS + Math.cos(a) * 0.1 * s, z: Math.sin(a) * 0.1 * s, vx: g(12) + (loose ? 14 : 2), vy: Math.cos(a) * v * 0.8 + 1.5, vz: Math.sin(a) * v, size: (0.22 + rand() * 0.25) * Math.max(0.6, s), grow: (1.7 + rand()) * Math.max(0.6, s), life: 5 + rand() * 6, heat: 0.25 + rand() ** 2 * 0.85, alpha: 0.6 }); }
    for (let i = 0; i < 520 * density; i++) { const a = rand() * 2 * Math.PI, v = 8 + rand() * 38; sparks.add(mid + (loose ? L / 1000 : g(L / 750)), AXIS, 0, g(18) + (loose ? 14 : 0), Math.cos(a) * v * 0.8 + 4, Math.sin(a) * v, 0.5 + rand() * 1.8, 0.005 + rand() * 0.007); }
  };

  const reset = () => {
    smoke.clear(); sparks.clear(); for (const p of pieces) { dropView(p.mesh); scene.remove(p.mesh); p.mesh.traverse((o) => { if (p.mesh.type !== 'Group') (o as THREE.Mesh).geometry?.dispose(); }); } for (const c of chunks) c.m.dispose();
    pieces = []; chunks = []; burstDone = false; flashK = power = emitS = emitK = 0; lit = false; fieldT = -1; hidden = []; for (const p of Object.values(motor.parts)) p.visible = true; motor.setWeb(0, 0); field.set(null, 0);
  };

  /** Make the drawn motor again: whole, or only its far half so that the inside shows. */
  const mount = () => { dropView(motor.group); scene.remove(motor.group); motor.dispose(); motor = buildMotor(design, M, open ? HALF : FULL, 128); motor.group.position.set(hx - motor.headX, AXIS, 0); scene.add(motor.group); };
  const setOpen = (v: boolean) => { if (v === open) return; open = v; mount(); for (const k of hidden) motor.parts[k as 'case'].visible = false; if (web >= 0) motor.setWeb(web, burstDone ? 0 : glow); };
  let web = -1, glow = 0, roomAt = 0; const roomOf = (y: number): [number, number][] => outlineOf(design, y).map(([x, r]) => [(x - nozzlePath(design).exitX) / 1000 / K, r < 0 ? -1 : r / 1000 / K]);
  /** Put another motor on the stand. Its head stays on the load cell. */
  const setDesign = (d: MotorDesign) => {
    reset(); if (d !== design) { design = d; dress(M, d); mount(); } web = -1;
    const { path, exitX } = nozzlePath(d); field.shape(grainOd(d) / 2, d.caseOd / 2, caseRi(d) - endInsulOf(d), domeOf(d).x, path[0][0], exitX, domeOf(d).depth, (x) => wallAt(path, x));
    exit.set(motor.group.position.x + motor.exitX, AXIS, 0); plume.mesh.position.copy(exit); plume.cut.position.copy(exit); prop = propOf(d); K = Math.min(3.2, Math.max(0.4, d.exitD / 121.4)); plume.mesh.scale.setScalar(K); plume.cut.scale.setScalar(K); roomAt = 0; plume.size(d.exitD / 2000 / K, roomOf(0)); plume.u.uFlame.value = prop.glow; plume.u.uAsh.value = 900 * prop.ash * K; flash.position.set(motor.group.position.x, AXIS + 0.2, 0.3); smoke.u.uFlashAt.value.copy(flash.position); standFor(d, motor.group.position.x, exit.x); smoke.u.uFrom.value.copy(exit);
    fires.forEach((l, i) => l.position.copy(exit).add(new THREE.Vector3([0.35, 1.7, 3.7][i] * K, 0.05, 0)));
  };
  dress(M, first); setDesign(first);
  // time of day: sky, sun, haze, floodlights and the light on the smoke
  let hour = 0, beams = 1;
  const HOURS = [
    { sun: 0, c: 0xffffff, p: [-20, 14, -12], dome: 0, sky: 0xffffff, fog: 0x0a0e15, dens: 0.021, env: 0.1, lamp: 1, beam: 1, l1: [-0.55, 0.6, -0.55], c1: [0.24, 0.28, 0.35], c2: [0.10, 0.12, 0.15], s: [0.024, 0.029, 0.041], hill: 0x05080c },
    { sun: 1.9, c: 0xffa468, p: [-24, 5.5, -19], dome: 0.42, sky: 0x8fa3d6, fog: 0x4a3a3c, dens: 0.012, env: 0.2, lamp: 0.55, beam: 0.35, l1: [-0.75, 0.2, -0.6], c1: [0.92, 0.46, 0.22], c2: [0.12, 0.15, 0.25], s: [0.075, 0.085, 0.145], hill: 0x15141c },
    { sun: 3.6, c: 0xfff3e0, p: [-13, 24, 15], dome: 1.5, sky: 0xbcd4f5, fog: 0xa9b8c6, dens: 0.0075, env: 0.5, lamp: 0, beam: 0, l1: [-0.42, 0.78, 0.48], c1: [1.0, 0.96, 0.88], c2: [0.18, 0.22, 0.30], s: [0.34, 0.40, 0.50], hill: 0x55636a },
  ] as const;
  const setWorld = (w: { hour: number; wind: number }) => {
    hour = w.hour; wind.set(w.wind * 0.93, 0, -w.wind * 0.37); const q = HOURS[hour];
    (sky.material as THREE.ShaderMaterial).uniforms.uHour.value = hour; sun.intensity = q.sun; sun.color.set(q.c); sun.position.set(...(q.p as unknown as [number, number, number])); sun.castShadow = hour > 0; dome.intensity = q.dome; dome.color.set(q.sky);
    (scene.fog as THREE.FogExp2).color.set(q.fog); (scene.fog as THREE.FogExp2).density = q.dens; scene.environmentIntensity = q.env; for (const l of lamps) l.intensity = l.userData.full * q.lamp; lampM.color.setRGB(11 * q.lamp + 0.3, 13 * q.lamp + 0.3, 16 * q.lamp + 0.3); beams = q.beam; hills.color.set(q.hill);
    smoke.u.uL1.value.set(...(q.l1 as unknown as [number, number, number])); smoke.u.uC1.value.set(...(q.c1 as unknown as [number, number, number])); smoke.u.uC2.value.set(...(q.c2 as unknown as [number, number, number])); smoke.u.uSky.value.set(...(q.s as unknown as [number, number, number])); plume.u.uAmb.value.set(...(q.c1.map((c, i) => 0.55 * c + 0.3 * q.c2[i] + q.s[i]) as [number, number, number]));
  };
  /** What comes out now: the flow, and the smoke worked out from the motor and the air. */
  const setExhaust = (f: { a: Level; b: Level; k: number; shift: number } | null, s: Smoke | null, p: number) => {
    plume.chamber(Math.log(p / P_AMB), prop.tFlame / 1000, motor.bore(open ? 1 : 0) / K, motor.bore(open ? 0 : 0.5) / K); if (f) plume.flow(f.a, f.b, f.k, f.shift); if (!s || !(s.total > 0)) { cover = 0; return; }
    const m = Math.max(1e-6, s.solids / Math.max(1e-6, prop.ash)), tone = 0.8 - 0.62 * Math.min(1, s.dark * 1.4); // m: the flow of gas, kg/s
    cover = 1 - Math.exp(-s.depth / 3.8); plume.u.uHaze.value = (3000 * K * s.haze) / m; plume.u.uSoot.value = (5000 * K * s.soot) / m; plume.u.uTone.value.set(tone, tone * 0.985, tone * 0.97); smoke.u.uTint.value.copy(plume.u.uTone.value);
  };
  return {
    scene, field, setDesign, setWorld, setExhaust, cut: plume.section, cutU: plume.cutU, gasU: plume.gasU, see: plume.see, profile: plume.profile, setOpen, bore: (up: boolean) => motor.bore(open ? (up ? 1 : 0) : up ? 0 : 0.5), get size() { return K; }, get exposure() { return [1.35, 1.05, 0.78][hour]; }, get adapt() { return [1, 0.55, 0.15][hour]; }, exit, smoke, reset, toWorld: (p: THREE.Vector3) => motor.group.localToWorld(p), get burst() { return burstDone; }, get power() { return power; }, get flash() { return flashK; },
    quality(q: { mirror: boolean; mirrorSize: number; steps: number; density: number; fireShadow: boolean; shadow: boolean }) {
      mirror.visible = q.mirror; mirror.getRenderTarget().setSize(q.mirrorSize, Math.round((q.mirrorSize * 9) / 16)); plume.u.uSteps.value = q.steps; density = q.density; fires[1].castShadow = q.fireShadow; lamps[0].castShadow = q.shadow;
    },
    /** Advance by dt (s of motor time) to the time t after ignition, following a computed firing. Returns true at the instant of a burst. */
    step(dt: number, t: number, f: Firing | null, Fref: number, calm: boolean, heat: Heat | null = null) {
      if (heat && !burstDone && Math.abs(t - fieldT) > 0.03) { fieldT = t; field.set(heat, Math.max(0, t)); }
      field.u.uFire.value.set(exit.x + 0.6, AXIS, 0, power);
      let hit = false; const now = f ? frameAt(f, t) : null, on = !!f && t >= 0 && !burstDone && t < f.burnTime;
      if (f?.burst && !burstDone && t >= f.burst.t) { loose = f.weakest === 'closure'; burst(); hit = true; }
      // the thrust rises over about a tenth of a second and dies away over a few tenths: eased for the eye, not computed
      const want = on && !hit ? Math.min(1.5, now!.F / Fref) * Math.min(1, t / 0.12) : 0; power += (want - power) * (1 - Math.exp(-dt * (burstDone ? 60 : want > power ? 30 : 7))); if (power < 0.001) power = 0;
      const flick = calm ? 1 : 1 + 0.1 * Math.sin(t * 61) * Math.sin(t * 37.3) + 0.06 * Math.sin(t * 143);
      if (f && t >= 0) { const over = t >= f.burnTime && !f.burst; web = frameAt(f, t).y + (over ? 1 : 0); glow = burstDone || over ? 0 : Math.min(1, power * 1.5); motor.setWeb(web, glow); if (design.ends && Math.abs(web - roomAt) > 1) { roomAt = web; plume.room(roomOf(web)); } } else web = -1;
      plume.set(power, t + 20, !f); for (const l of fires) l.intensity = 52 * l.userData.k * K ** 1.4 * prop.glow * power * flick;
      flashK *= Math.exp(-dt * 13); flash.intensity = (calm ? 160 : 620) * flashK; smoke.u.uFlash.value = (calm ? 3 : 10) * flashK;
      smoke.u.uGlow.value = power * flick; beamM.uniforms.uK.value = beams * (1 + 0.6 * Math.min(1, smoke.count() / 500));
      if (power > 0.03) {
        // smoke comes out of the far half of the jet, slower the further it has mixed with the air
        emitS += cover > 0.015 ? dt * 170 * density * Math.min(1, 0.35 + cover) : 0; while (emitS > 1) { emitS--; const x = 2.4 + rand() ** 1.1 * 5.6, w = 0.08 + 0.075 * x; smoke.add({ x: exit.x + x * K, y: AXIS + g(w * K), z: g(w * K), vx: 38 / (1 + 0.36 * x) + g(5), vy: g(2.4), vz: g(3), size: (0.20 + 0.10 * x + 0.15 * rand()) * K, grow: (1.2 + rand() * 0.8) * Math.sqrt(K), life: 6 + rand() * 6, heat: 0.3 * rand() ** 2 * Math.max(0, 1 - x / 5), alpha: (0.75 + 0.3 * rand()) * cover * Math.min(1, (x - 1.6) / 3) }); }
        if (!lit) { lit = true; for (let i = 0; i < 22 * density; i++) { const a = rand() * 6.283, v = 1 + rand() * 5; smoke.add({ x: exit.x + 0.1 + rand() * 0.5, y: AXIS, z: 0, vx: 4 + rand() * 13, vy: Math.cos(a) * v, vz: Math.sin(a) * v, size: (0.12 + rand() * 0.12) * K, grow: 1.2 + rand(), life: 3 + rand() * 4, heat: 0.4 * rand(), alpha: 0.34 }); } } // the puff of the igniter
        emitK += dt * 190 * density; while (emitK > 1) { emitK--; const v = 16 + rand() * 26; sparks.add(exit.x + 0.1 + rand() * 0.7, AXIS, 0, v, g(5), g(5), 0.25 + rand() * 1.1, 0.003 + rand() * 0.004); }
      }
      else if (f && !burstDone && t > f.burnTime && t < f.burnTime + 14) { // the hot insulation still smokes after the burn
        emitS += dt * 26 * density; while (emitS > 1) { emitS--; const k = 1 - (t - f.burnTime) / 14; smoke.add({ x: exit.x + 0.02, y: AXIS + g(0.03), z: g(0.03), vx: 0.9 * k + rand() * 0.5, vy: 0.35, vz: g(0.12), size: (0.035 + rand() * 0.02) * K, grow: 0.34, life: 2.5 + rand() * 3, heat: 0, alpha: 0.32 * k }); }
      }
      const h = Math.min(dt, 1 / 50), k = Math.max(1, Math.ceil(dt / h)); for (let i = 0; i < k; i++) stepPieces(pieces, dt / k);
      for (const c of chunks) { c.p.hot -= dt; c.m.emissiveIntensity = Math.max(0, Math.min(9, c.p.hot * 5)); if (c.p.hot > 0 && rand() < dt * 9 * density) { const q = c.p.mesh.position; smoke.add({ x: q.x, y: q.y, z: q.z, vx: g(0.5), vy: 0.8, vz: g(0.5), size: 0.07, grow: 0.42, life: 2.5 + rand() * 2, heat: 0.42, alpha: 0.34 }); } }
      smoke.step(dt, wind); sparks.step(dt);
      const armed = !!f && t < f.burnTime + 3, blink = armed && Math.sin(t * 7) > 0; beacon.intensity = blink ? 5 : 0; beaconM.color.setRGB(blink ? 9 : 0.12, blink ? 0.7 : 0.01, blink ? 0.3 : 0.01);
      return hit;
    },
    draw(cam: THREE.Camera) { smoke.draw(cam); sparks.draw(); },
  };
}
