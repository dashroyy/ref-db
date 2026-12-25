// "How can I meet it?": the demonstration and the nine contracts of the campaign, line by line. The generated orders are in game-advice-orders.test.ts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { adviceFor, look, sayChange, sayOthers, sayPrice, type Advice, type Found } from '../src/lib/game/advice.ts';
import { CONTRACT, review, toContract } from '../src/lib/game/contract.ts';
import { MISSIONS } from '../src/lib/game/missions.ts';
import { lessonOfLine } from '../src/lib/game/next.ts';
import { startFor } from '../src/lib/game/orders.ts';
import { answerTo, sameNumbers } from './game-advised.ts';

const STARTER = toContract(startFor(CONTRACT)).design;

test('the search reads a line as the check does', () => { sameNumbers(STARTER, CONTRACT); for (const m of MISSIONS) { sameNumbers(m.draft, m.order); sameNumbers(m.chief, m.order); } });

test('the demonstration: both lines have more than one good answer', () => {
  const missed = review(STARTER).checks.filter((c) => !c.pass).map((c) => c.key); assert.deepEqual(missed, ['burst', 'heat']);
  for (const key of missed) { const f = answerTo(STARTER, CONTRACT, key); assert.ok(f.list.length >= 2, key); assert.ok(f.list.every((a) => !a.breaks.length), key); } assert.equal(answerTo(STARTER, CONTRACT, 'burst').list[0].kind, 'wall', 'the wall comes first');
  const met = adviceFor(STARTER, CONTRACT, 'impulse'); assert.deepEqual([met.list.length, met.near, met.done], [0, null, true], 'a line that is met has no advice'); assert.ok(adviceFor(STARTER, CONTRACT, 'nothing').done);
});

for (const m of MISSIONS) test(`campaign, ${m.name}: every advice does what it says`, () => {
  const missed = review(m.draft, undefined, m.order).checks.filter((c) => !c.pass); let help = 0; for (const c of missed) { const f = answerTo(m.draft, m.order, c.key); if (f.list.length || f.near || f.burst || lessonOfLine(c.key)) help++; } assert.equal(help, missed.length, 'each line that the draft misses gets a change, or a lesson');
});

test('with pauses the answer is the same, the first one comes early, and nobody waits for a motor that has gone', async () => {
  const told: Found[] = []; await look(STARTER, CONTRACT, 'heat', { slice: 5, rest: 0, tell: (f) => told.push(f), wanted: () => true }); const all = adviceFor(STARTER, CONTRACT, 'heat'), words = (f: Found) => f.list.map((a) => a.words);
  assert.deepEqual(words(told[told.length - 1]), words(all)); assert.ok(told.length > 1 && !told[0].done && told[0].list.length === 1); assert.equal(told[0].list[0].words, all.list[0].words, 'what was shown first stays first');
  let n = 0; await look(STARTER, CONTRACT, 'heat', { slice: 1, rest: 0, tell: () => n++, wanted: () => false }); assert.equal(n, 0);
});

test('the words of an advice', () => {
  const a = (o: Partial<Advice>) => ({ mass: 0, cost: 0, days: 0, lost: [0.01, 0.01] as [number, number], breaks: [], worse: [], meets: [], ...o }) as Advice, q = { key: 'heat', label: 'Case behind insulation', value: '192 °C', limit: '≤ 180 °C' };
  assert.equal(sayPrice(a({ mass: 0.4921, cost: 23 })), '+0.5 kg, +£20'); assert.equal(sayPrice(a({ mass: -0.0483, cost: -1204, days: 1 })), '−0.05 kg, −£1,200, +1 day'); assert.equal(sayPrice(a({ mass: 12.34, days: -2.2 })), '+12.3 kg, −2 days'); assert.equal(sayPrice(a({})), 'Mass, cost and days stay the same'); assert.equal(sayPrice(a({ lost: [0.01, 0.0104] })), 'Mass, cost and days stay the same');
  assert.match(sayPrice(a({ lost: [0.01, 0.1] })), /^1 in 10 lost, not 1 in 100$/); assert.deepEqual(sayOthers(a({ breaks: [q], meets: ['Total impulse', 'Burst ÷ maximum expected'] })), [{ text: 'Total impulse and Burst ÷ maximum expected are met too.', bad: false }, { text: 'Then not met: Case behind insulation, 192 °C (≤ 180 °C).', bad: true }]);
  assert.equal(sayChange(STARTER, { ...STARTER, wall: 1 }), 'Wall 0.8 → 1 mm'); assert.match(sayChange(STARTER, { ...STARTER, propellant: 'b' }), /^Propellant A → B/); assert.equal(sayChange(STARTER, { ...STARTER, insulation: 1.4, endInsulation: 7.6 }), 'Insulation 1.2 → 1.4 mm, at the ends 6.5 → 7.6 mm');
});
