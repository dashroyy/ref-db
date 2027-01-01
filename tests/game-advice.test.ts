// "Is one change enough?": the demonstration and the nine contracts of the campaign, line by line. The generated orders are in game-advice-orders.test.ts.
import test from 'node:test';
import { ONE_STAR } from './game-samples.ts';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { adviceFor, look, once, rowId, rowsOf, wayOf, whyNot, type Advice, type Found, type Near } from '../src/lib/game/advice.ts';
import { CONTRACT, review, toContract } from '../src/lib/game/contract.ts';
import { MISSIONS } from '../src/lib/game/missions.ts';
import { lessonOfLine } from '../src/lib/game/next.ts';
import { startFor } from '../src/lib/game/orders.ts';
import { NO_TELL, answerTo, sameNumbers } from './game-advised.ts';

const STARTER = toContract(startFor(CONTRACT)).design;

test('the search reads a line as the check does', () => { sameNumbers(STARTER, CONTRACT); for (const m of MISSIONS) { sameNumbers(m.draft, m.order); sameNumbers(m.chief, m.order); } });

test('the demonstration: both lines have more than one good answer', () => {
  const missed = review(STARTER).checks.filter((c) => !c.pass).map((c) => c.key); assert.deepEqual(missed, ['burst', 'heat']);
  for (const key of missed) { const f = answerTo(STARTER, CONTRACT, key); assert.ok(f.list.length >= 2, key); assert.ok(f.list.every((a) => !a.breaks.length), key); } assert.equal(answerTo(STARTER, CONTRACT, 'burst').list[0].kind, 'wall', 'the wall comes first');
  const met = adviceFor(STARTER, CONTRACT, 'impulse'); assert.deepEqual([met.list.length, met.near, met.done], [0, null, true], 'a line that is met has no answer'); assert.ok(adviceFor(STARTER, CONTRACT, 'nothing').done);
});

for (const m of MISSIONS) test(`campaign, ${m.name}: every row in an answer is enough, as it says`, () => {
  const missed = review(m.draft, undefined, m.order).checks.filter((c) => !c.pass); for (const c of missed) { const f = answerTo(m.draft, m.order, c.key); assert.ok(f.list.length || f.near || f.burst || lessonOfLine(c.key), `${c.key}: a row, or a lesson`); }
});

test('a row has one link in a line, however many ways lead over it', () => {
  const r = (part: string, key: string) => ({ part, key }) as { part: 'case'; key: string }; assert.deepEqual(once([r('case', 'wall'), r('throat', 'throatD'), r('case', 'wall')]).map(rowId), ['case wall', 'throat throatD']); assert.deepEqual(once([r('case', 'wall'), r('case', 'look')], [r('case', 'wall')]).map(rowId), ['case look']);
  const page = readFileSync(new URL('../src/game/advise.ts', import.meta.url), 'utf8'); assert.match(page, /\.\.\.once\(names\)\.map\(/); assert.ok(!/name = \(r: Row\) => textLink/.test(page), 'a row that is named again is no second link');
});

test('with pauses the answer is the same, the first one comes early, and nobody waits for a motor that has gone', async () => {
  const told: Found[] = []; await look(STARTER, CONTRACT, 'heat', { slice: 5, rest: 0, tell: (f) => told.push(f), wanted: () => true }); const all = adviceFor(STARTER, CONTRACT, 'heat'), kinds = (f: Found) => f.list.map((a) => a.kind);
  assert.deepEqual(kinds(told[told.length - 1]), kinds(all)); assert.ok(told.length > 1 && !told[0].done && told[0].list.length === 1); assert.equal(told[0].list[0].kind, all.list[0].kind, 'what was shown first stays first');
  let n = 0; await look(STARTER, CONTRACT, 'heat', { slice: 1, rest: 0, tell: () => n++, wanted: () => false }); assert.equal(n, 0);
});

test('the words of an answer', () => {
  const a = (kind: string, d: Partial<typeof STARTER>, o: Partial<Advice> = {}) => wayOf(STARTER, { d: { ...STARTER, ...d }, kind, breaks: [], worse: [], meets: [], ...o }), q = { key: 'heat', label: 'Case behind insulation' };
  assert.deepEqual(a('wall', { wall: 1 }).rows.map((r) => [r.label, r.now]), [['Wall', '0.8 mm']]); assert.equal(a('wall', { wall: 1 }).note, ''); assert.equal(a('length', { throatD: 50 }).note, 'with the nozzle resized to keep the pressure'); assert.deepEqual(rowsOf('cover', STARTER).map((r) => r.label), ['Insulation', 'Insulation at the ends'], 'two rows that go together are both named');
  assert.equal(a('wall', {}, { breaks: [q], meets: ['Total impulse', 'Burst'] }).note, 'but then “Case behind insulation” is missed, meets “Total impulse” and “Burst” too'); assert.equal(rowsOf('route', STARTER)[0].make, 'route'); assert.deepEqual(['caseMat', 'insul', 'contour'].map((k) => rowsOf(k, STARTER)[0].label), ['Case material', 'Insulation material', 'Cone shape']);
});

test('where one change is not enough, one sentence says why, from what the search found', () => {
  const HEAT = { key: 'heat', label: 'Case behind insulation' }, PORT = { key: 'port', label: 'Port ÷ throat area' }, f = (o: Partial<Found>): Found => ({ key: 'burst', list: [], near: null, burst: false, done: true, ...o }), near = (o: Partial<Near>): Near => ({ d: STARTER, kind: 'wall', breaks: [], worse: [], meets: [], stop: null, left: 0.5, ...o });
  assert.equal(whyNot(f({ near: near({ stop: PORT }) })), 'It closes about half of the gap, and then it would cost “Port ÷ throat area”: the two lines pull against each other.'); assert.equal(whyNot(f({ near: near({ left: 0.2 }) })), 'It closes most of the gap, and that is as far as it goes alone.'); assert.match(whyNot(f({ near: near({ left: 0.65 }) })), /^It closes a part of the gap,/);
  assert.equal(whyNot(f({ near: near({ left: 0, breaks: [HEAT] }) })), 'The two lines pull against each other.'); assert.equal(whyNot(f({ near: near({ left: 0, breaks: [HEAT], worse: [PORT] }) })), 'These lines pull against each other.');
  assert.equal(whyNot(f({ none: { why: 'price', lines: [HEAT, PORT] } })), 'What would bring it close costs “Case behind insulation” and “Port ÷ throat area”: the lines pull against each other.'); assert.equal(whyNot(f({ none: { why: 'short' } })), 'Even the best one closes only a small part of the gap.'); assert.equal(whyNot(f({ none: { why: 'still' } })), 'No row alone brings this line closer.');
  for (const no of [f({ done: false, none: { why: 'short' } }), f({ burst: true, none: { why: 'short' } }), f({ list: [near({})], none: { why: 'short' } }), f({})]) assert.equal(whyNot(no), '', 'nothing to add while it looks, after a burst, or when a row is enough');
  for (const left of [0, 0.1, 0.34, 0.36, 0.59, 0.61, 0.69]) for (const stop of [null, PORT]) for (const breaks of [[], [HEAT]]) { const s = whyNot(f({ near: near({ left, stop, breaks }) })).replaceAll('“Port ÷ throat area”', 'X'); assert.doesNotMatch(s, NO_TELL, s); assert.ok(s.split(' ').length <= 20, s); }
  // the second contract of the campaign as it came until January 2027: no single change brings the boost near. (Until version 6 a charge that burns on its end only seemed to, because its small throat opened fast and the thrust fell.) With an insert
  // that does wear fast it still does so, at the price of three other lines, and the sentence names them
  const m = { order: MISSIONS.find((q) => q.code === 'c-2')!.order, draft: ONE_STAR }, boost = answerTo(m.draft, m.order, 'boost'); assert.deepEqual([boost.list.length, boost.near, boost.none?.why], [0, null, 'short']); assert.equal(whyNot(boost), 'Even the best one closes only a small part of the gap.');
  const soft = answerTo({ ...m.draft, insert: 'moulded' }, m.order, 'boost'); assert.deepEqual([soft.list.length, soft.near], [0, null]); assert.equal(soft.none?.why, 'price'); assert.match(whyNot(soft), /^What would bring it close costs “[^”]+”(, “[^”]+”)*( and “[^”]+”)?: the lines pull against each other\.$/);
  const page = readFileSync(new URL('../src/game/advise.ts', import.meta.url), 'utf8'); assert.match(page, /const why = whyNot\(f\);/); assert.match(page, /`No single change is enough, and none comes near\.\$\{why && ` \$\{why\}`\} It takes two or more together\.`/); assert.ok(!/Further on it would cost/.test(page), 'the sentence of the search says what stops it');
});
