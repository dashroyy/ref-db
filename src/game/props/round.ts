// The things that a real test range has round its stand, put into a scene and moved by the clock of the firing (lib/game/props.ts says where and when, things.ts builds them, moving.ts what moves).
// They change nothing that counts. On Low and on a phone the small ones are left out; for a player who asked for less movement nothing here moves suddenly.
import * as THREE from 'three';
import { detail, makeBag, type Bag, type Stuff } from '../hall/kit.ts';
import { dropView } from '../views.ts';
import type { Firing } from '../../lib/game/motor.ts';
import { BEACON, FIRE, FLAG, GATE, PIT, VAN, WALL, closedAt, lampAt, layoutOf, ticksOf, type Spot, type When } from '../../lib/game/props.ts';
import { propCue } from './cue.ts';
import { bodyMaterial, makeBeacon, makeBirds, makeBlobs, makeFlag, makeLamp } from './moving.ts';
import { beaconFoot, blastWall, boom, cable, firePoint, gate, hoist, mast, ownMast, rack, tripod, trolley, van } from './things.ts';
import { boardReady, paintName, type Maker } from '../livery.ts';
import { paintsOf } from '../../lib/game/mark.ts';

/** Where the company's own flag flies, m: beside the gate, and how tall its mast is. */
export const OWN = { x: GATE.x - 2.2, z: GATE.rest + 2.4, tall: 4.6 } as const;
/** The two colours of a company for a van and a flag: its own, or a works blue on paper for one without a name. */
const coloursOf = (who: Maker | null): [string, string] => { const [a, b] = who ? paintsOf(who.mark) : ['#1f4e79', '#f3f1ea'], c = new THREE.Color(a); return [a, b ?? (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b > 0.35 ? '#1b1e20' : '#f3f1ea')]; };

const ease = (k: number) => k * k * (3 - 2 * k), WIND = [0.93, -0.37] as const; // the way the wind blows, as the range has it
const SUN = [[0, 0], [-0.55, 0.71], [-0.34, -0.39]] as const; // how far the shade of a thing a metre high lies from it, m along x and z, at night, at dusk and by day
/** What of them is drawn at each quality: Low and phones do without the small things. */
export const levelOf = (q: { density: number; fireShadow: boolean; mirror: boolean }) => (q.density >= 1.3 ? 3 : q.fireShadow ? 2 : q.mirror ? 1 : 0);

export function makeProps(scene: THREE.Scene) {
  const M = bodyMaterial(), of = { body: M } as unknown as Record<Stuff, THREE.Material>, count: Record<string, number> = {}, root = new THREE.Group(); root.name = 'props'; scene.add(root);
  const build = (shadow: boolean, f: (b: Bag, done: (name: string) => void) => void) => { const b = makeBag(0.004); let was = 0; f(b, (name) => { count[name] = b.triangles - was; was = b.triangles; }); const g = b.done(of, shadow); g.traverse((o) => { o.matrixAutoUpdate = false; }); return g; };
  const drop = (g: THREE.Object3D | null) => { if (!g) return; dropView(g); g.removeFromParent(); g.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); };
  // ---- what stands there whatever is fired ----
  const fixed = build(false, (b, done) => { gate(b); done('gate and fence'); mast(b); done('flag mast'); beaconFoot(b, [BEACON.x, BEACON.y, BEACON.z]); done('beacon'); blastWall(b); done('blast wall'); });
  // the van, and what a company bought to be looked at (THINGS of lib/game/workshop.ts): a van in its colours, and its flag on a mast of its own. They change nothing that counts
  const vanOf = (body?: number, band?: number) => build(false, (b, done) => { b.within([VAN.x, 0, VAN.z], [0, VAN.turn, 0], () => van(b, body, band)); done('van'); }); let vanG = vanOf(), dressed = '';
  const own = makeFlag(1.5, 0.95), cloth = document.createElement('canvas'); cloth.width = 768; cloth.height = 486; const clothT = new THREE.CanvasTexture(cloth); clothT.colorSpace = THREE.SRGBColorSpace; clothT.anisotropy = 8; { const m = own.mesh.material as THREE.MeshStandardMaterial; m.map = clothT; m.color.set(0xffffff); } own.mesh.position.set(OWN.x + 0.04, 0.16 + OWN.tall - 0.55, OWN.z); own.mesh.visible = false;
  const ownPole = build(false, (b, done) => { b.within([OWN.x, 0, OWN.z], [0, 0, 0], () => ownMast(b, OWN.tall)); done('company mast'); }); ownPole.visible = false;
  const minor = build(false, (b, done) => { b.within([FIRE.x, 0, FIRE.z], [0, 0, 0], () => firePoint(b)); done('fire point'); });
  const arm = build(false, (b, done) => { boom(b); done('boom'); }); arm.position.set(GATE.x, GATE.high, GATE.pivot - 0.08); arm.traverse((o) => { o.matrixAutoUpdate = true; });
  const flag = makeFlag(), beacon = makeBeacon(new THREE.Vector3(BEACON.x, BEACON.y + 0.12, BEACON.z)), lamp = makeLamp(), birds = makeBirds(); flag.mesh.position.set(FLAG.x, 1.4, FLAG.z + 0.05);
  const far = Math.atan2(-WIND[1], WIND[0]), blobs = makeBlobs([[VAN.x, VAN.z, VAN.long / 2 + 0.7, VAN.wide / 2 + 0.7, -VAN.turn, 0.8], [WALL.x + 0.2, 0, 1.6, WALL.half + 0.9, 0, 0.7], [GATE.x + 0.215, GATE.pivot - 0.08, 0.6, 0.6, 0, 0.55], [FLAG.x, FLAG.z, 0.5, 0.5, 0, 0.45], [GATE.x, GATE.rest, 0.3, 0.3, 0, 0.35], [FIRE.x, FIRE.z + 0.25, 0.95, 0.5, 0, 0.5]]);
  root.add(fixed, vanG, ownPole, own.mesh, minor, arm, flag.mesh, beacon.glass, beacon.glow, lamp.mesh, blobs, birds.mesh);
  // ---- what follows the stand ----
  let near: THREE.Group | null = null, leads: THREE.Group | null = null, shade: THREE.Mesh | null = null, laid = '', spot: Spot | null = null, level = 3, small = true, hour = 0, blow = 1;
  const show = () => { const d = !small || level < 2 ? 1 : 2; for (const g of [fixed, vanG, near]) if (g) detail(g, d); /* a thing is there with its wheels and its handle, or not at all */ for (const o of [minor, near, leads, lamp.mesh, blobs, shade, beacon.glow]) if (o) o.visible = small; };
  const place = (g: Spot) => {
    spot = g; const q = layoutOf(g), key = JSON.stringify(q); if (key === laid) return false; laid = key; drop(near); drop(leads); drop(shade);
    const turnOf = (p: (typeof q.tripods)[number]) => Math.atan2(p.z - p.to[2], p.to[0] - p.x), feet = q.tripods.map((p): [number, number] => { const a = turnOf(p), c = Math.cos(a), s = Math.sin(a); return [p.x - 0.30 * c + 0.22 * s, p.z + 0.30 * s + 0.22 * c]; });
    near = build(true, (b, done) => { b.within([q.trolley.x, 0, q.trolley.z], [0, 0, 0], () => trolley(b, q.trolley.long, q.trolley.wide, q.trolley.r)); done('trolley'); b.within([q.hoist.x, 0, q.hoist.z], [0, q.hoist.turn, 0], () => hoist(b)); done('hoist'); b.within([q.rack.x, 0, q.rack.z], [0, 0, 0], () => rack(b)); done('cabinet'); for (const p of q.tripods) b.within([p.x, 0, p.z], [0, turnOf(p), 0], () => tripod(b, p.y)); done('two cameras'); });
    leads = build(false, (b, done) => { feet.forEach(([x, z], i) => { const lane = -4.08 - 0.07 * i; cable(b, [[x, z], [x - 0.5 - Math.abs(z - lane) * 0.45, lane], [-8.9 + 0.12 * i, lane], [PIT.x + 0.3 - 0.1 * i, PIT.z]], 5 + i); }); done('cables'); });
    shade = makeBlobs(q.tripods.map((p) => [p.x, p.z, 0.6, 0.6, 0, 0.4])); shade.material = blobs.material; lamp.mesh.position.set(q.rack.x, 0, q.rack.z); root.add(near, leads, shade); show(); return true;
  };
  // ---- what moves ----
  let shut = false, gateK = 1, flagK = 0, on = 0, clock = 0, armed = false, flown = -1, said = 'green', ticks: number[] = [], tick = 0, heard: Firing | null = null, calmed = false;
  const lay = () => { arm.rotation.x = -GATE.up * ease(gateK); flag.mesh.visible = flagK > 0.01; flag.mesh.position.y = 1.4 + (FLAG.tall - 0.62 - 1.4) * ease(flagK); };
  lay();
  return {
    root, /** Triangles of each thing, as built. */ count, /** The draw calls that they add to a picture of the range, as things stand now. */ get calls() { let n = 0; root.traverse((o) => { let seen = o.visible; for (let p = o.parent; p && seen; p = p.parent) seen = p.visible; if (seen && (o as THREE.Mesh).isMesh) n++; }); return n; },
    /** Another motor on the stand: what stands by it is put where that one wants it. True if anything was built again. */ place,
    /** What the company bought to be looked at: the van in its colours, its flag by the gate. `who`: the company, or null for one without a name. True if anything looks different now; `late` is called when the flag was painted after its font came. */
    dress(look: { van: boolean; flag: boolean; who: Maker | null }, late?: () => void) {
      const key = JSON.stringify(look); if (key === dressed) return false; dressed = key; const [one, two] = coloursOf(look.who), hex = (c: string) => new THREE.Color(c).getHex();
      drop(vanG); vanG = look.van ? vanOf(hex(one), hex(two)) : vanOf(); root.add(vanG); ownPole.visible = own.mesh.visible = look.flag;
      if (look.flag) { const draw = () => { if (dressed !== key) return; const g = cloth.getContext('2d')!, W = cloth.width, H = cloth.height; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = one; g.fillRect(0, 0, W, H); g.fillStyle = two; g.fillRect(0, 0.9 * H, W, 0.1 * H); if (look.who) { g.translate(0.08 * W, 0.08 * H); paintName(g, look.who, 0.84 * W, 0.74 * H, one, two); g.setTransform(1, 0, 0, 1, 0, 0); } clothT.needsUpdate = true; }, wait = look.who ? boardReady(look.who) : null; draw(); if (wait) void wait.then(() => { draw(); late?.(); }); }
      show(); return true;
    },
    /** Night, dusk or day, the wind in m/s, and rain. */
    world(h: number, wind: number, rain: boolean) { hour = h; blow = wind; flag.u.uRise.value = Math.min(1, wind / 6.5); flag.mesh.rotation.y = far; own.u.uRise.value = Math.max(0.35, flag.u.uRise.value); /* it is there to be read, so it never hangs quite limp */ own.mesh.rotation.y = far; beacon.u.uK.value = [1, 0.7, 0.3][h]; (blobs.material as THREE.ShaderMaterial).uniforms.uK.value = rain ? 0.4 : [0.5, 0.5, 0.6][h]; const s = rain ? SUN[0] : SUN[h]; blobs.position.set(s[0], 0, s[1]); const fog = scene.fog as THREE.FogExp2 | null; if (fog) { birds.u.uFog.value.copy(fog.color); birds.u.uDens.value = fog.density; } birds.u.uTone.value.setRGB(0.016, 0.017, 0.02).multiplyScalar([0.5, 1.6, 3][h]); },
    /** 0 Low to 3 Ultra; on a phone the small things go as on Low. */
    quality(l: number, onPhone: boolean) { level = l; small = l > 0 && !onPhone; show(); },
    /** A motor is about to be fired: the birds are in their trees again. */
    again() { armed = true; flown = -1; birds.mesh.visible = false; tick = 0; heard = null; },
    /** `real`: s of the player since the last step. `calm`: less shake and flash. `exit`: where the nozzle ends. */
    step(real: number, calm: boolean, w: When, f: Firing | null, exit: THREE.Vector3) {
      const closed = closedAt(w), dt = Math.min(real, 0.1); clock = (clock + dt) % 3600; calmed = calm;
      if (closed !== shut) { shut = closed; if (closed && w.t > -4) { gateK = 0; flagK = 1; on = 1; } /* the firing was joined late: all of it is as it would be by now */ else { propCue(closed ? 'gate-down' : 'gate-up', [GATE.x, 1, (GATE.pivot + GATE.rest) / 2]); propCue(closed ? 'flag-up' : 'flag-down', [FLAG.x, 4, FLAG.z]); if (small && !calm) propCue(closed ? 'beacon-on' : 'beacon-off', [BEACON.x, BEACON.y, BEACON.z]); /* or it does not turn, or is not lit */ } }
      { const to = shut ? 0 : 1, was_ = gateK; gateK = to > gateK ? Math.min(to, gateK + dt / GATE.secs) : Math.max(to, gateK - dt / GATE.secs); if (!gateK && was_ > 0) propCue('gate-shut', [GATE.x, 1, GATE.rest]); const up = shut ? 1 : 0; flagK = up > flagK ? Math.min(up, flagK + dt / FLAG.secs) : Math.max(up, flagK - dt / 2); lay(); }
      on += ((shut ? 1 : 0) - on) * Math.min(1, 4 * dt); beacon.u.uOn.value = on; beacon.u.uA.value = calm ? 9 : (beacon.u.uA.value + 2 * Math.PI * BEACON.turns * dt) % (2 * Math.PI); flag.u.uT.value = (flag.u.uT.value + dt * (calm ? 0.35 : 1)) % 1000; own.u.uT.value = (flag.u.uT.value + 3.1) % 1000;
      { const s = lampAt(w), i = s === 'green' ? 0 : s === 'amber' ? 1 : 2, blink = s !== 'amber' || calm || (clock * 1.1) % 1 < 0.6; if (s !== said) { said = s; if (spot && small) propCue('lamp', [layoutOf(spot).rack.x, 1.8, layoutOf(spot).rack.z]); } lamp.set(blink ? i : -1, [1, 0.8, 0.5][hour]); }
      // the birds go up once for each firing, at the bang, unless the player asked for less movement
      if (armed && w.fired && w.t >= 0 && w.t < 1.5) { armed = false; if (small && !calm) { flown = 0; propCue('birds', birds.u.uFrom.value.toArray()); } } if (flown >= 0) { flown += dt; birds.u.uT.value = flown; birds.mesh.visible = flown < 11.5; if (flown >= 11.5) flown = -1; }
      // after the burn the nozzle ticks as it cools
      const since = w.fired && !w.lost ? w.t - w.end : -1; if (f && f !== heard) { heard = f; ticks = ticksOf(Math.round(f.impulse) + f.frames.length, f.burnTime); tick = 0; while (tick < ticks.length && ticks[tick] <= since) tick++; }
      if (since >= 0) { let due = false; while (tick < ticks.length && ticks[tick] <= since) { tick++; due = true; } if (due) propCue('tick', exit.toArray()); } else if (since < -0.5) tick = 0;
    },
    /** For the tests and the pictures: how things stand. */ get now() { return { dressed, shut, gate: gateK, flag: flagK, beacon: on, lamp: said, birds: flown, ticks: ticks.length, tick, small, level, calm: calmed, wind: blow, laid }; },
  };
}
export type Props = ReturnType<typeof makeProps>;
