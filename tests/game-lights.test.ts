// The flame as a light on the wood (src/lib/game/flamelamp.ts, crownStrip in src/game/wood.ts), smoke that glows by its own heat (scatter.ts), and the rain (src/game/rain.ts), without a graphics card.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as THREE from 'three';
import { airUniforms } from '../src/game/air.ts';
import { makeRain, MANY } from '../src/game/rain.ts';
import { crownStrip } from '../src/game/wood.ts';
import { hueOf, wander } from '../src/lib/game/flamelamp.ts';
import { makeSpread } from '../src/lib/game/scatter.ts';
import { ROOF } from '../src/lib/game/site.ts';

test('the light of the usual flame keeps its colour, a hotter one is less orange, a tint of the propellant shows', () => {
  assert.deepEqual(hueOf(2500).map((v) => +v.toFixed(9)), [1, 1, 1]); const hot = hueOf(2800), cool = hueOf(2200); assert.ok(hot[1] > 1 && hot[2] > hot[1]); assert.ok(cool[1] < 1 && cool[2] < cool[1]);
  const green = hueOf(2500, [0.8, 1, 0.5]); assert.ok(Math.abs(green[0] - 1) < 1e-9 && green[1] > 1.2 && green[2] < 0.7);
});
test('the middle of the light stays in the flame while it wanders, and it does wander', () => {
  let lo = 9, hi = -9, sum = 0; for (let t = 0; t < 60; t += 0.01) { const [a, u, s] = wander(t); lo = Math.min(lo, a); hi = Math.max(hi, a); sum += a / 6000; assert.ok(a > 0 && a < 1 && Math.abs(u) < 0.1 && Math.abs(s) < 0.34); } assert.ok(hi - lo > 0.4); assert.ok(Math.abs(sum - 0.48) < 0.05);
});
test('a crown throws its shadow in its own direction, a trunk a thin one, and beside them the light goes on', () => {
  const W = 2048, H = 64, at = (d: Uint8Array, a: number, up: number) => d[Math.floor((up / 0.36) * H) * W + Math.floor((((a / (2 * Math.PI)) % 1) + 1) % 1 * W)], tree = (a: number) => [4 + 60 * Math.cos(a), 6, 60 * Math.sin(a), 2.2], one = crownStrip([tree(1)], [[4 + 60 * Math.cos(2), 60 * Math.sin(2), 10, 0.2]]);
  assert.ok(at(one, 1, 4.5 / 60) < 60, 'behind the crown'); assert.equal(at(one, 1.1, 4.5 / 60), 255, 'beside it'); assert.equal(at(one, 1, 0.3), 255, 'over it'); assert.ok(at(one, 2, 0.02) < 100, 'behind the trunk'); assert.equal(at(one, 2.02, 0.02), 255);
  const seam = crownStrip([tree(0)], []); assert.ok(at(seam, 0.001, 4.5 / 60) < 60 && at(seam, -0.001, 4.5 / 60) < 60, 'where the strip closes there is no gap');
});
test('smoke that burns gives off as much light as it is given, and none of it is counted as light straight from a flame', () => {
  const n = 12, q = makeSpread(n, n, n), at = (k: number) => Float32Array.from({ length: n }, (_, i) => (i + 0.5) * k); q.grid({ nx: n, ny: n, nz: n, X: at(0.5), Y: at(0.5), Z: at(0.5) }); const own = new Float32Array(n ** 3); q.ext.fill(0.8); q.soak.fill(0.1); own[6 + n * (4 + n * 6)] = 5; own[3 + n * (3 + n * 5)] = 7.566;
  q.burn(own); q.join(); for (let i = 0; i < 400; i++) q.sweep(); const { put, eaten, gone } = q.balance(); assert.ok(Math.abs(put - 12.566) < 1e-3, `${put}`); assert.ok(Math.abs(eaten + gone - put) < 0.01 * put, `${eaten} + ${gone}`); assert.ok(Math.exp(-q.depth[0]) < 1e-12);
});
test('low quality gets the fewest drops and no splashes, and nothing is drawn while it is dry', () => {
  for (let i = 1; i < 4; i++) assert.ok(MANY[i][0] > MANY[i - 1][0] && MANY[i][1] > MANY[i - 1][1]); assert.equal(MANY[0][1], 0); const r = makeRain(airUniforms()); r.quality(0); assert.equal(r.on, false); r.set(true, [1, 1, 1], new THREE.Vector3(2, 0, -1)); assert.equal(r.on, true);
  const [drops, splash] = r.group.children as THREE.Mesh[]; assert.equal((drops.geometry as THREE.InstancedBufferGeometry).instanceCount, MANY[0][0]); assert.equal(splash.visible, false); r.roof(ROOF); assert.equal(r.u.uRoof.value.x, ROOF.x0); r.set(false, [0, 0, 0], new THREE.Vector3()); assert.equal(r.on, false);
});
test('rain changes nothing of what a motor does: only the air gets damp, and that goes to the smoke', () => {
  const page = readFileSync(new URL('../src/game/looktest.ts', import.meta.url), 'utf8'), uses = page.split('\n').filter((l) => l.includes("'w-sky'")); assert.equal(uses.length, 2, 'the light of the range, and the switch itself'); assert.ok(uses.every((l) => !/fire\(|solve\(|options/.test(l)));
});
