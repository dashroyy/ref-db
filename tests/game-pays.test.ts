// What a hint names brings points: every row that the card, the strip and the report name is followed here, and the offer is worked out anew by the sums of the score. A player who did as the strip said on the first contract had fallen from 41.7 to 33.7.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CONTRACT, bidOf, burnBackOf, review, setField, type Order } from '../src/lib/game/contract.ts';
import { setMake } from '../src/lib/game/make.ts';
import { termsOf } from '../src/lib/game/making.ts';
import { MISSIONS } from '../src/lib/game/missions.ts';
import { mostOf } from '../src/lib/game/most.ts';
import type { MotorDesign } from '../src/lib/game/motor.ts';
import { choiceOf, choicesOf } from '../src/lib/game/options.ts';
import { makeOrder, startFor } from '../src/lib/game/orders.ts';
import { lostOf } from '../src/lib/game/path.ts';
import { paidLead, paidRows, paidSays, paysOf, type Way } from '../src/lib/game/pays.ts';
import { placesIn } from '../src/lib/game/places.ts';
import { riskOf } from '../src/lib/game/risk.ts';
import { tally } from '../src/lib/game/score.ts';
import { worthOf } from '../src/lib/game/worth.ts';

const at = (d: MotorDesign, ...to: [string, number][]) => to.reduce((e, [k, v]) => setField(e, k, v), d);
/** Every row that is named for this motor, followed: the offer is worth more, the lines are met, and the batch is no likelier to come back. Returns the ways, or null for a motor that misses a line. */
function followed(o: Order, d: MotorDesign, say: string): Way[] | null {
  const bb = burnBackOf(d); if (!review(d, bb, o).pass) return null; const bid = bidOf(d, o, bb), now = worthOf(o, bid), m = mostOf(o, bid, d), ways = paysOf(d, bb, termsOf(null, o)); if (!m) return ways;
  const q = paidRows(m.key, ways), text = paidSays(m.key, ways); assert.ok(q.rows.length <= 3, say);
  for (const w of q.rows) {
    const b2 = burnBackOf(w.d); assert.ok(review(w.d, b2, o).pass, `${say}: ${w.word} breaks a line`); const to = bidOf(w.d, o, b2), is = worthOf(o, to); assert.ok(is > now, `${say}: ${w.word} (${w.how}) takes ${now.toFixed(1)} to ${is.toFixed(1)}`); assert.ok(Math.abs(is - now - w.gain) < 0.05, `${say}: ${w.word} says ${w.gain}, and brings ${is - now}`);
    if (w.and) { assert.ok(w.to.make && w.and.to.make && ways.every((q) => q === w || q.gain < w.gain), `${say}: a pair that a single change beats`); assert.ok(placesIn(text).some((p) => p.t === w.and!.word && JSON.stringify(p.to) === JSON.stringify(w.and!.to)), `${say}: ${text}`); }
    if (!lostOf(d, bid.plan).back) assert.equal(lostOf(w.d, to.plan).back, null, `${say}: with ${w.word} the batch would come back`);
    assert.ok(placesIn(text).some((p) => p.t === w.word && JSON.stringify(p.to) === JSON.stringify(w.to)), `${say}: “${w.word}” leads nowhere in ${text}`); if (w.to.choice) assert.ok(choicesOf(w.to.part!, d).includes(choiceOf(w.to.choice)), say);
  }
  const report = tally(o, { pass: true, bid, call: 100, ended: { lost: 0, qty: o.qty }, paid: (key) => paidSays(key, ways) }, d).advice; assert.ok(report.endsWith(text), `${say}: ${report}`); assert.doesNotMatch(report, /What usually moves it|undefined|NaN/); return ways;
}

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
  assert.equal(paidSays('mass', [w(0.3, 0.3, 0)]), 'No single change to this motor brings more points.'); assert.equal(paidLead(paidRows('mass', [])), 'No single change to this motor brings more points.');
});
test('the hint on the losses says it when its inspection costs more points than it brings', () => {
  let said = 0, dear = 0; for (const [o, d] of [[CONTRACT, WALLS], [CONTRACT, at(WALLS, ['insulation', 1.3])], ...MISSIONS.flatMap((m) => [{}, { charge: 'none' }, { look: 'none', proof: 0 }].map((q) => [m.order, setMake(m.order.rival.design, { ...m.order.rival.design.make, ...q } as never)]))] as [Order, MotorDesign][]) { const r = riskOf(d, burnBackOf(d), termsOf(null, o)); if (!r?.fix) continue; assert.equal(/costs more than it brings/.test(r.text), r.fix.gain < 0, r.text); said++; if (r.fix.gain < 0) dear++; } assert.ok(said > 5 && dear > 0, `${said}, ${dear}`);
});
test('the page shows the rows that pay, and no row before they are known', () => { const read = (f: string) => readFileSync(new URL(`../src/game/${f}`, import.meta.url), 'utf8'); assert.match(read('panel.ts'), /Working out what brings points…/); assert.doesNotMatch(read('panel.ts'), /m\.rows/); assert.match(read('looktest.ts'), /paid: \(key\) => paidSays\(key, ways\)/); });
