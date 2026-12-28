// Where the points are: the sentence after a check that meets every line, against the advice in the report of the batch.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTRACT, bidOf, burnBackOf, review, setField, type Order } from '../src/lib/game/contract.ts';
import { setMake } from '../src/lib/game/make.ts';
import { MISSIONS } from '../src/lib/game/missions.ts';
import { mostOf } from '../src/lib/game/most.ts';
import type { MotorDesign } from '../src/lib/game/motor.ts';
import { choiceOf } from '../src/lib/game/options.ts';
import { makeOrder, startFor } from '../src/lib/game/orders.ts';
import { placesIn } from '../src/lib/game/places.ts';
import { leftIn, tally } from '../src/lib/game/score.ts';

interface Case { at: string; o: Order; d: MotorDesign; bid: ReturnType<typeof bidOf> }
let all: Case[] | null = null; const passing = () => (all ??= [CONTRACT, ...MISSIONS.map((m) => m.order), makeOrder(1, 11), makeOrder(2, 77), makeOrder(3, 401)].flatMap((o) => {
  const r = o.rival.design, tries: [string, MotorDesign][] = [['rival', r], ['draft', startFor(o)], ['checked', setMake(r, { look: 'both', charge: 'both', proof: 1.1 })], ['unseen', setMake(r, { charge: 'none' })], ['heavy', setField(r, 'wall', 1.25 * r.wall)], ['thick', setField(r, 'insulation', 1.2 * r.insulation)]];
  return tries.flatMap(([at, d]) => { const bb = burnBackOf(d); return review(d, bb, o).pass ? [{ at: `${o.code} ${at}`, o, d, bid: bidOf(d, o, bb) }] : []; });
}));

test('the check and the report of the batch name the same line, and the same rows', () => {
  const v = passing(), keys = new Set<string>(); assert.ok(v.length > 40, `${v.length} designs that meet every line`);
  for (const { at, o, d, bid } of v) {
    const m = mostOf(o, bid, d); assert.ok(m, `${at}: something is always left`); keys.add(m.key);
    for (const call of [100, 40]) { const s = tally(o, { pass: true, bid, call, ended: { lost: 0, qty: o.qty } }, d); assert.equal(Math.max(...s.lines.map(leftIn)), leftIn(s.lines.find((l) => l.key === m.key)!), `${at}: no line leaves more`); const said = m.text.replace(/^Most is left to win in the /, 'ost to win is in the '); assert.ok(s.advice.includes(said), `${at}: ${m.text} against ${s.advice}`);
      const rows = placesIn(s.advice.slice(s.advice.indexOf(said))).flatMap((b) => (b.to && !b.to.call ? [b.to] : [])); assert.deepEqual(m.rows.map((q) => q.to), rows, at); }
  }
  assert.ok(keys.size >= 3, `the four things take turns: ${[...keys].join(', ')}`);
});

test('it names rows, never the direction or the amount', () => {
  for (const { at, d, o, bid } of passing()) {
    const m = mostOf(o, bid, d)!; assert.match(m.text, /^Most is left to win in the (weight|cost|delivery|failures)( \(.+\))?\.$/, at); assert.ok(m.rows.length >= 1 && m.rows.length <= 6, `${at}: ${m.rows.length} rows`);
    for (const { word, to } of m.rows) { assert.ok(word, `${at}: a row without a name, ${JSON.stringify(to)}`); assert.doesNotMatch(word, /\d|£|more|less|thicker|thinner|longer|shorter|cheaper|lighter|better|milder/i, at); if (to.choice) assert.ok(choiceOf(to.choice), at); }
  }
});

test('nothing is said once everything is won', () => { const o = CONTRACT, bid = { mass: 0.5 * o.rival.mass, cost: 0.5 * o.rival.cost, days: 0.5 * o.rival.days, lost: 0 }; assert.equal(mostOf(o, bid, o.rival.design), null); });
