// What a hint names brings points: every row that the card, the strip and the report name is followed here, and the offer is worked out anew by the sums of the score. A player who did as the strip said on the first contract had fallen from 41.7 to 33.7.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CONTRACT, bidOf, burnBackOf, review, setField, type Order } from '../src/lib/game/contract.ts';
import { setMake } from '../src/lib/game/make.ts';
import { aheadOf } from '../src/lib/game/ahead.ts';
import { planOf, termsOf } from '../src/lib/game/making.ts';
import { MISSIONS } from '../src/lib/game/missions.ts';
import { mostOf } from '../src/lib/game/most.ts';
import type { MotorDesign } from '../src/lib/game/motor.ts';
import { choiceOf, choicesOf } from '../src/lib/game/options.ts';
import { makeOrder, startFor } from '../src/lib/game/orders.ts';
import { lostOf } from '../src/lib/game/path.ts';
import { paidLead, paidRows, paidSays, paysOf, turnTo, type Way } from '../src/lib/game/pays.ts';
import { placesIn } from '../src/lib/game/places.ts';
import { helpSays, riskOf, riskSays } from '../src/lib/game/risk.ts';
import { tally } from '../src/lib/game/score.ts';
import { moneySays } from '../src/lib/game/trade.ts';
import { worthOf } from '../src/lib/game/worth.ts';
import { curesOf } from '../src/lib/game/begin.ts';
import { bigInList, bigStep } from '../src/lib/game/bigstep.ts';
import { swap } from '../src/lib/game/swap.ts';

const at = (d: MotorDesign, ...to: [string, number][]) => to.reduce((e, [k, v]) => setField(e, k, v), d);
/** Every row that is named for this motor, followed: the offer is worth more, the lines are met, and the batch is no likelier to come back. Returns the ways, or null for a motor that misses a line. */
function followed(o: Order, d: MotorDesign, say: string): Way[] | null {
  const bb = burnBackOf(d); if (!review(d, bb, o).pass) return null; const bid = bidOf(d, o, bb), now = worthOf(o, bid), m = mostOf(o, bid, d), ways = paysOf(d, bb, termsOf(null, o)); if (!m) return ways;
  const q = paidRows(m.key, ways), text = paidSays(m.key, ways); assert.ok(q.rows.length <= 3, say);
  for (const w of q.rows) {
    const b2 = burnBackOf(w.d); assert.ok(review(w.d, b2, o).pass, `${say}: ${w.word} breaks a line`); const to = bidOf(w.d, o, b2), is = worthOf(o, to); assert.ok(is > now, `${say}: ${w.word} (${w.how}) takes ${now.toFixed(1)} to ${is.toFixed(1)}`); assert.ok(Math.abs(is - now - w.gain) < 0.05, `${say}: ${w.word} says ${w.gain}, and brings ${is - now}`);
    if (w.and) { assert.ok(w.to.make && w.and.to.make && ways.every((q) => q === w || q.gain < w.gain), `${say}: a pair that a single change beats`); assert.ok(placesIn(text).some((p) => p.t === w.and!.word && JSON.stringify(p.to) === JSON.stringify(w.and!.to)), `${say}: ${text}`); }
    if (!lostOf(d, bid.plan).back) assert.equal(lostOf(w.d, to.plan).back, null, `${say}: with ${w.word} the batch would come back`);
    assert.ok(placesIn(text).some((p) => p.t === w.word && JSON.stringify(p.to) === JSON.stringify(w.to)), `${say}: “${w.word}” leads nowhere in ${text}`); if (w.to.size) { const typed = turnTo(d, w.to.size, parseFloat(w.value!)); assert.deepEqual(typed, w.d, `${say}: ${w.word} set to ${w.value} by hand is the motor that was promised points`); assert.ok(text.includes(`${w.word} (${w.how}: ${w.value}, `), text); } if (w.to.choice) assert.ok(choicesOf(w.to.part!, d).includes(choiceOf(w.to.choice)), say);
  }
  const report = tally(o, { pass: true, bid, call: 100, ended: { lost: 0, qty: o.qty }, paid: (key) => paidSays(key, ways) }, d).advice; assert.ok(report.endsWith(text), `${say}: ${report}`); assert.doesNotMatch(report, /What usually moves it|undefined|NaN/); return ways;
}

/** Two motors of a first player, January 2027: the fourth contract with its row of pins, and the first of the campaign in wound carbon. */
const PINS: MotorDesign = { caseOd: 400, wall: 2.1, uts: 1520, jointEff: 0.9, caseRho: 7850, insulation: 3.9, grainLength: 810, port: { kind: 'star', points: 6, tipD: 260, valleyD: 136 }, throatD: 62.9, exitD: 200, coneDeg: 15, dome: 0.5, joint: 'pins', bolts: { n: 24, size: 8, cls: '10.9' }, insul: 'epdm', insert: 'graphite', coneMat: 'gphen', closureMat: 'al6082', propellant: 'a', caseMat: 'd6ac', make: { route: 'weld', look: 'ut', proof: 0, charge: 'xray' }, endInsulation: 7.5, segments: 1, ends: 0, pins: { n: 12, size: 20 } } as MotorDesign;
const MENDED: MotorDesign = { caseOd: 180, wall: 2, uts: 1568, jointEff: 1, caseRho: 1560, insulation: 2.7, grainLength: 735, port: { kind: 'slots', slots: 8, coreD: 72, slotW: 9, slotD: 117 }, throatD: 54.3, exitD: 169.7, coneDeg: 15, dome: 0.5, joint: 'flange', bolts: { n: 24, size: 8, cls: '10.9' }, insul: 'cork', insert: 'graphite', coneMat: 'cphen', closureMat: 'mg', propellant: 'e', caseMat: 'carbon', make: { route: 'wound', look: 'rt', proof: 0, charge: 'xray' }, endInsulation: 7, segments: 1, ends: 0 } as MotorDesign;
const WALLS = at(startFor(CONTRACT), ['wall', 0.9], ['insulation', 1.5]); // what the lines of the first contract ask of its draft
test('the first contract: what is named brings points, for the motors that a first player is likely to have', () => {
  const ways = followed(CONTRACT, WALLS, 'first')!; assert.ok(ways.length); assert.equal(paidRows('reliability', ways).rows.some((w) => w.to.make === 'charge'), false, 'the inspection of the charge, which a player followed to fewer points'); assert.equal(ways[0].word, 'Charge length'); assert.equal(ways[0].how, 'shorter');
  const more: [string, MotorDesign][] = [['as it was played', at(WALLS, ['insulation', 1.3])], ['thick', at(WALLS, ['wall', 1.1], ['insulation', 2])], ['short', at(WALLS, ['grainLength', 860])], ['X-ray', setMake(WALLS, { charge: 'xray' })], ['all of it', setMake(WALLS, { look: 'both', charge: 'both', proof: 1.1 })]]; let n = 0; for (const [say, d] of more) if (followed(CONTRACT, d, `first ${say}`)) n++; assert.equal(n, more.length);
});
test('the nine contracts of the campaign: the same, for the draft where it meets every line, and for the motor of the rival', () => { let n = 0; for (const { order } of MISSIONS) for (const [say, d] of [['draft', startFor(order)], ['rival', order.rival.design]] as const) if (followed(order, d, `${order.code} ${say}`)) n++; assert.ok(n >= 12, `${n} motors`); });
test('twenty drawn contracts: the same, for the motor of the rival', () => { let n = 0; for (let i = 0; i < 20; i++) { const o = makeOrder(((i % 4) + 1) as 1, 300 + 17 * i); if (followed(o, o.rival.design, o.code)) n++; } assert.equal(n, 20); });

test('two inspections that pay only together are named together', () => {
  // the eighth contract's draft: an X-ray of the charge alone takes 3 points, flow forming alone 1, and both together bring over 50
  const o = MISSIONS[7].order, d = startFor(o), ways = followed(o, d, 'c-8')!, w = ways[0], now = worthOf(o, bidOf(d, o, burnBackOf(d))), alone = (k: 'route' | 'charge') => { const e = setMake(d, { [k]: w.d.make![k] }); return worthOf(o, bidOf(e, o, burnBackOf(e))) - now; };
  assert.deepEqual([w.to.make, w.and?.to.make], ['route', 'charge']); assert.ok(alone('route') < 0 && alone('charge') < 0 && w.gain > 40); assert.match(paidSays('reliability', ways), /^What brings points: Route of the case \(Flow formed\) together with Inspection of the charge \(X-ray\): \+\d+\.\d/);
});
test('where nothing on the line pays, that is said, and where nothing pays at all', () => {
  const w = (gain: number, mass: number, reliability: number): Way => ({ word: 'Wall', how: 'thinner', to: { part: 'case', size: 'wall' }, gain, lines: { mass, cost: 0, days: 0, reliability }, d: CONTRACT.rival.design });
  assert.equal(paidSays('mass', [w(2, 2, 0)]), 'What brings points: Wall (thinner: +2.0).'); assert.equal(paidSays('reliability', [w(2, 2, 0)]), 'No change there is worth its price on this motor. What brings points: Wall (thinner: +2.0).');
  const none = 'No single change that was tried on this motor brings half a point.'; assert.equal(paidSays('mass', [w(0.3, 0.3, 0)]), none); assert.equal(paidLead(paidRows('mass', [])), none);
  assert.equal(paidSays('mass', [{ ...w(4.5, 4.5, 0), how: 'thicker', value: '2.1 mm' }]), 'What brings points: Wall (thicker: 2.1 mm, +4.5).', 'a size says which way, and how far');
  assert.deepEqual(paidRows('mass', [w(1, 1, 0), { ...w(5, 0, 5), word: 'Proof test' }]).rows.map((r) => r.word), ['Proof test', 'Wall'], 'the row that brings most of all is always named');
});
test('the hint on the losses says it when its inspection costs more points than it brings', () => {
  let said = 0, dear = 0; for (const [o, d] of [[CONTRACT, WALLS], [CONTRACT, at(WALLS, ['insulation', 1.3])], ...MISSIONS.flatMap((m) => [{}, { charge: 'none' }, { look: 'none', proof: 0 }].map((q) => [m.order, setMake(m.order.rival.design, { ...m.order.rival.design.make, ...q } as never)]))] as [Order, MotorDesign][]) { const r = riskOf(d, burnBackOf(d), termsOf(null, o)); if (!r?.fix) continue; assert.equal(/costs more than it brings/.test(r.text), r.fix.gain < 0, r.text); said++; if (r.fix.gain < 0) dear++; } assert.ok(said > 5 && dear > 0, `${said}, ${dear}`);
});
test('the page shows the rows that pay, and no row before they are known', () => { const read = (f: string) => readFileSync(new URL(`../src/game/${f}`, import.meta.url), 'utf8'); assert.match(read('panel.ts'), /Working out what brings points…/); assert.doesNotMatch(read('panel.ts'), /m\.rows/); assert.match(read('looktest.ts'), /paid: \(key\) => paidSays\(key, ways, bigStep\(o, own, bid\)\)/); });
test('where the sizes that are tried first bring nothing, every other row is tried before the page says so', () => {
  // the fourth contract as a player had it in January 2027: 52 points, twelve pins, and the card said that no single change brings more. Ten pins did
  const o = MISSIONS[3].order, d = PINS, ways = paysOf(d, burnBackOf(d), termsOf(null, o)), pins = ways.find((w) => w.to.size === 'pins.n')!; assert.ok(pins, 'the pins are tried'); assert.equal(pins.how, 'fewer'); followed(o, d, 'twelve pins');
  const e = setField(d, 'pins.n', 10), by = worthOf(o, bidOf(e, o, burnBackOf(e))) - worthOf(o, bidOf(d, o, burnBackOf(d))); assert.ok(by >= 0.5 && pins.gain >= by - 0.05, `${by}, ${pins.gain}`);
});
test('contract 9: the big step is the slots at the nozzle end, and that one choice opens it', () => {
  const { order: o, draft: d, chief } = MISSIONS[8], b = { days: 90 }, line = (e: MotorDesign, key: string) => review(e, burnBackOf(e), o).checks.find((c) => c.key === key)!, red = (e: MotorDesign) => review(e, burnBackOf(e), o).checks.filter((c) => !c.pass).map((c) => c.key);
  assert.equal(bigStep(o, d, b), 'The big step needs more than one change: take slots at the nozzle end, set deeper slots, then mend the red lines.'); assert.equal(bigStep(o, chief, b), ''); assert.ok(bigInList(o, d, b, 'rear')); assert.equal(bigInList(o, d, b, 'caseMat'), '');
  const to = placesIn(bigStep(o, d, b)).flatMap((p) => p.to ?? []); assert.deepEqual(to, [{ part: 'charge', choice: 'rear', v: 'slots' }, { part: 'charge', size: 'rear.slotD' }]); assert.equal(bigStep(o, d, null, 'red'), bigStep(o, d, b), 'named from the first check on'); assert.equal(bigStep(o, d, null, 'wait'), '', 'and not before it'); const e = swap(d, choiceOf('rear'), 'slots').design; assert.equal(bigStep(o, e, b), '', 'taken');
  assert.deepEqual(red(d), ['burst', 'boost', 'sustain']); assert.deepEqual(red(e), ['burst', 'boost', 'sustain']); assert.ok(line(e, 'sustain').is < line(d, 'sustain').is + 0.05, 'the steady push is not spoiled by it'); assert.ok(line(e, 'boost').is > 3 * line(d, 'boost').is && line(e, 'boost').is > 1.9, 'the strong start comes most of the way'); for (const v of ['same', 'star']) assert.ok(line(swap(d, choiceOf('rear'), v).design, 'boost').is < 1.2, `${v} does not`);
  assert.equal(curesOf('boost', e)[0].key, 'rear.slotD', 'and the first link is the next step'); const deep = setField(setField(e, 'wall', 1.5), 'rear.slotD', 220); assert.deepEqual(red(deep), [], 'deeper slots and the wall for them: every line is met');
  assert.equal(bigStep(o, e, null, 'red'), 'The big step, 1 of 2 done: ✓ slots at the nozzle end. Still to take: deeper slots. Then mend the red lines.'); assert.ok(placesIn(bigStep(o, e, null, 'red')).some((p) => p.to?.size === 'rear.slotD')); assert.match(bigStep(o, setField(e, 'rear.slotD', 220), null, 'red'), /^The big step is taken: ✓ slots at the nozzle end, ✓ deeper slots\. Now mend the red lines/); assert.equal(bigStep(o, deep, b), '');
  const ten = setField(setField(e, 'rear.slots', 10), 'rear.slotD', 195); assert.match(bigStep(o, ten, null, 'red'), /^The big step is taken/, 'ten slots need less depth'); for (const good of [chief, o.rival.design]) assert.match(bigStep(o, good, null, 'red'), /^The big step is taken/);
});
test('the big step of a contract is named until it is taken, goes before the smaller steps, and brings what it says', () => {
  const worth = (o: Order, d: MotorDesign) => worthOf(o, bidOf(d, o, burnBackOf(d))); let n = 0;
  for (const m of MISSIONS) { const o = m.order, d = m.draft, b = bidOf(d, o, burnBackOf(d)), big = bigStep(o, d, b); if (!big || o.code === 'c-9' /* its draft misses lines, so there are no points to weigh yet: the next test */) continue; n++; assert.equal(bigStep(o, m.chief, bidOf(m.chief, o, burnBackOf(m.chief))), '', `${o.code}: the chief engineer has taken it`);
    const ways = paysOf(d, burnBackOf(d), termsOf(null, o)), text = paidSays(mostOf(o, b, d)!.key, ways, big); assert.ok(text.startsWith(big)); assert.doesNotMatch(text, /worth its price|No single change/); assert.ok(placesIn(big).filter((p) => p.to).length >= 1, big); assert.ok(worth(o, m.chief) > worth(o, d) + Math.max(0, ...ways.map((w) => w.gain)) + 20, `${o.code}: far more than any single step`);
    for (const p of placesIn(big)) if (p.to?.choice) { const e = swap(d, choiceOf(p.to.choice), p.to.v!).design; assert.notEqual(e, d); assert.ok(bigInList(o, d, b, 'caseMat')); } }
  assert.equal(n, 2); assert.match(bigStep(MISSIONS[0].order, MISSIONS[0].draft, { days: 90 }), /^The big step needs more than one change: take a wound fibre case, then mend the red lines\.$/); assert.equal(bigStep(CONTRACT, WALLS, { days: 90 }), '');
  const o = MISSIONS[0].order; assert.ok(review(MENDED, burnBackOf(MENDED), o).pass); assert.equal(bigStep(o, MENDED, { days: 100 }), ''); assert.ok(worth(o, MENDED) > worth(o, MISSIONS[0].draft) + 35, 'a wound carbon case, mended, as the player had it');
});
test('a big step that was begun stays on the card while lines are red, with the parts that are done', () => {
  const o = MISSIONS[6].order, d0 = MISSIONS[6].draft, late = { days: o.rival.days + 20 }, names = ['a case of 4130 steel', 'turned from bar', 'a round hole in the charge'];
  assert.equal(bigStep(o, d0, null, 'red'), '', 'nothing of it is done: on the first motor the red lines come first'); const d1 = swap(d0, choiceOf('caseMat'), 's4130').design, d2 = setMake(d1, { ...d1.make, route: 'bar' } as never), d3 = swap(d2, choiceOf('port'), 'circular').design;
  assert.ok(!review(d1, burnBackOf(d1), o).pass, 'the first part turns a line red, and there the advice was gone');
  for (const [d, k] of [[d1, 1], [d2, 2]] as const) for (const lines of ['red', 'wait', 'met'] as const) { const s = bigStep(o, d, late, lines); assert.match(s, new RegExp(`^The big step, ${k} of 3 done: ✓ `)); const [done, left] = s.split('Still to take: '); for (const [i, n] of names.entries()) { assert.equal(done.includes(n), i < k, `${n}: ${s}`); assert.equal(left.includes(n), i >= k); } assert.ok(placesIn(left).filter((p) => p.to).length >= 3 - k, `each part that is left leads to its row: ${s}`); }
  assert.ok(bigInList(o, d0, late, 'caseMat')); assert.equal(bigInList(o, d1, late, 'caseMat'), '', 'the metal is taken: its list does not ask for it again');
  assert.match(bigStep(o, d3, null, 'red'), /^The big step is taken: ✓ a case of 4130 steel, ✓ turned from bar, ✓ a round hole in the charge\. Now mend the red lines/); assert.equal(bigStep(o, d3, null, 'wait'), '', 'a later change of the finished motor does not bring it back'); assert.equal(bigStep(o, d3, late), '', 'every line is met: the step is over');
  const c = MISSIONS[0], w = swap(c.draft, choiceOf('caseMat'), 'carbon').design; assert.equal(bigStep(c.order, c.draft, null, 'red'), ''); assert.match(bigStep(c.order, w, null, 'red'), /^The big step is taken: ✓ a wound fibre case\. Now mend the red lines/); assert.equal(bigStep(CONTRACT, w, null, 'red'), '');
  assert.match(readFileSync(new URL('../src/game/panel.ts', import.meta.url), 'utf8'), /\(real\?\.pass \? '' : bigStep\(order, design, bid, checked && !checked\.r\.pass \? 'red' : 'wait'\)\)/);
});
test('the sentence of the cause never says the opposite of the advice on points', () => {
  // the ninth contract as a player had it: “Insulation, thinner: 2.7 mm, +8.3” stood over “What helps is thicker insulation”
  const d = setField(MISSIONS[8].draft, 'insulation', 3.1), to = (size: string, by: number, gain = 8.3) => ({ to: { size }, d: setField(d, size, d[size as 'wall'] + by), gain });
  assert.equal(helpSays('heat', d), 'No inspection finds that. What helps is thicker insulation.'); assert.equal(helpSays('heat', d, [to('insulation', -0.4)]), 'No inspection finds that.'); assert.match(helpSays('heat', d, [to('insulation', 0.4)]), /thicker insulation/, 'the same way is no contradiction'); assert.match(helpSays('heat', d, [to('insulation', -0.4, 0.2)]), /thicker insulation/, 'less than half a point is not named'); assert.match(helpSays('heat', d, [to('wall', -0.1)]), /thicker insulation/);
  assert.equal(helpSays('flaw', d, [to('wall', -0.1)]), ''); assert.equal(helpSays('design', d, [to('wall', -0.1)]), 'What helps is a stronger closure.', 'the other way stays'); assert.match(helpSays('charge', d, [to('endInsulation', -0.5)]), /^What helps is a thicker wall\.$/);
  const port = d.port.kind === 'star' ? 'valleyD' : 'd'; assert.match(helpSays('short', d, [to('grainLength', -40)]), /contract asks: a smaller port\.$/); assert.match(helpSays('short', d, [{ to: { size: port }, d: setField(d, port, 96), gain: 2 }]), /contract asks: a slightly longer charge\.$/);
  const r = { any: 0.4, cause: 'heat' as const, each: 1, leaves: 1, fix: null, head: 'So it is.', text: 'So it is. No inspection finds that. What helps is thicker insulation.' }; assert.equal(riskSays(r, d, undefined), 'So it is.', 'while the points are worked out the help waits, so nothing has to be taken back'); assert.equal(riskSays(r, d, []), r.text); assert.equal(riskSays(r, d, [to('insulation', -0.4)]), 'So it is. No inspection finds that.');
  let said = 0; for (const m of MISSIONS) { const e = setMake(m.order.rival.design, { ...m.order.rival.design.make, look: 'none', proof: 0, charge: 'none' } as never), q = riskOf(e, burnBackOf(e), termsOf(null, m.order)); if (!q) continue; said++; assert.ok(q.text.startsWith(q.head)); assert.equal(riskSays(q, e, []), q.text); } assert.ok(said > 1);
});
test('the rows are those that bring most, also one that saves money and not motors, and the card says its money', () => {
  const o = MISSIONS[5].order, d = setMake(MISSIONS[5].draft, { charge: 'both' }) /* as the draft was until version 9 */, t = termsOf(null, o), bb = burnBackOf(d), ways = paysOf(d, bb, t), key = mostOf(o, bidOf(d, o, bb), d)!.key, q = paidRows(key, ways), none = ways.find((w) => w.to.make === 'charge')!;
  assert.equal(key, 'reliability'); assert.equal(none.how, 'None'); assert.ok(none.lines.reliability < 0.5 && none.gain >= 3, 'it moves the cost and the days, so the list of the failures left it out'); assert.ok(q.rows.includes(none)); assert.ok(q.mine); assert.match(moneySays(aheadOf(o, planOf(d, bb, t)), none.a!), /^about £\d+,000 more for the batch$/);
  const w = (gain: number, mine: number, word: string) => ({ word, how: 'thicker', to: {}, gain, lines: { mass: mine, cost: gain - mine, days: 0, reliability: 0 }, d } as Way); assert.deepEqual(paidRows('mass', [w(9, 0, 'a'), w(8, 0, 'b'), w(7, 0, 'c'), w(1, 1, 'd')]).rows.map((r) => r.word), ['a', 'b', 'c'], 'and no larger one makes way for a small one that moves the line'); const e = setField(d, 'insulation', 9.7), k2 = mostOf(o, bidOf(e, o, burnBackOf(e)), e)!.key, said = paidSays(k2, paysOf(e, burnBackOf(e), t)); assert.match(said, /^What brings points: Proof test .*Inspection of the charge \(None: \+2\.\d\)\.$/, 'the wall brings 3.7 and a little money, the inspection 2.9 and £380,000: both win there'); assert.deepEqual(paidRows('mass', [w(9, 0, 'a'), w(8, 0, 'b'), w(7, 0, 'c'), { ...w(2, 0, 'd'), more: 4e5 }]).rows.map((r) => r.word), ['a', 'b', 'c'], 'not for a few points');
  assert.match(readFileSync(new URL('../src/game/panel.ts', import.meta.url), 'utf8'), /w\.a\.batch < now\.batch \|\| w\.to\.make/);
});
