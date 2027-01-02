// Level 4, for experts: its orders come from their codes like the others, each can be met by its rival's motor and by another one, its rival has picked its own best case and checks, and three rules of the score are stricter there.
// Levels 1 to 3 stay as they are: tests/game-orders.test.ts and tests/game-options.test.ts hold their draws and their digest.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { newCareer, readCareer, record, type Done } from '../src/lib/game/career.ts';
import { CONTRACT, bidOf, burnBackOf, deliver, review, type Order } from '../src/lib/game/contract.ts';
import { aboutOf, drawOrder } from '../src/lib/game/desk.ts';
import { slotNear } from '../src/lib/game/league.ts';
import { makeOf } from '../src/lib/game/make.ts';
import { MISSIONS } from '../src/lib/game/missions.ts';
import { onBench } from '../src/lib/game/next.ts';
import { BRIEFS, GENERATOR, LEVELS, alsoMeets, briefOf, codeFor, demandsIn, expertOf, offersOf, readCode, type BriefKey, type Level } from '../src/lib/game/orders.ts';
import { LOST, MEDALS, RULES, STRICT_HERE, STRICT_NOTE, STRICT_RULES, STRICT_SHALL, compare, isStrict, medalFor, medalOf, strictSays, tally, weighed, type ScoreLine } from '../src/lib/game/score.ts';
import { COUNTS, sameShop, withMachines } from '../src/lib/game/workshop.ts';

const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'), count = (s: string) => s.split(/\s+/).filter((w) => /[a-z0-9]/i.test(w)).length;

test('a code of level 4 goes out and comes back, the board has one such offer beside the three, and the weekly table never asks for one', () => {
  for (const s of [0, 1, 35, 36, 36 ** 5 - 1]) { const c = codeFor(4, s); assert.match(c, /^4-[0-9a-z]{5}$/); assert.deepEqual(readCode(c), { level: 4, seed: s }); assert.deepEqual(readCode(`https://rocketengdatabase.com/game/#c=${c}`), { level: 4, seed: s }); } assert.equal(readCode('5-00001'), null);
  for (const seed of [1, 7, 12345, 2 ** 30]) { const three = offersOf(seed), x = expertOf(seed); assert.deepEqual(three.map((q) => q.level), [1, 2, 3], 'the three offers are those of before'); assert.equal(x.level, 4); assert.ok(!three.some((q) => briefOf(q.level, q.seed) === briefOf(4, x.seed)), 'of another kind than the three'); assert.deepEqual(expertOf(seed), x); }
  // it asks what level 3 asks: the lines that a level adds hold no good motor back, so more of them would only be more to read
  for (const k of Object.keys(BRIEFS) as BriefKey[]) assert.equal(demandsIn(4, BRIEFS[k]), demandsIn(3, BRIEFS[k]), k); assert.equal(LEVELS[4].slack, LEVELS[3].slack); assert.match(aboutOf(4, 5), /^For experts: .*\. (One|Two|Three|Four) extra demands?\.$/);
  // the seven contracts of a week are of levels 1 to 3, so the table of the week neither asks for a result of level 4 nor takes one: the service needs no change
  for (const day of ['2027-01-04', '2027-01-07', '2027-03-21']) for (const s of [1, 2, 3]) assert.equal(slotNear(codeFor(4, s), Date.parse(`${day}T12:00:00Z`)), null);
});

/** The draw that makes each of the first 200 orders of level 4. Version 8, which reads the hot strength of the site, moved some of them: their rival had a case of 7075, 17-4PH or magnesium. Version 9 moved 35: the ring at the nozzle end has a limit, some cases have more routes, and a flange has bolts for what it adds by prying. A page keeps that number with the version of the generator, so if these change, raise GENERATOR in orders.ts, as for the other levels. */
const DRAWS: number[] = [12, 3, 4, 8, 3, 1, 20, 6, 2, 2, 1, 1, 2, 10, 10, 3, 1, 3, 23, 1, 4, 1, 3, 22, 1, 6, 4, 2, 7, 2, 7, 3, 3, 3, 6, 13, 2, 1, 6, 4, 2, 2, 4, 1, 3, 4, 4, 2, 1, 7, 4, 3, 2, 1, 1, 5, 5, 2, 2, 1, 2, 4, 4, 1, 2, 5, 1, 1, 2, 5, 1, 1, 2, 6, 2, 10, 3, 3, 1, 9, 1, 2, 1, 4, 3, 3, 2, 4, 2, 1, 5, 1, 3, 16, 1, 2, 2, 5, 4, 9, 1, 2, 4, 21, 3, 8, 5, 6, 2, 1, 5, 1, 1, 9, 2, 1, 1, 4, 1, 19, 1, 1, 1, 5, 4, 1, 3, 2, 3, 7, 1, 1, 2, 1, 1, 3, 8, 18, 2, 2, 1, 2, 1, 5, 6, 3, 3, 2, 1, 3, 1, 7, 4, 1, 1, 1, 7, 14, 12, 4, 17, 1, 2, 8, 6, 4, 3, 3, 2, 4, 15, 1, 1, 3, 3, 7, 1, 3, 7, 2, 2, 1, 13, 4, 4, 1, 4, 2, 6, 3, 8, 2, 7, 13, 1, 6, 1, 6, 4, 8];
const FIRST: Order[] = [];
test('two hundred orders of level 4 are sound: each comes from its draw, its rival meets every line and bids as a player would, and a motor in another material meets every line too', () => {
  assert.equal(GENERATOR, 9); assert.equal(DRAWS.length, 200); const kinds = new Set<string>(), cases = new Set<string>(), plans = new Set<string>();
  DRAWS.forEach((from, i) => {
    const seed = i + 1, { o, n } = drawOrder(4, seed, from), at = `${o.code} ${o.brief}`, d = o.rival.design, m = makeOf(d); assert.equal(n, from, `${at}: it comes from another draw now`); assert.equal(o.level, 4); assert.equal(o.code, codeFor(4, seed));
    assert.deepEqual(review(d, burnBackOf(d), o).checks.filter((c) => !c.pass).map((c) => c.key), [], `${at}: the rival misses a line`);
    const b = bidOf(d, o); assert.deepEqual({ mass: b.mass, cost: b.cost, days: b.days, lost: b.lost }, { mass: o.rival.mass, cost: o.rival.cost, days: o.rival.days, lost: o.rival.lost }, `${at}: the rival's numbers are those of its motor at a player's bench`); assert.ok(Math.abs(weighed(compare(o, b)) - 50) < 1e-9, at);
    assert.ok(o.rival.lost >= LOST.rival[0] && o.rival.lost <= LOST.rival[1], `${at}: ${o.rival.lost} lost, outside what the score counts for a rival`);
    const e = alsoMeets(o); assert.ok(e, `${at}: no other motor meets every line`); assert.notEqual(e.caseMat ?? 'd6ac', d.caseMat ?? 'd6ac', `${at}: the other motor is of another material`); assert.equal(e.caseOd, o.od); assert.deepEqual(review(e, burnBackOf(e), o).checks.filter((c) => !c.pass).map((c) => c.key), [], `${at}: the other motor`);
    assert.equal(o.extra.length, demandsIn(3, BRIEFS[o.brief as BriefKey]), at); assert.equal(Object.values(o.weights).reduce((a, v) => a + v, 0), 100); kinds.add(o.brief); cases.add(`${d.caseMat}/${m.route}`); plans.add(`${m.look}/${m.proof}/${m.charge}`); if (i < 30) FIRST.push(o);
  });
  assert.equal(kinds.size, 12, 'every kind of order comes up'); assert.ok(cases.size >= 8, [...cases].join()); assert.ok(plans.size >= 6, `the rival chooses its checks: ${[...plans].join()}`);
});

test('the rival of level 4 has chosen its case: the first other plain case that meets the lines, which beats a rival of levels 1 to 3 by construction, loses to it more often than not', () => {
  assert.equal(FIRST.length, 30, 'the test before this one draws them'); const points = FIRST.map((o) => weighed(compare(o, bidOf(alsoMeets(o)!, o)))).sort((a, b) => a - b);
  assert.ok(points[15] < 50, `the middle one of 30 has ${points[15].toFixed(1)} points against the rival`); assert.ok(points[29] < 80, `the best of them has ${points[29].toFixed(1)}`);
});

const lines = (better: boolean[]): ScoreLine[] => compare(CONTRACT, { ...CONTRACT.rival }).map((l, i) => ({ ...l, better: better[i] })), ALL = lines([true, true, true, true]), THREE = lines([true, true, false, true]);
test('at level 4 a lost motor keeps the medal at silver and platinum takes all four lines; below level 4 the points alone decide, as ever', () => {
  for (const level of [0, 1, 2, 3] as Level[]) { assert.equal(isStrict({ level }), false); for (let t = 0; t <= 100; t++) for (const lost of [0, 1, 3]) for (const l of [ALL, THREE]) assert.equal(medalOf({ level }, t, l, lost), medalFor(t)); assert.equal(strictSays({ level }, { total: 85, lines: ALL }, 1), null); }
  const L4 = { level: 4 as Level }; assert.equal(isStrict(L4), true);
  for (let t = 0; t <= 100; t++) { const by = medalFor(t); assert.equal(medalOf(L4, t, ALL), by, 'a whole batch that beats the rival everywhere: by its points'); assert.equal(medalOf(L4, t, THREE), by === 'platinum' ? 'gold' : by); for (const lost of [1, 2]) for (const l of [ALL, THREE]) assert.equal(medalOf(L4, t, l, lost), by === 'bronze' ? 'bronze' : 'silver'); }
  // the same batch at level 3 and at level 4, through the score itself: every line far better than the rival, a perfect call, and one of eight motors lost
  const o3: Order = { ...CONTRACT, level: 3 }, o4: Order = { ...CONTRACT, level: 4 }, r = CONTRACT.rival, bid = { mass: 0.8 * r.mass, cost: 0.7 * r.cost, days: 0.7 * r.days, lost: 0.001 }, whole = { lost: 0, qty: 80 }, one = { lost: 10, qty: 80 }; // a tenth of them before version 8; without the count of the first lot every lost motor counts at level 4
  for (const o of [o3, o4]) { const s = tally(o, { pass: true, bid, call: 100, ended: whole }); assert.equal(s.total, 100); assert.equal(s.medal, 'platinum'); assert.equal(tally(o, { pass: true, bid, call: 100 }).medal, 'platinum', 'before the batch is fired'); }
  const a = tally(o3, { pass: true, bid, call: 100, ended: one }), b = tally(o4, { pass: true, bid, call: 100, ended: one }); assert.equal(a.state, 'accepted'); assert.equal(a.total, b.total, 'the points are the same'); assert.equal(a.total, 91); assert.equal(a.medal, 'gold'); assert.equal(b.medal, 'silver');
  assert.equal(tally(o4, { pass: true, bid, call: 100, ended: { lost: 11, qty: 80 } }).medal, null, 'one more than the customer takes: sent back, as at every level');
  // 94 points and more with one line that is no better than the rival's: a customer who hardly counts the weight
  const light: Order = { ...o4, weights: { mass: 5, cost: 15, days: 55, reliability: 25 } }, heavy = { ...bid, mass: r.mass }, c = tally(light, { pass: true, bid: heavy, call: 100, ended: whole }); assert.ok(c.total >= 94, String(c.total)); assert.equal(c.medal, 'gold'); assert.equal(tally({ ...light, level: 3 }, { pass: true, bid: heavy, call: 100, ended: whole }).medal, 'platinum');
});

test('the report of a level-4 batch says why a medal was held back, and its goal for the next medal follows the same rules', () => {
  const L4 = { level: 4 as Level }, at = (total: number, l: ScoreLine[], lost: number) => strictSays(L4, { total, lines: l }, lost)!;
  assert.deepEqual(at(85, ALL, 1), { held: 'One motor of the first lot was lost. At level 4 that keeps the medal at silver: these 85 points would otherwise be gold.', ahead: 'Gold takes a first lot with no motor lost' });
  assert.match(at(96, ALL, 2).held, /^2 motors of the first lot were lost\. .* these 96 points would otherwise be platinum\.$/); assert.deepEqual(at(70, ALL, 1), { held: '', ahead: 'Gold takes a first lot with no motor lost, and 10 more points' }); assert.deepEqual(at(41, ALL, 1), { held: '', ahead: '19 more for silver' });
  assert.deepEqual(at(41, ALL, 0), { held: '', ahead: '19 more for silver' }); assert.deepEqual(at(63, THREE, 0), { held: '', ahead: '17 more for gold' }); assert.deepEqual(at(85, ALL, 0), { held: '', ahead: '9 more for platinum' });
  assert.deepEqual(at(85, THREE, 0), { held: '', ahead: '9 more for platinum, and a better number than the rival on delivery too' }); assert.deepEqual(at(97, ALL, 0), { held: '', ahead: '' });
  assert.deepEqual(at(95, THREE, 0), { held: 'At level 4 platinum also takes a better number than the rival on all four lines. Here the rival is still ahead on delivery.', ahead: 'Platinum takes a better number than the rival on delivery too' }); assert.match(at(95, lines([false, true, false, true]), 0).ahead, /on weight and delivery too$/);
  for (let t = 0; t <= 100; t++) for (const lost of [0, 1]) for (const l of [ALL, THREE]) { const s = at(t, l, lost), is = medalOf(L4, t, l, lost); assert.equal(!!s.held, is !== medalFor(t), `${t} ${lost}: it says why exactly when the medal is not that of the points`); assert.equal(s.ahead === '', is === 'platinum'); assert.doesNotMatch(s.held + s.ahead, /undefined|NaN| 0 more/); }
  // the page: under the medal, and the words of levels 1 to 3 stay
  const rack = src('game/rack.ts'); assert.match(rack, /const strict = took \? strictSays\(lot\.order, s, lost\.filter\(\(q\) => inFirstLot\(q\.i, shots\.length\)\)\.length\) : null;/); assert.match(rack, /strict\?\.held \? \[h\('p', \{ className: 'decided held', 'data-k': 'held' \}/);
});

const done = (code: string, total: number, medal: Done['medal'], when = '2027-01-02T10:00:00.000Z'): Done => ({ code, title: 'A motor', customer: 'tessaly', level: +code[0] || 0, total, medal, when, v: GENERATOR });
test('a career keeps a result of level 4 like any other, an old career loads unchanged, and at level 4 a better medal beats more points', () => {
  let c = record(newCareer(), done('4-00007', 86, 'silver')); c = record(c, done('4-00007', 82, 'gold', '2027-01-03T10:00:00.000Z')); assert.deepEqual(c.done.map((q) => [q.code, q.level, q.total, q.medal]), [['4-00007', 4, 82, 'gold']], 'gold without a lost motor is the better result, with fewer points');
  c = record(c, done('4-00007', 90, 'silver', '2027-01-04T10:00:00.000Z')); assert.deepEqual([c.done[0].total, c.done[0].medal], [82, 'gold']); c = record(c, done('4-00007', 85, 'gold', '2027-01-05T10:00:00.000Z')); assert.deepEqual([c.done[0].total, c.done[0].medal], [85, 'gold']);
  let e = record(newCareer(), done('3-00007', 86, 'gold')); e = record(e, done('3-00007', 82, 'gold', '2027-01-03T10:00:00.000Z')); assert.equal(e.done[0].total, 86, 'below level 4 the points decide, as ever');
  const both = record(c, done('2-0000a', 71, 'silver')), back = readCareer(JSON.stringify(both)); assert.deepEqual(back.done.map((q) => [q.code, q.level, q.total, q.medal]), [['4-00007', 4, 85, 'gold'], ['2-0000a', 2, 71, 'silver']], 'out of the store again');
  const old = JSON.stringify(e); assert.deepEqual(readCareer(old), e, 'a career from before level 4');
  // on the bench again: the goal is not points where the points were there
  const held = record(newCareer(), done('4-0000b', 86, 'silver')); assert.equal(onBench(held, '4-0000b', '2027-01-06')!.say, 'Delivered: 86 points, silver. Gold takes a first lot with no motor lost.'); assert.equal(onBench(record(newCareer(), done('4-0000b', 95, 'gold')), '4-0000b', '2027-01-06')!.say, 'Delivered: 95 points, gold. Platinum takes a better number than the rival on all four.');
  assert.equal(onBench(record(newCareer(), done('4-0000b', 70, 'silver')), '4-0000b', '2027-01-06')!.say, 'Delivered: 70 points, silver. 10 more for gold.'); assert.equal(onBench(record(newCareer(), done('3-0000b', 86, 'gold')), '3-0000b', '2027-01-06')!.say, 'Delivered: 86 points, gold. 8 more for platinum.');
});

test('bought machines do not count at level 4, as in the campaign, and the workshop and the report say so', () => {
  for (const code of ['4-00001', '4-zzzzz']) assert.equal(sameShop(code), true); for (const code of ['1-00001', '2-00001', '3-00001', '0-demo', 'c-4', 'x-1', 'sandbox', '']) assert.equal(sameShop(code), false, code); assert.match(COUNTS, /The campaign, level 4, the lessons and the weekly table are made in the standard shop/);
  const page = src('game/workshop.ts'); assert.match(page, /floorFor\(what: string\): Floor \| undefined \{ const v = read\(\); if \(sameShop\(what\)\) return undefined;/, 'the bench of a level-4 contract has no machines, whatever is owned'); assert.match(page, /Level 4 is made in the standard shop, like the motor of the rival\./);
  const m = MISSIONS[2], lot = deliver(m.chief, m.order, burnBackOf(m.chief)), says = withMachines(lot, m.order.qty, 0, ['bench'], 'Level 4')!.says; assert.match(says, /^With your machine the same batch would have cost £[\d,]+ instead of £[\d,]+: £[\d,]+ less\. Level 4 is made in the standard shop; in the other contracts it counts\.$/);
  assert.match(src('game/looktest.ts'), /sameShop\(o\.code\) \? \(withMachines\(batch, o\.qty, lost, shop\(\)\.owned, 'Level 4'\)\?\.says \?\? ''\)/);
});

test('what is said about level 4 is short and plain, and stands where a player meets it: the board, the letter, the bench, the window of the score', () => {
  assert.equal(STRICT_RULES.length, 4); for (const r of [...STRICT_RULES, STRICT_NOTE, STRICT_HERE, LEVELS[4].about]) { assert.ok(r.length > 30 && r.length < 260 && !/undefined|NaN|!/.test(r), r); for (const s of r.split(/(?<=[.!?])\s+/)) assert.ok(count(s) <= 34, `${count(s)} words: ${s}`); assert.doesNotMatch(r, /\b(bids?|tender|reliability|batch acceptance|burst factor|impulse|MEOP)\b/i, r); }
  assert.match(STRICT_RULES[1], /the first lot shall have no lost motor\. The first lot is the first tenth of the batch.* with one of them lost the batch gets silver at the most/); assert.match(STRICT_RULES[2], new RegExp(`^For platinum there, the motor shall also beat the rival on all four goals: .* It takes ${MEDALS[0].from} points`)); assert.match(STRICT_RULES[3], /machines that you bought do not count/); assert.equal(RULES.length, 6, 'the six rules of every contract stay six');
  const board = src('game/board.ts'); assert.match(board, /all4 = \[\.\.\.offersOf\(offers\), expertOf\(offers\)\]/, 'the fourth offer, dealt again with the three'); assert.match(board, /rows\(\.\.\.offered\.map\(\(q\) => job\(q, q\.level === fit\?\.level \? fit\.say : q\.level === 4 \? 'Level 4 · for experts' : ''\)\)\)/, 'its row says for whom it is, or that it fits the company'); assert.match(board, /q\.level === 4 \? 'Level 4 · for experts'/); assert.match(board, /\[1, 2, 3, 4\]\.map\(\(n\) => h\('i'/, 'four pips'); assert.match(board, /rulesList\(\), strictList\(\)\)/);
  assert.match(board, /\.\.\.mustsOf\(o, small\), \.\.\.strictBox\(o\)/); assert.match(src('game/letter.ts'), /!isStrict\(o\) \? \[\] : \[h\('div', \{ className: 'expert', 'data-k': 'expert' \}, h\('p', \{\}, h\('b', \{\}, 'Level 4, for experts\. '\), STRICT_NOTE\)/); assert.match(src('game/panel.ts'), /isStrict\(order\) \? \[h\('p', \{ className: 'hint may', 'data-k': 'expert' \}, 'Level 4: for gold, the first lot shall have no lost motor\. Machines that you bought do not count\.'\)\]/);
  // as requirements they have the form of a contract's: one “shall” in one sentence, and a number of its own
  assert.deepEqual(STRICT_SHALL.map((r) => r.id), ['X1', 'X2', 'X3']); for (const r of STRICT_SHALL) { assert.equal((r.shall.match(/\bshall\b/g) ?? []).length, 1, r.shall); assert.match(r.shall, /^[A-Z][^.]*\.$/); assert.doesNotMatch(r.shall, /\b(must|should|will|may)\b/); assert.ok(count(r.shall) <= 20, r.shall); assert.doesNotMatch(r.why ?? '', /\b(shall|must)\b|\.$/); }
  assert.match(src('game/scored.ts'), /isStrict\(o\) \? \[h\('p', \{ className: 'strict', 'data-k': 'strict' \}, h\('b', \{\}, 'This is level 4\. '\), STRICT_HERE\)\]/);
});
