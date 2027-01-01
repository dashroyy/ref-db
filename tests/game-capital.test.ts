// The starting capital, what a customer who knows the company pays on top, the offer that fits its record, and a bankruptcy: what goes, what stays, and the way back.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ENDED_KEY, GOES, STAYS, foundAgain, handOf } from '../src/lib/game/bankruptcy.ts';
import { CAMPAIGN_KEY, campaignOf } from '../src/lib/game/campaign.ts';
import { CAREER_KEY, newCareer, rankOf, readCareer, record, sentOf, type Career, type Done } from '../src/lib/game/career.ts';
import { CAPITAL, COMPANY_KEY, FEE, MONEY, MORE, STANDINGS, bankSays, batchPays, bestOf, booksOf, entryOf, extraOf, feeOf, fundsOf, incomeOf, leavesOf, moneyOf, netOf, payOf, pounds, readCompany, readMoney, sayFounded, sayMore, standingOf, weekOf, type Money } from '../src/lib/game/company.ts';
import { companyIn, fileOf, ofCompany, readFile, saySummary, summaryOf, withCompany } from '../src/lib/game/companyfile.ts';
import { CONTRACT, type Order } from '../src/lib/game/contract.ts';
import { PRICE } from '../src/lib/game/cost.ts';
import { DELIVERED_KEY, readDelivered } from '../src/lib/game/delivered.ts';
import { FLYOFF_KEY, PRIZES, openedBy, prizesOf, readStore } from '../src/lib/game/flyoff.ts';
import { GAME_WORDS } from '../src/lib/game/glossary.ts';
import { giftsOf, looksOf } from '../src/lib/game/gifts.ts';
import { MISSIONS, SPECIALS } from '../src/lib/game/missions.ts';
import { momentsOf } from '../src/lib/game/next.ts';
import { GENERATOR, makeOrder } from '../src/lib/game/orders.ts';
import { compare, tally } from '../src/lib/game/score.ts';
import { MOST_TERMS, TERMS_KEY, agree, fitOf, readTerms, termOf, termsText } from '../src/lib/game/terms.ts';
import { MACHINES, WORKSHOP_KEY, cashOf, newWorkshop, readWorkshop } from '../src/lib/game/workshop.ts';

const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'), WHEN = '2027-01-02T10:00:00.000Z', DAY = new Date('2027-01-03T09:00:00.000Z'); // a Saturday and the Sunday after it
const money = (o: Partial<Money> = {}): Money => ({ pays: 1000, qty: 100, lost: 0, bill: { case: 60000 }, again: 0, taken: true, total: 70, when: WHEN, rate: PRICE, v: MONEY, ...o });
const won = (code: string, medal: Done['medal'], o: Partial<Done> = {}): Done => ({ code, title: 'A motor', customer: 'corrow', level: +code[0] || 0, total: { bronze: 50, silver: 70, gold: 85, platinum: 95 }[medal], medal, when: WHEN, v: GENERATOR, money: money(), ...o });
const all = (...r: Done[]): Career => r.reduce(record, newCareer());

test('every company starts with the same sum, and it is in hand once: for a new one, for one from before, out of a file, and however often it is read', () => {
  assert.equal(CAPITAL, 500000); assert.equal(handOf({}), CAPITAL); assert.equal(fundsOf(newCareer()), CAPITAL); assert.equal(summaryOf({}).cash, CAPITAL);
  // one machine is within reach at once, and not two
  const prices = MACHINES.filter((m) => !m.needs).map((m) => m.price).sort((a, b) => a - b); assert.ok(prices[0] <= CAPITAL && prices[0] + prices[1] > CAPITAL);
  // a company from before version 8: its books are read tenfold, and the capital is not. Then it is written again, read again, and carried in a file
  const old = { pays: 1000, qty: 10, lost: 0, bill: { case: 6000 }, again: 0, taken: true, total: 70, when: WHEN, rate: PRICE }, deals = [{ key: 'jigs', what: 'buy', sum: 2200, when: WHEN }], prize = { week: '2026-12-21', place: 1, of: 9, top: 5000, prize: 25000, rows: [] };
  const store = { [CAREER_KEY]: JSON.stringify({ done: [{ ...won('2-0k3f9', 'silver'), money: old }], streak: { n: 0, best: 0, last: '' } }), [WORKSHOP_KEY]: JSON.stringify({ deals }), [FLYOFF_KEY]: JSON.stringify({ finals: [prize] }) };
  const sum = CAPITAL + (100 * 1000 - 60000) + PRIZES[0] - 22000; assert.equal(handOf(store), sum);
  const again = { ...store, [CAREER_KEY]: JSON.stringify(readCareer(store[CAREER_KEY])), [WORKSHOP_KEY]: JSON.stringify(readWorkshop(store[WORKSHOP_KEY])) }; for (const s of [again, { ...store, [CAREER_KEY]: again[CAREER_KEY] }, { ...store, [WORKSHOP_KEY]: again[WORKSHOP_KEY] }]) assert.equal(handOf(s), sum, 'whichever part was read and written first');
  for (const s of [store, again]) { const f = readFile(fileOf(s, DAY)); assert.ok('file' in f); assert.equal(handOf(f.file.entries), sum); assert.equal(f.summary.cash, sum); assert.equal(handOf(withCompany({}, f.file.entries)), sum); }
  // it is nobody's entry: no store holds it, so nothing can add it twice
  for (const s of [again, foundAgain(again, DAY)]) assert.ok(!Object.values(s).some((t) => t.includes(String(CAPITAL)))); assert.equal(booksOf(readCareer(store[CAREER_KEY])).result, 40000, 'the result of the contracts is without it');
  const page = src('game/company.ts'), at = page.indexOf("row('Starting capital', pounds(CAPITAL))"); assert.ok(at > 0 && at < page.indexOf("row('Turnover'"), 'the first line of the accounts'); assert.ok(/const WHY_NAME = '([^']+)';/.exec(page)![1].includes(`It starts with ${pounds(CAPITAL)},`), 'and said where the company gets its name'); assert.ok(GAME_WORDS().find((g) => g.name === 'Money')!.say.includes(`starts with ${pounds(CAPITAL)}`) && GAME_WORDS().find((g) => g.name === 'Money')!.also.includes('bankrupt'));
  // the report says when it is out of the red, by the money in hand
  const bad = record(all(won('1-00009', 'silver')), sentOf({ code: '3-00001', title: 'A', customer: 'corrow', level: 3 }, money({ taken: false, bill: { case: 640000 }, total: 0 }))), good = won('2-00001', 'bronze', { money: money({ pays: 3000, bill: { case: 100000 } }) }), keys = (c: Career, t = { deals: 1, cheapest: 220000 }) => momentsOf(c, record(c, good), good, good.money!, t).map((m) => m.key);
  assert.ok(keys(bad).includes('black')); assert.ok(!keys(all(won('1-00009', 'silver'))).includes('black')); assert.ok(!keys(bad, { deals: 1, cheapest: 220000, other: -600000 } as never).includes('black'));
});

test('a customer who thinks more of the company pays more of the fee for the design, in steps, on drawn contracts alone', () => {
  assert.equal(MORE.length, STANDINGS.length); assert.equal(MORE[0], 0); for (let i = 1; i < MORE.length; i++) assert.ok(MORE[i] > MORE[i - 1] && MORE[i] <= 0.5); assert.equal(sayMore(0), ''); assert.equal(sayMore(3), 'pays 30% more for the design');
  for (const L of [1, 2, 3, 4] as const) { const o = makeOrder(L, 7); for (let s = 0; s < MORE.length; s++) assert.equal(extraOf(o, s), Math.round((feeOf(o) * MORE[s]) / 100) * 100); assert.ok(extraOf(o, 4) >= 0.4 * FEE[L]); }
  for (const o of [CONTRACT, ...MISSIONS.map((m) => m.order), ...SPECIALS.map((s) => s.order)]) for (let s = 0; s < MORE.length; s++) assert.equal(extraOf(o, s), 0, o.code);
  const o = makeOrder(2, 7), v = extraOf(o, 2); assert.equal(batchPays(o, v), batchPays(o) + v); assert.ok(Math.abs(leavesOf(o, v) - leavesOf(o) - v) <= 10000);
});

test('the pay of a contract is the same when it is taken, when it is delivered, and whenever the books are read', () => {
  const o = makeOrder(2, 7), c = all(won('1-00001', 'gold', { customer: o.customer })), level = standingOf(c, o.customer).level, v = extraOf(o, level); assert.equal(level, 2); assert.ok(v > 0);
  const t = agree({}, c, o); assert.equal(t[o.code], v); assert.equal(agree(t, c, o), t, 'agreed once'); assert.deepEqual(readTerms(termsText(t)), t);
  // the customer thinks more of the company while the contract lies on the bench: it pays what was agreed
  const later = all(won('1-00001', 'gold', { customer: o.customer }), won('1-00002', 'platinum', { customer: o.customer }), won('1-00003', 'platinum', { customer: o.customer })); assert.ok(standingOf(later, o.customer).level > level); assert.equal(termOf(readTerms(termsText(t)), later, o), v); assert.ok(termOf({}, later, o) > v);
  const bill = { rows: [{ key: 'case', once: 1000, each: 500 }], rework: 0, each: 500 } as never, m = moneyOf(o, bill, 1, { state: 'accepted', total: 70 }, Date.parse(WHEN), v); assert.equal(incomeOf(m), payOf(o) * o.qty + v); assert.equal(m.pays, payOf(o), 'the price of a motor is as it was');
  assert.deepEqual(readMoney(JSON.parse(JSON.stringify(m))), m); const books = record(later, { ...won(o.code, 'silver', { customer: o.customer }), money: m }), back = readCareer(JSON.stringify(books)); assert.equal(booksOf(back).turnover, booksOf(books).turnover); assert.equal(incomeOf(readCareer(JSON.stringify(back)).done.find((r) => r.code === o.code)!.money!), incomeOf(m));
  assert.equal(termOf({}, back, o), v, 'an agreement that is gone is read from the books');
  // a batch that comes back is not paid, and the agreement stays for the next one
  const sent = moneyOf(o, bill, 90, { state: 'rejected', total: 0 }, Date.parse(WHEN), v); assert.equal(incomeOf(sent), 0); assert.equal(netOf(sent), netOf(moneyOf(o, bill, 90, { state: 'rejected', total: 0 }, Date.parse(WHEN)))); assert.equal(termOf({}, record(later, sentOf(o, sent)), o), v);
  // delivered before there were agreements: the pay of that day. Another version of the contracts: another contract
  assert.equal(termOf({}, record(later, won(o.code, 'silver', { customer: o.customer })), o), 0); assert.deepEqual(readTerms(JSON.stringify({ v: GENERATOR - 1, t })), {}); assert.equal(termOf({ [CONTRACT.code]: 5 }, later, CONTRACT), 0);
  for (const s of [null, '', '[]', '7', '{"v":8}', '{"v":8,"t":[1]}', JSON.stringify({ v: GENERATOR, t: { '2-0k3f9': -1, 'c-1': 5, '2-0k3fa': '9', '__proto__': 3, '2-0k3fb': 1.5 } })]) assert.deepEqual(readTerms(s), {}, String(s));
  let many = {}; for (let i = 0; i < MOST_TERMS + 50; i++) many = { ...many, [`1-${i.toString(36).padStart(5, '0')}`]: i }; assert.equal(Object.keys(readTerms(termsText(many))).length, MOST_TERMS); assert.ok(ofCompany(TERMS_KEY), 'it goes with the company into its file');
});

test('it is money and nothing else: the contract, the rival, the points, the medal and what the table gets are the same for a company that everybody counts on and for a new one', () => {
  const o = makeOrder(2, 7), known = all(...Array.from({ length: 8 }, (_, i) => won(`1-0000${i}`, 'platinum', { customer: o.customer }))), was = JSON.stringify(o), ended = { lost: 1, qty: o.qty }, bid = { ...o.rival, mass: 0.9 * o.rival.mass };
  const play = (c: Career) => { const s = tally(o, { pass: true, bid, call: 0, ended } as never, o.rival.design), m = moneyOf(o, { rows: [{ key: 'case', once: 0, each: 900 }], rework: 0, each: 900 } as never, 1, s, Date.parse(WHEN), termOf({}, c, o)); return { s, m }; }, a = play(newCareer()), b = play(known);
  assert.deepEqual(b.s, a.s); assert.deepEqual(compare(o, bid), compare(o, { ...bid })); assert.ok(incomeOf(b.m) > incomeOf(a.m)); assert.equal(JSON.stringify(o), was); assert.equal(JSON.stringify(makeOrder(2, 7)), was);
  assert.deepEqual(entryOf(readCompany(JSON.stringify({ name: '' })), { code: o.code, v: GENERATOR }, o.rival.design), entryOf(readCompany(JSON.stringify({ name: '', again: { n: 2, when: '2027-01-03' }, looks: ['office-blue'] })), { code: o.code, v: GENERATOR }, o.rival.design));
  // no rule of the score, no order, no fly-off and no table reads the standing, the capital or the agreement
  for (const f of ['score', 'orders', 'contract', 'flyoff', 'missions', 'campaign', 'league', 'duel', 'rivals', 'score']) { const s = src(`lib/game/${f}.ts`); assert.doesNotMatch(s, /extraOf|termOf|CAPITAL|from '\.\/terms\.ts'|from '\.\/bankruptcy\.ts'/, f); }
});

test('the board puts the offer first that fits the record, says why, and leaves every other one where it can be taken', () => {
  assert.equal(fitOf(newCareer()), null); const at = (...r: Done[]) => fitOf(all(...r))!;
  assert.deepEqual(at(won('0-demo', 'bronze')), { level: 1, say: 'For you: level 1, for a young company' }); assert.equal(at(won('1-00001', 'silver')).level, 1); assert.deepEqual(at(won('1-00001', 'silver'), won('c-1', 'gold')), { level: 2, say: 'For you: level 2, for a company with two silver medals' });
  assert.equal(at(won('2-00001', 'silver'), won('2-00002', 'bronze'), won('1-00002', 'platinum')).level, 2); assert.equal(at(won('2-00001', 'silver'), won('3-00001', 'silver')).say, 'For you: level 3, for a company with two silver medals at level 2'); assert.equal(at(won('3-00001', 'gold'), won('4-00001', 'platinum')).level, 4); assert.equal(at(won('3-00001', 'silver'), won('3-00002', 'gold')).level, 3);
  const board = src('game/board.ts'); assert.match(board, /offered = \[\.\.\.all4\.filter\(\(q\) => q\.level === fit\?\.level\), \.\.\.all4\.filter\(\(q\) => q\.level !== fit\?\.level\)\]/, 'all four, in another order'); assert.match(board, /all4 = \[\.\.\.offersOf\(offers\), expertOf\(offers\)\]/);
});

// ---- bankruptcy ----
const LOSS = money({ taken: false, total: 0, bill: { case: 3_000_000 }, lost: 50, kept: 0 }), daily = won('2-0daay', 'gold', { daily: '2027-01-02' });
const sunk = (): Record<string, string> => {
  let c = all(won('1-00001', 'silver'), won('1-00002', 'silver', { customer: 'halden' }), won('1-00003', 'silver', { customer: 'halden', when: '2026-12-20T10:00:00.000Z' }), won('c-1', 'gold'), daily); c = record(c, sentOf({ code: '3-00009', title: 'B', customer: 'osmund', level: 3 }, LOSS));
  return { [CAREER_KEY]: JSON.stringify(c), [CAMPAIGN_KEY]: JSON.stringify(campaignOf(c)), [ENDED_KEY]: '1', [WORKSHOP_KEY]: JSON.stringify({ ...newWorkshop(), deals: [{ key: 'jigs', what: 'buy', sum: 220000, when: WHEN }], things: [{ key: 'flag', sum: 300000, when: WHEN }] }), [TERMS_KEY]: termsText({ '2-00007': 18000 }),
    [COMPANY_KEY]: JSON.stringify({ name: 'Skerrow Thrust Co.', mark: { text: 'ST', shape: 'shield', hue: 175 }, founded: '2026-12-01' }), [FLYOFF_KEY]: JSON.stringify({ key: 'a'.repeat(32), entry: null, finals: [{ week: '2026-12-21', place: 1, of: 9, top: 5000, prize: PRIZES[0], rows: [] }] }),
    'refdb-motor-saved': '[{"name":"mine"}]', 'refdb-motor-awards': '{"held":["first"]}', 'refdb-motor-league': '{"token":"t"}', 'refdb-motor-lab': '{"v":8}', 'refdb-found': '{}' };
};
test('after a bankruptcy the money, the machines, the contracts, the medals, the rank and the campaign are gone, and the name, the designs, the achievements, the looks and the week are not', () => {
  const was = sunk(), before = readCareer(was[CAREER_KEY]), now = foundAgain(was, DAY), c = readCareer(now[CAREER_KEY]), co = readCompany(now[COMPANY_KEY])!, monday = weekOf('2027-01-03'); assert.ok(handOf(was) < 0); assert.ok(bankSays(booksOf(before), handOf(was)));
  assert.equal(handOf(now), CAPITAL); assert.equal(c.done.length, 0); assert.equal(c.back, undefined); assert.equal(rankOf(c).count, 0); assert.equal(standingOf(c, 'corrow').level, 0); for (const k of [CAMPAIGN_KEY, ENDED_KEY, WORKSHOP_KEY, TERMS_KEY]) assert.ok(!(k in now), k);
  assert.equal(co.name, 'Skerrow Thrust Co.'); assert.deepEqual(co.mark, readCompany(was[COMPANY_KEY])!.mark); assert.equal(co.founded, '2026-12-01'); assert.equal(sayFounded(co), 'Founded again on 3 January 2027 after one bankruptcy');
  for (const k of ['refdb-motor-saved', 'refdb-motor-awards', 'refdb-motor-league', 'refdb-motor-lab', 'refdb-found']) assert.equal(now[k], was[k], k);
  // looks: those of the rank and the size it had, and those of the fly-off, whose prize money is gone
  assert.ok(giftsOf(before).length > 0); assert.deepEqual(giftsOf(c), []); assert.deepEqual(looksOf(c, co), looksOf(before, null)); const fly = readStore(now[FLYOFF_KEY]); assert.equal(prizesOf(fly), 0); assert.equal(fly.finals[0].place, 1); assert.equal(openedBy(fly).length, openedBy(readStore(was[FLYOFF_KEY])).length); assert.equal(fly.key, 'a'.repeat(32));
  // the week keeps its results, and the days in a row; the best of all time begins anew. A result of last month is not in this week
  assert.deepEqual(bestOf(c, monday), bestOf(before, monday)); assert.equal(bestOf(c, monday).length, 4); assert.deepEqual(bestOf(c), []); assert.deepEqual(c.streak, before.streak); const more = record(c, won('1-00001', 'gold', { when: DAY.toISOString() })); assert.equal(bestOf(more, monday).filter((b) => b.code === '1-00001').length, 1, 'an order counts once'); assert.equal(bestOf(more, monday).find((b) => b.code === '1-00001')!.total, 85); assert.deepEqual(readCareer(JSON.stringify(more)).was, more.was);
  const sold = { [DELIVERED_KEY]: JSON.stringify([{ code: '1-00001', title: 'A motor', total: 70, d: CONTRACT.rival.design, made: { qty: 80, cost: 100, days: 9 }, v: GENERATOR }]) }, kept = readDelivered(foundAgain({ ...was, ...sold }, DAY)[DELIVERED_KEY]); assert.ok(readDelivered(sold[DELIVERED_KEY])[0].made); assert.equal(kept.length, 1); assert.deepEqual(kept[0].d, readDelivered(sold[DELIVERED_KEY])[0].d, 'the drawing stays'); assert.equal(kept[0].made, undefined, 'and its batch is no advice for the new workshop');
  // a second one counts on, and keeps what the first had kept
  const twice = foundAgain({ ...now, [CAREER_KEY]: JSON.stringify(record(c, sentOf({ code: '3-00009', title: 'B', customer: 'osmund', level: 3 }, LOSS))) }, new Date('2027-02-10T09:00:00.000Z')), co2 = readCompany(twice[COMPANY_KEY])!; assert.equal(sayFounded(co2), 'Founded again on 10 February 2027 after two bankruptcies'); assert.deepEqual(co2.looks, co.looks); assert.equal(handOf(twice), CAPITAL); assert.equal(readCareer(twice[CAREER_KEY]).was, undefined);
  for (const s of [{}, { [COMPANY_KEY]: 'x', [CAREER_KEY]: '[]', [FLYOFF_KEY]: '{' }]) { const q = foundAgain(s as Record<string, string>, DAY); assert.equal(handOf(q), CAPITAL); assert.equal(readCompany(q[COMPANY_KEY])!.again!.n, 1); }
  assert.equal(JSON.stringify(readCompany('{"name":"A","founded":"2026-12-01"}')).includes('again'), false); for (const again of [null, 3, { n: 0, when: '2027-01-03' }, { n: 1, when: 'x' }, { n: 1.5, when: '2027-01-03' }]) assert.equal(readCompany(JSON.stringify({ name: 'A', again }))!.again, undefined);
  assert.equal(sayFounded({ founded: '2026-12-01' }), 'Founded 1 December 2026'); assert.ok(GOES.length >= 4 && STAYS.length >= 4);
});

test('the copy that was saved first brings the old company back whole, and so does the Undo of Settings', () => {
  const was = { ...sunk(), 'refdb-motor-picture': 'low' }, file = fileOf(was, DAY), now = { ...foundAgain(companyIn(was), DAY), 'refdb-motor-picture': 'low' }, r = readFile(file); assert.ok('file' in r);
  assert.deepEqual(withCompany(now, r.file.entries), was); assert.deepEqual(withCompany(now, companyIn(was)), was); assert.match(saySummary(r.summary), /−£[\d,]+ in hand/); assert.ok(r.summary.cash < 0);
  const swap = src('game/swapcompany.ts'); assert.match(swap, /if \(again && handOf\(here\) >= 0\) throw 0;/, 'only below zero, asked once more where it is done'); assert.match(swap, /putStore\(withCompany\(now, again \? foundAgain\(here, new Date\(\)\) : s\.entries\)\)/); assert.match(src('game/looktest.ts').slice(0, 1500), /import '\.\/swapcompany\.ts'/);
});

test('it is never done by itself or by one touch, and another tab loads again', () => {
  const ask = src('game/bankrupt.ts'), page = src('game/company.ts'); assert.equal(ask.match(/swapTo\(/g)!.length, 1); assert.match(ask, /'data-k': 'yes', disabled: true/); assert.match(ask, /setTimeout\(\(\) => \{ yes\.disabled = false; \}, WAKES\)/); assert.match(page, /\.\.\.\(bank \? \[[^\n]*id: 'b-bankrupt'/, 'the key stands under the letter of the bank, which comes only below zero');
  assert.equal(bankSays(booksOf(newCareer()), 0), ''); assert.equal(bankSays({ ...booksOf(newCareer()), result: -400000 }, 100000), '', 'a loss that the capital carries is no letter'); assert.ok(bankSays(booksOf(newCareer()), -1));
  const swap = src('game/swapcompany.ts'); assert.ok(!ofCompany('refdb-game-turn'), 'the mark of a swap is no part of a company'); for (const e of ["'storage'", "'pageshow'", "'visibilitychange'"]) assert.ok(swap.includes(`addEventListener(${e}`), e); assert.match(swap, /if \(turnNow\(\) !== turn\) location\.reload\(\)/);
  assert.equal(cashOf(CAPITAL, newWorkshop()), CAPITAL);
});
