// The test range: the stand on its concrete apron, sky, sun and floodlights in haze, and the firing itself.
import * as THREE from 'three';
import { buildMotor, domeOf, nozzlePath, outlineOf, revolve, sizeOf, wallAt, FULL, HALF, type Motor } from './geometry.ts';
import { dropView, glowing, makeField } from './views.ts';
import { makePlume } from './plume.ts';
import type { Level, Smoke } from '../lib/game/exhaust.ts';
import { makeGrit, makeSparks, makeTrails, stepPieces, type Piece } from './particles.ts';
import { makeSmoke } from './smoke.ts';
import { makeVeil } from './veil.ts';
import { makeGround } from './ground.ts';
import { metres, standParts, torn } from './stand.ts';
import { clock, dress, faces, ownMaterials, rng, type Materials } from './materials.ts';
import type { Heat } from '../lib/game/heat.ts';
import { caseRi, endInsulOf, frameAt, grainOd, propOf, P_AMB, type Firing, type MotorDesign } from '../lib/game/motor.ts';

export const AXIS = 1.25; // height of the motor above the ground, m

export function makeRange(first: MotorDesign, shared: Materials, env: THREE.Texture) {
  const field = makeField(), M = ownMaterials(shared); glowing(M.cone, field); glowing(M.graphite, field); faces(M, 0.035); field.u.uGlowK.value = 0.1; let design = first;
  const scene = new THREE.Scene(); scene.environment = env; scene.environmentIntensity = 0.1; scene.background = new THREE.Color(0x05070b); scene.fog = new THREE.FogExp2(0x0a0e15, 0.021);
  const rand = rng(9), add = <T extends THREE.Object3D>(o: T, p?: [number, number, number], shadow = true) => { if (p) o.position.set(...p); if (shadow) o.traverse((q) => { q.castShadow = q.receiveShadow = true; }); scene.add(o); return o; };
  const box = (w: number, h: number, d: number, m: THREE.Material) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const slab = (w: number, h: number, d: number) => { const b = box(w, h, d, M.concrete); metres(b.geometry); return b; }; // a concrete block, with its texture at the same scale on every face
  const rod = (r: number, l: number, m: THREE.Material) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 16), m);

  // Sky: a dim glow on the horizon and stars
  const sky = new THREE.Mesh(new THREE.SphereGeometry(180, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uView: { value: 0 }, uHour: { value: 0 }, uTile: { value: null as THREE.Texture | null } }, vertexShader: 'varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `uniform float uView, uHour; uniform sampler2D uTile; varying vec3 v; float h(vec3 p){ p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      void main(){ float y = max(v.y, 0.0); if (uView > 1.5) { gl_FragColor = vec4(0.004, 0.003, 0.010, 1.0); return; } if (uView > 0.5) { gl_FragColor = vec4(8.0 - 26.0 * sqrt(y), 0.0, 0.0, 1.0); return; } vec3 c = mix(vec3(0.020, 0.028, 0.046), vec3(0.0022, 0.0034, 0.0075), pow(y, 0.45)) + vec3(0.045, 0.026, 0.012) * exp(-y * 13.0) * (0.45 + 0.55 * v.x);
        vec3 g = floor(v * 210.0); float s = h(g); vec3 f = fract(v * 210.0) - 0.5; c += step(0.9972, s) * smoothstep(0.35, 0.0, length(f)) * smoothstep(0.06, 0.35, y) * vec3(0.75, 0.85, 1.0) * (0.25 + 0.9 * fract(s * 7919.0));
        vec3 S = normalize(vec3(-0.75, 0.13, -0.65)); float sd = max(dot(normalize(v), S), 0.0);
        vec3 dusk = mix(vec3(0.62, 0.27, 0.12), vec3(0.055, 0.085, 0.19), smoothstep(0.0, 0.36, y)) * (0.55 + 0.45 * sd) + vec3(1.4, 0.5, 0.14) * pow(sd, 14.0) * exp(-y * 5.0);
        vec3 day = mix(vec3(0.62, 0.72, 0.82), vec3(0.10, 0.24, 0.52), pow(y, 0.55));
        if (uHour > 0.0) { vec2 q = v.xz / (y + 0.16); float n = texture2D(uTile, q * vec2(0.055, 0.10)).r * 0.62 + texture2D(uTile, q * vec2(0.19, 0.33) + 0.3).r * 0.38, k = smoothstep(0.50, 0.74, n) * smoothstep(0.02, 0.22, y); dusk += k * (vec3(0.17, 0.075, 0.055) + vec3(0.55, 0.22, 0.08) * pow(sd, 4.0)); day = mix(day, vec3(0.86, 0.90, 0.95), 0.55 * k); } // thin high clouds
        c = uHour < 1.0 ? mix(c, dusk, uHour) : mix(dusk, day, uHour - 1.0); gl_FragColor = vec4(c, 1.0); }`,
  })); sky.renderOrder = 3; add(sky, undefined, false);
  const { mirror, u: land, world: landLook } = makeGround(scene); (sky.material as THREE.ShaderMaterial).uniforms.uTile = land.uTile;

  // The stand: a thrust block, a load cell, and a painted frame of beams (stand.ts)
  let open = false, hidden: string[] = [], motor: Motor = buildMotor(design, M, FULL, 128); motor.group.position.set(0, AXIS, 0); scene.add(motor.group);
  const hx = motor.headX, exit = new THREE.Vector3(motor.exitX, AXIS, 0);
  const block = slab(1.7, 2.1, 1.9); add(block, [hx - 0.42 - 0.85, 1.05, 0]);
  const plate = box(0.06, 0.9, 0.9, M.black); add(plate, [hx - 0.39, AXIS, 0]);
  const cell = rod(0.075, 0.16, new THREE.MeshStandardMaterial({ color: 0x35506b, metalness: 0.35, roughness: 0.55 })); cell.rotation.z = Math.PI / 2; add(cell, [hx - 0.27, AXIS, 0]);
  const neck = rod(0.034, 0.2, M.steel); neck.rotation.z = Math.PI / 2; add(neck, [hx - 0.1, AXIS, 0]);
  for (const y of [-0.36, 0.36]) for (const z of [-0.36, 0.36]) { const b = rod(0.024, 0.05, M.black); b.rotation.z = Math.PI / 2; add(b, [hx - 0.345, AXIS + y, z]); }
  // what depends on the size of the motor is built again for each design: slab, saddles, frame and cables
  const scorch = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.98), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { uTile: land.uTile }, vertexShader: 'varying vec2 v; void main(){ v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D uTile; varying vec2 v; void main(){ float r = length(v / vec2(2.2, 1.15)) * (0.62 + 0.76 * texture2D(uTile, v / 2.9 + 0.2).r); gl_FragColor = vec4(vec3(0.008), 0.86 * smoothstep(1.05, 0.15, r)); }' })); scorch.rotation.x = -Math.PI / 2; scorch.visible = false; scene.add(scorch); // the mark that a burst leaves on the slab
  const stand = new THREE.Group(), frameM = M.paint.clone(), zinc = new THREE.MeshStandardMaterial({ color: 0x8f979d, metalness: 0.9, roughness: 0.48 }); scene.add(stand);
  const standFor = (d: MotorDesign, x0: number, exitX: number) => {
    dropView(stand); stand.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); stand.clear(); const put = (o: THREE.Mesh, p: [number, number, number]) => { o.position.set(...p); o.castShadow = o.receiveShadow = true; stand.add(o); };
    const R = d.caseOd / 2000, right = Math.max(2.4, exitX + 1.7); put(slab(right + 2.2, 0.22, 2.0), [(right - 2.2) / 2, 0.11, 0]);
    for (const [k, g] of Object.entries(standParts(AXIS, 0.22, hx - 0.42, x0, d.grainLength / 2000, R, open))) put(new THREE.Mesh(g, k === 'paint' ? frameM : k === 'steel' ? zinc : M.black), [0, 0, 0]);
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
  let K = 1, flameL = 2.8, prop = propOf(first); // K: size of the exhaust against that of the sample motor
  const plume = makePlume(design.exitD / 2000);
  plume.mesh.position.copy(exit); scene.add(plume.mesh, plume.cut);
  const fires = [[0.35, 1], [1.7, 1.5], [3.7, 1]].map(([x, k]) => { const l = new THREE.PointLight(0xff9c4c, 0, 0, 2); l.position.copy(exit).add(new THREE.Vector3(x, 0.05, 0)); l.userData.k = k; scene.add(l); return l; });
  fires[1].shadow.mapSize.set(1024, 1024); fires[1].shadow.bias = -0.004; fires[1].shadow.normalBias = 0.03; fires[1].shadow.camera.near = 0.15; fires[1].shadow.camera.far = 22;
  const flash = new THREE.PointLight(0xffb070, 0, 0, 2); flash.position.set(0, AXIS + 0.2, 0.3); scene.add(flash);
  const veil = makeVeil(), smoke = makeSmoke(1800, veil.deep), sparks = makeSparks(1200), grit = makeGrit(110), trails = makeTrails(24, smoke.u); scene.add(veil.mesh, veil.shade, smoke.mesh, sparks.mesh, grit.mesh, trails.mesh); // veil: the smoke of the burn; smoke: puffs that are small or on fire
  const blaze = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { uK: { value: 0 }, uSize: { value: 1 } }, vertexShader: 'uniform float uSize; varying vec2 v; void main(){ v = position.xy; vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); c.xy += v * uSize; gl_Position = projectionMatrix * c; }', fragmentShader: 'uniform float uK; varying vec2 v; void main(){ float r = dot(v, v), a = max(0.0, 1.0 - r); gl_FragColor = vec4(vec3(1.0, 0.86, 0.62) * uK * a * a * exp(-r * 6.0), 1.0); }' })); blaze.visible = false; blaze.renderOrder = 7; scene.add(blaze); // the white flash of a burst, as the lens sees it: over everything
  smoke.u.uFrom.value.copy(exit);
  smoke.u.uFlashAt.value.copy(flash.position); for (const k of ['uL1', 'uC1', 'uC2', 'uSky', 'uFrom', 'uGlow', 'uFlash', 'uFlashAt', 'uAir'] as const) (veil.u as Record<string, unknown>)[k] = smoke.u[k]; // both kinds of smoke stand in the same light
  /** How a camera is set at night, at dusk and by day. By day the sun is stronger than the jet: the flame is white, but it lights only the ground close by. */
  const SEEN = [ // expo, adapt: exposure, and how much it closes for the flame; gain, spark: how bright flame and sparks are; light, smoke: what the flame throws on the ground and on the smoke; lit: how bright the smoke is beside the concrete; shade: its shadow; shutter: s
    { expo: 1.35, adapt: 1, gain: 20, light: 1, smoke: 1, lit: 1, shade: 0.2, shutter: 1 / 60, spark: 0.8, vignette: 0.75, bloom: { threshold: 1.2, strength: 0.2, radius: 0.6 } },
    { expo: 1.05, adapt: 0.5, gain: 28, light: 0.5, smoke: 0.5, lit: 1, shade: 0.3, shutter: 1 / 80, spark: 0.9, vignette: 0.6, bloom: { threshold: 2.2, strength: 0.13, radius: 0.45 } },
    { expo: 0.78, adapt: 0.03, gain: 40, light: 0.1, smoke: 0.12, lit: 1, shade: 0.55, shutter: 1 / 200, spark: 1.2, vignette: 0.35, bloom: { threshold: 5, strength: 0.07, radius: 0.2 } },
  ];

  const JUDGED = [1.35, 1.05, 0.78], air = () => JUDGED[hour] / SEEN[hour].expo; // all that is drawn here (flame, smoke, sparks) was matched at these exposures. Set `expo` to what the place needs, and it follows
  const wind = new THREE.Vector3(0.9, 0, -0.35); let density = 1, lit = false, emitS = 0, emitK = 0, flashK = 0, power = 0, burstDone = false, fieldT = -1, chunks: { p: Piece; m: THREE.MeshStandardMaterial }[] = [], pieces: Piece[] = [];
  let thick = 0, emitV = 0, emitD = 0, seat = 0; // thick: optical depth across the jet, from the motor (exhaust.ts)
  let fragMat = M.case.clone(), loose = false; // loose: only the aft end left
  const g = (s: number) => (rand() + rand() + rand() - 1.5) * s; // near-normal scatter

  const burst = () => {
    dropView(motor.group); burstDone = true; flashK = 1; veil.stand(exit, K, wind, 9);
    for (const k of ['case', 'insulation', 'charge', 'closure', 'throat', 'cone', 'seal', 'bolts'] as const) if (!loose || !['case', 'insulation', 'charge'].includes(k)) { motor.parts[k].visible = false; hidden.push(k); }
    const s = sizeOf(design), mid = motor.group.position.x, r = caseRi(design), L = design.grainLength / 2, nx = loose ? 0 : 5, nt = 7; fragMat.dispose(); fragMat = M.case.clone(); fragMat.side = THREE.DoubleSide; (fragMat as THREE.MeshPhysicalMaterial).anisotropy = 0; fragMat.color.multiplyScalar(0.55); fragMat.roughness = 0.8; land.uJet.value.z = loose ? 0.35 : 1; scorch.position.set(mid + (loose ? L / 1000 : 0), 0.2215, 0); scorch.visible = true; // blackened
    if (!loose) for (const [i, c] of motor.parts.case.children.entries()) { // the front end stays in its cradle, torn open
      const o = c as THREE.Mesh, x = domeOf(design).x / 1000; if (o.material !== M.case && o.material !== M.closure) continue; o.geometry.computeBoundingBox(); if (i && o.geometry.boundingBox!.max.x > x) continue;
      const m = new THREE.Mesh(i ? o.geometry.clone() : torn(o.geometry, x, design.grainLength / 1000, design.caseOd / 2000, rand), fragMat); m.castShadow = m.receiveShadow = true; m.userData.hot = 65; m.position.copy(motor.group.position); scene.add(m); pieces.push({ mesh: m, v: new THREE.Vector3(), w: new THREE.Vector3(), r: 0, hot: 0, rest: true });
    }
    for (let i = 1; i < nx; i++) for (let j = 0; j < nt; j++) { // plates of the case: some land near the stand, where one can look at them
      const x0 = -L + (2 * L * i) / nx, w = (2 * L) / nx, a0 = ((j + 0.4 * (i % 2)) / nt) * 2 * Math.PI, a1 = a0 + (2 * Math.PI) / nt, am = (a0 + a1) / 2, cx = x0 + w / 2, sk = g(26 * s), sj = g(20 * s);
      const outline: [number, number][] = [[-w / 2 + sk, r], [w / 2 - sj, r], [w / 2 - sj, r + design.wall], [-w / 2 + sk, r + design.wall]];
      const geo = revolve(outline, { from: a0, to: a1 }, 60), c = new THREE.Vector3(0, r * 0.9 * Math.cos(am), r * 0.9 * Math.sin(am)).multiplyScalar(0.001); geo.translate(0, -c.y, -c.z);
      const m = new THREE.Mesh(geo, fragMat); m.castShadow = true; m.userData.hot = 65; m.position.set(mid + cx / 1000, AXIS + c.y, c.z); scene.add(m);
      const v = 5 + 38 * rand() ** 1.7; pieces.push({ mesh: m, v: new THREE.Vector3(g(9), Math.cos(am) * v + 5, Math.sin(am) * v), w: new THREE.Vector3(g(40), g(60), g(60)), r: 0.02, hot: 0, rest: false });
    }
    const tail = new THREE.Group(); for (const k of ['closure', 'throat', 'cone'] as const) for (const c of motor.parts[k].children) { const m = (c as THREE.Mesh).clone(); m.position.x = -motor.exitX + 0.12; tail.add(m); }
    tail.position.set(exit.x - 0.12, AXIS, 0); scene.add(tail); pieces.push({ mesh: tail, v: new THREE.Vector3(33, 7, 2.2), w: new THREE.Vector3(3, 5, -13), r: 0.1, hot: 0, rest: false });
    for (let i = 0; i < (loose ? 9 : 26); i++) { // burning pieces of the charge
      const geo = new THREE.IcosahedronGeometry((0.018 + rand() * 0.035) * Math.max(0.6, s), 1), pos = geo.attributes.position, seed = rand() * 9; for (let q = 0; q < pos.count; q++) { const k = 0.75 + 0.4 * Math.abs(Math.sin(pos.getX(q) * 170 + pos.getY(q) * 130 + pos.getZ(q) * 90 + seed)); pos.setXYZ(q, pos.getX(q) * k * 1.5, pos.getY(q) * k, pos.getZ(q) * k); } geo.computeVertexNormals();
      const m = M.burning.clone(); m.emissiveIntensity = 9; const mesh = Object.assign(new THREE.Mesh(geo, m), { userData: { chunk: true } }), a = rand() * 2 * Math.PI, v = 5 + rand() * 13; mesh.position.set(loose ? mid + L / 1000 + 0.1 : mid + g(L / 1000), AXIS + 0.07 * s * Math.cos(a), 0.07 * s * Math.sin(a)); scene.add(mesh);
      const p: Piece = { mesh, v: new THREE.Vector3(g(9) + (loose ? 16 : 2), Math.abs(Math.cos(a)) * v * 0.9 + 1.5, Math.sin(a) * v), w: new THREE.Vector3(g(30), g(30), g(30)), r: 0.02, hot: 3 + rand() * 5, rest: false }; pieces.push(p); chunks.push({ p, m });
    }
    blaze.position.copy(flash.position); for (let i = 0; i < 90 * density; i++) { const a = rand() * 2 * Math.PI, v = 1.5 + rand() ** 1.5 * 8, dark = 0.09 + 0.12 * rand(); smoke.add({ x: loose ? mid + L / 1000 + rand() * 0.4 : mid + g(L / 750), y: AXIS + Math.cos(a) * 0.1 * s, z: Math.sin(a) * 0.1 * s, vx: g(8) + (loose ? 14 : 2), vy: Math.cos(a) * v * 0.8 + 1.5, vz: Math.sin(a) * v, size: (0.20 + rand() ** 2 * 0.34) * Math.max(0.6, s), grow: (0.8 + 0.5 * rand()) * Math.max(0.6, s), life: 0.9 + rand() ** 2 * 2, heat: 0.7 + rand() ** 1.5 * 1.3, alpha: 0.78, tone: [dark * 1.08, dark, dark * 0.93] }); }
    for (let i = 0; i < 44; i++) { const a = rand() * 2 * Math.PI, v = 0.5 + rand() ** 2 * 9; veil.add({ x: (loose ? mid + L / 1000 : mid) + g(L / 600), y: AXIS + 0.3 * Math.cos(a), z: 0.3 * Math.sin(a), vx: g(9) + (loose ? 9 : 1), vy: Math.cos(a) * v * 0.6 + 1 + 3 * rand(), vz: Math.sin(a) * v, r: (0.25 + 0.4 * rand()) * Math.max(0.6, s), grow: (0.7 + 0.8 * rand()) * Math.max(0.6, s), m: (0.8 + 4.5 * rand() ** 2) * s * s, life: 8 + rand() * 7, soot: 0.55 + 0.4 * rand(), rise: 0.55 }); } // what stays in the air after the fire
    for (let i = 0; i < 520 * density; i++) { const a = rand() * 2 * Math.PI, v = 8 + rand() * 38; sparks.add(mid + (loose ? L / 1000 : g(L / 750)), AXIS, 0, g(18) + (loose ? 14 : 0), Math.cos(a) * v * 0.8 + 4, Math.sin(a) * v, 0.5 + rand() * 1.8, 0.002 + rand() * 0.004); }
    for (const [i, p] of pieces.filter((q) => !q.rest).entries()) if (i % 2 === 0) trails.follow(p.mesh.position, 0.7 + rand() * 1.2);
  };

  const reset = () => {
    land.uJet.value.z = 0; scorch.visible = false;
    smoke.clear(); sparks.clear(); veil.clear(); grit.clear(); trails.clear(); blaze.visible = false; veil.stand(exit, K, wind); for (const p of pieces) { dropView(p.mesh); scene.remove(p.mesh); p.mesh.traverse((o) => { if (p.mesh.type !== 'Group') (o as THREE.Mesh).geometry?.dispose(); }); } for (const c of chunks) c.m.dispose();
    pieces = []; chunks = []; burstDone = false; flashK = power = emitS = emitK = emitV = emitD = 0; lit = false; fieldT = -1; hidden = []; for (const p of Object.values(motor.parts)) p.visible = true; motor.setWeb(0, 0); field.set(null, 0);
  };

  /** Make the drawn motor again: whole, or only its far half so that the inside shows. */
  const mount = () => { dropView(motor.group); scene.remove(motor.group); motor.dispose(); motor = buildMotor(design, M, open ? HALF : FULL, 128); motor.group.position.set(hx - motor.headX, AXIS, 0); scene.add(motor.group); };
  const setOpen = (v: boolean) => { if (v === open) return; open = v; mount(); standFor(design, motor.group.position.x, exit.x); for (const k of hidden) motor.parts[k as 'case'].visible = false; if (web >= 0) motor.setWeb(web, burstDone ? 0 : glow); };
  let web = -1, glow = 0, roomAt = 0; const roomOf = (y: number): [number, number][] => outlineOf(design, y).map(([x, r]) => [(x - nozzlePath(design).exitX) / 1000 / K, r < 0 ? -1 : r / 1000 / K]);
  /** Put another motor on the stand. Its head stays on the load cell. */
  const setDesign = (d: MotorDesign) => {
    reset(); if (d !== design) { design = d; dress(M, d); mount(); } web = -1;
    const { path, exitX } = nozzlePath(d); field.shape(grainOd(d) / 2, d.caseOd / 2, caseRi(d) - endInsulOf(d), domeOf(d).x, path[0][0], exitX, domeOf(d).depth, (x) => wallAt(path, x));
    exit.set(motor.group.position.x + motor.exitX, AXIS, 0); plume.mesh.position.copy(exit); plume.cut.position.copy(exit); prop = propOf(d); K = Math.min(3.2, Math.max(0.4, d.exitD / 121.4)); plume.mesh.scale.setScalar(K); plume.cut.scale.setScalar(K); roomAt = 0; plume.size(d.exitD / 2000 / K, roomOf(0)); plume.u.uFlame.value = prop.glow; plume.u.uAsh.value = 900 * prop.ash * K; plume.u.uClean.value = Math.max(0, 1 - prop.ash / 0.12); plume.u.uHot.value = 2500 + 0.45 * (prop.tFlame - 3100); plume.u.uReach.value = 51 * prop.glow ** 0.3; const clean = plume.u.uClean.value; plume.u.uThin.value = 6 + 9 * clean; plume.u.uTint.value.set(...((prop as { flame?: readonly [number, number, number] }).flame ?? [1, 1 - 0.03 * clean, 1 - 0.16 * clean])); /* a propellant may name the colour of its flame; without one, bare gas burns a little yellower than bright oxide */ flash.position.set(motor.group.position.x, AXIS + 0.2, 0.3); smoke.u.uFlashAt.value.copy(flash.position); standFor(d, motor.group.position.x, exit.x); smoke.u.uFrom.value.copy(exit); land.uJet.value.set(exit.x, motor.group.position.x, 0, K);
    fires.forEach((l, i) => l.position.copy(exit).add(new THREE.Vector3([0.35, 1.7, 3.7][i] * K, 0.05, 0)));
  };
  dress(M, first); setDesign(first);
  // time of day: sky, sun, haze, floodlights and the light on the smoke
  let hour = 0, beams = 1;
  const HOURS = [
    { sun: 0, c: 0xffffff, p: [-20, 14, -12], dome: 0, sky: 0xffffff, fog: 0x0a0e15, dens: 0.021, env: 0.16, lamp: 1, beam: 1, l1: [-0.55, 0.6, -0.55], c1: [0.24, 0.28, 0.35], c2: [0.10, 0.12, 0.15], s: [0.024, 0.029, 0.041], hill: [0x030507, 0x05080c, 0x080c13, 0x0c121b], damp: 1 },
    { sun: 1.9, c: 0xffa468, p: [-24, 5.5, -19], dome: 0.42, sky: 0x8fa3d6, fog: 0x4a3a3c, dens: 0.012, env: 0.2, lamp: 0.55, beam: 0.35, l1: [-0.75, 0.2, -0.6], c1: [0.92, 0.46, 0.22], c2: [0.12, 0.15, 0.25], s: [0.075, 0.085, 0.145], hill: [0x0d0c10, 0x17151d, 0x2a222b, 0x43313a], damp: 0.85 },
    { sun: 3.6, c: 0xfff3e0, p: [-13, 24, 15], dome: 1.5, sky: 0xbcd4f5, fog: 0xa9b8c6, dens: 0.0075, env: 0.5, lamp: 0, beam: 0, l1: [-0.42, 0.78, 0.48], c1: [0.72, 0.69, 0.63], c2: [0.14, 0.17, 0.23], s: [0.24, 0.285, 0.36], hill: [0x3a4437, 0x5a685e, 0x7c8d95, 0x9db0bf], damp: 0.3 },
  ] as const;
  const setWorld = (w: { hour: number; wind: number }) => {
    hour = w.hour; wind.set(w.wind * 0.93, 0, -w.wind * 0.37); const q = HOURS[hour];
    (sky.material as THREE.ShaderMaterial).uniforms.uHour.value = hour; sun.intensity = q.sun; sun.color.set(q.c); sun.position.set(...(q.p as unknown as [number, number, number])); sun.castShadow = hour > 0; dome.intensity = q.dome; dome.color.set(q.sky);
    (scene.fog as THREE.FogExp2).color.set(q.fog); (scene.fog as THREE.FogExp2).density = q.dens; scene.environmentIntensity = q.env; for (const l of lamps) l.intensity = l.userData.full * q.lamp; lampM.color.setRGB(11 * q.lamp + 0.3, 13 * q.lamp + 0.3, 16 * q.lamp + 0.3); beams = q.beam; landLook(q.hill, q.damp);
    smoke.u.uL1.value.set(...(q.l1 as unknown as [number, number, number])); smoke.u.uC1.value.set(...(q.c1 as unknown as [number, number, number])); smoke.u.uC2.value.set(...(q.c2 as unknown as [number, number, number])); smoke.u.uSky.value.set(...(q.s as unknown as [number, number, number])); plume.u.uAmb.value.set(...(q.c1.map((c, i) => 0.55 * c + 0.3 * q.c2[i] + q.s[i]) as [number, number, number]));
  };
  /** What comes out now: the flow, and the smoke worked out from the motor and the air. */
  const setExhaust = (f: { a: Level; b: Level; k: number; shift: number } | null, s: Smoke | null, p: number) => {
    plume.chamber(Math.log(p / P_AMB), prop.tFlame / 1000, motor.bore(open ? 1 : 0) / K, motor.bore(open ? 0 : 0.5) / K); if (f) plume.flow(f.a, f.b, f.k, f.shift); if (!s || !(s.total > 0)) { thick = 0; return; }
    const m = Math.max(1e-6, s.solids / Math.max(1e-6, prop.ash)), tone = 0.8 - 0.62 * Math.min(1, s.dark * 1.4); // m: the flow of gas, kg/s
    thick = s.depth; veil.u.uCoarse.value = Math.min(1, s.depth / 5); plume.u.uVeil.value = (4.5 * Math.min(8, s.depth)) / K; plume.u.uHaze.value = (3000 * K * s.haze) / m; plume.u.uSoot.value = (5000 * K * s.soot) / m; plume.u.uTone.value.set(tone, tone * 0.985, tone * 0.97); smoke.tint.copy(plume.u.uTone.value); veil.u.uTone.value.copy(plume.u.uTone.value);
  };
  return {
    scene, field, setDesign, setWorld, setExhaust, cut: plume.section, cutU: plume.cutU, gasU: plume.gasU, see: plume.see, profile: plume.profile, setOpen, bore: (up: boolean) => motor.bore(open ? (up ? 1 : 0) : up ? 0 : 0.5), get size() { return K; }, get exposure() { return SEEN[hour].expo; }, get adapt() { return SEEN[hour].adapt; }, get lens() { const l = SEEN[hour]; return { vignette: l.vignette, bloom: { ...l.bloom, threshold: l.bloom.threshold * air() } }; }, /** Length of the flame, m. */ get reach() { return flameL; }, exit, smoke: { ...smoke, bake(r: THREE.WebGLRenderer, px: number) { smoke.bake(r, px); veil.warm(r); } }, reset, toWorld: (p: THREE.Vector3) => motor.group.localToWorld(p), get burst() { return burstDone; }, get power() { return power; }, get flash() { return flashK; },
    quality(q: { mirror: boolean; mirrorSize: number; steps: number; density: number; fireShadow: boolean; shadow: boolean }) {
      mirror.visible = q.mirror; mirror.getRenderTarget().setSize(q.mirrorSize, Math.round((q.mirrorSize * 9) / 16)); plume.u.uSteps.value = Math.round(q.steps * 0.85); /* the steps are closer together where the flame is, so fewer do */ density = q.density; veil.quality(q.steps > 60 ? 3 : q.steps > 36 ? 2 : q.steps > 20 ? 1 : 0); fires[1].castShadow = q.fireShadow; lamps[0].castShadow = q.shadow;
    },
    /** Advance by dt (s of motor time) to the time t after ignition, following a computed firing. Returns true at the instant of a burst. */
    step(dt: number, t: number, f: Firing | null, Fref: number, calm: boolean, heat: Heat | null = null) {
      if (heat && !burstDone && Math.abs(t - fieldT) > 0.03) { fieldT = t; field.set(heat, Math.max(0, t)); }
      clock.value = (clock.value + dt) % 600; field.u.uFire.value.set(exit.x + 0.6, AXIS, 0, power);
      let hit = false; const now = f ? frameAt(f, t) : null, on = !!f && t >= 0 && !burstDone && t < f.burnTime;
      if (f?.burst && !burstDone && t >= f.burst.t) { loose = f.weakest === 'closure'; burst(); hit = true; }
      // the thrust rises over about a tenth of a second and dies away over a few tenths: eased for the eye, not computed
      const want = on && !hit ? Math.min(1.5, now!.F / Fref) * Math.min(1, t / 0.12) : 0; power += (want - power) * (1 - Math.exp(-dt * (burstDone ? 60 : want > power ? 30 : 7))); if (power < 0.001) power = 0;
      const flick = calm ? 1 : 1 + 0.1 * Math.sin(t * 61) * Math.sin(t * 37.3) + 0.06 * Math.sin(t * 143);
      if (f && t >= 0) { const over = t >= f.burnTime && !f.burst; web = frameAt(f, t).y + (over ? 1 : 0); glow = burstDone || over ? 0 : Math.min(1, power * 1.5) * 0.6; motor.setWeb(web, glow); if (design.ends && Math.abs(web - roomAt) > 1) { roomAt = web; plume.room(roomOf(web)); } } else web = -1;
      // a weak chamber gives a short, cooler flame that flutters: the end of the burn, or a motor that hardly burns
      const see = SEEN[hour], weak = t < 0.4 ? 0 : now && t < f!.burnTime ? Math.min(1, Math.max(0, (1.6 - now.p) / 1.2)) : 1, U = plume.u;
      U.uCool.value = weak * 0.8; U.uRag.value = 1 + 1.1 * weak; U.uGrow.value = Math.max(0.1, power) ** 0.4 * (calm ? 1 : 1 + 0.03 * Math.sin(t * 53) + 0.22 * weak * Math.sin(t * 47) * Math.sin(t * 29.3)); U.uGain.value = see.gain; U.uAir.value = air(); smoke.u.uAir.value = air() * see.lit; flameL = (U.uReach.value * U.uGrow.value * design.exitD) / 2000; veil.u.uReach.value = Math.max(0.4, flameL); veil.shadeU.uK.value = see.shade; sparks.u.uGain.value = see.spark * air();
      plume.set(power, t + 20, !f); for (const l of fires) l.intensity = 30 * l.userData.k * K ** 1.2 * prop.glow * power * flick * see.light;
      flashK *= Math.exp(-dt * 16); flash.intensity = (calm ? 160 : 420) * flashK; smoke.u.uFlash.value = (calm ? 3 : 6) * flashK;
      blaze.visible = flashK > 0.01; (blaze.material as THREE.ShaderMaterial).uniforms.uK.value = (calm ? 7 : 34) * flashK * air(); (blaze.material as THREE.ShaderMaterial).uniforms.uSize.value = sizeOf(design) * (3.6 - 0.8 * flashK); smoke.u.uGlow.value = power * flick * see.smoke; beamM.uniforms.uK.value = beams * (1 + 0.6 * Math.min(1, veil.count() / 300));
      if (power > 0.03) {
        // where the flame ends, what is left of it is smoke. It is thin while it is fast, and gathers further down the range
        emitV += thick > 0.02 ? dt * 56 : 0; while (emitV > 1) { emitV--; const x = Math.max(0.5, flameL / K) * (0.64 + 1.6 * (seat = (seat + 0.618034) % 1)), w = 0.06 + 0.055 * x; veil.add({ x: exit.x + x * K, y: AXIS + g(w * K), z: g(w * K), vx: 34 / (1 + 0.26 * x) + g(5), vy: g(1.8) - 0.5, vz: g(2.2), r: (0.12 + 0.085 * x + 0.12 * rand()) * K, grow: (0.7 + 0.8 * rand()) * Math.sqrt(K), m: (0.42 * thick ** 0.65 * K * Math.min(1, power * 1.6)) * (0.5 + rand()), life: 7 + rand() * 9, soot: 0 }); }
        if (!lit) { lit = true; veil.stand(exit, K, wind); // the puff of the igniter, and what the first blow of the jet lifts from the ground
          for (let i = 0; i < 26; i++) { const a = rand() * 6.283, v = rand() * 3; veil.add({ x: exit.x + (0.2 + rand() * 0.8) * K, y: AXIS, z: 0, vx: 3 + 26 * rand() ** 1.5, vy: Math.cos(a) * v, vz: Math.sin(a) * v, r: (0.14 + rand() * 0.14) * K, grow: 1.1 + rand(), m: (0.06 + 0.16 * rand()) * K, life: 2 + rand() * 3, soot: 0.12 * rand() }); }
          for (let i = 0; i < 100 * Math.min(1, density); i++) { const x = exit.x + (0.8 + 4.6 * rand()) * K, s = 0.003 + 0.010 * rand() ** 2; grit.add(x, x < Math.max(2.4, exit.x + 1.7) + 2.1 ? 0.225 : 0.006, g(0.55) * K, 1.5 + rand() * 9, 0.5 + 4.2 * rand() ** 2, g(2.4), s); } }
        if (t < 0.7) { emitD += dt * 90; while (emitD > 1) { emitD--; veil.add({ x: exit.x + (1.2 + 4.6 * rand()) * K, y: 0.25, z: g(0.5) * K, vx: 3 + rand() * 9, vy: 0.4 + rand() * 1.1, vz: g(3.6), r: (0.16 + 0.16 * rand()) * K, grow: 0.9 + 0.7 * rand(), m: 0.42 * K * (1 - t / 0.8), life: 2 + rand() * 3, soot: 0.5, rise: 0 }); } }
        // sparks: few from a clean propellant, more from a smoky one. They leave the edge of the flame slowly, fall, and bounce on the concrete
        emitK += dt * (14 + 520 * prop.ash) * density * Math.min(1, power * 2); while (emitK > 1) { emitK--; const x = flameL * (0.06 + 0.85 * rand()), a = rand() * 6.283, w = (0.05 + 0.06 * Math.min(1, x / flameL + 0.3)) * K, v = 0.6 + 2.6 * rand() ** 2; sparks.add(exit.x + x, AXIS + w * Math.cos(a), w * Math.sin(a), 2 + 9 * rand() ** 2, v * Math.cos(a), v * Math.sin(a), 0.25 + 1.3 * rand() ** 2, 0.0012 + 0.0022 * rand() ** 2); }
      }
      else if (f && !burstDone && t > 1 && t < f.burnTime + 14) { // the hot insulation still smokes after the burn
        const k = Math.min(1, 1 - (t - f.burnTime) / 14); emitS += dt * 34 * density; while (emitS > 1) { emitS--; smoke.add({ x: exit.x + 0.02, y: AXIS + 0.02 + g(0.03) * K, z: g(0.03) * K, vx: 0.7 * k + rand() * 0.4, vy: 0.5, vz: g(0.16), size: (0.03 + rand() * 0.02) * K, grow: 0.26, life: 1.1 + rand() * 1.5, heat: 0, alpha: 0.15 * k, calm: 0.35 }); }
        emitV += dt * 7; while (emitV > 1) { emitV--; veil.add({ x: exit.x + 0.35 + 0.3 * rand(), y: AXIS + 0.5 + 0.3 * rand(), z: g(0.2), vx: 0.6 * k, vy: 0.5, vz: g(0.3), r: 0.25, grow: 0.5, m: 0.05 * k * K, life: 4 + 4 * rand(), soot: 0, rise: 0.4 }); }
      }
      const h = Math.min(dt, 1 / 50), k = Math.max(1, Math.ceil(dt / h)); for (let i = 0; i < k; i++) stepPieces(pieces, dt / k);
      for (const c of chunks) { c.p.hot -= dt; c.m.emissiveIntensity = Math.max(0, Math.min(hour > 1 ? 2.5 : 9, c.p.hot * 5) * air()); if (c.p.hot > 0 && c.p.rest && rand() < dt * 9 * density) { const q = c.p.mesh.position; smoke.add({ x: q.x, y: q.y, z: q.z, vx: g(0.5), vy: 0.8, vz: g(0.5), size: 0.04, grow: 0.34, life: 1.2 + rand() * 1.4, heat: 0.34, alpha: 0.18, tone: [0.3, 0.29, 0.28] }); } }
      smoke.step(dt, wind); veil.step(dt, wind); sparks.step(dt); grit.step(dt); trails.step(dt, wind);
      const armed = !!f && t < f.burnTime + 3, blink = armed && Math.sin(t * 7) > 0; beacon.intensity = blink ? 5 : 0; beaconM.color.setRGB(blink ? 9 : 0.12, blink ? 0.7 : 0.01, blink ? 0.3 : 0.01);
      return hit;
    },
    draw(cam: THREE.Camera, tall = 540) { veil.draw(cam); smoke.draw(cam); sparks.u.uTall.value = tall; sparks.draw(SEEN[hour].shutter); },
  };
}
