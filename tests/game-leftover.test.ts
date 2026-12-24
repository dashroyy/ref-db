import assert from 'node:assert/strict';
import { test } from 'node:test';
import { baked, drift, stained, washAt, type Loose } from '../src/lib/game/leftover.ts';

test('soot grows with the seconds and with the smoke, adds up over firings, and never passes the whole', () => {
  assert.equal(stained(0, 0, 1), 0); assert.ok(stained(0, 4, 1) > stained(0, 2, 1) && stained(0, 4, 1) > stained(0, 4, 0.2) && stained(0, 4, 0) > 0);
  assert.ok(Math.abs(stained(stained(0, 3, 0.7), 5, 0.7) - stained(0, 8, 0.7)) < 1e-12); assert.ok(stained(0.5, 1e4, 1) <= 1); assert.ok(baked(0.2, 3, 1) > 0.2 && baked(0, 1e4, 1) <= 1);
});
test('the wind of the jet lies behind the nozzle, in the middle, and is gone when the motor is out', () => {
  assert.equal(washAt(-1, 0, 1, 1, 1.25), 0); assert.equal(washAt(5, 0, 1, 0, 1.25), 0); assert.ok(washAt(9, 0, 1, 1, 1.25) > 10); assert.ok(washAt(9, 5, 1, 1, 1.25) < 1); assert.ok(washAt(1, 0, 1, 1, 1.25) < 0.1);
});
test('a leaf in the jet flies off and comes to rest elsewhere; one beside it stays', () => {
  const leaf = (x: number, z: number): Loose => ({ x, y: 0.008, z, vx: 0, vy: 0, vz: 0, turn: 0, spin: 0, lies: true }), a = leaf(7, 0.2), b = leaf(7, 6);
  for (let i = 0; i < 180; i++) for (const p of [a, b]) drift(p, 1 / 60, washAt(p.x, p.z, 1, 1, 1.25), 0, (i * 0.618) % 1);
  for (let i = 0; i < 900; i++) drift(a, 1 / 60, 0, 0, (i * 0.618) % 1);
  assert.ok(a.x > 12 && a.lies && a.y < 0.01, `${a.x} ${a.y} ${a.lies}`); assert.deepEqual(b, leaf(7, 6));
});
