// The design helper finds what a player can find: the numbers of every contract of the campaign, and those that an engineer typed in after delivering such motors. And the search on paper is near the truth.
import test from 'node:test';
import assert from 'node:assert/strict';
import { burnBackOf, review } from '../src/lib/game/contract.ts';
import { askOfOrder, burnOf, burnWords, doesAll, obstacle, orderOf, readAsk, search, type Ask, type Draft, type Step } from '../src/lib/game/helper.ts';
import { AFTS, ideas, paper, shapesFor, type Aim } from '../src/lib/game/helpdeep.ts';
import { MISSIONS } from '../src/lib/game/missions.ts';
import type { MotorDesign } from '../src/lib/game/motor.ts';
import { sizeMotor } from '../src/lib/game/orders.ts';
import { factsOf } from '../src/lib/game/swap.ts';

/** The search, until a motor meets every line. */
const firstOf = (q: Ask): { draft: Draft | null; n: number; of: number } => { let n = 0, of = 0; for (const s of search(q)) { n = s.done; of = s.of; const a = s.answers.find((v) => doesAll(v.draft)); if (a) return { draft: a.draft, n, of }; } return { draft: null, n, of }; };
const passes = (d: MotorDesign, q: Ask) => review(d, burnBackOf(d), orderOf(q)).pass;

for (const part of [[0, 1, 2], [3, 4, 5], [6, 7, 8]]) test(`it finds a motor for the numbers of the campaign, contracts ${part.map((i) => i + 1).join(', ')}`, () => {
  for (const i of part) { const m = MISSIONS[i], q = askOfOrder(m.order, m.draft), { draft, n } = firstOf(q); assert.ok(draft, `${m.name}: none of ${n}`); assert.ok(n <= 14, `${m.name}: ${n} motors`); assert.ok(review(draft!.d, burnBackOf(draft!.d), m.order).pass, `${m.name}: every line of the contract itself`); assert.ok(passes(draft!.d, q), m.name); }
});
test('it finds the motors of which it said that there are none: 180 mm in 1.6 s and in 1.5 s, and 250 mm in 2.5 s', () => {
  const crew: Ask = { od: 180, impulse: 50, time: 1.6, longest: 1150, cold: -20, hot: 50, factor: 2.25, qty: 12, want: 'light' }, sled: Ask = { od: 250, impulse: 165, time: 2.5, longest: 1850, cold: -40, hot: 60, factor: 1.4, qty: 40, want: 'light' };
  for (const q of [crew, { ...crew, time: 1.5 }, sled]) { const { draft, n } = firstOf(q); assert.ok(draft && passes(draft.d, q), `${q.od} mm in ${q.time} s: none of ${n}`); assert.ok(n <= 14, `${n} motors`); }
});
test('two levels: what was left to the player is found too, with slots at the nozzle end', () => {
  const m = MISSIONS[8], { draft } = firstOf(askOfOrder(m.order, m.draft)); assert.equal(draft!.family, 'two'); assert.equal(draft!.d.rear?.port.kind, 'slots'); assert.deepEqual([draft!.left, draft!.misses], [[], []]);
});
test('a contract asks for the time that it asks for: at the most, at least, or none', () => {
  const [select, , , join, , detail] = MISSIONS.map((m) => askOfOrder(m.order, m.draft)); assert.deepEqual(burnOf(select), [null, 1.6]); assert.deepEqual(burnOf(detail), [10, null]); assert.deepEqual(burnOf(join), [null, null]); assert.ok(!orderOf(join).extra.some((e) => /burn/.test(e.key)));
  assert.equal(burnWords(select), 'It may burn 1.6 s at the most.'); assert.match(burnWords(join)!, /sets no burn time/); const mine = { ...select, time: 1.2 }; assert.deepEqual(burnOf(mine), [1.1, 1.3], 'a time that is typed in counts itself, within 8%'); assert.equal(burnWords(mine), null);
  assert.deepEqual(readAsk(JSON.parse(JSON.stringify(select))), select); assert.equal(readAsk({ ...select, rest: { ...select.rest, burn: { time: 1, from: 'x', to: null } } }), null);
});
test('on paper a motor is what it is in the firing: time and length to a tenth, two levels and a rod to a fifth', () => {
  for (const [kind, propellant, p20, od, impulse, near] of [['star', 'a', 7, 200, 80, 0.1], ['star', 'a', 6, 300, 200, 0.1], ['slots', 'd', 6, 150, 30, 0.1], ['bore', 'b', 8, 250, 160, 0.1], ['rod', 'c', 8, 200, 70, 0.22], ['two', 'a', 7, 170, 42, 0.2], ['two', 'd', 8, 200, 70, 0.2]] as const) {
    const q: Aim = { od, impulse, time: [0, 1e3], longest: Infinity, cold: -20, hot: 50, factor: 1.5, ash: 9, area: Infinity, boost: kind === 'two' ? 2 : 0, sustain: Infinity, thrust: Infinity, tail: 0 }, all = shapesFor(188, [20, 50], kind === 'two').filter((v) => v.kind === kind), s = all[all.length >> 1], is = paper(s, propellant, p20, q);
    const f = factsOf(sizeMotor({ caseMat: 'd6ac', make: { route: 'weld', look: 'both', charge: 'xray' }, propellant, p20, port: s.port, joint: 'thread', ...(s.rear ? { rear: s.rear } : {}), segments: s.segments, ends: s.ends }, { od, impulse: impulse * 1e3, tCold: -20, tHot: 50, burstFactor: 1.56, tCase: 150, exit: 0.5 })!);
    for (const [what, a, b] of [['time', is.time, f.time], ['length', is.length, f.length]] as const) assert.ok(Math.abs(Math.log(a / b)) < near, `${kind}, ${od} mm, ${what}: ${a.toFixed(2)} on paper, ${b.toFixed(2)} fired`);
  }
});
test('nozzles that save length are tried only where the length is asked for', () => {
  const q: Aim = { od: 200, impulse: 80, time: [4, 5], longest: Infinity, cold: -20, hot: 50, factor: 1.5, ash: 9, area: Infinity, boost: 0, sustain: Infinity, thrust: Infinity, tail: 0 }, keys = (g: Aim) => new Set(ideas(g, 188).map((v) => v.aft.key)); assert.deepEqual([...keys(q)], ['plain']); assert.equal(keys({ ...q, longest: 1300 }).size, AFTS.length); assert.ok(!keys({ ...q, longest: 1300, tail: 100 }).has('four'), 'behind a blast tube there is one nozzle');
});
const long = (od: number, time: number, impulse: number): Ask => ({ od, time, impulse, longest: null, cold: -40, hot: 60, factor: 1.5, want: 'cheap' });
test('for a very long burn the diameter that is right on paper has a motor that passes', () => {
  for (const [od, time, impulse] of [[200, 60, 300], [100, 30, 60], [200, 40, 400], [160, 40, 300], [120, 20, 80], [300, 90, 2000], [150, 120, 500], [80, 60, 40]]) {
    const q = long(od, time, impulse), ob = obstacle(q), at = { ...q, od: ob.od! }; assert.match(ob.text, /burns for .* About \d+ mm of diameter would do\.$/, `${od} mm, ${time} s`); const { draft, n } = firstOf(at); assert.ok(draft && passes(draft.d, at), `${od} mm, ${time} s, ${impulse} kN·s: nothing at ${ob.od} mm in ${n} motors`);
  }
  const never = obstacle(long(900, 200, 60000)); assert.equal(never.od, null); assert.match(never.text, /no diameter up to 1,000 mm does it/);
});
test('the search itself ends with a diameter only after a motor of that diameter did it, and else it says how many were tried', () => {
  const last = (q: Ask) => { let s: Step | null = null; for (const v of search(q)) s = v; return s!; };
  for (const q of [long(60, 20, 10), long(50, 15, 3)]) { const { why, answers } = last(q); assert.ok(answers.every((a) => a.draft.misses.length)); if (why!.od) { assert.match(why!.text, new RegExp(`${why!.od} mm`)); assert.ok(firstOf({ ...q, od: why!.od }).draft, `${q.od} mm: nothing at ${why!.od} mm`); } else assert.match(why!.text, /more motors between .* did not do it either\.$/); }
});
test('where nothing fits, the page says what the nearest motor misses, and not that there is none', () => {
  const q: Ask = { od: 200, impulse: 80, time: 5, longest: 1000, cold: -40, hot: 60, factor: 1.5, want: 'cheap' }, miss = { key: 'length', label: 'Length of the motor', is: '1034 mm', limit: '≤ 1000 mm', by: 1.03 }, near = { misses: [miss] } as Draft, roomy = { ...q, longest: null }; assert.match(obstacle(roomy, near).text, /misses only one line: length of the motor \(1034 mm, asked ≤ 1000 mm\)/); assert.match(obstacle(roomy, { misses: [miss, { ...miss, key: 'burnMax', label: 'Action time, at most', is: '3.1 s', limit: '≤ 3.0 s' }] } as Draft).text, /pulls against each other: length of the motor .* and burn time \(3.1 s, asked ≤ 3.0 s\)/);
});
