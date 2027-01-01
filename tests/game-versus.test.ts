import test from 'node:test';
import assert from 'node:assert/strict';
import { MARKS, RIVAL, SCALE_KEY, scaleOf, versusOf } from '../src/lib/game/versus.ts';
import { CALL_SHARE, MEDALS } from '../src/lib/game/score.ts';

test('one scale against the rival: the rival stands at 50, and the headline of a batch says who is ahead', () => {
  assert.equal(RIVAL, 50); assert.deepEqual(MARKS.map((m) => m.at), [50, 60, 80, 94]); assert.deepEqual(MARKS.slice(1).map((m) => m.at), MEDALS.filter((m) => m.from > 0).map((m) => m.from).reverse());
  assert.deepEqual(versusOf(69, 'Tessaly'), { side: 'ahead', head: 'Ahead of the rival: 69 to 50', say: '' }); assert.deepEqual(versusOf(50, 'Tessaly'), { side: 'level', head: 'Level with the rival: 50 to 50', say: '' });
  assert.deepEqual(versusOf(27, 'Tessaly'), { side: 'behind', head: 'Behind the rival: 27 to 50', say: 'Tessaly took the batch and pays the same. Only the medal is lower: a bronze.' }); assert.equal(versusOf(49.6, 'x').side, 'level', 'the whole points of the report decide'); assert.equal(versusOf(50.4, 'x').side, 'level');
  for (let t = 0; t <= 100; t++) { const v = versusOf(t, 'Halden Dynamics'); assert.equal(v.side, t > 50 ? 'ahead' : t < 50 ? 'behind' : 'level'); assert.ok(v.head.includes(`${t} to 50`)); if (v.side === 'behind') assert.ok(t < MEDALS.find((m) => m.key === 'silver')!.from, 'behind the rival is always a bronze'); }
});
test('on the bench the bar shows the offer on paper and what the call can add, and says whether the call decides', () => {
  const call = 100 * CALL_SHARE; assert.equal(call, 10);
  const a = scaleOf(40.6); assert.equal(a.paper, 40.6); assert.ok(Math.abs(a.top - 50.6) < 1e-9); assert.equal(a.side, 'open'); assert.equal(a.say, 'Your call decides who is ahead.'); assert.equal(a.label, 'Your offer: 40.6 points on paper, up to 50.6 with your call. The rival stands at 50. Silver from 60, Gold from 80, Platinum from 94.');
  const b = scaleOf(24.5); assert.equal(b.side, 'behind'); assert.equal(b.say, 'Behind the rival: 15.5 short even with an exact call.'); const c = scaleOf(63.2); assert.equal(c.side, 'ahead'); assert.equal(c.say, 'Ahead of the rival on paper, before your call.');
  assert.equal(scaleOf(40).side, 'open', 'an exact call reaches the rival'); assert.equal(scaleOf(39.9).side, 'behind'); assert.equal(scaleOf(50).side, 'ahead'); assert.equal(scaleOf(95).top, 100, 'the bar ends at 100');
  // why the rival is 50 here and 45 in the sentence on paper
  assert.equal(SCALE_KEY, 'Lighter: what your call can add. The rival stands at 50, its call included.'); assert.ok(!/45/.test(SCALE_KEY + a.say + b.say + c.say + a.label), 'one rival, one number');
});
test('in a report the marks of the bar follow the medal that was given: at level 4 a medal can be held back although the points are there', async () => {
  const { readFileSync } = await import('node:fs'), src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'), bar = src('game/scalebar.ts'), rack = src('game/rack.ts');
  assert.match(bar, /solid >= m\.at && m\.at <= most \? ' won' : ''/); assert.match(bar, /most = given \? Math\.max\(RIVAL, MARKS\.find\(\(m\) => m\.key === given\)\?\.at \?\? RIVAL\) : 100/); assert.match(rack, /reportScale\(s\.total, who, s\.medal, rivalName\(lot\.order\.code\)\)/); // and the name of the rival, since January 2027
  assert.match(rack, /\.\.\.right, \.\.\.held, \.\.\.decided,/, 'the headline over the medal, then what held a medal back, then what decided it');
});
