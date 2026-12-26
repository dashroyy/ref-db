// The people in the machine hall: they keep to the free floor and apart from each other, most of what they do is work, one act at a time, and nobody stands before the machine that is looked at.
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { makeFolk } from '../src/game/hall/folk.ts';
import { makeIsles } from '../src/game/hall/isles.ts';
import { makeNotice } from '../src/game/notice.ts';
import { CUT, HIGH_UP, LOW_ONES, crowd, isles, lane, marks, middle, shows, type HallDeal } from '../src/lib/game/hallcrew.ts';
import { HALL, hallFor, type StationKey } from '../src/lib/game/hallplan.ts';
import { KEPT, diceOf, makeDealer } from '../src/lib/game/deal.ts';
import { JOINT, PARTS } from '../src/lib/game/gait.ts';
import { CHORES, SKITS } from '../src/lib/game/skits.ts';
import { makeTroupe, someone, type Troupe } from '../src/lib/game/stage.ts';
import { inside } from '../src/lib/game/ways.ts';

const SIZES = [[0.4, 0.06], [1.35, 0.2], [3.6, 1], [9.5, 1]] as const, KEYS: StationKey[] = ['weld', 'flow', 'bar', 'wound', 'bench', 'pt', 'rt', 'ut', 'proof', 'store'], plans = SIZES.map(([l, d]) => ({ name: `${l} m × ${d} m`, plan: hallFor(l, d) })), one = plans[1].plan;
const of = (seed: number, n = 13, o: Partial<HallDeal> = {}): HallDeal => ({ seed, n, dealer: makeDealer(), acts: true, ...o }), silly = (q: Troupe, t: number) => q.plays.filter((p) => !p.work && t >= p.a && t < p.b).length;
const all = (p: typeof plans[number], seeds: number, o: Partial<HallDeal> = {}): { name: string; q: Troupe; key?: StationKey }[] => [...Array.from({ length: seeds }, (_, s) => ({ name: `${p.name}, the middle, deal ${s}`, q: crowd(p.plan, of(s, 14 - 3 * (s % 4), o), s % 2 ? 'flow' : undefined) })), ...KEYS.map((key, s) => ({ name: `${p.name}, behind ${key}`, key, q: lane(p.plan, key, of(s, 13, o))! }))];
/** Where the camera of each station stands in the picture, for motors of 200 mm and of 1 m, and on a phone: station, the view from near (or the closest one), x, z. */
const CAMERAS: readonly (readonly [plan: number, rows: readonly (readonly [StationKey, boolean, number, number])[]])[] = [
  // 0.2 m
  [1, [['weld', true, -10.77, -1.75], ['weld', false, -14.29, -4.25], ['flow', true, -1.72, -2.41], ['flow', false, -3.49, -3.78], ['bar', true, 6.82, -2.52], ['bar', false, 5.57, -4.04], ['wound', true, 14.90, -2.64], ['wound', false, 14.05, -3.80], ['bench', true, -16.45, 4.68], ['bench', false, -15.43, 6.11], ['pt', true, -9.44, 2.89], ['pt', false, -8.12, 6.32], ['rt', true, -2.72, 1.80], ['rt', false, -0.78, 5.98], ['ut', true, 5.10, 4.11], ['ut', false, 7.74, 6.54], ['proof', true, 13.02, 3.70], ['proof', false, 14.15, 5.76], ['store', true, -16.95, -1.25], ['store', false, -16.95, -1.25]]],
  // 1 m
  [2, [['weld', true, -13.45, -0.05], ['weld', false, -20.13, -3.20], ['flow', true, 0.96, 1.14], ['flow', false, -3.13, -1.70], ['bar', true, 11.29, 0.58], ['bar', false, 9.02, -2.28], ['wound', true, 20.02, -0.36], ['wound', false, 19.78, -1.62], ['bench', true, -22.34, 3.54], ['bench', false, -20.38, 5.57], ['pt', true, -12.68, 1.27], ['pt', false, -11.42, 4.65], ['rt', true, -3.05, 1.00], ['rt', false, -2.07, 3.90], ['ut', true, 6.15, 2.20], ['ut', false, 10.33, 5.53], ['proof', true, 16.51, 1.58], ['proof', false, 16.85, 3.42], ['store', true, -22.68, -1.56], ['store', false, -22.68, -1.56]]],
  // 0.2 m on a phone
  [1, [['weld', true, -11.03, -1.76], ['weld', false, -14.29, -4.25], ['flow', true, -1.40, -1.60], ['flow', false, -3.49, -3.78], ['bar', true, 8.02, -0.05], ['bar', false, 5.57, -4.04], ['wound', true, 15.51, -0.46], ['wound', false, 14.05, -3.80], ['bench', true, -16.70, 3.67], ['bench', false, -15.43, 6.11], ['pt', true, -9.94, 0.61], ['pt', false, -8.12, 6.32], ['rt', true, -3.52, -1.23], ['rt', false, -0.78, 5.98], ['ut', true, 4.71, 3.30], ['ut', false, 7.74, 6.54], ['proof', true, 12.03, 1.30], ['proof', false, 14.15, 5.76], ['store', true, -15.76, -1.64], ['store', false, -15.76, -1.64]]],
];

test('everybody keeps to the free floor: the middle, away from the things that stand there, and the lanes along the walls, never the X-ray room', () => {
  for (const p of plans) for (const { name, q, key } of all(p, 4)) { const things = middle(p.plan).rects; for (let i = 0; i < q.n; i++) for (let t = 0; t < 120; t += 0.25) { const { x, z } = q.now(i, t).m, say = `${name}: person ${i} at ${t} s stands at ${x.toFixed(2)}, ${z.toFixed(2)}`; assert.ok(x > p.plan.x0 + 0.5 && x < p.plan.x1 - 0.5, say);
    if (key) assert.ok((z > HALL.z0 + 0.3 && z < HALL.back - 2.75) || (z < HALL.z1 - 0.3 && z > HALL.front + 2.2) || (key === 'store' && x < p.plan.x0 + 4 && z > 1 && z < 6), say); else { assert.ok(z > -2.4 && z < 4.6 && x > p.plan.x0 + 3.2, say); assert.ok(!things.some((r) => inside([x, z], r, 0.12)), `${say}, in something`); } } }
});

test('nobody jumps, two of them never come within half a metre, and the same deal is the same again', () => {
  for (const p of plans) for (const { name, q } of all(p, 4)) for (let i = 0; i < q.n; i++) { let was = q.now(i, 0).m; for (let t = 0; t < 120; t += 0.1) { const m = q.now(i, t).m; assert.ok(Math.hypot(m.x - was.x, m.z - was.z) < 0.5, `${name}: person ${i} jumps at ${t.toFixed(1)} s`); was = m; for (let j = 0; j < i; j++) { const o = q.now(j, t).m, far = Math.hypot(o.x - m.x, o.z - m.z), together = q.playing(i, t)?.who.includes(j); assert.ok(far > (together ? 0.3 : 0.5), `${name}: ${i} and ${j} are ${far.toFixed(2)} m apart at ${t.toFixed(1)} s`); } } }
  const a = crowd(one, of(7)), b = crowd(one, of(7)); a.now(0, 90); for (let i = 0; i < 13; i++) assert.deepEqual(a.now(i, 90), b.now(i, 90)); assert.notDeepEqual(crowd(one, of(8)).now(0, 20).m, a.now(0, 20).m);
});

test('at first sight it is a workshop: only work in the first seconds, one act at a time, and most of the time none', () => {
  let time = 0, played = 0, busy = 0, there = 0; const seen = new Set<string>();
  for (const p of plans) for (const { name, q, key } of all(p, 6)) { if (key && LOW_ONES.has(key)) { q.now(0, 200); assert.equal(q.plays.length, 0, `${name}: only who crouches can be seen with the head`); for (let t = 0; t < 60; t++) assert.equal(q.now(0, t).act, 'crouch', name); continue; } for (let t = 0; t < 200; t += 0.5) { q.now(0, t); const n = silly(q, t); assert.ok(!n || t > 2, `${name}: an act at ${t} s`); assert.ok(n < 2, `${name}: ${n} acts at ${t} s`); time++; if (n) played++; for (let i = 0; i < q.n; i++) { there++; const y = q.playing(i, t); if (!y || y.work) busy++; } } for (const y of q.plays) if (!y.work) seen.add(y.id); }
  assert.ok(played < 0.45 * time, `an act runs ${((100 * played) / time).toFixed(0)} % of the time`); assert.ok(busy > 0.9 * there, `${((100 * busy) / there).toFixed(0)} % of them are at work`); assert.ok(seen.size > 30, `${seen.size} different acts`);
});

test('while the plan is played, or for somebody who asked for less movement, they only work, and an act is none that the picture would cut off', () => {
  for (const p of plans) { for (const { name, q } of all(p, 4, { acts: false })) { q.now(0, 200); assert.ok(q.plays.every((y) => y.work), `${name}: an act while the plan is played`); } for (const { q } of all(p, 3, { acts: false, calm: true })) { q.now(0, 30); assert.equal(q.plays.length, 0); } }
  for (const key of CUT) for (let s = 0; s < 12; s++) { const q = lane(one, key, of(s))!; q.now(0, 300); assert.ok(q.plays.every((y) => !HIGH_UP.includes(y.id)), `${key}: something is held up where the picture ends`); } for (const key of ['gate', 'hall'] as const) assert.equal(lane(one, key, of(1)), null);
  // work with something in the hands is among it: a trolley, a tube between two, a broom, a round with the clipboard
  const work = new Set<string>(); for (let s = 0; s < 12; s++) { const q = crowd(one, of(s, 13, { acts: false })); q.now(0, 200); for (const y of q.plays) work.add(y.id); } for (const id of ['cart', 'carry', 'sweeping', 'rounds', 'talk', 'brief']) assert.ok(work.has(id), `nobody plays ${id}`);
});

test('the middle is not empty: people at the table, at the pallets and under the crane, most of them where the picture of the whole hall has them, and the things there are out of the way', () => {
  for (const { plan, name } of plans) { const near = new Map<string, number>(); let n = 0, mid = 0; for (let s = 0; s < 8; s++) { const q = crowd(plan, of(s)); for (let t = 0; t < 120; t += 2) for (let i = 0; i < q.n; i++) { const { x, z } = q.now(i, t).m; n++; if (x < 11 * (plan.bay / 9)) mid++; for (const e of isles(plan)) if (Math.abs(x - e.x) < e.w + 1 && Math.abs(z - e.z) < e.d + (e.key === 'load' ? 1.6 : 0.9)) near.set(e.key, (near.get(e.key) ?? 0) + 1); } } assert.ok(mid > 0.95 * n, name); for (const k of ['table', 'goods', 'load']) assert.ok((near.get(k) ?? 0) > 0.06 * n, `${name}: ${(((near.get(k) ?? 0) / n) * 100).toFixed(1)} % of them at the ${k}`);
    for (const e of isles(plan)) { assert.ok(e.x - e.w > plan.x0 + 4 && e.x + e.w < plan.x1 - 6 && e.z - e.d > -1.9 && e.z + e.d < 3.5, `${name}: the ${e.key} stands in the way`); for (const s of plan.spots) assert.ok(Math.abs(e.z - s.z) > e.d + 1.9 || Math.abs(e.x - s.x) > e.w + 3.6, `${name}: the ${e.key} is at the ${s.key}`); } assert.ok(marks(plan).length + 10 <= 12, 'the floor has room for twelve marks'); }
});

test('nobody stands before the machine that is looked at, in any view of any station, and nobody stands in the lens', () => {
  for (const [k, rows] of CAMERAS) { const { plan } = plans[k]; for (let s = 0; s < 5; s++) { const q = crowd(plan, of(s)); for (let t = 0; t < 90; t += 1.5) for (let i = 0; i < q.n; i++) { const { x, z } = q.now(i, t).m; for (const [key, near, cx, cz] of rows) { if (shows(plan, key, true, cx, cz, x, z) < 0.3) continue; const say = `${plan.bay} m, ${key} ${near ? 'near' : 'close'}: somebody at ${x.toFixed(1)}, ${z.toFixed(1)}`; assert.ok(Math.hypot(x - cx, z - cz) > 1, `${say} stands in the lens`); if (key === 'store') continue; const m = plan.spots.find((e) => e.key === key)!;
    for (let u = -0.3; u < 0.31; u += 0.1) { const dx = m.x + u * plan.bay - cx, dz = m.z - cz, L = Math.hypot(dx, dz), a = ((x - cx) * dx + (z - cz) * dz) / L, b = Math.abs((z - cz) * dx - (x - cx) * dz) / L; assert.ok(a < 0 || a > L || b > 0.3, `${say} covers it`); } } } } }
  assert.equal(shows(one, 'flow', false, 20, 3, 0, 0), 1); assert.equal(shows(one, 'flow', false, 20, 3, 20.3, 3), 0);
});

test('a long tube passes over the head of the helper twice, and both times the helper is down', () => {
  for (const { plan, name } of plans.slice(1, 3)) { let times = 0; for (let s = 0; s < 4; s++) { const q = makeTroupe(middle(plan), { ...of(s, 2), env: { hour: 2, wind: 0, rain: false, mood: '' }, skits: SKITS.filter((k) => k.id === 'ducks'), look: (d) => ({ ...someone(d), holds: undefined }), gap: [2, 4], first: [0, 1], most: 1 }); q.now(0, 60); const y = q.plays[0]; if (!y) continue; const o = new Float32Array(PARTS.many); let over = false; for (let t = y.a; t < y.b; t += 0.02) { const k = q.things(t).find((e) => e.kind === 'tube'); if (!k) continue; const h = q.now(y.who[1], t), dx = h.m.x - k.at[0], dz = h.m.z - k.at[2], u = dx * k.to[0] + dz * k.to[2], off = Math.hypot(dx - u * k.to[0], dz - u * k.to[2]), hit = Math.abs(u) < 1.5 && off < 0.12; if (hit) { q.draw(o, 0, y.who[1], t, t); const top = o[PARTS.size] * (JOINT.hip + o[PARTS.py] + (JOINT.neck - JOINT.hip + 0.27) * Math.cos(o[PARTS.lean] + 0.6 * o[PARTS.bend])); assert.ok(top < k.at[1] - 0.05, `${name}: the tube hits the helper at ${t.toFixed(2)} s, ${top.toFixed(2)} m high`); } if (hit && !over) times++; over = hit; } }
    assert.ok(times >= 4, `${name}: ${times} times`); }
});

test('what they hold stays over the floor and near them, no joint jerks, and whoever dances looks at the ceiling while the camera is near', () => {
  const held = ['broom', 'tube', 'trolley', 'sheet', 'glow']; for (const p of plans.slice(1, 3)) for (const { name, q } of all(p, 3)) for (let i = 0; i < q.n; i++) { const a = new Float32Array(PARTS.many), b = a.slice(); let on = false; for (let t = 0; t < 90; t += 0.02) { q.draw(a, 0, i, t, t); const most = 0.7 * Math.max(1, 1.75 / q.who(i, t).tall); if (on) for (const k of [PARTS.lean, PARTS.bend, PARTS.legL, PARTS.legL + 2, PARTS.legR, PARTS.legR + 2, PARTS.armL, PARTS.armL + 3, PARTS.armR, PARTS.armR + 3]) assert.ok(Math.abs(a[k] - b[k]) < most, `${name}: person ${i}, ${q.playing(i, t)?.id} ${q.now(i, t).act ?? 'walks'} at ${t.toFixed(2)} s: part ${k} moves ${(a[k] - b[k]).toFixed(2)} rad in 0.02 s`); b.set(a); on = true; }
    for (let t = 0; t < 90; t += 0.2) for (const k of q.things(t)) { assert.ok(k.at[1] > -0.03, `${name}: ${k.kind} in the floor at ${t.toFixed(2)} s`); const by = q.plays.filter((y) => t > y.a - 0.7 && t < y.b + 0.7 && y.things.some((e) => e.kind === k.kind)); assert.ok(by.length, name); if (held.includes(k.kind)) assert.ok(by.flatMap((y) => y.who).some((j) => Math.hypot(k.at[0] - q.now(j, t).m.x, k.at[2] - q.now(j, t).m.z) < 2.9), `${name}: ${k.kind} of ${by[0].id} is far away at ${t.toFixed(2)} s`); } }
  let danced = 0; for (let s = 0; s < 40 && danced < 3; s++) { const q = makeTroupe(middle(one), { ...of(s, 1), env: { hour: 2, wind: 0, rain: false, mood: '' }, skits: SKITS.filter((k) => k.id === 'dance'), look: (d) => ({ ...someone(d), holds: undefined }), gap: [2, 4], first: [0, 1], most: 1 }); q.now(0, 60); const y = q.plays[0]; if (!y) continue; let t = y.a; while (q.now(0, t).act !== 'dance' && t < y.b) t += 0.1; t += 2.5; danced++; const far = new Float32Array(PARTS.many), near = far.slice(), hand = (o: Float32Array) => o[PARTS.armL] + o[PARTS.armR] + o[PARTS.armL + 2] + o[PARTS.armR + 2]; q.draw(far, 0, 0, t, t, null, 0); q.draw(near, 0, 0, t, t, null, 1); assert.ok(hand(near) < 1.4 && hand(near) < hand(far) - 0.8, `the arms are down when the camera is near: ${hand(near).toFixed(1)}, else ${hand(far).toFixed(1)}`); } assert.ok(danced > 1);
});

// ---- the dealing ----
test('the dealing: nothing twice in a row, each by its weight, what came lately is held back, and the rare ones come', () => {
  const list = [...Array(20).keys()].map((i) => ({ id: `a${i}`, w: i < 10 ? 10 : i < 18 ? 4 : 0.5 })), dice = diceOf(5), d = makeDealer(), many = new Map<string, number>(); let was = '', soon = 0; const at = new Map<string, number>(); for (let k = 0; k < 20000; k++) { const q = d.pick(list, dice)!; assert.notEqual(q.id, was); was = q.id; many.set(q.id, (many.get(q.id) ?? 0) + 1); if (k - (at.get(q.id) ?? -99) < 4) soon++; at.set(q.id, k); }
  const share = (a: number, b: number) => list.slice(a, b).reduce((s, q) => s + (many.get(q.id) ?? 0), 0) / (b - a); assert.ok(share(0, 10) > 1.3 * share(10, 18) && share(10, 18) > 3 * share(18, 20) && share(18, 20) > 40, `${share(0, 10)}, ${share(10, 18)}, ${share(18, 20)}`); assert.ok(soon < 0.02 * 20000, `${soon} of 20000 came again within three`);
  assert.equal(makeDealer(['a0']).pick([list[0]], dice), null, 'none rather than the last one again'); assert.equal(makeDealer().pick([], dice), null);
});

test('the dealing remembers over visits: one short line of text, the latest first, whatever was in it', () => {
  let kept: readonly string[] = []; const dice = diceOf(9), first = makeDealer([], (l) => { kept = l; }); let last = ''; for (let k = 0; k < 60; k++) last = first.pick(SKITS, dice)!.id; assert.equal(kept.length, KEPT); assert.equal(kept[0], last); assert.equal(new Set(kept).size, KEPT); assert.ok(kept.join(' ').length < 260, `${kept.join(' ').length} letters`); for (let s = 0; s < 200; s++) assert.notEqual(makeDealer(kept).pick(SKITS, diceOf(s))!.id, last);
  assert.ok(makeDealer(['what', '', 'is', 'this']).pick(SKITS, dice)); const now = new Set(kept.slice(0, 6)); let again = 0; for (let s = 0; s < 500; s++) if (now.has(makeDealer(kept).pick(SKITS, diceOf(s))!.id)) again++; assert.ok(again < 25, `${again} of 500 visits begin with one of the last six`);
});

test('within a visit and from one visit to the next no act comes twice in a row', () => {
  let kept: readonly string[] = []; const order: string[] = []; for (let visit = 0; visit < 14; visit++) { const q = crowd(one, of(100 + visit, 13, { dealer: makeDealer(kept, (l) => { kept = l; }) })); q.now(0, 240); order.push(...q.plays.filter((y) => !y.work).sort((a, b) => a.a - b.a).map((y) => y.id)); } assert.ok(order.length > 40, `${order.length} acts`); for (let k = 1; k < order.length; k++) assert.notEqual(order[k], order[k - 1]); assert.ok(new Set(order).size > 28, `${new Set(order).size} different ones of ${order.length}`);
});

test('every act of the hall can be played there, starts with work or a look, and ends in a pause', () => {
  const ids = new Set<string>(); for (const s of SKITS) { assert.ok(!ids.has(s.id), s.id); ids.add(s.id); assert.ok(s.w > 0, s.id); } assert.ok(SKITS.length >= 48, `${SKITS.length} acts`);
  for (const s of SKITS.filter((k) => !k.when && k.at.split(' ').some((t) => ['aisle', 'long', 'run'].includes(t)))) { let ok = false; for (let seed = 0; seed < 8 && !ok; seed++) { const q = makeTroupe(middle(one), { ...of(seed, 4), env: { hour: 2, wind: 0, rain: false, mood: '' }, skits: [s], look: (d) => ({ ...someone(d), hat: 1, holds: undefined }), gap: [2, 4], first: [0, 1], most: 1 }); q.now(0, 60); ok = q.plays.some((y) => y.id === s.id); if (ok) { const y = q.plays.find((e) => e.id === s.id)!; assert.ok(y.b - y.a > 4 && y.b - y.a < 32, `${s.id} lasts ${(y.b - y.a).toFixed(0)} s`); const acts = new Set<string>(); for (let t = y.a; t < y.b; t += 0.1) for (const i of y.who) acts.add(q.now(i, t).act ?? 'go'); assert.ok(acts.size > 2, `${s.id}: ${[...acts]}`); } } assert.ok(ok || s.need?.includes('board'), `${s.id} finds no place in the hall`); }
});

// ---- in the picture ----
const stage = (o: { dealer?: ReturnType<typeof makeDealer> } = {}) => { const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0x8899aa, 0.02); const folk = makeFolk(scene, new THREE.Vector3(0.4, 0.8, 0.2)), M = Object.fromEntries(['metal', 'body', 'mark', 'glass', 'glow'].map((k) => [k, new THREE.MeshBasicMaterial()])) as unknown as Parameters<typeof makeIsles>[1], stands = makeIsles(one, M), cam = new THREE.PerspectiveCamera(34, 16 / 9, 0.1, 80); folk.stands = stands; if (o.dealer) folk.dealer = o.dealer; cam.position.set(20.6, 4.7, 2.9); cam.lookAt(0, 1.9, -0.7); cam.updateMatrixWorld(); folk.eye = cam; return { folk, stands, cam, step: (secs: number, dt = 0.05, wide = true, busy = false) => { let moved = 0; for (let t = 0; t < secs; t += dt) if (folk.step(dt, one, 'flow', wide, busy, cam.position, 1)) moved++; return moved; } }; };
test('the switch takes everything with it: the people, what they hold, the things that stand there for them, the marks on the floor and the cat', () => {
  const { folk, stands, step } = stage(); let cat = 0; folk.many = 0; step(1); assert.ok(!folk.group.visible && [...stands.values()].every((g) => !g.visible) && !folk.marks(one).length, 'off from the start');
  for (let luck = 1; luck < 60; luck++) { folk.luck = luck; folk.many = 13; folk.enter(); step(1.2, 0.1); if (folk.now.cat) cat++; assert.ok(folk.group.visible && folk.now.count > 5 && [...stands.values()].every((g) => g.visible) && folk.marks(one).length === 2); folk.many = 0; step(1.2, 0.1); const n = folk.now; assert.ok(!folk.group.visible && !n.count && !n.held && !n.cat && [...stands.values()].every((g) => !g.visible) && !folk.marks(one).length, `deal ${luck}: something is left`); }
  assert.ok(cat > 5 && cat < 22, `the cat is there on ${cat} of 59 visits`);
});

test('in the picture: more people where there is room for them, the shadows are drawn again only when a thing comes or goes, and nobody plays while the plan is played', () => {
  const told: string[] = [], { folk, step } = stage({ dealer: makeDealer([], (l) => { told.push(l[0]); }) }); folk.luck = 4; folk.many = 7; step(1); const few = folk.now.n!; folk.many = 14; step(1); assert.ok(folk.now.n! > few && folk.now.n! <= 14 && few >= 5 && few <= 7); assert.equal(step(10), 0, 'the shadows stay'); folk.enter(); told.length = 0; step(60, 0.1, true, true); assert.equal(told.length, 0, 'an act while the plan is played'); folk.enter(); step(90, 0.1); assert.ok(told.length > 0, 'and when it is over they play again');
  folk.quiet = true; folk.enter(); step(1); const a = JSON.stringify(folk.now); step(5); assert.equal(JSON.stringify(folk.now), a, 'they stand still for somebody who asked for less movement');
});

// DEALS=1000 for a long run, FROM: the first of them
const DEALS = +(process.env.DEALS ?? 3), FROM = +(process.env.FROM ?? 0);
test('any head count from none to more than there are now, at every station, with and without the plan: no error, and an act for two or three is not dealt when there are fewer', () => {
  const size = new Map([...SKITS, ...CHORES].map((k) => [k.id, k.n])), o = new Float32Array(PARTS.many), look = (what: string, q: Troupe | null) => { if (!q) return; for (let t = 0; t < 40; t += 1.3) { for (let i = 0; i < q.n; i++) if (q.draw(o, 0, i, t, t)) assert.ok(o.every(Number.isFinite), what); q.things(t); } for (const p of q.plays) assert.ok(p.who.length === size.get(p.id) && new Set(p.who).size === p.who.length && p.who.every((i) => i < q.n), `${what}: ${p.id} with ${p.who} of ${q.n}`); };
  for (let n = 0; n <= 9; n++) for (const [k, key] of KEYS.entries()) for (const acts of [true, false]) for (let s = FROM; s < FROM + DEALS; s++) { const { plan, name } = plans[s % plans.length], seed = 100 * s + 10 * n + k, what = `${n} people, ${name}, ${key}, deal ${seed}`; if (n) look(what, crowd(plan, of(seed, n, { acts }), s % 2 ? key : undefined)); look(`${what}, behind it`, lane(plan, key, of(seed, n, { acts }))); }
});

test('the page of the hall: the number of people, the station and the plan change at any moment, and it goes on', () => {
  for (let s = FROM; s < FROM + 4 * DEALS; s++) { const { folk, cam } = stage(), dice = diceOf(s); folk.luck = 90 * s; let many = s % 10, key = KEYS[s % KEYS.length], wide = dice() < 0.5, busy = false, plan = plans[s % plans.length].plan; for (let k = 0; k < 160; k++) { const d = dice(); if (d < 0.1) many = Math.floor(dice() * 10); else if (d < 0.2) key = KEYS[Math.floor(dice() * KEYS.length)]; else if (d < 0.25) wide = !wide; else if (d < 0.3) busy = !busy; else if (d < 0.32) folk.quiet = dice() < 0.4; else if (d < 0.34) folk.enter(); else if (d < 0.35) plan = plans[Math.floor(dice() * plans.length)].plan; folk.many = many; folk.step(0.3, plan, key, wide, busy, cam.position, 1); const now = folk.now; assert.ok((now.n ?? 0) <= Math.max(many, 0), `${now.n} of ${many}`); } folk.many = 0; for (let k = 0; k < 4; k++) folk.step(0.3, plan, key, wide, busy, cam.position, 1); assert.deepEqual([folk.now.count, folk.now.held, folk.group.visible], [0, 0, false]); }
});

test('a view of the workshop that is asked for before the workshop stands waits for it', () => {
  const page = readFileSync(new URL('../src/game/looktest.ts', import.meta.url), 'utf8'), aim = /const aimAt = \(name: string, time = 0\.5\) => \{([^\n]*)/.exec(page)![1], put = (made: boolean) => { const did: string[] = [], state = { wish: '' }; const run = new Function('name', 'time', 'hallView', 'marks', 'viewOf', 'did', 'state', `let wish = state.wish; try { ${/^[^;]*;[^}]*\}/.exec(aim)![0]} did.push('goes'); } finally { state.wish = wish; }`); run('hall.wide', 0, { hall: made ? {} : null }, () => did.push('marks'), null, did, state); return { did, wish: state.wish }; };
  assert.deepEqual(put(false), { did: ['marks'], wish: 'hall.wide' }, 'nothing is asked of a workshop that is not there'); assert.deepEqual(put(true), { did: ['goes'], wish: '' }); assert.match(page, /const w = wish; aimAt\(w \|\| `hall\.\$\{view\}`, time\)/, 'and the workshop takes it up');
});

test('somebody who is looked at for three seconds may wave, once in a deal, and never while they play', () => {
  const cam = new THREE.PerspectiveCamera(34, 16 / 9, 0.1, 80); let waves = 0, deals = 0; for (let s = 0; s < 60; s++) { const n = makeNotice(), q = crowd(one, of(s, 6, { acts: false })); n.eye = cam; n.again(); let t = 20; const m = q.now(0, t).m; if (q.playing(0, t) || q.now(0, t).act === null) continue; deals++; cam.position.set(m.x + 4, 1.6, m.z + 1); cam.lookAt(m.x, 1.4, m.z); cam.updateMatrixWorld(); const greet = q.greet, times: number[] = []; q.greet = (...a) => { const ok = greet(...a); if (ok) times.push(t); return ok; }; for (; t < 60; t += 0.05) n.step(0.05, q, t, diceOf(s)); assert.ok(times.length < 2, 'twice by the same deal'); if (times.length) { waves++; assert.ok(times[0] > 22.9, `after ${(times[0] - 20).toFixed(1)} s`); } }
  assert.ok(waves > 0.08 * deals && waves < 0.75 * deals, `${waves} of ${deals} look up`);
});
