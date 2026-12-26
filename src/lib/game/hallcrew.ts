// The people in the machine hall (src/game/hall/folk.ts draws them): where each of them is at each moment, what they do, and what they hold. No DOM and no three.js, nothing random.
// Two casts. Behind the station that is looked at one or two are at work in the lane along the wall, and come into sight between the machines. In the view of all of the hall some more work in the
// middle aisle. Most of it is plain work; now and then somebody believes that nobody looks. A joke begins as work, has a pause before it and a reaction after it, and there is one at a time.
import { along, bend, joints, near, smooth, still, wayOf, PARTS, type Act, type Manner, type Moment, type Pace, type Way, type Who } from './gait.ts';
import type { HallPlan, StationKey } from './hallplan.ts';

type XZ = readonly [number, number]; type P3 = [number, number, number];
/** How something is held. The broom: swept with, leant on, sliding away, on the floor after that, on the palm, falling from it, on the floor after that, in the hand. */
type Hold = 'sweep' | 'lean' | 'slip' | 'lies' | 'palm' | 'drop' | 'down' | 'staff' | 'tube' | 'push';
interface Bit { a: number; b: number; way?: Way; at?: Moment; act?: Act; /** They turn from this way to where they look, in so many seconds. */ from?: number; over?: number; hold?: Hold; /** s in which it grows out of what was before. */ fade: number; /** What they do instead when the camera is near. */ shy?: Act }
/** Something that is held: where one end of it is, the way to the other end, and which way it is turned. */
export interface Prop { kind: 'broom' | 'tube' | 'trolley'; at: P3; to: P3; h: number }
export interface HallNow { m: Moment; act: Act | null; /** s since it began. */ t: number }
export type Joke = 'plain' | 'doze' | 'balance' | 'dance';
export interface HallCast { /** How many there are. */ many: number; /** s after which it all begins again. */ round: number; who: readonly Who[]; now(i: number, t: number): HallNow; /** One of them writes their joints into `out` from `o` on. `close`: the camera is near. */ draw(out: Float32Array, o: number, i: number, t: number, clock: number, close?: boolean): void; prop(i: number, t: number): Prop | null }

const someone = (tall: number, wide: number, hat: number, hair: number, seed: number, pace: number, holds?: 'board' | 'case'): Who => ({ tall, wide, hips: 1.01, hat, hair, seed, pace, holds });
const SWEEPER = someone(1.77, 1.02, 0, 0, 1.3, 1.15), CLERK = someone(1.69, 0.92, 0, 1, 2.6, 1.3, 'board'), TURNER = someone(1.83, 1.05, 1, 0, 3.9, 1.2), CARRIER = someone(1.80, 1.04, 1, 0, 5.2, 1.1), HELPER = someone(1.67, 0.94, 0, 0, 6.1, 1.1), DRIVER = someone(1.74, 0.98, 0, 0, 7.4, 1.15), FITTER = someone(1.71, 0.95, 0, 1, 8.8, 1.2);

/** What one of them does, piece by piece, in the axes of a station: `u` along the wall, `w` into the aisle; `h` 0 looks into the aisle. */
const story = (who: Who, frame: { x: number; z: number; turn: number }, at: XZ, h: number) => {
  const C = Math.cos(frame.turn), S = Math.sin(frame.turn), to = ([u, w]: XZ): XZ => [frame.x + u * C + w * S, frame.z - u * S + w * C], bits: Bit[] = []; let t = 0, p = at, look = h;
  const me = {
    bits, get t() { return t; }, get at() { return p; },
    stay(secs: number, act: Act, o: { h?: number; over?: number; hold?: Hold; fade?: number; shy?: Act } = {}) { const [x, z] = to(p), h1 = o.h ?? look; bits.push({ a: t, b: t + secs, at: still(x, z, h1 + frame.turn), act, from: h1 === look ? undefined : look + frame.turn, over: o.over ?? 0.5, hold: o.hold, fade: o.fade ?? 0.4, shy: o.shy }); t += secs; look = h1; return me; },
    till(T: number, act: Act, o: { h?: number; over?: number; hold?: Hold; fade?: number; shy?: Act } = {}) { return T > t + 0.05 ? me.stay(T - t, act, o) : me; },
    go(pts: readonly XZ[], o: Partial<Pace> & { h?: number; hold?: Hold; manner?: Manner; act?: Act; fade?: number } = {}) { const { h: h_, hold, act, fade, ...pace } = o, h1 = h_ ?? look, way = wayOf([p, ...pts].map(to), look + frame.turn, h1 + frame.turn, { v: who.pace, ...pace }, who.tall); bits.push({ a: t, b: t + way.time, way, act, hold, fade: fade ?? 0.4 }); t += way.time; look = h1; p = pts[pts.length - 1]; return me; },
  }; return me;
};
const bitAt = (list: readonly Bit[], t: number) => { let k = 0; while (k + 1 < list.length && t >= list[k].b) k++; return k; };
/** Both feet on the ledge of the trolley, or nearly: one of them is stretched out behind. */
const riding = (m: Moment, k: number): Moment => { const C = Math.cos(m.h), S = Math.sin(m.h), on = (side: number, ahead: number, lift: number, tip: number) => ({ x: m.x + side * C + ahead * S, z: m.z - side * S + ahead * C, lift, tip }), goal = [on(0.08, 0.26, 0.17, 0), on(-0.42, -0.50, 0.52, 0.9)], mix = (a: number, b: number) => a + (b - a) * k; return { ...m, v: m.v * (1 - k), push: 0, up: 0.17 * k, feet: m.feet.map((f, j) => ({ x: mix(f.x, goal[j].x), z: mix(f.z, goal[j].z), lift: mix(f.lift, goal[j].lift), tip: mix(f.tip, goal[j].tip), down: k > 0.5 ? j === 0 : f.down })) }; };
const dancing = (m: Moment, t: number): Moment => { const b = 2.1 * t, u = b % 14, spin = 2 * Math.PI * smooth(8, 10, u), C = Math.cos(m.h + spin), S = Math.sin(m.h + spin); return { ...m, h: m.h + spin, feet: [1, -1].map((s, j) => { const up = Math.max(0, Math.sin(Math.PI * b + j * Math.PI)); return { x: m.x + s * 0.13 * C, z: m.z - s * 0.13 * S, lift: 0.09 * up, tip: 0.5 * up, down: up < 0.05 }; }) }; };
const nowOf = (b: Bit, t: number): HallNow => {
  const T = Math.min(t, b.b) - b.a; if (b.way) { const m = along(b.way, T); return { m: b.act === 'scoot' ? riding(m, smooth(0, 0.3, T) * (1 - smooth(b.b - b.a - 0.35, b.b - b.a, T))) : m, act: b.act ?? null, t: T }; }
  const m = b.from === undefined ? b.at! : still(b.at!.x, b.at!.z, b.from + (near(b.at!.h, b.from) - b.from) * smooth(0, b.over!, T)); return { m: b.act === 'dance' ? dancing(m, T) : m, act: b.act!, t: T };
};

// ---- what they hold ----
const lerp = (a: Prop, b: Prop, k: number): Prop => { const to = a.to.map((v, i) => v + (b.to[i] - v) * k) as P3, L = Math.hypot(...to) || 1; return { kind: a.kind, at: a.at.map((v, i) => v + (b.at[i] - v) * k) as P3, to: to.map((v) => v / L) as P3, h: b.h }; };
/** The broom, the tube or the trolley of somebody. `side`: to their left. */
const heldBy = (hold: Hold, { m, t }: HallNow, S: number): Prop => {
  const C = Math.cos(m.h), Q = Math.sin(m.h), way = (side: number, up: number, ahead: number): P3 => { const L = Math.hypot(side, up, ahead); return [(side * C + ahead * Q) / L, up / L, (ahead * C - side * Q) / L]; }, at = (side: number, up: number, ahead: number): P3 => [m.x + S * (side * C + ahead * Q), S * up, m.z + S * (ahead * C - side * Q)], broom = (p: P3, to: P3): Prop => ({ kind: 'broom', at: p, to, h: m.h });
  if (hold === 'sweep') { const u = Math.sin(2.4 * t); return broom(at(0.05 + 0.36 * u, 0.03, 0.86), way(0.05 - 0.36 * u, 1.25, -0.62)); } if (hold === 'lean') return broom(at(0, 0.03, 0.50), way(0, 1, -0.03));
  if (hold === 'slip' || hold === 'lies') { const a = hold === 'lies' ? 1.55 : 1.55 * Math.min(1, t / 0.46) ** 2; return broom(at(0, 0.03, 0.50), way(Math.sin(a), Math.cos(a), 0.12 * Math.sin(a))); }
  if (hold === 'palm') { const g = smooth(0, 5.4, t), a = (0.03 + 0.20 * g) * Math.sin(2.1 * t + 0.9), b = (0.03 + 0.10 * g) * Math.sin(1.4 * t), up = way(a, 1, b), foot = at(-0.2 + (0.05 + 0.1 * g) * Math.sin(2.1 * t), 1.36, 0.54); return broom(foot.map((v, i) => v + 1.35 * up[i]) as P3, up.map((v) => -v) as P3); } // its head is up, its end stands on the palm
  if (hold === 'drop' || hold === 'down') { const u = hold === 'down' ? 1 : Math.min(1, t / 0.5), a = 1.55 * u * u, up = way(-Math.sin(a) - 0.05, Math.cos(a), 0.35 * Math.sin(a)), foot = at(-0.2, 1.36 * (1 - u * u) + 0.03, 0.54 + 0.15 * u); return broom(foot.map((v, i) => v + 1.35 * up[i]) as P3, up.map((v) => -v) as P3); }
  if (hold === 'staff') return broom(at(-0.24, 0.12, 0.43), way(0, 1, 0.06)); if (hold === 'tube') return { kind: 'tube', at: at(-0.2, 1.545, 0.12), to: way(0, 0.02, 1), h: m.h };
  return { kind: 'trolley', at: [m.x + 0.6 * Q, 0, m.z + 0.6 * C], to: [0, 1, 0], h: m.h };
};

const LOW = 8, HIGH = 36, HELD = [PARTS.hat, PARTS.hair, PARTS.board] as number[], keep = new Float32Array(PARTS.many);
const cast = (round: number, all: readonly { who: Who; bits: Bit[] }[]): HallCast => {
  const figure = (o: Float32Array, n: number, i: number, k: number, t: number, clock: number, close = false) => { const b = all[i].bits[k], q = nowOf(b, t), act = close && b.shy ? b.shy : q.act; joints(o, n, all[i].who, close && b.shy && b.at ? b.at : q.m, act ? { act, t: q.t, k: 1 } : null, clock); };
  return { many: all.length, round, who: all.map((q) => q.who), now(i, t) { const T = t % round, l = all[i].bits; return nowOf(l[bitAt(l, T)], T); },
    draw(o, n, i, t, clock, close = false) { const T = t % round, l = all[i].bits, k = bitAt(l, T), b = l[k]; figure(o, n, i, k, T, clock, close); if (T < b.a + b.fade) { const p = (k || l.length) - 1; if (k || t >= round) { figure(keep, 0, i, p, l[p].b, clock, close); const e = smooth(b.a, b.a + b.fade, T); for (let j = LOW; j < HIGH; j++) if (!HELD.includes(j)) o[n + j] = keep[j] + (o[n + j] - keep[j]) * e; } } },
    prop(i, t) { const T = t % round, l = all[i].bits, k = bitAt(l, T), b = l[k], S = all[i].who.tall / 1.75; if (!b.hold) return null; const q = heldBy(b.hold, nowOf(b, T), S), was = l[k - 1]; if (b.act === 'lift' && was?.hold) return lerp(heldBy(was.hold, nowOf(was, was.b), S), heldBy('staff', nowOf(b, T), S), smooth(0.4, 0.9, T - b.a)); const f = b.fade, old = was?.act === 'lift' ? 'staff' : was?.hold; return was && old && old !== b.hold && T < b.a + f ? lerp(heldBy(old, nowOf(was, was.b), S), q, smooth(b.a, b.a + f, T)) : q; },
  };
};

// ---- the lane behind a station ----
/** m along the wall from the middle of a station to where somebody in the lane behind it is seen best. */
const SEEN: Partial<Record<StationKey, number>> = { weld: -8.4, flow: 0.4, bar: -1, wound: 1.2, bench: 1.8, pt: 2.5, rt: 2.9, ut: -6.7, proof: 1.8, store: -1.8 }, ROUND = 62, WALK = Math.PI / 2;
export const JOKES: readonly Joke[] = ['doze', 'balance', 'dance'], LOW_ONES = new Set<StationKey>(['bar', 'bench', 'wound', 'proof', 'ut']), CUT: Partial<Record<StationKey, readonly Joke[]>> = { flow: ['doze', 'dance'], pt: ['doze', 'dance'], rt: ['doze', 'dance'] }; // what the picture would cut off is not played, and at some stations it ends at their shoulders: there somebody crouches at the wall
/** What is played behind a station in the n-th round of the visit number `seed`: on every other visit the first round is plain work, and so is every other round. */
export const jokeOf = (key: StationKey, seed: number, n: number): Joke => { const list = CUT[key] ?? JOKES; return (seed + n) % 2 || LOW_ONES.has(key) ? 'plain' : list[(((seed + n) >> 1) + (seed >> 1)) % list.length]; };
export function laneCast(plan: HallPlan, key: StationKey, joke: Joke): HallCast { if (key === 'gate' || key === 'hall') return cast(ROUND, []); // no room for anybody
  const spot = plan.spots.find((s) => s.key === key) ?? plan.spots[0], side = key === 'store', w = side ? 0.5 : spot.turn ? -3.0 : -3.5, out = Math.cos(spot.turn), room = (u: number) => (side ? u : (Math.min(plan.x1 - 0.8, Math.max(plan.x0 + 0.8, spot.x + u * out)) - spot.x) * out);
  const A = room(SEEN[key] ?? 0), step = side ? -0.9 : A > 0 ? 1.25 : -1.25, B = room(A + step), a: XZ = [A, w], b: XZ = [B, w], toB = B > A ? WALK : -WALK, low = LOW_ONES.has(key), who = joke === 'dance' || low ? TURNER : SWEEPER, s = story(who, spot, a, low ? Math.PI : toB);
  const sweep = (secs: number, h = toB) => s.stay(secs, 'sweep', { h, hold: 'sweep' });
  if (LOW_ONES.has(key)) s.stay(17, 'crouch', { h: Math.PI }).stay(13, 'crouch', { h: 2.2, over: 1 }).stay(15, 'crouch', { h: -2.4, over: 1.2 }).till(ROUND, 'crouch', { h: Math.PI, over: 1 }); else if (joke === 'dance') { // works, looks round, dances. Somebody comes: works. They have gone: dances on
    s.stay(8.5, 'panel', { h: 0 }).stay(2.4, 'peek', { fade: 0.2 }).stay(6.8, 'dance', { fade: 0.35, shy: 'panel' }).stay(6.6, 'panel', { fade: 0.14 }).stay(1.9, 'peek', { fade: 0.2 }).stay(6.7, 'dance', { fade: 0.3, shy: 'panel' }).stay(1, 'stand').stay(9, 'panel').go([b], { h: 0 }).stay(7, 'look').go([a], { h: 0 }).till(ROUND, 'panel');
  } else {
    if (joke === 'doze') sweep(8).stay(1.3, 'stand', { h: 0, hold: 'lean' }).stay(8.6, 'doze', { hold: 'lean', fade: 0.6 }).stay(0.8, 'slip', { hold: 'slip', fade: 0.08 }).stay(2.5, 'peek', { hold: 'lies', fade: 0.15 }).stay(1.1, 'lift', { hold: 'lies', fade: 0.2 });
    else if (joke === 'balance') sweep(7).stay(2.4, 'peek', { h: 0, hold: 'lean' }).stay(6.4, 'balance', { hold: 'palm', fade: 0.7 }).stay(0.9, 'fumble', { hold: 'drop', fade: 0.08 }).stay(2.5, 'peek', { hold: 'down', fade: 0.15 }).stay(1.1, 'lift', { hold: 'down', fade: 0.2 });
    while (s.t < ROUND - 24) { sweep(6.5); s.go([b], { hold: 'staff', manner: 'staff', h: -toB }); sweep(6.5, -toB); s.go([a], { hold: 'staff', manner: 'staff', h: toB }); } s.till(ROUND, 'sweep', { hold: 'sweep' });
  }
  const all = [{ who, bits: s.bits }]; if (side) return cast(ROUND, all);
  // and somebody with a clipboard who walks along the lane, past the first
  const E = room(A + 8 * Math.sign(-A || 1)), out_ = E > A ? 1 : -1, F = room(A - 6 * out_), far = Math.abs(F - A) > 2.2 ? F : A + 1.7 * out_, wc = w + 0.56, c = story(CLERK, spot, [E, wc], out_ * WALK), on = Math.abs(E - A) / 1.3; const in_ = Math.max(1, 19.4 - on);
  c.till(in_, 'write'); if (joke === 'dance' && far === F) c.go([[A - 1.1 * out_, wc]], { v: 1.3, h: out_ * WALK * 0.8 }).stay(1.7, 'look', { fade: 0.25 }); c.go([[far, wc]], { v: 1.3, h: -out_ * WALK }).till(40, 'write', { h: Math.PI }).go([[E, wc]], { v: 1.25, h: out_ * WALK }).till(ROUND, 'write'); all.push({ who: CLERK, bits: c.bits }); return cast(ROUND, all);
}

// ---- the middle aisle ----
export const LONG = 104;
/** The panel of a station: where it stands, and which way whoever reads it is from it. */
export interface Desk { x: number; z: number; turn: number }
/** All of the hall. `at`: the station that runs, `desk`: its panel. The jokes follow one another with plain work between them. */
export function aisleCast(plan: HallPlan, at: StationKey, desk?: Desk): HallCast {
  const F = { x: 0, z: 0, turn: 0 }, bay = plan.bay, k = Math.min(1.35, bay / 9), run = plan.spots.find((s) => s.key === at), S1 = Math.PI, all: { who: Who; bits: Bit[] }[] = [], add = (who: Who, s: ReturnType<typeof story>) => all.push({ who, bits: s.bits });
  // the trolley: pushed, a look round, a run, and a ride; then pushed again as if nothing had been
  { const x = -13.2 * k, z = 2.55, s = story(DRIVER, F, [x, z], WALK), o = { hold: 'push', manner: 'push' } as const; s.stay(5, 'look', { hold: 'push' }).go([[x + 3.6, z]], { ...o, h: WALK }).till(13.5, 'stand', { hold: 'push' }).stay(2.3, 'peek', { hold: 'push', fade: 0.2 }).go([[x + 6.4, z]], { ...o, v: 3.4, up: 2.6, end: 3.2, h: WALK, fade: 0.2 }).go(bend([[x + 6.4, z], [x + 8.6, z - 1.1], [x + 11.2, z + 0.9], [x + 13, z], [x + 13.6, z]], 1.6).slice(1), { hold: 'push', act: 'scoot', v: 3.2, from: 3.2, end: 1.1, down: 0.6, h: WALK, fade: 0.25 }).go([[x + 14.6, z]], { ...o, v: 1.1, from: 1.1, h: WALK, fade: 0.3 }).stay(2.3, 'peek', { hold: 'push', fade: 0.2 }).go([[x + 18.2, z]], { ...o, h: WALK }).till(52, 'look', { hold: 'push' }).stay(1.2, 'stand', { h: -WALK, over: 1.1, hold: 'push' }).go([[x, z]], { ...o, h: -WALK }).till(LONG - 2, 'look', { hold: 'push' }).till(LONG, 'stand', { h: WALK, over: 1.4, hold: 'push' }); add(DRIVER, s); }
  // at the machine that runs: hands at the panel, a step back to look, and on
  { const m = run && !['store', 'gate', 'hall'].includes(run.key) ? run : plan.spots[1], back = m.turn ? 1 : -1, q = desk ?? { x: m.x + 2.3, z: (m.turn ? 4.15 : -2) + 0.6 * back, turn: m.turn ? S1 : 0 }, on = (far: number): XZ => [q.x + far * Math.sin(q.turn), q.z + far * Math.cos(q.turn)], face = q.turn + S1, s = story(TURNER, F, on(0.6), face); while (s.t < LONG - 22) s.stay(8, 'panel').go([on(1.15)], { h: face, v: 0.7 }).stay(5, 'look').go([on(0.6)], { h: face, v: 0.8 }); s.till(LONG, 'panel'); add(TURNER, s); }
  // the clipboard: along the machines at the back, and once past the one who dances
  { const s = story(CLERK, F, [0.6, -0.7], -WALK), dx = plan.spots.find((q) => q.key === 'pt')!.x; s.stay(17, 'write', { h: S1 }).go([[-6.6 * k, -0.7]], { h: S1 }).till(64.4, 'write').go([[Math.max(-7.2 * k, dx + 2.4), 2.6], [dx + 2.4, 2.6], [dx + 1.5, 3.3]], { h: -1 }).stay(2, 'look', { fade: 0.25 }).go([[dx + 2.6, 2.6], [dx + 5.2, -0.5], [0.6, -0.7]], { h: -WALK }).till(LONG, 'write', { h: -WALK }); add(CLERK, s); }
  // somebody at the front row who dances until somebody comes by
  { const x = plan.spots.find((q) => q.key === 'pt')!.x, s = story(FITTER, F, [x, 4.25], 0); s.stay(20, 'panel').go([[x + 0.9, 4.1]], { h: 0 }).stay(9, 'bend').go([[x, 4.25]], { h: 0 }).till(56, 'panel').stay(2.3, 'peek', { fade: 0.2 }).till(67.2, 'dance', { fade: 0.35, shy: 'panel' }).till(74.5, 'panel', { fade: 0.14 }).stay(2, 'peek', { fade: 0.2 }).stay(6.7, 'dance', { fade: 0.3, shy: 'panel' }).till(LONG, 'panel'); add(FITTER, s); }
  // the long tube: the one in front turns round, twice, and the one behind has to duck, twice
  { const x = 5.6 * k, z = 0.75, m = -0.6 * k, G = 0.56, e = -10.4 * k, y = -1.75, c = story(CARRIER, F, [x, y], -WALK), h = story(HELPER, F, [x + 1, y + G], -WALK), o = { hold: 'tube', manner: 'carry' } as const, T = 26; c.till(T, 'shoulder', { hold: 'tube' }).go([[x - 1.6, y + 0.3], [x - 3, z], [m, z]], { ...o, h: -WALK }); const t0 = c.t + 0.9; h.till(T + 0.1, 'talk').go([[x - 0.6, y + 0.3 + G], [x - 2, z + G], [m + 1, z + G]], { h: -WALK });
    c.till(t0, 'shoulder', { hold: 'tube' }).stay(2.2, 'shoulder', { hold: 'tube', h: -WALK - 2.5, over: 0.8 }).stay(2.4, 'shoulder', { hold: 'tube', h: -WALK, over: 0.8 }).stay(1.4, 'shoulder', { hold: 'tube' }).go([[e, z]], { ...o, h: -WALK }).till(76, 'shoulder', { hold: 'tube' }).stay(1.4, 'shoulder', { hold: 'tube', h: WALK, over: 1.3 }).go([[x - 3.6, z], [x - 2, y], [x, y]], { ...o, h: WALK }).stay(1.6, 'shoulder', { hold: 'tube', h: -WALK, over: 1.4 }); const t1 = c.t; c.till(LONG, 'shoulder', { hold: 'tube' });
    h.till(t0 - 0.06, 'stand').stay(1, 'duck', { fade: 0.06 }).till(t0 + 2.56, 'stand', { fade: 0.2 }).stay(1, 'duck', { fade: 0.06 }).till(t0 + 6.6, 'shake', { fade: 0.3 }).go([[e + 2.3, z + 0.6]], { h: -WALK }).till(74, 'talk').go([[e + 4.4, z + 0.6], [x - 2.6, z + G], [x - 1, y + G], [x + 2.6, y + G]], { h: WALK }).till(t1, 'stand', { h: -WALK, over: 0.8 }).go([[x + 1, y + G]], { h: -WALK }).till(LONG, 'stand'); add(CARRIER, c); add(HELPER, h); }
  // and the broom, that is good for leaning on
  { const s = story(SWEEPER, F, [0.3, -2.05], WALK), sweep = (secs: number, h: number) => s.stay(secs, 'sweep', { h, hold: 'sweep' }), o = { hold: 'staff', manner: 'staff' } as const; for (let i = 0; i < 4; i++) { sweep(8, WALK); s.go([[1.6, -2.05]], { ...o, h: -WALK }); sweep(8, -WALK); s.go([[0.3, -2.05]], { ...o, h: WALK }); } sweep(5, WALK); s.stay(1.3, 'stand', { h: 0.9, hold: 'lean' }).stay(9, 'doze', { hold: 'lean', fade: 0.6 }).stay(0.8, 'slip', { hold: 'slip', fade: 0.08 }).stay(2.5, 'peek', { hold: 'lies', fade: 0.15 }).stay(1.1, 'lift', { hold: 'lies', fade: 0.2 }).till(LONG, 'sweep', { h: WALK, hold: 'sweep' }); add(SWEEPER, s); }
  return cast(LONG, all);
}
