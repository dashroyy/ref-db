// The economy of a company: what a contract pays for its level, the first contract's small gain, how often new offers come, what the cheap machines are worth,
// what rank and size give, the things that money buys for the place, and the names of the rivals. Every number here is a game value; none of it is in a score.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FEE, FEE_MORE, FIRST_FEE, MARGIN, batchPays, feeOf, incomeOf, leavesOf, moneyOf, netOf, payOf, readMoney } from '../src/lib/game/company.ts';
import { CONTRACT, bidOf, burnBackOf, deliver, fireOne, review, setField, type Order } from '../src/lib/game/contract.ts';
import { setMake } from '../src/lib/game/make.ts';
import { MISSIONS, SPECIALS } from '../src/lib/game/missions.ts';
import { makeOrder, startFor, type Level } from '../src/lib/game/orders.ts';
import { tally } from '../src/lib/game/score.ts';

const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'), motor = (o: Pick<Order, 'rival' | 'weights'>) => o.rival.cost * (1 + MARGIN.least + MARGIN.more * Math.max(0, 1 - o.weights.cost / MARGIN.all));
/** A batch made and fired, and what it comes to: the score without a call, and the money. */
const played = (o: Order, d: Parameters<typeof review>[0]) => { const bb = burnBackOf(d), r = review(d, bb, o), lot = deliver(d, o, bb), lost = lot.made.units.map((_, i) => fireOne(lot, i)).filter((s) => !s.ok).length, s = tally(o, { pass: r.pass, bid: bidOf(d, o, bb), call: 0, ended: { lost, qty: o.qty } }, d); return { s, lost, m: moneyOf(o, lot.made.bill, lost, s) }; };

test('the first contract, played as its tour shows, ends a little in the black with the points it had; the same motor without the X-ray still ends in the red', () => {
  assert.equal(feeOf(CONTRACT), FIRST_FEE); assert.equal(payOf(CONTRACT), Math.round((motor(CONTRACT) + FIRST_FEE / CONTRACT.qty) / 10) * 10); assert.equal(payOf(CONTRACT), 18540);
  const wall = setField(startFor(CONTRACT), 'wall', 1), tour = played(CONTRACT, setMake(wall, { charge: 'xray' })), bare = played(CONTRACT, wall);
  assert.equal(tour.s.state, 'accepted'); assert.equal(tour.lost, 0); assert.equal(tour.s.total, 44, 'the points on paper and for the batch are what they were: the pay is in no score'); assert.equal(tour.s.medal, 'bronze');
  assert.ok(netOf(tour.m) > 500 && netOf(tour.m) < 4000, `a small gain: ${netOf(tour.m)}`); assert.equal(netOf(tour.m) - 8 * (18540 - 18160), -1419, 'it lost £1,420 at the pay of before');
  assert.equal(bare.s.state, 'accepted'); assert.ok(bare.lost > 0 && netOf(bare.m) < -3000, `left as it was, a motor is lost and the contract loses money: ${netOf(bare.m)}`);
});

test('a contract pays a fee for its design on top of its motors: more at each level, a tenth more for each special demand, and nothing new for the campaign and the special contracts', () => {
  assert.deepEqual(FEE, { 1: 6000, 2: 14000, 3: 26000, 4: 60000 }); for (const L of [2, 3, 4]) assert.ok(FEE[L] > 1.5 * FEE[L - 1]);
  const at = (level: number, extra: number, qty = 12): Order => ({ ...CONTRACT, level: level as Level, code: `${level}-00007`, qty, extra: Array.from({ length: extra }, () => ({ key: 'length' as const, limit: 9999 })) });
  for (const L of [1, 2, 3, 4]) for (const n of [0, 1, 3, 4]) { const o = at(L, n); assert.equal(feeOf(o), Math.round(FEE[L] * (1 + FEE_MORE * n))); assert.equal(payOf(o), Math.round((motor(o) + feeOf(o) / 12) / 10) * 10); assert.equal(batchPays(o), 12 * payOf(o)); }
  // the same job at a higher level leaves more; and two motors are worth taking, because the design is the same work
  const left = [1, 2, 3, 4].map((L) => leavesOf(at(L, 2))); for (let i = 1; i < 4; i++) assert.ok(left[i] > left[i - 1] + 5000, left.join()); assert.ok(leavesOf(at(3, 2, 2)) > 0.5 * leavesOf(at(3, 2, 24)), 'the fee does not shrink with the batch');
  // by hand, and as before: the campaign, the special contracts, a fly-off's order, and a rival with weights alone
  for (const m of [...MISSIONS, ...SPECIALS]) { assert.equal(feeOf(m.order), 0, m.code); assert.equal(payOf(m.order), Math.round(motor(m.order) / 10) * 10, m.code); }
  assert.equal(feeOf({ ...CONTRACT, code: 'f-2027-01-04', level: 1 } as Order), 0); assert.equal(payOf({ rival: CONTRACT.rival, weights: CONTRACT.weights }), 18160); assert.equal(feeOf({}), 0);
  // money that was earned stays what it was: a delivery keeps the pay of its day
  const old = { pays: 18160, qty: 8, lost: 0, bill: { case: 100000, charge: 40000 }, again: 0, taken: true, total: 50, when: '2026-12-28T10:00:00.000Z', rate: readMoney({ pays: 1, qty: 1, lost: 0, bill: {}, again: 0, taken: true, total: 1, when: '2026-12-28T10:00:00.000Z' })!.rate }, back = readMoney(old)!; assert.equal(back.pays, 18160); assert.equal(incomeOf(back), 8 * 18160);
  // the board says what a contract leaves, beside what it pays
  assert.match(src('game/board.ts'), /pays \$\{pounds\(batchPays\(o\)\)\}, about \$\{pounds\(leavesOf\(o\)\)\} left for you/); assert.match(src('game/letter.ts'), /h\('dt', \{\}, 'Left for you'\), h\('dd', \{\}, `about \$\{pounds\(leavesOf\(o\)\)\}, if your motors cost what the rival’s do`\)/);
});

test('on drawn orders a motor as good as the rival\'s leaves more at each level, and level 4 pays best', () => {
  const med = (v: number[]) => [...v].sort((a, b) => a - b)[v.length >> 1], at = ([1, 2, 3, 4] as Level[]).map((L) => med([1, 2, 3, 4, 5, 6, 7].map((seed) => leavesOf(makeOrder(L, seed)))));
  for (let i = 1; i < 4; i++) assert.ok(at[i] > at[i - 1], `the middle one of seven at each level: ${at.join()}`); assert.ok(at[3] > 2.5 * at[0], at.join());
});
