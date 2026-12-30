// The test range: the stand under its shelter, sky, sun and floodlights, the wood round it, and the firing itself.
import * as THREE from 'three';
import { buildMotor, domeOf, nozzlePath, outlineOf, revolve, sizeOf, FULL, HALF, type Motor } from './geometry.ts';
import { dropView, makeEmber, makeField, radiating } from './views.ts';
import { crowdOf, makePlume } from './plume.ts';
import { BAND, flameOf, heatFlow, jetOf, jobsFor, liftFirst, reachBetween, sketch, smokeOf, type Level, type Smoke } from '../lib/game/exhaust.ts';
import { makeGrit, makeSparks, makeTrails, stepPieces, type Piece } from './particles.ts';
import { makeSmoke, type Puff } from './smoke.ts';
import { BANK, makeVeil, type Parcel } from './veil.ts';
import { lampsIn } from './air.ts';
import { makeFire } from './firelight.ts';
import { makeRain } from './rain.ts';
import { makeBounce, rangeBodies, rangeFloor } from './bounce.ts';
import { TALL } from './wetlook.ts';
import { CONCRETE, gridOver, wetter, type Light } from '../lib/game/bounce.ts';
import { hazeOf } from '../lib/game/scatter.ts';
import { hueOf, wander } from '../lib/game/flamelamp.ts';
import { ballOf, lumpsOf, smoulders, wreckOf } from '../lib/game/fireball.ts';
import { solidsOf } from '../lib/game/around.ts';
import { DAY_GRADE, GRADED, SEEN, air as airAt, flameLight, held as keptAt } from '../lib/game/seen.ts';
import { makeGround } from './ground.ts';
import { makeTrace, sooty } from './leftover.ts';
import { makeSky } from './sky.ts';
import { woodSteps } from './wood.ts';
import { FAR, makePlace } from './place.ts';
import { benchParts, makeSite, plateOf } from './site.ts';
import { addressed, onAddress, sheetMap } from './stencil.ts';
import { makeFigure } from './figure.ts';
import { makePeople } from './people.ts';
import { HOME, sameSite, siteFor, type Site } from '../lib/game/site.ts';
import { overall } from '../lib/game/outline.ts';
import { metres, tinted } from './kit.ts';
import { standParts, standSize, torn, trunkLine } from './stand.ts';
import { clock, dress, faces, lump, ownMaterials, rng, type Materials } from './materials.ts';
import type { Heat } from '../lib/game/heat.ts';
import { isLoose } from '../lib/game/free.ts';
import { holdersOf, waysOf } from '../lib/game/grid.ts';
import { oneOf, type Pt } from '../lib/game/nozzlepath.ts';
import { caseRi, endInsulOf, frameAt, grainOd, liningOd, propOf, thrustOf, P_AMB, type Firing, type Frame, type MotorDesign } from '../lib/game/motor.ts';
import { boardReady, paintBoard, type Maker } from './livery.ts';

// A lamp, a flash or a flame that is out, or that is in shadow at this point, is worth no sum. The picture is the same, and the range is never without lights that are out
// (THIN: a sheet without a back of its own. Where light only grazes the top of a wave, the shadow map just misses the sheet, and the dark side would show a bright thread on every wave)
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replaceAll('RE_Direct( directLight,', '\n#ifdef THIN\ndirectLight.color *= smoothstep( 0.0, THIN, dot( geometryNormal, directLight.direction ) );\n#endif\nif ( directLight.color.r + directLight.color.g + directLight.color.b > 0.0 ) RE_Direct( directLight,');

/** Builds the range in steps (steps.ts). `weak`: a computer without a graphics card of its own, which gets a coarser sky. */
export function* rangeSteps(first: MotorDesign, shared: Materials, renderer: THREE.WebGLRenderer, weak = false) {
  const field = makeField(), M = ownMaterials(shared); radiating(M, field); faces(M, 0.035); let design = first;
  const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0x0a0e15, 0.021); const bounce = makeBounce(scene, gridOver(-12, 26, 0.4, 5.2, -15, 13, 2, 1.2)); /* as far as things stand: the small rocket in the far grass is at z −13.3 */ let backL = 0, wet = -1, dampNow = 0; // light that the ground and the walls throw back (bounce.ts), from Medium up. backL: the length of the flame that its share was worked out for, m. wet: how wet things are from the rain, 0 to 1 (unknown before the first weather). dampNow: how damp the ground is at this hour without it
  const rand = rng(9), add = <T extends THREE.Object3D>(o: T, p?: [number, number, number], shadow = true) => { if (p) o.position.set(...p); if (shadow) o.traverse((q) => { q.castShadow = q.receiveShadow = true; }); scene.add(o); return o; };
  const box = (w: number, h: number, d: number, m: THREE.Material) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m), cast = M.concrete.clone(); cast.color.set(0xd2ccbe);
  const longOf = (d: MotorDesign) => overall(d).length / 1000 + 0.034; let site = siteFor(first.caseOd, longOf(first)), AXIS = site.axis, hx = site.head; // height of the motor above the ground and the place of its head, m: they go with its size (lib/game/site.ts)
  const slab = (w: number, h: number, d: number) => { const b = box(w, h, d, cast); metres(b.geometry); return b; }; // a concrete block, with its texture at the same scale on every face
  const rod = (r: number, l: number, m: THREE.Material) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 16), m);

  // Land, sky and wood
  const { mirror, streak, u: land, world: landLook, far, foot, quality: fineGround } = makeGround(scene); yield; const sky = makeSky(renderer, land.uTile, weak); yield; const wood = yield* woodSteps(land.uTile); yield; const place = makePlace(scene, M); yield; add(sky.mesh, undefined, false); wood.tufts(place.grass, place.shrubs); scene.add(wood.group); far(FAR);
  const trace = makeTrace(scene, land); for (const m of [M.cone, M.closure]) sooty(m, trace.smut); // what the firings leave behind
  land.uPorch = place.porch; let people: ReturnType<typeof makePeople> | null = null;
  { const seen = mirror.onBeforeRender, at = new THREE.Matrix4(), film = new THREE.Matrix4(), GLARE = 16; let kept = 0; // GLARE: the glass of a floodlight is drawn far darker than its light is (so that it does not burn out the picture); for the wet ground it is brighter by this, so that it draws its streak. Still much less than the lamp's true brightness (some 6000): a game value
    mirror.onBeforeRender = (...a) => { // the wet ground does without the wood, which is dark at that hour. While nothing burns or flies and the camera stands still, one picture in six is enough
      const c = a[2]; if (!rain.on && stir < 1 && power + flashK < 0.01 && !veil.count() && ++kept < 6 && at.equals(c.matrixWorld) && film.equals(c.projectionMatrix) && pieces.every((p) => p.rest)) return; kept = 0; at.copy(c.matrixWorld); film.copy(c.projectionMatrix); wood.group.visible = false; sky.u.uWood.value = 1; const wet = rain.group.visible; rain.group.visible = false; people?.under(false); const glare = lamps[0].visible ? GLARE : 1; lampM.color.multiplyScalar(glare); seen.call(mirror, a[0], a[1], streak.deeper(c), a[3], a[4], a[5]); lampM.color.multiplyScalar(1 / glare); streak.draw(a[0]); people?.under(true); rain.group.visible = wet; sky.u.uWood.value = 0; wood.group.visible = true; }; }

  yield;
  // The stand: a thrust block, a load cell, and a painted frame of beams (stand.ts)
  let open = false, hidden: string[] = [], motor: Motor = buildMotor(design, M, FULL, 128, true); motor.group.position.set(0, AXIS, 0); scene.add(motor.group);
  const exit = new THREE.Vector3(motor.exitX, AXIS, 0);
  let held: Frame | null = null; // see hold()
  let stir = 4; // pictures for which the shadows are still to be drawn again: they are kept while nothing moves
  const around = makeSite(scene, M, cast), { beacon, beaconM, tubeM } = around; // the thrust block, the load cell, the cabinet, the warning light and the lamp under the roof
  // what depends on the size of the motor is built again for each design: plinth, bed, clamps and cables
  const scorch = new THREE.Mesh(new THREE.PlaneGeometry(14, 11), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { uTile: land.uTile }, vertexShader: 'varying vec2 v; void main(){ v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D uTile; varying vec2 v; void main(){ float l = length(v / vec2(6.6, 5.2)), ray = texture2D(uTile, normalize(v + 1e-4) * 0.42 + v * 0.008).r, n = texture2D(uTile, v / 2.9 + 0.2).r; gl_FragColor = vec4(vec3(0.008), 0.86 * smoothstep(1.0, 0.12, l * (0.25 + 0.45 * n + 1.1 * ray))); }' })); /* soot, thrown outwards from under the motor in rays */ scorch.rotation.x = -Math.PI / 2; scorch.visible = false; scene.add(scorch); // the mark that a burst leaves on the slab
  const stand = new THREE.Group(), worn = (roughness: number, metalness: number, map: THREE.Texture | null = place.steel.map) => tinted(new THREE.MeshStandardMaterial({ map, roughness, metalness })), kitM: Record<string, THREE.Material> = { bed: worn(0.72, 0.05), dark: worn(0.62, 0.4) /* old paint: with more shine the floodlight made the bed the brightest thing on the range */, steel: worn(0.42, 0.85), soft: worn(0.55, 0, null), lead: worn(0.55, 0, null) }; let leads: THREE.Mesh | null = null; scene.add(stand);
  const board = document.createElement('canvas'); board.width = 512; board.height = 320; { const c = board.getContext('2d')!; c.fillStyle = '#e9e7df'; c.fillRect(0, 0, 512, 320); c.fillStyle = '#b3180f'; c.fillRect(14, 14, 484, 104); c.textAlign = 'center'; c.fillStyle = '#f4f2ea'; c.font = 'bold 84px Arial, sans-serif'; c.fillText('DANGER', 256, 96); c.fillStyle = '#1b1c1d'; c.font = 'bold 40px Arial, sans-serif'; ['No entry while the', 'red lamp is lit', 'Stand clear of the jet'].forEach((t, i) => c.fillText(t, 256, 172 + 56 * i)); }
  const boardT = new THREE.CanvasTexture(board); boardT.colorSpace = THREE.SRGBColorSpace; boardT.anisotropy = 8; const boardM = new THREE.MeshStandardMaterial({ map: boardT, roughness: 0.5 });
  // whose range it is: a plain board on the thrust block above the plate, where the picture before a firing shows it, one over the mouth of the shelter, and one on the roof of the cabin. They share one picture, and hang there only if the company has a name
  const plaque = document.createElement('canvas'); plaque.width = 1536; plaque.height = 512; const plaqueT = new THREE.CanvasTexture(plaque); plaqueT.colorSpace = THREE.SRGBColorSpace; plaqueT.anisotropy = 8; const plaqueM = new THREE.MeshStandardMaterial({ map: plaqueT, color: 0xe4e4e0, roughness: 0.88 /* matt: a glossy board throws the floodlight back and its red turns to pink */ }), plain = new THREE.MeshStandardMaterial({ color: 0x9a9d99, roughness: 0.6 }), owners = new THREE.Group(); owners.visible = false; scene.add(owners);
  const hang = (w: number, at: [number, number, number], turn: number, front: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, w / 3, 0.02), Array.from({ length: 6 }, (_, i) => (i === front ? plaqueM : plain))); m.position.set(...at); m.rotation.y = turn; m.castShadow = m.receiveShadow = true; owners.add(m); return m; }; const onBlock = hang(0.96, [0, 1.9, 0], Math.PI / 2, 4), onMouth = hang(2.1, [0, 3.47, 0], Math.PI / 2, 4);
  { const [x, z, , d, h] = FAR[0], w = 3.4, at = x + 4.45, /* clear of the posts of the shelter in every view */ y = h + 0.3 + w / 6; hang(w, [at, y, z + d - 0.5], 0, 4); for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.4 + w / 6, 0.07), plain); p.position.set(at + s * 0.38 * w, h + 0.2 + w / 12, z + d - 0.56); p.castShadow = true; owners.add(p); } }
  // the order, on a sheet held to the steel plate behind the motor: for whom it is fired
  const note = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.35, 0.28), Array.from({ length: 6 }, (_, i) => (i ? plain : new THREE.MeshStandardMaterial({ map: sheetMap(), color: 0xe4e4e0, roughness: 0.9 })))); note.castShadow = note.receiveShadow = true; scene.add(note); const noted = () => { note.visible = addressed(); stir = 4; }; noted(); onAddress(noted);
  let owned = 'none'; const sign = (who: Maker | null) => {
    const key = JSON.stringify(who); if (key === owned) return; owned = key; owners.visible = !!who; motor.letter(design.name, design.paint); stir = 4; if (!who) return; const draw = () => { if (owned !== key) return; paintBoard(plaque, who); plaqueT.needsUpdate = true; stir = 4; }, wait = boardReady(who); if (wait) void wait.then(draw); else draw();
  };
  const under = new THREE.Group(); scene.add(under); // what the bed stands on, and the cables on the ground: as large as they are, while the stand is drawn in its own units and scaled
  let stands: unknown[] = []; const standFor = (d: MotorDesign, at: number) => {
    const as = [d, at, open, up]; if (as.every((v, i) => v === stands[i])) return; stands = as; // the same stand for the same motor: a visit to the range must not build it again
    for (const g of [stand, under]) { dropView(g); g.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); g.clear(); } const s = site.s, put = (g: THREE.Group, o: THREE.Mesh, p: [number, number, number]) => { o.position.set(...p); o.castShadow = o.receiveShadow = true; g.add(o); }; stand.scale.setScalar(s);
    const R = d.caseOd / 2000 / s, L = d.grainLength / 2000 / s, axis = AXIS / s, x0 = at / s, from = hx / s - 0.42, q = standSize(axis, from, x0, L, R), stem = Math.max(from + 0.7, x0 - 0.10 * L), over = q.end - stem, top = q.plinth * s, wide = (2 * q.half + (site.bench ? 0.5 : 0.34)) * s;
    if (site.bench) { const x1 = Math.max(hx + 0.75, q.end * s + 0.14); for (const [k, g] of Object.entries(benchParts(top, Math.min(hx - 0.66, hx - 1.05 * s - 0.03), x1, 0.3, hx - 0.39 * s, AXIS, s))) put(under, new THREE.Mesh(g, kitM[k]), [0, 0, 0]); foot(0, [0, 0, -1, -1]); if (top > 0.8) put(under, new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2625, 0.004), boardM), [hx - 0.3, 0.74, 0.262]); }
    else { put(under, slab((stem - from) * s, top, wide), [((from + stem) * s) / 2, top / 2, 0]); foot(0, [((from + stem) * s) / 2, 0, ((stem - from) * s) / 2, wide / 2]); if (over > 1) put(under, slab(0.5 * s, top, wide), [(q.end - 0.5) * s, top / 2, 0]); if (top > 0.45) put(under, new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2625, 0.004), boardM), [(stem - 0.28) * s, top * 0.56, wide / 2 + 0.003]); } // the bed reaches out past the plinth, and a long one gets a pier
    const c = around.cabinet; for (const [k, g] of Object.entries(standParts(axis, from, x0, L, R, open, [c[0] / s, c[1] / s, c[2] / s], s === 1))) { const o = new THREE.Mesh(g, kitM[k]); if (k === 'lead') leads = o; put(stand, o, [0, 0, 0]); } put(under, new THREE.Mesh(trunkLine(c), kitM.soft), [0, 0, 0]); stir = 4;
  };
  yield;
  // Floodlights with visible beams
  const beamM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uK: { value: 1 } },
    vertexShader: 'varying float vL; varying vec3 vN, vV; void main(){ vL = uv.y; vec4 p = modelViewMatrix * vec4(position, 1.0); vV = normalize(-p.xyz); vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform float uK; varying float vL; varying vec3 vN, vV; void main(){ float e = pow(abs(dot(normalize(vN), normalize(vV))), 2.2); gl_FragColor = vec4(vec3(0.62, 0.78, 1.0) * e * pow(vL, 3.0) * 0.10 * uK, 1.0); }' });
  const sun = new THREE.DirectionalLight(0xffffff, 0); sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.012; sun.shadow.autoUpdate = false; Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 7, bottom: -7, near: 5, far: 60 }); sun.target.position.set(-2, 1, -0.6); scene.add(sun, sun.target);
  const poleM = new THREE.MeshStandardMaterial({ color: 0x83898b, metalness: 0.6, roughness: 0.55 });
  const LAMPS = [[14.5, -12.6, 1.8, 0.3], [-9, -11, 0.85, -0.5], [-5, 10.5, 0.6, 0.6]] as const; // the three posts: x and z, how strong, and x of what they light up
  const lamps: THREE.SpotLight[] = [], cones: THREE.Mesh[] = [], lampM = new THREE.MeshBasicMaterial({ color: new THREE.Color(11, 13, 16) });
  const posts: { pole: THREE.Mesh; heads: [THREE.Mesh, THREE.Mesh, number][]; cone: THREE.Mesh; len: number }[] = [];
  /** Put a post at x, with its two heads towards `aim`. */
  const turnLamp = (i: number, x: number, aim: THREE.Vector3) => {
    const s = lamps[i], p = posts[i], top = s.position.setX(x), dir = aim.clone().sub(top).normalize(); p.pole.position.x = x; s.target.position.copy(aim); s.target.updateMatrixWorld();
    for (const [h, f, o] of p.heads) { h.position.set(x + o, 7.2, top.z); h.lookAt(aim); f.position.copy(h.position).addScaledVector(dir, 0.09); f.lookAt(aim.clone().add(new THREE.Vector3(o, 0, 0))); }
    p.cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir); p.cone.position.copy(top).addScaledVector(dir, p.len / 2);
  };
  for (const [x, z, k] of LAMPS) { // the first one throws the shadows: it reaches the motor past the edge of the roof
    const pole = rod(0.07, 7.2, poleM), heads = [-0.34, 0.34].map((o): [THREE.Mesh, THREE.Mesh, number] => { const f = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.32), lampM), h = box(0.52, 0.4, 0.16, M.black); add(h); add(f, undefined, false); return [h, f, o]; }); add(pole, [x, 3.6, z]);
    const s = new THREE.SpotLight(0xd3e4ff, 950 * k, 0, 0.36, 0.75, 2); s.position.set(x, 7.2, z); s.userData.full = s.intensity; scene.add(s, s.target); lamps.push(s);
    const len = x > 0 ? 19 : 15, cone = new THREE.Mesh(new THREE.ConeGeometry(4.6, len, 40, 1, true), beamM); cone.renderOrder = 4; cone.userData.beam = true; add(cone, undefined, false); cones.push(cone); posts.push({ pole, heads, cone, len });
  }
  let mirrors = true, hour = 0, beams = 1, sway = 0.4, hold = 0, flameSteps = 20; const look = { hour: 0, sun: new THREE.Vector3(), grey: undefined as readonly number[] | undefined, lit: [0, 0, 0] as readonly number[], shade: [0, 0, 0] as readonly number[], cover: 0.5 };
  /** The place for this motor (lib/game/site.ts): built again only when it is another one. The lamps look at the middle of a long motor, and the map of the shadows takes in all of it. */
  let up: Site | null = null; const raise = (d: MotorDesign) => {
    const q = siteFor(d.caseOd, longOf(d)), t = Math.max(0, (q.s - 1) / 1.5); site = q; AXIS = q.axis; hx = q.head; if (up && sameSite(q, up)) return; up = q; around.raise(q); place.shelter(q.roof, q.s > 1); rain.roof(q.roof); trace.raise(q.axis);
    onBlock.position.set(q.face + 0.009, q.bench ? 1.78 : q.axis + 0.45 * plateOf(q.s) + 0.2, 0); onMouth.position.set(q.roof.x1 + 0.13, q.roof.high + 0.27, 0); { const w = plateOf(q.s); note.position.set(q.head - 0.36 * q.s + 0.003, q.axis + 0.2 * w, 0.165 * w); note.scale.setScalar(Math.min(1, w)); } { const r = q.roof; land.uRoof.value.set((r.x0 + r.x1) / 2, 0, (r.x1 - r.x0) / 2 - 0.7, r.z - 0.7); } foot(1, [q.face - q.block.long / 2, 0, q.block.long / 2, q.block.wide / 2]);
    lamps.forEach((l, i) => { const [x, , , ax] = LAMPS[i]; turnLamp(i, i === 2 ? x + q.head - HOME : x, new THREE.Vector3(ax + (t ? q.mid : 0), 0.7 + t, 0)); l.angle = 0.36 + Math.max(0, Math.atan(q.half / 19) - 0.12) * Math.min(1, 4 * t); }); lampsIn(veil.air, lamps); // the near post goes back with a long motor, or it would stand in the picture
    const w = 9 + 4 * t, h = 7 + 3 * t; Object.assign(sun.shadow.camera, { left: -w, right: w, top: h, bottom: -h }); sun.shadow.camera.updateProjectionMatrix(); sun.target.position.set(t ? q.mid - 1.5 : -2, 1 + t, -0.6); sun.position.copy(look.sun).multiplyScalar(32).add(sun.target.position); stir = 4; if (look.sun.lengthSq() > 0) rebounce();
  };
  lamps[0].castShadow = true; lamps[0].shadow.mapSize.set(2048, 2048); lamps[0].shadow.bias = -0.0004; lamps[0].shadow.normalBias = 0.02; lamps[0].shadow.camera.near = 4; lamps[0].shadow.camera.far = 30; lamps[0].shadow.autoUpdate = false;

  yield;
  // The exhaust and its light
  let K = 1, run = 45, flameL = 2.8, prop = propOf(first), flame = flameOf(first), air = () => airAt(hour); // K: size of the exhaust against that of the sample motor. run: length of the flame, exit radii, from the flow that is drawn (reachBetween). flame: whether the second fire lights, and how bright it is
  let fieldP = 0, fieldF = 0, outsideP = P_AMB; // the chamber pressure that the drawn flow stands for, MPa, the thrust of that against the highest of the firing, and the air outside
  const lightOf = (k: number) => (k < 0.4 ? 0.4 ** 1.2 * (k / 0.4) ** 2 : k ** 1.2); // a small flame is as far from its stand as it is long, and lights it no more than another
  let ball = { R: 1, time: 1 }, since = 0, emitR = 0; const BALL = 2.4; // the fire of a burst (fireball.ts), and how much more light it gives than the flame of its motor at its brightest: a game value
  const shine = new THREE.Vector3(), base = new THREE.Color();
  const tinge = () => { const h = hueOf(plume.u.uHot.value, (prop as { flame?: readonly number[] }).flame); fire.light.color.setRGB(base.r * h[0], Math.min(1, base.g * h[1]), Math.min(1, base.b * h[2])); smoke.u.uHue.value.set(...h); }; // the light of this propellant's flame on everything round it
  const plume = makePlume(design.exitD / 2000); yield;
  plume.mesh.position.copy(exit); scene.add(plume.mesh, plume.cut);
  const fire = makeFire(); scene.add(fire.light);
  const flash = new THREE.PointLight(0xffb070, 0, 0, 2); flash.position.set(0, AXIS + 0.2, 0.3); scene.add(flash);
  const ember = makeEmber(field, flash); // hot parts in the picture, and the light of the hot nozzle after the burn
  const veil = makeVeil(); yield; const smoke = makeSmoke(1800, { ...veil.deep, ...veil.inside }), sparks = makeSparks(1200), grit = makeGrit(110), trails = makeTrails(24, smoke.u); const rain = makeRain(veil.air); scene.add(rain.group); scene.add(veil.mesh, veil.shade, smoke.mesh, sparks.mesh, grit.mesh, trails.mesh); // veil: the smoke of the burn; smoke: puffs that are small or on fire
  const blaze = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { uK: { value: 0 }, uSize: { value: 1 } }, vertexShader: 'uniform float uSize; varying vec2 v; void main(){ v = position.xy; vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); c.xy += v * uSize; gl_Position = projectionMatrix * c; }', fragmentShader: 'uniform float uK; varying vec2 v; void main(){ float r = dot(v, v), a = max(0.0, 1.0 - r); gl_FragColor = vec4(vec3(1.0, 0.86, 0.62) * uK * a * a * exp(-r * 6.0), 1.0); }' })); blaze.visible = false; blaze.renderOrder = 7; scene.add(blaze); // the white flash of a burst, as the lens sees it: over everything
  smoke.u.uFrom.value.copy(exit);
  smoke.u.uFlashAt.value.copy(flash.position); for (const k of ['uL1', 'uC1', 'uC2', 'uSky', 'uFrom', 'uGlow', 'uFlash', 'uFlashAt', 'uAir', 'uHue'] as const) (veil.u as Record<string, unknown>)[k] = smoke.u[k]; // both kinds of smoke stand in the same light
  // where a case burned through with the pressure still on: a glow at that place, with sparks and smoke. The jet, and what it would tear open, are not computed and not drawn
  const spotC = document.createElement('canvas'); { spotC.width = spotC.height = 64; const c = spotC.getContext('2d')!, r = c.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(0.16, 'rgba(255,220,170,.85)'); r.addColorStop(0.42, 'rgba(255,130,50,.24)'); r.addColorStop(1, 'rgba(255,90,20,0)'); c.fillStyle = r; c.fillRect(0, 0, 64, 64); }
  const leak = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(spotC), color: new THREE.Color(7, 3.2, 1.2), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); leak.visible = false; scene.add(leak); let leakAt: { t: number; at: THREE.Vector3 } | null = null;
  const person = makeFigure(); scene.add(person); // beside the nozzle, on the far side
  const wind = new THREE.Vector3(0.9, 0, -0.35); let density = 1, lit = false, emitS = 0, emitK = 0, emitL = 0, flashK = 0, power = 0, burstDone = false, fieldT = -1, chunks: { p: Piece; m: THREE.MeshStandardMaterial; life: number; R: number }[] = [], pieces: Piece[] = [];
  let drawn = 0; // see `stir`
  let emitW = 0, emitB = 0, alight = false, thickest = 0; let thick = 0, emitV = 0, emitD = 0, seat = 0, steady = 0, high = 0, ahead = 0; // thick: optical depth across the jet, from the motor (exhaust.ts). steady: the thrust of the last half second. high: the highest so far. ahead: how far the clock of a run through has got ahead of the player
  let fragMat = M.case.clone(), loose = false; // loose: only the aft end left
  const g = (s: number) => (rand() + rand() + rand() - 1.5) * s; // near-normal scatter

  const burst = () => {
    dropView(motor.group); burstDone = true; since = emitR = 0; flashK = 1; ball = ballOf(design.caseOd, loose);
    for (const k of ['case', 'insulation', 'charge', 'closure', 'throat', 'cone', 'seal', 'bolts', 'grid'] as const) if (!loose || !['case', 'insulation', 'charge'].includes(k)) { motor.parts[k].visible = false; hidden.push(k); }
    const s = sizeOf(design), big = Math.max(Math.min(0.6, 1.5 * s), s), mid = motor.group.position.x, r = caseRi(design), L = design.grainLength / 2, nx = loose ? 0 : 5, nt = 7; fragMat.dispose(); fragMat = M.case.clone(); fragMat.side = THREE.DoubleSide; (fragMat as THREE.MeshPhysicalMaterial).anisotropy = 0; fragMat.color.multiplyScalar(0.55); fragMat.roughness = 0.8; land.uJet.value.z = loose ? 0.35 : 1; scorch.position.set(mid + (loose ? L / 1000 : 0), 0.004, 0.3); scorch.scale.setScalar(Math.min(2.2, ball.R / 2.5)); scorch.visible = true; // blackened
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
      const R = (0.018 + rand() * 0.035) * big, geo = new THREE.IcosahedronGeometry(R, 2), pos = geo.attributes.position, seed = rand() * 9; for (let q = 0; q < pos.count; q++) { const X = pos.getX(q) / R, Y = pos.getY(q) / R, Z = pos.getZ(q) / R, k = 0.78 + 0.30 * Math.sin(2.1 * X + 1.7 * Y + seed) * Math.cos(2.3 * Z - 1.1 * X + 2 * seed) + 0.16 * Math.abs(Math.sin(5.1 * X + 4.3 * Y + 3.7 * Z + 3 * seed)); pos.setXYZ(q, pos.getX(q) * k * 1.5, pos.getY(q) * k, pos.getZ(q) * k); } geo.computeVertexNormals();
      const m = lump(M.burning.clone()); m.emissiveIntensity = 9; const mesh = Object.assign(new THREE.Mesh(geo, m), { userData: { chunk: true } }), a = rand() * 2 * Math.PI, v = 5 + rand() * 13; mesh.position.set(loose ? mid + L / 1000 + 0.1 : mid + g(L / 1000), AXIS + 0.07 * s * Math.cos(a), 0.07 * s * Math.sin(a)); scene.add(mesh);
      const p: Piece = { mesh, v: new THREE.Vector3(g(9) + (loose ? 16 : 2), Math.abs(Math.cos(a)) * v * 0.9 + 1.5, Math.sin(a) * v), w: new THREE.Vector3(g(30), g(30), g(30)), r: 0.02, hot: 5 + 15 * rand() ** 1.5, rest: false }; pieces.push(p); chunks.push({ p, m, life: p.hot, R });
    }
    { const from = mid + (loose ? L / 1000 : 0), at = new THREE.Vector3(from + (loose ? 0.6 * ball.R : 0), AXIS, 0); blaze.position.copy(flash.position); veil.stand(at, K, wind, at.x, ball.R); for (const q of lumpsOf(rand, mid, AXIS, (2 * L) / 1000, design.caseOd, loose)) veil.add(q); // the fire, the soot and the dust (fireball.ts), as one body of smoke that glows by its heat (veil.ts)
      veil.rolls({ x: at.x, y: AXIS + 0.25 * ball.R, z: 0, R: 0.60 * ball.R, spin: 2.5 * ball.R ** 1.5 }, ball.time, 6.6 * (ball.R / 2.5) ** 0.8); }
    for (let i = 0; i < 520 * density; i++) { const a = rand() * 2 * Math.PI, v = 8 + rand() * 38; sparks.add(mid + (loose ? L / 1000 : g(L / 750)), AXIS, 0, g(18) + (loose ? 14 : 0), Math.cos(a) * v * 0.8 + 4, Math.sin(a) * v, 0.5 + rand() * 1.8, 0.002 + rand() * 0.004); }
    for (const [i, p] of pieces.filter((q) => !q.rest).entries()) if (i % 2 === 0) trails.follow(p.mesh.position, 0.7 + rand() * 1.2);
  };

  const reset = () => {
    people?.mark();
    land.uJet.value.z = 0; scorch.visible = false; trace.clean();
    smoke.clear(); sparks.clear(); veil.clear(); grit.clear(); trails.clear(); blaze.visible = false; veil.stand(exit, K, wind); for (const p of pieces) { dropView(p.mesh); scene.remove(p.mesh); p.mesh.traverse((o) => { if (p.mesh.type !== 'Group') (o as THREE.Mesh).geometry?.dispose(); }); } for (const c of chunks) c.m.dispose();
    pieces = []; chunks = []; burstDone = false; leakAt = null; leak.visible = false; flashK = power = steady = high = ahead = emitS = emitK = emitL = emitV = emitD = emitB = thickest = 0; alight = false; lit = false; fieldT = -1; hidden = []; for (const p of Object.values(motor.parts)) p.visible = true; motor.setWeb(0, 0); field.set(null, 0);
  };

  /** Make the drawn motor again: whole, or only its far half so that the inside shows. */
  const mount = () => { dropView(motor.group); scene.remove(motor.group); motor.dispose(); motor = buildMotor(design, M, open ? HALF : FULL, 128, true); motor.group.position.set(hx - motor.headX, AXIS, 0); scene.add(motor.group); };
  const setOpen = (v: boolean) => { if (v === open) return; open = v; mount(); standFor(design, motor.group.position.x); for (const k of hidden) motor.parts[k as 'case'].visible = false; if (web >= 0) motor.setWeb(web, burstDone ? 0 : glow, webs); };
  let web = -1, webs: ArrayLike<number> | undefined, glow = 0, roomAt = 0; let lips = Infinity; const fromExit = (p: Pt[]) => { const { exitX } = nozzlePath(design); return p.map(([x, r]): [number, number] => [(x - exitX) / 1000 / K, r < 0 ? -1 : r / 1000 / K]); }, roomOf = (y: number) => fromExit(outlineOf(design, y).filter(([x]) => x < lips)); // lips: where the chamber ends and several nozzles begin, mm
  const lanes = (y: number) => { const { exitX } = nozzlePath(design), u = 1 / 1000 / K, [front, aft] = holdersOf(design), k = sizeOf(design); plume.lanes(waysOf(design, y).map(([a, b, c, e]) => [(a - exitX) * u, (b - exitX) * u, c * u, e * u]), (grainOd(design) / 2) * u, front ? [(front.x0 * k - exitX) * u, (aft.x1 * k - exitX) * u] : [0, 0]); lanesAt = y; }; let lanesAt = 0; // the ways of the gas beside a rod or sticks
  /** Put another motor on the stand. Its head stays on the load cell. */
  const setDesign = (d: MotorDesign) => {
    reset(); raise(d); veil.round(solidsOf(site, longOf(d), FAR)); if (d !== design) { design = d; dress(M, d); mount(); } else motor.group.position.set(hx - motor.headX, AXIS, 0); web = -1;
    const { path, exitX } = nozzlePath(d); field.skin(d); field.shape(liningOd(d) / 2, d.caseOd / 2, caseRi(d) - endInsulOf(d), domeOf(d).x, path[0][0], exitX, domeOf(d).depth, d);
    person.position.set(motor.group.position.x + motor.exitX + 0.5 + d.caseOd / 10000, 0, -0.45 - d.caseOd / 2000);
    exit.set(motor.group.position.x + motor.exitX, AXIS, 0); people?.place({ site, exit: exit.x, R: d.caseOd / 2000 }, site.roof);
    plume.mesh.position.copy(exit); plume.cut.position.copy(exit); prop = propOf(d); K = Math.min(8, Math.max(0.12, d.exitD / 121.4)); scorch.scale.setScalar(site.s); plume.mesh.scale.setScalar(K); plume.cut.scale.setScalar(K); roomAt = 0; { const c = crowdOf(d), o = c.n > 1 ? oneOf(d) : null, k = d.caseOd / 200, leg = o ? o.path.slice(o.lip).map(([x, r]): Pt => [x * k, r * k]) : []; lips = o ? leg[0][0] - 0.1 : Infinity; plume.size(d.exitD / 2000 / K, roomOf(0), c, fromExit(leg)); } lanes(0); flame = flameOf(d); fieldP = fieldF = 0; plume.u.uFlame.value = flame.bright; plume.u.uAfter.value = flame.after; plume.u.uBand.value = (BAND.solids * prop.ash + BAND.gas) * K; plume.u.uAsh.value = 900 * prop.ash * K; plume.u.uClean.value = Math.max(0, 1 - prop.ash / 0.12); plume.u.uHot.value = 2500 + 0.45 * (prop.tFlame - 3100); const clean = plume.u.uClean.value; plume.u.uThin.value = 6 + 9 * clean; plume.u.uTint.value.set(...((prop as { flame?: readonly [number, number, number] }).flame ?? [1, 1 - 0.03 * clean, 1 - 0.16 * clean])); /* a propellant may name the colour of its flame; without one, bare gas burns a little yellower than bright oxide */ flash.position.set(motor.group.position.x, AXIS + 0.2, 0.3); smoke.u.uFlashAt.value.copy(flash.position); standFor(d, motor.group.position.x); tinge(); smoke.u.uFrom.value.copy(exit); land.uJet.value.set(exit.x, motor.group.position.x, 0, K);
  };
  yield; people = makePeople(scene, place.steel, lamps, place.look); yield; dress(M, first); setDesign(first); yield;
  // time of day: sky, sun, haze, floodlights and the light on the smoke
  // sun: its strength, colour c and place p (at night the moon). cl, cs, cc: light and shade of the clouds, and how clear the sky is. wc, ws: sun and sky on the leaves
  const HOURS = [
    { sun: 0.14, c: 0xa9c0ea, p: [-13, 17, -14], cl: [0.030, 0.036, 0.048], cs: [0.007, 0.0085, 0.012], cc: 0.515, wc: [0.040, 0.052, 0.074], ws: [0.012, 0.017, 0.026], fog: 0x0a0e15, dens: 0.012, env: 1, lamp: 1, beam: 1, l1: [-0.55, 0.6, -0.55], c1: [0.16, 0.185, 0.23], c2: [0.08, 0.095, 0.12], s: [0.024, 0.029, 0.041], hill: [0x05080c, 0x090d14], damp: 1 },
    { sun: 1.9, c: 0xffa468, p: [17, 4.1, -22], cl: [1.30, 0.56, 0.24], cs: [0.115, 0.105, 0.165], cc: 0.500, wc: [0.95, 0.44, 0.18], ws: [0.085, 0.095, 0.145], fog: 0x4a3a3c, dens: 0.0045, env: 1, lamp: 0.55, beam: 0.35, l1: [0.62, 0.2, -0.75], c1: [0.92, 0.46, 0.22], c2: [0.12, 0.15, 0.25], s: [0.075, 0.085, 0.145], hill: [0x17151d, 0x2f2730], damp: 0.75 },
    { sun: 3.5, c: 0xfff0da, p: [13.5, 20, 15.5], cl: [1.06, 1.01, 0.93], cs: [0.135, 0.172, 0.235], cc: 0.512, wc: [0.92, 0.81, 0.50], ws: [0.40, 0.43, 0.31], fog: 0x7f9db6, dens: 0.0022, env: 1, lamp: 0, beam: 0, l1: [0.47, 0.7, 0.54], c1: [1.30, 1.25, 1.14] /* the sun on white smoke: its tops are nearly as bright as the clouds, and what they shade keeps the blue of the sky */, c2: [0.14, 0.17, 0.23], s: [0.22, 0.285, 0.39], hill: [0x2c4a4a, 0x47687a], damp: 0 },
  ] as const;
  // the same hours under a closed cover of rain cloud: hardly any sun, a grey sky (g) that lights from everywhere, wet leaves, and air that hides what is far away. dr: the light of the sky in a drop
  const WET = [
    { sun: 0.05, wc: [0.014, 0.018, 0.026], ws: [0.014, 0.019, 0.027], fog: 0x0b0e14, dens: 0.0165, c1: [0.09, 0.105, 0.13], c2: [0.08, 0.095, 0.12], s: [0.030, 0.035, 0.046], hill: [0x070a0e, 0x0a0d13], damp: 1, g: [0.020, 0.024, 0.034], dr: [0.05, 0.06, 0.08] },
    { sun: 0.30, c: 0xc2b8c0, wc: [0.10, 0.095, 0.10], ws: [0.095, 0.100, 0.130], fog: 0x33343c, dens: 0.0105, c1: [0.17, 0.165, 0.19], c2: [0.12, 0.13, 0.17], s: [0.115, 0.120, 0.150], hill: [0x1b1c22, 0x26282f], damp: 1, g: [0.170, 0.170, 0.205], dr: [0.20, 0.21, 0.26] },
    { sun: 0.45, c: 0xe2e8ee, wc: [0.16, 0.17, 0.17], ws: [0.30, 0.33, 0.30], fog: 0x808b95, dens: 0.0072, l1: [0.2, 0.95, 0.24], c1: [0.24, 0.255, 0.27], c2: [0.14, 0.155, 0.18], s: [0.27, 0.30, 0.345], hill: [0x55626a, 0x6d7a84], damp: 1, g: [0.62, 0.68, 0.76], dr: [0.42, 0.46, 0.52] },
  ] as const;
  let rains = false; const hourly = () => (rains ? { ...HOURS[hour], ...WET[hour] } : DAY_GRADE && hour === 2 ? { ...HOURS[2], ...GRADED } : HOURS[hour]) as unknown as (typeof HOURS)[number] & { g?: readonly number[]; dr?: readonly number[] };
  /** The bounced light of this hour at this stand: what the sun, the sky and the lamps put on the ground and the walls. The last numbers are the even lit floor of `round` below, which the picture of the surroundings holds; the probes take its place. */
  const rebounce = () => { if (!bounce.on) return; const q = hourly(), c = new THREE.Color(q.c), up = q.p[1] / Math.hypot(...q.p), lights: Light[] = [{ sun: look.sun.toArray(), E: [q.sun * c.r, q.sun * c.g, q.sun * c.b] }, { sky: [3 * q.ws[0], 3 * q.ws[1], 3 * q.ws[2]] }];
    for (const l of lamps) if (l.visible && l.intensity > 0) lights.push({ at: l.position.toArray(), to: l.target.position.toArray(), I: [l.color.r * l.intensity, l.color.g * l.intensity, l.color.b * l.intensity], cone: l.angle, soft: l.penumbra });
    bounce.place(rangeFloor(Math.max(q.damp, wet)), rangeBodies(site, longOf(design), FAR)); bounce.light(lights, [3 * q.ws[0], 3 * q.ws[1], 3 * q.ws[2]], [0, 1, 2].map((i) => CONCRETE[i] * (q.sun * up * [c.r, c.g, c.b][i] + 3 * q.ws[i] + 0.45 * q.lamp)) as [number, number, number]); backL = 0; };
  /** What stands round the stand, as it shows in paint and steel: land, wood, the roof and the lamps. */
  const round = (q: (typeof HOURS)[number]) => (s: THREE.Scene) => {
    const m = (c: readonly number[], k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c[0] * k, c[1] * k, c[2] * k), side: THREE.DoubleSide }), up = q.p[1] / Math.hypot(...q.p), sunC = new THREE.Color(q.c), land_ = [0.095, 0.080, 0.062].map((v, i) => v * (q.sun * up * [sunC.r, sunC.g, sunC.b][i] + 3.0 * q.ws[i] + 0.45 * q.lamp)); // the light that the concrete sends back
    const ground = new THREE.Mesh(new THREE.CircleGeometry(50, 32), m(land_)); ground.rotation.x = -Math.PI / 2; ground.position.y = -AXIS; const trees = new THREE.Mesh(new THREE.CylinderGeometry(45, 45, 9, 48, 1, true), m([0.045, 0.050, 0.012].map((v, i) => v * (0.5 * q.wc[i] + q.ws[i])))); trees.position.y = 3.2;
    const roof = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 7.1), m(land_, 0.35)); roof.rotation.x = Math.PI / 2; roof.position.set(-3.8, 1.8, 0); s.add(ground, trees, roof); if (q.lamp) for (const l of lamps) { const f = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.7), m([22, 26, 32], q.lamp)); f.position.copy(l.position).setY(l.position.y - AXIS); f.lookAt(0, 0, 0); s.add(f); }
  };
  const beaming = () => { for (const c of cones) c.visible = HOURS[hour].beam > 0 && !veil.misty; }; // at high and ultra quality the light in the air is worked out (air.ts)
  const setWorld = (w: { hour: number; wind: number; rain?: boolean }) => {
    hour = w.hour; rains = !!w.rain; wind.set(w.wind * 0.93, 0, -w.wind * 0.37); sway = Math.min(1, 0.12 + w.wind / 9); place.wind(wind); const q = hourly(), v = (a: readonly number[]) => a as [number, number, number];
    look.hour = hour; look.sun.set(...v(q.p)).normalize(); look.lit = q.cl; look.shade = q.cs; look.cover = q.cc; look.grey = q.g; sky.set(look); rain.set(rains, q.dr ?? [0, 0, 0], wind); land.uRain.value = rains ? 1 : 0; if (!rains) veil.fall.w = 0; sky.u.uTrees.value.set(...v([0, 1, 2].map((i) => [0.050, 0.075, 0.020][i] * (0.35 * q.wc[i] + 0.55 * q.ws[i])))); sun.intensity = q.sun; sun.color.set(q.c); sun.position.copy(look.sun).multiplyScalar(32).add(sun.target.position); sun.castShadow = hour > 0 && !rains;
    (scene.fog as THREE.FogExp2).color.set(q.fog); (scene.fog as THREE.FogExp2).density = q.dens; scene.environment = sky.env(round(q)); scene.environmentIntensity = q.env; for (const l of lamps) { l.intensity = l.userData.full * q.lamp; l.visible = q.lamp > 0; } lampsIn(veil.air, lamps); beaming(); lampM.color.setRGB(11 * q.lamp + 0.3, 13 * q.lamp + 0.3, 16 * q.lamp + 0.3); beams = q.beam; base.set([0xff9c4c, 0xff9c4c, 0xffc48a][hour]); tinge(); /* beside blue sky light the orange of the night looks pink on concrete */ if (wet < 0) wet = rains ? 1 : 0; dampNow = q.damp; landLook(q.hill, Math.max(q.damp, wet), look.sun, hour && !rains ? 0.94 : 0); land.uWet.value = mirrors ? wet : 0; bounce.wet(wet); // by day the lamps are off, and a lamp that is off costs as much as one that is on
    wood.light(look.sun, q.wc, q.ws, (scene.fog as THREE.FogExp2).color, q.dens, q.lamp); place.lit([1, 0.7, 0][hour]); tubeM.color.setRGB(...v([[2.6, 3.0, 3.2], [1.5, 1.7, 1.8], [0.5, 0.52, 0.52]][hour])); mirror.visible = mirrors && land.uDamp.value > 0.2; stir = 4;
    lightPeople(q, sun.color); rebounce();
    smoke.u.uL1.value.set(...v(q.l1)); smoke.u.uC1.value.set(...v(q.c1)); smoke.u.uC2.value.set(...v(q.c2)); smoke.u.uSky.value.set(...v(q.s)); plume.u.uAmb.value.set(...(q.c1.map((c, i) => 0.55 * c + 0.3 * q.c2[i] + q.s[i]) as [number, number, number]));
  };
  /** What comes out now: the flow, and the smoke worked out from the motor and the air. */
  const lightPeople = (q: (typeof HOURS)[number], v: THREE.Color) => { people?.world({ sun: look.sun, color: sun.color, power: q.sun, sky: q.s.map((c) => 1.1 * c), low: v.toArray().map((c, i) => 0.10 * q.sun * c + 0.45 * q.s[i]), night: q.lamp, rain: rains, hour, wind: wind.length(), fog: (scene.fog as THREE.FogExp2).color, dens: q.dens }); };
  const setExhaust = (f: { a: Level; b: Level; k: number; shift: number } | null, s: Smoke | null, p: number, outside = P_AMB, humidity = 50) => {
    veil.air.uMist.value = hour < 2 ? (rains ? 2.4 : 4) * hazeOf(humidity) : 0; // four times what is computed, because the lamps of the scene are set for the ground and are weaker than such lamps are; by day the haze over the land is that of the scene (fog)
    plume.u.uOut.value = outside / P_AMB; plume.chamber(Math.log(p / outside), prop.tFlame / 1000, motor.bore(open ? 1 : 0) / K, motor.bore(open ? 0 : 0.5) / K); outsideP = outside; if (f) { plume.flow(f.a, f.b, f.k, f.shift); run = reachBetween(f.a, f.b, f.k); fieldP = f.a.p * (f.b.p / f.a.p) ** f.k; } /* the flame is as long as the jet that is drawn: to where too little exhaust is left on its axis */ if (!s || !(s.total > 0)) { thick = 0; return; }
    const m = Math.max(1e-6, s.solids / Math.max(1e-6, prop.ash)), tone = 0.8 - 0.62 * Math.min(1, s.dark * 1.4); // m: the flow of gas, kg/s
    thick = s.depth * Math.sqrt(Math.min(1, outside / P_AMB)); /* the same smoke, in a jet that is wider by the root of the pressures */ veil.u.uCoarse.value = Math.min(1, s.depth / 5); plume.u.uVeil.value = (4.5 * Math.min(8, s.depth)) / K; plume.u.uHaze.value = (3000 * K * s.haze) / m; plume.u.uSoot.value = (5000 * K * s.soot) / m; plume.u.uTone.value.set(tone, tone * 0.985, tone * 0.97); smoke.tint.copy(plume.u.uTone.value); veil.u.uTone.value.copy(plume.u.uTone.value);
  };
  // ---- guests: other things that burn at the range (the test rockets of the weekly fly-off, flyoffscene.ts). They are drawn by the range's own code, in the light of this hour ----
  /** A flame like that of the stand, for another motor: the same picture, from the stand-in of its flow (it is seen from far, and never read as a result). Its box lies along +x from the exit; whoever has it turns it. */
  const guestFlame = (d: MotorDesign) => {
    const k = Math.min(8, Math.max(0.12, d.exitD / 121.4)), p = makePlume(d.exitD / 2000 / k), P = propOf(d), fl = flameOf(d), { throatX, exitX } = nozzlePath(d), jobs = jobsFor(d, 8, 8, { x: exitX - throatX, blend: 24 * sizeOf(d) }, P_AMB), jet = jetOf(d, jobs[0]?.p ?? 8, d.throatD, P_AMB), L = jobs.length ? sketch(jobs[0], jet) : null, U = p.u, clean = Math.max(0, 1 - P.ash / 0.12);
    p.mesh.scale.setScalar(k); p.size(d.exitD / 2000 / k, [[-0.4, 0.03], [0, 0.03]], crowdOf(d)); if (L) p.flow(L, L, 0, 0); p.cut.visible = false;
    U.uFlame.value = fl.bright; U.uAfter.value = fl.after; U.uBand.value = (BAND.solids * P.ash + BAND.gas) * k; U.uAsh.value = 900 * P.ash * k; U.uClean.value = clean; U.uHot.value = 2500 + 0.45 * (P.tFlame - 3100); U.uThin.value = 6 + 9 * clean; U.uTint.value.set(...((P as { flame?: readonly [number, number, number] }).flame ?? [1, 1 - 0.03 * clean, 1 - 0.16 * clean]));
    const sm = smokeOf(d, jet, 50, 0, 5); if (sm.total > 0) { const m = Math.max(1e-6, sm.solids / Math.max(1e-6, P.ash)), tone = 0.8 - 0.62 * Math.min(1, sm.dark * 1.4); U.uVeil.value = (4.5 * Math.min(8, sm.depth)) / k; U.uHaze.value = (3000 * k * sm.haze) / m; U.uSoot.value = (5000 * k * sm.soot) / m; U.uTone.value.set(tone, tone * 0.985, tone * 0.97); }
    const reach = L ? reachBetween(L, L, 0) : 20;
    return { mesh: p.mesh, /** How long the flame is now, m. */ long: 0, /** How bright it is beside the stand's. */ bright: fl.bright, /** Its smoke: how thick, and its colour. */ smoke: { depth: sm.total > 0 ? sm.depth : 0, tone: U.uTone.value },
      /** `power`: 0 to 1 of its full thrust. `clock`: s, for its flicker. `out`: the pressure of the air round it ÷ that at the ground. */
      set(power: number, clock: number, calm: boolean, out = 1) { const S = plume.u, see = SEEN[hour]; U.uAmb.value.copy(S.uAmb.value); U.uGain.value = flameLight(hour, clean, calm).gain; U.uKeep.value = S.uKeep.value; U.uWarm.value = see.warm; U.uAir.value = air(); U.uOut.value = out; U.uReach.value = reach * see.long; U.uCool.value = 0; U.uRag.value = 1; U.uGrow.value = Math.max(0.1, power) ** 0.4 * (calm ? 1 : 1 + 0.03 * Math.sin(clock * 53)); p.quality(flameSteps); p.set(power, clock + 20, false, power); this.long = (U.uReach.value * U.uGrow.value * d.exitD) / 2000; },
      /** It is not needed any more: what it holds on the graphics card is given back. */ dispose() { p.mesh.removeFromParent(); p.dispose(); } };
  };
  let guestFire = false; // a guest's flames burn: the probes hold no flame meanwhile (theirs is gone before a grid could be worked out for it), and the apron throws their light back as it does without probes (FLOOR_BACK in firelight.ts)
  const dryC = new THREE.Color(); let rainSeen = 1; // how much of the rain a guest's camera sees: none from the cloud on, where it falls from
  const guests = {
    flame: guestFlame, /** A puff of smoke, lit as the smoke of a firing is. */ puff: (q: Puff) => smoke.add(q), /** The air is clear again: no puff and no spark is left in it. */ clear() { smoke.clear(); }, /** Smoke that stays, in the one body of smoke over the range. */ parcel: (q: Parcel) => veil.add(q), /** A spark: where, how fast, how long it lives, s. */ spark: (x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number) => sparks.add(x, y, z, vx, vy, vz, life),
    /** The light of their flames together, as one glowing line along x: its middle, its length in m, and how many flames like the stand's at full thrust it is worth. It lights the ground, the smoke and the air; a firing on the stand puts the light back where it belongs. */
    glow(mid: { x: number; y: number; z: number }, long: number, power: number, calm: boolean) {
      if (power > 0 && !guestFire) { guestFire = true; bounce.flameAt(null); }
      const see = SEEN[hour], flick = calm ? 1 : 1 + 0.08 * Math.sin(performance.now() * 0.061) * Math.sin(performance.now() * 0.0373); fire.light.position.set(mid.x, mid.y, mid.z); fire.light.decay = -Math.max(0.05, long); fire.light.intensity = 105 * power * flick * see.light;
      smoke.u.uGlow.value = Math.min(1.6, power) * flick * see.smoke; smoke.u.uFrom.value.set(mid.x, mid.y, mid.z); const a = veil.air; a.uFlameI.value = fire.light.intensity; a.uFlameC.value.copy(fire.light.color); a.uBody.value.set(mid.x - long / 2, Math.max(0.05, long), mid.y, mid.z); land.uFar.value.set(mid.x, mid.y, mid.z, fire.light.intensity); land.uFarC.value.copy(fire.light.color);
    },
    /** Something of theirs has moved near the ground: the shadows are drawn again for the next picture (otherwise only now and then, as for a stand where nothing moves). */ moved() { stir = Math.max(stir, 1); },
    /** They have gone: the stand's own flame is in the probes again with the next step, and the rain is seen. */ leave() { if (guestFire) { guestFire = false; backL = 0; } rainSeen = 1; },
    /** How much of the rain is seen, 0 to 1: a camera that climbs with a rocket leaves it below when it reaches the cloud. 1 puts it back. */ rain(k: number) { rainSeen = Math.min(1, Math.max(0, k)); },
    /** The shadows of the sun are worked out round another place on the apron: its middle, and half its width, m. The next motor on the stand brings them home. */
    shadows(x: number, z: number, wide: number) { Object.assign(sun.shadow.camera, { left: -wide, right: wide, top: 0.7 * wide, bottom: -0.7 * wide }); sun.shadow.camera.updateProjectionMatrix(); sun.target.position.set(x, 1, z); sun.target.updateMatrixWorld(); sun.position.copy(look.sun).multiplyScalar(32).add(sun.target.position); stir = 4; },
    /** The light of the sun or the moon, so many times what the hour gives: a camera that follows something far up at night is opened for it. `clear`: 0 to 1, how far what it lights has come out above the rain cloud, where the sun or the moon shines as in dry weather. 1 and 0 put it back. */
    sunlight(k: number, clear = 0) { sun.userData.full ??= sun.intensity; const q = hourly(), c = rains ? Math.min(1, Math.max(0, clear)) : 0; if (k === 1 && c <= 0) { sun.intensity = sun.userData.full; sun.color.set(q.c); delete sun.userData.full; } else { sun.intensity = sun.userData.full * k * (1 + c * (HOURS[hour].sun / q.sun - 1)); if (rains) sun.color.set(q.c).lerp(dryC.set(HOURS[hour].c), c); } },
    /** The floodlights open wide, so that they light the whole apron under them, or close to the stand again. */
    flood(on: boolean) { for (const l of lamps) { if (on === (l.angle > 0.5)) continue; l.angle = on ? 1.02 : 0.36; l.penumbra = on ? 0.9 : 0.75; l.intensity *= on ? 2.2 : 1 / 2.2; } stir = 4; },
    /** The light of this hour: where the sun or the moon stands, the colours of sunlit and shaded cloud, and 0 for night, 1 for dusk, 2 for day. */ get look() { return look; }, get hour() { return hour; }, /** The light of the sky at this hour, as the smoke takes it. */ sky: smoke.u.uSky.value as THREE.Vector3, /** The wind, m/s. */ wind, /** The paint and the steel of the range. */ materials: M,
  };
  return {
    /** The people in the background (people.ts). */ people: people!, guests,
    /** The sight of the motor is needed, for the heat that soaks through it: the bank of smoke that a firing leaves thins away. */
    settle() { veil.part(); },
    /** The figure of a person: it goes before a motor is fired. */
    setFigure(v: boolean) { if (v !== person.visible) { person.visible = v; stir = 4; } }, get person() { return person.visible ? person.position : null; },
    /** After the graphics card has lost everything: the next setWorld works out the sky and what it lights again. */
    forget() { sky.forget(); veil.forget(); },
    scene, field, setDesign, setWorld, /** The boards of the range: whose it is. Null takes them down. */ sign, /** Something looks different now, such as letters whose font has come late. */ touch() { stir = 4; }, setExhaust, /** A case that burns through at time t, at a place on the motor, m. */ leak(v: { t: number; at: THREE.Vector3 } | null) { leakAt = v; }, /** After the burn: the moment of the firing that the section goes on showing, or null. */ hold(v: Frame | null) { held = v; }, cut: plume.section, cutU: plume.cutU, gasU: plume.gasU, see: plume.see, profile: plume.profile, setOpen, bore: (up: boolean) => motor.bore(open ? (up ? 1 : 0) : up ? 0 : 0.5), get size() { return K; }, get exposure() { return SEEN[hour].expo; }, get adapt() { return SEEN[hour].adapt; }, get lens() { const l = SEEN[hour]; return { vignette: l.vignette, bloom: { ...l.bloom, threshold: l.bloom.threshold * air() } }; }, /** The time of day: 0 night, 1 dusk, 2 day. */ get hour() { return hour; }, /** How much more or less of the light and dark inside the flame the camera at this seat keeps (seatLook in lib/game/seen.ts). */ set flameHold(v: number) { hold = v; }, /** Length of the flame, m. */ get reach() { return flameL; }, exit, smoke: { ...smoke, bake(r: THREE.WebGLRenderer, px: number) { smoke.bake(r, px); veil.warm(r); } }, reset, toWorld: (p: THREE.Vector3) => motor.group.localToWorld(p), get burst() { return burstDone; }, get power() { return power; }, get flash() { return flashK + (burstDone ? 0.45 * Math.sqrt(veil.embers.light) : 0); },
    sun, lamp: lamps[0], // shade.ts makes the shadows of these two on high and ultra
    bounce,
    quality(q: { mirror: boolean; mirrorSize: number; steps: number; density: number; fireShadow: boolean; shadow: boolean; bounce?: boolean }) {
      if (!!q.bounce !== bounce.on) { bounce.setOn(!!q.bounce); if (look.sun.lengthSq() > 0) rebounce(); }
      const level = q.density >= 1.3 ? 3 : q.fireShadow ? 2 : q.mirror ? 1 : 0; wood.quality(level); fineGround(level); rain.quality(level); sky.size([2048, 3072, 4096, 6144][level]); sky.u.uFine.value = level ? 1 : 0; const map = level > 2 ? 4096 : 2048; if (sun.shadow.mapSize.x !== map) { sun.shadow.mapSize.set(map, map); sun.shadow.map?.dispose(); sun.shadow.map = null; } stir = 4;
      mirrors = q.mirror; land.uWet.value = mirrors ? Math.max(0, wet) : 0; /* the lowest quality has no mirrored ground, and its wet ground stays as it was: no film */ mirror.visible = mirrors && land.uDamp.value > 0.2; mirror.getRenderTarget().setSize(...((n: number): [number, number] => [n, Math.round((TALL * n * 9) / 16)])(level === 1 ? 448 : q.mirrorSize)); plume.quality(Math.round(q.steps * 0.85)); flameSteps = Math.max(12, Math.round(q.steps * 0.5)); /* a guest's flame is seen from far */ /* the steps are closer together where the flame is, so fewer do */ density = q.density; veil.quality(q.steps > 60 ? 3 : q.steps > 36 ? 2 : q.steps > 20 ? 1 : 0); fire.light.castShadow = q.fireShadow; beaming(); lamps[0].castShadow = q.shadow;
    },
    /**
     * Advance by dt (s of motor time) to the time t after ignition, following a computed firing. Returns true at the instant of a burst. `real`: the time that has passed for the player, s. When a long burn is run through, dt is
     * longer than that: the motor, its thrust and its heat then go as fast as the clock, and what the air, the smoke and the flicker of the flame do goes on at its own pace, so that nothing flashes and no more smoke is made in a picture.
     */
    step(dt: number, t: number, f: Firing | null, Fref: number, calm: boolean, heat: Heat | null = null, real = dt) {
      const U = plume.u, own = Math.min(dt, real); U.uReach.value = run * SEEN[hour].long; if (!f || t < 0) ahead = high = steady = 0; else if (dt > own) ahead += dt - own; const at = t - ahead; // `at`: the time of the flicker
      if (heat && !burstDone && Math.abs(t - fieldT) > 0.03) { fieldT = t; field.set(heat, Math.max(0, t)); }
      if (leads) leads.visible = !burstDone; const em = veil.embers, burns = burstDone && em.light > 0.004 ? em.light ** 0.7 : 0; if (stir > 0 || burns > 0 || pieces.some((p) => !p.rest) || ++drawn % 40 === 0) { stir--; if (burns) fire.at(em, em.r); else fire.lie(exit, (U.uReach.value * (power ? U.uGrow.value : 1) * design.exitD) / 2000); /* the light moves only when its shadow is drawn again */ sun.shadow.needsUpdate = lamps[0].shadow.needsUpdate = fire.light.shadow.needsUpdate = true; }
      clock.value = (clock.value + own) % 600; field.u.uFire.value.set(exit.x + 0.6, AXIS, 0, power);
      let hit = false; const now = f ? frameAt(f, t) : null, on = !!f && t >= 0 && !burstDone && t < f.burnTime;
      if (f?.burst && !burstDone && t >= f.burst.t) { loose = f.weakest === 'closure'; burst(); hit = true; }
      // the thrust rises over about a tenth of a second and dies away over a few tenths: eased for the eye, not computed
      const want = on && !hit ? Math.min(1.5, now!.F / Fref) * Math.min(1, t / 0.12) : 0; power += (want - power) * (1 - Math.exp(-dt * (burstDone ? 60 : want > power ? 30 : 7))); if (power < 0.001) power = 0;
      trace.step(dt, calm ? 0 : own, power, thick, exit.x, motor.exitX, K);
      const flick = calm ? 1 : 1 + 0.1 * Math.sin(at * 61) * Math.sin(at * 37.3) + 0.06 * Math.sin(at * 143);
      if (f && t >= 0) { const over = t >= f.burnTime && !f.burst, kept = over ? held : null; web = kept ? kept.y : now!.y + (over ? 1 : 0); webs = (kept ?? now!).webs; glow = burstDone || over ? 0 : Math.min(1, power * 1.5) * 0.6; motor.setWeb(web, glow, webs); if (design.ends && Math.abs(web - roomAt) > 1) { roomAt = web; plume.room(roomOf(web)); } if (Math.abs(web - lanesAt) > 0.15 && isLoose(design)) lanes(web); } else web = -1;
      // a weak chamber gives a short, cooler flame that flutters: the end of the burn, or a motor that hardly burns
      const see = SEEN[hour], lit_ = Math.min(1, flame.bright / prop.glow), weak = t < 0.4 ? 0 : now && t < f!.burnTime ? Math.min(1, Math.max(0, (1.6 - now.p) / 1.2)) : 1;
      if (now && on && fieldP > 0) fieldF = thrustOf(design, fieldP, now.throat, outsideP) / Fref; const full = fieldF > 0 ? Math.min(1.15, power / fieldF) : power; // the drawn flow is that of a pressure of this burn, and as long as that pressure makes it. Only below the lowest pressure that was solved, as the motor lights and as it dies, the same flow is drawn smaller, as the thrust says
      U.uCool.value = weak * 0.8; U.uRag.value = 1 + 1.1 * weak; U.uGrow.value = Math.max(0.1, full) ** 0.4 * (calm ? 1 : 1 + 0.03 * Math.sin(at * 53) + 0.22 * weak * Math.sin(at * 47) * Math.sin(at * 29.3)); const bright = flameLight(hour, U.uClean.value, calm); U.uGain.value = bright.gain; U.uKeep.value = keptAt(bright.keep, hold); U.uWarm.value = see.warm; U.uAir.value = air(); smoke.u.uAir.value = air() * see.lit; flameL = (U.uReach.value * U.uGrow.value * design.exitD) / 2000; veil.u.uReach.value = burstDone ? 0.002 : Math.max(0.4, flameL); veil.u.uBurn.value = [5.5, 4.4, 2.2][hour] * see.gain; /* by day a dull glow is lost in the light of the sky */ veil.shadeU.uK.value = see.shade; sparks.u.uGain.value = see.spark * air();
      // after a boost a low thrust that holds its level is a whole flame, only a smaller one. One that falls away gets thin
      const part = (x: number) => Math.min(1, Math.max(0, x)); high = Math.max(high, power); steady += (power - steady) * (1 - Math.exp(-dt / 0.5)); const holds = now && on && now.p > 1.5 && steady > 0 ? part((power / steady - 0.85) / 0.12) * part((0.75 - power / high) / 0.15) : 0; plume.set(power, at + 20, !f || (!!held && t >= f.burnTime), Math.max(power, 0.5 * holds)); land.uShake.value = Math.min(1, power * Math.max(0, K - 0.8) / 3.2); fire.light.intensity = 105 * lightOf(K) * (power * flick * flame.bright + (burstDone ? prop.glow * BALL * burns * (0.6 + 0.4 * flick) : 0)) * see.light; if (bounce.on) { if (!burstDone && !guestFire && Math.abs(flameL / (backL || 1e-3) - 1) > 0.3) { backL = flameL; bounce.flameAt([[exit.x + 0.06 * flameL, exit.y, exit.z], [exit.x + 0.92 * flameL, exit.y, exit.z]]); } bounce.fire(fire.light.color, burstDone ? 0 : fire.light.intensity); bounce.work(5); } // the flame's light off the ground and the walls: where the flame lies, and how bright it is now
      { const L = Math.max(0.3, flameL), [a, u, z] = calm ? [0.46, 0, 0] : wander(at); if (burns) shine.set(em.x, em.y, em.z); else shine.set(exit.x + a * L, exit.y + u * L, z * L); wood.step(calm ? 0 : own, calm ? 0 : sway, Math.min(1, power * lightOf(K) * flame.bright), shine, fire.light.intensity, fire.light.color); land.uFar.value.set(shine.x, shine.y, shine.z, fire.light.intensity); land.uFarC.value.copy(fire.light.color); } // the wood, lit from where the flame is brightest at this moment
      flashK *= Math.exp(-dt * 16); flash.intensity = (calm ? 160 : 420) * flashK; smoke.u.uFlash.value = (calm ? 3 : 6) * flashK;
      ember.step(own, hour, power, see.gain * air(), see.expo, flashK < 0.001 && !burstDone, exit, K, flameL);
      blaze.visible = flashK > 0.01; (blaze.material as THREE.ShaderMaterial).uniforms.uK.value = (calm ? 7 : 34) * flashK * air(); (blaze.material as THREE.ShaderMaterial).uniforms.uSize.value = sizeOf(design) * (3.6 - 0.8 * flashK); smoke.u.uGlow.value = (power * flick * lit_ + 0.5 * burns) * see.smoke; { const a = veil.air; a.uFlameI.value = fire.light.intensity; a.uFlameC.value.copy(fire.light.color); a.uBody.value.set(exit.x + 0.06 * flameL, Math.max(0.05, 0.86 * flameL), exit.y, exit.z); if (burns) a.uBody.value.set(em.x - em.r, 2 * em.r, em.y, em.z); } beamM.uniforms.uK.value = beams * (1 + 0.6 * Math.min(1, veil.count() / 300));
      if (power > 0.03) {
        // where the flame ends, what is left of it is smoke. It is thin while it is fast, and gathers further down the range
        // warm smoke climbs once the jet has let go of it, as fast as the heat of the motor says (liftOf): the parcels have a part each of that heat, so the cloud is drawn out upwards as it goes
        const Q = now ? heatFlow(design, jetOf(design, now.p, now.throat, outsideP)) : 0, blow = wind.length(), much = 0.42 * thick ** 0.65 * K * Math.min(1, power * 1.6, 0.05 + t / 0.35), push = Math.min(1, power / 0.35) ** 0.7; // push: as the motor dies its jet throws the smoke less far, so the last of it stays near the stand
        emitV += thick > 0.02 ? own * 56 : 0; while (emitV > 1) { emitV--; const x = Math.max(0.5, flameL / K) * (0.66 + 0.9 * (seat = (seat + 0.618034) % 1) ** 1.5), w = 0.06 + 0.055 * x; veil.add({ x: exit.x + x * K, y: AXIS + g(w * K), z: g(w * K), vx: (34 * push) / (1 + 0.26 * x) + g(5), vy: g(1.8) - 0.5, vz: g(2.2), r: (0.12 + 0.085 * x + 0.12 * rand()) * K, grow: (0.7 + 0.8 * rand()) * Math.sqrt(K), m: much * (0.5 + rand()), life: 7 + rand() * 9, soot: 0, lift: liftFirst(Q, blow, 0.3 + 1.4 * rand()) }); }
        // and some of it stays: what the jet sheds at its edge and what scrubs along the ground gives its heat away, lies low, where the air is slow, and thins as the wind takes it. A bank of it is still there half a minute after a firing, and gone after a minute and a quarter
        emitB += thick > 0.02 ? own * 10 * Math.max(0, 1 - veil.banked() / BANK) : 0; while (emitB > 1) { emitB--; const far = (9 + 14 * rand()) * K ** 0.7 * Math.max(0.4, push), w = 0.6 * Math.sqrt(K) + 0.09 * far; veil.add({ x: exit.x + far, y: (0.25 + 0.9 * rand()) * Math.min(AXIS, 0.6 + 0.4 * K), z: g(w), vx: (0.8 + 3.5 * rand()) * push, vy: 0.3 * rand(), vz: g(1.2), r: (0.7 + 0.6 * rand()) * K ** 0.7, grow: 0.16 + 0.22 * rand(), m: 3 * much * (0.6 + 0.8 * rand()), life: 45 + 30 * rand(), soot: 0, rise: 0.01 + 0.07 * rand(), bank: true }); } // it is shed where the jet has slowed and reached the ground, well past the flame, so that the picture of the burn keeps the long streak of the jet
        if (!lit) { lit = true; veil.stand(exit, K, wind); // the puff of the igniter, and what the first blow of the jet lifts from the ground
          for (let i = 0; i < 26; i++) { const a = rand() * 6.283, v = rand() * 3; veil.add({ x: exit.x + (0.2 + rand() * 0.8) * K, y: AXIS, z: 0, vx: 3 + 26 * rand() ** 1.5, vy: Math.cos(a) * v, vz: Math.sin(a) * v, r: (0.14 + rand() * 0.14) * K, grow: 1.1 + rand(), m: (0.06 + 0.16 * rand()) * K, life: 2 + rand() * 3, soot: 0.12 * rand() }); }
          for (let i = 0; i < 100 * Math.min(1, density); i++) { const s = 0.003 + 0.010 * rand() ** 2; grit.add(exit.x + (0.8 + 4.6 * rand()) * K, 0.006, g(0.55) * K, 1.5 + rand() * 9, 0.5 + 4.2 * rand() ** 2, g(2.4), s); } }
        if (rains) { emitW += own * 34 * Math.min(1, power * 2); const x0 = (AXIS / 0.15) * (0.8 + 0.2 * Math.min(1, K)); while (emitW > 1) { emitW--; const q = rand(), w = 0.4 + (0.05 + 0.10 * q) * x0; veil.add({ x: exit.x + x0 * (0.36 + 1.2 * q), y: 0.10 + 0.12 * rand(), z: g(w), vx: (5 + 9 * rand()) * (1.2 - 0.5 * q), vy: 0.5 + 0.9 * rand(), vz: g(3.2), r: (0.16 + 0.18 * rand()) * Math.sqrt(K), grow: (0.8 + 0.8 * rand()) * Math.sqrt(K), m: 1.3 * K * Math.min(1, power) * (0.4 + rand()), life: 2.4 + 3.5 * rand(), soot: 0, rise: 0.75 }); } } // where the jet reaches the wet ground, the water goes up as steam and spray
        if (t < 0.7) { emitD += own * 90; while (emitD > 1) { emitD--; veil.add({ x: exit.x + (1.2 + 4.6 * rand()) * K, y: 0.25, z: g(0.5) * K, vx: 3 + rand() * 9, vy: 0.4 + rand() * 1.1, vz: g(3.6), r: (0.16 + 0.16 * rand()) * K, grow: 0.9 + 0.7 * rand(), m: 0.30 * K * Math.min(1, t / 0.2) * (1 - t / 0.8), life: 2 + rand() * 3, soot: rains ? 0 : 0.5, rise: 0 }); } }
        // sparks: few from a clean propellant, more from a smoky one. They leave the edge of the flame slowly, fall, and bounce on the concrete
        emitK += own * (14 + 520 * prop.ash) * density * Math.min(1, K / 0.4) * Math.min(1, power * 2); while (emitK > 1) { emitK--; const x = flameL * (0.06 + 0.85 * rand()), a = rand() * 6.283, w = (0.05 + 0.06 * Math.min(1, x / flameL + 0.3)) * K, v = 0.6 + 2.6 * rand() ** 2; sparks.add(exit.x + x, AXIS + w * Math.cos(a), w * Math.sin(a), 2 + 9 * rand() ** 2, v * Math.cos(a), v * Math.sin(a), 0.25 + 1.3 * rand() ** 2, 0.0012 + 0.0022 * rand() ** 2); }
      }
      if (alight && !on && !burstDone && f && t >= f.burnTime && thickest > 0.02) for (let i = 0; i < 22; i++) { const far = (0.3 + 5.5 * rand() ** 1.3) * K ** 0.7; veil.add({ x: exit.x + far, y: AXIS * (0.45 + 0.7 * rand()), z: g(0.25 + 0.12 * far), vx: 0.4 + 2.2 * rand(), vy: g(0.3), vz: g(0.5), r: (0.5 + 0.5 * rand()) * K ** 0.7, grow: 0.2 + 0.25 * rand(), m: 0.5 * thickest ** 0.65 * K * (0.5 + rand()), life: 25 + 30 * rand(), soot: 0, rise: 0.02 + 0.13 * rand(), bank: true }); } // the last of the gas leaves a chamber that is emptying: it rolls out of the nozzle without a jet to carry it, and hangs before the stand until the wind has it
      alight = on; if (on) thickest = Math.max(thickest, thick);
      if (!(power > 0.03) && f && !burstDone && t > 1 && t < f.burnTime + 14) { // the hot insulation still smokes after the burn
        const k = Math.min(1, 1 - (t - f.burnTime) / 14); emitS += own * 60 * density; while (emitS > 1) { emitS--; smoke.add({ x: exit.x + 0.02, y: AXIS + 0.02 + g(0.03) * K, z: g(0.03) * K, vx: 0.7 * k + rand() * 0.4, vy: 0.5, vz: g(0.16), size: (0.03 + rand() * 0.02) * K, grow: 0.26, life: 0.9 + rand() * 1.5, heat: 0, alpha: 0.085 * k, calm: 0.35 }); }
        emitV += own * 22; while (emitV > 1) { emitV--; const w = Math.min(1, K / 0.4); veil.add({ x: exit.x + (0.30 + 0.5 * rand()) * w, y: AXIS + (0.4 + 0.6 * rand()) * w, z: g(0.3) * w, vx: 0.6 * k + g(0.4), vy: 0.5 + g(0.3), vz: g(0.4), r: (0.2 + 0.2 * rand()) * w, grow: (0.3 + 0.5 * rand()) * w, m: (rains ? 0.06 : 0.034) * k * K * rand(), life: 4 + 4 * rand(), soot: 0, rise: 0.4 }); }
      }
      const h = Math.min(dt, 1 / 50), k = Math.max(1, Math.ceil(dt / h)); for (let i = 0; i < k; i++) stepPieces(pieces, dt / k);
      for (const c of chunks) { c.p.hot -= dt; c.p.mesh.visible = c.p.hot > 0; c.p.mesh.scale.setScalar(Math.max(0.02, c.p.hot / c.life)); /* it burns from all sides, until nothing is left */ c.m.emissiveIntensity = Math.max(0, Math.min(9, c.p.hot * 5) * air()); if (c.p.hot <= 0 || !c.p.rest) continue; const q = c.p.mesh.position, z = (c.R * c.p.hot) / c.life;
        if (rand() < own * 26 * density) smoke.add({ x: q.x + g(0.8 * z), y: q.y + 1.2 * z, z: q.z + g(0.8 * z), vx: g(0.2), vy: 0.9, vz: g(0.2), size: 0.02 + 2 * z, grow: 0.06, life: 0.3 + 0.25 * rand(), heat: 1.5, alpha: 0.85, tone: [0.3, 0.25, 0.2] }); // a small flame where it lies; in the air it leaves a trail
        if (rand() < dt * 6 * density) smoke.add({ x: q.x, y: q.y + 3 * z, z: q.z, vx: g(0.3), vy: 1, vz: g(0.3), size: 0.05, grow: 0.3, life: 1.6 + rand() * 2.4, heat: 0.34, alpha: 0.26, tone: [0.3, 0.29, 0.28] }); }
      if (burstDone) { since += own; emitR += own * smoulders(since); const from = motor.group.position.x + (loose ? design.grainLength / 2000 : -0.3 * design.grainLength / 1000); while (emitR > 1) { emitR--; veil.add(wreckOf(rand, since, { x: from, y: AXIS, z: 0 }, ball.R)); } } // the wreck smokes for half a minute
      const thru = !!leakAt && !!f && t >= leakAt.t && !burstDone, left = thru ? (t < f!.burnTime ? 1 : Math.exp(-(t - f!.burnTime) / 2.5)) : 0; leak.visible = left > 0.02;
      if (leak.visible) {
        const s = design.caseOd / 200, warm = Math.min(1, (t - leakAt!.t) / 0.4); motor.group.updateMatrixWorld(); leak.position.copy(leakAt!.at); motor.group.localToWorld(leak.position); leak.material.color.setRGB(7 * air(), 3.2 * air(), 1.2 * air()); leak.scale.setScalar(0.34 * s * left * warm * (calm ? 1 : 1 + 0.12 * Math.sin(at * 47)));
        if (left === 1) { emitL += own * 60 * density; while (emitL > 1) { emitL--; sparks.add(leak.position.x + g(0.02), leak.position.y, leak.position.z + g(0.02), g(1.4), 2 + rand() * 4, 1 + g(2), 0.2 + rand() * 0.6, 0.002 + rand() * 0.003); if (rand() < 0.4) smoke.add({ x: leak.position.x, y: leak.position.y + 0.03, z: leak.position.z, vx: g(0.5), vy: 1.6 + rand(), vz: g(0.5), size: 0.04 * s, grow: 0.7, life: 1.6 + rand() * 1.6, heat: 0.25 * rand(), alpha: 0.3 }); } }
      }
      veil.jet(power > 0.03 || burstDone); smoke.step(own, wind); veil.step(own, wind); sparks.step(own); grit.step(own); trails.step(own, wind);
      if (rains ? wet < 1 : wet > 0) { wet = wetter(wet, rains, own); land.uWet.value = mirrors ? wet : 0; bounce.wet(wet); land.uDamp.value = Math.max(dampNow, wet); mirror.visible = mirrors && land.uDamp.value > 0.2; } // things get wet in the rain and dry after it (wetter)
      if (rains) rain.group.visible = !plume.cut.visible && rainSeen > 0; /* the colours of the flow are to be read */ if (rain.on) { const fall = calm ? 0 : own; /* who asked for less movement sees the rain as in a photograph */ rain.step(fall, air() * rainSeen); veil.fall.set(wind.x, wind.z, rain.u.uT.value, 1); land.uTime.value = (land.uTime.value + fall) % 600; }
      const armed = !!f && t < f.burnTime + 3, blink = armed && Math.sin(at * 7) > 0; beacon.intensity = blink ? [5, 2.4, 0.25][hour] : 0; /* in the sun a lamp colours nothing round it */ beaconM.color.setRGB(blink ? 9 : 0.12, blink ? 0.7 : 0.01, blink ? 0.3 : 0.01);
      people!.step(dt, t, f, real);
      return hit;
    },
    draw(cam: THREE.Camera, tall = 540) { bounce.ready(); if (rain.on) rain.draw(tall, SEEN[hour].shutter); veil.draw(cam); smoke.draw(cam); sparks.u.uTall.value = tall; sparks.draw(SEEN[hour].shutter); },
  };
}
