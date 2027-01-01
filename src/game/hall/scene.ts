// The machine hall of the page Make: one scene with a station for each way to make a case and for each check. The station that the choice asks for runs; the others stand still behind it.
// Built in steps (steps.ts) when Make is opened for the first time. A station is built when it is first needed, and again when the motor has another size.
import * as THREE from 'three';
import { cornersOf, hallOf, spotOf, type HallPlan, type StationKey } from '../../lib/game/hallplan.ts';
import type { MotorDesign } from '../../lib/game/motor.ts';
import { fitView, type Inset } from '../../lib/game/view.ts';
import type { Place } from '../camera.ts';
import { clock, type Materials } from '../materials.ts';
import type { Steps } from '../steps.ts';
import { makeFloor } from './floor.ts';
import { detail, type V3 } from './kit.ts';
import { makeScreen, type Screen } from './screens.ts';
import { isles } from '../../lib/game/hallcrew.ts';
import { plant } from './props.ts';
import { makeBag } from './kit.ts';
import { buildShell } from './shell.ts';
import { makeCrane, type Crane } from './crane.ts';
import { unheard } from '../props/cue.ts';
import type { Place as Stand } from '../../lib/game/hallcrane.ts';
import { dockOf, driven, type Driven } from './drive.ts';
import type { Shop, Station } from './station.ts';
import { ROOF, hallLight, makeSurface } from './surface.ts';
import { hallGrid, hallPlace, makeBounce } from '../bounce.ts';
import { makeWork } from './work.ts';
import { barStation, flowStation } from './cut.ts';
import { proofStation } from './proof.ts';
import { ptStation, rtStation, utStation } from './look.ts';
import { benchStation, gateStation, storeStation } from './bench.ts';
import { weldStation } from './weld.ts';
import { windStation } from './wind.ts';
import { makeFolk } from './folk.ts';
import { makeIsles } from './isles.ts';
import { CORNERS, apart } from './corners.ts'; // the four machines for building a case up

const MAKERS: Partial<Record<StationKey, (q: Shop) => Station>> = { weld: weldStation, flow: flowStation, bar: barStation, wound: windStation, pt: ptStation, rt: rtStation, ut: utStation, proof: proofStation, bench: benchStation, store: storeStation, gate: gateStation, ...CORNERS };
export type Hall = ReturnType<typeof hallSteps> extends Steps<infer T> ? T : never;
/** Where the stage of the film is, m: the middle of the aisle, at x = 0. */
export const STAGE = { z: 1.2 } as const;
const plain = (d: MotorDesign): MotorDesign => ({ ...d, paint: undefined, name: '' }); // the case is on the machines before anyone paints it
/** What the company bought for the hall (THINGS of lib/game/workshop.ts): the page says it once, and every hall that stands or is raised later shows it. */
let bought: readonly string[] = []; const halls = new Set<() => void>();
export function hallThings(keys: readonly string[]) { if (keys.join() === bought.join()) return; bought = [...keys]; for (const f of halls) f(); }
export function* hallSteps(bench: MotorDesign, shared: Materials, renderer: THREE.WebGLRenderer) {
  const first = plain(bench); let of = bench; const S = makeSurface(); yield; const work = makeWork(shared, S, first), scene = new THREE.Scene(); scene.environment = hallLight(renderer); scene.environmentIntensity = 0.70; scene.background = new THREE.Color(0.42, 0.45, 0.48); scene.fog = new THREE.FogExp2(0x98a4ac, 0.011); yield;
  // the sun comes through the glass in the roof; the lamp stands for the row of lamps over the station that is looked at; the small light is whatever burns there
  const way = new THREE.Vector3(-0.42, 1, 0.50).normalize(), sun = new THREE.DirectionalLight(0xffe9cc, 2.9), lamp = new THREE.SpotLight(0xfff0de, 105, 0, 0.62, 0.9, 2), small = new THREE.PointLight(0xffffff, 0, 9, 2); S.u.uSunTo.value.copy(way);
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 9.3, bottom: -9.3, near: 5, far: 60 }); sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; sun.shadow.radius = 4; lamp.shadow.mapSize.set(2048, 2048); lamp.shadow.bias = -0.0003; lamp.shadow.normalBias = 0.015; lamp.shadow.radius = 9; lamp.shadow.camera.near = 2; lamp.shadow.camera.far = 16; for (const l of [sun, lamp]) l.shadow.autoUpdate = false; scene.add(sun, sun.target, lamp, lamp.target, small);
  const world = new THREE.Group(), stands = new THREE.Group(), floor = makeFloor(S); scene.add(stands, world, floor.floor, floor.mirror); const folk = makeFolk(scene, way), eye = new THREE.Vector3(0, 2, 0); let wide = false; const desks = new Map<string, { x: number; z: number; turn: number }>();
  let plan!: HallPlan, shell: THREE.Group | null = null, walls: { rear: THREE.Group; front: THREE.Group; top: THREE.Group } | null = null, now: StationKey = 'weld', t = 0, held = false, stale = true, dim = 1, fine = true, pace = 1; const made = new Map<StationKey, Driven>(), shut = new Map<StationKey, boolean>(), screens = new Map<string, Screen>(); let crane: Crane | null = null, played = false;
  /** What stands on the stage in the middle for a scene of the film, and how far the film is, 0–1. While somebody is on the stage, the row in front and the people are not shown. */ let guest: Station | null = null, drive: number | null = null; const cur = () => guest ?? made.get(now); const aside = () => { if (guest) for (const [k, m] of made) if (k !== 'store' && k !== 'gate' && spotOf(plan, k)?.turn) m.group.visible = false; };
  const shop: Shop = { surface: S, work, world, room: 9, dim: 1, closed: false, lamp: { at: new THREE.Vector3(), color: new THREE.Color(), power: 0 }, screen(name, at, lean, base, turn, into, size = [0.35, 0.215]) { desks.set(name, { x: base[0], z: base[2], turn }); screens.get(name)?.dispose(); const s = makeScreen(size[0], size[1], size[0] > 0.5 ? 640 : 384); screens.set(name, s); const g = new THREE.Group(), i = new THREE.Group(); g.position.set(...base); g.rotation.y = turn; i.position.set(...at); i.rotation.x = lean; s.mesh.position.set(0, 0.035, 0.0405); i.add(s.mesh); g.add(i); into.add(g); } };
  const drop = (o: THREE.Object3D) => { o.removeFromParent(); o.traverse((q) => (q as THREE.Mesh).geometry?.dispose()); };
  let middle: ReturnType<typeof makeIsles> | null = null, areas: { x: number; z: number; w: number; d: number; free?: boolean }[] = [];
  const bounce = makeBounce(scene, hallGrid({ x0: -24, x1: 24, z0: -8.8, z1: 10.8 })), rebounce = () => { if (bounce.on && plan) hallPlace(bounce, plan, ROOF, way.toArray(), [sun.color.r * sun.intensity, sun.color.g * sun.intensity, sun.color.b * sun.intensity]); }; // the sun's patches on the floor light what stands near them (bounce.ts), from Medium up
  // the plant: beside the table in the middle of the hall, where every view of the whole hall has it. It stays when the people leave for a scene of the film
  let pot: THREE.Group | null = null; const green = () => { if (pot) drop(pot); pot = null; if (!plan || !bought.includes('plant')) { stale = true; return; } const t = isles(plan).find((q) => q.key === 'table')!, b = makeBag(); plant(b); pot = b.done(S.M); pot.name = 'plant'; pot.position.set(t.x + t.w + 0.75, 0, t.z + 0.2); pot.rotation.y = 0.6; stands.add(pot); stale = true; }; halls.add(green);
  /** The hall for this motor. The same bays: nothing to do. */
  const raise = function* (d: MotorDesign): Steps<void> {
    const q = hallOf(d); if (plan && q.bay === plan.bay) return; plan = q; rebounce(); for (const s of made.values()) { s.dispose(); drop(s.group); } made.clear(); if (shell) drop(shell); shell = new THREE.Group(); const p = buildShell(q); yield; crane?.dispose(); crane = makeCrane(q, S.M); crane.dress(work); crane.still(held); const top = p.top.done(S.M, false), ends = p.ends.done(S.M, false), rear = p.rear.done(S.M, false), front = p.front.done(S.M, false), seen = p.seen.done(S.M, false); walls = { rear, front, top }; shell.add(top, rear, front, ends, crane.group, seen); for (const [g, l] of [[top, 2], [seen, 3]] as const) g.traverse((o) => o.layers.set(l)); /* what the floor mirrors of the roof is simpler than the roof */ scene.add(shell); yield;
    if (middle) for (const g of middle.values()) drop(g); middle = makeIsles(q, S.M); for (const g of middle.values()) stands.add(g); folk.stands = middle; green();
    shop.room = q.bay; areas = [...q.spots.filter((s) => !['store', 'gate', 'hall'].includes(s.key)).map((s) => ({ x: s.x, z: s.z + (s.turn ? 0.35 : -0.35), w: q.bay * (s.turn ? 0.86 : 1) - 0.7, d: 5.4 })), { x: q.x1 - 1.6, z: 1.2, w: 2.6, d: 4.6, free: true }, ...cornersOf(q).map((s) => ({ x: s.x, z: s.z + (s.turn ? 0.35 : -0.35), w: s.turn ? 3.8 : 5.2, d: 5.4 }))]; floor.lay(q, areas); stale = true;
  };
  const stand = (key: StationKey): Driven | null => { let s = made.get(key) ?? null; if (s || !MAKERS[key]) { apart(made, now); return s; } const at = spotOf(plan, key)!; s = driven(MAKERS[key]!(shop), work.size); s.group.position.set(at.x, 0, at.z); s.group.rotation.y = at.turn; stands.add(s.group); s.group.updateMatrixWorld(true); unheard(() => s!.step(s!.best, 0)); if (s.paint) screens.get(key)?.paint(s.paint, s.best, -1); s.hide(); shop.lamp.power = 0; shop.dim = 1; made.set(key, s); apart(made, now); stale = true; return s; };
  yield* raise(first); stand(now); yield;
  const v = new THREE.Vector3(), aim = (s: Station) => { const m = s.group.matrixWorld, { R, Y } = work.size, k = s.close && !s.seat ? Math.min(1, 0.52 + 4.8 * R) : 1, to = (r: readonly [number, number], c: number) => r.map((q) => c + (q - c) * k), x = to(s.near.x, 0), y = to(s.near.y, Y), z = to(s.near.z, 0); /* a small case is looked at from nearer, but not a machine that is as large for every case */ return [x[0], x[1]].flatMap((a) => [y[0], y[1]].flatMap((b) => [z[0], z[1]].map((c): V3 => v.set(a, b, c).applyMatrix4(m).toArray() as unknown as V3))); };
  const lightUp = () => { const s = cur(); if (!s) return; const { y, z } = s.near; v.set(0, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2).applyMatrix4(s.group.matrixWorld); const f = s.group.rotation.y ? -1 : 1; lamp.target.position.copy(v); lamp.position.set(v.x + 1.5 * f, 6.6, v.z + 3.5 * f); sun.target.position.copy(v); sun.position.copy(v).addScaledVector(way, 32); sun.updateMatrixWorld(); sun.target.updateMatrixWorld(); lamp.updateMatrixWorld(); lamp.target.updateMatrixWorld(); stale = true; };
  lightUp();
  const seenFrom = new THREE.Vector3(0, 2, 0), levels = (mirror: boolean) => { const d9 = seenFrom.y < 3.4; /* from above, for all of the hall, nobody sees a bolt */ if (shell) detail(shell, mirror ? -1 : fine && d9 ? 2 : 1); for (const [k, s] of made) { const p = spotOf(plan, k)!, d = Math.hypot(p.x - seenFrom.x, p.z - seenFrom.z), own = k === now && !guest; detail(s.group, mirror ? (own ? 0 : -2) : own && d < plan.bay + 4 ? 2 : d < 1.25 * plan.bay ? (own || fine ? 1 : 0) : d < 1.9 * plan.bay ? 0 : -1); } if (guest) detail(guest.group, mirror ? 0 : 2); }, rank = () => { levels(false); aside(); }; floor.around(() => levels(true), rank);
  const ORDER: StationKey[] = ['weld', 'flow', 'bar', 'wound', 'bench', 'pt', 'rt', 'ut', 'proof', 'store', 'gate', 'lpbf', 'waam', 'ct', 'hip'];
  return {
    /** Build one of the machines that only stand there. The nearest comes first. Returns false when all of them stand. */
    more(): boolean { const a = spotOf(plan, now)!, next = ORDER.filter((k) => !made.has(k) && (fine || !(k in CORNERS))).map((k) => spotOf(plan, k)!).sort((p, q) => Math.hypot(p.x - a.x, p.z - a.z) - Math.hypot(q.x - a.x, q.z - a.z))[0]; if (!next) return false; stand(next.key); rank(); return true; },
    scene, sun, lamp, surface: S, /** The people (folk.ts). */ folk, /** They move, `real` s on. `busy`: the plan is played. */ people(real: number, busy: boolean) { if (guest) { folk.group.visible = false; for (const g of middle?.values() ?? []) g.visible = false; return; } const s = spotOf(plan, now), d = desks.get(now), c = s ? Math.cos(s.turn) : 1, e = s ? Math.sin(s.turn) : 0; if (folk.step(real, plan, now, wide, busy, eye, dim, s && d ? { x: s.x + d.x * c + d.z * e, z: s.z + d.z * c - d.x * e, turn: d.turn + s.turn } : undefined)) { floor.lay(plan, [...areas, ...folk.marks(plan)]); stale = true; } }, get now() { return now; }, get station() { return cur() ?? null; }, /** The station whose machine works just now, or ''. In a picture that stands still nothing does, and on the stage of the film there is no machine. */ get works() { return !held && !guest && made.get(now)?.works?.() ? now : ''; }, get time() { return t; }, set time(x: number) { t = x; },
    /** Another motor on the machines. */
    setDesign(next: MotorDesign) { if (next === of) return; this.show(null); of = next; const d = plain(next), all = [...made.values()]; for (const s of all) { s.dispose(); drop(s.group); } made.clear(); work.set(d); crane?.dress(work); const r = raise(d); while (!r.next().done); stand(now); rank(); lightUp(); },
    /** Another station. Returns false if there is none by that name. */
    go(key: StationKey, closed = false) { if (!MAKERS[key]) return false; if (guest) this.show(null); if (key === now && made.has(key) && closed === !!shut.get(key)) return true; if (key !== now) t = 0; if (made.has(key) && closed !== !!shut.get(key)) { const old = made.get(key)!; old.hide(); old.dispose(); drop(old.group); made.delete(key); } const s0 = made.get(now); if (s0) s0.hide(); shop.lamp.power = 0; shop.dim = 1; now = key; shop.closed = closed; shut.set(key, closed); stand(key); shop.closed = false; rank(); lightUp(); return true; },
    /** Build a machine before it is needed. */ build(key: StationKey) { stand(key); rank(); },
    /** Put something on the stage in the middle of the aisle, or take it away again (null). */
    show(s: Station | null) {
      if (guest) { guest.hide(); guest.dispose(); drop(guest.group); } else if (s) made.get(now)?.hide(); if (!guest && !s) return; guest = s; shop.lamp.power = 0; shop.dim = 1; t = 0; if (s) { s.group.position.set(0, 0, STAGE.z); stands.add(s.group); s.group.updateMatrixWorld(true); } apart(made, now); rank(); lightUp();
    },
    /** How far the film is in its scene, 0–1; null: the machine runs by its own clock. */ set part(v: number | null) { drive = v; }, shop,
    /** A clock that stands, for stills. */ still(v_: boolean) { held = v_; crane?.still(v_); const s = cur(); if (v_ && s) t = s.best; },
    step(dt: number): boolean {
      const s = cur(); if (!s) return false; const heard = held || drive !== null ? unheard : (f: () => void) => f(); /* the film says itself what is heard in it (lib/game/filmcues.ts) */ heard(() => { crane?.step(dt, folk.marks(plan).length > 0, played); crane?.hum(dt); }); if (drive !== null) t = drive * (s.done ?? s.time); else if (!held) t = (t + dt * pace) % s.time; clock.value = (clock.value + dt) % 600; heard(() => { if (drive !== null && s.film) s.film(drive, held ? 5 : clock.value); else s.step(t, held ? 5 : clock.value); }); dim += (shop.dim - dim) * (held ? 1 : Math.min(1, 3 * dt)); if (Math.abs(dim - S.u.uDim.value) > 1e-4) { S.u.uDim.value = dim; sun.intensity = 2.9 * dim; lamp.intensity = 105 * dim; } small.position.copy(shop.lamp.at); small.color.copy(shop.lamp.color); small.intensity = shop.lamp.power; if (s.paint && !guest) screens.get(now)?.paint(s.paint, t, clock.value); return !held;
    },
    /** The plan is played: the crane has just set the case down at a station, or, with none, carries it along the hall. Without a plan it goes home. */ bring(to: StationKey | null, from: StationKey) { played = !!to; if (!to) crane?.free(); else if (to !== from) unheard(() => crane?.bring(to === 'hall' ? null : spotOf(plan, to)!, made.get(to)?.near.y[1] ?? 1.6, spotOf(plan, from)?.x ?? 0)); /* what it is heard with is asked for as it moves */ }, get crane() { return crane; },
    /** The crane carries `o`, whose middle is its origin and whose axis lies along x, from in front of one station to in front of another, in just `secs`. Null: it lets go. `crane.work(part)` moves it by hand. The stations need not be built yet. */
    carry(o: THREE.Object3D | null, from: StationKey = now, to: StationKey = now, secs = 4, size: { L: number; R: number } = work.size, then?: () => void) { played = !!o; const at = (k: StationKey): Stand => { const s = spotOf(plan, k)!, [, y, d] = dockOf(k, size.R); return { x: s.x + d * Math.sin(s.turn), z: s.z + d * Math.cos(s.turn), y, turn: s.turn }; }; if (o) crane?.carry(o, at(from), at(to), secs, size.L, size.R, then); else crane?.carry(null); },
    /** Before the picture. */
    draw(r: THREE.WebGLRenderer, cam: THREE.PerspectiveCamera) { bounce.ready(); bounce.work(4); seenFrom.copy(cam.position); eye.copy(cam.position); rank(); if (walls) { // a wall that the camera has behind it, or stands behind, is not drawn, and the roof only when it is in the picture
        cam.layers.enable(2); cam.updateMatrixWorld(); let north = false, south = false, up = false; const p = cam.position; for (const x of [-1, 1]) for (const y of [-1, 1]) { v.set(x, y, 0.5).unproject(cam).sub(p).normalize(); if (v.z > 0.01) south = true; if (v.z < -0.01) north = true; if (p.y + (v.y / Math.max(1e-3, Math.hypot(v.x, v.z))) * (plan.x1 - plan.x0) > 5.5) up = true; } walls.front.visible = south && p.z < plan.z1 - 0.1; walls.rear.visible = north && p.z > plan.z0 + 0.1; walls.top.visible = up; } if (!stale) return; stale = false; if (guest) guest.step(guest.best, clock.value); /* the floor sees where things come to stand */ S.under(r, stands, plan.x0, plan.x1, plan.z0, plan.z1); if (guest) guest.step(t, held ? 5 : clock.value); sun.shadow.needsUpdate = lamp.shadow.needsUpdate = true; }, /** The shadows have moved. `near`: only that of the lamp, which is the cheaper one. */ moved(near = false) { lamp.shadow.needsUpdate = true; if (!near) sun.shadow.needsUpdate = true; },
    bounce,
    quality(q: { mirror: boolean; mirrorSize: number; shadow: boolean; samples?: number; ao?: boolean; bounce?: boolean }) { if (!!q.bounce !== bounce.on) { bounce.setOn(!!q.bounce); rebounce(); } fine = q.mirror || !!q.ao; rank(); floor.quality(q.mirror, q.mirrorSize); sun.castShadow = lamp.castShadow = q.shadow; stale = true; },
    /** Where the camera stands for this station: `close` looks at the tool, `wide` at all of the hall. */
    place(what: 'near' | 'close' | 'screen' | 'wide', fov: number, W: number, H: number, keep: Inset): Place { wide = what === 'wide';
      if (what === 'wide') { const from = new THREE.Vector3(plan.x1 - 3.4, 4.7, 2.9), to = new THREE.Vector3(plan.x0 + 9, 0.3, -3.3); to.sub(from).setLength(15).add(from); /* the camera may not stand further than 16 m from what it turns about */ return [from.toArray(), to.toArray(), [(keep.l - keep.r) / 2, (keep.t - keep.b) / 2]]; } const s = cur()!, turn = new THREE.Quaternion().setFromEuler(s.group.rotation), dir = (w: V3) => v.set(...w).applyQuaternion(turn).toArray() as unknown as V3, mid = [(keep.l - keep.r) / 2, (keep.t - keep.b) / 2]; if (what === 'screen' && !guest) { const p = desks.get(now), q = s.screen, l = q ? new THREE.Vector3(...q.at) : p && new THREE.Vector3(p.x, 1.2, p.z); if (l) { const w = q ? new THREE.Vector3(...q.way) : new THREE.Vector3(Math.sin(p!.turn), 0.36, Math.cos(p!.turn)), a = l.applyMatrix4(s.group.matrixWorld); w.applyQuaternion(turn).normalize(); return [a.clone().addScaledVector(w, (q?.far ?? 1.15) * Math.max(1, (1.5 * H) / W)).toArray(), a.toArray(), mid]; } }
      if (what === 'close' && s.close) { const a = v.set(...s.close.at()).applyMatrix4(s.group.matrixWorld).clone(), w = new THREE.Vector3(...dir(s.close.way)).normalize(); return [a.clone().addScaledVector(w, s.close.far).toArray(), a.toArray(), mid]; }
      let way = s.way; if (guest) { const { x, y } = s.near, k = Math.min(1, Math.max(0, ((x[1] - x[0]) / (y[1] - y[0]) - 1.6) / 1.2)) * Math.min(1, Math.max(0, (1.15 - (W - keep.l - keep.r) / (H - keep.t - keep.b)) / 0.3)); way = [way[0] * (1 + 0.7 * k), way[1] * (1 + 0.25 * k), way[2]]; } /* what is long is seen more from its end in a picture that is higher than wide */ const f = fitView(aim(s), dir(way), fov, W, H, keep); return [f.pos, f.target, mid];
    },
    /** What the graphics card had worked out is lost: make it again. */ relight(r: THREE.WebGLRenderer) { scene.environment = hallLight(r); stale = true; },
    /** How fast the clock of the stations runs. */ set pace(v: number) { pace = v; },
  };
}
