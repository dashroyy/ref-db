// The seesaw: rows that go together are moved as one step, and "Is one change enough?" names the two rows that come nearest together where it takes two.
import test from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { adviceFor, measure, rowsOf, rowId } from '../src/lib/game/advice.ts';
import { burnBackOf, fieldsOf, getField, rangeOf, review, setField } from '../src/lib/game/contract.ts';
import { MISSIONS } from '../src/lib/game/missions.ts';
import type { MotorDesign } from '../src/lib/game/motor.ts';
import { PAIRS, hasPair, pairOf, together } from '../src/lib/game/pairs.ts';
import { stepOf } from '../src/lib/game/span.ts';

const read = (name: string) => readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8'), near = (a: number, b: number) => Math.abs(a - b) < 1e-9;

test('the pair as one step gives what the two give: all of the insulation by the same share, as the search moves it', () => {
  for (const m of MISSIONS.slice(0, 6)) { const d: MotorDesign = setField(m.draft, 'endInsulation', (m.draft.endInsulation ?? m.draft.insulation) + 0.7); assert.ok(hasPair('cover', d), m.name);
    for (const j of [-2, 1, 4, 9]) { const step = stepOf(fieldsOf(d, false).find((f) => f.key === 'insulation')!, d), v = d.insulation + j * step, one = together('cover', d, v);
      // the two moves by hand: the thickness, and then the ends by the share that the thickness moved
      const two = setField(setField(d, 'insulation', v), 'endInsulation', getField(d, 'endInsulation') * (v / d.insulation)); assert.deepEqual(one, two, `${m.name} ${j}`);
      // and the lever 'cover' of the search (advice.ts), which the answer "A + B, both together" was found with
      const lever = ['insulation', 'endInsulation', 'hotInsulation'].filter((q) => fieldsOf(d, false).some((f) => f.key === q)).reduce((e, q) => setField(e, q, getField(d, q) * (1 + (j * step) / d.insulation)), d); assert.ok(near(one.insulation, lever.insulation) && near(one.endInsulation!, lever.endInsulation!), `${m.name} ${j}: ${one.endInsulation} against ${lever.endInsulation}`);
      assert.deepEqual(review(one, burnBackOf(one), m.order).checks.map((c) => c.value), review(two, burnBackOf(two), m.order).checks.map((c) => c.value), 'and the lines read the same'); } }
});

test('the throat with the exit in step keeps the expansion, as the search moves it', () => {
  for (const m of MISSIONS.slice(0, 5)) { const d = m.draft, k = d.exitD / d.throatD; assert.ok(hasPair('nozzle', d)); for (const dv of [-3, -0.5, 0.5, 4]) { const one = together('nozzle', d, d.throatD + dv), e = setField(d, 'throatD', d.throatD + dv), two = setField(e, 'exitD', k * e.throatD); assert.deepEqual(one, two); const [lo, hi] = rangeOf(fieldsOf(e, false).find((f) => f.key === 'exitD')!, e), want = k * e.throatD; if (want > lo + 1 && want < hi - 1) assert.ok(Math.abs(one.exitD / one.throatD / k - 1) < 0.01, `${m.name}: the ratio stays where the exit has room`); } }
  assert.equal(pairOf('cover'), 'cover'); assert.equal(pairOf('nozzle'), 'nozzle'); assert.equal(pairOf('length'), 'length'); assert.equal(pairOf('wall'), null); assert.equal(PAIRS.cover.row, 'insulation'); assert.equal(PAIRS.nozzle.row, 'throatD');
  for (const p of Object.values(PAIRS)) assert.ok(!/thicker|thinner|longer|shorter|wider|narrower|raise|lower|\d/i.test(p.says), p.says);
});

test('the page: one key in the answer sets the tick under the row, and the hand moves both', () => {
  const panel = read('game/panel.ts'), advise = read('game/advise.ts');
  assert.match(advise, /onclick: \(\) => hooks\.pair!\(pair, l\.key\) \}, 'As one step'\)/); assert.match(panel, /const p = paired\(f\.key\); return p \? together\(p, from, v, sandbox\)/); assert.match(panel, /joinedUp\.add\(kind\); offered\.add\(kind\); toRow\(/);
  assert.match(panel, /if \(kind === 'length'\) \{ steady = true; came = \{ line, key: 'grainLength' \}; hooks\.select\('motor'\);/, 'the charge length with the nozzle resized: its tick stands in the pane of the whole motor');
});

test('where it takes two, the answer names the two rows that come nearest together', () => {
  const m = MISSIONS[8], f = adviceFor(m.draft, m.order, 'boost'); assert.deepEqual([f.list.length, f.near], [0, null], 'no single change is enough, and none comes near');
  assert.ok(f.two, 'so it names two'); const rows = f.two!.kinds.flatMap((k) => rowsOf(k, f.two!.d).slice(0, 1)); assert.equal(rows.length, 2); assert.notEqual(rowId(rows[0]), rowId(rows[1])); assert.deepEqual(rows.map((r) => r.label), ['Port at the nozzle end', 'Slot tip diameter, nozzle end']);
  const need = m.order.extra.find((e) => e.key === 'boost')!.limit, was = need - measure(m.draft, m.order, 'boost'), is = need - measure(f.two!.d, m.order, 'boost'); assert.ok(is < 0.8 * was && is > 0, `together they close a good part of the gap, and not all of it: ${was} to ${is}`);
  const advise = read('game/advise.ts'); assert.match(advise, /said\('two', 'The two that come nearest together: '/); assert.ok(!/two[^\n]*(thicker|longer|wider|\$\{[^}]*\.toFixed)/.test(advise), 'their names, no direction and no amount');
  const met = adviceFor(MISSIONS[0].draft, MISSIONS[0].order, 'impulse'); assert.equal(met.two, undefined, 'a line that is met has no such answer');
});
