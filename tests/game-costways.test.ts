// The cost has a way in: every row of "Cost of one motor" leads to a choice that this motor has, the largest row stands first, one sentence names the single choice that saves most, and the thing has one name.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SANDBOX, burnBackOf, fieldsOf, readDesign, setPort } from '../src/lib/game/contract.ts';
import { COST, MAKE_WORDS, leversOf, ranked, savingOf, saysSaving } from '../src/lib/game/costways.ts';
import { LESSONS } from '../src/lib/game/lessons.ts';
import { setMake } from '../src/lib/game/make.ts';
import { choicesOf as groupsOf, planOf, termsOf } from '../src/lib/game/making.ts';
import { massOf } from '../src/lib/game/mass.ts';
import { MISSIONS } from '../src/lib/game/missions.ts';
import { wordFor } from '../src/lib/game/most.ts';
import type { MotorDesign } from '../src/lib/game/motor.ts';
import { choiceOf, choicesOf, goodMotor } from '../src/lib/game/options.ts';
import type { Place } from '../src/lib/game/places.ts';
import { mayLose } from '../src/lib/game/score.ts';
import { factsOf, linesFor, swap } from '../src/lib/game/swap.ts';
import { bidFrom, worthOf } from '../src/lib/game/worth.ts';

const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
/** The motor that the beginner delivered for the fourth contract of the campaign: every line met, bronze, and no way to the cost. Its throat was 62.5 mm; since version 7, in which a throat waits before it wears, 63.5 mm gives it the peak pressure that it had, and with 3.7 and 7.4 mm of insulation, where it had 3.4 and 7.2, it loses as few motors as it did. Since the outside of a case cools by its own bare surface it has 4 and 8 mm, for the same. */
const FOURTH = readDesign({ caseOd: 400, wall: 1.9, uts: 1520, jointEff: 0.9, caseRho: 7850, insulation: 4, grainLength: 810, port: { kind: 'star', points: 6, tipD: 260, valleyD: 136 }, throatD: 63.5, exitD: 200, coneDeg: 15, dome: 0.5, joint: 'flange', bolts: { n: 24, size: 12, cls: '10.9' }, insul: 'epdm', insert: 'graphite', coneMat: 'cphen', closureMat: 'al', propellant: 'a', caseMat: 'd6ac', make: { route: 'weld', look: 'ut', proof: 0, charge: 'xray' }, endInsulation: 8, segments: 1, ends: 0 })!;
const there = (d: MotorDesign, to: Place) => (to.make ? groupsOf(d).some((g) => g.key === to.make) : to.size ? fieldsOf(d, false).some((f) => f.key === to.size) : choicesOf(to.part!, d).some((c) => c.key === to.choice));

test('every row of the cost leads to a choice that this motor has, and the largest row stands first', () => {
  let seed = 7; const dice = () => (seed = (seed * 16807) % 2147483647) / 2147483647, motors: MotorDesign[] = [SANDBOX, FOURTH, setPort(SANDBOX, 'drawn'), setPort(SANDBOX, 'sticks'), setPort(SANDBOX, 'end'), setMake(SANDBOX, { look: 'both', proof: 1.25, charge: 'both' }), ...MISSIONS.flatMap((m) => [m.draft, m.chief]), ...LESSONS.map((l) => l.start), ...Array.from({ length: 12 }, () => goodMotor(dice))], keys = new Set<string>();
  for (const d of motors) {
    const t = termsOf(12), p = planOf(d, burnBackOf(d), t), rows = ranked(p.bill, t.qty); assert.ok(rows.length >= 6); for (let i = 1; i < rows.length; i++) assert.ok(rows[i - 1].one >= rows[i].one, 'the largest first'); assert.ok(Math.abs(rows.reduce((s, r) => s + r.one, 0) - p.cost) < 1, 'the rows are the whole cost of one motor');
    for (const r of rows) { keys.add(r.key); const to = leversOf(r.key, d); assert.ok(to.length >= 1 && to.length <= 3, `${r.name} has no way in`); for (const l of to) { assert.ok(l.word && there(d, l.to), `${r.name}: ${l.word} is not on the page for this motor`); assert.ok(!/\b(thicker|thinner|cheaper|less|more|lower)\b/i.test(l.word), l.word); } assert.equal(new Set(to.map((l) => l.word)).size, to.length); }
  }
  for (const k of ['case', 'look', 'proof', 'insulation', 'charge', 'chargeLook', 'grid', 'nozzle', 'closures', 'assembly', 'again']) assert.ok(keys.has(k), `no motor here has the row ${k}`);
  // by the names that the brief gives: case route, inspection, insulation, charge, nozzle insert, closure joint
  const first = (k: string) => leversOf(k, SANDBOX)[0].word; assert.deepEqual(['case', 'look', 'insulation', 'charge', 'nozzle', 'closures', 'chargeLook', 'proof'].map(first), ['Route of the case', 'Inspection of the case', 'Insulation material', 'Propellant', 'Throat insert', 'Closure joint', 'Inspection of the charge', 'Proof test']);
  for (const g of groupsOf(SANDBOX)) assert.equal(MAKE_WORDS[g.key], g.title, 'a group of Make by the name of its heading');
});

test('one sentence names the single choice that saves most, and it is true: the lines are still met, the batch is still taken, and no point is lost', () => {
  const o = MISSIONS[3].order, d = FOURTH, bb = burnBackOf(d), t = termsOf(null, o), charge = factsOf(d).prop, p = planOf(d, bb, t); assert.ok(linesFor(d, o).pass, 'the beginner had met every line'); const s = savingOf(d, bb, t, charge)!;
  assert.deepEqual([s.word, s.option], ['Exit cone material', 'Glass phenolic']); assert.ok(there(d, s.to)); const c = choiceOf(s.to.choice!), e = swap(d, c, c.options.find((q) => q.name === s.option)!.v).design, p2 = planOf(e, burnBackOf(e), t);
  assert.equal(s.saves, Math.round(p.cost / 10) * 10 - Math.round(p2.cost / 10) * 10, 'the number is the difference of the two costs as the page shows them'); assert.ok(s.saves >= 1000); assert.ok(linesFor(e, o).pass); assert.ok(p2.lost <= mayLose(o.qty)); assert.ok(worthOf(o, bidFrom(massOf(e, factsOf(e).prop).total, p2)) >= worthOf(o, bidFrom(massOf(d, charge).total, p)));
  const w = saysSaving(s); assert.equal(`${w.head}${w.link}${w.tail}`, `The single choice that saves most: Exit cone material, Glass phenolic. £${s.saves.toLocaleString('en-GB')} less for one motor, and ${s.points.toFixed(1)} points more on paper, with every line still met.`);
  // to leave out the X-ray of the charge saves more money on the bare bill, and is not named: it loses points
  const bare = setMake(d, { charge: 'none' }), pb = planOf(bare, burnBackOf(bare), t); assert.ok(p.cost - pb.cost > s.saves, 'it would save more'); assert.ok(worthOf(o, bidFrom(massOf(bare, charge).total, pb)) < worthOf(o, bidFrom(massOf(d, charge).total, p)), 'and cost points');
  assert.equal(savingOf(d, bb, termsOf(12), charge), null, 'without an order there are no lines and no points to hold it against'); const none = saysSaving(null); assert.match(none.head, /^No single choice makes it cheaper without a missed line, a batch sent back or fewer points\./); assert.equal(none.link, '');
  const chief = MISSIONS[0].chief; assert.equal(savingOf(chief, burnBackOf(chief), termsOf(null, MISSIONS[0].order), factsOf(chief).prop), null, 'the chief engineer of the first contract has left nothing');
});

test('the thing has one name, and the page is the way in: the rows are links, and what moves the cost leads to the table', () => {
  assert.equal(COST, 'Cost of one motor'); assert.equal(wordFor({ make: 'plan' }), COST); const make = src('game/makepage.ts'), look = src('game/looktest.ts'), all = ['game/makepage.ts', 'game/looktest.ts', 'game/compare.ts', 'game/start.ts', 'game/shopfloor.ts', 'game/panel.ts', 'game/report.ts', 'lib/game/most.ts', 'lib/game/study.ts', 'lib/game/making.ts', 'lib/game/score.ts'].map(src).join('\n');
  assert.ok(!/The bill|What one motor costs|'Cost of one'|Cost of one,/.test(all), 'no second name'); for (const f of ['game/looktest.ts', 'game/compare.ts', 'game/start.ts', 'game/shopfloor.ts', 'lib/game/study.ts']) assert.match(src(f), /'Cost of one motor'/, f);
  assert.match(make, /rows = ranked\(p\.bill, t\.qty\)/); assert.match(make, /const to = go \? leversOf\(key, d\) : \[\]/); assert.match(make, /textLink\(l\.word, \(\) => go!\(l\.to\)\)/); assert.match(make, /h\('h2', \{ id: 'bill-t', tabIndex: -1 \}, `\$\{COST\}, row by row`\)/); assert.match(make, /yield\* cheaper\(d, bb, t, charge\)/); assert.match(make, /textLink\(best\.link, \(\) => go\(found\.to\)\)/);
  assert.match(look, /moved: \(\) => refit\(\), lead: \(to\) => lead\(to\) \}\)/); assert.match(look, /if \(to\.make === 'plan'\) \{ const toBill = /); assert.match(src('pages/game/index.astro'), /\.bill \.levers \{/);
});
