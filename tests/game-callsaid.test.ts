import test from 'node:test';
import assert from 'node:assert/strict';
import { CALL_DIGITS, CALL_STEP, mistakeOf, movedBy, signed, stepped } from '../src/lib/game/callsaid.ts';
import { CONTRACT, OPENING, burnBackOf, callScore, tempOf, type Call, type Order } from '../src/lib/game/contract.ts';
import { readCall } from '../src/lib/game/desk.ts';
import { MISSIONS } from '../src/lib/game/missions.ts';
import { fire, type MotorDesign } from '../src/lib/game/motor.ts';
import { readFor, standOf } from '../src/game/trace.ts';

// The call on a phone (src/lib/game/callsaid.ts): the − and + keys of a box, the folded line, and the words that name what a call got wrong.
const AT20 = [6.84, 6.043, 88.3];

test('− and + move a box by one per cent of its 20 °C number; an empty box starts from that number; − after + comes back', () => {
  assert.equal(CALL_STEP, 0.01); assert.deepEqual(CALL_DIGITS, [1, 2, 1]);
  assert.equal(stepped('', 6.84, 1, 0), '6.91'); assert.equal(stepped('', 6.84, -1, 0), '6.77'); assert.equal(stepped('', 6.043, -1, 1), '5.98'); assert.equal(stepped('', 88.3, 1, 2), '89.2'); assert.equal(stepped('', 1234, 1, 2), '1246');
  let t = ''; for (let n = 0; n < 5; n++) t = stepped(t, 6.043, -1, 1); assert.equal(t, (6.043 * 0.95).toFixed(2), 'five presses are five per cent'); for (let n = 0; n < 5; n++) t = stepped(t, 6.043, 1, 1); assert.equal(t, '6.04', 'and five back are the 20 °C number again');
  assert.equal(stepped('7.25', 6.84, 1, 0), (6.84 * 1.07).toFixed(2), 'a typed number goes to the next whole step'); assert.equal(stepped('abc', 6.84, 1, 0), '6.91', 'no number: as if empty'); assert.equal(stepped('5', 0, 1, 0), '5', 'without a 20 °C number nothing moves');
  let low = '0.1'; for (let n = 0; n < 300; n++) low = stepped(low, 6.84, -1, 0); assert.ok(readCall(low) > 0, 'it never comes to nought');
  // every press shows, whatever the size of the number, and as many presses back end where they began: a small number gets the digits that a step of one per cent needs
  for (const at20 of [0.37, 0.95, 2.26, 8.04, 12.5, 81.9, 310, 999, 1234, 5200]) for (const i of [0, 1, 2]) for (const by of [1, -1]) {
    const seen = ['']; for (let n = 0; n < 12; n++) seen.push(stepped(seen[seen.length - 1], at20, by, i)); assert.equal(new Set(seen).size, 13, `${at20}, box ${i}: every press changes the number`);
    for (let n = 1; n <= 12; n++) assert.ok(Math.abs(movedBy(seen[n], at20)! - by * n) < 0.35, `${at20}: ${n} presses are ${n} per cent`); let back = seen[12]; for (let n = 0; n < 12; n++) back = stepped(back, at20, -by, i); assert.ok(Math.abs(movedBy(back, at20)!) < 0.35, `${at20}: and back`);
  }
  assert.equal(movedBy('', 6.84), null); assert.ok(Math.abs(movedBy('7.1', 6.84)! - 3.80) < 0.01); assert.equal(signed(4.81), '+4.8%'); assert.equal(signed(-2), '−2.0%'); assert.equal(signed(0.01), '0.0%');
});

test('the words name the mistake: the numbers of 20 °C, the wrong way, too far, not far enough, a number that hardly moves', () => {
  const was = [7.15, 5.74, 88.8]; // 24 degrees warmer: +4.5%, −5.0%, +0.6%
  const typed = mistakeOf([6.8, 6.04, 88.3], AT20, was, 44); assert.equal(typed.kind, 'at20'); assert.match(typed.says, /^These are the numbers for 20 °C\. This firing was 24 degrees warmer: the highest pressure came out 4\.5% higher and the time of the push came out 5\.0% shorter\. Next time move them/); assert.match(typed.head, /not moved/);
  assert.doesNotMatch(typed.says, /total push/, 'a number that did not move is not named');
  const way = mistakeOf([6.5, 5.74, 88.8], AT20, was, 44); assert.equal(way.kind, 'way'); assert.match(way.says, /^Wrong way: 24 degrees warmer made the highest pressure higher, and you called it lower than at 20 °C\.$/);
  const far = mistakeOf([7.15, 5.44, 88.8], AT20, was, 44); assert.equal(far.kind, 'far'); assert.match(far.says, /^Right way, about twice too far: the time of the push moved 5\.0% from its 20 °C number, and you moved it 10\.0%\.$/); assert.equal(far.head, 'Time: right way, too far');
  const short = mistakeOf([6.98, 5.74, 88.8], AT20, was, 44); assert.equal(short.kind, 'short'); assert.match(short.says, /^Right way, about half as far as it went: the highest pressure moved 4\.5%/);
  const kept = mistakeOf([7.15, 6.04, 88.8], AT20, was, 44); assert.equal(kept.kind, 'kept'); assert.match(kept.says, /^The time of the push is still the number for 20 °C\. 24 degrees warmer it came out 5\.0% shorter\.$/);
  const still = mistakeOf([7.15, 5.74, 93], AT20, was, 44); assert.equal(still.kind, 'still'); assert.match(still.says, /^The total push hardly moves with the temperature: here by 0\.6%\. You moved it 5\.3% from its 20 °C number\./);
  const cold = mistakeOf([6.8, 6.04, 88.3], AT20, [6.5, 6.4, 88.0], -5); assert.equal(cold.kind, 'at20'); assert.match(cold.says, /25 degrees colder: the highest pressure came out 5\.0% lower and the time of the push came out 5\.9% longer/);
  // nothing to name: a call that was near, an empty box (offBy says that one), a firing at 20 °C
  assert.deepEqual(mistakeOf([7.1, 5.76, 88.6], AT20, was, 44), { kind: 'near', head: '', says: '' }); assert.equal(mistakeOf([0, 5.74, 88.8], AT20, was, 44).kind, 'empty'); assert.equal(mistakeOf([7.15, 5.74, 88.8], [0, 0, 0], was, 44).kind, 'near');
  for (const m of [typed, way, far, short, kept, still, cold]) { assert.ok(m.head.length <= 40, m.head); assert.doesNotMatch(m.says + m.head, /-\d|undefined|NaN/); }
});

test('on real firings: the 20 °C numbers typed unchanged are named as that, and a call moved the right way is not', () => {
  const cases: [Order, MotorDesign][] = [[CONTRACT, OPENING], ...[0, 4].map((i): [Order, MotorDesign] => [MISSIONS[i].order, MISSIONS[i].order.rival.design])];
  for (const [o, d] of cases) {
    const T = tempOf(o, 0), bb = burnBackOf(d), q20 = standOf(d, fire(d, { tempC: 20 }, bb), bb).report, f = fire(d, { tempC: T }, bb), q = standOf(d, f, bb, { seed: 1000 * o.seed + 1 }).report, at20 = [q20.peak.v, q20.action.v, q20.impulse.v];
    const base: Call = { peak: +at20[0].toFixed(1), time: +at20[1].toFixed(2), impulse: +at20[2].toFixed(1) }, read = readFor(base, f, q), was = [read.was.peak, read.was.time, read.was.impulse], m = mistakeOf([base.peak, base.time, base.impulse], at20, was, T);
    if (Math.abs(T - 20) < 5) continue; assert.ok(callScore(base, read.scored) < 80, `${o.code}: the unmoved numbers lose points`); assert.equal(m.kind, 'at20', o.code); assert.match(m.says, T > 20 ? /warmer: the highest pressure came out [\d.]+% higher/ : /colder: the highest pressure came out [\d.]+% lower/);
    const good = mistakeOf(was.map((v, i) => +(at20[i] + 0.9 * (v - at20[i])).toFixed(3)), at20, was, T); assert.equal(good.kind, 'near', `${o.code}: nine tenths of the way is near`);
  }
});
