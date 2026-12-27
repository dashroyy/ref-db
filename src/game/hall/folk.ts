// The people in the machine hall in the picture (lib/game/hallcrew.ts says who does what where): the crowd in the middle, the one or two behind the station that is looked at, what they hold, the things that
// stand there for them, and the cat. The figures are those of the range (crew.ts).
import { HALL_CLOTH } from '../../lib/game/crew.ts';
import * as THREE from 'three';
import { crowd, isles, lane, marks, shows, type Desk, type IsleKey } from '../../lib/game/hallcrew.ts';
import type { HallPlan, StationKey } from '../../lib/game/hallplan.ts';
import { diceOf, makeDealer, type Dealer } from '../../lib/game/deal.ts';
import { PARTS, smooth } from '../../lib/game/gait.ts';
import type { Thing, Troupe } from '../../lib/game/stage.ts';
import { makeCrew, type Lit } from '../crew.ts';
import { makeNotice } from '../notice.ts';
import { makeThings } from '../things.ts';

const MOST = 16, FADE = 0.45, STILL = 2, EARLY = 24, CAT = 0.22; // figures at once; s in which one deal takes the place of another; the moment at which they stand still; s that the crowd has been at it, at most, when it is first seen; how often the cat is there
export function makeFolk(scene: THREE.Scene, sunWay: THREE.Vector3) {
  const crew = makeCrew(2 * MOST), u = crew.u, held = makeThings(u, 14), group = new THREE.Group(), notice = makeNotice(); group.name = 'folk'; group.add(crew.group, held.mesh); scene.add(group); u.uTone.value.setRGB(...HALL_CLOTH); u.uSky.value.setRGB(0.42, 0.45, 0.50); u.uLow.value.setRGB(0.22, 0.21, 0.19); u.uRim.value = 0.012; const fog = scene.fog as THREE.FogExp2; u.uFog.value.copy(fog.color); u.uDens.value = fog.density;
  const key = new THREE.Color(1, 0.94, 0.85), lit: Lit = { key: new THREE.Color(), way: sunWay.clone(), patch: 0.75 }, J = new Float32Array(PARTS.many * MOST), G = new Float32Array(PARTS.many * MOST), seenBy = new Float32Array(MOST), ghostly = new Float32Array(MOST);
  let all: Troupe | null = null, near: Troupe | null = null, o = { seed: 0, n: 0, dealer: makeDealer() as Dealer, acts: true, calm: false }, T = 0, t = 0, clock = 0, seed = 1, many = MOST, calm = false, was = '', at = '', fade = 1, had = 0, ghosts = 0, cat: Thing | null = null, dealer: Dealer = o.dealer, dice = diceOf(1), stands: ReadonlyMap<IsleKey, THREE.Group> = new Map(), moved = false, there = false;
  let view: THREE.PerspectiveCamera | null = null; const V = new THREE.Vector3();
  /** Whether somebody at x, z can be in the picture, or in the floor that mirrors it. */
  const inPicture = (x: number, z: number) => { if (!view) return true; V.set(x, 1, z).applyMatrix4(view.matrixWorldInverse); const e = view.projectionMatrix.elements; return V.z < 1 && Math.abs(e[0] * V.x + e[8] * V.z) < Math.max(0, -V.z) + 2 * e[0]; };
  const cut = () => { if (had) { G.set(J); ghostly.set(seenBy); ghosts = had; fade = 0; } };
  return {
    group, crew, /** How many of them there are at most in the middle. */ set many(n: number) { if (n !== many) { many = n; all = null; } }, /** They stand still. */ set quiet(v: boolean) { if (v !== calm) { calm = v; all = near = null; } }, /** The number of the next deal. */ set luck(n: number) { seed = n; }, /** What they have played lately. */ set dealer(d: Dealer) { dealer = d; }, set eye(c: THREE.PerspectiveCamera) { notice.eye = view = c; },
    /** The hall is entered: others are there. */ enter() { all = near = null; }, /** The things that stand there for them, which are shown and hidden with them. */ set stands(m: ReadonlyMap<IsleKey, THREE.Group>) { stands = m; for (const g of m.values()) g.visible = false; there = false; }, /** What is painted on the floor for them, if they are there. */ marks: (p: HallPlan) => (there ? marks(p) : []),
    /** `wide`: all of the hall is looked at. `busy`: the plan is played, and all of them work. Returns whether something that stands there has come or gone. */
    step(dt: number, plan: HallPlan, key_: StationKey, wide: boolean, busy: boolean, cam: THREE.Vector3, dim: number, desk?: Desk): boolean {
      clock = (clock + (calm ? 0 : dt)) % 3600; const id = `${key_}${wide}`, hall = `${plan.bay}${busy}`; moved = false;
      if (many && (!all || hall !== was)) { cut(); dice = diceOf(seed); o = { seed: seed++, n: calm ? Math.min(many, 8) : Math.max(1, many - Math.floor(0.3 * many * dice())), dealer, acts: !busy && !calm, calm }; all = crowd(plan, o, wide ? key_ : undefined, desk); T = calm ? STILL : EARLY * dice(); was = hall; at = ''; notice.again();
        // the cat sleeps on the crate, or sits there and watches
        const q = isles(plan).find((e) => e.key === 'goods')!, low = dice() < 0.5; cat = dice() < CAT && !busy ? { kind: low ? 'cat' : 'sitting', at: [q.x + 0.46, 0.945, q.z + 0.02], to: [0, 1, 0], h: low ? 1.5 + 0.2 * dice() : 1.2 + 0.8 * dice(), size: [1, 1, 1], tint: 0, seen: 1 } : null; }
      if (many && id !== at) { if (at) cut(); near = wide ? null : lane(plan, key_, { ...o, seed: seed++ }); t = calm ? STILL : 0; at = id; notice.again(); } if (!many && had) cut(); if (!many) { all = near = null; cat = null; }
      fade = Math.min(1, fade + dt / FADE); const e = smooth(0, 1, fade); crew.begin(); held.begin(); had = 0; lit.key.copy(key).multiplyScalar(1.7 * dim); let seen = false;
      const draw = (q: Troupe, time: number, lens: (x: number, z: number) => number) => { for (let i = 0; i < q.n && had < MOST; i++) { const { seen: on, m } = q.now(i, time), k = on ? lens(m.x, m.z) : 0; if (k < 0.01) continue; const n = PARTS.many * had; if (!q.draw(J, n, i, time, clock, null, wide ? 0 : 1 - smooth(3.9, 4.5, Math.hypot(m.x - cam.x, m.z - cam.z)))) continue; seenBy[had++] = k; crew.add(J, n, k * e, lit); seen = true; } for (const v of q.things(time)) held.add(v, e * lens(v.at[0], v.at[2]), lit); };
      if (all) { view?.updateMatrixWorld(); const lens = (x: number, z: number) => (inPicture(x, z) ? shows(plan, key_, !wide, cam.x, cam.z, x, z) : 0); draw(all, T, lens); if (cat) held.add(cat, e * lens(cat.at[0], cat.at[2]), lit); if (seen && !calm) { T += dt; all.ahead(T); all.forget(T); } }
      if (near) { draw(near, t, () => 1); if (!calm) { t += dt; near.ahead(t); near.forget(t); } } if (!calm) { if (wide) notice.step(dt, all, T, dice); else notice.step(dt, near, t, dice); }
      if (fade < 1) for (let i = 0; i < ghosts; i++) crew.add(G, PARTS.many * i, (1 - e) * ghostly[i], lit); crew.done(null); held.done(); group.visible = had > 0 || fade < 1 || held.count > 0;
      if (there !== many > 0) { there = many > 0; moved = true; } for (const q of isles(plan)) { const g = stands.get(q.key), on = many > 0 && [-1, 1].every((s) => shows(plan, key_, !wide, cam.x, cam.z, q.x + s * q.w, q.z) > 0.3); if (g && g.visible !== on) { g.visible = on; moved = true; } } return moved;
    },
    /** For the tests with pictures. */ get now() { const q = (r: Troupe | null, v: number) => r?.plays.filter((p) => p.b > v - 1 && p.a < v + 20).map((p) => `${p.id} ${(p.a - v).toFixed(0)}…${(p.b - v).toFixed(0)}`); return { at, T, t, count: crew.count, held: held.count, n: all?.n, cat: cat?.kind, all: q(all, T), near: q(near, t) }; }, set time(v: number) { T = t = v; },
  };
}
