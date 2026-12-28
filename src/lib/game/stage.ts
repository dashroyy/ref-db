// Who goes where and does what, dealt anew each time and planned as it goes on. Everybody walks from post to post and works there. Now and then one, two or three of them play an act (skits.ts): they walk to
// their marks, wait for each other, play it, and go on working. Each new piece of a plan is checked against the plans that the others have already, so that nobody walks through anybody. All of it follows
// from the seed: any moment can be asked for, and is always the same. Pure: no DOM and no three.js. Metres and seconds.
import { along, gripOf, joints, near, smooth, spotAt, still, wayOf, PARTS, type Act, type Moment, type Pace, type Way, type Who } from './gait.ts';
import { diceOf, makeDealer, shuffled, type Dealer, type Dice } from './deal.ts';

export type XZ = readonly [number, number]; export type P3 = [number, number, number];
/** The axes of an act: `u` to the right of whoever looks along −w, `w` towards those who watch. A heading of 0 looks along +w. */
export interface Frame { x: number; z: number; turn: number }
/** What the legs and the body do beside walking and standing: t seconds since it began, of `all`. */
export type Fx = (m: Moment, t: number, all: number) => Moment;
/** One stretch of somebody's time: a way, or a stay, or out of sight. */
export interface Bit { who: Who; a: number; b: number; way?: Way; /** How fast the way goes by, against its own time. */ rate: number; at?: Moment; act: Act | null; /** They turn from this way, in `over` seconds. */ from?: number; over: number; /** s in which it grows out of what was before. */ fade: number; fx?: Fx; hid?: boolean }

// ---- what is held, thrown, or stands there ----
export const KINDS = ['rod', 'box', 'ball', 'broom', 'tube', 'trolley', 'cone', 'sheet', 'canopy', 'hat', 'ring', 'chair', 'plane', 'glow', 'paws', 'cat', 'sitting', 'flame'] as const; export type Kind = (typeof KINDS)[number];
/** `at`: where its foot is, `to`: which way it stands, `h`: how it is turned. */
export interface Thing { kind: Kind; at: P3; to: P3; h: number; size: P3; tint: number; seen: number; /** °C above the air, for the infrared camera. */ warm?: number }
/** By whom, and where: 0 the left hand, 1 the right one, 2 on the head, 3 between both hands, 4 a stick through both hands down to the ground, 5 at the feet. `by` −1: in the axes of the act. */
interface Key { t: number; d: number; by: number; hand: number; at: P3; to?: P3; h: number; up: number; how: '' | 'falls' | 'even' }
/** `d`: s on the way from where it was. `up`: how high it is thrown, m. Of a rod, `to` is as long as the rod. */
type KeyOpt = { d?: number; to?: P3; h?: number; up?: number; how?: Key['how'] };
/** Something, and where it is from which moment on. */
export interface Track { kind: Kind; size: P3; tint: number; keys: Key[]; end: number; /** On the ground, in the axes of the act. */ put(t: number, at: P3, o?: KeyOpt): Track; /** With one of them. */ by(t: number, a: Actor, hand: number, at?: P3, o?: KeyOpt): Track; /** It is gone. */ off(t: number): Track }
const trackOf = (kind: Kind, size: number | P3, tint: number): Track => { const add = (t: number, by: number, hand: number, at: P3, o: KeyOpt) => { me.keys.push({ t, d: o.d ?? 0.25, by, hand, at, to: o.to, h: o.h ?? 0, up: o.up ?? 0, how: o.how ?? '' }); return me; }, me: Track = { kind, size: typeof size === 'number' ? [size, size, size] : size, tint, keys: [], end: Infinity, put: (t, at, o = {}) => add(t, -1, 0, at, { to: [0, 1, 0], ...o }), by: (t, a, hand, at = [0, 0, 0], o = {}) => add(t, a.i, hand, at, o), off(t) { me.end = t; return me; } }; return me; };

// ---- an act, as it is written ----
type Opt = { h?: number; over?: number; fade?: number; fx?: Fx };
type GoOpt = Opt & Partial<Pace> & { rate?: number; /** They walk backwards. */ back?: boolean };
/** One of those who play: the things they do follow one another. */
export interface Actor { i: number; who: Who; bits: Bit[]; t: number; h: number; at: XZ; do(secs: number, act: Act, o?: Opt): Actor; /** Until this moment, if it is not over yet. */ till(t: number, act: Act, o?: Opt): Actor; go(to: readonly XZ[], act?: Act | null, o?: GoOpt): Actor; /** What they have on or with them from now on. */ wear(o: Partial<Who>): Actor }
export interface Scene { f: Frame; dice: Dice; /** The next of those who play, and where they begin. */ on(u: number, w: number, h: number): Actor; thing(kind: Kind, size?: number | P3, tint?: number): Track }
/** What the place is like: the hour (0 night, 1 dusk, 2 day), the wind in m/s, and how the last firing went. */
export interface Env { hour: number; wind: number; rain: boolean; mood: '' | 'held' | 'lost' | 'third' | 'medal' }
/** `n`: how many play. `w`: how often. `at`: the kinds of places that it can be played at. `need`: what each of them must have on or with them; without it their hands are empty. */
export interface Skit { id: string; n: number; w: number; at: string; when?: (e: Env) => boolean; need?: readonly string[]; run(s: Scene): void }

const BACK: Fx = (m) => ({ ...m, h: m.h + Math.PI, feet: m.feet.map((q) => ({ ...q, lift: 0.004, tip: q.down ? 0 : 0.3 })) });
const actorOf = (i: number, who: Who, f: Frame, u: number, w: number, h: number): Actor => {
  const C = Math.cos(f.turn), S = Math.sin(f.turn), to = ([a, b]: XZ): XZ => [f.x + a * C + b * S, f.z - a * S + b * C];
  const me: Actor = { i, who, bits: [], t: 0, h, at: [u, w],
    do(secs, act, o = {}) { const [x, z] = to(me.at), h1 = o.h ?? me.h; me.bits.push({ who: me.who, a: me.t, b: me.t + secs, rate: 1, at: still(x, z, h1 + f.turn), act, from: h1 === me.h ? undefined : me.h + f.turn, over: o.over ?? 0.4, fade: o.fade ?? 0.3, fx: o.fx }); me.t += secs; me.h = h1; return me; },
    till(t, act, o) { return t > me.t + 0.03 ? me.do(t - me.t, act, o) : me; },
    go(pts, act = null, o = {}) { const { h: h_, over: _o, fade, fx, rate = 1, back, ...pace } = o, p = [me.at, ...pts], a = p[p.length - 2], b = p[p.length - 1], round = back ? Math.PI : 0, h1 = h_ ?? near(Math.atan2(b[0] - a[0], b[1] - a[1]) + round, me.h), way = wayOf(p.map(to), me.h + f.turn + round, h1 + f.turn + round, { v: me.who.pace, ...pace }, me.who.tall); me.bits.push({ who: me.who, a: me.t, b: me.t + way.time / rate, rate, way, act, over: 0, fade: fade ?? 0.3, fx: back ? BACK : fx }); me.t += way.time / rate; me.h = h1; me.at = b; return me; },
    wear(o) { me.who = { ...me.who, ...o }; return me; } }; return me;
};

// ---- one moment ----
export const at_ = (l: readonly { b: number }[], t: number) => { let lo = 0, hi = l.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (t >= l[m].b) lo = m + 1; else hi = m; } return lo; };
export const momentOf = (b: Bit, t: number): Moment => { const T = Math.max(0, Math.min(t, b.b) - b.a), q = b.at!, m = b.way ? along(b.way, T * b.rate) : b.from === undefined ? q : still(q.x, q.z, b.from + (near(q.h, b.from) - b.from) * smooth(0, b.over, T)); return b.fx ? b.fx(m, T, b.b - b.a) : m; };
/** What one of them does at one moment. */
export interface Now { seen: boolean; who: Who; m: Moment; act: Act | null; /** Seconds since it began, and until it ends. */ t: number; left: number }
const LOW = 8, HIGH = 36, HELD = [PARTS.hat, PARTS.hair, PARTS.board] as number[], keep = new Float32Array(PARTS.many), aid = new Float32Array(PARTS.many);
const figure = (o: Float32Array, n: number, b: Bit, t: number, clock: number, face: { h: number; k: number } | null = null) => joints(o, n, b.who, momentOf(b, t), b.act ? { act: b.act, t: Math.min(t, b.b) - b.a, k: 1 } : null, clock, face);
/** The joints in `out` from `n` on grow out of those in `from`, `e` from 0 to 1. */
export const grow = (out: Float32Array, n: number, from: Float32Array, e: number) => { for (let j = LOW; j < HIGH; j++) if (!HELD.includes(j)) out[n + j] = from[j] + (out[n + j] - from[j]) * e; for (const j of [PARTS.roll, PARTS.wheel]) { const a = near(from[j], out[n + j]); out[n + j] = a + (out[n + j] - a) * e; } for (let j = PARTS.squash; j <= PARTS.lift; j++) out[n + j] = from[j] + (out[n + j] - from[j]) * e; };
export const drawBit = (l: readonly Bit[], k: number, t: number, clock: number, o: Float32Array, n: number, face: { h: number; k: number } | null = null) => { const b = l[k], p = l[k - 1]; figure(o, n, b, t, clock, face); if (p && !p.hid && t < b.a + b.fade) { figure(keep, 0, p, p.b, clock, face); grow(o, n, keep, smooth(b.a, b.a + b.fade, t)); } };

// ---- the plan ----
/** Somewhere to be at work: what they look at, what they do there, or a door that they go in at. */
export interface Post { x: number; z: number; h: number; acts: readonly Act[]; door?: number; w?: number }
/** What the troupe has to know of the place. */
export interface Place {
  posts: readonly Post[]; /** Whether somebody can stand there. */ free(x: number, z: number): boolean; /** Where an act of this kind can be played, the best first. */ pitches(tag: string, dice: Dice): Frame[];
  /** A way from one place to another; `from`, `to`: the door that it leads out of or into. */ way(a: Moment, from: number | null, b: Moment, to: number | null, who: Who, v: number, others: readonly XZ[]): Way; /** Whether a way keeps clear of what stands there. */ clear?(w: Way): boolean; /** When this way goes through that door, s after it began. */ crossing?(w: Way, d: number): number; /** Out of sight behind a door. */ inside?(d: number): Moment;
}
export interface Deal { seed: number; n: number; /** It may change while they are at it: what is planned from then on follows it. */ env: Env; /** False: plain work alone. */ acts: boolean; skits: readonly Skit[]; /** Work for more than one, or with something in the hands, and how often somebody begins it. */ chores?: readonly Skit[]; often?: number; dealer: Dealer; /** Somebody new. */ look(dice: Dice, i: number): Who; /** s between two acts, at least and at most; and before the first. */ gap: readonly [number, number]; first: readonly [number, number]; /** Acts at once. */ most: number; /** The doors behind which they wait at first, and who they are; and where each of them goes from there. */ from?: { doors: readonly number[]; who: readonly Who[]; posts: readonly Post[] }; /** Where they are at the start, not chosen by the dice. */ fixed?: readonly Post[] }
export interface Play { id: string; /** Nothing to laugh at. */ work: boolean; a: number; b: number; who: number[]; f: Frame; things: Track[] }
export interface Crossing { door: number; t: number; who: number }
export type Troupe = ReturnType<typeof makeTroupe>;
const AHEAD = 16, SPARE = 4, ROOM = 0.62, CHORE = 0.24, WITH = { board: 'write', mug: 'sip', case: '' }, SHY = new Set<Act>(['dance', 'box', 'statue', 'strut']); // s that is planned ahead, bit by bit, and at least; m between two who pass each other; how often somebody begins a chore; what they do with what they hold; what nobody goes on with when they are looked at from near
/** Somebody: how tall and how wide, what is on the head, and what they carry. */
export const someone = (dice: Dice, rain = false): Who => { const q = dice(), hat = rain && dice() < 0.6 ? 3 : q < 0.36 ? 1 : q < 0.54 ? 2 : 0, h = dice(), tall = 1.6 + 0.31 * (0.5 * dice() + 0.5 * dice()); return { tall, wide: 0.86 + 0.2 * dice() + 0.25 * (tall - 1.75), hips: 0.99 + 0.05 * dice(), hat, hair: hat !== 3 && dice() < 0.3 ? 1 : 0, seed: 9 * dice(), pace: 1.28 + 0.26 * dice(), holds: h < 0.22 ? 'board' : h < 0.29 ? 'case' : h < 0.35 ? 'mug' : undefined }; };
export function makeTroupe(place: Place, deal: Deal) {
  const { n, dealer, env } = deal, dice = diceOf(deal.seed), lists: Bit[][] = [], cast: Who[] = [], post: (Post | null)[] = [], plays: Play[] = [], doors: Crossing[] = [], plain_ = makeDealer(), next = Array.from({ length: deal.most }, (_, k) => deal.first[0] + (deal.first[1] - deal.first[0]) * dice() + 9 * k), many = [...Array(n).keys()], inside_: number[] = [] /* the door that they are behind */, out_: (number | undefined)[] = []; let acted = 0, hello: { i: number; t: number; h: number; act: Act } | null = null;
  const between = (a: number, b: number) => a + (b - a) * dice(), lastOf = (i: number) => lists[i][lists[i].length - 1], end = (i: number) => lastOf(i).b, moment = (p: Post): Moment => (p.door === undefined ? still(p.x, p.z, p.h) : place.inside!(p.door));
  const spotIn = (l: readonly Bit[], t: number): XZ | null => { const b = l[at_(l, t)]; return b.hid ? null : b.way ? spotAt(b.way, (t - b.a) * b.rate) : [b.at!.x, b.at!.z]; }, spot = (i: number, t: number) => spotIn(lists[i], t), far = (p: XZ, q: XZ) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  /** How near somebody with these pieces of a plan comes to the others, now and as far as anybody has a plan: where they end up they can stay. */
  const nearest = (bits: readonly Bit[], others: readonly number[]) => { const to = Math.max(bits[bits.length - 1].b + 0.5, ...others.map(end)); let k = 9; for (const j of others) { const l = lists[j]; for (let t = bits[0].a, a = 0, b = at_(l, t); t < to; ) { while (a + 1 < bits.length && t >= bits[a].b) a++; while (b + 1 < l.length && t >= l[b].b) b++; const p = bits[a], q = l[b], u = p.hid || q.hid ? null : p.way ? spotAt(p.way, (t - p.a) * p.rate) : [p.at!.x, p.at!.z] as const, v = u && (q.way ? spotAt(q.way, (t - q.a) * q.rate) : [q.at!.x, q.at!.z] as const), d = u && v ? far(u, v) : 9; if (d < k) k = d; if (k < ROOM) return k; // two who both stand need no more looks until one of them goes, and who is far away is not here soon
      const rest = Math.min(p.way || a + 1 === bits.length && t >= p.b ? 1e9 : p.b, q.way || b + 1 === l.length && t >= q.b ? 1e9 : q.b); t = (!u || !v || (!p.way && !q.way)) && rest > t ? (rest < 1e9 ? rest : to) : t + Math.max(0.1, (d - ROOM) / 6); } } return k; };
  const stay = (i: number, a: number, secs: number, m: Moment, act: Act, hid = false): Bit => ({ who: cast[i], a, b: a + secs, rate: 1, at: m, act, over: 0.4, fade: 0.45, hid }), walk = (i: number, a: number, way: Way): Bit => ({ who: cast[i], a, b: a + way.time, rate: 1, way, act: null, over: 0, fade: 0.3 });
  const push = (i: number, bits: readonly Bit[], from: number | null, to: number | null) => { lists[i].push(...bits.filter((b) => b.b > b.a + 1e-6)); const w = bits.find((b) => b.way); if (w) for (const d of [from, to]) if (d !== null) doors.push({ door: d, t: w.a + place.crossing!(w.way!, d), who: i }); };
  /** The things that somebody does at a post, one after the other. */
  const work = (i: number, a: number, p: Post, secs: number, m = moment(p)): Bit[] => { const out: Bit[] = []; let t = a, was = ''; const own = cast[i].holds && WITH[cast[i].holds!], acts = own ? [...p.acts, own] : p.acts; for (const e = a + secs; t < e - 1e-6; ) { const all = acts.filter((q) => q !== was), act = all.length ? all[Math.floor(dice() * all.length)] : p.acts[0], s = e - t < 9 ? e - t : between(5, Math.min(12, e - t - 2)); out.push(stay(i, t, s, m, act)); was = act; t += s; } return out; };
  /** They wait where they are: they go on with their work, or stand about. */
  const idle = (i: number, a: number, secs: number): Bit[] => { const old = lastOf(i), m = momentOf(old, old.b); return secs < 1e-6 ? [] : old.hid ? [stay(i, a, secs, m, 'stand', true)] : work(i, a, post[i] ?? { x: m.x, z: m.z, h: m.h, acts: ['stand', 'look', 'hips'] }, secs, still(m.x, m.z, m.h)); };
  for (const i of many) cast[i] = deal.from?.who[i] ?? deal.look(dice, i);
  { const all = place.posts.filter((p) => p.door === undefined).map((p) => ({ p, o: dice() ** (1 / (p.w ?? 1)) })).sort((a, b) => b.o - a.o).map((q) => q.p); many.forEach((i) => { const d = deal.from?.doors[i], inn = d === undefined && !deal.fixed && place.inside && i > 1 && dice() < 0.25 ? Math.floor(dice() * 3) : d; if (inn !== undefined) { post[i] = null; lists[i] = [stay(i, 0, d === undefined ? between(2, 16) : i ? 3.4 + 1.5 * i + 2 * dice() : 0.01, place.inside!(inn), 'stand', true)]; inside_[i] = inn; return; }
    const p = deal.fixed?.[i] ?? all.find((q) => many.every((j) => j >= i || !post[j] || far([post[j]!.x, post[j]!.z], [q.x, q.z]) > 0.9)) ?? all[0]; post[i] = p; lists[i] = work(i, 0, p, between(3, 17)); }); }
  /** Somebody goes on to another post, or stays a little longer if there is no way that is free. */
  function* plain(i: number): Generator<void, void> {
    const a = end(i), old = lastOf(i), from = old.hid ? inside_[i] : null, here = momentOf(old, old.b), first = deal.from && !post[i] && a < 40 ? deal.from.posts[i % deal.from.posts.length] : null, others = many.filter((j) => j !== i), busy = (p: Post) => p === post[i] || others.some((j) => post[j] === p && p.door === undefined) || (p.door !== undefined ? from !== null || dice() > 0.5 : others.some((j) => { const q = spot(j, a + 8); return q && far(q, [p.x, p.z]) < 0.9; }));
    const list = shuffled(place.posts.flatMap((p) => (dice() < (p.w ?? 1) && !busy(p) ? [p] : [])), dice).slice(0, 5); if (first) list.unshift(first);
    for (const p of list) for (const late of [0, 1.1, 2.5]) { yield; const to = p.door ?? null, stands = others.flatMap((j) => { const q = spot(j, a + 4); return q ? [q] : []; }), way = place.way(here, from, moment(p), to, cast[i], cast[i].pace, stands), on_ = walk(i, a + late, way), bits = [...idle(i, a, late), on_], b = on_.b, on = place.clear && !place.clear(way) ? null : to === null ? work(i, b, p, first ? between(7, 12) : between(8, 24)) : [stay(i, b, between(7, 26), moment(p), 'stand', true)]; if (!on || nearest([...bits, ...on], others) < ROOM) continue;
      push(i, [...bits, ...on], from, to); post[i] = p; if (to !== null) { inside_[i] = to; cast[i] = deal.look(dice, i); } /* somebody else comes out */ return; }
    lists[i].push(...idle(i, a, 2.4));
  }
  const fits = (w: Who, need: string | undefined) => (need === 'any' ? true : need === 'board' ? w.holds === 'board' : !w.holds && (need !== 'hat' || w.hat === 1 || w.hat === 2) && (need !== 'bare' || !w.hat));
  /** An act: who plays it, where, and how they come there. Returns whether it can be. */
  function* stage(skit: Skit, lead: number, slot: number): Generator<void, boolean> {
    const a = end(lead), found: number[] = [], order = [lead, ...many.filter((j) => j !== lead).sort((p, q) => end(p) - end(q))]; for (let r = 0; r < skit.n; r++) { const j = order.find((k) => !found.includes(k) && fits(cast[k], skit.need?.[r]) && end(k) < a + 20 && !(lastOf(k).hid && deal.from && end(k) < 6)); if (j === undefined) return false; found.push(j); }
    const rest = many.filter((j) => !found.includes(j)), teams = (skit.n < 2 ? [[0]] : skit.n < 3 ? [[0, 1], [1, 0]] : [[0, 1, 2], [2, 1, 0], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1]]).map((o) => o.map((k) => found[k])).filter((q) => q.every((j, r) => fits(cast[j], skit.need?.[r]))), seed = Math.floor(1e6 * dice()), spots = skit.at.split(' ').flatMap((tag) => place.pitches(tag, dice)).slice(0, 7);
    for (const f of spots) for (const who of teams) {
      yield;
      const actors: Actor[] = [], things: Track[] = [], scene: Scene = { f, dice: diceOf(seed), on(u, w, h) { const r = actors.length, q = actorOf(who[r], cast[who[r]], f, u, w, h); actors.push(q); return q; }, thing(kind, size = 1, tint = 0) { const q = trackOf(kind, size, tint); things.push(q); return q; } }; skit.run(scene);
      if (!actors.every((q) => { for (let t = 0; t < q.t; t += 0.3) { const p = spotIn(q.bits, t)!; if (!place.free(p[0], p[1])) return false; } return true; })) continue;
      const plans = actors.map((q, r) => { const old = lastOf(who[r]), from = old.hid ? inside_[who[r]] : null, m = momentOf(old, old.b), b0 = q.bits[0], mark = b0.way ? along(b0.way, 0) : still(b0.at!.x, b0.at!.z, b0.from ?? b0.at!.h), others = [...rest.flatMap((j) => { const p = spot(j, old.b + 3); return p ? [p] : []; }), ...actors.flatMap((o) => { const b = o.bits[0], p = b.way ? along(b.way, 0) : b.at!; return o === q ? [] : [[p.x, p.z] as const]; })]; return { q, i: who[r], from, mark, way: place.way(m, from, mark, null, cast[who[r]], cast[who[r]].pace, others) }; });
      if (place.clear && !plans.every((p) => place.clear!(p.way))) continue;
      const T = Math.max(...plans.map((p) => end(p.i) + p.way.time)) + 0.25, whole = plans.map((p) => { const on = walk(p.i, T - 0.25 - p.way.time - 0.4 * (p.i % 2), p.way), early = on.a - end(p.i), wait = early < 0.8 ? 0 : early; /* a wait too short to be seen is spent at the mark */ if (!wait) { on.a = end(p.i); on.b = on.a + p.way.time; } return [...idle(p.i, end(p.i), wait), on, stay(p.i, on.b, T - on.b, p.mark, 'stand'), ...p.q.bits.map((b) => ({ ...b, a: b.a + T, b: b.b + T }))].filter((b) => b.b > b.a + 1e-6); });
      if (whole.some((w) => nearest(w, rest) < ROOM)) continue;
      // on the way to their marks they do not walk through each other either
      let ok = true; for (let r = 1; r < whole.length && ok; r++) for (let s = 0; s < r && ok; s++) { const least = Math.min(0.55, 0.9 * far([plans[r].mark.x, plans[r].mark.z], [plans[s].mark.x, plans[s].mark.z])); for (let t = Math.min(whole[r][0].a, whole[s][0].a); t < T - 0.2 && ok; t += 0.15) { const [p, q] = [r, s].map((e) => (t < whole[e][0].a ? spot(who[e], t) : spotIn(whole[e], t))); if (p && q && far(p, q) < least) ok = false; } } if (!ok) continue;
      const b = T + Math.max(...actors.map((q) => q.t)); plans.forEach((p, r) => { push(p.i, whole[r], p.from, null); post[p.i] = null; cast[p.i] = p.q.who; if (end(p.i) < b) lists[p.i].push(stay(p.i, end(p.i), b - end(p.i) + 0.3, momentOf(lastOf(p.i), end(p.i)), 'look')); }); for (const q of things) { q.end += T; for (const k of q.keys) k.t += T; }
      plays.push({ id: skit.id, work: slot < 0, a: T, b, who, f, things }); if (slot >= 0) { next[slot] = b + between(deal.gap[0], deal.gap[1]); acted++; } return true;
    } return false;
  }
  const least = () => { let e = 1e9; for (const l of lists) e = Math.min(e, l[l.length - 1].b); return e; }, step = function* (): Generator<void, void> {
    let i = 0; for (const j of many) if (end(j) < end(i)) i = j; const slot = next.indexOf(Math.min(...next));
    if (deal.acts && end(i) >= next[slot]) { const free = many.filter((j) => end(j) < end(i) + 20), now_ = acted < 3 ? env : { ...env, mood: '' as const }, all = deal.skits.filter((s) => s.n <= free.length && (!s.when || s.when(now_)) && !plays.some((p) => p.id === s.id && p.b > end(i) - 60) && (s.need ?? ['']).every((q) => free.some((j) => fits(cast[j], q)))), first = env.mood && acted < 2 ? all.filter((s) => s.when && !s.when({ ...env, mood: '' })) : [], pool = first.length ? first : all; /* how it went comes first */ for (let k = 0; k < 4 && pool.length; k++) { const s = dealer.pick(pool, dice); if (!s) break; const j = fits(cast[i], s.need?.[0]) ? i : free.find((f) => fits(cast[f], s.need?.[0]))!; if (yield* stage(s, j, slot)) return; pool.splice(pool.indexOf(s), 1); } next[slot] = end(i) + 4; }
    if (deal.chores && !lastOf(i).hid && dice() < (deal.often ?? CHORE)) { const free = many.filter((j) => end(j) < end(i) + 20), s = plain_.pick(deal.chores.filter((q) => q.n <= free.length && (q.need ?? ['']).every((e) => free.some((j) => fits(cast[j], e)))), dice), j = s && (fits(cast[i], s.need?.[0]) ? i : free.find((f) => fits(cast[f], s.need?.[0]))!); if (s && (yield* stage(s, j!, -1))) return; }
    yield* plain(i);
  };
  /** Plans on. What is asked for is always there, with a little to spare for what looks ahead; `ahead` does the rest one try at a time, so that no picture waits for it. The plan is the same either way. */
  let going: Generator<void, void> | null = null; const extend = (t: number) => { if (n) for (let k = 0; k < 400 && least() < t + SPARE; k++) { going ??= step(); while (!going.next().done); going = null; } }, ahead = (t: number) => { if (n && (going || least() < t + AHEAD)) { going ??= step(); if (going.next().done) going = null; } };
  const world = (k: Key, p: Play, t: number): { at: P3; to: P3; h: number } => {
    if (k.by < 0) { const { x, z, turn } = p.f, C = Math.cos(turn), S = Math.sin(turn), r = ([u, y, w]: P3): P3 => [u * C + w * S, y, w * C - u * S], q = r(k.at); return { at: [q[0] + x, q[1], q[2] + z], to: r(k.to!), h: turn + k.h }; }
    const l = lists[k.by]; drawBit(l, at_(l, t), t, 0, aid, 0); const h = aid[PARTS.h], C = Math.cos(h), S = Math.sin(h), r = ([u, y, w]: P3): P3 => [u * C + w * S, y, w * C - u * S], L = gripOf(aid, 0, k.hand === 2 ? 2 : k.hand === 1 ? 1 : 0), R = k.hand > 2 ? gripOf(aid, 0, 1) : L, o = r(k.at); let at = L.at, to = k.to ? r(k.to) : k.hand === 2 ? ([0, 1, 0] as P3) : L.way;
    if (k.hand === 3) at = [0, 1, 2].map((i) => (L.at[i] + R.at[i]) / 2) as P3; else if (k.hand === 5) at = [aid[PARTS.x], 0, aid[PARTS.z]]; if (k.hand === 4) { const up = L.at[1] > R.at[1] ? L.at : R.at, low = up === L.at ? R.at : L.at, d = up.map((v, i) => v - low[i]) as P3, s = Math.max(0, low[1] - 0.03) / Math.max(0.12, d[1]); at = low.map((v, i) => v - d[i] * Math.min(s, 4)) as P3; to = d; }
    return { at: [at[0] + o[0], at[1] + o[1], at[2] + o[2]], to, h: h + k.h };
  };
  return {
    n, plays, doors, lists, extend, ahead, /** Who somebody is at this moment. */ who: (i: number, t: number) => { extend(t); const l = lists[i]; return l[at_(l, t)].who; },
    now(i: number, t: number): Now { extend(t); const l = lists[i], b = l[at_(l, t)]; return { seen: !b.hid, who: b.who, m: momentOf(b, t), act: b.act, t: t - b.a, left: b.b - t }; },
    /** One of them writes their joints into `out` from `o` on: returns whether they can be seen. `shy`, 0–1: the camera is so near that whoever dances looks at the ceiling instead. */
    draw(out: Float32Array, o: number, i: number, t: number, clock: number, face: { h: number; k: number } | null = null, shy = 0): boolean { extend(t); const l = lists[i], k = at_(l, t); if (l[k].hid) return false; const g = hello && hello.i === i && t > hello.t && t < hello.t + 3.6 ? hello : null, e = g ? smooth(g.t, g.t + 0.6, t) * (1 - smooth(g.t + 2.9, g.t + 3.6, t)) : 0; drawBit(l, k, t, clock, out, o, g ? { h: g.h, k: smooth(0, 0.6, e) } : face); if (g) { const b = l[k]; joints(aid, 0, b.who, momentOf(b, t), { act: g.act, t: t - g.t, k: 1 }, clock, { h: g.h, k: 1 }); for (let j = LOW; j < HIGH; j++) if (!HELD.includes(j)) out[o + j] += (aid[j] - out[o + j]) * smooth(0.15, 1, e); }
      if (shy > 0 && l[k].act && SHY.has(l[k].act!)) { const b = l[k], m = momentOf(b, t); joints(aid, 0, b.who, b.way ? m : still(b.at!.x, b.at!.z, b.at!.h), { act: 'sky', t: t - b.a, k: 1 }, clock); grow(out, o, aid, 1 - shy); } return true; },
    /** What is held, thrown, or stands there. */
    things(t: number): Thing[] { extend(t); return plays.flatMap((p) => (t < p.a - 0.6 || t > p.b + 0.6 ? [] : p.things.flatMap((q): Thing[] => { let k = -1; while (k + 1 < q.keys.length && q.keys[k + 1].t <= t) k++; const from = q.keys[0].t, end_ = Math.min(q.end, p.b), seen = Math.min(smooth(from - 0.5, from, t), 1 - smooth(end_, end_ + 0.5, t)); if (seen < 0.01) return []; k = Math.max(0, k); const key = q.keys[k], b = world(key, p, t), u = Math.min(1, (t - key.t) / Math.max(1e-6, key.d)); let { at, to, h } = b;
      if (k > 0 && u < 1) { const w = world(q.keys[k - 1], p, t), e = key.how === 'falls' ? u * u : key.how ? u : smooth(0, 1, u); at = w.at.map((v, i) => v + (at[i] - v) * e) as P3; at[1] += 4 * key.up * u * (1 - u); const v = to; to = w.to.map((c, i) => c + (v[i] - c) * e) as P3; h = w.h + (near(h, w.h) - w.h) * e; } const L = Math.hypot(...to) || 1; return [{ kind: q.kind, at, to: to.map((v) => v / L) as P3, h, size: q.kind === 'rod' ? [q.size[0], L, q.size[2]] : q.size, tint: q.tint, seen }]; }))); },
    /** Something has happened: the next act is about that. */ soon() { acted = 0; next[0] = 0; },
    /** The act that somebody plays at this moment. */ playing: (i: number, t: number) => plays.find((p) => p.who.includes(i) && t >= p.a && t < p.b) ?? null,
    /** Somebody who is at work looks up at the camera, which lies that way, for a moment, unless they are about to go. */
    greet(i: number, t: number, h: number, act: Act): boolean { const b = lists[i][at_(lists[i], t)]; if (b.hid || b.way || b.b - t < 4 || plays.some((p) => p.who.includes(i) && t > p.a - 1 && t < p.b + 0.5)) return false; hello = { i, t, h, act }; return true; },
    /** What was longer ago is not asked for any more. */ forget(t: number) { for (const l of lists) { let k = 0; while (k + 2 < l.length && l[k + 1].b < t - 20) k++; if (k) l.splice(0, k); } while (plays.length && plays[0].b < t - 80) plays.shift(); while (doors.length && doors[0].t < t - 20) doors.shift(); },
    /** When somebody first comes out, as far as it is planned. */ leaves: (i: number, t = 0) => { extend(t); return (out_[i] ??= lists[i].find((b) => !b.hid)?.a) ?? Infinity; },
  };
}
