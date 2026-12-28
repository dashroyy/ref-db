// The camera of the range and the flame in it (src/lib/game/seen.ts): by day the flame is white and very bright, and at night it is as it was.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { glow } from '../src/lib/game/radiate.ts';
import { CAUGHT_GLSL, SEATS, SEEN, air, caught, exposureAt, flameLight, flameOnScreen, held, seatLook } from '../src/lib/game/seen.ts';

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

test('each seat has its own camera: close to the nozzle it closes for the flame, far away it stays open, and elsewhere it is as it was', () => {
  for (const h of [0, 1, 2]) { const s = SEEN[h];
    for (const seat of ['', 'range.motor', 'range.stand', 'range.after', 'range.auto']) { // no camera of its own
      for (const [p, fl] of [[0, 0], [1, 0], [0.4, 0.7]]) assert.ok(Math.abs(exposureAt(h, seat, p, fl) - s.expo / (1 + s.adapt * (0.85 * p + 1.8 * fl))) < 1e-12, `${seat} hour ${h}`);
      const l = seatLook(h, seat); assert.equal(l.hold, 0); assert.deepEqual(l.bloom, s.bloom); assert.ok(Math.abs(l.adapt - s.adapt) < 1e-12);
    }
    for (const [seat, q] of Object.entries(SEATS)) { // at full thrust it lets in 2^stops of what the camera of the hour does, and before the firing just as much
      assert.ok(Math.abs(exposureAt(h, seat, 1, 0) / exposureAt(h, '', 1, 0) - 2 ** q.stops[h]) < 1e-9, `${seat} hour ${h}`); assert.equal(exposureAt(h, seat, 0, 0), s.expo);
      assert.ok(Math.abs(exposureAt(h, seat, 0, 1) - exposureAt(h, '', 0, 1)) < 1e-12, 'the flash of a burst is the hour\'s'); assert.ok(seatLook(h, seat).adapt >= 0 && seatLook(h, seat).bloom.radius <= 1);
      const calm = seatLook(h, seat, true); assert.equal(calm.hold, 0); assert.deepEqual(calm.bloom, s.bloom); assert.ok(Math.abs(exposureAt(h, seat, 1, 0.3, true) - exposureAt(h, '', 1, 0.3)) < 1e-12, 'with less shake and flash every seat is as it was');
    }
  }
  assert.ok(SEATS['range.close'].stops[0] <= -1.5 && SEATS['range.wide'].stops[0] <= -0.8 && SEATS['range.far'].stops[0] > 0, 'at night: close, side, far');
});
test('from close by the flame is no longer one cream field, and from far away its core is white', () => {
  const at = (seat: string, K: number, clean = 0) => flameOnScreen(0, K, clean, seat).map((v) => Math.round(255 * v)), lum = (c: number[]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  assert.deepEqual(at('', 2300), [247, 234, 192], 'the camera of before'); const near = [2100, 2300, 2500, 2700].map((K) => lum(at('range.close', K))), was = [2100, 2300, 2500, 2700].map((K) => lum(at('', K)));
  assert.ok(near[3] - near[0] > 1.8 * (was[3] - was[0]) && near[3] < 225, `close by the hot and the cooler parts lie ${Math.round(near[3] - near[0])} apart, before ${Math.round(was[3] - was[0])}`);
  const [r, g, b] = at('range.close', 2300); assert.ok(r - b > 80 && r > g && g > b, `it is amber there: ${[r, g, b]}`);
  for (const K of [2100, 2300, 2700]) assert.ok(lum(at('range.close', K)) < lum(at('range.wide', K)) && lum(at('range.wide', K)) < lum(at('', K)) && lum(at('', K)) <= lum(at('range.far', K)), `${K} K: close, side, as it was, far`);
  assert.ok(Math.min(...at('range.far', 2500)) >= 235, `far away the core is white: ${at('range.far', 2500)}`);
  for (const keep of [0, 0.45, 0.7, 1]) { let last = -1; for (let hold = -1; hold <= 1; hold += 0.1) { const v = held(keep, hold); assert.ok(v >= -1e-12 && v <= 1 + 1e-12 && v >= last - 1e-12); last = v; } assert.equal(held(keep, 0), keep); }
});
test('the page sets the camera by the seat, and the range the flame', () => {
  const page = read('src/game/looktest.ts'), range = read('src/game/range.ts');
  assert.match(page, /const lens = seatLook\(range\.hour, lensSeat, calm\), want = exposureAt\(range\.hour, lensSeat, range\.power, range\.flash, calm\)/); assert.match(page, /if \(mode === 'range' && seat\) lensSeat = seat === 'range\.auto' \? autoWas : seat;/, 'a hand on the picture keeps the camera of the seat it came from');
  assert.match(range, /U\.uKeep\.value = keptAt\(bright\.keep, hold\);/); assert.match(range, /set flameHold\(v: number\) \{ hold = v; \}/);
});
