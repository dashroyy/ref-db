import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HOLD_SAYS, TAPS_BEFORE_HINT, sayHold, stepsAt, stepsHeld } from '../src/lib/game/stepkeys.ts';

const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');

test('a held − or + key runs faster the longer it is held: 55 steps are a hold of under three seconds, and a short press is one step', () => {
  assert.equal(stepsHeld(0), 1); assert.equal(stepsHeld(300), 1, 'a press that is let go at once is one step'); assert.deepEqual([0, 899, 900, 1799, 1800, 2799, 2800, 60_000].map(stepsAt), [1, 1, 2, 2, 5, 5, 10, 10]);
  for (let ms = 0; ms < 6000; ms += 50) assert.ok(stepsHeld(ms + 50) >= stepsHeld(ms)); // never back
  assert.ok(stepsHeld(900) <= 8, 'the first second is slow enough to stop on a tenth'); assert.ok(stepsHeld(2800) >= 55, `55 steps in 2.8 s, not 55 presses: ${stepsHeld(2800)}`); assert.ok(stepsHeld(5000) >= 250);
});

test('after four presses in a row the row says that a key can be held and that the number can be typed, and never to a player who has held one', () => {
  assert.deepEqual([0, 1, TAPS_BEFORE_HINT - 1, TAPS_BEFORE_HINT, 30].map((n) => sayHold(n, false)), [false, false, false, true, true]); assert.equal(sayHold(30, true), false);
  assert.match(HOLD_SAYS, /Hold − or \+/); assert.match(HOLD_SAYS, /tap the number and type it/); assert.ok(HOLD_SAYS.length <= 80);
});

test('the page: the − and + keys stand in a row of their own above every note of the size, and the page holds a pressed key in its place', () => {
  const panel = src('game/panel.ts'), page = src('pages/game/index.astro');
  // in the row of a size the keys come right after the slider, before what comes and goes: the length in mm, the note of a held value, the forecast lines, the tick of a pair
  const row = panel.slice(panel.indexOf("return h('div', { className: `field${changed ? ' changed' : ''}"), panel.indexOf('/** Under a size that is a ratio')), order = ['slide({ id: f.slide', 'stepKey(f, -1', 'stepKey(f, 1', '...inMm(f.key)', "className: 'held'", '...liveRow(f.key)', '...pairTick(f.key)'].map((t) => row.indexOf(t));
  assert.ok(order.every((i) => i >= 0), `every part of the row is there: ${order}`); assert.deepEqual(order, [...order].sort((a, b) => a - b), 'in this order');
  assert.match(page, /\.field \.step \{ grid-row: 2;/, 'the keys have the second line of the row, whatever stands under it'); assert.ok(!/\.field :is\(\.step, \.abc\) \{ position: absolute; bottom: 0/.test(page), 'and no longer hang at the foot of the row, which moves');
  assert.match(page, /\.field \.step \{[^}]*touch-action: none/, 'a held finger that slips a little is not taken for a scroll');
  assert.match(panel, /pin\(e\.currentTarget as Element, sel\)/); assert.match(panel, /for \(const k of \['touchmove', 'wheel', 'pointerdown', 'keydown'\]\)/, 'a scroll or a press elsewhere ends the hold on the key');
  // the key for letters reads as what it does, and stands under the row while the box is in use
  assert.match(panel, /'Letters, to type a sum: 120 \+ 2\*1\.5'/); assert.ok(!/textContent: sums \? '123' : 'abc'/.test(panel)); assert.match(page, /\.field:has\(> input\[type='text'\]:focus\) \.abc \{ display: inline-flex; \}/);
});
