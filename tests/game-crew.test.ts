// The people at the test range: nobody goes through a wall or through anybody, nobody is outside while a motor burns, nobody jumps, nobody stands before the motor, and all of that whatever is dealt.
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { DOOR, DOORS, HOUSES, MOST, PANES, SIREN, TOP_PACE, makeRange, shutFrom, type DealOf, type Fired, type Ground, type Part, type Troop } from '../src/lib/game/crew.ts';
import { diceOf, makeDealer } from '../src/lib/game/deal.ts';
import { EXITS, SILL, shows } from '../src/lib/game/exits.ts';
import { JOINT, PARTS, RUNS, along, gripOf, joints, lowOf, soleOf, still, wayOf } from '../src/lib/game/gait.ts';
import { nearer, siteFor } from '../src/lib/game/site.ts';
import { CHORES, SKITS } from '../src/lib/game/skits.ts';
import { someone, type Env } from '../src/lib/game/stage.ts';
import { inside } from '../src/lib/game/ways.ts';
import { rangePlace } from '../src/game/camera.ts';
import { makePeople } from '../src/game/people.ts';

const SIZES = [[40, 0.2], [40, 0.6], [75, 0.53], [200, 1.32], [200, 2.6], [400, 6], [700, 7], [1000, 3], [1000, 9.5]] as const, groundOf = (D: number, long: number): Ground => { const site = siteFor(D, long); return { site, exit: site.head + long - 0.034, R: D / 2000 }; };
const made = SIZES.map(([D, long]) => { const g = groundOf(D, long); return { name: `${D} mm × ${long} m`, D, long, g, r: makeRange(g) }; }), four = made[3].r;
/** What is dealt: number `seed`, with the weather and the hour that go with it, and how the last firing went. */
const env = (seed: number, mood: Env['mood'] = ''): Env => ({ hour: seed % 3, wind: seed % 4 === 1 ? 7 : 1, rain: seed % 5 === 2, mood }), of = (seed: number, n = 2 + (seed % 5), mood: Env['mood'] = ''): DealOf => ({ seed, n, env: env(seed, mood), dealer: makeDealer() });
const fired = (r: typeof four, seed: number, { clock = 7 + 3.7 * (seed % 17), t0 = SIREN, end = 4, lost = false, n = 2 + (seed % 5), calm = false, only }: { clock?: number; t0?: number; end?: number; lost?: boolean; n?: number; calm?: boolean; only?: Part } = {}): Fired => r.fire(r.deal(of(seed, n)), clock, t0, end, lost, { seed, calm, only, after: of(seed + 1000, n, lost ? (seed % 2 ? 'lost' : 'third') : seed % 3 ? 'held' : 'medal') });
/** In a doorway or in the passage behind it, where the walls are open. */
const indoor = (x: number, z: number) => DOORS.some((d) => (Math.abs(x - d.x) < DOOR.wide / 2 - 0.1 && z < d.z + 0.3 && z > d.z - 0.7) || (x > d.x - 0.4 && x < d.x + 1.7 && z < d.z - 0.32 && z > d.z - DOOR.deep));
/** Whether two of them play the same act now, in which they come near each other on purpose. */
const together = (t: Troop, at: number, i: number, k: number) => { const q = t.troupe(at); return !!q && q[0].plays.some((p) => p.who.includes(i) && p.who.includes(k) && q[1] > p.a - 1.5 && q[1] < p.b + 2.5); };
/** Over the roofs with a pack on the back, half through a window, or two who go in as one. */
const partOf = (t: Troop, i: number): Part => (t as Partial<Fired>).cast?.[i] ?? 'plain', flies = (t: Troop, i: number) => partOf(t, i) === 'jet', window_ = (t: Troop, i: number, x: number, z: number) => partOf(t, i) === 'dive' && PANES.some((p) => Math.abs(p.x - x) < 0.1 && z < HOUSES[p.house][1] + HOUSES[p.house][3] + 0.32), paired = (t: Troop, i: number, k: number) => ['plank', 'cart'].includes(partOf(t, i)) && partOf(t, i) === partOf(t, k);
/** Goes through a time and looks at everybody: the walls, the pace, and that a place follows from the one before. Returns how near two of them, who do not play together, came to each other outside. */
const walk = (what: string, t: Troop, rects: (typeof four)['rects'], from: number, to: number, dt = 0.05): number => {
  let least = 9; const many = [...Array(t.n).keys()], was: ({ x: number; z: number; up: number } | null)[] = many.map(() => null);
  for (let at = from; at <= to; at += dt) { const seen = many.map((i) => t.now(i, at)); seen.forEach((q, i) => {
    const { x, z, v, up = 0 } = q.m, air = flies(t, i) && up > 0 && at < 0, glass = at < 0 && window_(t, i, x, z), say = () => `${what}: person ${i} (${q.act}) at ${at.toFixed(2)} s, x ${x.toFixed(2)}, z ${z.toFixed(2)}`; if (!q.seen) { if (was[i]) assert.ok(indoor(was[i]!.x, was[i]!.z) || (at < 0 && window_(t, i, was[i]!.x, was[i]!.z)) || (flies(t, i) && was[i]!.up > 8), `${say()} is gone outside`); was[i] = null; return; }
    if (!was[i] && at > from) assert.ok(indoor(x, z), `${say()} comes from nowhere`); assert.ok(v <= TOP_PACE, `${say()} runs ${v.toFixed(2)} m/s`); if (was[i] && !glass) assert.ok(Math.hypot(x - was[i]!.x, z - was[i]!.z) <= (air ? 24 : TOP_PACE) * dt * 1.04 + 1e-6 && Math.abs(up - was[i]!.up) < 16 * dt + 0.05 + (at < SIREN + 1.6 || at > 0 ? 9 : 0), `${say()} jumps`);
    was[i] = { x, z, up }; if (!indoor(x, z) && !glass) { for (const r of rects) assert.ok(!inside([x, z], r, 0.2) || (air && up > 3.3), `${say()} stands in ${r}`); if (air && up > 2.2) return; seen.forEach((o, k) => { if (k < i && o.seen && !indoor(o.m.x, o.m.z) && !together(t, at, i, k) && !(at < 0 && (paired(t, i, k) || (flies(t, k) && (o.m.up ?? 0) > 2.2)))) least = Math.min(least, Math.hypot(o.m.x - x, o.m.z - z)); }); }
  }); } return least;
};
/** Behind the leaf of a door, in the passage. */
const behind = (x: number, z: number) => DOORS.some((d) => x > d.x - 0.5 && x < d.x + 1.8 && z < d.z - 0.1 && z > d.z - DOOR.deep);
const outside = (t: Troop, at: number) => [...Array(t.n).keys()].filter((i) => { const q = t.now(i, at); return q.seen && !behind(q.m.x, q.m.z); }).length;
const SHAPE = [PARTS.lean, PARTS.bend, PARTS.legL, PARTS.legL + 2, PARTS.legR, PARTS.legR + 2, PARTS.armL, PARTS.armL + 3, PARTS.armR, PARTS.armR + 3];

test('whatever is dealt: nobody in a wall, a post or the stand, nobody jumps, and they keep apart, for motors of every size', () => {
  for (const [k, { name, r }] of made.entries()) for (let s = 1; s < 5; s++) { const seed = 10 * k + s, d = r.deal(of(seed)), what = `${name}, deal ${seed}`, least = walk(what, d, r.rects, 0, 90, 0.1); assert.ok(least > 0.5, `${what}: two of them come within ${least.toFixed(2)} m`); for (const l of d.troupe(0)![0].lists) l.forEach((p, i) => assert.ok(p.b > p.a && (!i || Math.abs(p.a - l[i - 1].b) < 1e-6), `${what}: the pieces of a plan follow each other`)); }
});

test('every act can be played at the range, or it belongs to the hall, and it keeps to the rules there', () => {
  const played: string[] = []; for (const skit of SKITS) { const only = skit.at.split(' ').every((t) => ['aisle', 'lane'].includes(t)), e: Env = { hour: 0, wind: 8, rain: true, mood: '' }, all = [e, { ...e, hour: 1 }, { ...e, mood: 'medal' as const }, { ...e, mood: 'third' as const }, { ...e, mood: 'lost' as const }].find((q) => !skit.when || skit.when(q)); assert.ok(all, `${skit.id} is never played`); if (only) continue;
    let done = false; for (let seed = 1; seed < 12 && !done; seed++) { const d = four.deal({ seed, n: 5, env: all, dealer: makeDealer(SKITS.filter((s) => s !== skit).map((s) => s.id).slice(0, 1)) }), q = four.only(skit, { seed, n: 5, env: all, dealer: makeDealer() }); assert.ok(d); q.troupe(0)![0].extend(60); const p = q.troupe(0)![0].plays.find((o) => o.id === skit.id); if (!p) continue; done = true; const least = walk(skit.id, q, four.rects, 0, p.b + 6, 0.05); assert.ok(least > 0.5, `${skit.id}: somebody else comes within ${least.toFixed(2)} m`); played.push(skit.id); }
    assert.ok(done, `${skit.id} finds no place at the range`); } assert.ok(played.length >= 60, `${played.length} acts at the range`);
});

test('the siren: whenever it sounds, all are inside and the doors are shut 0.4 s before ignition, and nobody comes out while it burns', () => {
  let acts = 0; for (const [k, { name, r }] of made.entries()) for (let s = 0; s < 18; s++) { const seed = 100 * k + s, t0 = s % 2 ? SIREN : -6.4, clock = 3 + 2.3 * s, f = fired(r, seed, { clock, t0, end: 5 }), what = `${name}, deal ${seed}, siren at ${clock.toFixed(1)}`; if (r.deal(of(seed)).troupe(0)![0].plays.length) acts++;
    for (const at of [-0.4, 0, 2.5, 5, f.opens - 0.1]) { assert.equal(outside(f, at), 0, `${what}: somebody is outside at ${at} s`); DOORS.forEach((_, d) => assert.equal(f.door(d, at), 0, `${what}: door ${d} stands open at ${at} s`)); assert.equal(f.things(at).length, 0, `${what}: something lies on the range at ${at} s`); }
    const least = walk(what, f, r.rects, t0, 0); assert.ok(least > 0.42, `${what}: two of them come within ${least.toFixed(2)} m`); } assert.ok(acts >= 0);
});

test('the siren in the middle of every act: whoever plays it is inside in time, comes down first if they are up, and what they hold is gone', () => {
  let n = 0; for (const skit of SKITS) { if (skit.at.split(' ').every((t) => ['aisle', 'lane'].includes(t))) continue; const e: Env = { hour: skit.when && !skit.when({ hour: 0, wind: 8, rain: true, mood: '' }) ? 1 : 0, wind: 8, rain: true, mood: '' }, all = [e, { ...e, mood: 'medal' as const }, { ...e, mood: 'third' as const }].find((q) => !skit.when || skit.when(q))!; for (const part of [0.15, 0.5, 0.85]) { const q = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => four.only(skit, { seed, n: 5, env: all, dealer: makeDealer() })).find((d) => { const t = d.troupe(0)![0]; t.extend(60); return t.plays.some((p) => p.id === skit.id); })!, p = q.troupe(0)![0].plays.find((o) => o.id === skit.id)!, clock = p.a + part * (p.b - p.a), f = four.fire(q, clock, SIREN, 4, false, { seed: n++ }), what = `${skit.id}, ${Math.round(100 * part)} % through`; const least = walk(what, f, four.rects, SIREN, 0, 0.04); assert.ok(least > 0.2, what); assert.equal(outside(f, -0.4), 0, `${what}: somebody is outside`); assert.ok(DOORS.every((_, d) => f.door(d, -0.4) === 0), `${what}: a door is open`); assert.equal(f.things(f.cast.some((p) => !['plain', 'jet'].includes(p)) ? -0.6 : -0.9).length, 0, `${what}: something is left`); for (let i = 0; i < f.n; i++) assert.ok((f.now(i, f.starts[i] + 0.35).m.up ?? 0) < 0.3, `${what}: somebody floats`); } } assert.ok(n > 150);
});

test('whoever is further from a door is the first to run, and none waits long', () => {
  for (let s = 0; s < 21; s++) { const f = fired(four, s, { n: 5 }), runs = f.starts.map((a, i) => ({ s: a, way: f.in[i] - a })).filter((q, i) => f.in[i] > -Infinity); for (const q of runs) assert.ok(q.s > SIREN + 0.2 && q.s < SIREN + 1.2, `starts at ${q.s}`); if (runs.length > 1) { const long = runs.reduce((a, b) => (b.way > a.way ? b : a)); assert.ok(long.s < Math.min(...runs.map((q) => q.s)) + 0.65, 'the longest way begins among the first'); } }
});

test('when it is over one comes out first, the others follow, how it went is what the first act is about, and they go on working', () => {
  const about = { held: 0, medal: 0, lost: 0, third: 0 }; let sheets = 0; for (const lost of [false, true]) for (const [k, { name, r }] of made.entries()) for (const s of [1, 2, 3, 4]) { const seed = 17 * k + s, n = 3 + (s % 4), f = fired(r, seed, { lost, n }), what = `${name}${lost ? ', lost' : ''}, deal ${seed}`; assert.ok(f.opens >= (lost ? 10 : 8), 'not before the smoke drifts off'); assert.equal(outside(f, f.opens + 3), 1, `${what}: one of them looks first`);
    assert.ok(Math.max(...Array.from({ length: 30 }, (_, t) => outside(f, f.opens + 8 + t))) >= n - 1, `${what}: then the others come`); const least = walk(what, f, r.rects, f.opens - 1, f.opens + 60, 0.1); assert.ok(least > 0.5, `${what}: two of them come within ${least.toFixed(2)} m`);
    const first = f.troupe(f.opens)![0].plays.find((p) => !p.work), skit = SKITS.find((q) => q.id === first?.id), mood = lost ? (seed % 2 ? 'lost' : 'third') : seed % 3 ? 'held' : 'medal'; if (skit) { sheets++; if (skit.when && !skit.when({ hour: 0, wind: 8, rain: true, mood: '' }) && skit.when(env(seed + 1000, mood))) about[mood]++; } }
  assert.ok(sheets > 50, `${sheets} deals with an act`); assert.ok(about.held + about.medal + about.lost + about.third > 0.9 * sheets, JSON.stringify(about)); for (const m of ['held', 'medal', 'lost', 'third'] as const) assert.ok(about[m] > 2, m);
});

test('fired again while they are still out, once and again: each runs in from where they are', () => {
  for (const [end, again] of [[4, 13], [4, 21], [4, 30], [2, 44], [9, 70]]) { let was: Fired = fired(four, again, { end, n: 5 }); for (const lost of [true, false, false]) { const f = four.fire(was, again, SIREN, end, lost, { seed: again, after: of(again + 5, 5, 'held') }); for (let i = 0; i < f.n; i++) { const a = was.now(i, again), b = f.now(i, SIREN); assert.equal(a.seen, b.seen); if (a.seen) assert.ok(Math.hypot(a.m.x - b.m.x, a.m.z - b.m.z) < 1e-6, 'nobody jumps when the siren sounds'); assert.equal(f.who(i, 0), was.who(i, again + 0.2), 'and it is the same person'); }
    walk(`again at ${again}`, f, four.rects, SIREN, end + 6, 0.05); assert.equal(outside(f, -0.4), 0); assert.equal(DOORS.some((_, d) => f.door(d, -0.4) > 0), false); was = f; } }
});

test('a firing that is joined late has them inside: nobody runs over the range at ignition', () => {
  for (const t0 of [-5.5, -4, -2.5, -1, -0.35, 0, 1.2]) for (const s of [10, 46, 90]) { const f = fired(four, s, { t0, end: 5 }); for (let t = t0; t < f.opens; t += 0.1) { assert.equal(outside(f, t), 0); assert.ok(DOORS.every((_, d) => f.door(d, t) === 0)); assert.equal(f.things(t).length, 0); } }
});

test('any moment is the same whether time ran to it or jumped to it, and what was longer ago can be forgotten', () => {
  const a = fired(four, 46, { end: 12, n: 5 }), b = fired(four, 46, { end: 12, n: 5 }), A = new Float32Array(PARTS.many), B = new Float32Array(PARTS.many); for (let t = SIREN; t < 60; t += 0.21) for (let i = 0; i < 5; i++) a.draw(A, 0, i, t, 5); for (const t of [30, 3, -4, 47.3, -2.2, 58]) { assert.deepEqual(a.things(t), b.things(t)); for (let i = 0; i < 5; i++) { A.fill(0); B.fill(0); assert.equal(a.draw(A, 0, i, t, 5), b.draw(B, 0, i, t, 5)); assert.deepEqual(A, B); } }
  const c = four.deal(of(8, 5)), d = four.deal(of(8, 5)); for (let t = 0; t < 300; t += 0.5) { c.now(0, t); c.troupe(t)![0].forget(t); } for (let i = 0; i < 5; i++) assert.deepEqual(c.now(i, 300), d.now(i, 300)); const kept = c.troupe(0)![0]; assert.ok(kept.lists.every((l) => l[1].b >= 299.5 - 20 && l[l.length - 1].a < 360), 'the plan does not grow for ever'); assert.ok(kept.plays.every((p) => p.b > 299.5 - 80) && kept.doors.every((q) => q.t > 299.5 - 20));
});

test('the windows: heads during the burn, down after a burst, up again, and nobody there who is outside', () => {
  for (const lost of [false, true]) for (const s of [3, 8, 13]) { const f = fired(four, s, { lost, end: 8, n: MOST }), n = f.heads(6); assert.equal(n.length, MOST - f.cast.filter((p) => p === 'jet').length, 'all of them look out, but not whoever flew away'); for (const h of n) { const p = PANES.find((q) => q.pane === h.pane)!; assert.ok(Math.abs(h.x) < p.wide / 2, 'behind the glass'); assert.ok(h.down < 0.1); } for (const h of f.heads(8.5)) assert.equal(h.down > 0.4, lost, 'they duck after a burst alone'); assert.ok(f.heads(11.7).every((h) => h.down < 0.1));
    for (const [i, a] of n.entries()) for (const b of n.slice(0, i)) assert.ok(a.pane !== b.pane || Math.abs(a.x - b.x) > 0.2, 'not two in one place'); for (let t = SIREN; t < f.opens + 40; t += 0.1) for (const h of f.heads(t)) assert.equal(f.now([...Array(MOST).keys()].find((i) => f.who(i, t) === h.who || f.who(i, 0) === h.who)!, t).seen, false, `at ${t.toFixed(1)} s`); assert.deepEqual(f.heads(f.opens + 60), []); }
});

test('a door opens for somebody, however few they are', () => {
  for (const n of [2, 3, 4, 5]) for (const s of [2, 6, 9]) { const f = fired(four, s, { n }); assert.equal(f.heads(3).length, n - f.cast.filter((p) => p === 'jet').length); for (let t = SIREN; t < f.opens + 40; t += 0.1) DOORS.forEach((d, k) => { if (f.door(k, t) < 0.5) return; assert.ok([...Array(n).keys()].some((i) => [-0.8, -0.4, 0, 0.4, 0.8].some((e) => { const q = f.now(i, t + e); return q.seen && Math.hypot(q.m.x - d.x, q.m.z - d.z) < 3.2; })), `door ${k} opens for nobody at ${t.toFixed(1)} s`); }); }
});

test('nobody stands between a camera and the motor, in any of the fixed views, whatever they play', () => {
  for (const [m, { name, D, long, g, r }] of made.entries()) {
    const y = g.site.axis, exit = { x: g.exit, y }, head = g.exit - long, K = Math.max(1, g.site.s), near = Math.min(2.2, Math.max(0.65 * nearer(D), D / 200, (long + 0.058) / 2.6)), wide = 1.02 * long + 0.35 * (D / 200), k = Math.min(3, Math.max(0.8 * nearer(D), (long + 0.058) / 1.31, K)), dx = g.exit - 0.711, none = { l: 0, r: 0, t: 0, b: 0 };
    const eyes: (readonly number[])[] = [[1.55 + dx - 2.05 * k, y + 0.2, 5.6 * k], [g.exit - 0.46 * long, y + 0.2 * wide, 1.28 * wide], [0.72 + dx - 1.07 * near, y + 0.36 * near, 2.3 * near], [0.3 + dx + 7.9 * k, y - 0.3, 4 * k], [2.2 + dx - 3.4 * k, y + 0.85, 9.4 * k]]; for (const [W, H] of [[1600, 900], [5120, 1440], [390, 420]]) for (const v of ['range.wide', 'range.stand', 'range.far']) eyes.push(rangePlace(v, { exit, head, R: g.R, K, near: nearer(D) }, 35, W, H, none)![0]);
    const points = [0, 0.5, 1].flatMap((u) => [-1, 0, 1].map((s) => [head + u * long, s * g.R])), times: [Troop, number][] = []; for (const s of [m, m + 9, m + 20]) { const d = r.deal(of(s, 5)), f = fired(r, s, { n: 5, lost: s % 2 > 0 }); for (let t = 0; t < 70; t += 0.5) times.push([d, t]); for (let t = SIREN; t < f.opens + 45; t += 0.25) times.push([f, t]); }
    for (const [troop, t] of times) for (let i = 0; i < troop.n; i++) { const q = troop.now(i, t); if (!q.seen) continue; for (const e of eyes) for (const [px, pz] of points) { const vx = px - e[0], vz = pz - e[2], u = Math.min(1, Math.max(0, ((q.m.x - e[0]) * vx + (q.m.z - e[2]) * vz) / (vx * vx + vz * vz))), off = Math.hypot(e[0] + u * vx - q.m.x, e[2] + u * vz - q.m.z); assert.ok(off > 0.24, `${name}: person ${i} (${q.act}) at ${t.toFixed(1)} s stands before the motor`); } }
  }
});

/** Where things are in the view Auto before a firing, px, as the camera of the game stands in a picture of this size. */
const auto = ({ D, long, g }: (typeof made)[number], W: number, H: number) => { const y = g.site.axis, [p, to] = rangePlace('range.stand', { exit: { x: g.exit, y }, head: g.exit - long, R: g.R, K: Math.max(1, g.site.s), near: nearer(D) }, 35, W, H, { l: 0, r: 0, t: 0, b: 0 })!, dx = to[0] - p[0], dz = to[2] - p[2], S = H / 2 / Math.tan((35 * Math.PI) / 360); return (x: number, z: number) => W / 2 + (S * ((z - p[2]) * dx - (x - p[0]) * dz)) / ((x - p[0]) * dx + (z - p[2]) * dz) ; };
/** From the left to the right of somebody, px. */
const span = (px: ReturnType<typeof auto>, m: { x: number; z: number }, wide: number) => [-1, 1].map((e) => px(m.x + e * 0.195 * wide, m.z + e * 0.14 * wide));

test('in the view Auto nobody is right behind the exit cone, where a dark figure would hide its outline: at work, when the siren sounds, or after a firing', () => {
  let near_ = 0; for (const [k, q] of made.entries()) for (const [W, H] of [[1000, 491], [390, 420], [2000, 600]]) { const px = auto(q, W, H), a = px(q.g.exit - 3 * q.g.R, 0), b = px(q.g.exit, 0); assert.ok(b > a + 5); for (const s of [k, k + 10, k + 20]) { const d = q.r.deal(of(s, 5)), f = fired(q.r, s, { n: 5, clock: 9 + k }); for (const [t, from, to] of [[d, 0, 60], [f, SIREN, -1], [f, f.opens, f.opens + 40]] as const) for (let at = from; at < to; at += 0.1) for (let i = 0; i < 5; i++) { const { seen, m, act } = t.now(i, at); if (!seen || m.z < -3.8) continue; near_++; const [l, r] = span(px, m, t.who(i, at).wide); assert.ok(r < a || l > b, `${q.name}, ${W} × ${H}, deal ${s}: person ${i} (${act}) at ${at.toFixed(1)} s covers the cone`); } } } assert.ok(near_ > 5000, `${near_} moments near the stand`);
});

test('somebody who stands still for a player who asked for less movement is far back, and to the right of the motor, the stand and the cone', () => {
  for (const [k, q] of made.entries()) for (let s = 1; s < 12; s++) { const d = q.r.deal({ ...of(11 * k + s, 6), acts: false }); assert.ok(d.n >= 5); for (const [W, H] of [[1000, 491], [390, 420], [2000, 600]]) { const px = auto(q, W, H), b = px(q.g.exit, 0); for (let i = 0; i < d.n; i++) { const { seen, m } = d.now(i, 2); assert.ok(seen && m.v === 0 && m.z < -9, 'they stand'); assert.ok(span(px, m, 1.1)[0] > b, `${q.name}, ${W} × ${H}: person ${i} at ${m.x.toFixed(1)}, ${m.z.toFixed(1)} covers the motor`); for (let j = 0; j < i; j++) assert.ok(Math.hypot(d.now(j, 2).m.x - m.x, d.now(j, 2).m.z - m.z) > 0.9); } } }
});

test('most of them work: one or two acts at a time, and none at all for somebody who asked for less movement', () => {
  let busy = 0, all = 0; for (let s = 1; s < 25; s++) { const n = 2 + (s % 5), q = four.deal(of(s, n)), t = q.troupe(0)![0]; for (let at = 0; at < 90; at += 0.5) { t.extend(at); const on = t.plays.filter((p) => !p.work && at >= p.a && at < p.b); assert.ok(on.length <= (n > 4 ? 2 : 1), `${on.length} acts at once among ${n}`); all++; if (on.length) busy++; } }
  assert.ok(busy / all > 0.2 && busy / all < 0.6, `an act for ${Math.round((100 * busy) / all)} % of the time`); for (let s = 1; s < 9; s++) { const q = four.deal({ ...of(s, 5), acts: false }).troupe(0)![0]; q.extend(90); assert.ok(q.plays.every((p) => p.work)); }
});

test('each deal is another one: how many acts, who they are, where they stand', () => {
  const tell = (s: number) => { const d = four.deal(of(s, 5)), q = d.troupe(0)![0]; q.extend(60); return { who: [0, 1, 2, 3, 4].map((i) => d.who(i, 0).tall.toFixed(3)).join(), where: [0, 1, 2, 3, 4].map((i) => d.now(i, 1).m.x.toFixed(1)).join(), acts: q.plays.map((p) => p.id).join() }; }, all = Array.from({ length: 24 }, (_, s) => tell(s + 1)); for (const k of ['who', 'where'] as const) assert.equal(new Set(all.map((a) => a[k])).size, 24, k); assert.ok(new Set(all.map((a) => a.acts)).size > 21); assert.deepEqual(tell(3), tell(3));
  const hats = [0, 0, 0, 0]; let tails = 0, low = 9, high = 0; const dice = diceOf(5); for (let k = 0; k < 400; k++) { const w = someone(dice, k % 2 > 0); hats[w.hat]++; tails += w.hair; low = Math.min(low, w.tall); high = Math.max(high, w.tall); if (k % 2 === 0) assert.ok(w.hat !== 3, 'no hood in the dry'); } assert.ok(hats.every((h) => h > 30) && tails > 40 && low < 1.66 && high > 1.84, JSON.stringify({ hats, tails, low, high }));
});

test('a foot that is down stays where it is, and the legs reach it, walking and running', () => {
  const out = new Float32Array(PARTS.many), who = four.deal(of(4, 1)).who(0, 0); for (const [v, quick] of [[1.2, false], [1.5, false], [5.8, true], [6.5, true]] as const) {
    const w = wayOf([[0, 0], [6, 0.4], [11, 3], [20, 4]], 0.4, 1.2, { v, quick, up: quick ? 6.4 : undefined }, who.tall); let flight = 0, n = 0; for (let t = 0; t < w.time; t += 0.02) { const m = along(w, t); joints(out, 0, who, m, null, t); let up = 0; m.feet.forEach((f, j) => { const s = soleOf(out, 0, j as 0 | 1, f.tip > 0 ? JOINT.ball : f.tip < 0 ? -JOINT.heel : 0); assert.ok(s[1] > -0.03, `a sole is ${(-1000 * s[1]).toFixed(0)} mm in the ground`); if (!f.down) { up++; return; } n++; const e = (who.tall / 1.75) * (f.tip > 0 ? JOINT.ball : f.tip < 0 ? JOINT.heel : 0); assert.ok(Math.abs(Math.hypot(s[0] - f.x, s[2] - f.z) - e) < 0.05, `at ${t.toFixed(2)} s, ${v} m/s: the foot is ${Math.hypot(s[0] - f.x, s[2] - f.z).toFixed(2)} m from its place`); }); if (up === 2) flight++; }
    assert.ok(n > 50); assert.equal(flight > 5, quick, quick ? 'a run has a flight' : 'a walk has none'); }
});

test('the feet do not slide: a sole that is flat on the ground is where it was', () => {
  const out = new Float32Array(PARTS.many), who = four.deal(of(7, 1)).who(0, 0); for (const [v, quick] of [[1.45, false], [6, true]] as const) { const w = wayOf([[0, 0], [5, 0], [9, 4], [9, 16]], 0, 0, { v, quick }, who.tall); let far = 0; const was: ([number, number, number] | null)[] = [null, null]; for (let t = 0; t < w.time; t += 0.01) { const m = along(w, t); joints(out, 0, who, m, null, t); m.feet.forEach((f, j) => { const s = f.down && Math.abs(f.tip) < 1e-6 ? soleOf(out, 0, j as 0 | 1) : null, b = was[j]; if (s && b) far = Math.max(far, Math.hypot(s[0] - b[0], s[2] - b[2])); was[j] = s; }); } assert.ok(far < 0.004, `a foot slides ${(1000 * far).toFixed(1)} mm in 0.01 s`); }
});

test('no joint is out of its range, and none jerks, at work, in a panic and after it', () => {
  const a = new Float32Array(PARTS.many), b = new Float32Array(PARTS.many), look = (what: string, t: Troop, from: number, to: number, most: number) => { for (let i = 0; i < t.n; i++) { let on = false; for (let at = from; at < to; at += 0.02) { const seen = t.draw(a, 0, i, at, at); if (seen) for (let k = 0; k < PARTS.many; k++) assert.ok(Number.isFinite(a[k])); if (seen && on) for (const k of SHAPE) assert.ok(Math.abs(a[k] - b[k]) < most * Math.max(1, 1.75 / t.who(i, at).tall), `${what}, person ${i} (${t.now(i, at).act}) at ${at.toFixed(2)} s: part ${k} moves ${(a[k] - b[k]).toFixed(2)} rad in 0.02 s`); if (seen) { assert.ok(a[PARTS.legL + 2] >= -1e-6 && a[PARTS.legR + 2] >= -1e-6, 'a knee bends one way'); b.set(a); } on = seen; } } };
  for (let s = 1; s < 9; s++) { const f = fired(four, s, { lost: s % 2 > 0 }); look(`deal ${s}`, four.deal(of(s)), 0, 60, 0.85); look(`siren ${s}, ${f.cast}`, f, SIREN, 0, 0.85); look(`after ${s}`, f, f.opens - 1, f.opens + 40, 0.85); }
  for (const e of EXITS) for (let s = 1, k = 0; s < 40 && k < 4; s++) { const f = four.fire(four.deal(of(s, 5)), 7 + 2.7 * s, SIREN, 4, false, { seed: s, only: e.id }); if (!f.cast.includes(e.id)) continue; k++; look(`${e.id}, siren ${s}`, f, SIREN, 0, 0.85); }
  const m = still(3, 4, 0.5); assert.deepEqual([m.v, m.x, m.z], [0, 3, 4]);
});

test('the dealing of the ways in: most of them simply run, now and then one does it in another way, two at most, never the last one again, and the jet pack in about one firing of ten', () => {
  const all = new Set<string>(); for (const n of [2, 4, 6]) { const exits = makeDealer(), count = new Map<string, number>(), N = 260; let people = 0, plain = 0, none = 0, last: string | undefined; for (let s = 1; s <= N; s++) { const top = exits.last[0], f = four.fire(four.deal(of(s, n)), 7 + 3.7 * (s % 17), SIREN, 4, false, { seed: s, exits }), odd = [...new Set(f.cast.filter((p) => p !== 'plain'))]; f.cast.forEach((p, i) => { if (f.in[i] > -Infinity) { people++; plain += +(p === 'plain'); } }); if (!odd.length) none++;
      assert.ok(odd.length <= (n < 4 ? 1 : 2), `${odd} in one firing`); assert.ok(!odd.includes(top as Part), `${top} twice in a row`); for (const p of odd) { all.add(p); count.set(p, (count.get(p) ?? 0) + 1); const { n: two } = EXITS.find((e) => e.id === p)!; assert.equal(f.cast.filter((q) => q === p).length, two, `${p} is for ${two}`); } if (odd.includes('jet')) assert.notEqual(last, 'jet'); last = odd.includes('jet') ? 'jet' : undefined; }
    const jets = (count.get('jet') ?? 0) / N; assert.ok(plain > 0.6 * people, `${n} people: ${plain} of ${people} simply run`); assert.ok(none > 0.25 * N && none < 0.55 * N, `${n} people: nothing to see in ${none} of ${N} firings`); assert.ok(jets > 0.04 && jets < 0.16, `${n} people: the jet pack in ${(100 * jets).toFixed(0)} % of the firings`); for (const [p, k] of count) assert.ok(p === 'jet' || k < 0.13 * N, `${n} people: ${p} in ${k} of ${N} firings`); }
  assert.deepEqual([...all].sort(), EXITS.map((e) => e.id).sort(), 'each of them has its turn'); assert.deepEqual([shows(1, 0.99), shows(3, 0.99), shows(4, 0.99)], [0, 0, 0]);
});

test('each firing draws anew, and the same draw plays the same', () => {
  const casts = new Set<string>(); for (let s = 0; s < 24; s++) { const [a, b] = [0, 1].map(() => four.fire(four.deal(of(46, 6)), 12, SIREN, 4, false, { seed: s })); casts.add(a.cast.join()); assert.deepEqual([a.cast, a.in, a.now(2, -3)], [b.cast, b.in, b.now(2, -3)]); } assert.ok(casts.size > 6, 'the draws differ');
});

// DEALS=1000 for a long run, FROM: the first of them
const DEALS = +(process.env.DEALS ?? 5), FROM = +(process.env.FROM ?? 0);
test('any head count, from one alone to all: work, a firing and what comes after it go on without an error, and an act for two or three is not dealt when there are fewer', () => {
  const size = new Map([...SKITS, ...CHORES].map((k) => [k.id, k.n])), o = new Float32Array(PARTS.many), look = (t: Troop, n: number, from: number, to: number) => { for (let at = from; at < to; at += 0.9) { for (let i = 0; i < n; i++) if (t.draw(o, 0, i, at, at)) assert.ok(o.every(Number.isFinite)); t.things(at); t.heads(at); DOORS.forEach((_, d) => t.door(d, at)); const q = t.troupe(at); if (q) for (const p of q[0].plays) assert.ok(p.who.length === size.get(p.id) && p.who.length <= n && new Set(p.who).size === p.who.length && p.who.every((i) => i < n), `${p.id} with ${p.who} of ${n}`); } };
  for (let n = 1; n <= MOST; n++) for (let s = FROM; s < FROM + 4 * DEALS; s++) { const { r } = made[s % 7 ? 3 : (s / 7) % made.length], d = r.deal(of(s, n, s % 11 ? '' : 'medal')); look(d, n, 0, 30); const f = r.fire(d, 30, SIREN, 3, s % 2 > 0, { seed: s, after: of(s + 9, n, s % 2 ? 'lost' : 'held') }); look(f, n, SIREN, f.opens + 25); assert.equal(outside(f, -0.4), 0, `${n} people, deal ${s}: ${f.cast}`); assert.ok(DOORS.every((_, k) => f.door(k, -0.4) === 0), `${n} people, deal ${s}: ${f.cast}, a door is open`); }
});

test('every way in, for every head count, whenever the count begins: nobody is in the yard or over it when the motor lights, no door is open, nothing is left, and what takes two is not dealt to one', () => {
  for (const [k, e] of EXITS.entries()) { let played = 0; for (let n = 1; n <= MOST; n++) for (const [j, t0] of [SIREN, -6.4, -5.8, SIREN, -5.5, -3, -0.9, -0.2].entries()) for (let s = FROM; s < FROM + DEALS; s++) { const seed = 1000 * k + 100 * n + 10 * j + s, { r, name } = made[(seed + s) % made.length], f = r.fire(r.deal(of(seed, n)), 4 + 2.9 * (seed % 23), t0, 4, s % 2 > 0, { seed, only: e.id }), who = f.cast.filter((p) => p !== 'plain'), what = `${e.id}, ${n} people, ${name}, deal ${seed}, from ${t0} s`;
      assert.ok(who.every((p) => p === e.id) && (who.length === 0 || who.length === e.n), `${what}: ${who}`); if (n < e.n) assert.equal(who.length, 0, what); if (who.length) played++; for (const at of [-0.4, -0.2, 0, 1.5, f.opens - 0.1]) { if (at < t0) continue; for (let i = 0; i < n; i++) { const q = f.now(i, at); assert.ok(!q.seen || behind(q.m.x, q.m.z), `${what}: person ${i} is out at ${at} s`); } assert.ok(DOORS.every((_, d) => f.door(d, at) === 0), `${what}: a door is open at ${at} s`); assert.equal(f.things(at).length, 0, `${what}: something is left at ${at} s`); }
      if (who.length && s < FROM + 2) { assert.ok(walk(what, f, r.rects, t0, 0) > 0.4, what); for (let at = f.opens; at < f.opens + 25 && s === FROM; at += 0.5) f.things(at); for (let i = 0; i < n; i++) if (f.cast[i] === e.id) assert.ok(f.in[i] < 0 && f.in[i] > SIREN, `${what}: on the way until ${f.in[i]}`); } }
    assert.ok(played > 2 * DEALS, `${e.id} is played ${played} times`); }
});

test('the jet pack: up beside the stand, never before the motor or behind the cone in the view Auto, over the roof and away a second before the ignition, and out of a door again afterwards', () => {
  const J = new Float32Array(PARTS.many); let n = 0; for (const [k, q] of made.entries()) for (let s = 1; s < 26; s++) { const f = q.r.fire(q.r.deal(of(31 * k + s, 4)), 6 + s, SIREN, 4, false, { seed: s, only: 'jet', after: of(s, 4, 'held') }), i = f.cast.indexOf('jet'); if (i < 0) continue; n++; let top = 0, fire = 0, off = 0; const views = [[1000, 491], [390, 420]].map(([W, H]) => { const px = auto(q, W, H); return [px, px(q.g.exit - 3 * q.g.R, 0), px(q.g.exit, 0)] as const; });
    for (let t = SIREN; t < 0; t += 0.05) { const { seen, m, act } = f.now(i, t); if (!seen) continue; const up = m.up ?? 0; if (act === 'whoa' || act === 'fly') { off ||= t; assert.ok(m.z < -q.g.site.roof.z, `${q.name}: under the roof of the stand`); if (up < 5 /* higher up they are over the roof of the stand in the picture */) for (const [px, a, b] of views) { const [l, r] = span(px, m, f.who(i, t).wide); assert.ok(r < a || l > b, `${q.name}, deal ${s}: right behind the cone at ${t.toFixed(1)} s`); } if (off && t > off + 0.3) assert.ok(up > 0.1); } if (f.things(t).some((e) => e.kind === 'flame')) fire++; if (off && up > 0.2 && f.draw(J, 0, i, t, t)) { const head = gripOf(J, 0, 2).at, flames = f.things(t).filter((e) => e.kind === 'flame'); assert.equal(flames.length, 2); for (const { at } of flames) { const d = Math.hypot(at[0] - head[0], at[1] - head[1], at[2] - head[2]); assert.ok(d > 0.6 && d < 1.15, `the flame is ${d.toFixed(2)} m from the head at ${t.toFixed(1)} s, ${up.toFixed(1)} m up`); } } top = Math.max(top, up); }
    assert.ok(off > SIREN + 1 && off < -3.9 && fire > 40, `takes off at ${off}`); assert.ok(top > 8 && f.in[i] <= -1, `${top.toFixed(1)} m up at ${f.in[i].toFixed(1)} s`); assert.ok(!f.heads(2).some((h) => h.who === f.who(i, 0)), 'not behind a window'); let back = false; for (let t = f.opens; t < f.opens + 60 && !back; t += 0.2) back = f.now(i, t).seen; assert.ok(back, 'comes back'); } assert.ok(n > 60, `${n} flights`);
});

test('whoever dives goes through the glass and not through the wall, and nobody looks out there until they are in', () => {
  let n = 0; for (let s = 1; s < 40; s++) { const f = four.fire(four.deal(of(s, 5)), 6 + s, SIREN, 4, false, { seed: s, only: 'dive' }), i = f.cast.indexOf('dive'); if (i < 0) continue; n++; for (let t = SIREN; t < f.in[i]; t += 0.03) { const { m } = f.now(i, t), z = HOUSES[0][1] + HOUSES[0][3]; if (!m.lie || m.z > z + 0.7) continue; const p = PANES.find((q) => Math.abs(q.x - m.x) < q.wide / 2 - 0.2)!; assert.ok(p, 'before a window'); assert.ok(Math.abs(m.lie.y - SILL) < 0.25, `${m.lie.y.toFixed(2)} m high`); assert.ok(!f.heads(t).some((h) => h.pane === p.pane), 'somebody looks out there'); } } assert.ok(n > 12, `${n} dives`);
});

test('the people of the page: any number of them, that number changes at any moment, also in the middle of a firing, and the page goes on', () => {
  const eye = new THREE.PerspectiveCamera(35, 1.6, 0.1, 100); eye.position.set(5, 2, 8); eye.lookAt(0, 1, 0); eye.updateMatrixWorld(); const seen = new Set<string>(); for (let s = FROM; s < FROM + 6 * DEALS; s++) { const dice = diceOf(s), p = makePeople(new THREE.Scene(), new THREE.MeshStandardMaterial(), [], () => {}), { g } = made[s % made.length]; p.eye = eye; p.luck = 50 * s; p.many = s % (MOST + 1); p.place(g, g.site.roof); const heard: string[] = []; p.ear = (kind) => heard.push(kind);
    for (let round = 0; round < 4; round++) { const f = { burst: round % 2 ? { t: 1.2 } : null, burnTime: 2 } as unknown as Parameters<typeof p.step>[2]; const some = () => { const d = dice(); if (d < 0.05) p.many = Math.floor(dice() * (MOST + 1)); else if (d < 0.06) p.quiet = dice() < 0.4; else if (d < 0.065) p.enter(); else if (d < 0.07) p.cheer(); }; for (let t = 0; t < 12; t += 0.25) { some(); p.step(0, -1e9, null, 0.25); assert.ok(p.now.count <= 2 * MOST + 1 && (p.now.n ?? 0) <= MOST); } p.mark(); for (let t = SIREN; t < 12; t += 0.12) { some(); p.step(0.12, t, f, 0.12); for (const c of p.now.cast ?? []) seen.add(c); if (t >= 0 && t < 2 && p.many) assert.equal(p.now.count, 0, `${s}, round ${round}: ${p.now.count} people are out at ${t.toFixed(1)} s, ${JSON.stringify({ ...p.now, where: undefined })}`); } }
    p.many = 0; p.step(0, -1e9, null, 0.1); p.step(0, -1e9, null, 0.1); assert.deepEqual([p.now.count, p.now.held], [0, 0]); } assert.ok(seen.size > 4, [...seen].join());
  const p = makePeople(new THREE.Scene(), new THREE.MeshStandardMaterial(), [], () => {}), { g } = made[3], heard: string[] = []; p.eye = eye; p.many = 4; p.only = 'jet'; p.place(g, g.site.roof); p.ear = (kind) => heard.push(kind); let flights = 0; for (let s = 0; s < 24; s++) { const f = { burst: null, burnTime: 1 } as unknown as Parameters<typeof p.step>[2]; p.luck = 10 * s; p.clock = 1e5; p.enter(); p.step(0, -1e9, null, 0.1); p.mark(); heard.length = 0; for (let t = SIREN; t < 0; t += 0.05) p.step(0.05, t, f, 0.05); const flew = p.now.cast!.includes('jet'); flights += +flew; assert.equal(heard.filter((k) => k === 'jet').length, +flew, 'one hiss for each flight'); } assert.ok(flights > 5, `${flights} flights`);
});

test('a panic: nobody comes between the camera and the nozzle, the clipboard is on the ground while no hand holds it, and whoever hammers finds the door shut', () => {
  let boards = 0, knocks = 0; for (const [k, { name, r, g }] of made.entries()) for (let s = 1; s < 21; s++) { const f = fired(r, 31 * k + s, { n: 5, only: s < 15 ? undefined : s % 2 ? 'board' : 'hammer' }), o = new Float32Array(PARTS.many), who = f.cast.indexOf('board'), last = f.cast.indexOf('hammer');
    for (let t = SIREN; t < 0; t += 0.05) for (let i = 0; i < f.n; i++) { const { seen, m } = f.now(i, t); assert.ok(!seen || m.z < -0.1 || m.x > g.exit + 0.3, `${name}: person ${i} is before the motor at ${t.toFixed(2)} s`); }
    for (let t = SIREN + 0.2; t < 0; t += 0.05) { const q = f.things(t).find((e) => e.kind === 'sheet' && e.size[2] === 3); if (q) { boards++; assert.ok(who >= 0 && f.draw(o, 0, who, t, t) && o[PARTS.board] === 0 && q.at[1] >= 0 && Math.hypot(q.at[0] - o[PARTS.x], q.at[2] - o[PARTS.z]) < 3); } }
    if (last >= 0) for (let t = SIREN; t < 0; t += 0.05) if (f.now(last, t).act === 'hammer' && f.now(last, t).left > 0.4) { knocks++; const { m } = f.now(last, t), d = DOORS.findIndex((q) => Math.hypot(q.x - m.x, q.z - m.z) < 0.8); assert.ok(d >= 0 && f.door(d, t) < 0.75, `${name}: the door before which somebody hammers is open`); }
  } assert.ok(boards > 20 && knocks > 20, `${boards} ${knocks}`);
});

test('each runs in their own way in a panic: the hands go where that way wants them, and the two arms keep neither the time of each other nor that of the legs', () => {
  const o = new Float32Array(PARTS.many), way = wayOf([[0, 0], [60, 0]], Math.PI / 2, Math.PI / 2, { v: 6, up: 9, quick: true, manner: 'panic' }, 1.75), many = 400, T = (k: number) => 2 + 0.015 * k;
  /** How alike two curves are at the best: 1 the same, 0 nothing in common, whichever of the two is late, up to a third of a second. */
  const alike = (a: number[], b: number[]) => { let most = 0; for (let lag = -22; lag <= 22; lag++) { const q = a.map((v, i) => [v, b[i + lag]]).filter((v) => v[1] !== undefined), A = q.reduce((n, v) => n + v[0], 0) / q.length, B = q.reduce((n, v) => n + v[1], 0) / q.length, dot = (i: 0 | 1, k: 0 | 1) => q.reduce((n, v) => n + (v[i] - (i ? B : A)) * (v[k] - (k ? B : A)), 0); most = Math.max(most, Math.abs(dot(0, 1)) / Math.sqrt(dot(0, 0) * dot(1, 1) || 1)); } return most; };
  for (const seed of [0.4, 2.3, 5.1, 7.7]) RUNS.forEach((kind, run) => { const who = { tall: 1.75, wide: 1, hips: 1, hat: 1, hair: 0, seed, pace: 1.4, run }, up: number[][] = [[], []], fore: number[][] = [[], []], elbow: number[][] = [[], []], leg: number[] = [], say = `${kind}, ${seed}`;
    for (let k = 0; k < many; k++) { const m = along(way, T(k)); joints(o, 0, who, m, null, T(k), null); const head = gripOf(o, 0, 2).at; for (const j of [0, 1] as const) { const h = gripOf(o, 0, j).at; up[j].push(h[1] - head[1]); fore[j].push(h[0] - m.x); elbow[j].push(o[(j ? PARTS.armR : PARTS.armL) + 2]); } leg.push(o[PARTS.legL]); assert.ok(o[PARTS.lean] + o[PARTS.bend] > 0.3, `${say}: leans forward`); }
    const top = up.map((a) => Math.max(...a)), low = up.map((a) => Math.min(...a)), mean = (a: number[]) => a.reduce((n, v) => n + v, 0) / a.length;
    if (kind === 'flail') { for (const j of [0, 1]) { assert.ok(top[j] > 0.05 && low[j] < -0.15, `${say}: a hand goes from ${low[j].toFixed(2)} to ${top[j].toFixed(2)} m over the head`); assert.ok(mean(elbow[j]) > 0.9, `${say}: the elbows are bent`); } }
    if (kind === 'sprint') { assert.ok(Math.max(...top) < -0.05, `${say}: no hand over the head`); assert.ok(Math.min(...elbow.flat()) > 1.4, say); assert.ok(alike(up[0], leg) > 0.8, `${say}: the arms go with the legs`); }
    if (kind === 'front') { assert.ok(Math.min(...fore.flat()) > 0.5, `${say}: both hands are in front, ${Math.min(...fore.flat()).toFixed(2)} m`); assert.ok(Math.max(...elbow.flat()) < 0.35 && Math.max(...top) < 0, say); }
    if (kind === 'hat') { const still_ = [0, 1].filter((j) => top[j] - low[j] < 0.09), hold = still_[0]; assert.equal(still_.length, 1, `${say}: one hand stays on the hat`); assert.ok(Math.abs(mean(up[hold])) < 0.2, `${say}: at the hat, ${mean(up[hold]).toFixed(2)} m`); assert.ok(top[1 - hold] - low[1 - hold] > 0.6, `${say}: and the other flails`); }
    if (kind === 'flail' || kind === 'front') { assert.ok(alike(up[0], up[1]) < 0.6, `${say}: the arms are ${alike(up[0], up[1]).toFixed(2)} alike`); for (const j of [0, 1]) assert.ok(alike(up[j], leg) < 0.7, `${say}: an arm and a leg are ${alike(up[j], leg).toFixed(2)} alike`); }
  });
});

test('no two of the first four run alike, whoever holds on to a hat has one, and it is another deal each time', () => {
  const orders = new Set<string>(); for (let seed = 0; seed < 200; seed++) { const n = 1 + (seed % 6), f = fired(four, seed, { n }), who = Array.from({ length: n }, (_, i) => f.who(i, -4)!), runs = who.map((w) => w.run!); assert.equal(new Set(runs.slice(0, 4)).size, Math.min(4, n), `deal ${seed}: ${runs}`); const first = four.deal(of(seed, n)); for (let i = 0; i < n; i++) { const w = first.who(i, 0)!; assert.ok(RUNS[w.run!] !== 'hat' || w.hat > 0, `deal ${seed}: a hand on a bare head`); } if (n > 3) orders.add(runs.slice(0, 4).join()); } assert.ok(orders.size > 12, `${orders.size} orders`);
});

test('on a long run they look back at the motor, once, and not somebody who asked for less movement', () => {
  const o = new Float32Array(PARTS.many); let looked = 0, long = 0; for (let seed = 0; seed < 60; seed++) for (const calm of [false, true]) { const f = fired(four, seed, { calm }); for (let i = 0; i < f.n; i++) { if (f.cast[i] !== 'plain' || f.in[i] === -Infinity) continue; let times = 0, on = false, run = 0, was: number[] | null = null; for (let t = f.starts[i] + 1.2; t < f.in[i] - 0.05; t += 0.03) { const q = f.now(i, t); if (!q.seen || !f.draw(o, 0, i, t, t)) continue; if (was) run += Math.hypot(q.m.x - was[0], q.m.z - was[1]); was = [q.m.x, q.m.z]; const turned = o[PARTS.yaw] + o[PARTS.twist], back = Math.abs(turned) > 1.3 && q.m.v > 2; if (back && !on) { times++; const at = Math.atan2(made[3].g.exit - q.m.x, -q.m.z), side = ((at - q.m.h) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI; assert.ok(side * turned > 0 || Math.abs(side) > 2.6, `deal ${seed}, person ${i}: over the shoulder that is nearer to the motor, ${side.toFixed(2)} and ${turned.toFixed(2)}`); } on = back; }
    assert.ok(times <= 1, `deal ${seed}, person ${i} looks back ${times} times`); if (calm) assert.equal(times, 0); else { looked += times; long += +(run > 9); } } }
  assert.ok(long > 20 && looked > 0.5 * long, `${looked} looks in ${long} long runs`);
});

test('there is no panic for somebody who asked for less movement', () => {
  for (let s = 4; s < 40; s += 3) { const f = four.fire(four.deal({ ...of(s, 5), acts: false }), 2, SIREN, 4, false, { seed: s, calm: true }); assert.ok(f.cast.every((p) => p === 'plain') && f.things(-3).length === 0); for (let i = 0; i < f.n; i++) for (let t = SIREN; t < f.opens + 5; t += 0.1) { const q = f.now(i, t); assert.ok(q.m.manner === undefined && !['fright', 'spin', 'stuck', 'hammer', 'pick', 'jump', 'five', 'oh', 'shake'].includes(q.act ?? '')); } assert.equal(outside(f, -0.4), 0); assert.equal(f.heads(f.opens + 1).length, 0); }
});

test('whoever rolls lies on the ground all the way round: not in it, and not above it', () => {
  const out = new Float32Array(PARTS.many); let n = 0; for (let seed = 1; seed < 80; seed++) { const f = fired(four, seed, { n: 5, only: seed < 60 ? undefined : 'trip' }); f.cast.forEach((part, i) => { if (part !== 'trip') return; for (let t = -6; t < 0; t += 0.02) { const { m, act, t: since, seen } = f.now(i, t); if (!seen || m.manner !== 'roll' || (m.part ?? 0) < 0.15 || (m.part ?? 0) > 0.85) continue; joints(out, 0, f.who(i, t), m, act ? { act, t: since, k: 1 } : null, t); const low = lowOf(out, 0); n++; assert.ok(Math.abs(low) < 0.02, `deal ${seed}, ${(m.part ?? 0).toFixed(2)} of the way round: ${low.toFixed(2)} m`); } }); } assert.ok(n > 40, `${n} moments`);
});

test('one door slams before the ignition, the last one, however many people there are', () => {
  let n = 0; for (let seed = 1; seed < 40; seed++) { const f = fired(four, seed), was = DOORS.map(() => 0); let slams = 0, last = -9; for (let t = -6; t < 0; t += 0.0167) { let shut = false; DOORS.forEach((_, d) => { const k = f.door(d, t); if (k === 0 && was[d] > 0) shut = true; was[d] = k; }); if (shut) { last = t; if (shutFrom(f, t)) slams++; } } if (last > -9) { n++; assert.equal(slams, 1, `deal ${seed}: ${slams} slams`); } } assert.ok(n > 30, `${n} firings with a door`);
});
test('somebody new starts with the people on; whoever was here before and never chose keeps them off; the switch decides after that', () => {
  const page = readFileSync(new URL('../src/game/looktest.ts', import.meta.url), 'utf8'); assert.match(page, /const v = localStorage\.getItem\(FOLK_KEY\); if \(v === null\) localStorage\.setItem\(FOLK_KEY, BACK \? 'no' : 'yes'\); return v === null \? !BACK : v === 'yes'; \} catch \{ return true; \}/); assert.match(readFileSync(new URL('../src/game/news.ts', import.meta.url), 'utf8'), /export const BACK = \(\(\) => \{ try \{ return \['refdb-motor-visit', 'refdb-motor-career', 'refdb-motor-lab'\]\.some/, 'asked before the page writes anything of its own'); assert.match(page, /localStorage\.setItem\(FOLK_KEY, v \? 'yes' : 'no'\)/);
});

test('the figures stay in the background: charcoal by day and in the hall, a silhouette at night, and gone right in front of the lens', async () => {
  const { HALL_CLOTH, clothAt, nearSeen } = await import('../src/lib/game/crew.ts'), { readFileSync } = await import('node:fs'), read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
  assert.deepEqual(clothAt(1), [0.036, 0.040, 0.046], 'at night as it was'); const [night, dusk, day] = [1, 0.5, 0].map((n) => clothAt(n)[1]); assert.ok(day === night && Math.abs(dusk - 0.8 * night) < 1e-12, `${night}, ${dusk}, ${day}: by day twice what it was, and no more than at night`);
  assert.ok(day < 0.12 && Math.max(...HALL_CLOTH) < 0.15 && Math.min(...HALL_CLOTH) >= 2 * 0.04, 'dark cloth all the same: under 15% of the light comes back');
  assert.ok(!nearSeen(0) && !nearSeen(4.9) && nearSeen(5.1) && nearSeen(40), 'nearer than 5 m a figure is left out'); assert.ok(!nearSeen(5.3, false) && nearSeen(5.7, false) && nearSeen(5.3, true), 'and it comes back a little further away, so that it does not flicker on the line');
  const people = read('src/game/people.ts'), folk = read('src/game/hall/folk.ts'); assert.match(people, /u\.uTone\.value\.setRGB\(\.\.\.clothAt\(q\.night\)\)/); assert.match(people, /crew\.add\(J, o, \(fade < 1 \? fade : 1\) \* apart\[i\], l\)/); assert.match(people, /shows\[i\] = nearSeen\(Math\.hypot\(p\.x - J\[o\], p\.z - J\[o \+ PARTS\.z\]\), shows\[i\]\)/); assert.match(people, /held\.add\(q, fade \* close\(q\.at\[0\], q\.at\[2\]\)/, 'what they hold goes with them');
  assert.match(folk, /u\.uTone\.value\.setRGB\(\.\.\.HALL_CLOTH\)/);
});
