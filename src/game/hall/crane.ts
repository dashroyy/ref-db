// The overhead crane of the hall, in the parts that move against each other: the bridge along the rails, the crab across it, the ropes, and the block with its hook, and a case in two slings that
// hangs on it when there is one to carry. Where the hook is follows from the trip (lib/game/hallcrane.ts); how the block swings after it is worked out here. It throws no shadow: it is
// under the roof, and a shadow that moves would have to be drawn anew for every picture.
import * as THREE from 'three';
import { HALL, type HallPlan, type Spot } from '../../lib/game/hallplan.ts';
import { CRANE, carryOver, carrying, homeOf, hookAt, leaving, slewOf, strolling, turnAt, type Leg, type Place } from '../../lib/game/hallcrane.ts';
import { rng } from '../materials.ts';
import { propCue } from '../props/cue.ts';
import { makeBag, type Bag, type Stuff } from './kit.ts';
import { TONE } from './shell.ts';
import type { Work } from './work.ts';

const RAIL = 5.75, Y = RAIL + 0.62, Z0 = HALL.z0 + 0.62, Z1 = HALL.z1 - 0.62, MID = (Z0 + Z1) / 2, W = Z1 - Z0, YELLOW = TONE.yellow;
/** The two girders on their end carriages, with the pendant that hangs from them. x = 0 is between them. */
function bridge(b: Bag) {
  for (const s of [-1, 1]) { b.box('body', YELLOW, [0.24, 0.62, W - 0.3], [s * 0.72, Y, MID], { r: 0.42, c: 0.012 }); b.box('metal', 0x8b8782, [0.05, 0.05, W - 0.4], [s * 0.72, Y + 0.335, MID], { r: 0.35 }); b.box('body', 0xb98612, [0.32, 0.02, W - 0.3], [s * 0.72, Y - 0.315, MID], { r: 0.5 }); const e = s < 0 ? Z0 : Z1; b.box('body', YELLOW, [2.5, 0.30, 0.26], [0, RAIL + 0.33, e], { r: 0.42, c: 0.012 }); for (const t of [-1, 1]) { b.bar('metal', 0x77736d, 0.13, 0.08, [t * 1.02, RAIL + 0.29, e], 'z', { r: 0.3 }); b.box('body', TONE.black, [0.10, 0.14, 0.14], [t * 1.3, RAIL + 0.33, e], { r: 0.8 }); } b.bar('body', TONE.blue, 0.10, 0.32, [0.62, RAIL + 0.38, e + -s * 0.28], 'z', { r: 0.4 }); }
  for (const s of [-1, 1]) b.label('load', 1.05, [s * 0.842, Y, MID + 1.6], [0, (s * Math.PI) / 2, 0]);
  b.pipe('body', TONE.black, [[0.9, Y - 0.2, MID + 8.2], [0.9, 3.2, MID + 8.22], [0.9, 1.5, MID + 8.2]], 0.012, { sides: 6, per: 6 }); b.box('body', TONE.yellow, [0.07, 0.30, 0.07], [0.9, 1.36, MID + 8.2], { r: 0.45, c: 0.02 }); for (let i = 0; i < 5; i++) b.bar('body', i ? TONE.black : TONE.red, 0.012, 0.02, [0.9, 1.46 - 0.045 * i, MID + 8.16], 'z');
}
/** The crab with its drum. z = 0 is over the hook. */
function crab(b: Bag) { b.box('body', TONE.dark, [1.7, 0.10, 0.9], [0, Y + 0.42, 0], { r: 0.5 }); for (const s of [-1, 1]) for (const t of [-1, 1]) b.bar('metal', 0x77736d, 0.08, 0.06, [s * 0.72, Y + 0.40, t * 0.34], 'z'); b.bar('metal', 0x8a8f93, 0.17, 0.72, [0, Y + 0.62, 0], 'x', { r: 0.4 }); for (let i = 0; i < 9; i++) b.bar('metal', 0x5c5f62, 0.178, 0.03, [-0.26 + 0.065 * i, Y + 0.62, 0], 'x', { r: 0.5 }); b.box('body', TONE.blue, [0.34, 0.34, 0.5], [0.62, Y + 0.64, 0], { r: 0.42, c: 0.02 }); }
/** The block with its hook. The hook's bowl is at y = 0. */
function block(b: Bag) { b.box('body', YELLOW, [0.22, 0.34, 0.16], [0, 0.34, 0], { r: 0.4, c: 0.03 }); for (const s of [-1, 1]) b.bar('metal', 0x6e7174, 0.11, 0.02, [s * 0.12, 0.36, 0], 'x'); b.bar('metal', 0x7c8084, 0.022, 0.14, [0, 0.12, 0], 'y'); b.put('metal', { ...hookShape(0.075, 0.021) }, 0x6d7074, [0, 0, 0], { r: 0.45 }); }
function hookShape(R: number, r: number) { const p: number[] = [], n: number[] = [], i: number[] = [], N = 22, K = 10; for (let a = 0; a <= N; a++) { const t = -0.5 * Math.PI - 0.15 + (1.42 * Math.PI * a) / N, k = a / N, s = r * (1 - 0.55 * k ** 3) * (k < 0.1 ? 0.8 + 2 * k : 1), cx = R * Math.cos(t + Math.PI), cy = R * Math.sin(t + Math.PI); for (let j = 0; j <= K; j++) { const w = (2 * Math.PI * j) / K, nx = Math.cos(w) * Math.cos(t + Math.PI), ny = Math.cos(w) * Math.sin(t + Math.PI), nz = Math.sin(w); p.push(cx + s * nx, cy + s * ny, s * nz); n.push(nx, ny, nz); if (a < N && j < K) { const q = a * (K + 1) + j; i.push(q, q + K + 1, q + 1, q + 1, q + K + 1, q + K + 2); } } } return { p, n, i }; }
/** Two soft slings from the hook round the case, whose middle is `drop` under the hook. */
function slings(b: Bag, L: number, R: number, drop: number) { const x0 = Math.min(0.30 * L, 0.9), w = Math.min(0.06, 0.08 * L); for (const e of [-1, 1]) { b.bar('body', 0xb0541c, R + 0.004, w, [e * x0, -drop, 0], 'x', { r: 0.8, c: 0, bore: R * 0.98, seg: 28 }); for (const z of [-1, 1]) b.beam('body', 0xb0541c, [e * x0, -drop + 0.25 * R, z * R * 0.985], [e * 0.018, -0.055, z * 0.012], w * 0.8, 0.007, { r: 0.8, c: 0 }); } }

export function makeCrane(first: HallPlan, M: Record<Stuff, THREE.Material>) {
  const group = new THREE.Group(), part = (f: (b: Bag) => void) => { const b = makeBag(); f(b); const g = b.done(M, false); group.add(g); return g; }; group.name = 'crane';
  const beam = part(bridge), cart = part(crab), ropes = part((b) => { for (const s of [-1, 1]) for (const t of [-0.05, 0.05]) b.rod('metal', 0x55585b, [s * 0.09, 0, t], [s * 0.07, -1, t], 0.006, { seg: 6, r: 0.5 }); }), hook = part(block), load = new THREE.Group(); hook.add(load); load.visible = false;
  let plan = first, legs: Leg[] | null = null, t = 0, leg = 0, wait: number = CRANE.first, away = false, held = false, last = [0, 0, 0], dress: Work | null = null, want = false, r = rng(77), a = [0, 0], v = [0, 0], was = [0, 0], speed = [0, 0]; const at = { x: 0, z: 0, y: CRANE.hang as number };
  const lay = () => { beam.position.x = at.x; cart.position.set(at.x, 0, at.z); const top = Y + 0.5, up = at.y + 0.42; ropes.position.set(at.x, top, at.z); ropes.scale.y = top - up; ropes.rotation.set(a[1], 0, a[0]); hook.position.set(at.x + (top - up) * Math.sin(a[0]), top - (top - up) * Math.cos(a[0]) * Math.cos(a[1]) - 0.42, at.z - (top - up) * Math.sin(a[1])); hook.rotation.set(a[1] * 0.6, 0, a[0] * 0.6); };
  const home = () => { Object.assign(at, homeOf(plan), { y: CRANE.hang }); a = [0, 0]; v = [0, 0]; speed = [0, 0]; was = [at.x, at.z]; legs = null; away = false; load.visible = false; last = [at.x, at.y, at.z]; lay(); }; home();
  /** The case on the hook: built when there is one to carry, of the player's own size. */
  const dropOf = () => { const { R, L } = dress!.size; return 0.30 + R + 0.36 * Math.min(L, 2.0); }, hang = () => { if (load.children.length || !dress) return; const { R, L, wall } = dress.size, drop = dropOf(), b = makeBag(); slings(b, L, R, drop); const g = b.done(M, false), tube = new THREE.Mesh(dress.tube(L, R, wall, 64), dress.M.case); tube.position.y = -drop; load.rotation.y = slewOf(L); load.add(g, tube); };
  const unhang = () => { for (const o of [...load.children]) { o.removeFromParent(); if (!o.userData.theirs) o.traverse((q) => (q as THREE.Mesh).geometry?.dispose()); } };
  let job: { o: THREE.Object3D; legs: Leg[]; a: Place; b: Place; secs: number; t: number; part: number | null; then?: () => void } | null = null;
  /** The thing is off the hook, and whoever gave it may put it where it belongs. */
  const letGo = () => { if (!job) return; const j = job; job = null; j.o.removeFromParent(); unhang(); load.visible = false; load.rotation.y = 0; legs = null; j.then?.(); };
  const run = (l: Leg[]) => { legs = l; t = 0; leg = 0; away = true; const s = l[0]; at.x = s.x; at.z = s.z; at.y = s.y; was = [s.x, s.z]; a = [0, 0]; v = [0, 0]; speed = [0, 0]; load.visible = s.load; };
  /** The block hangs behind when the crane sets off, and swings on a little when it stops. */
  const swing = (h: number) => { const len = Math.max(1, Y - at.y); if (h > 1e-4) for (let i = 0; i < 2; i++) { const now = i ? at.z : at.x, sp = (now - was[i]) / h, acc = Math.max(-6, Math.min(6, (sp - speed[i]) / h)); speed[i] = sp; was[i] = now; const n = 3, k = h / n, push = i ? 1 : -1; for (let j = 0; j < n; j++) { v[i] += (-(9.81 / len) * a[i] + (push * acc * 0.5) / len - 0.55 * v[i]) * k; a[i] += v[i] * k; } a[i] = Math.max(-0.12, Math.min(0.12, a[i])); } };
  const cue2 = (i: number) => propCue(i > 3 ? 'crane-stop' : i === 2 ? 'crane-run' : 'crane-hoist', [at.x, RAIL, at.z]);
  const cue = (i: number) => { if (!legs || i < 1 || i >= legs.length) return propCue('crane-stop', [at.x, RAIL, at.z]); const p = legs[i - 1], q = legs[i]; propCue(Math.abs(q.x - p.x) + Math.abs(q.z - p.z) > 0.1 ? 'crane-run' : 'crane-hoist', [at.x, RAIL, at.z]); };
  return {
    group, /** Another motor is on the machines, and what they say of it. */ dress(w: Work) { letGo(); dress = w; unhang(); },
    /** The hall has been built for longer motors. */ hall(p: HallPlan) { letGo(); plan = p; home(); }, /** It stands at home and stays there: for somebody who asked for less movement. */ still(on: boolean) { held = on; if (on) home(); },
    /** The plan is played. A case has just been set down at a station that is `top` m high; or, with no station, one is on its way along the hall. */
    bring(to: Spot | null, top: number, from: number) { if (held || want || job) return; const l = to ? leaving(plan, to, top) : carrying(plan, from, dress ? dropOf() + dress.size.R : 1); if (l[0].load) hang(); run(l); cue(1); },
    /** Carries `o` from `a` to `b` in just `secs`, in two slings, and calls `then` when it is there. The middle of `o` is its origin, and its axis lies along x. `L`, `R`: how long it is, and its radius, m. With `work(part)` it goes by that and not by the clock, and lets go when `carry` is given nothing. */
    carry(o: THREE.Object3D | null, a?: Place, b?: Place, secs = 4, L = dress?.size.L ?? 1, R = dress?.size.R ?? 0.1, then?: () => void) {
      letGo(); if (!o || !a || !b) return; const drop = 0.30 + R + 0.36 * Math.min(L, 2), g = makeBag(); unhang(); slings(g, L, R, drop); const s = g.done(M, false), box = new THREE.Group(); box.userData.theirs = true; box.position.y = -drop; box.add(o); o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); load.add(s, box); job = { o, legs: carryOver(plan, a, b, secs, drop, R), a, b, secs, t: 0, part: null, then }; run(job.legs); legs = null; load.rotation.y = a.turn ?? 0; lay(); leg = 1; cue2(1);
    },
    /** How far the trip of `carry` is, 0–1; null: it goes by the clock. */ work(part: number | null) { if (job) job.part = part === null ? null : Math.min(1, Math.max(0, part)); },
    /** Nobody plays the plan any more. */ free() { letGo(); if (load.visible || away) { const h = homeOf(plan); if (load.visible) home(); else if (!legs) run([{ ...at, secs: 0, load: false }, { ...h, y: CRANE.high, secs: 1.6 + Math.abs(at.x - h.x) / CRANE.walk, load: false }, { ...h, y: CRANE.hang, secs: 1.4, load: false }]); } wait = CRANE.first; },
    /** `busy`: something of the people hangs where its hook is at home, so it has to be there. `play`: the plan is played, and it waits for its orders. */
    step(dt: number, busy: boolean, play: boolean) {
      const h = Math.min(dt, 0.1); if (job) { // somebody's own thing hangs on the hook
        const j = job; j.t = j.part !== null ? j.part * j.secs : held ? j.secs : Math.min(j.secs, j.t + dt); const q = hookAt(j.legs, j.t); at.x = q.x; at.z = q.z; at.y = q.y; load.visible = true; load.rotation.y = turnAt(j.legs, j.t, j.a, j.b); if (q.leg !== leg) { leg = q.leg; cue2(leg); } away = true; if (j.part === null && !held) swing(h); else { a = [0, 0]; v = [0, 0]; was = [at.x, at.z]; speed = [0, 0]; } const own = a, last = j.legs[3].secs, k = Math.min(1, Math.max(0, (j.t - j.secs + last) / last)); a = a.map((w) => w * (1 - k) ** 2); lay(); a = own; /* it hangs still when it comes down */ if (j.part === null && j.t >= j.secs) letGo(); return;
      }
      if (busy !== want) { want = busy; if (busy) home(); } if (held || want) return;
      if (!legs) { if (!play && (wait -= h) <= 0) { wait = CRANE.gap[0] + (CRANE.gap[1] - CRANE.gap[0]) * r(); run(strolling(plan, at, r(), r())); cue(1); } }
      if (legs) { t += h; const q = hookAt(legs, t); at.x = q.x; at.z = q.z; at.y = q.y; load.visible = q.load; if (q.leg !== leg) { if (leg) cue(q.leg); leg = q.leg; } if (q.done) { legs = null; leg = 0; const o = homeOf(plan); away = Math.hypot(at.x - o.x, at.z - o.z) > 0.1; } }
      swing(h); lay();
    },
    /** Once after each step, `dt` s long: what is heard for as long as it moves, which is its motors along the hall, and its hoist. A crane that is put somewhere else at once has not moved. */
    hum(dt: number) { const h = Math.max(dt, 1e-3), v = Math.hypot(at.x - last[0], at.z - last[2]) / h, up = Math.abs(at.y - last[1]) / h, p = [at.x, RAIL, at.z] as const; last = [at.x, at.y, at.z]; if (v > 0.05 && v < 9) propCue('crane-run', p); if (up > 0.03 && up < 6) propCue('crane-hoist', p); },
    /** For the tests and the pictures. */ get now() { return { x: at.x, y: at.y, z: at.z, load: load.visible, running: !!legs, wait, away }; }, /** Set off now. */ go() { wait = 0; },
    dispose() { unhang(); },
  };
}
export type Crane = ReturnType<typeof makeCrane>;
