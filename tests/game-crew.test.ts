// The people at the test range: nobody goes through a wall, nobody is outside while a motor burns, nobody jumps, and nobody stands before the motor.
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DOOR, DOORS, MOST, PANES, PEOPLE, ROUND, SIREN, TOP_PACE, inside, makeRange, shutFrom, type Fired, type Ground, type Part, type Troop } from '../src/lib/game/crew.ts';
import { JOINT, PARTS, along, joints, lowOf, soleOf, still, wayOf } from '../src/lib/game/gait.ts';
import { nearer, siteFor } from '../src/lib/game/site.ts';
import { rangePlace } from '../src/game/camera.ts';

const SIZES = [[40, 0.2], [40, 0.6], [75, 0.53], [200, 1.32], [200, 2.6], [400, 6], [700, 7], [1000, 3], [1000, 9.5]] as const, groundOf = (D: number, long: number): Ground => { const site = siteFor(D, long); return { site, exit: site.head + long - 0.034, R: D / 2000 }; };
const made = SIZES.map(([D, long]) => { const g = groundOf(D, long); return { name: `${D} mm × ${long} m`, D, long, g, r: makeRange(g) }; });
/** In a doorway or in the passage behind it, where the walls are open. */
const indoor = (x: number, z: number) => DOORS.some((d) => (Math.abs(x - d.x) < DOOR.wide / 2 - 0.1 && z < d.z + 0.3 && z > d.z - 0.7) || (x > d.x - 0.4 && x < d.x + 1.7 && z < d.z - 0.35 && z > d.z - DOOR.deep));
/** Goes through a time and looks at everybody: the walls, the pace, and that a place follows from the one before. Returns how near two of them came to each other outside. */
const walk = (what: string, t: Troop, rects: ReturnType<typeof makeRange>['rects'], from: number, to: number, dt = 0.05): number => {
  let least = 9; const was: ({ x: number; z: number } | null)[] = PEOPLE.map(() => null);
  for (let at = from; at <= to; at += dt) { const seen = PEOPLE.map((_, i) => t.now(i, at)); seen.forEach((q, i) => {
    const { x, z, v } = q.m, say = () => `${what}: person ${i} at ${at.toFixed(2)} s, x ${x.toFixed(2)}, z ${z.toFixed(2)}`; if (!q.seen) { if (was[i]) assert.ok(indoor(was[i]!.x, was[i]!.z), `${say()} is gone outside`); was[i] = null; return; }
    if (!was[i] && at > from) assert.ok(indoor(x, z), `${say()} comes from nowhere`); assert.ok(v <= TOP_PACE, `${say()} runs ${v.toFixed(2)} m/s`); if (was[i]) assert.ok(Math.hypot(x - was[i]!.x, z - was[i]!.z) <= TOP_PACE * dt * 1.04 + 1e-6, `${say()} jumps`);
    was[i] = { x, z }; if (!indoor(x, z)) { for (const r of rects) assert.ok(!inside([x, z], r, 0.2), `${say()} stands in ${r}`); seen.forEach((o, k) => { if (k < i && o.seen && !indoor(o.m.x, o.m.z)) least = Math.min(least, Math.hypot(o.m.x - x, o.m.z - z)); }); }
  }); } return least;
};
/** Behind the leaf of a door, in the passage. */
const behind = (x: number, z: number) => DOORS.some((d) => x > d.x - 0.5 && x < d.x + 1.8 && z < d.z - 0.1 && z > d.z - DOOR.deep);
const outside = (t: Troop, at: number) => PEOPLE.filter((_, i) => { const q = t.now(i, at); return q.seen && !behind(q.m.x, q.m.z); }).length;

test('the round: nobody in a wall, a post or the stand, nobody jumps, and they keep apart, for motors of every size', () => {
  for (const { name, r } of made) { const least = walk(name, r.round(), r.rects, 0, 2 * ROUND + 3, 0.1); assert.ok(least > 0.8, `${name}: two of them come within ${least.toFixed(2)} m`); for (const l of r.lines) l.pieces.forEach((p, k) => assert.ok(p.b > p.a && (!k || p.a === l.pieces[k - 1].b), `${name}: the pieces of a round follow each other`)); }
});

test('the siren: whenever it sounds, all are inside and the doors are shut 0.4 s before ignition, and nobody comes out while it burns', () => {
  for (const { name, r } of made) for (let c = 0; c < ROUND; c += 6.1) { const t0 = c % 2 > 1 ? SIREN : -6.4;
    const f = r.fire(r.round(), c, t0, 5, false, { seed: Math.round(10 * c) }), what = `${name}, siren at ${c.toFixed(1)}`; for (const at of [-0.4, 0, 2.5, 5, f.opens - 0.1]) { assert.equal(outside(f, at), 0, `${what}: somebody is outside at ${at} s`); DOORS.forEach((_, d) => assert.equal(f.door(d, at), 0, `${what}: door ${d} stands open at ${at} s`)); }
    const least = walk(what, f, r.rects, t0, 0); assert.ok(least > 0.45, `${what}: two of them come within ${least.toFixed(2)} m`);
  }
});

test('whoever is further from a door is the first to run, and none waits long', () => {
  const { r } = made[3]; for (let c = 0; c < ROUND; c += 5.3) { const f = r.fire(r.round(), c, SIREN, 4, false), runs = f.starts.map((s, i) => ({ s, way: f.in[i] - s })).filter((q, i) => f.in[i] > -Infinity); for (const q of runs) assert.ok(q.s > SIREN + 0.2 && q.s < SIREN + 1.2, `starts at ${q.s}`); if (runs.length > 1) { const long = runs.reduce((a, b) => (b.way > a.way ? b : a)); assert.ok(long.s < Math.min(...runs.map((q) => q.s)) + 0.45, 'the longest way begins among the first'); } }
});

test('when it is over one comes out first, the others follow to the stand, and the round goes on without a jump', () => {
  for (const lost of [false, true]) for (const [n, { name, r }] of made.entries()) for (const c of [46, 13 * n]) { const f = r.fire(r.round(), c, SIREN, 4, lost), what = `${name}${lost ? ', lost' : ''}, siren at ${c}`; assert.ok(f.opens >= (lost ? 10 : 8), 'not before the smoke drifts off'); assert.equal(outside(f, f.opens + 3), 1, `${what}: one of them looks first`);
    assert.ok(Math.max(...Array.from({ length: 60 }, (_, k) => outside(f, f.opens + 10 + k))) === MOST, `${what}: then all of them come`); const least = walk(what, f, r.rects, f.opens - 1, f.joins + 30, 0.1); assert.ok(least > 0.45, `${what}: two of them come within ${least.toFixed(2)} m`); f.settle(); for (let i = 0; i < MOST; i++) assert.deepEqual(f.now(i, f.joins + 20), r.round().now(i, 20)); }
});

test('fired again while they are still out, once and again: each runs in from where they are', () => {
  const { r } = made[3]; for (const [end, again] of [[4, 13], [4, 21], [4, 30], [2, 44], [9, 70]]) { let was: Fired = r.fire(r.round(), 33, SIREN, end, false); for (const lost of [true, false, false]) { const f = r.fire(was, again, SIREN, end, lost); for (let i = 0; i < MOST; i++) { const a = was.now(i, again), b = f.now(i, SIREN); assert.equal(a.seen, b.seen); if (a.seen) assert.ok(Math.hypot(a.m.x - b.m.x, a.m.z - b.m.z) < 1e-6, 'nobody jumps when the siren sounds'); }
    walk(`again at ${again}`, f, r.rects, SIREN, end + 6, 0.05); assert.equal(outside(f, -0.4), 0); assert.equal(DOORS.some((_, d) => f.door(d, -0.4) > 0), false); was = f; } }
});

test('a firing that is joined late has them inside: nobody runs over the range at ignition', () => {
  const { r } = made[3]; for (const t0 of [-1, -0.35, 0, 1.2]) for (const c of [10, 46, 90]) { const f = r.fire(r.round(), c, t0, 5, false); for (let t = t0; t < f.opens; t += 0.1) { assert.equal(outside(f, t), 0); assert.ok(DOORS.every((_, d) => f.door(d, t) === 0)); } }
});

test('any moment is the same whether time ran to it or jumped to it', () => {
  const { r } = made[3], a = r.fire(r.round(), 46, SIREN, 12, false), b = r.fire(r.round(), 46, SIREN, 12, false), A = new Float32Array(PARTS.many), B = new Float32Array(PARTS.many); for (let t = SIREN; t < 40; t += 0.21) for (let i = 0; i < MOST; i++) a.draw(A, 0, i, t, 5); for (const t of [30, 3, -4, 17.3, -2.2]) for (let i = 0; i < MOST; i++) { A.fill(0); B.fill(0); assert.equal(a.draw(A, 0, i, t, 5), b.draw(B, 0, i, t, 5)); assert.deepEqual(A, B); }
});

test('the windows: heads during the burn, down after a burst, up again, and nobody there who is outside', () => {
  const { r } = made[3]; for (const lost of [false, true]) { const f = r.fire(r.round(), 46, SIREN, 8, lost), n = f.heads(6); assert.equal(n.length, MOST, 'all of them look out'); for (const h of n) { const p = PANES.find((q) => q.pane === h.pane)!; assert.ok(Math.abs(h.x) < p.wide / 2, 'behind the glass'); assert.ok(h.down < 0.1); } for (const h of f.heads(8.5)) assert.equal(h.down > 0.4, lost, 'they duck after a burst alone'); assert.ok(f.heads(11.7).every((h) => h.down < 0.1));
    for (const [i, a] of n.entries()) for (const b of n.slice(0, i)) assert.ok(a.pane !== b.pane || Math.abs(a.x - b.x) > 0.25, 'not two in one place'); for (let t = SIREN; t < f.joins; t += 0.1) for (const h of f.heads(t)) assert.equal(f.now(PEOPLE.indexOf(h.who), t).seen, false, `at ${t.toFixed(1)} s`); assert.deepEqual(f.heads(f.joins + 1), []); }
});

test('with fewer people only the doors that they use open, and only their heads show', () => {
  const { r } = made[3], f = r.fire(r.round(), 46, SIREN, 5, false); for (const many of [3, 4, 5]) { assert.equal(f.heads(3, many).length, many); for (let t = SIREN; t < f.joins; t += 0.1) DOORS.forEach((d, k) => { if (f.door(k, t, many) < 0.5) return; assert.ok(PEOPLE.slice(0, many).some((_, i) => [-0.8, -0.4, 0, 0.4, 0.8].some((e) => { const q = f.now(i, t + e); return q.seen && Math.hypot(q.m.x - d.x, q.m.z - d.z) < 3.2; })), `door ${k} opens for nobody at ${t.toFixed(1)} s`); }); }
});

test('nobody stands between a camera and the motor, in any of the fixed views', () => {
  for (const { name, D, long, g, r } of made) {
    const y = g.site.axis, exit = { x: g.exit, y }, head = g.exit - long, K = Math.max(1, g.site.s), near = Math.min(2.2, Math.max(0.65 * nearer(D), D / 200, (long + 0.058) / 2.6)), wide = 1.02 * long + 0.35 * (D / 200), k = Math.min(3, Math.max(0.8 * nearer(D), (long + 0.058) / 1.31, K)), dx = g.exit - 0.711, none = { l: 0, r: 0, t: 0, b: 0 };
    const eyes: (readonly number[])[] = [[1.55 + dx - 2.05 * k, y + 0.2, 5.6 * k], [g.exit - 0.46 * long, y + 0.2 * wide, 1.28 * wide], [0.72 + dx - 1.07 * near, y + 0.36 * near, 2.3 * near], [0.3 + dx + 7.9 * k, y - 0.3, 4 * k], [2.2 + dx - 3.4 * k, y + 0.85, 9.4 * k]]; for (const [W, H] of [[1600, 900], [5120, 1440], [390, 420]]) for (const v of ['range.wide', 'range.stand', 'range.far']) eyes.push(rangePlace(v, { exit, head, R: g.R, K, near: nearer(D) }, 35, W, H, none)![0]);
    const points = [0, 0.5, 1].flatMap((u) => [-1, 0, 1].map((s) => [head + u * long, s * g.R])), times: [Troop, number][] = []; const f = r.fire(r.round(), 46, SIREN, 4, false), l = r.fire(r.round(), 90, SIREN, 4, true); for (let t = 0; t < ROUND; t += 0.5) times.push([r.round(), t]); for (let t = SIREN; t < f.joins; t += 0.25) times.push([f, t], [l, t]);
    for (const [troop, t] of times) for (let i = 0; i < MOST; i++) { const q = troop.now(i, t); if (!q.seen) continue; for (const e of eyes) for (const [px, pz] of points) { const vx = px - e[0], vz = pz - e[2], u = Math.min(1, Math.max(0, ((q.m.x - e[0]) * vx + (q.m.z - e[2]) * vz) / (vx * vx + vz * vz))), off = Math.hypot(e[0] + u * vx - q.m.x, e[2] + u * vz - q.m.z); assert.ok(off > 0.24, `${name}: person ${i} at ${t.toFixed(1)} s stands before the motor`); } }
  }
});

test('a foot that is down stays where it is, and the legs reach it, walking and running', () => {
  const out = new Float32Array(PARTS.many), who = PEOPLE[0]; for (const [v, quick] of [[1.2, false], [1.5, false], [5.8, true], [6.5, true]] as const) {
    const w = wayOf([[0, 0], [6, 0.4], [11, 3], [20, 4]], 0.4, 1.2, { v, quick, up: quick ? 6.4 : undefined }, who.tall); let flight = 0, n = 0; for (let t = 0; t < w.time; t += 0.02) { const m = along(w, t); joints(out, 0, who, m, null, t); let up = 0; m.feet.forEach((f, j) => { const s = soleOf(out, 0, j as 0 | 1, f.tip > 0 ? JOINT.ball : f.tip < 0 ? -JOINT.heel : 0); assert.ok(s[1] > -0.03, `a sole is ${(-1000 * s[1]).toFixed(0)} mm in the ground`); if (!f.down) { up++; return; } n++; const e = (who.tall / 1.75) * (f.tip > 0 ? JOINT.ball : f.tip < 0 ? JOINT.heel : 0); assert.ok(Math.abs(Math.hypot(s[0] - f.x, s[2] - f.z) - e) < 0.05, `at ${t.toFixed(2)} s, ${v} m/s: the foot is ${Math.hypot(s[0] - f.x, s[2] - f.z).toFixed(2)} m from its place`); }); if (up === 2) flight++; }
    assert.ok(n > 50); assert.equal(flight > 5, quick, quick ? 'a run has a flight' : 'a walk has none'); }
});

test('the feet do not slide: a sole that is flat on the ground is where it was', () => {
  const out = new Float32Array(PARTS.many), who = PEOPLE[2]; for (const [v, quick] of [[1.45, false], [6, true]] as const) { const w = wayOf([[0, 0], [5, 0], [9, 4], [9, 16]], 0, 0, { v, quick }, who.tall); let far = 0; const was: ([number, number, number] | null)[] = [null, null]; for (let t = 0; t < w.time; t += 0.01) { const m = along(w, t); joints(out, 0, who, m, null, t); m.feet.forEach((f, j) => { const s = f.down && Math.abs(f.tip) < 1e-6 ? soleOf(out, 0, j as 0 | 1) : null, b = was[j]; if (s && b) far = Math.max(far, Math.hypot(s[0] - b[0], s[2] - b[2])); was[j] = s; }); } assert.ok(far < 0.004, `a foot slides ${(1000 * far).toFixed(1)} mm in 0.01 s`); }
});

test('no joint is out of its range, and none jerks, whatever they do', () => {
  const { r } = made[3], a = new Float32Array(PARTS.many), b = new Float32Array(PARTS.many), f = r.fire(r.round(), 46, SIREN, 4, false); for (let i = 0; i < MOST; i++) { let on = false; for (let t = SIREN; t < f.joins; t += 0.02) { const seen = f.draw(a, 0, i, t, t); if (seen) for (let k = 0; k < PARTS.many; k++) assert.ok(Number.isFinite(a[k])); if (seen && on) for (const k of [PARTS.lean, PARTS.bend, PARTS.legL, PARTS.legL + 2, PARTS.legR, PARTS.legR + 2, PARTS.armL, PARTS.armL + 3, PARTS.armR, PARTS.armR + 3]) assert.ok(Math.abs(a[k] - b[k]) < 0.62, `person ${i} at ${t.toFixed(2)} s: part ${k} moves ${(a[k] - b[k]).toFixed(2)} rad in 0.02 s`); if (seen) { assert.ok(a[PARTS.legL + 2] >= -1e-6 && a[PARTS.legR + 2] >= -1e-6, 'a knee bends one way'); b.set(a); } on = seen; } }
  const m = still(3, 4, 0.5); assert.deepEqual([m.v, m.x, m.z], [0, 3, 4]);
});

test('a panic: every part is played now and then, each firing draws anew, and the same draw plays the same', () => {
  const { r } = made[3], count = new Map<Part, number>(), casts = new Set<string>(); let people = 0; for (let c = 1; c < ROUND; c += 3) { const f = r.fire(r.round(), c, SIREN, 4, false, { seed: c }); f.cast.forEach((p, i) => { if (f.in[i] > -Infinity) { people++; count.set(p, (count.get(p) ?? 0) + 1); } }); assert.ok([0, 2].includes(f.cast.filter((p) => p === 'jam').length), 'two are stuck in a door, not one or three'); for (const p of ['wrong', 'board', 'spin', 'trip', 'mug', 'hammer'] as const) assert.ok(f.cast.filter((q) => q === p).length < 2, `${p} once in a firing`); }
  for (const p of ['wrong', 'board', 'spin', 'trip', 'mug', 'hammer', 'jam', 'plain'] as const) assert.ok((count.get(p) ?? 0) >= 3, `${p} is played ${count.get(p) ?? 0} times`); assert.ok(count.get('plain')! < people / 2, 'most of them do something');
  for (let s = 0; s < 12; s++) { const a = r.fire(r.round(), 46, SIREN, 4, false, { seed: s }), b = r.fire(r.round(), 46, SIREN, 4, false, { seed: s }); casts.add(a.cast.join()); assert.deepEqual([a.cast, a.in, a.now(2, -3)], [b.cast, b.in, b.now(2, -3)]); } assert.ok(casts.size > 4, 'the draws differ');
});

test('a panic: nobody comes between the camera and the nozzle, the clipboard is on the ground while no hand holds it, and whoever hammers finds the door shut', () => {
  let boards = 0, knocks = 0; for (const { name, r, g } of made) for (let c = 2; c < ROUND; c += 8.3) { const f = r.fire(r.round(), c, SIREN, 4, false, { seed: Math.round(c) }), o = new Float32Array(PARTS.many), who = f.cast.indexOf('board'), last = f.cast.indexOf('hammer');
    for (let t = SIREN; t < 0; t += 0.05) for (let i = 0; i < MOST; i++) { const { seen, m } = f.now(i, t); assert.ok(!seen || m.z < -0.1 || m.x > g.exit + 0.3, `${name}: person ${i} is before the motor at ${t.toFixed(2)} s`); }
    for (let t = SIREN; t < 0; t += 0.05) { const q = f.board(t); if (q) { boards++; assert.ok(who >= 0 && f.draw(o, 0, who, t, t) && o[PARTS.board] === 0 && q.y >= 0 && Math.hypot(q.x - o[PARTS.x], q.z - o[PARTS.z]) < 3); } }
    if (last >= 0) for (let t = SIREN; t < 0; t += 0.05) if (f.now(last, t).act === 'hammer' && f.now(last, t).left > 0.4) { knocks++; const { m } = f.now(last, t), d = DOORS.findIndex((q) => Math.hypot(q.x - m.x, q.z - m.z) < 0.8); assert.ok(d >= 0 && f.door(d, t) < 0.75, `${name}: the door before which somebody hammers is open`); }
  } assert.ok(boards > 20 && knocks > 20);
});

test('a panic is as smooth as a run, and there is none for somebody who asked for less movement', () => {
  const { r } = made[3], a = new Float32Array(PARTS.many), b = new Float32Array(PARTS.many); for (let c = 4; c < ROUND; c += 9) { const f = r.fire(r.round(), c, SIREN, 4, c % 2 > 0, { seed: c }); for (let i = 0; i < MOST; i++) { let on = false; for (let t = SIREN; t < f.joins; t += 0.02) { if (t > 0 && t < f.opens - 1) t = f.opens - 1; const seen = f.draw(a, 0, i, t, t); if (seen && on) for (const k of [PARTS.lean, PARTS.bend, PARTS.legL, PARTS.legL + 2, PARTS.legR, PARTS.legR + 2, PARTS.armL, PARTS.armL + 3, PARTS.armR, PARTS.armR + 3]) assert.ok(Math.abs(a[k] - b[k]) < 0.85, `siren at ${c}, person ${i}, ${f.cast[i]}, at ${t.toFixed(2)} s: part ${k} moves ${(a[k] - b[k]).toFixed(2)} rad in 0.02 s`); if (seen) b.set(a); on = seen; } } }
  for (let c = 4; c < ROUND; c += 9) { const f = r.fire(r.round(), c, SIREN, 4, false, { seed: c, calm: true }); assert.ok(f.cast.every((p) => p === 'plain') && f.board(-3) === null); for (let i = 0; i < MOST; i++) for (let t = SIREN; t < f.joins; t += 0.1) { const q = f.now(i, t); assert.ok(q.m.manner === undefined && !['fright', 'spin', 'stuck', 'hammer', 'pick', 'jump', 'five', 'oh', 'shake'].includes(q.act ?? '')); } assert.equal(outside(f, -0.4), 0); }
});
test('whoever rolls lies on the ground all the way round: not in it, and not above it', () => {
  const out = new Float32Array(PARTS.many), r = made[3].r; let n = 0; for (let seed = 1; seed < 9; seed++) { const f = r.fire(r.round(), 26.6, -6, 5.4, false, { seed }); f.cast.forEach((part, i) => { if (part !== 'trip') return; for (let t = -6; t < 0; t += 0.02) { const { m, doing } = f.now(i, t); if (m.manner !== 'roll' || (m.part ?? 0) < 0.15 || (m.part ?? 0) > 0.85) continue; joints(out, 0, PEOPLE[i], m, doing ?? null, t); const low = lowOf(out, 0); n++; assert.ok(Math.abs(low) < 0.02, `seed ${seed}, ${(m.part ?? 0).toFixed(2)} of the way round: ${low.toFixed(2)} m`); } }); } assert.ok(n > 40, `${n} moments`);
});
test('one door slams before the ignition, the last one, however many people there are', () => {
  const { r } = made[3]; let n = 0; for (const clock of [26.6, 46.6, 70.6, 90.6]) for (let seed = 1; seed < 6; seed++) { const f = r.fire(r.round(), clock, -6, 5.4, false, { seed }); for (const many of [3, 5, 6]) { let slams = 0, last = -9; const was = DOORS.map(() => 0); for (let t = -6; t < 0; t += 0.0167) DOORS.forEach((_, d) => { const k = f.door(d, t, many); if (k === 0 && was[d] > 0) { last = t; if (shutFrom(f, t, many)) slams++; } was[d] = k; }); if (last > -9) { n++; assert.equal(slams, 1, `clock ${clock}, seed ${seed}, ${many} people: ${slams} slams`); } } } assert.ok(n > 30, `${n} firings with a door`);
});
test('the people are off until the player turns them on', () => {
  const page = readFileSync(new URL('../src/game/looktest.ts', import.meta.url), 'utf8'); assert.match(page, /localStorage\.getItem\(FOLK_KEY\) === 'yes'; \} catch \{ return false; \}/); assert.match(page, /localStorage\.setItem\(FOLK_KEY, v \? 'yes' : 'no'\)/);
});
