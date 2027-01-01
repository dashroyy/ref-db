// A loss that the player sees coming: the sum before the batch is made, the part that costs most against the rival's, and in the report the nearest way to a profit, which is true when it is tried.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { aheadOf, dearest, lossAhead, paysSays, profitOf, saysDear, saysProfit } from '../src/lib/game/ahead.ts';
import { lossOf, moneyOf, netOf, payOf, readMoney, tenfoldSays } from '../src/lib/game/company.ts';
import { newCareer } from '../src/lib/game/career.ts';
import { CONTRACT as o, burnBackOf, readDesign, review } from '../src/lib/game/contract.ts';
import { planOf, termsOf } from '../src/lib/game/making.ts';
import type { MotorDesign } from '../src/lib/game/motor.ts';
import { startFor } from '../src/lib/game/orders.ts';
import { farOver } from '../src/lib/game/forecast.ts';
import { lineOfSize } from '../src/lib/game/places.ts';

const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'), t = termsOf(null, o), plan = (d: MotorDesign) => planOf(d, burnBackOf(d), t);
/** The motor of the first player on a phone, as near as they told it: 300M steel, flow formed, a wall of 4.7 mm, 6 slots, a throat of 53.9 mm. The charge is a little longer, for some spare push. */
const FIRST = readDesign({ ...startFor(o), caseMat: 's300m', uts: 1930, jointEff: 1, caseRho: 7830, wall: 4.7, throatD: 53.9, grainLength: 985, port: { ...startFor(o).port, slots: 6 }, make: { route: 'flow', look: 'pt', proof: 0, charge: 'none' } })!;
/** The draft with the wall that the strip leads to. */
const GOOD = { ...startFor(o), wall: 1 } as MotorDesign;

test('the sum before the batch is the sum that the books make of it, with the motors lost on average', () => {
  for (const d of [FIRST, GOOD]) { const p = plan(d), a = aheadOf(o, p), m = moneyOf(o, p.bill, p.lost, { state: 'accepted', total: 50 }); assert.ok(Math.abs(netOf(m) - a.batch) < 20 + 1e-5 * p.cost * o.qty, `${netOf(m)} and ${a.batch}`); assert.equal(a.pays, payOf(o)); }
});

test('the first player’s motor meets every line, and the amber line says what it loses; a motor that earns money gets none', () => {
  assert.ok(review(FIRST, burnBackOf(FIRST), o).pass); const p = plan(FIRST), a = aheadOf(o, p), s = lossAhead(a)!; assert.ok(a.batch < -200e3 && a.batch > -320e3, String(a.batch));
  assert.match(s.head, /^This batch would lose about £2\d0,000\.$/); assert.match(s.say, /^One motor costs £2\d,\d{3} and pays £18,580\.$/); assert.equal(lossAhead(aheadOf(o, plan(GOOD))), null); assert.equal(lossAhead(null), null);
  const near = { one: 18400, pays: 18580, qty: 80, lost: 6, batch: -80e3 }; assert.match(lossAhead(near)!.say, /each lost one is made again\.$/, 'cheaper than the pay, and still a loss'); assert.equal(lossAhead({ ...near, batch: -1000 }), null, 'a few pounds a motor are luck'); assert.match(lossAhead({ ...near, qty: 1, batch: -4000 })!.head, /^This motor /);
});

test('the report names the part that lies furthest above the rival’s', () => {
  const q = dearest(FIRST, o, plan(FIRST), t)!; assert.equal(q.key, 'case'); assert.ok(q.one > 1.8 * q.rival); assert.ok(q.to); assert.match(saysDear(q), /^case, £7,\d{3} for each motor\. The rival’s cost £3,\d{3}\.$/); const r = dearest(o.rival.design, o, plan(o.rival.design), t); assert.equal(r, null, 'the rival’s own motor is nowhere dearer');
});

test('what a customer who knows the company pays on top counts before the batch as it does in the books', () => {
  const p = plan(FIRST), a = aheadOf(o, p), b = aheadOf(o, p, 40000), m = (more: number) => netOf(moneyOf(o, p.bill, p.lost, { state: 'accepted', total: 50 }, 0, more)); assert.ok(Math.abs(b.batch - a.batch - 40000) < 1e-6); assert.ok(Math.abs(m(40000) - b.batch) < 20 + 1e-5 * p.cost * o.qty, `${m(40000)} and ${b.batch}`);
  assert.match(lossAhead(b)!.say, /and pays £18,580, with £40,000 on top for the design\.$/); assert.equal(lossAhead(aheadOf(o, p, 4e5)), null, 'enough on top, and it is no loss');
  assert.ok(profitOf(FIRST, t, 40000)!.batch > profitOf(FIRST, t)!.batch + 39000); for (const f of ['game/panel.ts', 'game/looktest.ts', 'game/makepage.ts']) assert.match(src(f), /firm\(\)\.more\((t\.order|order|o|l\.order)\)/, f);
});

test('the way to a profit is one or two changes, and it is true', () => {
  const w = profitOf(FIRST, t)!; assert.equal(w.ways.length, 1); assert.match(w.ways[0].words, /^a case of D6AC steel, rolled and welded, with a wall of 1\.\d+ mm$/); assert.ok(w.one < w.pays && w.batch > 0); assert.deepEqual(w.ways[0].bits!.filter((b) => b.to).map((b) => b.to), [{ part: 'case', choice: 'caseMat' }, { make: 'route' }, { part: 'case', size: 'wall' }], 'the metal, the route and the wall each have a way of their own'); const says = saysProfit(w); assert.match(says.head, /profit/); assert.match(says.tail, /brings about £/);
  const wall = +/wall of ([\d.]+)/.exec(w.ways[0].words)![1], d = { ...FIRST, caseMat: 'd6ac', uts: 1520, jointEff: 0.9, caseRho: 7850, wall, make: { route: 'weld', look: 'rt', proof: 0, charge: 'none' } } as MotorDesign; assert.ok(review(d, burnBackOf(d), o).pass, 'every line is met with it'); assert.ok(Math.abs(plan(d).cost - w.one) < 400, `${plan(d).cost} and ${w.one}`);
  const two = profitOf({ ...FIRST, insert: 'tungsten', coneMat: 'cc' } as MotorDesign, t); assert.ok(two && two.ways.length <= 2); assert.match(saysProfit(null).head, /^No one or two changes/);
  for (const text of [says.head, says.tail, saysProfit(null).head, saysProfit({ ...w, batch: -5e4 }).tail]) assert.ok(!/margin|overhead|break.?even/i.test(text), text);
});

test('the loss stands where the player decides: the foot of the bench, Make, and over the button that delivers', () => {
  const panel = src('game/panel.ts'); assert.match(panel, /metBox\(backNow\(\) \?\? justCaution\(\), hooks\.lead\), \.\.\.costNow\(design\), \.\.\.lossNow\(design\)/); assert.match(src('game/makepage.ts'), /data-k': 'pays'/); assert.match(src('game/looktest.ts'), /end === 'good' \? lossHere\(\)/);
});

test('a company from before version 8 reads tenfold, and the loss of its first contract with it', () => {
  const old = { pays: 18160, qty: 8, lost: 2, bill: { case: 176171 }, again: 30946, taken: true, total: 20, when: '2027-01-01T05:00:00.000Z', rate: 2 }, m = readMoney(old)!; assert.equal(18160 * 8 - 176171 - 30946, -61837); assert.equal(netOf(m), -618370); assert.ok(lossOf(m, true).mild);
  const c = (v: number) => ({ ...newCareer(), done: [{ code: '0-demo', title: 'Motor', customer: 'halden', level: 0, total: 20, medal: 'bronze' as const, when: old.when, v, money: m }] }); assert.match(tenfoldSays(c(7)).replaceAll('\u2060', ''), /−£61,837 is now −£618,370\. Nothing was lost\.$/); assert.equal(tenfoldSays(c(8)), ''); assert.equal(tenfoldSays(newCareer()), '');
});

test('a size that is changed on a phone shows the line that it moves most, and a wall far beyond the need says so', () => {
  const d = startFor(o); assert.deepEqual(['wall', 'throatD', 'grainLength', 'insulation', 'endInsulation', 'exitD', 'coneDeg'].map((k) => lineOfSize(k, d)), ['burst', 'burst', 'impulse', 'heat', 'heat', 'nozzle', null]);
  const c = (value: string, pass = true) => ({ value, pass, limit: '≥ 1.50' }); assert.equal(farOver('burst', c('8.54')), true); assert.equal(farOver('burst', c('1.72')), false); assert.equal(farOver('burst', c('3.00')), false); assert.equal(farOver('port', c('8.54')), false); assert.equal(farOver('burst', c('8.54', false)), false);
  const real = review(FIRST, burnBackOf(FIRST), o).checks.find((q) => q.key === 'burst')!; assert.equal(farOver('burst', real), true, 'with the words of a real check');
});
test('no money is promised for a motor that nobody takes', () => {
  const a = aheadOf(o, plan(GOOD)), loss = aheadOf(o, plan(FIRST)); assert.match(paysSays(a, 0, null), /^The customer pays £18,580 for each\. The batch would bring about £[\d,]+\.$/);
  assert.equal(paysSays(a, 1, null), 'The customer pays £18,580 for each, but takes none yet: 1 line of the contract is not met.'); assert.match(paysSays(a, 3, 'will'), /takes none yet: 3 lines of the contract are not met\.$/); assert.equal(paysSays(a, 0, 'will'), 'The customer pays £18,580 for each, but the batch will probably be sent back.');
  assert.match(paysSays(a, 0, 'may'), / If the batch is taken, it brings about £/); assert.match(paysSays(a, null, null), / Once every line is met, the batch would bring about £/); assert.equal(paysSays(loss, 0, null), 'The customer pays £18,580 for each.', 'the amber line says the loss');
});
