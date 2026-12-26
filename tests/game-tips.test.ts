// The hints that come once (tips.ts): where one stands. Over the 3D picture and beside its place, on no chart and no key.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spotFor } from '../src/game/tips.ts';

type Box = { left: number; top: number; right: number; bottom: number };
const box = (left: number, top: number, w: number, h: number): Box => ({ left, top, right: left + w, bottom: top + h }), on = (a: Box, b: Box) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
// the page at 1600 × 900: the picture between the panes, the summary at the foot of the right one, the cube in the corner of the picture, the charts under it
const STAGE = box(296, 96, 1001, 552), STATS = box(1297, 678, 303, 200), CUBE = box(1214, 566, 54, 54), CHARTS = box(296, 648, 1001, 230), W = 270, H = 112;

test('the hint about the summary stands over the picture: on no chart, and not on the cube', () => {
  const room = { ...STAGE, right: Math.min(STAGE.right, STATS.left) }, at = spotFor(STATS, W, H, room, [CUBE], false), b = box(at.x, at.y, W, H);
  assert.ok(at.free); assert.ok(!on(b, CHARTS), 'the thrust chart stays free'); assert.ok(!on(b, CUBE)); assert.ok(b.left >= STAGE.left && b.right <= STAGE.right && b.top >= STAGE.top && b.bottom <= STAGE.bottom, 'inside the picture');
  assert.equal(at.x, STATS.left - 10 - W, 'beside the pane that it speaks of'); assert.ok(CUBE.top - b.bottom >= 6 && CUBE.top - b.bottom < 16, 'as near to its place as the cube lets it');
  const before = { x: STATS.left - 10 - W, y: STATS.top }; assert.ok(on(box(before.x, before.y, W, H), CHARTS), 'where it stood before, it lay on the chart');
});

test('a hint at the left pane stands at the height of its place, and gives way to keys that lie on the picture', () => {
  const lines = box(0, 250, 295, 190), room = { ...STAGE, left: Math.max(STAGE.left, lines.right) }; assert.deepEqual(spotFor(lines, W, H, room, [CUBE], true), { x: 305, y: 250, free: true });
  const label = box(320, 280, 90, 22), moved = spotFor(lines, W, H, room, [label], true), b = box(moved.x, moved.y, W, H); assert.ok(moved.free && !on(b, label)); assert.equal(moved.x, 305, 'it goes up or down first, and stays beside its place'); assert.ok(Math.abs(moved.y - 250) <= H + 40);
  const wall = box(296, 96, 500, 552), far = spotFor(lines, W, H, room, [wall], true); assert.ok(far.free && far.x >= wall.right + 6, 'and further into the picture only when it must');
});

test('a place that is low on the page brings the hint to the foot of the picture, never onto the charts', () => {
  for (const top of [500, 640, 700, 860]) for (const right of [true, false]) { const r = right ? box(0, top, 295, 60) : box(1297, top, 303, 60), room = right ? { ...STAGE, left: 296 } : STAGE, at = spotFor(r, W, H, room, [], right), b = box(at.x, at.y, W, H); assert.ok(at.free && !on(b, CHARTS) && b.bottom <= STAGE.bottom - 8 && b.top >= STAGE.top + 8, `${top} ${right}`); }
});

test('without a free spot it stays beside its place, inside the picture', () => {
  const all = [box(0, 0, 1600, 900)], at = spotFor(STATS, W, H, STAGE, all, false); assert.deepEqual(at, { x: STATS.left - 10 - W, y: STAGE.bottom - H - 8, free: false });
  const small = box(400, 200, 200, 80), tight = spotFor(STATS, W, H, small, [], false); assert.ok(tight.x >= small.left && tight.y >= small.top, 'a picture smaller than the hint: at its corner');
});

test('the page gives it the picture as its room, and the keys that lie on the picture as taken', () => {
  const page = readFileSync(new URL('../src/game/tips.ts', import.meta.url), 'utf8');
  assert.match(page, /view = document\.getElementById\('stage'\)\?\.getBoundingClientRect\(\)/); assert.match(page, /querySelectorAll<HTMLElement>\('#box :is\(button, select, input, summary, a\[href\], \[role=button\], #legend, #wall, #beside\), #path'\)/); assert.match(page, /at = spotFor\(r, w, t, room, view\?\.width \? taken\(room\) : \[\], right\)/);
});
