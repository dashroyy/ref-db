// The people at the range in the picture (lib/game/crew.ts says where they are at each moment): who is dealt when, their light, what they hold, the doors that they open, the room behind these, and who looks
// out of the windows.
import * as THREE from 'three';
import { makeCrew, type Lit } from './crew.ts';
import { makeKit } from './kit.ts';
import { makeNotice } from './notice.ts';
import { makeThings } from './things.ts';
import { makeRange, DOOR, DOORS, HOUSES, MOST, SIREN, shutFrom, type Fired, type Ground, type Head, type RangeCrew, type Troop } from '../lib/game/crew.ts';
import { diceOf, makeDealer, type Dealer } from '../lib/game/deal.ts';
import { PARTS, smooth } from '../lib/game/gait.ts';
import type { Firing } from '../lib/game/motor.ts';
import { sameSite, type Roof } from '../lib/game/site.ts';
import { SKITS } from '../lib/game/skits.ts';
import type { Env } from '../lib/game/stage.ts';

const EARLY = 26, STILL = 2, FADE = 0.3, RIM = 0.09; // s that a deal has gone on at most when it is first seen; the moment at which they stand still; s in which a figure comes or goes when the clock has jumped; how much more light their edges catch from the lamps at night
/** `steel`: the paint of the doors. `lamps`: the posts. `look`: tells the windows who stands behind them. */
export function makePeople(scene: THREE.Scene, steel: THREE.Material, lamps: readonly THREE.SpotLight[], look: (list: readonly Head[]) => void) {
  const crew = makeCrew(2 * MOST + 1), held = makeThings(crew.u), notice = makeNotice(); crew.group.position.set(0, 0, 0); scene.add(crew.group); held.mesh.name = 'held'; crew.group.add(held.mesh);
  // the leaves are one piece of geometry, whose corners go round their hinges when a door moves
  const kit = makeKit(); for (const { x, z } of DOORS) { kit.box('leaf', 0x4f5f63, DOOR.wide, 2.02, 0.06, [x, 1.05, z + 0.01]); kit.box('leaf', 0x23282b, 0.05, 0.14, 0.05, [x + 0.36, 1.02, z + 0.06]); } const { leaf } = kit.done();
  const rest = leaf.attributes.position.array.slice() as Float32Array, flat = leaf.attributes.normal.array.slice() as Float32Array, each = rest.length / 3 / DOORS.length, paint = (steel as THREE.MeshStandardMaterial).clone(), leaves = new THREE.Mesh(leaf, paint); leaves.receiveShadow = true; leaves.matrixAutoUpdate = false; leaves.frustumCulled = false; scene.add(leaves);
  const swing = (d: number, k: number) => { const p = leaf.attributes.position as THREE.BufferAttribute, n = leaf.attributes.normal as THREE.BufferAttribute, a = -1.75 * k, c = Math.cos(a), s = Math.sin(a), hx = DOORS[d].x - DOOR.wide / 2, hz = DOORS[d].z + 0.04; for (let i = d * each; i < (d + 1) * each; i++) { const x = rest[3 * i] - hx, z = rest[3 * i + 2] - hz, u = flat[3 * i], w = flat[3 * i + 2]; p.setXYZ(i, hx + x * c + z * s, rest[3 * i + 1], hz + z * c - x * s); n.setXYZ(i, u * c + w * s, flat[3 * i + 1], w * c - u * s); } p.needsUpdate = n.needsUpdate = true; };
  // the passage behind the front: only there while a door is open
  const room = new THREE.Group(), glow = { value: 0 }, sky = { value: new THREE.Color() }, roomM = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { uGlow: glow, uSky: sky }, vertexShader: 'varying vec3 vP, vN; void main(){ vP = (modelMatrix * vec4(position, 1.0)).xyz; vN = -normal; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }', fragmentShader: `uniform float uGlow; uniform vec3 uSky; varying vec3 vP, vN; void main(){ float e = 0.0, s = 0.0; ${DOORS.map((d) => `{ vec3 l = vec3(${(d.x + 0.5).toFixed(2)}, 2.3, ${(d.z - 0.85).toFixed(2)}) - vP; float d2 = dot(l, l) + 0.05; e += max(dot(l, vN), 0.0) / (d2 * sqrt(d2) + 0.2) + 0.05 / d2; vec3 o = vec3(${d.x.toFixed(2)}, 1.0, ${d.z.toFixed(2)}) - vP; s += 1.0 / (1.0 + 2.5 * dot(o, o)); }`).join(' ')} vec3 c = (vN.y > 0.5 ? vec3(0.16, 0.15, 0.14) : vec3(0.42, 0.40, 0.36)); gl_FragColor = vec4(c * (uGlow * vec3(1.0, 0.70, 0.36) * (0.5 * e + 0.12) + uSky * 0.5 * s), 1.0); }` });
  for (const h of new Set(DOORS.map((d) => d.house))) { const [x, z, w, d] = HOUSES[h], b = new THREE.Mesh(new THREE.BoxGeometry(2 * w - 0.38, 2.42, DOOR.deep - 0.04), roomM); b.position.set(x, 1.215, z + d - 0.2 - DOOR.deep / 2); room.add(b); } room.visible = false; scene.add(room); room.updateMatrixWorld(true); for (const b of room.children) b.matrixAutoUpdate = false;

  let ground: Ground | null = null, plan: RangeCrew | null = null, roof: Roof | null = null, src: Troop | null = null, fired: Fired | null = null, at = 0, was: Firing | null = null, fresh = false, many = MOST, cut = false, calm = false, clock = 0, shown = false, luck = 1, dealer: Dealer = makeDealer(), losses = 0, medal = false, dice = diceOf(1), ear: ((kind: 'step' | 'door', x: number, z: number) => void) | null = null; const strides = new Int32Array(MOST); const opened = DOORS.map(() => -1);
  const env: Env = { hour: 0, wind: 1, rain: false, mood: '' }, of = () => ({ seed: luck++, n: src!.n, env, dealer });
  /** Other people, other places, other things to do: as if they had been at it for a while. */
  const again = () => { dice = diceOf(luck); const n = Math.max(1, many - Math.floor((many > 4 ? 3.4 : 1.7) * dice() ** 1.4)); fired = null; env.mood = medal ? 'medal' : ''; medal = false; src = plan!.deal({ seed: luck++, n, env, dealer, acts: !calm }); at = calm ? STILL : env.mood ? 0 : EARLY * dice(); cut ||= shown; notice.again(); };
  const J = new Float32Array(PARTS.many * MOST), arm = new Float32Array(PARTS.many), ghosts = new Float32Array(PARTS.many * MOST), there = new Array<boolean>(MOST).fill(false), gone = new Array<boolean>(MOST).fill(false); let fade = 1;
  const lit: Lit = { key: new THREE.Color(), way: new THREE.Vector3(), patch: 0.6 }, sun = { way: new THREE.Vector3(0, 1, 0), color: new THREE.Color(), hard: false }, C = new THREE.Color(), v = new THREE.Vector3(), aim = new THREE.Vector3(); let night = 0;
  /** The light on somebody who stands at x, z: the sun, unless the roof is over them, the lamps on the posts and those over the doors. */
  const light = (x: number, z: number) => {
    let shade = 0; if (roof) { const k = 1.6 / Math.max(0.15, sun.way.y), rx = x + sun.way.x * k, rz = z + sun.way.z * k; shade = smooth(-0.3, 0.3, Math.min(rx - roof.x0, roof.x1 - rx, rz + roof.z, roof.z - rz)); }
    lit.key.copy(sun.color).multiplyScalar(1 - 0.95 * shade); lit.way.copy(sun.way).multiplyScalar(lit.key.g + 1e-4); lit.patch = (sun.hard ? 0.82 : 0.6) * (1 - (sun.hard ? 0.8 : 0) * shade);
    if (night > 0) { for (const l of lamps) { if (!l.visible) continue; v.copy(l.position).sub(aim.set(x, 1.1, z)); const d = v.length(), side = v.dot(aim.copy(l.position).sub(l.target.position).normalize()) / d, e = (l.intensity * smooth(Math.cos(l.angle), Math.cos(l.angle * (1 - l.penumbra)), side)) / (d * d); if (e < 0.01) continue; lit.key.add(C.copy(l.color).multiplyScalar(e)); lit.way.addScaledVector(v, e / d); }
      for (const q of DOORS) { v.set(q.x - x, 1.2, q.z + 0.3 - z); const d2 = v.lengthSq() + 0.3, e = (9 * night) / d2; if (e < 0.02) continue; lit.key.add(C.setRGB(1, 0.72, 0.42).multiplyScalar(e)); lit.way.addScaledVector(v, e / Math.sqrt(d2)); } }
    lit.way.normalize(); return lit;
  };
  return {
    group: crew.group, crew, /** What stands on the range now. The ways are laid out again only when it is another place. */
    place(g: Ground, r: Roof) { roof = r; if (ground && Math.abs(ground.exit - g.exit) < 0.01 && Math.abs(ground.R - g.R) < 0.01 && sameSite(ground.site, g.site)) return; ground = g; plan = null; },
    /** A motor will be fired, or the one that was is taken off the stand. */ mark() { fresh = true; }, /** Told of each step of somebody who runs, and of the last door that shuts. */ set ear(f: typeof ear) { ear = f; }, /** Who plays which part when the siren sounds: another draw for each firing. */ set luck(n: number) { luck = n; },
    /** How many of them there are at most. */ set many(n: number) { if (n === many) return; if (!fired || !n || !many) src = fired = null; many = n; cut = shown; }, get many() { return many; }, /** They stand far back and do not move: for somebody who asked for less movement. */ set quiet(v: boolean) { if (v !== calm) { calm = v; if (!fired) src = null; } },
    /** The range is entered: others are there. */ enter() { if (!fired || at > fired.opens) src = fired = null; }, /** A batch was taken, with a medal. They hear of it when they next come out, or at once. */ cheer() { if (fired) { env.mood = 'medal'; fired.troupe(at)?.[0].soon(); } else medal = true; }, /** What they have played lately. */ set dealer(d: Dealer) { dealer = d; }, /** The camera, for whoever notices that it looks at them. */ set eye(c: THREE.Camera) { notice.eye = c; },
    /** Night, dusk or day: the sun, the light of the sky, how much the lamps give, and the haze. */
    world(q: { sun: THREE.Vector3; color: THREE.Color; power: number; sky: readonly number[]; low: readonly number[]; night: number; rain: boolean; hour: number; wind: number; fog: THREE.Color; dens: number }) { env.hour = q.hour; env.wind = q.wind; env.rain = q.rain; sun.way.copy(q.sun); sun.color.copy(q.color).multiplyScalar(q.power); sun.hard = !q.rain && q.power > 1; night = q.night; const u = crew.u; u.uTone.value.setRGB(0.036, 0.040, 0.046).multiplyScalar(q.night > 0.9 ? 1 : q.night > 0 ? 0.8 : 0.5); /* by day the eye is set for the bright concrete */ u.uSky.value.setRGB(q.sky[0], q.sky[1], q.sky[2]); u.uLow.value.setRGB(q.low[0], q.low[1], q.low[2]); u.uFog.value.copy(q.fog); u.uDens.value = q.dens; u.uRim.value = 0.0032 + RIM * q.night; paint.emissive.setRGB(0.026, 0.021, 0.014).multiplyScalar(q.night); /* the lamp over each door */ glow.value = q.night > 0.5 ? 1.6 * q.night : 0; sky.value.setRGB(q.sky[0], q.sky[1], q.sky[2]); },
    /** The picture in the wet ground does without what lies on it. */ under(v: boolean) { crew.under(v); },
    /** `dt`: s of the firing since the last step, `t`: its time, `real`: s of the player. */
    step(dt: number, t: number, f: Firing | null, real: number) {
      if (many < 1 || !ground) { if (shown || cut) { crew.begin(); crew.done(null); held.begin(); held.done(); look([]); shown = cut = false; there.fill(false); opened.forEach((_, d) => swing(d, 0)); opened.fill(0); room.visible = false; } fresh = false; if (f) was = null; return; }
      if (!plan) { plan = makeRange(ground); src = fired = null; } if (!src) again(); if (!calm) clock = (clock + Math.min(real, 0.1)) % 3600;
      if (f && (fresh || f !== was)) { losses = f.burst ? losses + 1 : 0; fired = plan.fire(src!, at, t, f.burst ? f.burst.t : f.burnTime, !!f.burst, { seed: luck++, calm, after: of() }); env.mood = !f.burst ? 'held' : losses > 2 ? 'third' : 'lost'; src = fired; cut ||= t > SIREN + 0.25; at = t; notice.again(); }
      else if (f && fired) { if (Math.abs(t - at - dt) > 0.15) cut = true; at = t; }
      else if (fired) { at += real; if (at > -0.3 && at < fired.opens - 1) at = fired.opens - 1; /* the motor was taken off the stand before its firing was over: they are all inside, and come out */ } else if (!calm) at += real;
      was = f; fresh = false; if (fired && at > SIREN + 2 && at < 0) fired.settle(); if (calm && fired && at > fired.opens) again(); /* somebody who asked for less movement sees them walk in, and stand there again */ shown = true;
      { const q = src!.troupe(at); if (q) { q[0].ahead(q[1]); q[0].forget(q[1]); if (!calm) notice.step(real, q[0], q[1], dice); } }
      if (cut) { ghosts.set(J); for (let i = 0; i < MOST; i++) gone[i] = there[i] && fade > 0.5; fade = 0; cut = false; } fade = Math.min(1, fade + real / FADE);
      crew.begin(); held.begin(); const over = src!; let any = false;
      for (let i = 0; i < MOST; i++) { const seen = i < over.n && over.draw(J, PARTS.many * i, i, at, clock); there[i] = seen; if (ear && seen && fired && dt > 0 && at < 0) { const { m } = src!.now(i, at), n = Math.floor(2 * m.f); if (n !== strides[i] && m.v > 2.4) ear('step', m.x, m.z); strides[i] = n; } if (seen) { const o = PARTS.many * i; crew.add(J, o, fade < 1 ? fade : 1, light(J[o], J[o + PARTS.z])); } if (fade < 1 && gone[i]) { const o = PARTS.many * i; crew.add(ghosts, o, 1 - fade, light(ghosts[o], ghosts[o + PARTS.z])); } }
      if (fired && over.n > 1 && fired.helper(arm, 0, at, clock)) crew.add(arm, 0, 1, light(arm[0], arm[PARTS.z])); for (const q of over.things(at)) held.add(q, fade, light(q.at[0], q.at[2])); held.done();
      crew.done(sun.hard ? sun.way : null);
      let slam = !!ear && !!fired && dt > 0 && at < 0; for (let d = 0; d < DOORS.length; d++) { const k = over.door(d, at); if (k > 0) any = true; if (slam && k === 0 && opened[d] > 0 && shutFrom(over, at)) { slam = false; ear!('door', DOORS[d].x, DOORS[d].z); } if (Math.abs(k - opened[d]) > 1e-3 || (k === 0 && opened[d] !== 0)) { opened[d] = k; swing(d, k); } } room.visible = any; look(fired ? fired.heads(at) : []);
    },
    /** For the tests with pictures. */ get now() { return { at, fired: !!fired, cast: fired?.cast, opens: fired?.opens, count: crew.count, held: held.count, opened: [...opened], n: src?.n, mood: env.mood, plays: src?.troupe(at)?.[0].plays.map((p) => ({ id: p.id, a: p.a, b: p.b, x: p.f.x, z: p.f.z, on: p.who })) }; }, set clock(v: number) { at = v; cut = true; }, /** One act alone, from a little before it begins. */ show(id: string, before = 1) { const skit = SKITS.find((q) => q.id === id); if (!plan || !skit) return false; for (let k = 0; k < 9; k++) { src = plan.only(skit, { seed: luck++, n: Math.max(skit.n, Math.min(many, 4)), env, dealer: makeDealer() }); fired = null; cut = true; const q = src.troupe(0)![0]; q.extend(40); const p = q.plays.find((e) => e.id === id); if (p) { at = p.a - before; return true; } } return false; },
  };
}
