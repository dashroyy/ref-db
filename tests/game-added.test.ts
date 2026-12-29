// The two routes that add metal layer on layer: a case printed in a powder bed, and one deposited by wire arc and turned to size. Where they are offered and what they are refused for, what they do to the plan
// and the bill, what a CT scan and hot isostatic pressing do, the special contract that takes them, and that the four usual routes plan as they did before. Every number of the two is a game value.
import { plainText } from '../src/lib/game/contractwords.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { lookFor } from '../src/lib/game/asking.ts';
import { pointsFor, sideOf } from '../src/lib/game/campaign.ts';
import { CONTRACT, SANDBOX, addedOpen, burnBackOf, choose, maxExpected, readDesign, review, setField, toContract } from '../src/lib/game/contract.ts';
import { ADDED, addedStock, laidRate, loadsOf } from '../src/lib/game/cost.ts';
import { LESSONS } from '../src/lib/game/lessons.ts';
import * as K from '../src/lib/game/make.ts';
import { LONG, addedIn, choicesOf, planOf, sayAdded, sayDays, sayLong, shareLost, termsOf } from '../src/lib/game/making.ts';
import { massOf } from '../src/lib/game/mass.ts';
import { grainOf, sizesOf } from '../src/game/hall/work.ts';
import { designOf } from '../src/lib/game/files.ts';
import { MISSIONS, SPECIALS, missionOf, specialAt, specialOf } from '../src/lib/game/missions.ts';
import { fire, type MotorDesign } from '../src/lib/game/motor.ts';
import { NEWS, NEWS_TO } from '../src/lib/game/news.ts';
import { wordsOf } from '../src/lib/game/options.ts';
import { codeFor, draftFor, makeOrder, readCode } from '../src/lib/game/orders.ts';
import { placesIn } from '../src/lib/game/places.ts';
import * as P from '../src/lib/game/plan.ts';
import { sheetOf } from '../src/lib/game/sheet.ts';
import { CASE_METALS } from '../src/lib/game/stock.ts';
import { WORDS } from '../src/lib/game/words.ts';

const sized = (od: number, L: number, mat: string) => choose(setField(setField(SANDBOX, 'caseOd', od, true, true), 'grainLength', L, true, true), 'caseMat', mat), short = sized(150, 440, 'maraging'), J = JSON.stringify;
const planned = (d: MotorDesign, n: number) => planOf(d, burnBackOf(d), termsOf(n)), row = (d: MotorDesign, n: number, key: string) => planned(d, n).bill.rows.find((r) => r.key === key), slot = (d: MotorDesign, n: number, key: string) => planned(d, n).slots.find((s) => s.key === key);
const PRINTED = ['maraging', 'titanium', 'inconel', 'ph174'], WIRED = ['titanium', 'maraging', 'inconel', 'ph174', 's4130', 'cdv', 'al2219'];

test('the four usual routes plan as they did before there were the two: plans, bills, schedules, cases with their flaws and made batches', () => {
  // the digest was taken with the code before the two routes, over the same motors. Version 7 of the orders, whose throat waits before it wears, moved it from 9383ef31ef39e3252a82; with the throats held as they were drawn both have the same digest. Eight digits of every number: Node 22 and Node 24 differ in the last ones
  const out: string[] = [], text = (v: unknown) => J(v, (_, q) => (typeof q === 'number' ? (Number.isFinite(q) ? +q.toPrecision(8) : String(q)) : q));
  for (const [od, L] of [[200, 860], [150, 440]]) for (const mat of ['d6ac', 'maraging', 's4130', 'titanium', 'aluminium', 'al2219', 'carbon']) {
    const d0 = sized(od, L, mat); for (const route of K.routesFor(mat)) for (const look of K.looksFor(route)) {
      const d = K.setMake(d0, { route, look, proof: look === 'ut' ? 1.1 : 0, charge: look === 'none' ? 'none' : 'xray' }), bb = burnBackOf(d), b = K.basisOf(d, bb, -20, 50), m = massOf(d, b.charge).parts;
      for (const n of [1, 12]) { const p = P.plan(d, b, m, n, { n: 200 }); out.push(text([od, L, mat, route, look, n, p.cost, p.days, p.lost, p.any, p.missed, p.critical, p.long, p.leaves, p.bill, p.slots, p.risk, p.warnings, d.jointEff, d.make])); }
      for (let i = 0; i < 8; i++) out.push(text(K.newCase(d, K.makeOf(d), 77 + od, i, i % 2))); const made = P.manufacture(d, b, m, 4242 + od, 5); out.push(text([made.delivered, made.shop, made.days, made.bill.total, made.reports, made.units.map((u) => [u.truth, u.crack, u.notes, u.built])]));
    }
  }
  assert.equal(out.length, 1848); assert.equal(createHash('sha256').update(out.join('\n')).digest('hex').slice(0, 20), '69f18ef8d3ca89331447');
  for (const mat of Object.keys(CASE_METALS)) for (const r of K.routesFor(mat)) assert.ok(!K.isAdded(r), `${mat}: routesFor has the usual routes alone, for the rivals and the searches`);
});

test('a printed case has to fit the powder bed and its metal has to print, a deposited one needs a wire, and a design that asks for more is mended', () => {
  for (const mat of Object.keys(CASE_METALS)) { assert.deepEqual(K.addedFor(mat, 200), [...(PRINTED.includes(mat) ? ['lpbf'] : []), ...(WIRED.includes(mat) ? ['waam'] : [])], mat); assert.deepEqual(K.addedFor(mat, 0), [], 'none while the diameter is not known'); }
  assert.deepEqual(K.addedFor('maraging', K.PRINT.bed), ['lpbf', 'waam']); assert.deepEqual(K.addedFor('maraging', K.PRINT.bed + 1), ['waam'], 'too wide for the bed'); assert.deepEqual(K.addedFor('s4130', 900), ['waam'], 'a robot reaches any diameter');
  assert.deepEqual(K.addedFor('maraging', K.ARC.from - 1), ['lpbf'], 'too small for the bead: the small ones are printed, the large ones deposited'); assert.deepEqual(K.addedFor('s4130', 150), []); assert.equal(K.ARC.from, 200);
  assert.deepEqual(K.looksFor('lpbf'), ['none', 'ct'], 'the skin of a printed case is as it was built: no penetrant, no probe'); assert.deepEqual(K.looksFor('waam'), K.looksFor('weld')); for (const r of ['weld', 'flow', 'bar', 'wound'] as const) assert.ok(!K.looksFor(r).includes('ct'));
  // legal by the metal and the diameter; without a diameter there are the four usual routes alone
  assert.equal(K.legalMake('maraging', { route: 'lpbf' }).route, 'weld'); assert.equal(K.legalMake('maraging', { route: 'lpbf' }, 200).route, 'lpbf'); assert.equal(K.legalMake('maraging', { route: 'lpbf' }, 400).route, 'weld'); assert.equal(K.legalMake('d6ac', { route: 'lpbf' }, 200).route, 'weld'); assert.equal(K.legalMake('aluminium', { route: 'waam' }, 200).route, K.usualMake('aluminium').route);
  assert.deepEqual(K.legalMake('maraging', { route: 'lpbf', look: 'ut', hip: true }, 200), { route: 'lpbf', look: 'ct', proof: 0, charge: 'none', hip: true }); assert.deepEqual(K.legalMake('maraging', { route: 'weld', hip: true }, 200), { route: 'weld', look: 'rt', proof: 0, charge: 'none' }, 'only a printed case is pressed');
  // a stored design, a link: read as far as the metal and the diameter allow
  const p = K.setMake(short, { route: 'lpbf', look: 'ct', hip: true }); assert.deepEqual(readDesign(JSON.parse(J(p))), p); assert.equal(readDesign({ ...JSON.parse(J(p)), caseMat: 'd6ac' })!.make!.route, 'weld'); assert.equal(readDesign({ ...JSON.parse(J(p)), caseOd: 400 })!.make!.route, 'weld');
  // another diameter can take the route away, and another metal too; a deposited case stays at any diameter
  const wide = setField(p, 'caseOd', 400, true, true); assert.equal(wide.make!.route, 'weld'); assert.equal(wide.make!.hip, undefined); assert.equal(wide.jointEff, K.jointEffOf('maraging', wide.make!)); assert.equal(setField(p, 'caseOd', 300, true, true).make!.route, 'lpbf');
  assert.equal(choose(p, 'caseMat', 'titanium').make!.route, 'lpbf'); assert.equal(choose(p, 'caseMat', 'd6ac').make!.route, 'weld'); const laid = K.setMake(sized(250, 860, 'maraging'), { route: 'waam' }); assert.equal(laid.make!.route, 'waam'); assert.equal(setField(laid, 'caseOd', 900, true, true).make!.route, 'waam'); assert.equal(setField(laid, 'caseOd', 150, true, true).make!.route, 'weld', 'and too small for the bead');
  // and the page says why a route is missing
  assert.equal(K.whyNot(short, 'lpbf'), ''); assert.match(K.whyNot(sized(400, 440, 'maraging'), 'lpbf'), /^A printed case has to fit the powder bed, which takes 380 mm\. This one is 400 mm\.$/); assert.match(K.whyNot(SANDBOX, 'lpbf'), /^D6AC steel is not printed here: a steel with this much carbon tends to crack/); assert.match(K.whyNot(sized(200, 860, 'aluminium'), 'waam'), /^Aluminium 7075-T6 is not deposited: it tears as the melt freezes\.$/); assert.equal(K.whyNot(sized(200, 860, 'carbon'), 'lpbf'), '');
  assert.equal(sayAdded(SANDBOX, true).length, 2); assert.deepEqual(sayAdded(SANDBOX, false), []); assert.deepEqual(sayAdded(short, true), ['A case of 150 mm is too small to deposit: the bead is wide, and that route begins at 200 mm.']); assert.deepEqual(sayAdded(sized(250, 860, 'maraging'), true), []);
});

test('a motor without the new choices is the motor that it was: no new key, the same text, the same joint efficiency', () => {
  for (const mat of Object.keys(CASE_METALS)) { const d = K.setMake(sized(200, 860, mat), {}); assert.deepEqual(Object.keys(d.make!), ['route', 'look', 'proof', 'charge'], mat); assert.equal(K.makeOf(d).hip, undefined); assert.deepEqual(readDesign(JSON.parse(J(d))), d); }
  assert.equal(J(K.setMake(SANDBOX, { look: 'ut' }).make), '{"route":"weld","look":"ut","proof":0,"charge":"none"}'); assert.equal(J(K.setMake(K.setMake(short, { route: 'lpbf', hip: true }), { hip: undefined }).make), '{"route":"lpbf","look":"ct","proof":0,"charge":"none"}', 'without the pressing nothing is written down');
  // what a wall counts for on paper, by what has been done to it (game values)
  const eff = (m: Partial<K.Make>, mat = 'maraging') => K.setMake(sized(m.route === 'waam' ? 250 : 150, 440, mat), m).jointEff; assert.deepEqual([eff({ route: 'lpbf', look: 'none' }), eff({ route: 'lpbf', look: 'none', hip: true }), eff({ route: 'lpbf', look: 'ct' }), eff({ route: 'lpbf', look: 'ct', hip: true })], [0.8, 0.85, 0.9, 0.95]);
  assert.deepEqual([eff({ route: 'waam', look: 'none' }, 'titanium'), eff({ route: 'waam', look: 'pt' }, 'titanium'), eff({ route: 'waam', look: 'ut' }, 'titanium'), eff({ route: 'waam', look: 'ut' })], [+(0.65 * 0.95).toFixed(4), +(0.65 * 0.95).toFixed(4), +(0.9 * 0.95).toFixed(4), 0.72], 'weld metal all through: the numbers of a seam, times its strength');
  for (const mat of WIRED) assert.ok(K.ARC.strength[mat] > 0.7 && K.ARC.strength[mat] <= 1, mat);
});

test('the campaign and the demonstration are made without the two, the drawn orders and the special contract with them, and no rival prints', () => {
  const drawn = [1, 2, 3, 1, 2, 3].map((level, i) => makeOrder(level as 1, 940 + i)); for (const m of MISSIONS) assert.equal(addedOpen(m.order), false, m.code); assert.equal(addedOpen(CONTRACT), false); for (const o of drawn) assert.equal(addedOpen(o), !o.noPrint, `${o.code}: as its customer says (tests/game-first.test.ts)`); const yes = drawn.find(addedOpen)!; assert.ok(yes); for (const s of SPECIALS) assert.equal(addedOpen(s.order), true);
  for (const o of [CONTRACT, ...MISSIONS.map((m) => m.order), ...SPECIALS.map((s) => s.order), ...drawn]) { assert.ok(!K.isAdded(K.makeOf(o.rival.design).route), `${o.code}: the rival`); assert.equal(K.isAdded(K.makeOf(draftFor(o)).route), o.code === 'x-3', `${o.code}: the first draft, but for the contract that is about a print which does not pay`); } for (const m of MISSIONS) assert.ok(!K.isAdded(K.makeOf(m.chief).route) && !('added' in m.order));
  // the page: in the sandbox, a lesson and an open order the routes are on the list, in the campaign they are not
  const routes = (d: MotorDesign, added: boolean) => choicesOf(d, added).find((c) => c.key === 'route')!.options.map((o) => o.value); assert.deepEqual(routes(short, true), ['weld', 'flow', 'bar', 'lpbf']); assert.deepEqual(routes(sized(250, 860, 'maraging'), true), ['weld', 'flow', 'bar', 'lpbf', 'waam']); assert.deepEqual(routes(sized(400, 860, 'maraging'), true), ['weld', 'flow', 'bar', 'waam']); assert.deepEqual(routes(short, false), ['weld', 'flow', 'bar']); assert.deepEqual(routes(SANDBOX, true), ['weld', 'flow', 'bar'], 'D6AC is neither printed nor deposited');
  assert.equal(addedIn(termsOf(12)), true, 'the sandbox and the lessons'); assert.equal(addedIn(termsOf(null, yes)), true); assert.equal(addedIn(termsOf(null, SPECIALS[0].order)), true); for (const m of MISSIONS) assert.equal(addedIn(termsOf(null, m.order)), false, m.code); assert.equal(addedIn(termsOf(null)), false, 'the demonstration');
  // a printed motor that is brought to a contract of the campaign goes the usual way, and says so; one that an order takes stays as it is, unless its case is too wide for the bed
  const p = K.setMake(short, { route: 'lpbf', look: 'ct', hip: true, proof: 1.1, charge: 'xray' }), at = toContract(p, MISSIONS[6].order); assert.deepEqual(at.design.make, { route: 'weld', look: 'rt', proof: 1.1, charge: 'xray' }); assert.equal(at.design.jointEff, 0.9); assert.ok(at.kept.some((k) => k === 'Route of the case: rolled and welded, not printed in a powder bed. This contract is made by the four usual routes.'), at.kept.join(' | '));
  const here = toContract(K.setMake(setField(short, 'caseOd', 160, true, true), { route: 'lpbf', look: 'ct' }), SPECIALS[0].order); assert.equal(here.design.make!.route, 'lpbf'); assert.ok(!here.kept.some((k) => /^Route/.test(k)));
  const big = { ...yes, od: 400 }, far = toContract(p, big); assert.equal(far.design.make!.route, 'weld'); assert.ok(far.kept.some((k) => k === 'Route of the case: rolled and welded, not printed in a powder bed. A case of 400 mm does not fit the powder bed.'), far.kept.join(' | '));
  assert.deepEqual(toContract(MISSIONS[0].draft, MISSIONS[0].order).kept, [], 'and a motor of before is not touched');
});

test('the special contract stands beside the campaign: a code of its own, a rival that bids its own motor, a draft that meets every line, and a printed case wins it', () => {
  const s = SPECIALS[0], o = s.order; assert.equal(o.code, 'x-1'); assert.equal(o.level, 0); assert.equal(o.added, true); assert.equal(o.qty, 2, 'one for the day, and a spare'); assert.equal(missionOf(o.code), null); assert.equal(specialOf('x-1'), s); assert.equal(specialAt(o.seed), s); assert.equal(specialOf('c-1'), null);
  assert.deepEqual(readCode('x-1'), { level: 0, seed: o.seed }); assert.deepEqual(readCode('https://example.org/game/#c=x-1'), { level: 0, seed: o.seed }); assert.equal(readCode('x-9'), null); assert.equal(codeFor(0, o.seed), 'x-1'); assert.equal(makeOrder(0, o.seed), o); assert.equal(draftFor(o), s.draft);
  assert.ok(!MISSIONS.some((m) => m.order.seed === o.seed) && o.seed !== CONTRACT.seed, 'a seed of its own'); assert.equal(codeFor(0, CONTRACT.seed), CONTRACT.code); for (const m of MISSIONS) assert.equal(codeFor(0, m.order.seed), m.code);
  const r = sideOf(o.rival.design, o); assert.ok(r.r.pass, 'the rival meets every line'); for (const [a, b, tol] of [[r.mass, o.rival.mass, 0.006], [r.cost, o.rival.cost, 0.6], [r.days, o.rival.days, 0.06], [r.lost, o.rival.lost, 1e-9]]) assert.ok(Math.abs(a - b) <= tol, `${a} for ${b}`);
  assert.ok(review(s.draft, burnBackOf(s.draft), o).pass, 'the first draft meets every line'); assert.deepEqual(readDesign(JSON.parse(J(s.draft))), s.draft); assert.deepEqual(toContract(s.draft, o).design, s.draft); assert.equal(K.makeOf(s.draft).route, 'flow'); assert.ok(o.text.join(' ').length < 520 && /3D-print/.test(plainText(o)));
  // the same motor with a quick cone, its case made in four ways, each with the thinnest wall that meets the order, as a player would deliver it: the tool and the stock are what the date waits for
  const quick = choose(o.rival.design, 'coneMat', 'block'), most = maxExpected(quick, fire(quick, { tempC: o.tHot, holds: true }, burnBackOf(quick))).p, made = (mat: string, m: Partial<K.Make>) => { const d0 = K.setMake(choose({ ...quick, make: undefined }, 'caseMat', mat), m), d = [1.01, 1.03, 1.06, 1.1, 1.15, 1.3].map((k) => setField(d0, 'wall', K.wallFor(d0, k * o.burstFactor, most), false)).find((e) => review(e, burnBackOf(e), o).pass) ?? d0, q = sideOf(d, o); assert.ok(q.r.pass, `${mat} ${m.route}`); return { days: q.days, cost: q.cost, points: pointsFor(o, q) }; };
  const bar = made('s4130', { route: 'bar', look: 'none' }), flow = made('maraging', { route: 'flow', look: 'ut' }), weld = made('maraging', { route: 'weld', look: 'rt' }), print = made('maraging', { route: 'lpbf', look: 'none' });
  assert.ok(print.days < bar.days - 6 && bar.days < weld.days - 10 && weld.days < flow.days - 10, J([print.days, bar.days, weld.days, flow.days])); assert.ok(print.cost > bar.cost, 'and it is paid for'); assert.ok(print.points > bar.points + 8 && bar.points > weld.points + 15, J([print.points, bar.points, weld.points, flow.points]));
  assert.deepEqual(K.addedFor('s4130', o.od), [], 'a case this small is not deposited: here it is the print or a usual route');
});

test('a printed case in the plan: powder from the shelf, the hours of the machine, a furnace, no tool. Ready first for a few small motors, dearer than a weld at any batch, and dearer than flow forming from about five', () => {
  const at = (m: Partial<K.Make>, d = short) => K.setMake(d, m), print = at({ route: 'lpbf', look: 'ct' }), flow = at({ route: 'flow', look: 'pt' }), weld = at({ route: 'weld', look: 'rt' }), bar = at({ route: 'bar', look: 'pt' }), wire = at({ route: 'waam', look: 'ut' }, sized(250, 440, 'maraging'));
  // the steps: the powder is there in 6 days where maraging steel takes 35, and no tool is waited for; then the furnace, the cut from the plate, the scan; and the papers of a young process
  const steps = P.stepsOf(print, 4), of = (key: string) => steps.find((s) => s.key === key)!; assert.deepEqual(steps.slice(0, 6).map((s) => s.key), ['draw', 'stock', 'tool', 'case', 'heat', 'finish']); assert.equal(of('stock').days, 6); assert.equal(of('stock').name, 'Powder for the cases'); assert.equal(of('tool').days, 4); assert.equal(of('heat').days, 4); assert.deepEqual(of('finish').after, ['heat']); assert.deepEqual(of('look').after, ['finish']); assert.equal(of('papers').days, 7);
  assert.equal(P.stepsOf(at({ route: 'lpbf', look: 'none', hip: true }), 4).find((s) => s.key === 'heat')!.days, 12, 'pressing at an outside house adds 8 days'); assert.deepEqual(P.stepsOf(at({ route: 'lpbf', look: 'none' }), 4).find((s) => s.key === 'line')!.after, ['finish', 'rubber']); assert.deepEqual(P.stepsOf(wire, 4).filter((s) => ['heat', 'finish'].includes(s.key)).map((s) => s.key), ['heat']);
  const kg = massOf(print, 0).parts.case, stock = addedStock(print, kg); assert.ok(Math.abs(stock.hours - ((kg / print.caseRho) * 1e6 * ADDED.lpbf.supports) / ADDED.lpbf.rate) < 1e-9 && stock.hours > 15 && stock.hours < 45, `${stock.hours} h for ${kg} kg`); assert.equal(stock.pieces, 1); assert.ok(Math.abs(of('case').days - (1 + (stock.hours / 20) * 4 ** (1 + Math.log2(0.98)))) < 1e-9);
  const done = (d: MotorDesign, key: string) => slot(d, 4, key)!.end; assert.ok(done(print, 'look') < done(weld, 'look') - 15 && done(weld, 'look') < done(flow, 'look') - 10, J([done(print, 'look'), done(weld, 'look'), done(flow, 'look')])); assert.ok(planned(print, 4).days < planned(weld, 4).days - 8 && planned(print, 4).days < planned(bar, 4).days - 5);
  // the bill: nothing but the build file is paid once, the furnace is paid by the load, and the price of a case hardly falls with the batch
  assert.equal(row(print, 4, 'heat')!.name, 'Heat treatment'); assert.equal(row(print, 4, 'heat')!.each, (2 * ADDED.lpbf.furnace) / 4); assert.equal(row(at({ route: 'lpbf', look: 'ct', hip: true }), 4, 'heat')!.each, (2 * (ADDED.lpbf.furnace + ADDED.lpbf.hip)) / 4); assert.equal(row(weld, 4, 'heat'), undefined); assert.equal(loadsOf(print, 20), 2); assert.equal(loadsOf(weld, 20), 0);
  const one = (d: MotorDesign, n: number) => { const r = row(d, n, 'case')!; return r.each + r.once / n + (row(d, n, 'heat')?.each ?? 0); }; assert.ok(one(print, 20) > 0.8 * one(print, 4), 'a machine hour does not learn'); assert.ok(one(flow, 20) < 0.45 * one(flow, 4), 'a tool is shared');
  const cost = (d: MotorDesign, n: number) => planned(d, n).cost, even = [1, 2, 3, 4, 5, 6, 8, 10, 12].find((n) => cost(flow, n) < cost(print, n))!; assert.ok(even >= 4 && even <= 10, `flow forming is the cheaper one from ${even} motors`); for (const n of [1, 4, 12, 20]) assert.ok(cost(weld, n) < cost(print, n), `a weld is cheaper at ${n}`); assert.ok(cost(print, 4) < cost(bar, 4), 'and bar in a dear metal is not');
  // a case that is longer than the bed is printed in pieces with a weld round it, and a wide and long one costs more than a flow-formed one already at four
  const long = at({ route: 'lpbf', look: 'ct' }, sized(200, 1000, 'maraging')); assert.equal(addedStock(long, 10).pieces, 3); assert.ok(planned(long, 4).warnings.some((w) => /^This case is longer than the powder bed takes in one piece, 450 mm\. It is printed in 3 pieces/.test(w))); assert.ok(cost(long, 4) > cost(at({ route: 'flow', look: 'pt' }, sized(200, 1000, 'maraging')), 4));
  // a deposited case is laid down thick and turned: twice its mass in wire for a wall of 3 mm, more for a thinner one and less for a thicker
  const w = addedStock(wire, 3); assert.ok(Math.abs(w.kg - 3 * (K.ARC.least / wire.wall)) < 1e-9 && w.kg > 6 && w.lathe > 0, J(w)); for (const [wall, laid] of [[1.5, 6], [3, 6], [3.5, 6.5], [6, 9]]) assert.ok(Math.abs(addedStock(K.setMake(setField(sized(250, 440, 'maraging'), 'wall', wall, true), { route: 'waam' }), 3).kg - (3 * laid) / wall) < 1e-9, `a wall of ${wall} mm is laid down ${laid} mm thick: the waves of the bead do not grow with it`);
  assert.ok(planned(print, 4).warnings.some((x) => /^A printed wall counts for 0\.90 of the metal without hot isostatic pressing\./.test(x))); assert.ok(planned(at({ route: 'waam', look: 'none' }, sized(250, 440, 'maraging')), 4).warnings.some((x) => /^A deposited wall is weld metal all through\./.test(x)));
});

test('a CT scan finds a share of what it scans: less in a wider case, whatever the wall, and a flat flaw less well', () => {
  assert.equal(K.a90('ct', 1, 150), 0.225); assert.equal(K.a90('ct', 3, 150), 0.225); assert.equal(K.a90('ct', 1, 380), 0.0015 * 380); assert.equal(K.a90('ct', 1, 20), K.CT.least); assert.equal(K.a90('ut', 1.5), 0.76, 'the others are as they were'); assert.equal(K.a90('rt', 2), 1.4);
  const chance = (od: number, a: number, ac?: number) => K.chanceOf('ct', { a, open: false, ...(ac === undefined ? {} : { ac }) }, 1.5, undefined, od); assert.ok(Math.abs(chance(150, 0.225) - 0.9) < 1e-3); assert.ok(chance(150, 0.4) > chance(250, 0.4) && chance(250, 0.4) > chance(380, 0.4)); assert.ok(chance(150, 0.3, 0.1) < chance(150, 0.3, 0.4) && Math.abs(chance(150, 0.45, 0.1) - 0.9) < 1e-3);
  const d = (od: number) => K.setMake(sized(od, 440, 'maraging'), { route: 'lpbf', look: 'ct' }); assert.equal(K.missedBy(d(150)), 0.225); assert.equal(K.missedBy(d(350)), 0.525); assert.equal(K.missedBy(K.setMake(d(150), { look: 'none' })), d(150).wall);
  // so in a wide case with a thin wall the scan lets through what bursts it, and a small one it clears
  const wide = K.setMake(setField(sized(350, 440, 'maraging'), 'wall', 1.2, true), { route: 'lpbf', look: 'ct' }), small = d(150), pw = planned(wide, 2), ps = planned(small, 2); assert.ok(pw.missed! > pw.critical! && shareLost(pw) > 0.004, J([pw.missed, pw.critical, shareLost(pw)])); assert.ok(ps.missed! < ps.critical! && shareLost(ps) < 0.001);
});

test('hot isostatic pressing shuts most of the flaws inside a printed wall and none that reaches a surface, makes it tougher, and takes days and money', () => {
  const wide = setField(sized(350, 440, 'maraging'), 'wall', 1.2, true), bare = K.setMake(wide, { route: 'lpbf', look: 'none' }), hip = K.setMake(bare, { hip: true }); let born = 0, left = 0, open = 0, kept = 0;
  for (let i = 0; i < 3000; i++) { const a = K.newCase(bare, K.makeOf(bare), 5, i, 0), b = K.newCase(hip, K.makeOf(hip), 5, i, 0); assert.equal(b.wall, a.wall); for (const f of a.flaws) { if (f.open) { open++; assert.ok(b.flaws.some((q) => q.a === f.a && q.open), 'an open one stays'); } else { born++; if (b.flaws.some((q) => q.a === f.a && !q.open)) left++; } } kept += b.flaws.length; assert.ok(b.flaws.every((q) => a.flaws.some((f) => f.a === q.a)), 'and it adds none'); }
  assert.ok(open > 500 && born > 500 && Math.abs(left / born - K.PRINT.left) < 0.04, `${left} of ${born} inside the wall are left`); assert.equal(kept, open + left); assert.ok(K.kicAt(hip, K.makeOf(hip), 20) > K.kicAt(bare, K.makeOf(bare), 20) && K.kicAt(bare, K.makeOf(bare), 20) === 0.6 * 100);
  const a = planned(bare, 2), b = planned(hip, 2); assert.ok(shareLost(b) < 0.6 * shareLost(a) && shareLost(a) > 0.01, J([shareLost(a), shareLost(b)])); assert.ok(b.days > a.days + 7 && b.cost > a.cost); assert.ok(b.critical! > a.critical!);
  // flaws go with the volume of the metal, and their size is set by the layer and not by the wall: in a thin wall they take a larger share
  const mean = (d: MotorDesign) => { let n = 0; for (let i = 0; i < 2000; i++) n += K.newCase(d, K.makeOf(d), 9, i, 0).flaws.length; return n / 2000; }, small = K.setMake(sized(150, 440, 'maraging'), { route: 'lpbf', look: 'none' }); assert.ok(Math.abs(mean(bare) / mean(small) - (350 * 1.2) / (150 * small.wall)) < 0.25, J([mean(bare), mean(small)]));
  const deep = (d: MotorDesign) => { const all = Array.from({ length: 4000 }, (_, i) => K.newCase(d, K.makeOf(d), 3, i, 0).flaws).flat().map((f) => f.a).sort((x, y) => x - y); return all[all.length >> 1]; }; assert.ok(Math.abs(deep(bare) - 0.12) < 0.02 && Math.abs(deep(small) - 0.12) < 0.02, J([deep(bare), deep(small)]));
});

test('the page says it: the small print on every card of the two routes, their words in Guide, a line of news, and no name of a company or a product', () => {
  const groups = choicesOf(K.setMake(short, { route: 'lpbf', look: 'ct', hip: true }), true), opt = (key: string, v: unknown) => groups.find((c) => c.key === key)!.options.find((o) => o.value === v)!; assert.deepEqual(groups.map((c) => c.key), ['route', 'look', 'hip', 'proof', 'charge']);
  for (const [k, v] of [['route', 'lpbf'], ['look', 'ct'], ['hip', true]] as const) assert.equal(opt(k, v).note, K.ADDED_NOTE, `${k} ${v}`); assert.equal(choicesOf(sized(250, 860, 'maraging'), true)[0].options.find((o) => o.value === 'waam')!.note, K.ADDED_NOTE, 'route waam'); for (const [k, v] of [['route', 'weld'], ['route', 'flow'], ['route', 'bar'], ['look', 'none'], ['hip', false], ['proof', 0]] as const) assert.equal(opt(k, v).note, undefined, `${k} ${v}`);
  assert.equal(K.ADDED_NOTE, 'A young process. We found no public data on printed motor cases: its flaw rates, prices and days are game values.'); assert.deepEqual(choicesOf(short, true).map((c) => c.key), ['route', 'look', 'proof', 'charge'], 'the fifth group is for a printed case alone'); assert.equal(opt('hip', true).chosen, true); assert.equal(opt('hip', false).design.make!.hip, undefined);
  const page = readFileSync(new URL('../src/game/makepage.ts', import.meta.url), 'utf8'); assert.match(page, /\.\.\.\(o\.note \? \[h\('small', \{ className: 'young' \}, o\.note\)\] : \[\]\)/); assert.match(page, /isAdded\(makeOf\(d\)\.route\) \? \[h\('p', \{ className: 'hint', 'data-k': 'young' \}, ADDED_ALL\)\] : \[\]/); assert.match(readFileSync(new URL('../src/pages/game/index.astro', import.meta.url), 'utf8'), /\.opt small\.young \{/);
  for (const name of [K.ROUTES.lpbf.name, K.ROUTES.waam.name, K.LOOKS.ct.name, K.HIP.name, 'Treatment of the printed case']) assert.ok(WORDS[name]?.length > 60, name);
  for (const [q, name] of [['additive', 'Printed in a powder bed'], ['printed', 'Printed in a powder bed'], ['powder bed', 'Printed in a powder bed'], ['3D printed case', 'Printed in a powder bed'], ['wire arc', 'Wire arc deposited'], ['WAAM', 'Wire arc deposited'], ['CT', 'CT scan'], ['HIP', 'Hot isostatic pressing']]) assert.equal(lookFor(q).words[0]?.name, name, q);
  assert.equal(lookFor('additive').words[1]?.name, 'Wire arc deposited'); assert.equal(lookFor('3D print').words[0]?.name, '3D model', 'the file to download is still found by its own words'); assert.equal(lookFor('STL').words[0]?.name, '3D model');
  const line = NEWS.find((n) => n.key === 'printed')!; assert.equal(line.to, 'make'); assert.ok(line.text.length <= 70); assert.equal(NEWS_TO.make.at, '#making');
  // nothing in the game names a maker, a machine or a programme
  const said = [...Object.values(K.ROUTES).flatMap((r) => [r.name, r.about, r.flaw]), ...Object.values(K.LOOKS).flatMap((l) => [l.name, l.about]), K.HIP.name, K.HIP.about, K.HIP.none, K.ADDED_NOTE, K.ADDED_ALL, K.ADDED_SHUT, ...SPECIALS.flatMap((s) => [s.order.title, ...s.order.text, s.bench, s.about]), ...LESSONS.filter((l) => ['notool', 'twenty', 'scanner'].includes(l.key)).flatMap((l) => [l.title, l.task, l.hint, l.why, l.showed ?? '']), ...['Printed in a powder bed', 'Wire arc deposited', 'CT scan', 'Hot isostatic pressing', 'Treatment of the printed case'].map((k) => WORDS[k]), line.text].join(' ');
  assert.ok(!/NASA|ESA\b|Stargate|MELD|Sciaky|EBAM|Relativity|Velo|EOS\b|SLM Solutions|Renishaw|Titomic|SPEE3D|Norsk|Ursa|Northrop|Orbital|Lockheed|Arcam|Cranfield|Thales|GKN|Impact Innov|Inconel 718 by/.test(said)); assert.ok(!/\b\d+ ?(W|kW|°C|mm\/s|J\/mm)\b.*laser|laser power|scan speed|layer thickness/i.test(said), 'and no setting of a real process');
});

test('the days of a deposited and of a printed case stay sensible as they get large: a few wide cases are ready before rings and forgings, a small one gains little', () => {
  const sizes: [number, number][] = [[200, 860], [300, 1200], [400, 1600], [600, 2400], [800, 3200], [1000, 4000]], made = (d: MotorDesign, route: K.Route, look: K.Look) => K.setMake(d, { route, look, charge: 'xray' }), took = (d: MotorDesign, n: number) => { const s = slot(d, n, 'case')!; return s.end - s.start; }, ready = (d: MotorDesign, n: number) => slot(d, n, 'case')!.end;
  for (const mat of ['titanium', 'maraging', 'al2219', 's4130']) {
    const all = sizes.map(([od, L]) => made(sized(od, L, mat), 'waam', 'ut')), days = all.map((d) => took(d, 8)), kg = all.map((d) => massOf(d, 0).parts.case); assert.ok(all.every((d) => K.makeOf(d).route === 'waam'));
    for (let i = 1; i < days.length; i++) { assert.ok(days[i] > days[i - 1], `${mat}: a larger case takes longer, ${J(days)}`); assert.ok(days[i] / days[i - 1] < 0.8 * (kg[i] / kg[i - 1]), `${mat}: and less than its metal grows, ${J(days)}`); } assert.ok(days[0] > 15 && days.at(-1)! < 160, `${mat}: eight cases, ${J(days)}`);
    for (const [i, [od]] of sizes.entries()) { const w = Math.max(K.ARC.least, all[i].wall + K.ARC.skim), r = laidRate(mat, od, w), s = addedStock(all[i], kg[i]); assert.ok(r >= 0.4 && r <= ADDED.waam.most, `${r} kg/h`); assert.ok(Math.abs(s.hours * r - s.kg) < 1e-6, 'the bill and the days go by the same hours'); }
    // two or four wide ones are ready before a ring that is flow formed and before solid bar, and two also before a weld, whose sheet has to come first; small ones in a batch of eight stay far longer in the shop than a weld
    for (const [od, L] of sizes.slice(3)) for (const n of [2, 4]) for (const route of K.routesFor(mat)) if (route === 'flow' || route === 'bar' || (route === 'weld' && n === 2)) assert.ok(ready(made(sized(od, L, mat), 'waam', 'ut'), n) < ready(made(sized(od, L, mat), route, route === 'weld' ? 'ut' : 'pt'), n), `${mat} ${od} mm, ${n} by ${route}`);
    assert.ok(took(all[0], 8) > 1.7 * took(made(sized(200, 860, mat), 'weld', 'ut'), 8), mat);
  }
  assert.equal(laidRate('s4130', 5000, 9), 10, 'and no faster than the arc is known for'); assert.equal(addedStock(made(sized(1000, 4000, 'titanium'), 'waam', 'ut'), 700).pieces, 4); assert.ok(planned(made(sized(600, 2400, 'titanium'), 'waam', 'ut'), 2).warnings.some((w) => /^One robot builds up to 1\.1 m of a case\. This one is longer, so 3 pieces are built side by side/.test(w)));
  // the hall shows as many pieces as the plan has
  for (const [od, L] of [[160, 440], [150, 455], [380, 1600], [1000, 4000], [600, 1100], [200, 1105]] as const) { const d = sized(od, L, 'maraging'); for (const route of ['lpbf', 'waam'] as const) assert.equal(K.casePieces(grainOf(sizesOf(d)), route), K.casePieces(d, route), `${route} ${od} × ${L}`); }
  // printed, up to the edge of the bed: the pieces are built side by side, so a long case takes about as long as one of its pieces. The hours, and the price with them, are those of the whole
  const prints = [[150, 440], [200, 860], [250, 1000], [300, 1200], [350, 1500], [380, 1600]].map(([od, L]) => made(sized(od, L, 'titanium'), 'lpbf', 'ct')), days = prints.map((d) => took(d, 8)); for (let i = 1; i < days.length; i++) assert.ok(days[i] > days[i - 1], J(days)); assert.ok(days.at(-1)! < 160, J(days)); assert.ok(took(prints.at(-1)!, 2) < 45);
  const edge = addedStock(prints.at(-1)!, 40); assert.deepEqual([edge.pieces, +edge.share.toFixed(3)], [4, 0.281]); assert.equal(addedStock(made(sized(300, 2200, 'titanium'), 'lpbf', 'ct'), 40).share, 0.25, 'four machines at the most');
  // and nobody wins days with a millimetre: at the length where a second piece begins the days go on as before, but for the weld between the two
  for (const [route, look, od, L] of [['waam', 'ut', 400, K.ARC.tall], ['lpbf', 'ct', 200, K.PRINT.tall]] as const) { const a = took(made(sized(od, L, 'titanium'), route, look), 4), b = took(made(sized(od, L + 5, 'titanium'), route, look), 4); assert.ok(b > a && b < a + 3, `${route}: ${a} and ${b} days`); }
});

test('a plan of more than two years is told in a plain sentence, whatever the route', () => {
  const bar = planned(K.setMake(sized(1000, 4000, 'titanium'), { route: 'bar', look: 'pt' }), 8); assert.ok(bar.days > 4000, 'the plan itself keeps its days'); assert.match(sayLong(bar, true), /^This batch would take about \d\d years, and no customer waits that long\. The longest step is making the cases, about \d\d years\. Try another route for the case, or fewer motors\.$/); assert.match(sayLong(bar, false), /Try another route for the case\.$/);
  assert.equal(LONG, 500); assert.deepEqual([1, 63.4, 500.4, 501, 625, 8359].map(sayDays), ['1 day', '63 days', '500 days', 'about 2 years', 'about 2.5 years', 'about 33 years']); assert.equal(sayLong(planned(short, 4), true), '');
  const page = readFileSync(new URL('../src/game/makepage.ts', import.meta.url), 'utf8'); assert.match(page, /sayLong\(p, hooks\.now\(\)\.own\)/); assert.match(page, /Math\.round\(p\.days\) > LONG \? `over \$\{LONG\}`/);
});

test('three lessons on a printed case, each with a batch of its own', () => {
  const of = (key: string) => LESSONS.find((l) => l.key === key)!; assert.deepEqual(['notool', 'twenty', 'scanner'].map((k) => [of(k).qty, of(k).make, K.makeOf(of(k).start).route, K.makeOf(of(k).answer).route]), [[4, true, 'flow', 'lpbf'], [20, true, 'lpbf', 'weld'], [2, true, 'lpbf', 'lpbf']]);
  assert.equal(LESSONS.filter((l) => l.qty !== undefined).length, 3, 'the others plan twelve motors, as they did'); assert.equal(Math.round(planned(of('notool').start, 4).days), 90); assert.equal(Math.round(planned(of('notool').answer, 4).days), 63); assert.equal(Math.round(planned(of('twenty').start, 20).cost / 100), 124);
  // what the end of the second lesson says about its own motor: the rollers pay from five, the weld is cheaper always, ten days later with four and no later with twenty
  const twenty = of('twenty').start, by = (route: K.Route, look: K.Look, n: number) => planned(K.setMake(twenty, { route, look }), n); assert.equal([1, 2, 3, 4, 5, 6, 7].find((n) => by('flow', 'pt', n).cost < planned(twenty, n).cost), 5); for (const n of [1, 2, 4, 20]) assert.ok(by('weld', 'rt', n).cost < planned(twenty, n).cost, `${n}`);
  assert.equal(Math.round(by('weld', 'rt', 4).days - planned(twenty, 4).days), 10); assert.ok(by('weld', 'rt', 20).days < planned(twenty, 20).days); assert.match(of('twenty').why, /here five for the rollers .* cheaper from the first motor on\. With four motors the print is still ready ten days before it, and with twenty that lead is gone/);
  assert.match(readFileSync(new URL('../src/game/looktest.ts', import.meta.url), 'utf8'), /panel\.lesson \? lessonAt\(panel\.lesson\)\?\.qty \?\? QTY\.start : panel\.qty/, 'the Make tab plans the batch of the lesson');
});

test('the story of a printed case that burst says what the pressing could do about its flaw, and the page speaks of the pressing wherever it speaks of the inspection', () => {
  // motors with a thin and wide printed wall, fired hot, until each kind of flaw has burst one
  const wide = setField(sized(350, 440, 'maraging'), 'wall', 1.2, true), told = (m: Partial<K.Make>, open: boolean) => { const d = K.setMake(wide, { route: 'lpbf', ...m }), b = K.basisOf(d, burnBackOf(d), -20, 50), chance = K.crackChance(d, b);
    for (let i = 0; i < 6000; i++) { const u = K.makeUnit(d, b, 99, i, chance); if (!u.truth.flaws.length || u.truth.flaws.some((f) => f.open !== open) || K.casePressure(d, K.makeOf(d), u.truth, 50) > b.hotPeak) continue; const r = K.fireUnit(d, u, 50, b); if (r.lost !== 'burst') continue; const s = K.explain(d, u, r, b); if (s.cause === 'flaw') return s; } assert.fail('no such motor'); };
  const inside = told({ look: 'none' }, false), out = told({ look: 'ct' }, true), left = told({ look: 'none', hip: true }, false), past = told({ look: 'none', hip: true }, true);
  assert.equal(inside.title, 'A lack of fusion between layers'); assert.match(inside.what.at(-1)!, /^Hot isostatic pressing shuts 80% of the flaws that lie inside the wall like this one \(game value\)\. It was not chosen\.$/); assert.match(out.what.at(-1)!, /would not have shut it, because it reached a surface\.$/); assert.match(left.what.at(-1)!, /^The hot pressing shuts most flaws/); assert.match(past.what.at(-1)!, /^The hot pressing could not shut it/);
  assert.deepEqual(inside.finders.filter((f) => !/^Proof/.test(f.name)).map((f) => f.name), ['CT scan']); assert.equal(inside.decision, 'The case was not inspected or proof tested.'); assert.match(out.decision, /^CT scan was chosen\. It finds a flaw of this depth \d+% of the time, and missed this one\.$/);
  // the list of changes, the data sheet, the saved table, and the advice for the losses
  const p = K.setMake(short, { route: 'lpbf', look: 'ct' }), h = K.setMake(p, { hip: true }), w = K.setMake(short, { route: 'weld', look: 'rt' }); assert.deepEqual(wordsOf(p, h), ['Treatment of the printed case: Stress relief and ageing to Hot isostatic pressing']); assert.ok(wordsOf(w, h).includes('Treatment of the printed case: none to Hot isostatic pressing')); assert.ok(!wordsOf(w, p).some((q) => /^Treatment/.test(q)));
  const sheet = (d: MotorDesign) => J(sheetOf({ d, bb: burnBackOf(d), order: CONTRACT, sandbox: true, review: null, batch: null, company: '', day: '2026-12-27' } as unknown as Parameters<typeof sheetOf>[0])); assert.match(sheet(h), /"After printing","v":"Hot isostatic pressing"/); assert.match(sheet(p), /"After printing","v":"Stress relief and ageing"/); assert.ok(!/After printing/.test(sheet(w)));
  const row = (d: MotorDesign) => designOf(d).filter((q) => q.label === 'After printing' || q.label === 'after printing').map((q) => q.v); assert.deepEqual([row(h), row(p), row(w)], [['Hot isostatic pressing'], ['Stress relief and ageing'], []]);
  assert.deepEqual(placesIn('What usually moves it: hot isostatic pressing, a proof test or a thicker wall.').filter((b) => b.to).map((b) => b.to!.make ?? b.to!.size), ['hip', 'proof', 'wall']);
});

test('a contract that is made without the two says so on Make, and one that takes them has them on the list or says why not', () => {
  const page = readFileSync(new URL('../src/game/makepage.ts', import.meta.url), 'utf8'); assert.match(page, /c\.key === 'route' && t\.order && !no && !addedIn\(t\) \? \[h\('p', \{ className: 'hint', 'data-k': 'usual' \}, ADDED_SHUT\)\]/); assert.match(K.ADDED_SHUT, /^This contract is made by the four usual routes\./);
  for (const mat of Object.keys(CASE_METALS)) for (const od of [120, 250, 420]) { const d = sized(od, 2.2 * od, mat), on = K.waysOf(d).filter(K.isAdded).length; if (K.isWound(d)) assert.equal(on + sayAdded(d, true).length, 0, mat); else assert.equal(on + sayAdded(d, true).length, 2, `${mat} at ${od} mm: each of the two is offered, or a sentence says why not`); }
});
