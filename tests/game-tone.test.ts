import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TONE_GLSL, tone, untone } from '../src/lib/game/tone.ts';

const near = (a: readonly number[], b: readonly number[], e: number, say = '') => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) <= e, `${say} ${a.map((x) => x.toFixed(3))} against ${b.map((x) => x.toFixed(3))}`));
// the rainbow scale of the legends, as studio.ts has it
const turbo = (t: number) => { const p = (...c: number[]) => Math.min(1, Math.max(0, c.reduceRight((a, v) => a * t + v, 0))); return [p(0.1357, 4.6154, -42.6603, 132.1311, -152.9424, 59.2864), p(0.0914, 2.1942, 4.843, -14.185, 4.2773, 2.8296), p(0.1067, 12.6419, -60.582, 110.3628, -89.9031, 27.3482)]; };

test('a colour of a legend comes out of the curve as it went in', () => {
  for (let i = 0; i <= 100; i++) for (const c of [turbo(i / 100), turbo(i / 100).map((v) => 0.05 + 0.85 * v)]) near(tone(untone(c)), c, 1.5 / 255, `turbo ${i}`);
  for (const g of [0.05, 0.145, 0.25, 0.5, 0.8]) near(tone(untone([g, g, g])), [g, g, g], 1e-6, 'grey');
});
test('grey stays grey, more light is never darker, and the curve ends at white', () => {
  let last = -1; for (let l = 0; l < 200; l += 0.05 + l * 0.05) { const [r, g, b] = tone([l, l, l]); near([r, g], [g, b], 0.002, `grey ${l}`); assert.ok(g >= last - 1e-12); last = g; }
  assert.deepEqual(tone([0, 0, 0]), [0, 0, 0]); near(tone([1e4, 1e4, 1e4]), [1, 1, 1], 1e-3);
});
test('a flame goes from orange over yellow to white, and never to pink', () => {
  let yellow = 0; for (let k = 0.05; k < 60; k *= 1.2) { const [r, g, b] = tone([k, 0.46 * k, 0.17 * k]); assert.ok(r >= g && g >= b, `${k}`); if (r > 0.95 && g > 0.8 && b < 0.72) yellow++; assert.ok(b < 0.62 || g - b < 1.6 * (r - g) + 0.35 && r - g < 0.2, `pink at ${k}`); } assert.ok(yellow >= 2, `${yellow}`); near(tone([60, 27, 10]), [1, 1, 1], 0.03);
});
test('the shader holds the same numbers', () => { assert.match(TONE_GLSL, /vec3 toned\(vec3 c\)/); assert.match(TONE_GLSL, /vec3 untoned\(vec3 s\)/); assert.doesNotMatch(TONE_GLSL, /NaN|undefined/); });
