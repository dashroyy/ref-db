// The player's company: names that people type, stores that are broken, money that counts once, weeks over New Year, and careers from before the books.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { record, readCareer, newCareer, rankOf, resultOf, sentOf, shareText, type Career, type Done } from '../src/lib/game/career.ts';
import { MARGIN, SIZES, STANDINGS, bankSays, bestOf, better, booksOf, broughtOf, cleanName, entryOf, growthOf, incomeOf, ledgerOf, madeFor, moneyOf, netOf, payOf, pounds, readCompany, readMoney, readMark, sayWeek, standingOf, standings, titleOf, weekOf, type Money, MONEY, keptOf } from '../src/lib/game/company.ts';
import { PRICE } from '../src/lib/game/cost.ts';
import { CONTRACT, deliver, fireOne } from '../src/lib/game/contract.ts';
import { readLink } from '../src/lib/game/link.ts';
import { stream } from '../src/lib/game/make.ts';
import { SHAPES } from '../src/lib/game/mark.ts';
import { ideaFor } from '../src/lib/game/styles.ts';
import { LONGEST, cleanLetters, lettersOf } from '../src/lib/game/naming.ts';
import { CUSTOMERS, GENERATOR, codeFor, makeOrder } from '../src/lib/game/orders.ts';
import { medalFor, scoreOf, tally, type Score } from '../src/lib/game/score.ts';

const JUNK = [null, undefined, '', 'x', '{', '[]', '3', 'null', '"a"', '{"name":3}', '{"mark":{}}', '[{"name":"a"}]', '\u0000'];
const count = (s: string) => Array.from(new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(s)).length;

test('a name keeps what a person typed and loses what nobody can see', () => {
  for (const s of ['Tarnwick Motors', 'Ågård & Sønner', 'Müller-Öztürk', "O'Brien's", 'Ракета', '火箭公司', 'شركة الصواريخ', 'מנועי רקטה', 'Zażółć 7', '🚀 Works', '👩‍🚀 & Co.', '100% <b>Thrust</b>']) assert.equal(cleanName(s), s, s);
  assert.equal(cleanName('  Two \n\t lines\u2028here '), 'Two lines here'); assert.equal(cleanName('ab\u202Ecd\u2066ef\u2069\u200F\u061Cg'), 'abcdefg'); assert.equal(cleanName('a\u0000b\u0007c\u009Fd\uFEFFe\u00ADf\u200Bg'), 'abcd efg', 'a blank that a browser counts as a space stays one');
  for (const s of ['', '   ', '\u200d\u200c\u200d', '\u3164\uffa0', '\u2800', '\u202e', '\u0301', '\ud800', '\u{e0041}']) assert.equal(cleanName(s), '', JSON.stringify(s)); for (const v of [null, undefined, 3, {}, [], ['a'], true, () => 1]) assert.equal(cleanName(v), '');
  assert.equal(cleanName('A\ud83dB'), 'AB', 'half a character'); assert.equal(cleanName('a\u200d b'), 'a b', 'a joiner that joins nothing'); assert.equal(cleanName('می\u200cخواهم'), 'می\u200cخواهم', 'and one that does');
});

test('a name is cut by characters', () => {
  assert.equal(cleanName('x'.repeat(5000)), 'x'.repeat(LONGEST)); const rockets = cleanName('🚀'.repeat(40)); assert.equal(rockets, '🚀'.repeat(LONGEST)); assert.equal(cleanName('👩‍🚀'.repeat(40)), '👩‍🚀'.repeat(LONGEST)); assert.equal(cleanName('e\u0301'.repeat(40)), 'é'.repeat(LONGEST));
  const tower = cleanName('Z' + '\u0335\u0336\u0337\u0338'.repeat(500) + 'algo'); assert.ok(tower.length <= 8 && tower.endsWith('algo'), tower); assert.equal(cleanName(`${'a'.repeat(27)} b`), 'a'.repeat(27), 'no blank at the end');
  const dice = stream(5, 1); for (let i = 0; i < 3000; i++) { const s = Array.from({ length: Math.floor(60 * dice()) }, () => String.fromCodePoint(Math.floor(dice() * (dice() < 0.5 ? 0x300 : 0x1ffff)))).join(''), n = cleanName(s); assert.ok(count(n) <= LONGEST); assert.equal(cleanName(n), n, `twice is the same as once: ${JSON.stringify(s)}`); assert.ok(!/[\p{Cc}\p{Cs}\u202a-\u202e\u2066-\u2069\u200e\u200f]/u.test(n)); const m = cleanLetters(s); assert.ok(count(m) <= 2 && cleanLetters(m) === m, JSON.stringify([s, m])); }
});

test('the logo of a company', () => {
  assert.deepEqual(['Tarnwick Motors', 'Skerrow', 'corrow & vale', '7 Hills', 'X', '&&&', '', '🚀', 'Ångström works', 'ßen'].map(lettersOf), ['TM', 'SK', 'CV', '7H', 'X', 'RM', 'RM', 'RM', 'ÅW', 'SS']); assert.deepEqual(['Skerrow Systems', 'Brackendale & Sons', 'Wexmoor Castings', 'Smith'].map(lettersOf), ['SK', 'BR', 'WE', 'SM'], 'no pair that nobody would choose'); assert.equal(cleanLetters(' a b c'), 'AB'); assert.equal(cleanLetters(3), '');
  assert.deepEqual(readMark({ text: 'tm', shape: 'nose', hue: 725 }), { text: 'TM', shape: 'nose', hue: 5 }); for (const v of [null, 1, 'x', [], {}, { shape: 'constructor', hue: NaN, text: {} }, { shape: '__proto__', hue: Infinity }]) assert.deepEqual(readMark(v), { text: 'RM', shape: 'plate', hue: 205 });
  for (const k of ['plate', 'disc', 'shield', 'hex', 'nose', 'flag']) assert.ok(Object.hasOwn(SHAPES, k), `the old frame ${k}`); assert.equal(readMark({ hue: -10 }).hue, 350);
});

test('the company out of a store: anything goes in, nothing is thrown', () => {
  for (const s of JUNK) assert.equal(readCompany(s as string), null, String(s)); const c = { name: 'Tarnwick Motors', mark: { text: 'TM', shape: 'hex' as const, hue: 140 }, founded: '2026-12-24' }; assert.deepEqual(readCompany(JSON.stringify(c)), c);
  assert.deepEqual(readCompany('{"name":"  Skerrow\\u202e ","mark":7,"founded":"2026-02-31","x":1}'), { name: 'Skerrow', mark: { text: 'SK', shape: 'plate', hue: 205 }, founded: '' }); const none = readCompany('{"name":""}')!; assert.equal(none.name, ''); assert.equal(titleOf(none), 'Your company'); assert.equal(titleOf(null), 'Your company'); assert.equal(none.mark.text, 'YC');
  const seen = new Set<string>(); for (let i = 0; i < 400; i++) { const q = ideaFor(stream(i, 3)); seen.add(q.name); assert.equal(cleanName(q.name), q.name); assert.deepEqual(readMark(q.mark), q.mark); } assert.ok(seen.size > 80); assert.ok(ideaFor(() => 1).name && ideaFor(() => 0).name);
});

test('weeks: Monday to Sunday in UTC, also over New Year and a leap day', () => {
  const W: [string, string][] = [['2026-12-21', '2026-12-21'], ['2026-12-24', '2026-12-21'], ['2026-12-27', '2026-12-21'], ['2026-12-28', '2026-12-28'], ['2026-12-31', '2026-12-28'], ['2027-01-01', '2026-12-28'], ['2027-01-03', '2026-12-28'], ['2027-01-04', '2027-01-04'], ['2028-02-29', '2028-02-28'], ['1970-01-01', '1969-12-29'], ['2024-12-30', '2024-12-30'], ['2025-01-05', '2024-12-30']]; for (const [d, m] of W) assert.equal(weekOf(d), m, d);
  for (let t = Date.UTC(2020, 0, 1); t < Date.UTC(2030, 0, 1); t += 864e5) { const d = new Date(t).toISOString().slice(0, 10), m = weekOf(d); assert.equal(new Date(m).getUTCDay(), 1); assert.ok(t - Date.parse(m) >= 0 && t - Date.parse(m) < 7 * 864e5); } for (const s of ['', '2026-13-01', '2026-02-30', 'x', '2026-1-1']) assert.throws(() => weekOf(s), RangeError);
  assert.equal(sayWeek('2026-12-21'), '21 to 27 December 2026'); assert.equal(sayWeek('2026-12-28'), '28 December 2026 to 3 January 2027'); assert.equal(sayWeek('2026-06-29'), '29 June to 5 July 2026');
});

// ---- money ----
const bill = (total: number): Record<string, number> => ({ case: total }), at = (day: string) => `${day}T12:00:00.000Z`;
const paid = (total: number, made = 90e3, o: Partial<Money> = {}): Money => ({ pays: 10e3, qty: 10, lost: 0, bill: bill(made), again: 0, taken: true, total, when: at('2026-12-24'), rate: PRICE, v: MONEY /* the scale of version 8: books without it are read tenfold */, ...o });
const done = (code: string, total: number, o: Partial<Done> = {}): Done => ({ code, title: 'Sled motor', customer: 'corrow', level: +code[0], total, medal: medalFor(total), when: at('2026-12-24'), v: GENERATOR, ...o });
const sent = (code: string, made = 100e3) => sentOf({ code, title: 'Sled motor', customer: 'corrow', level: +code[0] as 1 }, paid(0, made, { taken: false, lost: 4 }));

test('what an order pays comes from the order alone, and lies a little above the cost of the rival', () => {
  assert.equal(payOf(CONTRACT), 18540); /* 18,160 for its motors, and since January 2027 a fee of £3,000 for the design, shared over its eight (tests/game-economy.test.ts) */ const o = { rival: { ...CONTRACT.rival, cost: 10e3 }, weights: { mass: 25, cost: 0, days: 25, reliability: 50 } }; assert.equal(payOf(o), 11e3); assert.equal(payOf({ ...o, weights: { ...o.weights, cost: 50 } }), 10300); assert.equal(payOf({ ...o, weights: { ...o.weights, cost: 90 } }), 10e3 * (1 + MARGIN.least));
});

test('the statement of a real batch adds up to the bill of the shop', () => {
  const d = CONTRACT.rival.design, lot = deliver(d), shots = lot.made.units.map((_, i) => fireOne(lot, i)), lost = shots.filter((s) => !s.ok).length, s = scoreOf(CONTRACT, d, null), m = moneyOf(CONTRACT, lot.made.bill, lost, s, Date.UTC(2026, 11, 24));
  assert.ok(m.taken && m.lost === lost && m.qty === 80 && m.total === s.total); assert.ok(Math.abs(madeFor(m) - lot.made.bill.total) < 6); assert.equal(incomeOf(m), 80 * payOf(CONTRACT)); assert.equal(netOf(m), incomeOf(m) - madeFor(m) - m.again);
  const two = moneyOf(CONTRACT, lot.made.bill, 1, s); assert.equal(two.again, Math.round(lot.made.bill.each)); const back = moneyOf(CONTRACT, lot.made.bill, 4, { state: 'rejected', total: 0 }); assert.ok(!back.taken && back.again === 0 && incomeOf(back) === 0); assert.equal(netOf(back), -madeFor(back) + keptOf(back)); assert.equal(keptOf(back), Math.round(madeFor(back) * (1 - 4 / 80)), 'the 76 good motors are kept for the next batch'); assert.equal(pounds(-12345.4), '−£12,345'); assert.equal(pounds(-0.3), '£0');
});

test('the report of a delivery says what the contract brought, with every part that made it so', () => {
  const m = (o: Partial<Money>): Money => ({ pays: 18170, qty: 8, lost: 0, bill: { case: 100000, charge: 37840 }, again: 0, taken: true, total: 50, when: '2026-12-26T00:00:00.000Z', ...o }), sums = (s: string) => [...s.matchAll(/£([\d,]+)/g)].map((q) => +q[1].replace(/,/g, ''));
  assert.deepEqual(broughtOf(m({})), { head: 'This contract brought £7,520.', why: 'The customer paid £145,360, the batch cost £137,840.' }); assert.deepEqual(broughtOf(m({ lost: 1, again: 15130 })), { head: 'This contract lost £7,610.', why: 'The customer paid £145,360, the batch cost £137,840, and a new motor for the one that was lost £15,130.' });
  assert.equal(broughtOf(m({ bill: { case: 146441 } })).why, 'The customer paid £145,360, but the batch cost £146,440.', 'in whole £10, as the bench says its costs'); assert.match(broughtOf(m({ bill: { case: 137141, redone: 9300 } })).why, /but the batch cost £146,440, £9,300 of it for work done again in the shop\.$/); assert.match(broughtOf(m({ bill: { case: 146000, redone: 441 } })).why, /, £440 of it for work done again in the shop\.$/, 'however little it is'); assert.ok(!/shop/.test(broughtOf(m({ bill: { case: 146000, redone: 4 } })).why));
  assert.deepEqual(broughtOf(m({ taken: false, lost: 3 })), { head: 'This contract lost £137,840.', why: 'A batch that is sent back pays nothing, and this one cost £137,840 to make.' }); assert.match(broughtOf(m({ lost: 2, again: 30260 })).why, /2 new motors for those that were lost £30,260\.$/);
  for (const q of [m({}), m({ lost: 1, again: 15130 }), m({ lost: 2, again: 30260 }), m({ bill: { case: 146441 } }), m({ lost: 1, again: 15154, bill: { case: 138036 } })]) { const [paid, cost, again = 0] = sums(broughtOf(q).why), [net] = sums(broughtOf(q).head); assert.equal(Math.abs(paid - cost - again), net, 'the parts add up to the result as it stands there'); assert.ok(Math.abs(paid - cost - again - netOf(q)) <= 10 && [paid, cost, again, net].every((v) => v % 10 === 0), 'and that is the result of the books, to £10'); }
});

test('the report says why the batch did not cost its motors × the cost of one', () => {
  // the delivery of the check of 26 December: 8 motors at £17,050 on paper, a batch of £138,036 with £3,600 of work done again, where the plan had counted on about £1,960
  const m = (o: Partial<Money>): Money => ({ pays: 18170, qty: 8, lost: 1, bill: { case: 27711, look: 2989, insulation: 8818, charge: 37019, nozzle: 14700, closures: 14246, assembly: 28953, redone: 3600 }, again: 15154, taken: true, total: 50, when: '2026-12-26T01:04:31.494Z', ...o }), one = 17045.5, sums = (s: string) => [...s.matchAll(/£([\d,]+)/g)].map((q) => +q[1].replace(/,/g, ''));
  const b = broughtOf(m({}), one); assert.equal(b.head, 'This contract lost £7,830.'); assert.equal(b.why, 'The customer paid £145,360, the batch cost £138,040, and a new motor for the one that was lost £15,150. The batch cost £1,640 more than 8\u00a0×\u00a0£17,050, because more work was done again in the shop than on average.');
  const [, cost, , more, each] = sums(b.why); assert.equal(8 * each + more, cost, 'who multiplies the cost of one as it stands on the page comes to the cost of the batch');
  const less = { ...m({}).bill, redone: 1200 }; assert.match(broughtOf(m({ bill: less }), one).why, /The batch cost £760 less than 8\u00a0×\u00a0£17,050, because less work was done again in the shop than on average\.$/); assert.match(broughtOf(m({ bill: less, taken: false }), one).why, /^A batch that is sent back pays nothing, and this one cost £135,640 to make\. The batch cost £760 less than/);
  const even = { ...m({}).bill, redone: 1930 }; assert.ok(!/shop/.test(broughtOf(m({ bill: even }), one).why), 'as planned to £2: nothing to say'); assert.ok(!/shop/.test(broughtOf(m({ bill: { ...even, redone: 1948 } }), one).why), '£20 more, where the rounded numbers of the page are £20 less: that is rounding, and no work');
  assert.match(broughtOf(m({})).why, /the batch cost £138,040, £3,600 of it for work done again in the shop, and a new motor/, 'without the cost of one: how much of it was done again');
  const page = readFileSync(new URL('../src/game/rack.ts', import.meta.url), 'utf8'); assert.match(page, /firm\(\)\.line\(lot\.order, out\.money, s\.lines\.find\(\(l\) => l\.key === 'cost'\)\?\.yours\)/, 'the report gives the line the cost of one of the bid');
});

test('an order counts once in the books, with its best result, and cannot be farmed', () => {
  let c = newCareer(); for (let i = 0; i < 20; i++) c = record(c, done('2-aaaaa', 60, { money: paid(60) })); let b = booksOf(c); assert.deepEqual([b.contracts, b.turnover, b.result, b.delivered], [1, 100e3, 10e3, 10]);
  c = record(c, done('2-aaaaa', 50, { money: paid(50, 50e3) })); assert.equal(booksOf(c).result, 10e3, 'a poorer score with more money changes nothing'); c = record(c, done('2-aaaaa', 60, { money: paid(60, 80e3) })); assert.equal(booksOf(c).result, 20e3, 'the same score for less money does'); c = record(c, done('2-aaaaa', 75, { money: paid(75, 95e3) })); assert.equal(booksOf(c).result, 5e3, 'the best score stands, also when it cost more'); assert.equal(c.done.length, 1);
  const taken = booksOf(c).result; c = record(c, sent('2-aaaaa')); assert.equal(c.back!.length, 1, 'a batch that is sent back after one was taken costs too'); assert.ok(booksOf(c).result < taken, 'every batch that comes back stays in the books, since version 8: before, sending a careless design again until it was taken paid'); assert.equal(record(c, sent('2-aaaaa')).back!.length, 1, 'the same batch, told twice, counts once'); assert.deepEqual(readCareer(JSON.stringify(c)), c);
});

test('a batch that was sent back pays nothing, stands as a loss, and stays when the order is delivered', () => {
  let c = record(newCareer(), sent('1-bbbbb', 120e3)); assert.equal(c.done.length, 0); assert.equal(booksOf(c).result, -120e3); c = record(c, sent('1-bbbbb', 150e3)); assert.equal(booksOf(c).result, -270e3, 'a second batch that comes back costs again'); c = record(c, sent('1-bbbbb', 90e3)); assert.equal(booksOf(c).result, -360e3); assert.equal(c.back!.length, 3); assert.equal(booksOf(c).lost, 12); assert.equal(booksOf(c).back, 3);
  assert.deepEqual(readCareer(JSON.stringify(c)), c); assert.equal(rankOf(c).count, 0); assert.equal(c.streak.n, 0); assert.ok(bankSays(booksOf(c)).length > 10); assert.match(standingOf(c, 'corrow').say, /sent back/);
  const d = record(c, done('1-bbbbb', 58, { money: paid(58) })); assert.equal(d.back!.length, 3, 'the delivery does not wipe them'); assert.equal(booksOf(d).result, 10e3 - 360e3); assert.ok(bankSays(booksOf(d)).length > 10); assert.equal(ledgerOf(d).length, 4);
});

test('the company cannot end: in the red there is a letter from the bank and nothing else', () => { let c = newCareer(); for (let i = 0; i < 30; i++) { c = record(c, sent(codeFor(3, i), 1e6)); assert.ok(bankSays(booksOf(c))); } assert.equal(booksOf(c).result, -30e6); assert.equal(growthOf(c).index, 0); for (const r of [-1, -20e3, -90e3]) assert.ok(bankSays({ ...booksOf(newCareer()), turnover: 100e3, result: r })); assert.equal(bankSays(booksOf(newCareer())), ''); });

const OLD = JSON.stringify({ done: [{ code: '0-demo', title: 'Boost motor, demonstration batch', customer: 'halden', level: 0, total: 71, medal: 'gold', when: '2026-12-20T10:00:00.000Z' }, { code: '2-0k3f9', title: 'Sled motor', customer: 'corrow', level: 2, total: 88, medal: 'platinum', when: '2026-12-22T10:00:00.000Z', daily: '2026-12-22', v: 2 }, { code: '3-abcde', title: 'Late order', customer: 'osmund', level: 3, total: 40, medal: 'bronze', when: '2026-12-23T10:00:00.000Z', v: 3 }], streak: { n: 1, best: 4, last: '2026-12-22' } });

test('a career from before the books keeps every byte, and its results have no money instead of 0', () => {
  const c = readCareer(OLD); assert.equal(JSON.stringify(c), OLD); assert.ok(ledgerOf(c).every((e) => e.money === null)); const b = booksOf(c); assert.deepEqual([b.contracts, b.before, b.turnover, b.result], [0, 3, 0, 0]); assert.equal(growthOf(c).index, 1, 'its contracts count for the size'); assert.equal(standingOf(c, 'corrow').say, 'Asks you for an offer');
  // the same number again: it was drawn anew since, so it is another contract. The old medal stays as it was, and the new delivery has a line of its own
  const was = c.done[1], n = record(c, done('2-0k3f9', 60, { money: paid(60) })); assert.equal(n.done[1], was); assert.equal(n.done.length, 4); assert.equal(n.done[3].total, 60); assert.equal(n.done[3].money!.total, 60); assert.equal(booksOf(n).result, 10e3); assert.equal(booksOf(n).before, 3); assert.deepEqual(readCareer(JSON.stringify(n)), n);
  const m = record(c, sent('2-0k3f9')); assert.equal(booksOf(m).back, 1); assert.equal(m.done[1], c.done[1]); assert.equal(ledgerOf(m).length, 4); assert.deepEqual(readCareer(JSON.stringify(m)), m);
});

test('broken money, weeks and lists are left out, and the results stay', () => {
  const base = done('1-ccccc', 70), store = (o: object, more: object = {}) => readCareer(JSON.stringify({ done: [{ ...base, ...o }], streak: { n: 0, best: 0, last: '' }, ...more }));
  for (const money of [null, 1, 'x', [], {}, { ...paid(70), qty: 0 }, { ...paid(70), qty: -3 }, { ...paid(70), lost: 11 }, { ...paid(70), pays: null }, { ...paid(70), pays: 1e99 }, { ...paid(70), bill: null }, { ...paid(70), bill: { case: 'x' } }, { ...paid(70), when: 'soon' }, { ...paid(70), when: '+275760-09-13T00:00:00.000Z' }, { ...paid(70), taken: false }]) assert.deepEqual(store({ money }).done, [base], JSON.stringify(money));
  assert.deepEqual(store({ money: { ...paid(70), extra: 1, bill: { case: 5, __proto__x: 4, other: 3 } } }).done[0].money!.bill, { case: 5 }); for (const week of [1, {}, { total: 50, medal: 'tin', when: at('2026-12-24') }, { total: 500, medal: 'gold', when: at('2026-12-24') }, { total: 50, medal: 'gold', when: '' }]) assert.deepEqual(store({ week }).done, [base]);
  for (const back of [1, {}, [1, null, {}], [{ code: 'x', money: paid(0) }], [sent('1-zzzzz')].map((s) => ({ ...s, money: { ...s.money, taken: true } }))]) assert.ok(!('back' in store({}, { back }))); const far = store({ when: '+275760-09-13T00:00:00.000Z' }); assert.equal(bestOf(far).length, 1); assert.equal(bestOf(far, '2026-12-21').length, 0);
  for (const s of JUNK) { const c = readCareer(s as string); assert.deepEqual(booksOf(c), booksOf(newCareer())); assert.equal(standings(c).length, Object.keys(CUSTOMERS).length); assert.deepEqual(bestOf(c), []); }
});

test('the best five of the week and of all time', () => {
  let c = newCareer(); const put = (code: string, total: number, when: string) => { c = record(c, done(code, total, { when })); }, week = '2026-12-28', tell = (m?: string) => bestOf(c, m).map((b) => `${b.code} ${b.total}`);
  put('1-aaaaa', 90, '2026-12-27T23:59:59.999Z'); put('1-bbbbb', 50, '2026-12-28T00:00:00.000Z'); put('1-ccccc', 60, '2027-01-03T23:59:59.999Z'); put('1-ddddd', 95, '2027-01-04T00:00:00.000Z'); assert.deepEqual(tell(week), ['1-ccccc 60', '1-bbbbb 50']); assert.deepEqual(tell(), ['1-ddddd 95', '1-aaaaa 90', '1-ccccc 60', '1-bbbbb 50']);
  // an old order again, not as good as before: it counts for its week, and the best of all stays
  put('1-aaaaa', 70, '2026-12-30T10:00:00.000Z'); put('1-aaaaa', 65, '2026-12-31T10:00:00.000Z'); assert.deepEqual(tell(week), ['1-aaaaa 70', '1-ccccc 60', '1-bbbbb 50']); put('1-aaaaa', 80, '2027-01-01T10:00:00.000Z'); assert.equal(tell(week)[0], '1-aaaaa 80'); assert.equal(tell()[1], '1-aaaaa 90'); assert.deepEqual(readCareer(JSON.stringify(c)), c); put('1-aaaaa', 99, '2027-01-02T10:00:00.000Z'); assert.equal(c.done[0].week, undefined); assert.equal(tell()[0], '1-aaaaa 99'); assert.equal(tell(week)[0], '1-aaaaa 99');
  for (let i = 0; i < 9; i++) put(codeFor(2, i), 60 + i, '2027-01-02T10:00:00.000Z'); assert.equal(tell(week).length, 5); assert.equal(new Set(bestOf(c, week).map((b) => b.code)).size, 5); assert.deepEqual(tell('2026-12-14'), []);
});

test('the size of the company grows with its record, and standing with the medals', () => {
  assert.equal(SIZES.length, 5); assert.equal(growthOf(newCareer()).name, 'Small firm'); let c = newCareer(), last = 0; const keys = Object.keys(CUSTOMERS); for (let i = 0; i < 60; i++) { c = record(c, done(codeFor(1, i), 75, { customer: keys[i % keys.length] })); const g = growthOf(c); assert.ok(g.index >= last); last = g.index; assert.equal(g.next === null, g.index === 4); if (g.next) assert.ok(g.next.contracts + g.next.customers > 0); assert.ok(g.supplies.length <= 3); } assert.equal(last, 4);
  let one = newCareer(); for (let i = 0; i < 60; i++) one = record(one, done(codeFor(1, i), 75)); assert.equal(growthOf(one).index, 0, 'one customer does not make a works'); assert.equal(standingOf(one, 'corrow').say, STANDINGS.at(-1)!.say); assert.equal(standingOf(one, 'halden').say, STANDINGS[0].say); assert.equal(standings(one)[0].key, 'corrow');
});

test('what a table for everyone would need, and what a link never carries', () => {
  const c = readCompany(JSON.stringify({ name: 'Tarnwick Motors', mark: { text: 'TM', shape: 'hex', hue: 5 }, founded: '2026-12-24' }))!, d = CONTRACT.rival.design, e = entryOf(c, done('2-aaaaa', 70), d); assert.deepEqual({ ...e, design: '' }, { company: 'Tarnwick Motors', mark: c.mark, code: '2-aaaaa', v: GENERATOR, design: '' }); assert.deepEqual(readLink(e.design), readLink(entryOf(null, done('2-aaaaa', 70), d).design)); assert.ok(readLink(e.design)); assert.ok(!('total' in e)); assert.ok(!JSON.stringify(readLink(e.design)).includes('Tarnwick')); assert.equal(entryOf(null, done('2-aaaaa', 70), d).company, 'Your company');
  const s = { lines: [] } as unknown as Score, plain = shareText(done('2-aaaaa', 70), s), named = shareText(done('2-aaaaa', 70), s, 'Tarnwick Motors'); assert.equal(named, `Tarnwick Motors. ${plain}`); assert.ok(!named.split('\n')[2].includes('Tarnwick'));
});

test('points, medals and orders do not know the money', () => {
  for (const [level, seed] of [[1, 11], [2, 12], [3, 13]] as const) {
    const o = makeOrder(level, seed), text = JSON.stringify(o), d = o.rival.design, s = scoreOf(o, d, null), lot = deliver(d, o), lost = lot.made.units.map((_, i) => fireOne(lot, i)).filter((q) => !q.ok).length, as = JSON.stringify(s), m = moneyOf(o, lot.made.bill, lost, s); assert.ok(m.pays > o.rival.cost); assert.equal(JSON.stringify(o), text); assert.equal(JSON.stringify(scoreOf(o, d, null)), as);
    const a = resultOf(o, s, 0), b = resultOf(o, s, 0, undefined, m); if (a && b) { assert.deepEqual({ ...b, money: undefined }, { ...a, money: undefined }); const p = record(newCareer(), a), q = record(newCareer(), b); assert.deepEqual(rankOf(p), rankOf(q)); assert.deepEqual(p.streak, q.streak); }
  }
  assert.equal(better(undefined, undefined), undefined); assert.equal(typeof tally, 'function'); const c: Career = record(newCareer(), done('1-aaaaa', 70)); assert.deepEqual(Object.keys(c), ['done', 'streak'], 'without money nothing new is stored');
});

test('motors cost twice what they did, the pay went up with them, and old books are read at the new prices, once', () => {
  const { rate: _r, ...old } = { ...paid(70, 88e3), again: 7e3 }, now = readMoney(old)!; assert.equal(PRICE, 2); assert.deepEqual([now.pays, now.again, madeFor(now), now.rate], [20e3, 14e3, 176e3, 2]); assert.equal(netOf(now), 2 * netOf(old)); assert.deepEqual(readMoney(now), now); assert.deepEqual(readMoney(JSON.parse(JSON.stringify(now))), now);
});

test('when the game opens the window for the name of the company, one line says why', async () => {
  // after “Begin the campaign” a newcomer got a logo maker without a word. first() opens it for a company without a name, and then the line stands over it; a player who opens it to change the name gets no such line
  const { readFileSync: read } = await import('node:fs'), page = read(new URL('../src/game/company.ts', import.meta.url), 'utf8'), why = /const WHY_NAME = '([^']+)';/.exec(page)![1];
  assert.match(why, /^First a name for your company\./); assert.match(why, /Skip it, and you can name it later under Contracts\.$/); assert.ok(why.length < 170, 'one line');
  assert.match(page, /win\.body\.replaceChildren\(\.\.\.\(first \? \[h\('p', \{ className: 'hint mk-why' \}, WHY_NAME\)\] : \[\]\), made\.form\);/); assert.match(page, /first\(then\?: \(\) => void\) \{ if \(read\(\)\) then\?\.\(\); else ask\(true, then\); \}, edit\(then\?: \(\) => void\) \{ ask\(false, then\); \}/);
});
