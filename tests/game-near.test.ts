import test from 'node:test';
import assert from 'node:assert/strict';
import { LIMIT_AT, nearOf } from '../src/lib/game/near.ts';

test('the bar of a line: the limit at one place, the allowed side by the kind of limit, and the motor as a dot that stays on the bar', () => {
  assert.equal(LIMIT_AT, 60); const room = nearOf(3.15, 2, 'more')!; assert.deepEqual([room.from, room.to, room.ok], [60, 100, true]); assert.ok(Math.abs(room.at - 94.5) < 1e-9);
  const even = nearOf(1.16, 1.5, 'less')!; assert.deepEqual([even.from, even.to, even.ok], [0, 60, true]); assert.ok(even.at < 60); const hot = nearOf(401, 150, 'less')!; assert.equal(hot.ok, false); assert.equal(hot.at, 98, 'far over: at the end of the bar');
  assert.equal(nearOf(2, 2, 'more')!.at, 60); assert.equal(nearOf(2, 2, 'more')!.ok, true); assert.equal(nearOf(1.5, 1.5, 'less')!.ok, true); assert.equal(nearOf(0, 75, 'more')!.at, 2); assert.equal(nearOf(60, 75, 'more')!.ok, false);
  // on the allowed side of the mark exactly when the line is met
  for (const better of ['more', 'less'] as const) for (let v = 0.1; v < 3; v += 0.07) { const q = nearOf(v, 1, better)!; assert.equal(q.ok, q.at >= q.from - 1e-9 && q.at <= q.to + 1e-9 && (better === 'more' ? v >= 1 : v <= 1), `${better} ${v}`); }
  for (const bad of [[NaN, 1], [1, NaN], [1, 0], [1, -2], [-1, 2], [Infinity, 1]]) assert.equal(nearOf(bad[0], bad[1], 'more'), null);
});
