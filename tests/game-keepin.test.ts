import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GROUND, UNDER, aimIn, hidden, keepIn, type At } from '../src/lib/game/keepin.ts';
import { ROOF, siteFor } from '../src/lib/game/site.ts';

const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
/** Motors from the smallest to the largest, with the middle of each as what the camera looks at. */
const places = ([[60, 0.4], [200, 1.1], [400, 3], [700, 5], [1000, 8]] as const).map(([D, long]) => { const s = siteFor(D, long); return { s, aim: [s.mid, s.axis, 0] as At }; });
const from = (t: At, far: number, side: number, up: number): At => [t[0] + far * Math.cos(up) * Math.sin(side), t[1] + far * Math.sin(up), t[2] + far * Math.cos(up) * Math.cos(side)];

test('at every distance, from every side and at every height the camera stays over the ground, and the roof never hides the motor', () => {
  for (const { s, aim } of places) for (const far of [0.45, 0.8, 1.5, 2.5, 4, 6, 9, 17, 30, 60]) for (let side = -Math.PI; side < Math.PI; side += 0.26) for (let up = -1.5; up <= 1.5; up += 0.1) {
    const p = from(aim, far, side, up), q = keepIn(p, aim, s.roof); if (!q) { assert.ok(!hidden(p, aim, s.roof)); continue; }
    assert.ok(!hidden(q, aim, s.roof) && q[1] >= GROUND - 1e-6, `${far} m, ${side.toFixed(2)}, ${up.toFixed(1)}`); assert.ok(Math.abs(Math.hypot(...q.map((v, i) => v - aim[i])) - far) < 1e-6, 'at the same distance'); assert.equal(keepIn(q, aim, s.roof), null, 'and there it rests');
  }
});
test('the far views look down the range, and the roof does not hide the motor there either', () => {
  for (const { s, aim: motor } of places) for (const aim of [[1.6, s.axis + 0.2, 0], [6, 3.4, 0], [s.mid + 1, s.axis, 0]] as At[]) for (const far of [2, 5.6, 9, 18, 40]) for (let side = -Math.PI; side < Math.PI; side += 0.4) for (let up = -0.2; up <= 1.5; up += 0.15) {
    const p = from(aim, far, side, up), q = keepIn(p, aim, s.roof, motor) ?? p; assert.ok(!hidden(q, motor, s.roof) && !hidden(q, aim, s.roof), `${far} m, ${side.toFixed(1)}, ${up.toFixed(2)}`);
  }
});
test('one long swipe down on the picture ends under the roof, and the way back is free at once', () => {
  const { aim } = places[1]; let p = from(aim, 2.6, 0.1, 0.05), top = 0; for (let i = 0; i < 60; i++) { const up = Math.asin((p[1] - aim[1]) / 2.6) + 0.03; p = from(aim, 2.6, 0.1, Math.min(1.5, up)); p = keepIn(p, aim, ROOF) ?? p; top = Math.max(top, p[1]); }
  assert.ok(top > 2 && top < ROOF.high - UNDER, `${top.toFixed(2)} m`); const less = from(aim, 2.6, 0.1, Math.asin((p[1] - aim[1]) / 2.6) - 0.05); assert.equal(keepIn(less, aim, ROOF), null);
});
test('the usual views are left as they are, and what the camera looks at stays at the range', () => {
  const { s, aim } = places[1]; for (const [far, side, up] of [[2.4, 0, 0.1], [2.4, 0.7, 0.05], [5.6, -0.35, 0.02], [18, -0.5, 0.03]]) assert.equal(keepIn(from(aim, far, side, up), aim, s.roof), null, `${far}`);
  assert.equal(aimIn(aim, s.roof), null); assert.equal(aimIn([4, 1.7, 0], s.roof), null); const low = aimIn([0, -3, 0], s.roof)!; assert.ok(low[1] > 0); const high = aimIn([-3, 6, 0], s.roof)!; assert.ok(high[1] < ROOF.high - UNDER); assert.ok(aimIn([90, 1, 50], s.roof)![0] <= 25);
});
test('it is wired: only what the hand turns is kept in, at the range, with each picture and with each move', () => {
  const look = src('game/looktest.ts'), eye = src('game/camera.ts'); assert.match(look, /keep: \(at, aim\) => \{ if \(mode !== 'range'\) return false;/); assert.match(look, /ctl\.update\(\); eye\.keep\(\);/); assert.match(eye, /if \(at >= 1 && on\.keep\?\.\(cam\.position, ctl\.target\)\)/); assert.match(look, /if \(doubleTap\(tapped, q\)\) \{ tapped = null; borrowed = false; aimAt\('range\.auto'\); \}/);
});
