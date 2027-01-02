// A motor that bursts: its line stands first, and a line that is missed only because of the burst names nothing to change.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FINALE_STAR } from './game-samples.ts';
import { ALSO, ONLY, burstFirst, burstIn, burstOf, missedOf } from '../src/lib/game/burstfirst.ts';
import { burnBackOf, review, setField } from '../src/lib/game/contract.ts';
import { missionOf } from '../src/lib/game/missions.ts';
import type { MotorDesign } from '../src/lib/game/motor.ts';

const at = (code: string, change: (d: MotorDesign) => MotorDesign = (d) => d) => { const m = missionOf(code)!, d = change(m.draft), bb = burnBackOf(d), r = review(d, bb, m.order); return { r, b: burstOf(d, bb, m.order, r), keys: missedOf(d, bb, m.order, r).map((c) => c.key) }; };

test('the draft of c-4 bursts when it is hot: that comes first, and the impulse follows from it', () => {
  const { r, b, keys } = at('c-4'); assert.ok(r.hot.burst && !r.cold.burst); assert.equal(r.checks[0].key, 'impulse', 'the order itself stays as it is'); assert.ok(!r.checks[0].pass);
  assert.deepEqual(keys, ['burst', 'impulse']); assert.deepEqual([b!.only, b!.also], [['impulse'], []]); assert.equal(b!.says, 'The motor bursts when it is fired at +50 °C. Put this right first: “Total push” is missed only because of it.'); assert.equal(burstIn(r), b);
});
test('a motor that bursts in every firing says so, and what is missed besides is told apart', () => {
  const thin = at('c-9', () => setField(FINALE_STAR, 'wall', 0.45 * FINALE_STAR.wall, true)); // it misses the heat as well, whatever its wall
  assert.match(thin.b!.says, /at every temperature of this check/); assert.match(thin.b!.says, /The other lines are worked out as if it held\.$/); assert.equal(thin.keys[0], 'burst'); assert.ok(thin.keys.includes('heat') && !thin.b!.only.includes('heat'));
  const weak = at('c-4', (d) => setField(setField(d, 'grainLength', 0.7 * d.grainLength, true), 'throatD', 0.7 * d.throatD, true)); assert.ok(weak.r.hot.burst); assert.deepEqual([weak.b!.only, weak.b!.also], [[], ['impulse']], 'too short a charge stays too short'); assert.ok(!/Total impulse/.test(weak.b!.says));
});
test('a motor that holds keeps the order of the lines, and a low burst factor alone is no burst', () => {
  const c9 = at('c-9', (d) => setField(d, 'wall', 0.7 * d.wall, true)) /* its own wall is thick enough since version 9 */; assert.equal(c9.b, null); assert.deepEqual(c9.keys, c9.r.checks.filter((c) => !c.pass).map((c) => c.key)); assert.ok(c9.keys.includes('burst')); const l = [{ key: 'impulse' }, { key: 'burst' }]; assert.equal(burstFirst(l, null), l);
});
test('the words name no direction and no amount', () => { for (const s of [ONLY, ALSO, at('c-4').b!.says]) assert.doesNotMatch(s, /thick|thin|more|less|longer|shorter|larger|smaller|\d mm/i); });
