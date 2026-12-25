// The camera of the range and the flame in it (src/lib/game/seen.ts): by day the flame is white and very bright, and at night it is as it was.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { glow } from '../src/lib/game/radiate.ts';
import { CAUGHT_GLSL, SEEN, air, caught, flameLight, flameOnScreen } from '../src/lib/game/seen.ts';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'), at = (hour: number, K: number, clean = 0) => flameOnScreen(hour, K, clean).map((v) => Math.round(255 * v));

test('by day the middle of the flame is white, and its rim is yellow', () => {
  for (const K of [2400, 2600, 2900, 3200]) { const c = at(2, K); assert.ok(Math.min(...c) >= 247 && Math.max(...c) - Math.min(...c) <= 8, `${K} K is ${c}`); }
  for (const K of [2700, 3000]) { const c = at(2, K, 1); assert.ok(Math.min(...c) >= 235, `a clean flame at ${K} K is ${c}`); } // the cells of a clean one still show
  const [r, g, b] = at(2, 1800); assert.ok(r > 240 && r - b > 100 && g < r, `the rim is ${[r, g, b]}`); assert.ok(Math.max(...at(2, 1300)) < 60, 'and past it there is nothing');
  let was = -1; for (let K = 1200; K <= 3200; K += 20) { const c = at(2, K), sum = c[0] + c[1] + c[2]; assert.ok(sum >= was, `${K} K`); was = sum; }
});
test('at night and at dusk the flame is as it was before the daylight was set anew', () => {
  const want = { 0: [[1800, [162, 76, 14]], [2300, [247, 234, 192]], [2700, [251, 249, 240]]], 1: [[1800, [179, 94, 20]], [2300, [246, 235, 202]], [2700, [250, 247, 240]]] } as Record<number, [number, number[]][]>;
  for (const [hour, all] of Object.entries(want)) for (const [K, c] of all) assert.deepEqual(at(+hour, K), c, `hour ${hour}, ${K} K`);
  for (const h of [0, 1]) { assert.equal(flameLight(h, 1).gain, SEEN[h].gain); assert.equal(SEEN[h].long, 1); assert.ok(Math.abs(SEEN[h].warm - 0.18 * SEEN[h].gain) < 1e-12); /* 0.05 until the smoke that leaves the flame was lit by it as strongly as smoke beside it: it looked like a gap */ assert.ok(Math.abs(air(h) - 1) < 1e-12); }
});
test('with reduced motion the folds are fainter, and more light is never darker', () => {
  for (const h of [0, 1, 2]) for (const clean of [0, 1]) assert.ok(flameLight(h, clean, true).keep === 0.5 * flameLight(h, clean).keep);
  for (const keep of [0, 0.45, 0.7, 1]) { let was = 0; for (let L = 0.01; L < 1e4; L *= 1.4) { const [v] = caught([L], keep); assert.ok(v > was - 1e-9); was = v; } }
});
test('the shader of the flame has the same numbers', () => {
  const plume = read('src/game/plume.ts'); assert.match(CAUGHT_GLSL, /mix\(14\.000 \* \(1\.0 - exp\(-L \/ 14\.000\)\), 0\.960 \* log\(1\.0 \+ L \/ 1\.250\), keep\)/); assert.ok(plume.includes('${CAUGHT_GLSL}') && plume.includes('gl_FragColor = caught(L, T, uKeep); gl_FragColor.rgb *= uAir;')); assert.ok(read('src/game/range.ts').includes('flameLight(hour, U.uClean.value, calm)'));
});
test('smoke that the flame lights is never brighter than the flame', () => {
  const veil = read('src/game/veil.ts'), cap = Number(/const CAP = ([\d.]+);/.exec(veil)?.[1]), warm = [1, 0.52, 0.22]; assert.ok(cap > 0.5, 'there is a limit'); assert.ok(veil.includes('/ (1.0 + uGlow * ${(GLOW / CAP).toFixed(2)} * (direct + spread))'), 'and the shader keeps it');
  for (const h of [0, 1]) { const { gain, keep } = flameLight(h, 0), flame = caught(glow(2300).map((v) => v * gain), keep); flame.forEach((v, i) => assert.ok(cap * warm[i] < v, `hour ${h}, colour ${i}: ${(cap * warm[i]).toFixed(2)} against ${v.toFixed(2)}`)); assert.ok(SEEN[h].warm < glow(2300)[0] * gain, 'nor is the smoke at its tip'); }
});
