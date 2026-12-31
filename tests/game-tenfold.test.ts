// Version 8 of the contracts: ten times as many motors, made on ten lines of the works. What was restated for large batches: how many may be lost, what a lost one costs in points, level 4's rule,
// the chance to lose a motor (said for one lot), the quick judgement of a delivered batch, the money that is read tenfold once, a batch that comes back, the first motor of a campaign contract, the draft of level 1.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { MONEY, TENFOLD, booksOf, keptOf, moneyOf, netOf, payOf, readMoney } from '../src/lib/game/company.ts';
import { newCareer, readCareer, record, type Done, type Sent } from '../src/lib/game/career.ts';
import { GAME_WORDS } from '../src/lib/game/glossary.ts';
import { LESSONS } from '../src/lib/game/lessons.ts';
import * as P from '../src/lib/game/plan.ts';
import { fire } from '../src/lib/game/motor.ts';
import { massOf } from '../src/lib/game/mass.ts';
import { basisOf, noShop, setMake } from '../src/lib/game/make.ts';
import { costOf } from '../src/lib/game/cost.ts';
import { daysOf, factsOf } from '../src/lib/game/swap.ts';
import { planOf, termsOf } from '../src/lib/game/making.ts';
import { CONTRACT, EXAMINED, GAUGED, NEAR_FIRST, bidOf, burnBackOf, deliver, fireOne, firstOf, gauged, quickOne, review, tempOf } from '../src/lib/game/contract.ts';
import { PRIZES, rewardOf } from '../src/lib/game/flyoff.ts';
import { LINES, lineOf, linesOf, lostOver, perLine } from '../src/lib/game/make.ts';
import { inALot, lotOf, lotsSay, QTY } from '../src/lib/game/making.ts';
import { MISSIONS, SPECIALS } from '../src/lib/game/missions.ts';
import { BRIEFS, GENERATOR, makeOrder, startFor } from '../src/lib/game/orders.ts';
import { RULES, fifthOf, firstLot, inFirstLot, kept, mayLose, medalOf, scoreOf, strictSays, tally } from '../src/lib/game/score.ts';
import { MACHINES, THINGS, newWorkshop, readWorkshop } from '../src/lib/game/workshop.ts';

const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');

test('every contract asks for ten times as many motors, and the works have ten lines', () => {
  assert.equal(GENERATOR, 8); assert.equal(LINES, 10); assert.equal(CONTRACT.qty, 80); assert.deepEqual(BRIEFS.demonstration.qty, [40, 80, 10]); assert.deepEqual(BRIEFS.production.qty, [600, 1440, 120]); assert.deepEqual(BRIEFS.first.qty, [10, 30, 10]);
  for (const b of Object.values(BRIEFS)) for (const v of b.qty) assert.equal(v % 10, 0); for (const m of MISSIONS) assert.ok(m.order.qty >= 40 && m.order.qty % 10 === 0, m.code); assert.deepEqual(SPECIALS.map((s) => s.order.qty), [20, 10, 240]);
  for (let seed = 1; seed <= 12; seed++) for (const level of [1, 2, 3, 4] as const) { const o = makeOrder(level, seed); assert.ok(o.qty >= 10 && o.qty <= 1440 && o.qty % 10 === 0, o.code); }
  assert.equal(linesOf(80), 10); assert.equal(perLine(80), 8); assert.equal(linesOf(1440), 10); assert.equal(perLine(1440), 144); assert.equal(linesOf(4), 4); assert.equal(perLine(4), 1); assert.equal(linesOf(1), 1);
  assert.equal(lineOf(0, 80), 0); assert.equal(lineOf(7, 80), 0); assert.equal(lineOf(8, 80), 1); assert.equal(lineOf(79, 80), 9); assert.deepEqual([QTY.start, QTY.max], [120, 2000]);
});

test('one motor costs what it did, and the batch takes as long: the bill and the days are those of ten lines side by side', () => {
  const d = startFor(CONTRACT), a = bidOf(d, CONTRACT), twice = bidOf(d, { ...CONTRACT, qty: 160 }), few = bidOf(d, { ...CONTRACT, qty: 10 });
  assert.ok(Math.abs(a.plan.bill.once - 10 * (few.plan.bill.once / 10)) < 1e-6, 'ten lines pay for their tools, whether each makes one motor or eight'); assert.equal(a.plan.bill.once, twice.plan.bill.once);
  assert.ok(twice.cost < a.cost && few.cost > a.cost, 'more motors on each line: its tools are shared by more, and its people have learnt more'); assert.ok(twice.days > a.days && few.days < a.days);
  assert.ok(Math.abs(a.plan.bill.total - (a.plan.bill.once + 80 * a.plan.bill.each + a.plan.bill.rework)) < 1e-6); assert.ok(Math.abs(a.cost - a.plan.bill.total / 80) < 1e-9);
  assert.equal(payOf(CONTRACT), 18540, 'the first contract pays for a motor what it did: its fee of £30,000 is shared by 80 as £3,000 was by 8');
});

test('lost motors are counted as a share: what a customer takes, what a lost motor costs in points, and level 4 counts the first lot', () => {
  assert.deepEqual([1, 2, 12, 50, 80, 160, 240, 600, 1440].map(mayLose), [0, 1, 2, 10, 10, 10, 20, 30, 80], '10 of 80 as 1 of 8 before, 30 of 600 as 3 of 60, 80 of 1,440 as 8 of 144');
  assert.deepEqual([10, 20, 30, 40, 50, 60].map(mayLose), [2, 4, 6, 8, 10, 10], 'never more than a fifth: the tenfold of one to four motors may not lose ten'); assert.equal(fifthOf(40), 8); assert.equal(kept({ lost: 8, qty: 40 }), 0.5); assert.equal(kept({ lost: 10, qty: 50 }), 0.5); assert.equal(kept({ lost: 2, qty: 10 }), 0.5); assert.equal(kept({ lost: 1, qty: 10 }), 0.75); assert.equal(kept({ lost: 4, qty: 10 }), 0);
  { const back = (share: number, n: number, may: number) => { let p = 0, c = 1; for (let k = 0; k <= may; k++) { p += c * share ** k * (1 - share) ** (n - k); c = (c * (n - k)) / (k + 1); } return 1 - p; }; const at = [10, 20, 30, 40, 50].map((n) => back(0.13, n, mayLose(n))); assert.ok(Math.abs(at[0] - 0.13) < 0.02, 'a design that loses 13% comes back about as often as its single motor was lost'); for (let i = 1; i < at.length; i++) assert.ok(at[i] > 0.05 && at[i] < 0.15 && Math.abs(at[i] - at[i - 1]) < 0.05, `no size is far from its neighbours: ${at.map((v) => (100 * v).toFixed(1)).join(', ')}`); }
  assert.equal(kept({ lost: 10, qty: 80 }), 0.5, 'as one lost of eight did'); assert.equal(kept({ lost: 0, qty: 80 }), 1); assert.equal(kept({ lost: 20, qty: 80 }), 0); assert.ok(Math.abs(kept({ lost: 30, qty: 600 }) - (1 - 30 / 40)) < 1e-12);
  // level 4: one lost motor of the first lot costs the gold, as one lost motor of the batch did when a batch was a tenth as large; so gold is lost exactly as often as before, whatever the size
  assert.deepEqual([10, 40, 80, 200, 600, 1440, 6].map(firstLot), [1, 4, 8, 20, 60, 144, 1]); assert.ok(inFirstLot(7, 80) && !inFirstLot(8, 80) && inFirstLot(143, 1440) && !inFirstLot(144, 1440));
  const four = { level: 4 as const }, lines = [{ better: true }, { better: true }, { better: true }, { better: true }]; assert.equal(medalOf(four, 95, lines, 0), 'platinum'); assert.equal(medalOf(four, 95, lines, 1), 'silver'); assert.equal(medalOf({ level: 3 }, 95, lines, 30), 'platinum', 'below level 4 the points alone decide');
  const o4 = makeOrder(4, 3), bid = { mass: 0.8 * o4.rival.mass, cost: 0.75 * o4.rival.cost, days: 0.75 * o4.rival.days, lost: 0 }, score = (ended: { lost: number; qty: number; first?: number }) => tally(o4, { pass: true, bid, call: 100, ended });
  assert.equal(score({ lost: 2, qty: o4.qty, first: 0 }).medal !== 'silver', true, 'two lost outside the first lot: the points decide'); assert.equal(score({ lost: 2, qty: o4.qty, first: 1 }).medal, 'silver'); assert.equal(score({ lost: 1, qty: o4.qty }).medal, 'silver', 'without the count of the first lot every lost motor counts, as before');
  const says = strictSays(four, { total: 85, lines: lines.map((l, i) => ({ ...l, key: (['mass', 'cost', 'days', 'reliability'] as const)[i] })) as never }, 1)!; assert.match(says.held, /^One motor of the first lot was lost\. At level 4 that keeps the medal at silver/); assert.match(says.ahead, /^Gold takes a first lot with no motor lost$/);
  assert.match(src('lib/game/score.ts'), /first: shots\.filter\(\(s\) => !s\.ok && inFirstLot\(s\.i, o\.qty\)\)\.length/); assert.match(src('game/looktest.ts'), /first: all\.filter\(\(v\) => !v\.ok && inFirstLot\(v\.i, all\.length\)\)\.length/); assert.match(src('game/rack.ts'), /strictSays\(lot\.order, s, lost\.filter\(\(q\) => inFirstLot\(q\.i, shots\.length\)\)\.length\)/);
  assert.ok(RULES.some((r) => /ten lots/.test(r) && /10 of 80, 30 of 600, 80 of 1,440/.test(r) && /never loses more than a fifth: 2 of 10, 8 of 40/.test(r)), 'the rules in words'); assert.ok(!RULES.some((r) => /single motor|all motors of the batch/.test(r)));
});

test('the chance to lose a motor is said for one lot, and the chance that a batch comes back counts ten lots that are lost independently', () => {
  const d = startFor(CONTRACT), a = bidOf(d, CONTRACT), lots = a.plan.risk.lots!.all; assert.equal(lotOf(80), 8); assert.equal(lotOf(1440), 144); assert.equal(lotOf(5), 1);
  assert.equal(a.plan.any, lostOver(lots, 8, 0, 1), 'of a plan: in one lot'); assert.ok(a.plan.any < lostOver(lots, 80, 0), 'in the whole batch it is far more likely');
  assert.equal(inALot(80), 'a motor in a lot of 8'); assert.equal(inALot(1), 'the one motor'); assert.equal(inALot(6), 'any one motor'); assert.equal(lotsSay(80), 'A batch of 80 is made in 10 lots of 8, one on each line of the works. '); assert.equal(lotsSay(6), '');
  // a share that is lost for certain in every lot: ten lots lose ten times as many, and the batch comes back exactly when more than may be are lost
  const flat = (share: number) => [{ weight: 1, first: share, rest: new Array(20).fill(share) }]; assert.equal(lostOver(flat(0), 80, 10), 0); assert.equal(lostOver(flat(1), 80, 10), 1);
  const p = (share: number, qty: number, may: number) => lostOver(flat(share), qty, may); assert.ok(p(0.05, 80, 10) < 0.01, 'a design that loses one in twenty hardly ever comes back'); assert.ok(p(0.25, 80, 10) > 0.95, 'a careless one that loses a quarter nearly always does');
  assert.ok(Math.abs(p(0.1, 80, 10) - 0.1734) < 0.01, 'binomial: more than 10 of 80 at one in ten');
});

test('the motors of a delivered batch are judged quickly, and only the first is fired in earnest; some carry gauges for the report', () => {
  const o = makeOrder(2, 5), d = startFor(o), lot = deliver(d, o), first = firstOf(lot), all = lot.made.units.map((_, i) => quickOne(lot, i)); assert.equal(all.length, o.qty);
  assert.ok(all[first].result, 'the first one is fired'); assert.ok(all.every((s, i) => i === first || !s.result), 'the others are judged'); assert.equal(all[first].tempC, tempOf(o, 0, lot.seed));
  let both = 0, differ = 0; for (let i = 0; i < Math.min(o.qty, 60); i++) { const full = fireOne(lot, i); if (lot.made.units[i].delivered && i !== first) { if (full.ok === all[i].ok) both++; else differ++; } } assert.ok(differ <= 1 && both >= 50, `${differ} of ${both + differ} differ`);
  const seen = gauged(lot, all), held = seen.filter((s) => s.ok && s.result).length, lost = seen.filter((s) => !s.ok && s.end !== 'undelivered'); assert.ok(held <= GAUGED + 1 && held >= Math.min(GAUGED, all.filter((s) => s.ok).length) - 2); assert.ok(lost.filter((s) => s.result).length <= EXAMINED);
  assert.match(src('game/rack.ts'), /export const MOST_TILES = 150, DEEP = EXAMINED;/); assert.match(src('game/rack.ts'), /per = Math\.ceil\(n \/ MOST_TILES\)/); assert.match(src('game/rack.ts'), /let s = quickOne\(l, i\)/);
});

test('money is ten times as large: fees, machines, things and prizes, and what was there before is read tenfold once', () => {
  assert.deepEqual(PRIZES, [250000, 100000, 50000]); assert.equal(rewardOf(1).prize, 250000); assert.ok(MACHINES.every((m) => m.price >= 200000 && m.price % 10000 === 0)); assert.ok(THINGS.every((t) => t.price >= 100000));
  const old = { pays: 8450, qty: 12, lost: 1, bill: { case: 60000, charge: 30000 }, again: 7000, taken: true, total: 72, when: '2026-12-01T10:00:00.000Z', rate: 2 }, m = readMoney(old)!;
  assert.deepEqual([m.pays, m.qty, m.lost, m.bill.case, m.bill.charge, m.again, m.v], [8450, 120, 10, 600000, 300000, 70000, MONEY]); assert.equal(netOf(m), TENFOLD * (8450 * 12 - 90000 - 7000)); assert.deepEqual(readMoney(JSON.parse(JSON.stringify(m))), m, 'a second reading leaves it');
  const sent = readMoney({ ...old, taken: false, total: 0, again: 0 })!; assert.equal(netOf(sent), -TENFOLD * 90000, 'a batch that came back before version 8 reads exactly ten times what it was: nothing of it is kept'); assert.equal(keptOf(sent), 0);
  const fresh = moneyOf({ ...CONTRACT }, { rows: [{ key: 'case', name: 'Case', once: 100000, each: 10000 }, { key: 'charge', name: 'Charge', once: 0, each: 2000 }], rework: 5000, each: 12000 } as never, 3, { state: 'accepted', total: 70 } as never, Date.UTC(2027, 0, 5)), again = readMoney(JSON.parse(JSON.stringify(fresh)))!; assert.deepEqual(again.bill, { case: 900000, charge: 160000, redone: 5000 }, 'the rows of the bill are read back'); assert.deepEqual(again, fresh); assert.ok(netOf(again) < 80 * payOf(CONTRACT) - 1065000 + 1);
  const w = readWorkshop(JSON.stringify({ deals: [{ key: 'jigs', what: 'buy', sum: 28000, when: '2026-12-20T09:00:00.000Z' }], trial: false })); assert.equal(w.deals[0].sum, 280000); assert.equal(w.v, MONEY); assert.deepEqual(readWorkshop(JSON.stringify(w)), w); assert.equal(newWorkshop().v, MONEY);
});

test('a batch that comes back costs the share of its lost motors, and that loss stays in the books when the order is delivered after all', () => {
  const bill = { rows: [{ key: 'case', name: 'Case', once: 100000, each: 10000 }], rework: 0, each: 10000 } as never, back = moneyOf({ ...CONTRACT }, bill, 20, { state: 'returned', total: 0 } as never, Date.UTC(2027, 0, 5));
  assert.equal(back.taken, false); assert.equal(back.kept, Math.round(900000 * (1 - 20 / 80))); assert.equal(keptOf(back), back.kept); assert.equal(netOf(back), -225000, 'a quarter of the batch was lost, and a quarter of its cost is gone'); assert.deepEqual(readMoney(JSON.parse(JSON.stringify(back))), back);
  const sentOf = (m: typeof back): Sent => ({ code: '2-00007', title: 'A motor', customer: 'halden', level: 2, money: m, v: GENERATOR }), took = moneyOf({ ...CONTRACT }, bill, 0, { state: 'accepted', total: 70 } as never, Date.UTC(2027, 0, 7));
  const done: Done = { code: '2-00007', title: 'A motor', customer: 'halden', level: 2, total: 70, medal: 'silver', when: took.when, v: GENERATOR, money: took };
  let c = record(newCareer(), sentOf(back)); assert.equal(c.back!.length, 1); assert.equal(record(c, sentOf(back)).back!.length, 1, 'the same batch, told twice, counts once'); c = record(c, sentOf({ ...back, when: '2027-01-06T00:00:00.000Z' })); assert.equal(c.back!.length, 2, 'a second batch that comes back costs again');
  const before = booksOf(c).result; assert.equal(before, -450000); c = record(c, done); assert.equal(c.back!.length, 2, 'the delivery does not wipe them'); assert.equal(booksOf(c).result, before + netOf(took)); assert.equal(booksOf(c).back, 2);
  const again = readCareer(JSON.stringify(c)); assert.equal(again.back!.length, 2); assert.equal(booksOf(again).result, booksOf(c).result, 'and they are there after a reload');
  assert.match(GAME_WORDS().find((g) => g.name === 'Batch sent back')!.say, /good motors are kept for the next batch.*stays in the books/);
});

test('the first motor of a campaign contract lies near its drawing, and the draft of level 1 is easy to mend', () => {
  for (const m of MISSIONS) { assert.equal(m.order.near, true, m.code); const d = m.chief, bb = burnBackOf(d), lot = deliver(d, m.order, bb), i = firstOf(lot), shot = fireOne(lot, i), drawn = fire(d, { tempC: shot.tempC, holds: true }, bb); assert.ok(Math.abs(shot.result!.firing.peak / drawn.peak - 1) <= NEAR_FIRST + 0.012, `${m.code}: ${(100 * (shot.result!.firing.peak / drawn.peak - 1)).toFixed(1)}%`); }
  assert.equal(CONTRACT.near, undefined); assert.equal(makeOrder(2, 3).near, undefined);
  for (let seed = 1; seed <= 16; seed++) { const o = makeOrder(1, seed), d = startFor(o), miss = review(d, burnBackOf(d), o).checks.filter((c) => !c.pass); assert.ok(miss.length >= 1 && miss.length <= 2, `${o.code}: ${miss.map((c) => c.key).join(', ')}`); for (const c of miss) assert.ok(!c.need || Math.abs(c.is / c.need - 1) < 0.5, `${o.code} ${c.key}: ${c.is} against ${c.need}`); }
});

test('a made batch counts what was done again, and no comment swallows the code after it', () => {
  // F2 of the check of version 8: a line comment stood before the loop that adds up the repairs of the units, on the same line, so a made batch had nothing done again
  const d = setMake(startFor(CONTRACT), { route: 'weld', look: 'rt' }), bb = burnBackOf(d), b = basisOf(d, bb, -40, 60), made = P.manufacture(d, b, massOf(d, b.charge).parts, 4242, 400), sum = noShop(); for (const u of made.units) for (const k of Object.keys(sum) as (keyof typeof sum)[]) sum[k] += u.shop[k];
  assert.deepEqual(made.shop, sum); assert.ok(made.shop.repairs + made.shop.scrapped > 0, 'of 400 welded cases some are mended'); assert.ok(made.bill.rework > 0 && made.extra.cost === made.bill.rework);
  const code = /(for \((const|let) [\w\[\]{}, ]+ (of|in|=) |[;}] (const|let) \w+ = |[;}] return [\w({\[!])/, files = (dir: string): string[] => readdirSync(new URL(`../src/${dir}`, import.meta.url), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(`${dir}/${e.name}`) : e.name.endsWith('.ts') ? [`${dir}/${e.name}`] : []));
  const known = ['game/stand.ts:51'], found: string[] = []; // known: there before this round, and told to the coordinator: the bolts of the foot plate are not drawn
  for (const f of [...files('lib/game'), ...files('game')]) src(f).split('\n').forEach((l, i) => { if (/^\s*(\/\/|\*|\/\*)/.test(l)) return; const m = /(?<![:'"`\/])\/\/(?!\/)(.*)$/.exec(l); if (m && code.test(m[1]) && !known.includes(`${f}:${i + 1}`)) found.push(`${f}:${i + 1}: ${m[1].slice(0, 80)}`); });
  assert.deepEqual(found, [], 'code after a line comment on the same line is not run');
});

test('the words and the stored numbers that named a batch name the tenfold one: the film, the lessons, a swap, the sandbox', () => {
  for (const f of ['game/scenes/open.ts', 'game/scenes/how.ts']) { const t = src(f); assert.match(t, /const SHOWN = 8;/); assert.match(t, /eighty motors/i); assert.ok(!/orders eight motors|needs eight rocket motors|All eight are fired|One motor of eight\b|'Eight motors'/.test(t), f); assert.ok(!/= CONTRACT\.qty, (gap|done)/.test(t), `${f} draws eight, not eighty`); }
  assert.match(src('game/scenes/linescore.ts'), /10 \* lost <= mayLose\(10 \* n\)/); assert.match(src('game/scenes/linescore.ts'), /First ten of them are lost, and the customer still takes the batch\. Then twenty are lost/);
  const lesson = (k: string) => LESSONS.find((l) => l.key === k)!; assert.deepEqual(['notool', 'twenty', 'scanner'].map((k) => lesson(k).qty), [40, 200, 20]); assert.match(lesson('notool').task, /^Forty of these small motors/); assert.match(lesson('twenty').task, /orders two hundred/); assert.match(lesson('scanner').task, /^Twenty wide motors/);
  assert.ok(LESSONS.some((l) => /^A hundred and twenty of these motors take 106 working days/.test(l.task))); for (const l of LESSONS) assert.ok(!/\b(Twelve|Four) of these|a batch of 12\b/.test(l.task), l.key);
  const d = startFor(CONTRACT), f = factsOf(d); assert.equal(f.cost, costOf(d, massOf(d, f.prop).parts, f.prop, 120).total, 'a swap prices a batch of 120'); assert.equal(daysOf(d), planOf(d, burnBackOf(d), termsOf(120)).days);
  assert.match(src('game/panel.ts'), /qty: readQty\(typeof s\.qty === 'number' && !\(s\.v >= 8\) \? 10 \* s\.qty : s\.qty\)/, 'a sandbox batch that was kept before version 8 is ten times as large'); assert.match(src('lib/game/risk.ts'), /each \* linesOf\(t\.qty\) <= leaves/);
  assert.match(src('lib/game/failures.ts'), /a new batch of a hundred and twenty.*the other hundred and nineteen/s);
});
