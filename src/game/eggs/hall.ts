// Two eggs in the workshop, both at the station where a case is rolled and welded, which is the first one that a player sees. 'duck': a rubber duck on the box on the tool trolley.
// 'cat': a cat asleep on the welding set, which is warm; she is there on one visit in five. Both are built when that station is first in the picture, and stand on it as long as it stands:
// when the station is built again for another motor, they are put back. The cat breathes, unless less movement was asked for. A click finds either.
import * as THREE from 'three';
import { makeBag, type Bag, type Stuff } from '../hall/kit.ts';
import type { Hall } from '../hall/scene.ts';
import type { Spot } from './range.ts';

const OFTEN = 0.2; // how often the cat is there
const ball = (r: number, flat = 1): [number, number][] => [[-r, 0], [-0.87 * r, 0.5 * r * flat], [-0.5 * r, 0.87 * r * flat], [0, r * flat], [0.5 * r, 0.87 * r * flat], [0.87 * r, 0.5 * r * flat], [r, 0]];
/** A bath duck, 0.15 m long: it looks along +x. */
function duck(b: Bag) {
  const Y = 0xe8b81a, O = 0xd9651a; b.turned('body', Y, [[-0.07, 0.012], [-0.06, 0.03], [-0.035, 0.046], [0, 0.052], [0.035, 0.046], [0.058, 0.03], [0.07, 0]], [0, 0.046, 0], 'x', { r: 0.35, seg: 14 }); b.turned('body', Y, [[-0.02, 0], [0.012, 0.016], [0.03, 0.005]], [-0.066, 0.075, 0], 'x', { r: 0.35, seg: 8, turn: [0, 0, -0.9] });
  b.turned('body', Y, ball(0.034), [0.04, 0.108, 0], 'y', { r: 0.35, seg: 12 }); b.box('body', O, [0.03, 0.011, 0.03], [0.078, 0.102, 0], { r: 0.4, c: 0.004 }); for (const e of [-1, 1]) b.turned('body', 0x151515, ball(0.0055), [0.062, 0.118, e * 0.02], 'y', { r: 0.2, seg: 6 });
}
/** A cat curled up asleep, 0.42 m across: her head lies on her paws at +x, and her tail comes round to it. */
function cat(b: Bag) {
  const G = 0x6f6b64, W = 0xe6e0d4, R = 0.105, arc = (from: number, to: number, n: number, r: number, y: number) => Array.from({ length: n + 1 }, (_, i): [number, number, number] => { const a = from + ((to - from) * i) / n; return [r * Math.cos(a), y, r * Math.sin(a)]; });
  b.pipe('body', G, arc(0.5, 5.1, 10, R, 0.07), 0.078, { sides: 10, per: 3, r: 0.85 }); b.turned('body', G, ball(0.105, 0.6), [0, 0.066, 0], 'y', { r: 0.85, seg: 12 }); // her back in a ring, and what fills it
  b.turned('body', G, ball(0.062), [0.125, 0.085, 0.05], 'y', { r: 0.85, seg: 12 }); b.turned('body', W, ball(0.026), [0.172, 0.068, 0.066], 'y', { r: 0.85, seg: 8 });
  for (const e of [-1, 1]) b.turned('body', G, [[0, 0.024], [0.04, 0.002]], [0.118 + e * 0.012, 0.132, 0.05 + e * 0.036], 'y', { r: 0.85, seg: 6 });
  b.pipe('body', G, arc(5.0, 6.9, 8, R + 0.085, 0.03), 0.02, { sides: 7, per: 3, r: 0.85 }); for (const e of [-1, 1]) b.turned('body', W, ball(0.02), [0.19, 0.022, 0.02 + e * 0.03], 'y', { r: 0.85, seg: 6 });
}

export function makeHallEggs() {
  let on: boolean | null = null, made: { duck: THREE.Group; cat: THREE.Group } | null = null, at: Hall | null = null, clock = 0; const v = new THREE.Vector3();
  const build = (h: Hall) => { const of = h.surface.M as Record<Stuff, THREE.Material>, one = (f: (b: Bag) => void, name: string) => { const b = makeBag(0.002); f(b); const g = b.done(of, false); g.name = name; return g; }; return { duck: one(duck, 'egg-duck'), cat: one(cat, 'egg-cat') }; };
  return {
    /** Once in each picture of the workshop. */
    frame(h: Hall, real: number, calm: boolean) {
      const s = h.station; if (!s || s.key !== 'weld') return; if (!made || at !== h) { made = build(h); at = h; } on ??= Math.random() < OFTEN;
      if (made.duck.parent !== s.group) { // the station is new, or built again: where its trolley and its welding set stand follows from the size of the case (hall/weld.ts)
        const { R, L, s: k } = h.shop.work.size, long = L + 0.9, back = -(R + 0.46 + 0.1 * k), put = (g: THREE.Group, x: number, z: number, turn: number, p: [number, number, number], own: number) => { g.position.set(x + p[0] * Math.cos(turn) + p[2] * Math.sin(turn), p[1], z - p[0] * Math.sin(turn) + p[2] * Math.cos(turn)); g.rotation.y = turn + own; s.group.add(g); };
        put(made.duck, long / 2 + 1.35, 0.15, -0.9, [0.05, 1.05, -0.12], 1.9); put(made.cat, -long / 2 - 0.95, back - 0.05, 0.2, [0, 0.81, -0.04], 0.7); made.cat.visible = on;
      }
      if (on && !calm) { clock += Math.min(real, 0.1); made.cat.scale.y = 1 + 0.035 * Math.sin(clock * 1.9); } else if (made.cat.scale.y !== 1) made.cat.scale.y = 1;
    },
    /** What a click can find just now, in the axes of the workshop. */
    spots(h: Hall): Spot[] { const s = h.station; if (!made || !s || made.duck.parent !== s.group) return []; s.group.updateMatrixWorld(); const of = (g: THREE.Group, up: number, r: number): [number, number, number, number] => { v.set(0, up, 0).applyMatrix4(g.matrixWorld); return [v.x, v.y, v.z, r]; }; return [{ key: 'duck', balls: [of(made.duck, 0.07, 0.11)] }, ...(on ? [{ key: 'cat', balls: [of(made.cat, 0.08, 0.2)] }] : [])]; },
    /** For the tests and the pictures: the cat is there, or not. */ set cat(v_: boolean) { on = v_; if (made) made.cat.visible = v_; },
  };
}
