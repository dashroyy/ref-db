// The range with the things that a real test range has round its stand (lib/game/props.ts says where and when, things.ts builds them, moving.ts what moves). The page takes its
// range from here: that one line is all that ties them to it. They are told of the motor, the hour, the wind and the clock of the firing by standing in front of the range's own doors,
// and they change nothing that counts. On Low and on a phone the small ones are left out; for a player who asked for less movement nothing here moves suddenly.
import * as THREE from 'three';
import { rangeSteps as bare } from '../range.ts';
import { detail, makeBag, type Bag, type Stuff } from '../hall/kit.ts';
import { dropView } from '../views.ts';
import { phone } from '../size.ts';
import { overall } from '../../lib/game/outline.ts';
import { siteFor } from '../../lib/game/site.ts';
import type { Firing, MotorDesign } from '../../lib/game/motor.ts';
import { BEACON, FIRE, FLAG, GATE, PIT, VAN, WALL, closedAt, lampAt, layoutOf, ticksOf, type Spot, type When } from '../../lib/game/props.ts';
import { propCue } from './cue.ts';
import { bodyMaterial, makeBeacon, makeBirds, makeBlobs, makeFlag, makeLamp, makeShimmer } from './moving.ts';
import { beaconFoot, blastWall, boom, cable, firePoint, gate, hoist, mast, rack, tripod, trolley, van } from './things.ts';

const ease = (k: number) => k * k * (3 - 2 * k), WIND = [0.93, -0.37] as const; // the way the wind blows, as the range has it
const SUN = [[0, 0], [-0.55, 0.71], [-0.34, -0.39]] as const; // how far the shade of a thing a metre high lies from it, m along x and z, at night, at dusk and by day
/** What of them is drawn at each quality: Low and phones do without the small things. */
export const levelOf = (q: { density: number; fireShadow: boolean; mirror: boolean }) => (q.density >= 1.3 ? 3 : q.fireShadow ? 2 : q.mirror ? 1 : 0);

export function makeProps(scene: THREE.Scene) {
  const M = bodyMaterial(), of = { body: M } as unknown as Record<Stuff, THREE.Material>, count: Record<string, number> = {}, root = new THREE.Group(); root.name = 'props'; scene.add(root);
  const build = (shadow: boolean, f: (b: Bag, done: (name: string) => void) => void) => { const b = makeBag(0.004); let was = 0; f(b, (name) => { count[name] = b.triangles - was; was = b.triangles; }); const g = b.done(of, shadow); g.traverse((o) => { o.matrixAutoUpdate = false; }); return g; };
  const drop = (g: THREE.Object3D | null) => { if (!g) return; dropView(g); g.removeFromParent(); g.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); };
  // ---- what stands there whatever is fired ----
  const fixed = build(false, (b, done) => { gate(b); done('gate and fence'); mast(b); done('flag mast'); beaconFoot(b, [BEACON.x, BEACON.y, BEACON.z]); done('beacon'); b.within([VAN.x, 0, VAN.z], [0, VAN.turn, 0], () => van(b)); done('van'); blastWall(b); done('blast wall'); });
  const minor = build(false, (b, done) => { b.within([FIRE.x, 0, FIRE.z], [0, 0, 0], () => firePoint(b)); done('fire point'); });
  const arm = build(false, (b, done) => { boom(b); done('boom'); }); arm.position.set(GATE.x, GATE.high, GATE.pivot - 0.08); arm.traverse((o) => { o.matrixAutoUpdate = true; });
  const flag = makeFlag(), beacon = makeBeacon(new THREE.Vector3(BEACON.x, BEACON.y + 0.12, BEACON.z)), lamp = makeLamp(), birds = makeBirds(), shimmer = makeShimmer(); flag.mesh.position.set(FLAG.x, 1.4, FLAG.z + 0.05);
  const far = Math.atan2(-WIND[1], WIND[0]), blobs = makeBlobs([[VAN.x, VAN.z, VAN.long / 2 + 0.25, VAN.wide / 2 + 0.3, -VAN.turn, 0.62], [WALL.x + 0.1, 0, 0.9, WALL.half + 0.5, 0, 0.5], [GATE.x + 0.215, GATE.pivot - 0.08, 0.42, 0.42, 0, 0.45], [FLAG.x, FLAG.z, 0.4, 0.4, 0, 0.4], [GATE.x, GATE.rest, 0.2, 0.2, 0, 0.3], [FIRE.x, FIRE.z + 0.2, 0.75, 0.3, 0, 0.4]]);
  root.add(fixed, minor, arm, flag.mesh, beacon.glass, beacon.glow, lamp.mesh, blobs, birds.mesh, shimmer.mesh);
  // ---- what follows the stand ----
  let near: THREE.Group | null = null, leads: THREE.Group | null = null, shade: THREE.Mesh | null = null, laid = '', spot: Spot | null = null, level = 3, small = true, hour = 0, blow = 1;
  const show = () => { const d = level < 1 || !small ? 0 : level < 2 ? 1 : 2; for (const g of [fixed, near]) if (g) detail(g, d); for (const o of [minor, leads, lamp.mesh, blobs, shade, beacon.glow]) if (o) o.visible = small; };
  const place = (g: Spot) => {
    spot = g; const q = layoutOf(g), key = JSON.stringify(q); if (key === laid) return false; laid = key; drop(near); drop(leads); drop(shade);
    const turnOf = (p: (typeof q.tripods)[number]) => Math.atan2(p.z - p.to[2], p.to[0] - p.x), feet = q.tripods.map((p): [number, number] => { const a = turnOf(p), c = Math.cos(a), s = Math.sin(a); return [p.x - 0.30 * c + 0.22 * s, p.z + 0.30 * s + 0.22 * c]; });
    near = build(true, (b, done) => { b.within([q.trolley.x, 0, q.trolley.z], [0, 0, 0], () => trolley(b, q.trolley.long, q.trolley.wide, q.trolley.r)); done('trolley'); b.within([q.hoist.x, 0, q.hoist.z], [0, q.hoist.turn, 0], () => hoist(b)); done('hoist'); b.within([q.rack.x, 0, q.rack.z], [0, 0, 0], () => rack(b)); done('cabinet'); for (const p of q.tripods) b.within([p.x, 0, p.z], [0, turnOf(p), 0], () => tripod(b, p.y)); done('two cameras'); });
    leads = build(false, (b, done) => { feet.forEach(([x, z], i) => { const lane = -4.08 - 0.07 * i; cable(b, [[x, z], [x - 0.5 - Math.abs(z - lane) * 0.45, lane], [-8.9 + 0.12 * i, lane], [PIT.x + 0.3 - 0.1 * i, PIT.z]], 5 + i); }); done('cables'); });
    shade = makeBlobs(q.tripods.map((p) => [p.x, p.z, 0.42, 0.42, 0, 0.34])); shade.material = blobs.material; lamp.mesh.position.set(q.rack.x, 0, q.rack.z); root.add(near, leads, shade); show(); return true;
  };
  // ---- what moves ----
  let shut = false, gateK = 1, flagK = 0, on = 0, clock = 0, armed = false, flown = -1, said = 'green', ticks: number[] = [], tick = 0, heard: Firing | null = null, calmed = false;
  const lay = () => { arm.rotation.x = -GATE.up * ease(gateK); flag.mesh.visible = flagK > 0.01; flag.mesh.position.y = 1.4 + (FLAG.tall - 0.62 - 1.4) * ease(flagK); };
  lay();
  return {
    root, /** Triangles of each thing, as built. */ count, /** The draw calls that they add to a picture of the range, as things stand now. */ get calls() { let n = 0; root.traverse((o) => { let seen = o.visible; for (let p = o.parent; p && seen; p = p.parent) seen = p.visible; if (seen && (o as THREE.Mesh).isMesh) n++; }); return n; },
    /** Another motor on the stand: what stands by it is put where that one wants it. True if anything was built again. */ place,
    /** Night, dusk or day, the wind in m/s, and rain. */
    world(h: number, wind: number, rain: boolean) { hour = h; blow = wind; flag.u.uRise.value = Math.min(1, wind / 6.5); flag.mesh.rotation.y = far; beacon.u.uK.value = [1, 0.7, 0.3][h]; (blobs.material as THREE.ShaderMaterial).uniforms.uK.value = rain ? 0.4 : [0.5, 0.5, 0.6][h]; const s = rain ? SUN[0] : SUN[h]; blobs.position.set(s[0], 0, s[1]); const fog = scene.fog as THREE.FogExp2 | null; if (fog) { birds.u.uFog.value.copy(fog.color); birds.u.uDens.value = fog.density; } birds.u.uTone.value.setRGB(0.016, 0.017, 0.02).multiplyScalar([0.5, 1.6, 3][h]); },
    /** 0 Low to 3 Ultra; on a phone the small things go as on Low. */
    quality(l: number, onPhone: boolean) { level = l; small = l > 0 && !onPhone; show(); },
    /** A motor is about to be fired: the birds are in their trees again. */
    again() { armed = true; flown = -1; birds.mesh.visible = false; tick = 0; heard = null; },
    /** `real`: s of the player since the last step. `calm`: less shake and flash. `exit` and `K`: where the nozzle ends, and the size of its exhaust. */
    step(real: number, calm: boolean, w: When, f: Firing | null, exit: THREE.Vector3, K: number) {
      const closed = closedAt(w), dt = Math.min(real, 0.1); clock = (clock + dt) % 3600; calmed = calm;
      if (closed !== shut) { shut = closed; if (closed && w.t > -4) { gateK = 0; flagK = 1; on = 1; } /* the firing was joined late: all of it is as it would be by now */ else { propCue(closed ? 'gate-down' : 'gate-up', [GATE.x, 1, (GATE.pivot + GATE.rest) / 2]); propCue(closed ? 'flag-up' : 'flag-down', [FLAG.x, 4, FLAG.z]); propCue(closed ? 'beacon-on' : 'beacon-off', [BEACON.x, BEACON.y, BEACON.z]); } }
      { const to = shut ? 0 : 1, was_ = gateK; gateK = to > gateK ? Math.min(to, gateK + dt / GATE.secs) : Math.max(to, gateK - dt / GATE.secs); if (!gateK && was_ > 0) propCue('gate-shut', [GATE.x, 1, GATE.rest]); const up = shut ? 1 : 0; flagK = up > flagK ? Math.min(up, flagK + dt / FLAG.secs) : Math.max(up, flagK - dt / 2); lay(); }
      on += ((shut ? 1 : 0) - on) * Math.min(1, 4 * dt); beacon.u.uOn.value = on; beacon.u.uA.value = calm ? 9 : (beacon.u.uA.value + 2 * Math.PI * BEACON.turns * dt) % (2 * Math.PI); flag.u.uT.value = (flag.u.uT.value + dt * (calm ? 0.35 : 1)) % 1000;
      { const s = lampAt(w), i = s === 'green' ? 0 : s === 'amber' ? 1 : 2, blink = s !== 'amber' || calm || (clock * 1.1) % 1 < 0.6; if (s !== said) { said = s; if (spot) propCue('lamp', [layoutOf(spot).rack.x, 1.8, layoutOf(spot).rack.z]); } lamp.set(blink ? i : -1, [1, 0.8, 0.5][hour]); }
      // the birds go up once for each firing, at the bang, unless the player asked for less movement
      if (armed && w.fired && w.t >= 0 && w.t < 1.5) { armed = false; if (small && !calm) { flown = 0; propCue('birds', birds.u.uFrom.value.toArray()); } } if (flown >= 0) { flown += dt; birds.u.uT.value = flown; birds.mesh.visible = flown < 11.5; if (flown >= 11.5) flown = -1; }
      // after the burn the nozzle ticks, and the air over it wavers
      const since = w.fired && !w.lost ? w.t - w.end : -1; if (f && f !== heard) { heard = f; ticks = ticksOf(Math.round(f.impulse) + f.frames.length, f.burnTime); tick = 0; while (tick < ticks.length && ticks[tick] <= since) tick++; }
      if (since >= 0) { let due = false; while (tick < ticks.length && ticks[tick] <= since) { tick++; due = true; } if (due) propCue('tick', exit.toArray()); } else if (since < -0.5) tick = 0;
      const hot = since > 0 && small ? Math.min(1, since / 0.8) * Math.exp(-since / 11) : 0; shimmer.mesh.visible = hot > 0.04; if (hot > 0.04) { shimmer.u.uK.value = hot; shimmer.u.uAt.value.set(exit.x - 0.04 * K, exit.y + 0.02 * K, exit.z); shimmer.u.uSize.value.set(0.30 * K + 0.06, 0.62 * K + 0.12); shimmer.u.uT.value = (shimmer.u.uT.value + dt * (calm ? 0.4 : 1)) % 600; }
    },
    /** For the tests and the pictures: how things stand. */ get now() { return { shut, gate: gateK, flag: flagK, beacon: on, lamp: said, birds: flown, ticks: ticks.length, tick, small, level, calm: calmed, wind: blow, laid }; },
  };
}
export type Props = ReturnType<typeof makeProps>;

/** The range, with these things on it. */
export function* rangeSteps(...a: Parameters<typeof bare>) {
  const y = yield* bare(...a); yield; const props = makeProps(y.scene), { setDesign, setWorld, quality, step, reset } = y;
  const of = (d: MotorDesign): Spot => ({ site: siteFor(d.caseOd, overall(d).length / 1000 + 0.034), exit: y.exit.x, R: d.caseOd / 2000 });
  y.setDesign = (d) => { setDesign(d); if (props.place(of(d))) y.touch(); };
  y.setWorld = (w) => { setWorld(w); props.world(w.hour, w.wind, !!w.rain); };
  y.quality = (q) => { quality(q); props.quality(levelOf(q), phone()); };
  y.reset = () => { reset(); props.again(); };
  y.step = (dt, t, f, Fref, calm, heat = null, real = dt) => { const hit = step(dt, t, f, Fref, calm, heat, real); props.step(Math.min(dt, real), calm, { t, fired: !!f, end: f ? (f.burst ? f.burst.t : f.burnTime) : 0, lost: !!f?.burst }, f, y.exit, y.size); return hit; };
  props.place(of(a[0])); return Object.assign(y, { /** The things round the stand (props/yard.ts). */ props });
}
