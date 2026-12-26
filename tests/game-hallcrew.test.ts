// The people in the machine hall: they keep to the free floor and apart from each other, most of what they do is work, and a joke is one at a time, with a pause before it and a reaction after it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JOKES, LONG, aisleCast, jokeOf, laneCast, type HallCast, type Joke } from '../src/lib/game/hallcrew.ts';
import { HALL, hallFor, type StationKey } from '../src/lib/game/hallplan.ts';
import { JOINT, PARTS } from '../src/lib/game/gait.ts';

const SIZES = [[0.4, 0.06], [1.35, 0.2], [3.6, 1], [9.5, 1]] as const, KEYS: StationKey[] = ['weld', 'flow', 'bar', 'wound', 'bench', 'pt', 'rt', 'ut', 'proof', 'store', 'gate'], SILLY = new Set(['dance', 'doze', 'slip', 'balance', 'fumble', 'scoot', 'duck']);
const plans = SIZES.map(([l, d]) => ({ name: `${l} m × ${d} m`, plan: hallFor(l, d) })), casts = (p: typeof plans[number]): { name: string; c: HallCast }[] => [...KEYS.flatMap((k) => (['plain', ...JOKES] as Joke[]).map((j) => ({ name: `${p.name}, ${k}, ${j}`, c: laneCast(p.plan, k, j) }))), { name: `${p.name}, all of the hall`, c: aisleCast(p.plan, 'flow') }, { name: `${p.name}, all of the hall, at the front`, c: aisleCast(p.plan, 'ut') }];

test('everybody keeps to the free floor: the middle aisle, the lanes along the walls and the strip before the store, never the X-ray room', () => {
  for (const p of plans) for (const { name, c } of casts(p)) for (let i = 0; i < c.many; i++) for (let t = 0; t < c.round; t += 0.25) { const { x, z } = c.now(i, t).m, say = `${name}: person ${i} at ${t} s stands at ${x.toFixed(2)}, ${z.toFixed(2)}`; assert.ok(x > p.plan.x0 + 0.5 && x < p.plan.x1 - 0.5, say); assert.ok((z > -2.4 && z < 4.6) || (z > HALL.z0 + 0.3 && z < HALL.back - 2.75) || (z < HALL.z1 - 0.3 && z > HALL.front + 2.2) || (x < p.plan.x0 + 4 && z > 1 && z < 6), say); }
});

test('nobody jumps, a round ends where it began, and two of them never come within half a metre', () => {
  for (const p of plans) for (const { name, c } of casts(p)) for (let i = 0; i < c.many; i++) { const a = c.now(i, 0).m, b = c.now(i, c.round - 1e-4).m; assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 0.02, `${name}: person ${i} ends the round somewhere else`); let was = a; for (let t = 0; t < c.round; t += 0.1) { const m = c.now(i, t).m; assert.ok(Math.hypot(m.x - was.x, m.z - was.z) < 0.36, `${name}: person ${i} jumps at ${t.toFixed(1)} s`); was = m; for (let j = 0; j < i; j++) { const o = c.now(j, t).m, far = Math.hypot(o.x - m.x, o.z - m.z); assert.ok(far > 0.5, `${name}: ${i} and ${j} are ${far.toFixed(2)} m apart at ${t.toFixed(1)} s`); } } }
});

test('at first sight it is a workshop: only work for the first seconds, one joke at a time, and most of the time none', () => {
  for (const p of plans) for (const { name, c } of casts(p)) { let silly = 0, n = 0; for (let t = 0; t < c.round; t += 0.1, n++) { const who = Array.from({ length: c.many }, (_, i) => i).filter((i) => SILLY.has(c.now(i, t).act ?? '')); if (who.length) silly++; assert.ok(!who.length || t > 7, `${name}: a joke at ${t.toFixed(1)} s`); assert.ok(who.length < 2, `${name}: ${who.length} jokes at ${t.toFixed(1)} s`); } assert.ok(silly < 0.5 * n, `${name}: silly for ${((100 * silly) / n).toFixed(0)} % of the time`); if (name.endsWith('plain')) assert.equal(silly, 0); }
});

test('every other visit begins with plain work, all the jokes have their turn, and none is played where the picture cuts off the head', () => {
  for (const k of ['bench', 'wound', 'proof', 'ut'] as const) { const c = laneCast(plans[1].plan, k, 'plain'); for (let t = 0; t < c.round; t += 1) assert.equal(c.now(0, t).act, 'crouch', `${k}: only who crouches can be seen with the head`); }
  const seen = { weld: new Set<Joke>(), store: new Set<Joke>() }; for (let seed = 0; seed < 12; seed++) { if (seed % 2) assert.equal(jokeOf('rt', seed, 0), 'plain'); for (let n = 0; n < 4; n++) { seen.weld.add(jokeOf('weld', seed, n)); seen.store.add(jokeOf('store', seed, n)); assert.equal(jokeOf('ut', seed, n), 'plain'); assert.notEqual(jokeOf('rt', seed, n), 'balance'); assert.ok(jokeOf('rt', seed, n) === 'plain' || jokeOf('rt', seed, n + 1) === 'plain'); assert.equal(jokeOf('bench', seed, n), 'plain'); assert.equal(jokeOf('proof', seed, n), 'plain'); } } for (const s of [seen.weld, seen.store]) assert.deepEqual([...s].sort(), ['balance', 'dance', 'doze', 'plain']);
});

test('a joke has a pause before it and a look round after it, and whoever dances works as soon as somebody comes by or the camera is near', () => {
  const order = (c: HallCast, i: number) => { const out: string[] = []; for (let t = 0; t < c.round; t += 0.05) { const a = c.now(i, t).act ?? 'go'; if (a !== out[out.length - 1]) out.push(a); } return out.join(' '); }, { plan } = plans[1];
  assert.match(order(laneCast(plan, 'rt', 'doze'), 0), /sweep stand doze slip peek lift/); assert.match(order(laneCast(plan, 'rt', 'balance'), 0), /sweep peek balance fumble peek lift/); assert.match(order(laneCast(plan, 'rt', 'dance'), 0), /panel peek dance panel peek dance/); const all = aisleCast(plan, 'flow'); assert.match(order(all, 0), /peek go scoot go peek/);
  for (const [name, c, a, b] of [['lane', laneCast(plan, 'rt', 'dance'), 0, 1], ['aisle', all, 3, 2]] as const) { let close = 0; for (let t = 0; t < c.round; t += 0.1) { const p = c.now(a, t), q = c.now(b, t), far = Math.hypot(p.m.x - q.m.x, p.m.z - q.m.z); if (far < 1.9) { close++; assert.notEqual(p.act, 'dance', `${name}: still dances at ${t.toFixed(1)} s, with somebody ${far.toFixed(1)} m away`); } } assert.ok(close > 5, `${name}: somebody comes by`); }
  const c = laneCast(plan, 'rt', 'dance'), t = 14, x = new Float32Array(PARTS.many), y = x.slice(); assert.equal(c.now(0, t).act, 'dance'); c.draw(x, 0, 0, t, t, true); c.draw(y, 0, 0, t, t, false); assert.ok(y[PARTS.armL + 2] > 1.4 && x[PARTS.armL + 2] < 1, 'the hands are at the panel when the camera is near');
});

test('the long tube passes over the head of the helper twice, and both times the helper is down', () => {
  for (const { plan, name } of plans) { const c = aisleCast(plan, 'flow'), o = new Float32Array(PARTS.many); let times = 0, over = false; for (let t = 0; t < LONG; t += 0.02) { const q = c.prop(4, t); assert.equal(q?.kind, 'tube'); const h = c.now(5, t), dx = h.m.x - q!.at[0], dz = h.m.z - q!.at[2], u = dx * q!.to[0] + dz * q!.to[2], off = Math.hypot(dx - u * q!.to[0], dz - u * q!.to[2]), hit = Math.abs(u) < 1.5 && off < 0.12; if (hit) { c.draw(o, 0, 5, t, t); const top = o[PARTS.size] * (JOINT.hip + o[PARTS.py] + (JOINT.neck - JOINT.hip + 0.27) * Math.cos(o[PARTS.lean] + 0.6 * o[PARTS.bend])); assert.ok(top < 1.45, `${name}: the tube hits the helper at ${t.toFixed(2)} s, ${top.toFixed(2)} m high`); } if (hit && !over) times++; over = hit; } assert.equal(times, 2, name); }
});

test('what they hold stays over the floor and near them, and no joint jerks', () => {
  for (const { name, c } of casts(plans[1])) for (let i = 0; i < c.many; i++) { const a = new Float32Array(PARTS.many), b = a.slice(); let on = false, was: number[] | null = null; for (let t = 0; t < c.round; t += 0.02) { c.draw(a, 0, i, t, t); if (on) for (const k of [PARTS.lean, PARTS.bend, PARTS.legL, PARTS.legL + 2, PARTS.legR, PARTS.legR + 2, PARTS.armL, PARTS.armL + 3, PARTS.armR, PARTS.armR + 3]) assert.ok(Math.abs(a[k] - b[k]) < 0.62, `${name}: person ${i}, ${c.now(i, t).act ?? 'walks'} at ${t.toFixed(2)} s: part ${k} moves ${(a[k] - b[k]).toFixed(2)} rad in 0.02 s`); b.set(a); on = true;
      const q = c.prop(i, t); if (q) { const { x, z } = c.now(i, t).m, long = q.kind === 'broom' ? 1.35 : 0, end = q.at.map((v, j) => v + long * q.to[j]); assert.ok(q.at[1] > -0.01 && end[1] > -0.02, `${name}: ${q.kind} in the floor at ${t.toFixed(2)} s`); assert.ok(Math.min(Math.hypot(q.at[0] - x, q.at[2] - z), Math.hypot(end[0] - x, end[2] - z)) < 1.1, `${name}: ${q.kind} far away at ${t.toFixed(2)} s`); if (was && q.kind === 'broom') assert.ok(Math.hypot(...q.at.map((v, j) => v - was![j])) < 0.26, `${name}: the broom jumps at ${t.toFixed(2)} s`); was = q.at; } else was = null; } }
});
