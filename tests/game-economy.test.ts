// The economy of a company: what a contract pays for its level, the first contract's small gain, how often new offers come, what the cheap machines are worth,
// what rank and size give, the things that money buys for the place, and the names of the rivals. Every number here is a game value; none of it is in a score.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FEE, FEE_MORE, FIRST_FEE, MARGIN, batchPays, feeOf, incomeOf, leavesOf, moneyOf, netOf, payOf, readMoney } from '../src/lib/game/company.ts';
import { CONTRACT, bidOf, burnBackOf, deliver, fireOne, review, setField, type Order } from '../src/lib/game/contract.ts';
import { setMake } from '../src/lib/game/make.ts';
import { termsOf } from '../src/lib/game/making.ts';
import { riskOf } from '../src/lib/game/risk.ts';
import { MISSIONS, SPECIALS } from '../src/lib/game/missions.ts';
import { makeOrder, startFor, type Level } from '../src/lib/game/orders.ts';
import { RANKS, newCareer, rankOf, record, type Career, type Done } from '../src/lib/game/career.ts';
import { SIZES, growthOf } from '../src/lib/game/company.ts';
import { PAIRS } from '../src/lib/game/flyoff.ts';
import { STEP_PAIRS, earnedBy, giftsOf, rankGift, sayGift, sizeGift } from '../src/lib/game/gifts.ts';
import { momentsOf } from '../src/lib/game/next.ts';
import { GENERATOR } from '../src/lib/game/orders.ts';
import { againstOf, endOf, rivalName, rivalOf, sayRecord } from '../src/lib/game/rivals.ts';
import { FIRMS } from '../src/lib/game/flyoff.ts';
import { scaleOf, versusOf } from '../src/lib/game/versus.ts';
import { FREE, OFFERS_KEY, dealAgain, dealSays, dealtNow, dealtText, mayDeal, readDealt } from '../src/lib/game/offered.ts';
import { compare, tally, weighed } from '../src/lib/game/score.ts';
import { LAST, MACHINES, WORTH_NAMING, bestBuy, floorOf, machineOf, savedBy, withMachines } from '../src/lib/game/workshop.ts';
import type { MotorDesign } from '../src/lib/game/motor.ts';

const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'), motor = (o: Pick<Order, 'rival' | 'weights'>) => o.rival.cost * (1 + MARGIN.least + MARGIN.more * Math.max(0, 1 - o.weights.cost / MARGIN.all));
/** A batch made and fired, and what it comes to: the score without a call, and the money. */
const played = (o: Order, d: Parameters<typeof review>[0]) => { const bb = burnBackOf(d), r = review(d, bb, o), lot = deliver(d, o, bb), lost = lot.made.units.map((_, i) => fireOne(lot, i)).filter((s) => !s.ok).length, s = tally(o, { pass: r.pass, bid: bidOf(d, o, bb), call: 0, ended: { lost, qty: o.qty } }, d); return { s, lost, m: moneyOf(o, lot.made.bill, lost, s) }; };

test('the first contract, played as its tour shows, ends a little in the black with the points it had; without the X-ray motors are lost, and with them the points for it', () => {
  assert.equal(feeOf(CONTRACT), FIRST_FEE); assert.equal(payOf(CONTRACT), Math.round((motor(CONTRACT) + FIRST_FEE / CONTRACT.qty) / 10) * 10); assert.equal(payOf(CONTRACT), 18580);
  const wall = setField(startFor(CONTRACT), 'wall', 1), tour = played(CONTRACT, setMake(wall, { charge: 'xray' })), bare = played(CONTRACT, wall);
  assert.equal(tour.s.state, 'accepted'); assert.equal(tour.lost, 0); assert.equal(tour.s.total, 45, 'the points on paper and for the batch: the pay is in no score'); assert.equal(tour.s.medal, 'bronze');
  assert.ok(netOf(tour.m) > 20000 && netOf(tour.m) < 0.05 * incomeOf(tour.m), `a small gain, a few per cent of what is paid: ${netOf(tour.m)}`); assert.ok(netOf(tour.m) < machineOf('jigs')!.price / 3, 'and no machine at once');
  assert.equal(bare.s.state, 'accepted'); assert.ok(bare.lost > 0 && bare.m.again > 30000 && bare.s.total < tour.s.total, `left as it was, some motors are lost and made again, and the batch is worth less: ${bare.lost}, ${bare.s.total}`); assert.equal(bare.s.lines.find((l) => l.key === 'reliability')!.points, 0);
  // the hint that sends the tour to the X-ray still comes: one lost in each lot costs more than the contract leaves. A fee of £65,000 or more would take it away
  const hint = riskOf(wall, burnBackOf(wall), termsOf(null, CONTRACT))!; assert.equal(hint.cause, 'charge'); assert.deepEqual([hint.fix!.key, hint.fix!.value], ['charge', 'xray']); assert.ok(10 * hint.each > hint.leaves + 20000); assert.equal(riskOf(setMake(wall, { charge: 'xray' }), burnBackOf(wall), termsOf(null, CONTRACT)), null);
});

test('a contract pays a fee for its design on top of its motors: more at each level, a tenth more for each special demand, and nothing new for the campaign and the special contracts', () => {
  assert.deepEqual(FEE, { 1: 60000, 2: 180000, 3: 280000, 4: 600000 }); for (const L of [2, 3, 4]) assert.ok(FEE[L] > 1.5 * FEE[L - 1]);
  const at = (level: number, extra: number, qty = 120): Order => ({ ...CONTRACT, level: level as Level, code: `${level}-00007`, qty, extra: Array.from({ length: extra }, () => ({ key: 'length' as const, limit: 9999 })) });
  for (const L of [1, 2, 3, 4]) for (const n of [0, 1, 3, 4]) { const o = at(L, n); assert.equal(feeOf(o), Math.round(FEE[L] * (1 + FEE_MORE * n))); assert.equal(payOf(o), Math.round((motor(o) + feeOf(o) / 120) / 10) * 10); assert.equal(batchPays(o), 120 * payOf(o)); }
  // the same job at a higher level leaves more; and twenty motors are worth taking, because the design is the same work
  const left = [1, 2, 3, 4].map((L) => leavesOf(at(L, 2))); for (let i = 1; i < 4; i++) assert.ok(left[i] > left[i - 1] + 50000, left.join()); assert.ok(leavesOf(at(3, 2, 20)) > 0.5 * leavesOf(at(3, 2, 240)), 'the fee does not shrink with the batch');
  // by hand, and as before: the campaign, the special contracts, a fly-off's order, and a rival with weights alone
  // three contracts of the campaign name a fee of their own, so that the motor of the chief engineer leaves £150,000 to £200,000 there too; the others written by hand pay for their motors alone
  const own: Record<string, number> = { 'c-1': 120000, 'c-6': 200000, 'c-7': 160000 }; for (const m of [...MISSIONS, ...SPECIALS]) { const fee = own[m.code] ?? 0; assert.equal(feeOf(m.order), fee, m.code); assert.equal(payOf(m.order), Math.round((motor(m.order) + fee / m.order.qty) / 10) * 10, m.code); }
  assert.equal(feeOf({ ...CONTRACT, code: 'f-2027-01-04', level: 1 } as Order), 0); assert.equal(payOf({ rival: CONTRACT.rival, weights: CONTRACT.weights }), 18210); assert.equal(feeOf({}), 0);
  // money that was earned stays what it was: a delivery keeps the pay of its day, and its batch is read as the ten times larger one that it would be now
  const old = { pays: 18160, qty: 8, lost: 0, bill: { case: 100000, charge: 40000 }, again: 0, taken: true, total: 50, when: '2026-12-28T10:00:00.000Z', rate: readMoney({ pays: 1, qty: 1, lost: 0, bill: {}, again: 0, taken: true, total: 1, when: '2026-12-28T10:00:00.000Z' })!.rate }, back = readMoney(old)!; assert.equal(back.pays, 18160); assert.equal(incomeOf(back), 80 * 18160);
  // the board says what a contract leaves, beside what it pays
  assert.match(src('game/board.ts'), /pays \$\{pounds\(batchPays\(o, more\)\)\}, about \$\{pounds\(leavesOf\(o, more\)\)\} left for you/); assert.match(src('game/letter.ts'), /h\('dt', \{\}, 'Left for you'\), h\('dd', \{\}, `about \$\{pounds\(leavesOf\(o, more\)\)\}, if your motors cost what the rival’s do`\)/);
});

test('on drawn orders a motor as good as the rival\'s leaves more at each level, and level 4 pays best', () => {
  const med = (v: number[]) => [...v].sort((a, b) => a - b)[v.length >> 1], at = ([1, 2, 3, 4] as Level[]).map((L) => med([1, 2, 3, 4, 5, 6, 7].map((seed) => leavesOf(makeOrder(L, seed)))));
  for (let i = 1; i < 4; i++) assert.ok(at[i] > at[i - 1], `the middle one of seven at each level: ${at.join()}`); assert.ok(at[3] > 2.5 * at[0], at.join());
});

test('the four offers are a choice: they stay until one is delivered or the day ends, and other offers may be asked for once a day', () => {
  const dice = (v: number) => () => v, A = '2027-01-05', B = '2027-01-06'; assert.equal(OFFERS_KEY, 'refdb-motor-offers'); assert.equal(FREE, 1);
  // what earlier pages stored was the seed alone: its offers stay, and the free deal of today is still there
  assert.deepEqual(readDealt('123456', A), { seed: 123456, day: A, again: 0 }); const d = readDealt(dealtText({ seed: 77, day: A, again: 1 }), B); assert.deepEqual(d, { seed: 77, day: A, again: 1 });
  for (const junk of [null, undefined, '', '{', 'null', '0', '-4', '1.5', '"x"', '[]', '{"seed":0,"day":"2027-01-05"}', '{"seed":5,"day":"soon"}', String(2 ** 31)]) { const q = readDealt(junk, A, dice(0.5)); assert.equal(q.day, A, String(junk)); assert.equal(q.again, 0); assert.ok(Number.isInteger(q.seed) && q.seed > 0 && q.seed < 2 ** 31, String(junk)); }
  // they stay
  const now = { seed: 77, day: A, again: 0 }; assert.deepEqual(dealtNow(now, A, false), { d: now, why: '' }); assert.deepEqual(dealtNow(now, '2027-01-04', false), { d: now, why: '' }, 'a clock that was set back deals nothing');
  // one of them was delivered or sent back: four new ones, and what was asked for today stays counted
  const after = dealtNow({ ...now, again: 1 }, A, true, dice(0.25)); assert.equal(after.why, 'delivered'); assert.notEqual(after.d.seed, 77); assert.equal(after.d.day, A); assert.equal(after.d.again, 1);
  // a new day
  const next = dealtNow({ ...now, again: 1 }, B, false, dice(0.75)); assert.equal(next.why, 'day'); assert.notEqual(next.d.seed, 77); assert.deepEqual([next.d.day, next.d.again], [B, 0]);
  // other offers on request: once a day
  assert.equal(mayDeal(now, A), true); const one = dealAgain(now, A, dice(0.1))!; assert.notEqual(one.seed, 77); assert.deepEqual([one.day, one.again], [A, 1]); assert.equal(mayDeal(one, A), false); assert.equal(dealAgain(one, A), null); assert.equal(mayDeal(one, B), true); assert.equal(dealAgain(one, B, dice(0.2))!.again, 1);
  assert.match(dealSays(now, A), /Once a day you may ask for others\.$/); assert.match(dealSays(one, A), /New ones come when you deliver one of them, and tomorrow at 00:00 UTC\.$/); for (const t of [dealSays(now, A), dealSays(one, A)]) assert.ok(t.length < 170 && !/!|undefined/.test(t));
  // the page: the key is off when the deal of the day is used, the rule stands under the heading, and a delivered offer deals anew
  const board = src('game/board.ts'); assert.match(board, /id: 'board-other', disabled: !mayDeal\(dealt, dayOf\(\)\)/); assert.match(board, /hint\(dealSays\(dealt, dayOf\(\)\)\)/); assert.match(board, /gone = c\.done\.some\(\(r\) => codes\.includes\(r\.code\)\) \|\| !!c\.back\?\.some\(\(r\) => codes\.includes\(r\.code\)\), now = dealtNow\(dealt, dayOf\(\), gone\)/);
});

test('the cheapest machine is felt: the jigs work on every motor and pay for themselves in three batches, the insulating bay follows, and the rig is no longer the first that money buys', () => {
  const cheap = [...MACHINES].sort((a, b) => a.price - b.price); assert.deepEqual(cheap.slice(0, 4).map((m) => [m.key, m.price]), [['jigs', 220000], ['rig', 300000], ['tank', 340000], ['liner', 400000]]);
  assert.deepEqual(machineOf('jigs')!.by, { '£assembly': 0.8, 'd.fit': 0.95 }); assert.deepEqual(machineOf('liner')!.by, { '£lining': 0.7, 'd.line': 0.92 }); assert.deepEqual(machineOf('line')!.by, { '£assembly': 0.94, 'd.fit': 0.95 }, 'the dear ones are as they were');
  // on the nine motors of the chief engineers, each for its own contract (the campaign itself is made in the standard shop: here they are only nine sound motors)
  const med = (v: number[]) => [...v].sort((a, b) => a - b)[v.length >> 1], gain = (key: string) => MISSIONS.map((m) => { const bb = burnBackOf(m.chief), at = (keys: string[]) => { const b = bidOf(m.chief, m.order, bb, undefined, undefined, floorOf(keys)); return { p: 0.9 * weighed(compare(m.order, b)), c: b.cost }; }, a = at([]), b = at([key]); return { p: b.p - a.p, save: (a.c - b.c) * m.order.qty }; });
  const jigs = gain('jigs'), liner = gain('liner'); for (const g of jigs) assert.ok(g.p > 0.6 && g.save > 20000, `the jigs on every motor: ${g.p.toFixed(1)} points, £${Math.round(g.save)}`);
  assert.ok(med(jigs.map((g) => g.p)) >= 1.5, 'they gave 0.5 before'); assert.ok(3 * med(jigs.map((g) => g.save)) >= machineOf('jigs')!.price, `three batches pay for them: ${Math.round(med(jigs.map((g) => g.save)))}`);
  assert.ok(med(liner.map((g) => g.p)) >= 1 && med(liner.map((g) => g.save)) > 30000); const rig = gain('rig'); assert.ok(rig.filter((g) => g.save > 0).length <= 2 && Math.max(...rig.map((g) => g.save)) > 50000, 'the rig works where there is a proof test, and there it is felt');
});

test('the report says once what the machines saved on a batch that they made, and the workshop names the best buy from the motors that were delivered last', () => {
  const m = MISSIONS[2], bb = burnBackOf(m.chief), own = deliver(m.chief, m.order, bb, m.order.seed, floorOf(['jigs'])), std = deliver(m.chief, m.order, bb), told = savedBy(own, m.order.qty, 0, ['jigs'])!;
  assert.equal(savedBy(own, m.order.qty, 0, []), null); assert.equal(savedBy(own, m.order.qty, 0, ['plate']), null, 'a machine that needs another does not work alone'); assert.ok(told.saves > 200000 && told.std - told.own === told.saves && told.saves % 10 === 0);
  assert.match(told.says, /^Your machine saved £[\d,]+ on this batch: in the standard shop it would have cost £[\d,]+, and it cost £[\d,]+\.$/); assert.equal(told.saves, withMachines(std, m.order.qty, 0, ['jigs'])!.saves, 'the same sum as the campaign names, seen from the other side');
  assert.match(savedBy(deliver(m.chief, m.order, bb, m.order.seed, floorOf(['rig'])), m.order.qty, 0, ['rig'])!.says, /^Your machine saved nothing on this batch: it does not work on a motor like this one\.$/); assert.match(savedBy(own, m.order.qty, 1, ['jigs', 'liner'])!.says, /^Your 2 machines saved/);
  assert.match(src('game/looktest.ts'), /side\.basis\.floor \? \(savedBy\(batch, o\.qty, lost, shop\(\)\.owned\)\?\.says \?\? ''\)/);
  // the best buy: what would have saved most for its price on the last motors; never one that is owned or that cannot work yet
  const d = (n: number) => ({ ...m.chief, wall: n }) as MotorDesign, past = [1, 2, 3, 4, 5, 6, 7].map((n) => ({ d: d(n), qty: 10 })), saves: Record<string, number> = { jigs: 300, rig: 0, tank: 40, liner: 500, line: 5000, bench: 500, flow: 3000 };
  const costOf = (q: MotorDesign, _qty: number, keys: readonly string[]) => 20000 - keys.reduce((a, k) => a + (saves[k] ?? 0), 0) - (q.wall > 2 ? 0 : 1e6 * keys.length /* the two oldest motors are not looked at */);
  const b = bestBuy([], past, costOf)!; assert.equal(LAST, 5); assert.equal(b.of, 5); assert.equal(b.key, 'jigs', 'jigs: 300 × 10 × 5 for £220,000 is the most for the price; the line would save more, and cannot work without them'); assert.equal(b.saves, 15000); assert.equal(b.says, 'Best buy for you: on your last 5 contracts it would have saved £15,000.');
  assert.equal(bestBuy(['jigs'], past, costOf)!.key, 'line'); assert.equal(bestBuy(['jigs', 'line'], past, costOf)!.key, 'liner'); assert.equal(bestBuy([], [], costOf), null); assert.match(bestBuy([], past.slice(0, 1), costOf)!.says, /^Best buy for you: on your last contract it would have saved £[\d,]+\.$/);
  assert.equal(bestBuy([], past, () => 20000), null, 'nothing to name where no machine would have saved anything'); assert.equal(WORTH_NAMING, 10000); assert.equal(bestBuy(MACHINES.map((q) => q.key), past, costOf), null, 'and with every machine bought');
  const page = src('game/shopfloor.ts'); assert.match(page, /bestBuy\(shop\(\)\.owned, past\(\),/); assert.match(page, /className: 'fl-best', 'data-k': 'best-mark' \}, 'Best buy for you'/); assert.match(page, /readDelivered\(localStorage\.getItem\(DELIVERED_KEY\)\)\.filter\(\(q\) => q\.made\)\.slice\(-LAST\)/);
});

const done = (code: string, total: number, customer: string, medal: Done['medal'] = total >= 80 ? 'gold' : total >= 60 ? 'silver' : 'bronze'): Done => ({ code, title: 'A motor', customer, level: +code[0] || 0, total, medal, when: '2027-01-05T10:00:00.000Z', v: GENERATOR });
test('every rank and every size of the company gives a pair of colours for the logo, said in the report of the delivery that reached it', () => {
  const keys = Object.keys(STEP_PAIRS); assert.equal(keys.length, RANKS.length - 1 + SIZES.length - 1); for (const k of keys) { const q = STEP_PAIRS[k]; assert.match(q.one, /^#[0-9a-f]{6}$/); assert.match(q.two, /^#[0-9a-f]{6}$/); assert.notEqual(q.one, q.two); assert.ok(q.name.length > 5 && q.name.length < 24 && !Object.hasOwn(PAIRS, k), k); assert.ok(earnedBy(k).length > 20, k); }
  assert.equal(new Set(keys.map((k) => STEP_PAIRS[k].name)).size, keys.length); assert.equal(new Set(keys.map((k) => STEP_PAIRS[k].one + STEP_PAIRS[k].two)).size, keys.length); for (const p of Object.values(PAIRS)) assert.ok(!keys.some((k) => STEP_PAIRS[k].name === p.name));
  assert.equal(rankGift(0), null); assert.equal(sizeGift(0), null); for (let i = 1; i < RANKS.length; i++) assert.equal(rankGift(i)!.kind, 'colours'); for (let i = 1; i < SIZES.length; i++) assert.ok(sizeGift(i)); assert.equal(rankGift(9), null);
  assert.equal(earnedBy('office-blue'), 'Reach the rank of engineer: 3 contracts at silver or better.'); assert.equal(earnedBy('works-green'), 'Grow the company into a works: 3 contracts for 2 customers.'); assert.equal(earnedBy('nothing'), '');
  // a career as it grows: nothing at first, and whoever has a rank already has its colours at once
  let c: Career = newCareer(); assert.deepEqual(giftsOf(c), []); const who = ['halden', 'corrow', 'tessaly', 'norrvik', 'brannock', 'ilmar', 'quillon', 'varrick'], told: string[] = [];
  for (let i = 0; i < 60; i++) { const r = done(`2-${String(i).padStart(5, '0')}`, 70, who[i % who.length]), next = record(c, r), m = momentsOf(c, next, r, { lost: 0, qty: 4 }); for (const q of m) if (q.key === 'rank' || q.key === 'size') told.push(q.text); c = next; }
  assert.equal(rankOf(c).index, RANKS.length - 1); assert.equal(growthOf(c).index, SIZES.length - 1); assert.deepEqual(giftsOf(c).map((g) => g.key).sort(), [...keys].sort(), 'at the top every pair is open');
  assert.equal(told.length, keys.length, 'each step was told once'); for (const k of keys) assert.ok(told.some((t) => t.endsWith(`It opens the colours “${STEP_PAIRS[k].name}” in the logo maker.`)), k); assert.equal(sayGift(rankGift(1)!), 'It opens the colours “Drawing-office blue” in the logo maker.');
  const three = [0, 1, 2].reduce((q, i) => record(q, done(`1-0000${i}`, 65, i ? 'corrow' : 'halden')), newCareer()); assert.deepEqual(giftsOf(three).map((g) => g.key), ['office-blue', 'works-green']); assert.deepEqual(giftsOf(record(newCareer(), done('1-00001', 40, 'halden'))), []);
  // the logo maker: a row of them, each with a lock until its step; the Company page names the gift of the next step
  const maker = src('game/maker.ts'); assert.match(maker, /row\('From rank and size', 'mk-pair', \.\.\.stepPairs\)/); assert.match(maker, /if \(!given\.includes\(k\)\) lock\(e, `\$\{STEP_PAIRS\[k\]\.name\}\. Locked\. \$\{earnedBy\(k\)\}`\)/); assert.match(maker, /looksOf\(withCampaign\(readCareer\(localStorage\.getItem\(CAREER_KEY\)\), readCareer\(localStorage\.getItem\(CAMPAIGN_KEY\)\)\), readCompany\(localStorage\.getItem\(COMPANY_KEY\)\)\)/);
  assert.match(src('game/board.ts'), /It opens the colours “\$\{rankGift\(r\.index \+ 1\)!\.name\}” for your logo\./); assert.match(src('game/company.ts'), /That opens the colours “\$\{sizeGift\(g\.index \+ 1\)!\.name\}” for your logo\./);
});

test('the rival of a contract has the name of a house firm, the same one for a code, and the company keeps a record against each', () => {
  const codes = [...Array.from({ length: 400 }, (_, i) => `${1 + (i % 4)}-${(i * 7919 + 13).toString(36).padStart(5, '0').slice(-5)}`), ...Array.from({ length: 9 }, (_, i) => `c-${i + 1}`), 'x-1', 'x-2', 'x-3', '0-demo'];
  for (const k of codes) { const f = rivalOf(k); assert.ok(FIRMS.includes(f), k); assert.equal(rivalOf(k), f, 'the same code, the same firm'); assert.equal(rivalName(k), f.name); }
  const met = new Map<string, number>(); for (const k of codes) met.set(rivalOf(k).key, (met.get(rivalOf(k).key) ?? 0) + 1); assert.equal(met.size, FIRMS.length, 'every firm is somebody’s rival'); for (const [k, n] of met) assert.ok(n > codes.length / FIRMS.length / 2 && n < (codes.length / FIRMS.length) * 2, `${k}: ${n}`);
  assert.equal(new Set(Array.from({ length: 9 }, (_, i) => rivalOf(`c-${i + 1}`).key)).size >= 5, true, 'the campaign meets several of them'); assert.equal(rivalName('f-2027-01-04'), undefined, 'in the fly-off the firms fly themselves'); assert.equal(rivalName(undefined), undefined);
  // the name changes words only: the order, its rival's numbers and the score know nothing of it
  const o = makeOrder(3, 12345), before = JSON.stringify(o); rivalOf(o.code); assert.equal(JSON.stringify(makeOrder(3, 12345)), before); assert.ok(!('firm' in o.rival) && !('name' in o.rival), 'the rival of an order is its motor and four numbers, as before');
  assert.equal(versusOf(72, 'Halden').head, 'Ahead of the rival: 72 to 50'); assert.equal(versusOf(72, 'Halden', 'Tarn Works').head, 'Ahead of Tarn Works: 72 to 50'); assert.equal(versusOf(50, 'Halden', 'Tarn Works').head, 'Level with Tarn Works: 50 to 50'); assert.equal(versusOf(41, 'Halden', 'Tarn Works').head, 'Behind Tarn Works: 41 to 50'); assert.equal(versusOf(41, 'Halden', 'Tarn Works').side, versusOf(41, 'Halden').side);
  assert.equal(scaleOf(60, 'Tarn Works').say, 'Ahead of Tarn Works on paper, before your call.'); assert.deepEqual({ ...scaleOf(30, 'Tarn Works'), say: '' }, { ...scaleOf(30), say: '' }, 'the bar itself is the same');
  // won and lost: by the headline of the report, more than the rival's 50 or fewer; each contract once, with its best result; one that only came back is lost
  assert.equal(endOf(50.4), 'level'); assert.equal(endOf(51), 'won'); assert.equal(endOf(49.4), 'lost'); assert.equal(endOf(90, false), 'lost');
  const a = codes.find((k) => rivalOf(k).key === 'tarn')!, b = codes.find((k) => rivalOf(k).key === 'tarn' && k !== a)!, d = codes.find((k) => rivalOf(k).key === 'umber')!, e = codes.find((k) => rivalOf(k).key === 'umber' && k !== d)!;
  let c: Career = newCareer(); assert.deepEqual(againstOf(c), []); c = record(c, done(a, 72, 'halden')); c = record(c, done(b, 44, 'corrow')); c = record(c, done(d, 50, 'halden')); c = { ...c, back: [{ code: e, title: 'A motor', customer: 'halden', level: 2, money: { qty: 8, pays: 1000, bill: 9000, lost: 3 }, v: GENERATOR }] } as Career;
  const rec = againstOf(c); assert.deepEqual(rec.map((r) => [r.firm.key, r.won, r.lost, r.level]), [['tarn', 1, 1, 0], ['umber', 0, 1, 1]]); assert.equal(sayRecord(rec[0]), '1 won, 1 lost'); assert.equal(sayRecord(rec[1]), '1 lost, 1 level'); assert.equal(sayRecord({ won: 3, lost: 0, level: 0 }), '3 won');
  assert.deepEqual(againstOf(record(c, done(b, 66, 'corrow'))).map((r) => [r.firm.key, r.won, r.lost]), [['tarn', 2, 0], ['umber', 0, 1]], 'the same contract again, better: it counts once, as won');
  // the page: the card and the letter name the firm above its numbers, the bar of the bench and the headline of the report say its name, Company has the record
  assert.match(src('game/letter.ts'), /winsBox\(o\), notesOf\(o\), rivalLine\(o\), bidTable\(o\)/); assert.match(src('game/board.ts'), /\[winsBox\(o, small\), \.\.\.\(small \? \[\] : \[notesOf\(o\)\]\), rivalLine\(o\)\]/); assert.match(src('game/panel.ts'), /benchScale\(\(1 - CALL_SHARE\) \* weighed\(compare\(order, bid!\)\), rivalName\(order\.code\)\)/); assert.match(src('game/rack.ts'), /reportScale\(s\.total, who, s\.medal, rivalName\(lot\.order\.code\)\)/); assert.match(src('game/company.ts'), /'Against the rivals'/);
});
