// The look of the pictures, as far as it can be checked without a graphics card.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { smoothed } from '../src/lib/game/view.ts';
import { SENSOR, iron, onScale, scaleAt } from '../src/game/views.ts';
import { spotText } from '../src/game/spot.ts';
import { makeSpread } from '../src/lib/game/scatter.ts';
import { DAY_GRADE, SEEN } from '../src/lib/game/seen.ts';
import { SMOULDER, ballOf, smoulders, wreckOf } from '../src/lib/game/fireball.ts';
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
  assert.match(page, /irTold = \{ studio: !phone\(\), range: false \}/); assert.match(css, /#legend:has\(> \.ir-more:not\(\[open\]\)\) \{ width: 11rem; \}/);
});

test('the drawn jet has no rings: its light changes in small steps, it closes before its picture ends, and the last picture goes over into the first', () => {
  const { w, h, frames, side, along } = JETS, one = jetPicture(0), light = (i: number, j: number) => { const o = 4 * (j * w + i); return (one[o] * one[o + 3]) / 255; };
  for (let i = 0; i < w; i++) assert.ok(light(i, 0) < 3 && light(i, h - 1) < 3, 'nothing is cut off above or below'); for (let j = 0; j < h; j++) assert.ok(light(w - 1, j) < 3, 'nor at the end');
  let most = 0, turns = 0; for (let i = 30; i < 150; i += 6) { const col = Array.from({ length: h / 2 }, (_, j) => (light(i, j) + light(i + 1, j) + light(i + 2, j)) / 3); for (let j = 1; j < col.length; j++) most = Math.max(most, Math.abs(col[j] - col[j - 1])); for (let j = 3; j < col.length - 3; j++) if (col[j] < col[j - 2] - 6 && col[j] < col[j + 2] - 6) turns++; }
  assert.ok(most < 90, `the edge is soft: ${most}`); assert.ok(turns < 30, `no rings: ${turns} dips over 20 columns`);
  for (const [u, v] of [[0.1, 0.5], [0.4, 1.2], [0.7, 0.8]]) assert.ok(Math.abs(jetAt(u, v, frames) - jetAt(u, v, 0)) < 1e-9, 'it goes round'); assert.ok(jetAt(0.02, 0, 0) > 0.9 && jetAt(0.9, 0, 0) < 0.3); assert.ok(side > 2 && along > 1);
});

test('the day graded like a photograph waits behind one switch, which is off', () => {
  assert.equal(DAY_GRADE, false); assert.equal(SEEN[2].lit, 1.1); const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'); let uses = 0;
  for (const f of ['game/range.ts', 'game/sky.ts', 'game/wood.ts', 'game/ground.ts', 'game/place.ts', 'lib/game/seen.ts']) { const s = src(f).split('\n').filter((l) => !/^import |^export const (DAY_GRADE|GRADE|GRADED)\b/.test(l)).join('\n'); uses += s.match(/DAY_GRADE \?|DAY_GRADE &&/g)?.length ?? 0; for (const m of s.matchAll(/GRADED?\b(?=\.|\s*\})/g)) assert.ok(s.lastIndexOf('DAY_GRADE', m.index) > m.index! - 420, `${f}: a number of the grade stands behind the switch`); } assert.ok(uses >= 7, `${uses}`);
});

test('a wreck smokes for about half a minute, less and less, and its smoke is dark and climbs', () => {
  assert.equal(smoulders(0), 0); assert.equal(smoulders(SMOULDER + 0.1), 0); assert.ok(SMOULDER >= 20 && SMOULDER <= 30); for (let t = 2; t < SMOULDER; t++) assert.ok(smoulders(t) >= smoulders(t + 1)); let all = 0; for (let t = 0; t < 30; t += 0.05) all += 0.05 * smoulders(t); assert.ok(all < 180, `${all} parcels: no more than a firing has`);
  let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (const D of [40, 200, 1000]) for (const t of [1, 10, 25]) { const p = wreckOf(r, t, { x: 1, y: 1.25, z: 0 }, ballOf(D).R); for (const [k, v] of Object.entries(p)) assert.ok(Number.isFinite(v), k); assert.ok(p.soot > 0.8 && p.rise > 0.4 && p.m > 0 && p.y >= 1.25); }
});

test('the sun at dusk stands just over the trees and is about as wide as the real one', () => {
  const range = readFileSync(new URL('../src/game/range.ts', import.meta.url), 'utf8'), sky = readFileSync(new URL('../src/game/sky.ts', import.meta.url), 'utf8'), p = JSON.parse(range.match(/c: 0xffa468, p: (\[[^\]]+\])/)![1]) as number[], up = (Math.atan2(p[1], Math.hypot(p[0], p[2])) * 180) / Math.PI; assert.ok(up > 7 && up < 10, `${up}°`);
  const [, a, b] = sky.match(/smoothstep\((0\.9999\d+), (0\.9999\d+), sd\); \} \/\/ a small sun/)!.map(Number), wide = (2 * Math.acos((a + b) / 2) * 180) / Math.PI; assert.ok(wide > 0.4 && wide < 0.8, `${wide}°`);
});

test('light that goes out quickly in thick smoke leaves no hole in the picture', () => {
  const n = 8, at = Float32Array.from({ length: n }, (_, i) => i + 0.5), q = makeSpread(n, n, n), src = new Float32Array(n ** 3); q.grid({ nx: n, ny: n, nz: n, X: at, Y: at, Z: at }); q.ext.fill(8); q.soak.fill(1); src[4 + n * (4 + n * 4)] = 12; q.burn(src); q.join(); for (let i = 0; i < 16; i++) q.sweep(); q.burn(new Float32Array(n ** 3)); q.join(); for (let i = 0; i < 1; i++) q.sweep();
  assert.ok(Math.min(...q.phi) < 0, 'the sweeps go below 0 on the way down'); assert.match(readFileSync(new URL('../src/game/veil.ts', import.meta.url), 'utf8'), /Math\.sqrt\(Math\.max\(0, q\.phi\[c\]\)\)/);
});
