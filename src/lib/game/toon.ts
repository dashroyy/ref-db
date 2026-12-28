// The panic as a cartoon: what drawn people do and real ones do not. At the siren they shrink, jump up like a star and hang there a moment too long; they wind up, their legs whirl on the spot, and they shoot
// off. Each runs in another way (LEGS), the arms are like hoses and come after the shoulders, and the whole figure is squashed and stretched. All of it follows from the time alone, and it is only a drawing:
// where somebody is and when they are inside is settled in crew.ts, as for anybody. Nobody is hurt. For the calm there is none of it. Pure. Metres, seconds and radians.
import type { Moment, Who } from './gait.ts';
import type { Fx, P3, Thing } from './stage.ts';

/** How the legs go in a panic. `wheel`: they whirl, and the body lies far forward. `heels`: they whirl ahead of a body that leans far back. `knees`: up to the chest. `wobble`: wide and short, with both arms over the head, from side to side. `scurry`: tiny steps on tiptoe. `leap`: long jumps, and the legs pedal in the air. */
export const LEGS = ['wheel', 'knees', 'wobble', 'scurry', 'leap', 'heels'] as const; export type Legs = (typeof LEGS)[number];
/** What somebody does beside the run, one at most in a firing. `hat`: the hat stays in the air, comes down when they are gone, and rolls to a stop. `trot`: the hat hops in after them. `papers`: they fly up and drift down. `skid`: round the bend on one leg. `brake`: heels dug in before the door, and a bounce. */
export const SMALL = ['hat', 'trot', 'papers', 'skid', 'brake'] as const; export type Small = (typeof SMALL)[number];
/** What the cartoon adds to a moment: the legs, how often they have gone round, where they are between two steps (0: a foot takes the weight, 0.5: in the air), how much of the run there is in the back and the arms, 0–1, how much of a skid, and how near a door is, 0–1: the arms go through it with the body, and not through the wall. */
export interface Toon { legs: Legs; turn: number; step: number; run: number; skid?: number; near?: number }

const TAU = 2 * Math.PI, sin = Math.sin, cos = Math.cos, mix = (a: number, b: number, k: number) => a + (b - a) * k, frac = (v: number) => v - Math.floor(v);
const ease = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
type Feet = Moment['feet'];
/** Both feet: how far ahead, how far to the side, how high, and how far the heel is up. */
const feetAt = (m: { x: number; z: number; h: number }, f: (j: number, side: number) => readonly [ahead: number, wide: number, lift: number, tip: number]): Feet => { const S = sin(m.h), C = cos(m.h); return [0, 1].map((j) => { const side = j ? -1 : 1, [u, w, lift, tip] = f(j, side); return { x: m.x + u * S + side * w * C, z: m.z + u * C - side * w * S, lift: Math.max(0, lift), tip, down: lift < 0.015 }; }); };

// ---- the legs ----
/** `rate`: how often they go round in a second. `up`: how high the body goes with each step, m. `give`: how far it is squashed and stretched. `share`: of a round that a foot carries the weight; the body is off the ground only while none of them does. */
export const GAIT: Record<Legs, { rate: number; up: number; give: number; share?: number }> = { wheel: { rate: 4.6, up: 0.05, give: 0.05 }, heels: { rate: 4, up: 0.05, give: 0.06 }, knees: { rate: 2.7, up: 0.15, give: 0.13, share: 0.26 }, wobble: { rate: 2.25, up: 0.09, give: 0.11, share: 0.31 }, scurry: { rate: 4.6, up: 0, give: 0.03, share: 0.45 }, leap: { rate: 2.9, up: 0.5, give: 0.17 } };
const JUMPS = 1.85, ROUND = 0.39, FLAT = 0.68; // leaps in a second; half of the wheel that the feet go round, m, and how much lower it is than it is long, so that a foot does not come up into the hip
/** The feet go round like the spokes of a wheel. `ahead`: where its middle is, m. */
const round = (m: Moment, turn: number, r: number, ahead: number, up = 0, splay = 0.07): Feet => feetAt(m, (j) => { const a = TAU * (turn + j / 2), high = FLAT * r * (1 - sin(a)); return [ahead + r * cos(a), 0.09 + (splay * high) / (2 * r + 1e-6), up + high, 0.55 - 0.75 * cos(a)]; });
/** Steps that keep to the pace: a foot that takes the weight goes back as fast as the body goes on. `share`: of a round that it stands. */
const steps = (m: Moment, turn: number, rate: number, share: number, lift: number, wide: number, tip: number, up: number, ahead = 0): Feet => feetAt(m, (j) => { const p = frac(turn + j / 2), far = Math.min(tip > 0.5 ? 0.2 : 0.3, (m.v * share) / (2 * rate)); if (p < share) return [far * (1 - (2 * p) / share), wide, 0, tip]; const q = (p - share) / (1 - share); return [mix(-far, far, ease(0, 1, q)) + ahead * sin(Math.PI * q), wide * (1 + 0.5 * sin(Math.PI * q)), up + lift * sin(Math.PI * ease(-0.06, 1, q)), Math.max(tip, (1 - q) * ease(0, 0.16, q))]; });
/** The feet of a run of this kind after so many turns. */
export const legsAt = (m: Moment, legs: Legs, turn: number, up = m.up ?? 0): Feet => { const { rate, share = 0 } = GAIT[legs]; return legs === 'wheel' ? round(m, turn, ROUND, -0.05, up) : legs === 'heels' ? round(m, turn, ROUND, 0.34, up) : legs === 'leap' ? round(m, turn, 0.3 + 0.12 * Math.min(1, 4 * up), 0.04, up, 0.12) : legs === 'knees' ? steps(m, turn, rate, share, 0.46, 0.1, 0.25, up, 0.24) : legs === 'wobble' ? steps(m, turn, rate, share, 0.24, 0.23, 0, up) : steps(m, turn, rate, share, 0.15, 0.06, 0.95, up); };
/** Up fast, there a moment too long, and down: 0–1, `u` from 0 to 1. */
export const hang = (u: number) => ease(0, 0.3, u) * (u > 0.72 ? 1 - ((Math.min(1, u) - 0.72) / 0.28) ** 2 : 1);
/** Heels dug in, and the feet slide ahead of the body. */
const dug = (m: Moment): Feet => feetAt(m, (j) => [0.40 + 0.12 * j, 0.13, 0, -0.55]);
const blend = (a: Feet, b: Feet, k: number): Feet => (k <= 0 ? a : a.map((q, i) => ({ x: mix(q.x, b[i].x, k), z: mix(q.z, b[i].z, k), lift: mix(q.lift, b[i].lift, k), tip: mix(q.tip, b[i].tip, k), down: k > 0.5 ? b[i].down : q.down })));
/** Round a bend on one leg: when it is, s after the start of a way, and to which side (1: to the left). */
export interface Bend { t: number; side: number }
/** The sharpest bend that somebody comes to at a run before the time `end`, or null if there is none worth it. */
export function bendOf(w: { n: number; a: Float64Array; s: Float64Array; t: Float64Array; v: Float64Array }, end = Infinity): Bend | null { let best: Bend | null = null, most = 0.62; for (let i = 1, k = 0; i < w.n; i++) { while (w.s[i] - w.s[k] > 1.3) k++; const d = w.a[i] - w.a[k], e = (i + k) >> 1; if (Math.abs(d) > most && w.t[k] > 0.45 && w.v[k] > 3 && w.t[e] < end) { most = Math.abs(d); best = { t: w.t[e], side: Math.sign(d) }; } } return best; }
const SKID = 0.3, onBend = (b: Bend, t: number) => ease(b.t - SKID, b.t - SKID + 0.13, t) * (1 - ease(b.t + SKID - 0.13, b.t + SKID, t));
/** How somebody runs. `turn`: how often the legs have gone round before it. `first`: it comes out of the whirl on the spot. `last`: it ends in a door, which is not much higher than a head. `bend`: they go round it on one leg. */
export const runFx = (legs: Legs, { turn = 0, first = false, last = false, bend = null }: { turn?: number; first?: boolean; last?: boolean; bend?: Bend | null } = {}): Fx => (m, t, all) => {
  const g = GAIT[legs], n = turn + g.rate * t, low = last ? 1 - ease(all - 1.0, all - 0.58, t) : 1, stop = m.stop ?? 0, on = Math.min(first ? ease(0, 0.12, t) : ease(0.34, 0.62, t), 1 - (last ? ease(all - 1.05, all - 0.6, t) : ease(all - 0.4, all - 0.12, t))) * (1 - stop), p = legs === 'leap' ? frac(JUMPS * t) : frac(2 * n - (g.share ?? 0.25)), stretch = first ? 0.26 * Math.exp(-((t / 0.13) ** 2)) : 0, k = bend ? onBend(bend, t) : 0;
  const up = (legs === 'leap' ? g.up * hang(p) * on : g.up * (g.share ? sin(Math.PI * Math.max(0, (frac(2 * n) - 2 * g.share) / (1 - 2 * g.share))) ** 1.5 : sin(Math.PI * p)) * (1 - stop) * low) * (1 - k) + 0.13 * k * Math.abs(sin((Math.PI * (t - (bend?.t ?? 0))) / 0.2)), squash = 1 + stretch - g.give * (0.4 + 0.6 * low) * (1 - k) * (legs === 'leap' ? on * (cos(TAU * p) * (p < 0.25 || p > 0.75 ? 1 : 0.4)) : cos(TAU * p)), q = { ...m, up };
  let feet = blend(legsAt(q, legs, n, up), dug(m), ease(0, 0.6, stop)); if (k > 0) { const s = bend!.side; feet = blend(feet, feetAt(q, (j, side) => (side === s ? [0.10, 0.04, up, 0.15] : [0.12, 0.62, up + 0.42, 0.4])), k); } return { ...q, feet, squash, soft: 1, toon: { legs, turn: n, step: p, run: 1, skid: k * (bend?.side ?? 0) } };
};

// ---- before the start ----
/** One pose of what comes before a run: how long, which one (mime.ts), what the legs and the body do, in how many seconds it grows out of the last one, and whether they look at the horn or along their way. */
export interface Beat { secs: number; act: string; fx: Fx; grow: number; way: boolean }
const gather: Fx = (m, t) => ({ ...m, soft: 1, squash: 1 - 0.26 * ease(0, 0.17, t) + 0.018 * sin(70 * t) * ease(0.1, 0.2, t), feet: feetAt(m, () => [0, 0.13, 0, 0]) });
const star = (high: number): Fx => (m, t, all) => { const u = t / all, up = high * hang(u), k = ease(0.02, 0.24, u) * (1 - ease(0.84, 1, u)), late = high * 1.35 * hang(Math.max(0, u - 0.1) / 1.12); return { ...m, up, soft: 1, squash: 1 + 0.24 * ease(0, 0.06, u) * (1 - ease(0.1, 0.45, u)) + 0.10 * ease(0.8, 1, u), hat: 0.05 * k + Math.max(0, late - up), feet: feetAt(m, (j) => [(j ? -0.2 : 0.2) * k, mix(0.13, 0.52, k), up + 0.2 * k, 0.7 * k]) }; };
/** How far back they swing before they start, m, where there is room for it. */
export const BACK = 0.14; const windup = (back: number): Fx => (m, t, all) => { const k = ease(0, all, t), S = sin(m.h), C = cos(m.h), q = { ...m, x: m.x - back * k * S, z: m.z - back * k * C }; return { ...q, soft: 1, squash: 0.74 + 0.30 * ease(0, 0.8 * all, t), hat: 0.10 * (1 - ease(0, 0.09, t)), feet: feetAt(m, (j) => (j ? [-0.16, 0.1, 0, 0.2 * k] : [0.34 * k, 0.1, 0.5 * k, 0.1])) }; };
/** How often the legs have gone round, t seconds after they began to whirl. */
export const whirled = (t: number) => 4.8 * (t < 0.2 ? 2.5 * t * t : t - 0.1);
const whirl = (back: number): Fx => (m, t, all) => { const k = back * (1 - ease(all - Math.min(0.2, 0.8 * all), all, t)), S = sin(m.h), C = cos(m.h), q = { ...m, x: m.x - k * S, z: m.z - k * C, up: 0.05 * ease(0, 0.1, t) }, turn = whirled(t); return { ...q, soft: 1, squash: 0.93 + 0.035 * sin(47 * t), feet: round(q, turn, ROUND * ease(0, 0.14, t), 0.02, 0), toon: { legs: 'wheel', turn, step: 0, run: 0 } }; };
/** What they do before they run, in all of these seconds: they shrink, jump, wind up, and their legs whirl; a small jump and the whirl when there is less time. */
export const FULL = 1.02, SHORT = 0.6;
export const opening = (secs: number, back = BACK): Beat[] => (secs >= FULL ? [{ secs: 0.3, act: 'gather', fx: gather, grow: 0.15, way: false }, { secs: 0.47, act: 'star', fx: star(0.56), grow: 0.11, way: false }, { secs: 0.13, act: 'windup', fx: windup(back), grow: 0.09, way: true }, { secs: secs - 0.9, act: 'rev', fx: whirl(back), grow: 0.12, way: true }] : [{ secs: 0.17, act: 'gather', fx: gather, grow: 0.13, way: false }, { secs: 0.29, act: 'star', fx: star(0.26), grow: 0.1, way: false }, { secs: Math.max(0.1, secs - 0.46), act: 'rev', fx: whirl(back), grow: 0.12, way: true }]);
/** Up like a star alone, in all of these seconds: for those who go in, or away, in a way of their own. */
export const startle = (secs: number): Beat[] => [{ secs: 0.38 * secs, act: 'gather', fx: gather, grow: 0.12, way: false }, { secs: 0.62 * secs, act: 'star', fx: star(Math.min(0.28, 0.75 * secs)), grow: 0.09, way: false }];
/** Round in the air, with the hands at the head: they have thought of something. */
export const TURN: Beat = { secs: 0.36, act: 'oops', fx: (m, t, all) => { const u = t / all, up = 0.42 * hang(u); return { ...m, up, soft: 1, squash: 1 + 0.14 * sin(TAU * u), hat: 0.12 * sin(Math.PI * u), feet: feetAt(m, (j) => [0.1 - 0.2 * j, 0.16, up + 0.3 * sin(Math.PI * u), 0.6 * sin(Math.PI * u)]) }; }, grow: 0.13, way: true };
/** Somebody runs into another: thin as a sheet, back through the air for `BOUNCE` m, and down on the seat; there they sit and wonder; and up again with both feet. */
export const BOUNCE = 0.5, BONK: Beat = { secs: 0.34, act: 'bonk', fx: (m, t, all) => { const u = t / all, k = BOUNCE * (1 - (1 - u) ** 2), up = 0.26 * sin(Math.PI * Math.min(1, 1.08 * u)) * +(u < 0.93), q = { ...m, x: m.x - k * sin(m.h), z: m.z - k * cos(m.h) }; return { ...q, up, soft: 1, squash: 1 + 0.38 * (1 - ease(0, 0.4, u)), hat: 0.2 * sin(Math.PI * u), feet: feetAt(q, (j) => [mix(0.12, 0.62, ease(0, 0.6, u)), 0.14 + 0.04 * j, up + 0.36 * sin(Math.PI * u), -0.3]) }; }, grow: 0.06, way: false };
const seat = (m: Moment) => feetAt(m, (j) => [0.66 + 0.05 * j, 0.17, 0.0, -0.35]); export const SIT = (secs: number): Beat => ({ secs, act: 'dazed', fx: (m, t) => ({ ...m, soft: 1, squash: 1 - 0.3 * Math.exp(-9 * t) * cos(24 * t), feet: seat(m) }), grow: 0.08, way: false }), UP: Beat = { secs: 0.26, act: 'star', fx: star(0.27), grow: 0.1, way: true };
/** In through the door behind the arm that pulls: off the ground, long and thin, with the feet last. */
export const pulled: Fx = (m, t) => { const k = ease(0, 0.1, t), up = 0.1 * k; return { ...m, up, soft: 1, squash: 1 + 0.12 * k, feet: feetAt(m, (j) => [-0.5 * k, 0.09, up + 0.3 * k + 0.12 * sin(30 * t + 3 * j), 0.9 * k]) }; };
/** It gives a little when somebody comes to a stop. */
export const SETTLE: Beat = { secs: 0.2, act: 'gather', fx: (m, t, all) => ({ ...m, soft: 1, squash: 1 - 0.24 * sin(Math.PI * Math.min(1, t / all)), feet: feetAt(m, () => [0.05, 0.13, 0, 0]) }), grow: 0.08, way: true };

// ---- what flies about ----
/** Below −200 °C over the air: no view of a sensor shows it. */
export const NO_HEAT = -1000; const DUST = 0x98918a, GONE = -0.97, some = (kind: Thing['kind'], at: P3, o: Partial<Thing>): Thing => ({ kind, at, to: [0, 1, 0], h: 0, size: [1, 1, 1], tint: 0, seen: 1, ...o }), unit = (v: P3): P3 => { const L = Math.hypot(...v) || 1; return v.map((q) => q / L) as P3; };
/** All of it is away a second before the ignition. */
const left = (t: number) => 1 - ease(-1.5, GONE, t);
type Prop = (t: number) => Thing[];
interface Puff { t: number; x: number; z: number; vx: number; vz: number; size: number; life: number }
/** Clouds of dust as they are drawn: they jump up, rise a little, and shrink to nothing. Not faded: a small thing that is half there is a grid of dots. */
const dust = (list: readonly Puff[]): Prop => (t) => (t >= GONE ? [] : list.flatMap((q) => { const e = t - q.t, u = e / q.life; if (u < 0 || u >= 1) return []; const k = 1 - Math.exp(-3.2 * e), b = q.size * (0.3 + 0.7 * Math.sqrt(Math.min(1, 2.5 * u))) * Math.sqrt(1 - ease(0.35, 1, u)); return [some('ball', [q.x + 0.31 * q.vx * k, 0.02 + 0.22 * u, q.z + 0.31 * q.vz * k], { size: [1.3 * b, b, 1.3 * b], tint: DUST, seen: left(t), warm: NO_HEAT })]; }));
const luck = (i: number, seed: number) => frac(sin(127.1 * i + 311.7 * seed) * 43758.5453);
/** Behind whoever whirls from `a` to `b`, and where they were when they are gone. */
export const kicked = (x: number, z: number, h: number, a: number, b: number, seed: number): Prop => { const S = sin(h), C = cos(h), list: Puff[] = []; for (let i = 0, t = a + 0.05; t < b; i++, t += 0.09) { const v = -(1.1 + 1.3 * luck(i, seed)), w = 1.1 * (luck(i, seed + 1) - 0.5); list.push({ t, x: x - 0.2 * S, z: z - 0.2 * C, vx: v * S + w * C, vz: v * C - w * S, size: 0.26 + 0.12 * luck(i, seed + 2), life: 0.5 }); } for (let i = 0; i < 5; i++) { const e = h + Math.PI + 0.55 * (i - 2) + 0.3 * (luck(i, seed + 3) - 0.5), v = 1.7 + 0.8 * luck(i, seed + 4); list.push({ t: b, x: x - 0.1 * S, z: z - 0.1 * C, vx: v * sin(e), vz: v * cos(e), size: 0.46 + 0.2 * luck(i, seed + 5), life: 0.75 }); } return dust(list); };
/** Where somebody comes down, slides or stops: `ahead` of them, or round about. */
export const thud = (x: number, z: number, h: number, t: number, size = 0.3, ahead = false, many = 4): Prop => dust(Array.from({ length: many }, (_, i) => { const e = ahead ? h + 0.7 * (i - (many - 1) / 2) : h + 0.7 + (TAU * i) / many; return { t: t + (ahead ? 0.03 * i : 0), x: x + 0.12 * sin(e), z: z + 0.12 * cos(e), vx: 1.6 * sin(e), vz: 1.6 * cos(e), size, life: 0.5 }; }));
/** When such a hat begins to come down, when it lands, and when it takes heart, s; `HOP`: rad/s of its hops, one for each half round. */
export const hatAt = (off: number) => { const fall = off + 0.12, land = fall + 0.46; return { fall, land, go: land + 0.16 }; }, HOP = 11;
/** A hat that stays up when its owner comes down, `up`: from when; `off`: when they run. It turns in the air, comes down, and rocks until it lies still. `lid`: how high there is room for it, m. With `at` and `in_` it takes heart and hops in after them. */
export function hatOf(m: { x: number; z: number; h: number }, tall: number, up: number, off: number, seed: number, lid: number, at?: (t: number) => { x: number; z: number; h: number }, in_ = 0): Prop {
  const y0 = 1.70 * tall / 1.75, top = Math.min(lid - 0.2, y0 + 1.15), { fall, land, go } = hatAt(off), S = 1.3;
  return (t) => {
    if (t < up || t >= GONE || (at && t > in_ + 0.3)) return []; let { x, z } = m, y = 0.012, tip = 0, round_ = 9 * (t - up) + seed, h = seed; const wild = 14 * (t - up);
    if (t < fall) { const u = (t - up) / 0.34; y = y0 + (top - y0) * ease(0, 1, u) + 0.05 * sin(9 * (t - up)); tip = 0.5 * ease(0, 1, u); h = wild; } else if (t < land) { const u = (t - fall) / (land - fall); y = top + (0.05 - top) * u * u; tip = 0.5 + 0.5 * u; h = wild; }
    else if (at && t > go) { const w = off + ((t - go) * (in_ - off)) / Math.max(0.3, in_ + 0.2 - go), q = at(Math.min(w, in_)), hop = Math.abs(sin(HOP * (t - go))); x = q.x; z = q.z; h = q.h; y = 0.03 + 0.42 * hop; tip = 0.5 * cos(HOP * (t - go)); round_ = q.h; }
    else { const e = t - land, k = Math.exp(-3.4 * e); y = 0.012 + 0.2 * Math.max(0, sin(Math.min(Math.PI, e / 0.075))) * k + 0.09 * k; tip = 0.75 * k; round_ = 9 * (land - up) + seed + 16 * e; h = 14 * (land - up) + 5 * (1 - k); x += 0.25 * (1 - k) * sin(seed); z -= 0.25 * (1 - k) * Math.abs(cos(seed)); }
    return [some('hat', [x, y, z], { to: [sin(tip) * sin(round_), cos(tip), sin(tip) * cos(round_)], h, size: [S, S, S], seen: left(t) })];
  };
}
/** A hat that hangs in the air until its owner is back under it, at `back`, and drops on the head. */
export const waits = (m: { x: number; z: number }, tall: number, up: number, back: number, seed: number, lid: number): Prop => (t) => { if (t < up || t > back) return []; const y0 = 1.70 * tall / 1.75, u = ease(back - 0.16, back, t), y = y0 + Math.min(1.05, lid - 0.2 - y0) * ease(0, 0.34, t - up) * (1 - u) + 0.05 * sin(9 * (t - up)) * (1 - u), tip = 0.45 * ease(0, 0.34, t - up) * (1 - u), a = 9 * (t - up) + seed; return [some('hat', [m.x, y, m.z], { to: [sin(tip) * sin(a), cos(tip), sin(tip) * cos(a)], h: 14 * (t - up), size: [1.3, 1.3, 1.3] })]; };
/** The papers of a clipboard: up at once, and down one by one, to and fro. They keep away from the stand. */
export const papers = (m: { x: number; z: number }, t0: number, seed: number, lid: number, many = 7): Prop => (t) => (t < t0 || t >= GONE ? [] : Array.from({ length: many }, (_, i) => {
  const [a, b, c] = [0, 1, 2].map((k) => luck(i, seed + k)), e = t - t0 - 0.02 * i, u = Math.max(0, e), way = Math.PI + 2.6 * (a - 0.5), top = Math.min(lid - 0.12 - 0.3 * b, 2.1 + 1.3 * b), rise = 0.42 + 0.12 * c, far = 0.25 + 0.75 * c, sway = u < rise ? 0 : 1 - Math.exp(-3 * (u - rise)), f = 3.1 + 1.2 * a, swing = sin(f * (u - rise) + 6 * b) * sway, y = u < rise ? 1.25 + (top - 1.25) * (1 - (1 - u / rise) ** 2) : Math.max(0.012, top - 0.95 * (u - rise) + 0.09 * Math.abs(swing)), lies = y < 0.02, r = far * Math.min(1, u / rise) ** 0.6;
  const tip = lies ? 0 : u < rise ? 9 * u + 6 * a : 1.35 + 0.75 * swing; return some('sheet', [m.x + r * sin(way) + 0.28 * swing * cos(way), y, m.z + r * cos(way) - 0.28 * Math.abs(swing)], { to: unit(lies ? [sin(6 * a), 0, cos(6 * a)] : [sin(tip) * sin(way), cos(tip), sin(tip) * cos(way)]), h: 6 * b + (lies ? 0 : 1.2 * u), size: [1.25, 1.25, 1], tint: 0xd9d6cb, seen: left(t) }); }));

// ---- the back and the arms ----
/** How somebody in a panic holds themselves: written over the numbers `p` of the back (0–8), the arms (9–12 and 13–16) and how far these are curled (17, 18). `arms`: one of RUNS. `stop`: how much of it goes into stopping. */
export function toonPose(p: Float64Array, who: Who, q: Toon, arms: string, t: number, stop: number) {
  const { legs, turn, step } = q, skid = Math.abs(q.skid ?? 0), c = cos(TAU * turn), s = sin(TAU * turn), own = who.seed * 3.1 % 1 < 0.5 ? 0 : 1, bob = cos(TAU * (step - 0.3)) /* the head comes after the body */;
  const back = legs === 'wheel' ? [0.66, 0.30, 0.10 * sin(7 * t), 0.05 * sin(9 * t), 0, 0, 0, 0, -0.75 + 0.07 * bob] : legs === 'heels' ? [-0.46, -0.22, 0.22 * sin(6.5 * t), 0.13 * sin(6.5 * t + 1), 0, 0.03, 0, 0, 0.42 + 0.10 * bob] : legs === 'knees' ? [-0.10, -0.06, 0.32 * c, 0, 0.05, 0, 0, -0.2 * c, -0.02 + 0.20 * bob] : legs === 'wobble' ? [0.10, 0.04, 0.35 * s, 0.36 * c, 0.05, 0, -0.07 * c, -0.25 * s, -0.12 + 0.18 * bob] : legs === 'scurry' ? [0.20, 0.16, 0.05 * s, 0.05 * s, 0.03, 0.02, 0, 0.9 * Math.max(-1, Math.min(1, 2.5 * sin(4.4 * t + who.seed))), -0.12] : [0.30, 0.02, 0.18 * sin(5 * t), 0.12 * sin(5 * t + 1), 0, 0, 0, 0, -0.25 + 0.22 * bob];
  for (let i = 0; i < 9; i++) p[i] = mix(p[i], back[i], q.run);
  for (const j of [0, 1]) {
    const a = [10.4, 12.7][j ^ own] * t + 5 * who.seed + 2.4 * j, w = sin(a), late = sin(a - 1.3), end = sin(a - 2.3) /* the hand comes last */, d = j ? c : -c, lag = j ? cos(TAU * turn - 1.1) : -cos(TAU * turn - 1.1);
    const arm = arms === 'hat' && j === own ? HOLD : legs === 'wobble' ? [0.10 * w, 2.72 + 0.34 * c * (j ? 1 : -1) + 0.10 * w, 0.15, 0, 1.2 * cos(TAU * turn - 1.3) * (j ? 1 : -1)] : legs === 'scurry' ? [-0.12 + 0.05 * w, 0.52 + 0.10 * late, 0, 0, 1.9 + 0.35 * end] /* like a penguin */ : arms === 'sprint' ? (legs === 'wheel' ? [-1.15 + 0.13 * w, 0.42 + 0.12 * late, 0, 0, 1.0 * end] : [0.35 + 1.5 * d, 0.22, 1.15 + 0.35 * d, 0.1, 0.8 * lag]) : arms === 'front' ? [1.85 + 0.28 * w, 0.14 + 0.10 * late, 0.05, 0, 1.25 * end] : [0.15 + 0.4 * late, 2.05 + 0.85 * w, 0.35 + 0.3 * late, -0.3, 1.6 * end];
    const beat = [1.5 * w, 1.55 + 0.75 * cos(a), 0.15, 0, 1.2 * end], near = q.near ?? 0, k = Math.max(stop, skid) * (1 - near), tuck = [0.25 + 0.45 * d, 0.08, 1.55, 0.1, 0.25 * lag], to = arm.map((v, i) => mix(mix(v, tuck[i], arm === HOLD ? 0 : near), beat[i], k)); for (let i = 0; i < 4; i++) p[9 + 4 * j + i] = mix(p[9 + 4 * j + i], to[i], q.run); p[17 + j] = to[4] * q.run;
  }
  if (stop > 0) { const to = [-0.55, -0.1, 0.15 * sin(9 * t), 0.1 * sin(8 * t), 0.1, 0.1, 0, 0, 0.3]; for (let i = 0; i < 9; i++) p[i] = mix(p[i], to[i], stop * q.run); }
  if (skid > 0) { const s_ = Math.sign(q.skid!), to = [0.05, 0, 0.3 * sin(8 * t), -0.42 * s_, 0.04, 0, 0.06 * s_, 0, 0.1]; for (let i = 0; i < 9; i++) p[i] = mix(p[i], to[i], skid); }
}
/** One hand on the hat, with an arm like a hose. */
const HOLD = [2.05, 0.95, 2.0, 0.55, 0];
