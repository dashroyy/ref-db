import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { clearTop, type Edges } from '../src/lib/game/awards.ts';
import { SWAY, liftFor, twice, wantOf } from '../src/lib/game/finger.ts';

const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');

test('a slider moves only for a finger that goes sideways', () => {
  assert.equal(wantOf(2, -3), null, 'a resting finger'); for (const dy of [-200, -40, -SWAY, SWAY, 60]) assert.equal(wantOf(3, dy), 'scroll', `${dy}`); for (const dx of [-60, -12, 12, 150]) assert.equal(wantOf(dx, 4), 'slide', `${dx}`); assert.equal(wantOf(30, 30), 'scroll', 'a slanted swipe is the page’s');
  const slides = src('game/slides.ts'), page = src('pages/game/index.astro'); assert.match(page, /input\[type='range'\] \{ appearance: none; -webkit-appearance: none; touch-action: pan-y;/); assert.match(slides, /held!\.want === 'slide'\) return; held!\.e\.value = held!\.v; ev\.stopImmediatePropagation\(\);/); assert.match(slides, /ev\.pointerType === 'touch'/, 'a mouse, a pen and the keyboard are as they were'); assert.match(src('game/looktest.ts'), /startSlides\(\); startOverKeys\(\);/);
});
test('a double tap is two taps soon after each other at one place', () => {
  const a = { x: 100, y: 200, when: 1000 }; assert.ok(twice(a, { x: 110, y: 195, when: 1250 })); assert.ok(!twice(a, { x: 110, y: 195, when: 1500 })); assert.ok(!twice(a, { x: 180, y: 195, when: 1200 })); assert.ok(!twice(null, a));
});
test('the row that is typed in stands over the keyboard with its line, and under what stays at the top', () => {
  assert.equal(liftFor({ top: 300, bottom: 480 }, 160, 508), 0); const by = liftFor({ top: 420, bottom: 640 }, 160, 508); assert.equal(640 - by, 500); assert.ok(420 - by > 160);
  assert.equal(420 - liftFor({ top: 420, bottom: 900 }, 160, 508), 164, 'a row higher than the room shows its box'); assert.equal(100 - liftFor({ top: 100, bottom: 200 }, 160, 508), 164, 'and one under the strip comes down');
});
test('on a phone a notice lies on nothing that can be pressed, or waits', () => {
  const at = { top: 101, tall: 96, left: 8, right: 404, room: { top: 93, bottom: 480 } }, cube: Edges = { left: 340, top: 400, right: 400, bottom: 470 }, key: Edges = { left: 20, top: 120, right: 90, bottom: 164 };
  assert.equal(clearTop({ ...at, taken: [cube] }), 101, 'its usual place'); const y = clearTop({ ...at, taken: [cube, key] })!; assert.ok(y >= 164 && y + 96 <= 400, `${y}`); assert.equal(clearTop({ ...at, taken: Array.from({ length: 12 }, (_, i) => ({ left: 0, top: 90 + 40 * i, right: 412, bottom: 125 + 40 * i })) }), null, 'rows all over: it waits');
  assert.equal(clearTop({ ...at, room: { top: 8, bottom: 60 }, taken: [] }), null, 'the picture has gone out of sight'); assert.match(src('game/awards.ts'), /\|\| \(phone\(\) && !reportUp\(\) && clear\(\) === null\)/);
});
test('Back closes what lies over the page before it leaves the page: the picture of a word, the tour, the film of the plan', () => {
  const back = src('game/backkey.ts'), words = src('game/words.ts'); assert.match(back, /const layers = \(\) => open\(\)\.length;/); assert.match(back, /return \[\.\.\.say\(!!word, .*windows\(\)\.reverse\(\).*touring\(\), hooks\.endTour.*playing\(\), hooks\.stopFilm.*hooks\.away\(\), hooks\.toDesign\)\];/, 'from the top down');
  assert.match(back, /'data-playing', 'data-pin'/); assert.match(words, /tip\.dataset\.pin = pin \? 'yes' : ''/); assert.match(words, /tip\.dataset\.pin = ''; tip\.hidden = true/);
});
test('the foot of the bench is one row on a phone on its side, and its “More” is there', () => {
  const page = src('pages/game/index.astro'); assert.match(page, /\.low #state:has\(\.fold\[aria-expanded='false'\]\) > :is\(\.rest, \.most, \.risk\) \{ display: none; \}/); assert.match(src('game/panel.ts'), /lying\(\) && !flag\('foot'\) \? \[\] : riskBox\(\)/);
});
