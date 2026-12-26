// The people in the machine hall in the picture (lib/game/hallcrew.ts says where they are): their light, what they hold, and which of the two casts plays. The figures are those of the range (crew.ts).
import * as THREE from 'three';
import { aisleCast, jokeOf, laneCast, type Desk, type HallCast, type Joke, type Prop } from '../../lib/game/hallcrew.ts';
import type { HallPlan, StationKey } from '../../lib/game/hallplan.ts';
import { PARTS, smooth } from '../../lib/game/gait.ts';
import { makeCrew, type Lit } from '../crew.ts';

const MOST = 7, FADE = 0.45, STILL = 4, NEAR = 4.2; // s in which one cast takes the place of the other; the moment at which they stand for somebody who asked for less movement; m from the camera at which nobody dances
/** Boxes and rods, each corner with its tone. */
const pile = () => { const P: number[] = [], N: number[] = [], T: number[] = [], put = (g: THREE.BufferGeometry, tone: number, at: readonly number[], turn: readonly [number, number, number] = [0, 0, 0]) => { const q = g.toNonIndexed().applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)).setPosition(at[0], at[1], at[2])); P.push(...q.attributes.position.array); N.push(...q.attributes.normal.array); for (let i = 0; i < q.attributes.position.count; i++) T.push(tone); g.dispose(); q.dispose(); };
  return { box: (tone: number, w: number, h: number, d: number, at: readonly number[]) => put(new THREE.BoxGeometry(w, h, d), tone, at), rod: (tone: number, r: number, l: number, at: readonly number[], turn?: readonly [number, number, number], seg = 7) => put(new THREE.CylinderGeometry(r, r, l, seg), tone, at, turn), done: () => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(P, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)).setAttribute('tone', new THREE.Float32BufferAttribute(T, 1)) }; };
export function makeFolk(scene: THREE.Scene, sunWay: THREE.Vector3) {
  const crew = makeCrew(2 * MOST), u = crew.u, group = new THREE.Group(); group.name = 'folk'; group.add(crew.group); scene.add(group); u.uTone.value.setRGB(0.040, 0.043, 0.048); u.uSky.value.setRGB(0.42, 0.45, 0.50); u.uLow.value.setRGB(0.22, 0.21, 0.19); u.uRim.value = 0.012; const fog = scene.fog as THREE.FogExp2; u.uFog.value.copy(fog.color); u.uDens.value = fog.density;
  // the broom with its head on the floor, the tube, and the trolley with its handle at 0
  const b = pile(); b.rod(5, 0.014, 1.33, [0, 0.69, 0], undefined, 6); b.box(2.4, 0.34, 0.07, 0.06, [0, 0.035, 0]); const t = pile(); t.rod(4.2, 0.055, 3, [0, 0, 0], [0, 0, 0], 12);
  const c = pile(); c.box(3, 0.56, 0.04, 0.95, [0, 0.20, 0.52]); c.box(2, 0.50, 0.03, 0.16, [0, 0.15, -0.09]); for (const x of [-0.22, 0.22]) { c.rod(4, 0.014, 0.80, [x, 0.60, 0.05], undefined, 6); for (const z of [0.12, 0.90]) c.rod(1.2, 0.065, 0.04, [x, 0.065, z], [0, 0, Math.PI / 2], 9); } c.rod(4, 0.014, 0.46, [0, 1.0, 0.05], [0, 0, Math.PI / 2], 6); c.box(7, 0.42, 0.30, 0.36, [0, 0.37, 0.34]); c.rod(6, 0.09, 0.46, [0, 0.31, 0.76], [0, 0, Math.PI / 2], 12);
  const M = new THREE.ShaderMaterial({ uniforms: { ...u, uWay: { value: sunWay }, uKey: { value: new THREE.Color() }, uSeen: { value: 1 } }, vertexShader: 'attribute float tone; varying vec3 vN, vW; varying float vTone; void main(){ vec4 p = modelMatrix * vec4(position, 1.0); vN = mat3(modelMatrix) * normal; vW = p.xyz; vTone = tone; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: 'uniform vec3 uSky, uLow, uFog, uTone, uWay, uKey; uniform float uDens; varying vec3 vN, vW; varying float vTone; void main(){ vec3 N = normalize(vN); float f = uDens * length(cameraPosition - vW); vec3 c = uTone * vTone * (uKey * max(dot(N, uWay), 0.0) / 3.14159 + mix(uLow, uSky, 0.5 + 0.5 * N.y)); gl_FragColor = vec4(mix(uFog, c, exp(-f * f)), 1.0); }' });
  const thing = (g: THREE.BufferGeometry, name: string) => { const m = new THREE.Mesh(g, M); m.name = name; m.visible = m.matrixAutoUpdate = m.frustumCulled = false; m.raycast = () => {}; group.add(m); return m; }, things: Record<Prop['kind'], THREE.Mesh> = { broom: thing(b.done(), 'broom'), tube: thing(t.done(), 'tube'), trolley: thing(c.done(), 'trolley') };
  const UP = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3(), turn = new THREE.Quaternion(), yaw = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), at = new THREE.Vector3(), key = new THREE.Color(1, 0.94, 0.85), lit: Lit = { key: new THREE.Color(), way: sunWay.clone(), patch: 0.75 };
  const lay = (q: Prop) => { const m = things[q.kind]; at.set(...q.at); yaw.setFromAxisAngle(UP, q.h); if (q.kind !== 'trolley') turn.setFromUnitVectors(UP, dir.set(...q.to)).multiply(yaw); else turn.copy(yaw); m.matrix.compose(at, turn, one); m.matrixWorld.copy(m.matrix); m.visible = true; };
  let cast: HallCast | null = null, what = '', T = 0, clock = 0, seed = 0, turnOf = 0, many = MOST, calm = false, fade = 1; const J = new Float32Array(PARTS.many * MOST), G = new Float32Array(PARTS.many * MOST); let had = 0, ghosts = 0, joke: Joke | 'aisle' = 'plain';
  return {
    group, crew, /** How many of them there are at most. */ set many(n: number) { many = n; }, /** They stand still. */ set quiet(v: boolean) { calm = v; }, /** Which jokes come first. */ set luck(n: number) { seed = n; },
    /** `wide`: all of the hall is looked at. `busy`: the plan is played, and all of them work. */
    step(dt: number, plan: HallPlan, at_: StationKey, wide: boolean, busy: boolean, cam: THREE.Vector3, dim: number, desk?: Desk) {
      const id = `${wide ? 'all' : ''}${at_}${plan.bay}${busy}`; T += dt; clock = (clock + (calm ? 0 : dt)) % 3600; const n = cast ? Math.floor(T / cast.round) : 0;
      if (id !== what || (!wide && n !== turnOf)) { const other = id !== what; if (other) { G.set(J); ghosts = had; fade = 0; T = 0; if (what) seed++; } what = id; turnOf = other ? 0 : n; joke = wide ? 'aisle' : busy || calm ? 'plain' : jokeOf(at_, seed, turnOf); cast = wide ? aisleCast(plan, at_, desk) : laneCast(plan, at_, joke as Joke); }
      fade = Math.min(1, fade + dt / FADE); const now = calm ? STILL : T; crew.begin(); for (const m of Object.values(things)) m.visible = false; had = Math.min(many, cast!.many, MOST); lit.key.copy(key).multiplyScalar(1.7 * dim); M.uniforms.uKey.value.copy(lit.key);
      for (let i = 0; i < had; i++) { const o = PARTS.many * i, m = cast!.now(i, now).m; cast!.draw(J, o, i, now, clock, Math.hypot(m.x - cam.x, m.z - cam.z) < NEAR); if (J[o + PARTS.board] && cast!.prop(i, now)) J[o + PARTS.board] = 0; crew.add(J, o, smooth(0, 1, fade), lit); const q = fade > 0.5 ? cast!.prop(i, now) : null; if (q) lay(q); }
      if (fade < 1) for (let i = 0; i < ghosts; i++) crew.add(G, PARTS.many * i, 1 - smooth(0, 1, fade), lit); crew.done(null); group.visible = had > 0 || fade < 1;
    },
    /** For the tests with pictures. */ get now() { return { what, T, joke, count: crew.count }; }, set time(v: number) { T = v; },
  };
}
