// The look of the pictures, as far as it can be checked without a graphics card.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { smoothed } from '../src/lib/game/view.ts';
import { SENSOR, iron, onScale, scaleAt } from '../src/game/views.ts';
import { spotText } from '../src/game/spot.ts';
import { JETS, jetAt, jetPicture } from '../src/lib/game/jetdraw.ts';

test('edges are smoothed at Low on a touch screen only, and not on a machine that cannot keep up', () => {
  assert.equal(smoothed(0, false, false), false, 'Low on a computer is as cheap as it was'); assert.equal(smoothed(0, true, false), true); assert.equal(smoothed(0, true, true), false); for (const n of [4, 8]) assert.ok(smoothed(n, false, false) && smoothed(n, true, true));
});

test('the scale of the infrared camera gives the yard a part of its colours, and the legend tells the same scale as the shader', () => {
  const full = [-20, 3000] as const, x = (T: number) => onScale(T, full, true), far = (a: number, b: number) => Math.hypot(...iron(x(a)).map((v, i) => v - iron(x(b))[i]));
  assert.ok(x(20) - x(-5) > 0.09 && far(-5, 13) > 0.12 && far(8, 18) > 0.05, 'a wood against the sky, and a warm wall against cold ground, differ'); assert.ok(x(-20) === 0 && Math.abs(x(3000) - 1) < 1e-9); for (let T = -10; T < 3000; T += 37) assert.ok(x(T + 37) > x(T));
  assert.match(SENSOR.fragmentShader, /log\(1\.0 \+ max\(T - uSpan\.x, 0\.0\) \/ 12\.0\)/); for (const q of [0.25, 0.5, 0.75]) { const T = +scaleAt(q, full, true); assert.ok(Math.abs(x(T) - q) < 0.02, `${T} °C stands at ${q}`); }
  const now = (T: number) => onScale(T, full, true, 40); assert.ok(now(100) > 0.3 && now(100) < 0.34, 'the sensor plot keeps its own scale');
});

test('the spot meter prints a reading no finer than it can be read', () => {
  assert.deepEqual([13.4, -4.6, 0.2, 117.2, 362, 1734, 2210].map(spotText), ['13 °C', '−5 °C', '0 °C', '117 °C', '360 °C', '1,750 °C', '2,200 °C']);
});

test('the words of the infrared camera open under a slim bar, and stay open at the bench', () => {
  const page = readFileSync(new URL('../src/game/looktest.ts', import.meta.url), 'utf8'), css = readFileSync(new URL('../src/pages/game/index.astro', import.meta.url), 'utf8');
  assert.match(page, /irTold = \{ studio: true, range: false \}/); assert.match(css, /#legend:has\(> \.ir-more:not\(\[open\]\)\) \{ width: 11rem; \}/);
});

test('the drawn jet has no rings: its light changes in small steps, it closes before its picture ends, and the last picture goes over into the first', () => {
  const { w, h, frames, side, along } = JETS, one = jetPicture(0), light = (i: number, j: number) => { const o = 4 * (j * w + i); return (one[o] * one[o + 3]) / 255; };
  for (let i = 0; i < w; i++) assert.ok(light(i, 0) < 3 && light(i, h - 1) < 3, 'nothing is cut off above or below'); for (let j = 0; j < h; j++) assert.ok(light(w - 1, j) < 3, 'nor at the end');
  let most = 0, turns = 0; for (let i = 30; i < 150; i += 6) { const col = Array.from({ length: h / 2 }, (_, j) => (light(i, j) + light(i + 1, j) + light(i + 2, j)) / 3); for (let j = 1; j < col.length; j++) most = Math.max(most, Math.abs(col[j] - col[j - 1])); for (let j = 3; j < col.length - 3; j++) if (col[j] < col[j - 2] - 6 && col[j] < col[j + 2] - 6) turns++; }
  assert.ok(most < 90, `the edge is soft: ${most}`); assert.ok(turns < 30, `no rings: ${turns} dips over 20 columns`);
  for (const [u, v] of [[0.1, 0.5], [0.4, 1.2], [0.7, 0.8]]) assert.ok(Math.abs(jetAt(u, v, frames) - jetAt(u, v, 0)) < 1e-9, 'it goes round'); assert.ok(jetAt(0.02, 0, 0) > 0.9 && jetAt(0.9, 0, 0) < 0.3); assert.ok(side > 2 && along > 1);
});
