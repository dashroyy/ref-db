// Smoke round the things of the range (src/lib/game/around.ts), and the fire of a burst (src/lib/game/fireball.ts).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { drift, reachOf, solidsOf, windAt, type Drifter } from '../src/lib/game/around.ts';
import { ballOf, cooled, HOT, lumpsOf, rolled, shineOf } from '../src/lib/game/fireball.ts';
import { siteFor } from '../src/lib/game/site.ts';

const far = [[21.6, -7.6, 1.15, 0.55, 1.45]] as const, solids = solidsOf(siteFor(200, 1.3), 1.3, far), at = (x: number, y: number, z: number, vx: number, vy: number, vz: number, r = 0.6): Drifter => ({ x, y, z, vx, vy, vz, r });
const inside = (p: Drifter) => solids.some(({ b }) => p.x > b[0] && p.x < b[1] && p.y > b[2] && p.y < b[3] && p.z > b[4] && p.z < b[5]);
const run = (p: Drifter, s: number, each: (p: Drifter) => void = () => {}, dt = 1 / 60) => { for (let i = 0; i < s / dt; i++) { drift(p, dt, solids); each(p); } return p; };

test('smoke under the roof does not rise through it: it runs along below and leaves at an edge', () => {
  for (const [vx, vz] of [[1.5, 0], [0.3, 1.2], [-0.4, 0.9]]) { const p = at(-3, 1.5, 0.3, vx, 2, vz); let through = false; run(p, 6, (q) => { const under = q.x > -7.9 && q.x < 0.32 && Math.abs(q.z) < 3.55; through ||= under && q.y > 3.4; q.vy += (1.5 - q.vy) * 0.02; }); assert.ok(!through, `${vx} ${vz}`); }
});
test('nothing is ever inside a wall, however fast it comes and however long the step', () => {
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 400; i++) { const p = at(-12 + 46 * r(), 4 * r(), -10 + 20 * r(), 60 * (r() - 0.5), 20 * (r() - 0.5), 60 * (r() - 0.5), 0.2 + 2 * r()); if (inside(p)) continue; run(p, 1, (q) => { if (q.y < 0) { q.y = 0; q.vy = Math.abs(q.vy) * 0.1; } assert.ok(!inside(q), JSON.stringify(q)); }, i % 2 ? 1 / 60 : 1 / 12); }
});
test('smoke that blows against the white block goes round it or over it, and does not stop there', () => {
  for (const z of [-7.9, -7.6, -7.2]) { const p = at(16, 0.7, z, 3, 0, 0, 0.8); run(p, 5, (q) => { q.vx += (3 - q.vx) * 0.02; }); assert.ok(p.x > 23, `z ${z}: ${p.x}`); assert.ok(Math.abs(p.z + 7.6) > 0.55 || p.y > 1.45, 'past an edge of it'); }
});
test('a parcel far from everything goes straight on', () => { const p = run(at(8, 2.5, 3, 4, 0.5, 0.2), 1); assert.ok(Math.abs(p.x - 12) < 1e-6 && Math.abs(p.y - 3) < 1e-6 && Math.abs(p.z - 3.2) < 1e-6); });
test('a roof cuts off the smoke of a parcel beside it, on its own side', () => {
  const under = [...reachOf({ x: -3, y: 2.4, z: 0 }, 1.5, 1.5, solids)], over = [...reachOf({ x: -3, y: 3.6, z: 0 }, 1.5, 1.5, solids)], free = [...reachOf({ x: 6, y: 2.4, z: 0 }, 1.5, 1.5, solids)];
  assert.ok(under[3] < 3.1 && under[2] === 2.4 - 1.5); assert.ok(over[2] > 2.8 && over[3] === 5.1); assert.deepEqual(free, [4.5, 7.5, 0.8999999999999999, 3.9, -1.5, 1.5]);
});
test('the wind is slower at the ground', () => { assert.ok(windAt(0.1) < 0.6); assert.ok(Math.abs(windAt(3) - 1) < 1e-9); assert.ok(windAt(9) > 1.2); });

test('the gas of a burst cools as a body that radiates: fast at first, then ever more slowly, and its light goes much faster', () => {
  const { time } = ballOf(200); assert.ok(Math.abs(cooled(HOT, time, time) - 1500) < 15); const a = cooled(HOT, 0.1, time), b = cooled(a, 0.1, time), c = cooled(HOT, 0.2, time); assert.ok(HOT - a > a - b); assert.ok(Math.abs(b - c) < 1e-6, 'the same in two steps');
  assert.equal(shineOf(HOT), 1); assert.ok(shineOf(1500) < 0.01); assert.ok(ballOf(1000).R > 3.5 * ballOf(200).R && ballOf(1000).time > 1.7 * time);
});
test('the ring lifts what is in its middle, lets it sink outside, and neither makes nor swallows air', () => {
  const g = { x: 0, y: 3, z: 0, R: 1.5, spin: 6 }; assert.ok(rolled(g, 0.1, 3, 0)[1] > 1); assert.ok(rolled(g, 3, 3, 0)[1] < -0.3); assert.ok(rolled(g, 1.5, 4, 0)[0] > 0 && rolled(g, 1.5, 2, 0)[0] < 0); for (const v of rolled(g, 40, 3, 0)) assert.ok(Math.abs(v) < 1e-6, 'nothing far away');
});
test('a burst throws up fire, soot and dust in numbers that go into the box of the smoke, whatever the motor', () => {
  let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (const D of [40, 200, 1000]) for (const open of [false, true]) { const l = lumpsOf(r, 0, 1.25, D * 0.005, D, open), R = ballOf(D, open).R; assert.ok(l.length < 200); for (const p of l) for (const [k, v] of Object.entries(p)) assert.ok(v === undefined || Number.isFinite(v), k); assert.ok(l.some((p) => p.T) && l.some((p) => p.soot === 0.5) && l.every((p) => Math.hypot(p.vx, p.vy, p.vz) < 30 * R + 20)); }
});
