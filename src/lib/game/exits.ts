// The ways out of the yard at the siren that are for a laugh (crew.ts says who plays one, and when). Most of them simply run. One firing or so in two has somebody who does it in another way, and each of these
// ways is rare. Nobody is hurt, and nobody is in the yard when the motor lights: they are inside, or gone.
import { JOINT, hop, near, smooth, still, type Act, type Moment, type Pace, type Way, type Who } from './gait.ts';
import type { Fx, P3, Thing } from './stage.ts';
import { BONK, BOUNCE, SHORT, SIT, UP, startle, thud, type Beat } from './toon.ts';
import type { XZ } from './ways.ts';

/** `wrong`: runs off the wrong way, skids and comes back. `board`: drops the clipboard and goes back for it on tiptoe. `spin`: the legs run, and nothing else does. `trip`: once head over heels. `mug`: walks as fast as goes without spilling. `jam`: two in one door. `hammer`: the door is shut. `jet`: straps a pack on and flies off over the roof. `dive`: head first through a window. `plank`: carried in under an arm. `cart`: stands on a trolley that another one pushes. `pogo`: hops in on a stick. `box`: in a box that stops when it is looked at. `brolly`: backwards behind an umbrella. `cone`: hides behind a cone that is too small. `past`: runs past the door, stops dead and comes back on tiptoe. `fetch`: the hat hangs in the air, and they go back for it. `bump`: two run into each other, sit there and wonder, and run on. */
export type Part = 'plain' | 'wrong' | 'board' | 'spin' | 'trip' | 'mug' | 'jam' | 'hammer' | 'jet' | 'dive' | 'plank' | 'cart' | 'pogo' | 'box' | 'brolly' | 'cone' | 'past' | 'fetch' | 'bump';
/** `n`: how many play it. `w`: how often. `free`: the hands are empty. */
export interface Exit { id: Part; n: number; w: number; free?: boolean }
export const EXITS: readonly Exit[] = [{ id: 'wrong', n: 1, w: 5 }, { id: 'spin', n: 1, w: 4 }, { id: 'trip', n: 1, w: 5 }, { id: 'mug', n: 1, w: 5 }, { id: 'hammer', n: 1, w: 4 }, { id: 'jam', n: 2, w: 12 }, { id: 'board', n: 1, w: 9 }, { id: 'jet', n: 1, w: 40, free: true }, { id: 'dive', n: 1, w: 8, free: true }, { id: 'plank', n: 2, w: 16, free: true }, { id: 'cart', n: 2, w: 16, free: true }, { id: 'pogo', n: 1, w: 7, free: true }, { id: 'box', n: 1, w: 16, free: true }, { id: 'brolly', n: 1, w: 10, free: true }, { id: 'cone', n: 1, w: 7, free: true }, { id: 'past', n: 1, w: 9 }, { id: 'fetch', n: 1, w: 9 }, { id: 'bump', n: 2, w: 18 }];
/** How many things of the kind there are in a firing: one at most, so that it stays a surprise. */
export const shows = (n: number, dice: number): number => (n < 2 ? +(dice < 0.45) : +(dice < (n < 4 ? 0.58 : 0.68)));

/** What somebody has to play one with: the stretches of time that follow each other, and the way to a door. */
export interface Run {
  who: Who; /** Where they stopped. */ m: Moment; /** The way in, and how long it is, m. */ line: XZ[]; L: number; /** The time, s before ignition below 0. */ readonly t: number; readonly x: number; readonly z: number; readonly h: number;
  stay(secs: number, act: Act, to?: number, since?: number, fx?: Fx, air?: boolean): void; /** Beats of a cartoon, one after the other: `to`: the way that they look in those that go with their way, `eyes`: in the others. */ play(all: readonly Beat[], to?: number, eyes?: number): void; /** What everybody does before they run: up like a star, a wind-up, and the legs whirl. */ begin(secs: number, to?: number): void; /** How far back there is room to swing before a start this way, m. */ swing(h: number): number; /** They have come so far ahead in what they did last, m. */ shift(u: number): void; go(p: XZ[], pace?: Partial<Pace>, to?: number, act?: Act, fx?: Fx): Way; cut(p: XZ[], at: number): [XZ[], XZ[]]; /** The way that a line begins. */ head(p: XZ[]): number; /** When they go through the door on this way, which was the last. */ through(w: Way): number; /** Something that is held or stands there. */ prop(f: (t: number) => Thing[]): void; /** Where they are at a time. */ at(t: number): Moment;
}
const CARD = 0xa9845a, STEEL = 0x9aa3a8, DARK = 0x33383c, near0 = smooth, mix = (a: number, b: number, k: number) => a + (b - a) * k;
const some = (kind: Thing['kind'], at: P3, o: Partial<Thing> = {}): Thing => ({ kind, at, to: [0, 1, 0], h: 0, size: [1, 1, 1], tint: 0, seen: 1, ...o });
/** A round bar from a to b. */
const bar = (a: P3, b: P3, r: number, tint: number, seen = 1): Thing => { const d = b.map((v, i) => v - a[i]) as P3, L = Math.hypot(...d) || 1; return some('rod', a, { to: d.map((v) => v / L) as P3, size: [r, L, r], tint, seen }); };
/** `f` m ahead of them, `l` m to their left, `y` m up. */
export const by = (m: { x: number; z: number; h: number }, f: number, l: number, y: number): P3 => { const S = Math.sin(m.h), C = Math.cos(m.h); return [m.x + f * S + l * C, y, m.z + f * C - l * S]; };
/** Lying in the air or on something: `a`: turned forwards, rad, `y`: how high the middle is, m. */
export const lying = (m: Moment, a: number, y: number, kick = 0, t = 0): Moment => { const q = still(m.x, m.z, m.h), S = Math.sin(m.h), C = Math.cos(m.h); return { ...q, lie: { a, y }, feet: q.feet.map((f, j) => { const k = kick * Math.sin(17 * t + 2.6 * j); return { ...f, x: f.x + k * S, z: f.z + k * C, lift: Math.abs(k) * 0.5, tip: 0.9, down: false }; }) }; };
const pogo: Fx = (m, t, all) => { const up = 0.12 + 0.44 * (1 - smooth(all - 1.2, all - 0.6, t)) * Math.abs(Math.sin(6.9 * t)), C = Math.cos(m.h), S = Math.sin(m.h); return { ...m, v: 1.2, push: 0, up, feet: [0.07, -0.07].map((s) => ({ x: m.x + s * C + 0.1 * S, z: m.z - s * S + 0.1 * C, lift: up, tip: 0.1, down: false })) }; };
/** As it is, with all of the pose at once. */
const at: Fx = (m) => m;
const back: Fx = (m) => ({ ...m, h: m.h + Math.PI, feet: m.feet.map((q) => ({ ...q, lift: 0.6 * q.lift, tip: q.down ? 0 : 0.3 })) });

/** Those that one plays alone. Each lays out its time and says when they are inside or gone, or null if it cannot be from here. `eyes`: which way the stand is. */
export const ALONE: Partial<Record<Part, (q: Run, eyes: number) => number | null>> = {
  pogo(q) {
    if (q.L > 15) return null; q.play(startle(0.4)); const from = q.t; q.stay(0.42, 'pogo', q.head(q.line)); const in_ = q.through(q.go(q.line, { v: 4.7, up: 8, end: 2.2, manner: undefined }, undefined, 'pogo', pogo));
    q.prop((t) => { if (t < from || t > in_ + 0.12) return []; const m = q.at(t), up = Math.max(0, (m.up ?? 0) - 0.12), k = near0(from, from + 0.2, t), foot = by(m, 0.13, 0, up), top = by(m, 0.42, 0, up + 1.1); return [bar(foot, top, 0.02, STEEL, k), bar(by(m, 0.4, 0.22, up + 1.06), by(m, 0.4, -0.22, up + 1.06), 0.016, DARK, k), bar(by(m, 0.14, 0.16, up + 0.12), by(m, 0.14, -0.16, up + 0.12), 0.016, DARK, k)]; }); return in_;
  },
  box(q) {
    if (q.L > 9.5) return null; q.play(startle(0.4)); const from = q.t, [A, B] = q.cut(q.line, 0.5 * q.L), h = q.head(q.line); q.stay(0.5, 'boxed', h); q.go(A, { v: 3.9, up: 9, down: 14, end: 0, manner: undefined }, q.head(B), 'hunch'); const stop = q.t; q.stay(0.55, 'boxed'); const on = q.t, in_ = q.through(q.go(B, { v: 4.4, up: 12, manner: undefined }, undefined, 'hunch'));
    q.prop((t) => { if (t < from || t > in_ + 0.15) return []; const m = q.at(t), walks = smooth(from + 0.42, from + 0.55, t) * (1 - smooth(stop - 0.05, stop + 0.06, t) * (1 - smooth(on - 0.04, on + 0.06, t))), u = Math.min(1, (t - from) / 0.34); return [some('box', by(m, 0.12, 0, 2.3 * (1 - u * u) + walks * (0.24 + 0.035 * Math.sin(17 * t))), { h: m.h, size: [0.72, 1.66, 0.74], tint: CARD, seen: near0(from, from + 0.1, t) })]; }); return in_;
  },
  brolly(q, eyes) {
    if (q.L > 12) return null; q.play(startle(0.38)); const from = q.t; q.stay(0.4, 'shield', eyes); const w = q.go(q.line, { v: 4.1, up: 8, end: 2 }, undefined, 'shield', back), in_ = q.through(w);
    q.prop((t) => { if (t < from || t > in_ + 0.12) return []; const m = q.at(t), k = smooth(from + 0.05, from + 0.3, t) * (1 - 0.8 * smooth(in_ - 0.45, in_ - 0.1, t)), S = Math.sin(m.h), C = Math.cos(m.h), L = Math.hypot(1, 0.12); return [some('canopy', by(m, 0.66, 0, 1.12), { to: [S / L, 0.12 / L, C / L], size: [0.25 + 1.1 * k, 1.7 - 0.6 * k, 0.25 + 1.1 * k], tint: DARK, seen: near0(from, from + 0.12, t) }), bar(by(m, 0.14, 0, 1.06), by(m, 0.86, 0, 1.13), 0.012, STEEL)]; }); return in_;
  },
  cone(q, eyes) {
    if (q.L > 17) return null; const a = q.t, c = by({ ...q.m, h: eyes }, 0.74, 0, 0); q.stay(0.95, 'cower', eyes, 0, at); q.stay(0.45, 'peer', eyes, 0, at); q.begin(SHORT); const in_ = q.through(q.go(q.line)); q.prop((t) => (t < a - 0.2 || t > -1 ? [] : [some('cone', c, { size: [1.15, 1.15, 1.15], seen: near0(a - 0.2, a + 0.1, t) * (1 - smooth(-1.7, -1, t)) })])); return in_;
  },
};
/** Off with a pack on the back: up with a wobble, over the roof of the house at `to`, and out of the picture. */
export function jet(q: Run, to: XZ, room: (x: number, z: number) => boolean): number | null {
  const h = Math.atan2(to[0] - q.m.x, to[1] - q.m.z); q.play(startle(0.8).slice(0, 1)); /* no jump: they are the only one who keeps a cool head */ const from = q.t; q.stay(0.62, 'strap', h); q.stay(0.22, 'boxed'); const off = q.t, all = Math.min(3.5, -1.08 - off); if (all < 2.85) return null; const m0 = still(q.x, q.z, h), S = Math.sin(h), C = Math.cos(h), low = 1.35; // s in which they are not over the heads of the others yet
  const fly = (u: number): Moment & { far: number } => { const y = 1.35 * smooth(0, 0.8, u) + 2.05 * Math.max(0, u - 0.75) ** 2, far = 3.7 * Math.max(0, u - 0.7) ** 2, w = 0.34 * Math.sin(5.2 * u) * smooth(0.1, 0.5, u) * (1 - 0.6 * smooth(1.2, 2.4, u)), x = m0.x + far * S + w * C, z = m0.z + far * C - w * S, turn = h + 0.5 * Math.sin(5.2 * u + 1.3) * smooth(0.1, 0.4, u) * (1 - smooth(1, 2, u)), s = Math.sin(turn), c = Math.cos(turn); return { x, z, h: turn, v: 0, push: 0, f: 0, up: y, far, tilt: 0.55 * smooth(0.7, 1.6, u), feet: [1, -1].map((j) => { const k = 0.16 * Math.sin(8.5 * u + 1.5 * j) * smooth(0.05, 0.3, u) - 0.1 * smooth(0.7, 1.4, u); return { x: x + j * 0.1 * c + k * s, z: z - j * 0.1 * s + k * c, lift: Math.max(0, y - 0.03 + 0.5 * Math.abs(k)), tip: 0.95 * smooth(0, 0.2, u), down: false }; }) }; };
  for (let u = 0; u < all; u += 0.08) { const p = fly(u); if ((p.up ?? 0) < 3.6 && !room(p.x, p.z)) return null; } // over the roofs, and not through a wall
  q.stay(low, 'whoa', h, 0, (_, t) => fly(t)); q.stay(all - low, 'fly', h, 0, (_, t) => fly(low + t), true); const end = q.t, s = q.who.tall / 1.75;
  q.prop((t) => {
    if (t < from + 0.1 || t > end) return []; const m = q.at(t), u = t - off, a = m.tilt ?? 0, y = (v: number) => (m.up ?? 0) + s * (a ? 0.17 * Math.sin(a) + v * Math.cos(a) : v), out: Thing[] = [], up: P3 = [Math.sin(m.h) * Math.sin(a), Math.cos(a), Math.cos(m.h) * Math.sin(a)], k = near0(from + 0.1, from + 0.35, t), drop = u < 0 ? 0.24 * smooth(-0.22, -0.05, u) : 0.24 * (1 - smooth(0, 0.15, u)), at = (v: number, l: number, b: number): P3 => { const p = by(m, s * (v * Math.sin(a) - b * Math.cos(a) + 0.17 * (1 - Math.cos(a))), s * l, y(v) - drop + s * b * Math.sin(a)); return p; };
    for (const l of [-0.085, 0.085]) out.push(bar(at(0.98, l, 0.19), at(1.45, l, 0.19), 0.07 * s, STEEL, k)); out.push(bar(at(1.22, -0.13, 0.13), at(1.22, 0.13, 0.13), 0.035, DARK, k));
    if (u > -0.06) { const burn = near0(-0.06, 0.1, u) * (0.85 + 0.25 * Math.sin(47 * u) * Math.sin(31 * u)); for (const l of [-0.085, 0.085]) out.push(some('flame', at(0.97, l, 0.19), { to: up.map((v) => -v) as P3, size: [0.85, 0.75 * burn, 0.85], seen: 1, warm: 1100 })); }
    // a puff at the feet, and a thin trail that stays behind for a moment
    if (u > -0.05 && u < 0.9) for (let i = 0; i < 5; i++) { const e = 1.26 * i + 0.4, r = 0.15 + 0.75 * Math.sqrt(Math.max(0, u + 0.05)), b = 0.2 + 0.4 * u; out.push(some('ball', [m0.x + r * Math.cos(e), 0.02, m0.z + r * Math.sin(e)], { size: [1.3 * b, b, 1.3 * b], tint: 0x9a9c9e, seen: 0.62 * (1 - smooth(0.25, 0.9, u)), warm: 90 * (1 - u) })); }
    for (let i = Math.max(1, Math.ceil((u - 0.85) / 0.13)); i * 0.13 < u - 0.05; i++) { const e = u - 0.13 * i, b = 0.13 + 0.3 * e, f = fly(0.13 * i); out.push(some('ball', [f.x - 0.19 * Math.sin(f.h), Math.max(0.05, (f.up ?? 0) + 0.45 - 0.3 * e), f.z - 0.19 * Math.cos(f.h)], { size: [b, b, b], tint: 0x8f9194, seen: 0.5 * (1 - e / 0.85), warm: 160 * (1 - e / 0.85) ** 2 })); } return out;
  }); return end;
}
/** The height at which the middle of whoever dives goes through a window, m, and what is seen of them before: in the air, stuck with the legs outside, and pulled in. `z`: the front of the house. */
export const SILL = 1.63, DIVE = [0.36, 0.8, 0.26] as const;
export function dive(q: Run, x: number, z: number, p: XZ[]): number | null {
  q.begin(SHORT, q.head(p)); q.go(p, { end: 4.4, manner: 'panic' }, Math.PI); const z0 = q.z, m0 = still(x, z0, Math.PI), hip = JOINT.hip + 0.1, [a, b, c] = DIVE, out = z + 0.3;
  q.stay(a, 'dive', Math.PI, 0, (_, t) => { const u = t / a; return lying({ ...m0, z: z0 + (out - z0) * u }, 1.5 * smooth(0, 0.85, u), hip + (SILL - hip) * smooth(0, 0.8, u) + 0.12 * u * (1 - u) * 4, 0.1, t); }); q.stay(b, 'dive', Math.PI, 0, (_, t) => lying({ ...m0, x: x + 0.03 * Math.sin(19 * t), z: out }, 1.5 + 0.06 * Math.sin(23 * t), SILL, 0.42 * smooth(0, 0.1, t) * (1 - smooth(b - 0.12, b, t)), t)); q.stay(c, 'dive', Math.PI, 0, (_, t) => lying({ ...m0, z: out - 1.7 * (t / c) ** 2 }, 1.55, SILL)); return q.t;
}
/** What two do together. `q` does the work, `b` waits for it. `way`: from a place to the door, or to another place. `room`: whether there is any for a trolley. Returns when both are in, or null. */
export const PAIRS: Partial<Record<Part, (q: Run, b: Run, way: (from: XZ, to?: XZ, /** m straight ahead before the door. */ ahead?: number) => XZ[] | null, room: (x: number, z: number) => boolean) => number | [number, number] | null>> = {
  bump(q, b, way) {
    const p = way([q.x, q.z], [b.x, b.z]); if (!p) return null; const long = p.reduce((s, v, i) => (i ? s + Math.hypot(v[0] - p[i - 1][0], v[1] - p[i - 1][1]) : 0), 0), half = long / 2 - 0.25; if (half < 0.8 || long > 9) return null; const [A] = q.cut(p, half), [B] = q.cut([...p].reverse(), half), off = Math.max(q.t, b.t) + SHORT, two = [q, b] as const, legs = [A, B]; let met = 0;
    two.forEach((r, k) => { r.begin(off - r.t, r.head(legs[k])); r.go(legs[k], { v: 5.4, up: 32, end: 5 }, Math.atan2(two[1 - k].m.x - r.m.x, two[1 - k].m.z - r.m.z)); }); met = q.t; if (Math.abs(met - b.t) > 0.02) return null; q.prop(thud((q.x + b.x) / 2, (q.z + b.z) / 2, 0, met, 0.4, false, 6));
    const ends = two.map((r) => { r.play([BONK], r.h, r.h); r.shift(-BOUNCE); return way([r.x, r.z]); }); if (!ends[0] || !ends[1]) return null; const size = (e: XZ[]) => e.reduce((s, v, i) => (i ? s + Math.hypot(v[0] - e[i - 1][0], v[1] - e[i - 1][1]) : 0), 0), late = size(ends[0]) > size(ends[1]) ? 0 : 1; // whoever is nearer to the door is up first
    const in_ = two.map((r, k) => { r.play([SIT(0.56 + (k === late ? 0.36 : 0))], r.h, r.h); r.play([UP], r.head(ends[k]!)); return r.through(r.go(ends[k]!, { up: 24 })); }); return [in_[0], in_[1]];
  },
  plank(q, b, way, room) {
    const h = b.head(b.line), at = by({ x: b.x, z: b.z, h }, 0, 0.36, 0), to = way([q.x, q.z], [at[0], at[2]]), on = way([at[0], at[2]]); if (!to || !on || Math.hypot(q.x - b.x, q.z - b.z) > 6.5) return null;
    q.play(startle(0.36)); const w = q.go(to, { v: 5.6, end: 0 }, h); for (let i = 0; i < w.n - 6; i++) if (Math.hypot(w.x[i] - b.x, w.z[i] - b.z) < 0.34) return null; const up = q.t + 0.1; q.stay(0.44, 'pick', h); const in_ = q.through(q.go(on, { v: 4.5, up: 7, manner: undefined }, undefined, 'under')); for (let t = up; t < in_; t += 0.08) for (const f of [-0.6, 0.1, 0.8]) { const p = by(q.at(t), f, -0.3, 0); if (!room(p[0], p[2])) return null; } const x = b.x, z = b.z, h0 = b.head(b.line);
    b.play(startle(0.4)); if (up - b.t < 0.1) return null; b.stay(up - b.t, 'stiff', h0); b.stay(q.t - up, 'stiff', h0, 0, (_, t) => { const m = q.at(up + t), k = smooth(0, 0.36, t), p = by(m, 0.12, -0.3, 0); return lying(still(mix(x, p[0], k), mix(z, p[2], k), mix(near(h0, m.h), m.h, k)), 1.5 * k, mix(JOINT.hip + 0.16, 1.02 + 0.02 * Math.sin(18 * t), k)); }, true); return in_;
  },
  cart(q, b, way, room) {
    const RIDER = 1.3, h = b.head(b.line), at = by({ x: b.x, z: b.z, h }, -RIDER, 0, 0), from: XZ = [at[0], at[2]], to = way([q.x, q.z], from), on = way(from, undefined, 2.6); if (!to || !on || Math.hypot(q.x - b.x, q.z - b.z) > 7) return null; const a = q.t, x = b.x, z = b.z;
    q.stay(0.42, 'grips', q.head(to)); q.go(to, { v: 4.8, end: 2 }, h, 'grips'); const met = q.t, up = met - 0.3, in_ = q.through(q.go(on, { from: 2, v: 4.9, up: 7 }, undefined, 'grips')); for (let t = up; t < in_; t += 0.08) { const p = by(q.at(t), RIDER, 0, 0); if (!room(p[0], p[2])) return null; }
    b.play(startle(0.4)); if (up - b.t < 0.1) return null; b.stay(up - b.t, 'peek', Math.atan2(q.m.x - x, q.m.z - z)); const seat = (t: number, k: number): Moment => { const m = q.at(Math.min(t, in_ + 0.03)), p = by(m, RIDER, 0, 0); return hop(still(mix(x, p[0], k), mix(z, p[2], k), mix(near(b.h, m.h), m.h, k)), 0.22 * k + 1.3 * k * (1 - k)); }, low = Math.max(met + 0.2, in_ - 0.62), out = in_ + 0.03;
    b.stay(met - up, 'whoa', b.h, 0, (_, t) => seat(up + t, smooth(0, met - up, t))); b.stay(low - met, 'bold', b.h, 0, (_, t) => seat(met + t, 1)); b.stay(out - low, 'boxed', b.h, 0, (_, t) => seat(low + t, 1));
    q.prop((t) => (t < a + 0.1 || t > in_ + 0.2 ? [] : [some('trolley', by(q.at(Math.min(t, out)), 0.5, 0, 0), { h: q.at(Math.min(t, out)).h, seen: near0(a + 0.1, a + 0.34, t) * (1 - smooth(in_ + 0.05, in_ + 0.2, t)) })])); return in_;
  },
};
