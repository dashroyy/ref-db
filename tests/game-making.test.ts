import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { CONTRACT, SANDBOX, burnBackOf, choose, maxExpected, randomDesign, setField, type ChoiceKey } from '../src/lib/game/contract.ts';
import { LESSONS, seen } from '../src/lib/game/lessons.ts';
import { makeOf, setMake, type Make } from '../src/lib/game/make.ts';
import { QTY, atLeastOne, causesOf, changeOf, choicesOf, fitSteps, knownFit, knownPlan, knownSound, madeBy, more, oneIn, percent, planOf, pounds, readQty, sayFit, sayLeak, sayStep, sayWall, shareLost, soundOf, termsOf, throughCrack, work, type Fit, type Terms } from '../src/lib/game/making.ts';
import { fire, type MotorDesign } from '../src/lib/game/motor.ts';
import { resultsOf } from '../src/lib/game/results.ts';

const near = (a: number, b: number, rel: number, m = '') => assert.ok(Math.abs(a - b) <= rel * Math.abs(b) + 1e-9, `${m} ${a} vs ${b}`), wall = (d: MotorDesign, v: number) => setField(d, 'wall', v, true), made = (d: MotorDesign, m: Partial<Make>) => setMake(d, m), metal = (k: string) => choose(SANDBOX, 'caseMat' as ChoiceKey, k);
const box = termsOf(12), look = (d: MotorDesign, t: Terms = box) => { const bb = burnBackOf(d); return { d, t, bb, p: planOf(d, bb, t), b: soundOf(d, bb, t).b }; }, fitted = (d: MotorDesign, t: Terms = box): Fit => { const s = fitSteps(d, burnBackOf(d), t); let r = s.next(); while (!r.done) r = s.next(); return r.value; };
/** The same "random" motors in every run. */
const dice = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

test('the terms come from the order, or from the sandbox with its own batch', () => {
  assert.deepEqual(termsOf(null), { qty: CONTRACT.qty, factor: CONTRACT.burstFactor, cold: CONTRACT.tCold, hot: CONTRACT.tHot, limit: CONTRACT.tCase, impulse: CONTRACT.impulse });
  assert.deepEqual(termsOf(40), { qty: 40, factor: CONTRACT.burstFactor, cold: CONTRACT.tCold, hot: CONTRACT.tHot });
  assert.deepEqual(termsOf(null, { ...CONTRACT, qty: 5, tHot: 45, burstFactor: 1.4 }), { ...termsOf(null), qty: 5, hot: 45, factor: 1.4 }); // another order goes through this one door
  for (const [v, to] of [[0, QTY.min], [-3, QTY.min], [7.4, 7], [1e9, QTY.max], ['9', QTY.start], [NaN, QTY.start], [undefined, QTY.start]] as const) assert.equal(readQty(v), to, String(v));
});

test('the page works in small jobs, the present plan first, and does nothing twice', () => {
  const d = made(SANDBOX, { look: 'ut' }), bb = burnBackOf(d), t = termsOf(17); assert.equal(knownPlan(d, t), undefined);
  const jobs = [...work(d, bb, t)], first = jobs.findIndex((j) => j !== 'rest'); assert.equal(jobs[first], 'plan'); assert.equal(jobs.filter((j) => j === 'plan').length, 1); assert.equal(jobs[jobs.length - 1], 'fit');
  const all = choicesOf(d).flatMap((c) => c.options); for (const o of all) assert.ok(knownPlan(o.design, t), o.name); assert.ok(knownFit(d, t) && knownSound(d, t)); assert.deepEqual([...work(d, bb, t)], []);
  // a name and a paint are no other motor, and another batch is another plan of the same firing
  assert.equal(planOf({ ...d, name: 'X', paint: 'white' }, bb, t), knownPlan(d, t)); assert.equal(knownPlan(d, termsOf(18)), undefined); assert.ok(knownSound(d, termsOf(18)));
  // a long play with the slider of the batch must not push out what is on the screen
  for (let q = 20; q < 140; q++) planOf(d, bb, termsOf(q)); for (const _ of work(d, bb, t)); for (const o of choicesOf(d).flatMap((c) => c.options)) assert.ok(knownPlan(o.design, t), `${o.name} fell out`);
});

test('each choice has one option that is chosen, and an option changes only its own choice', () => {
  for (const d of [SANDBOX, metal('carbon'), metal('al2219'), made(SANDBOX, { route: 'flow', look: 'both', proof: 1.25, charge: 'bore' })]) for (const c of choicesOf(d)) {
    assert.equal(c.options.filter((o) => o.chosen).length, 1, c.key); assert.ok(c.options.find((o) => o.chosen)!.design === d);
    for (const o of c.options) { const m = makeOf(o.design); assert.equal(m[c.key], o.value); for (const k of ['route', 'proof', 'charge'] as const) if (k !== c.key) assert.equal(m[k], makeOf(d)[k], `${c.key} ${o.value} moved ${k}`); assert.equal(o.design.wall, d.wall); assert.ok(o.name && o.about.endsWith('.')); }
  }
  assert.deepEqual(choicesOf(metal('carbon'))[0].options.map((o) => o.value), ['wound']);
});

test('the changes point the right way: dearer routes lose fewer motors, and a proof test finds the weak cases', () => {
  const a = look(SANDBOX), flow = look(made(SANDBOX, { route: 'flow' })), none = look(made(SANDBOX, { look: 'none' })), proof = look(made(SANDBOX, { proof: 1.1 }));
  assert.ok(flow.p.cost > a.p.cost && shareLost(flow.p) < shareLost(a.p)); assert.ok(none.p.cost < a.p.cost && shareLost(none.p) > 3 * shareLost(a.p)); assert.ok(proof.p.days > a.p.days && proof.p.leaves! < proof.p.critical!);
  const c = changeOf(a.p, none.p); assert.match(c.cost, /^−£/); assert.match(c.days, /^−\d+ days$/); assert.match(c.lost, /^1 in \d+$/); assert.deepEqual(changeOf(a.p, a.p), { cost: 'same', days: 'same', lost: changeOf(a.p, a.p).lost });
  for (const { d, p } of [a, flow, none, proof, look(wall(SANDBOX, 0.8)), look(wall(SANDBOX, 3), termsOf(null))]) near(causesOf(d, p).reduce((s, q) => s + q.share, 0), shareLost(p), 1e-6, 'the causes add up');
  assert.match(atLeastOne(proof.p), /^below \d/); assert.equal(atLeastOne(none.p), percent(1 - (1 - shareLost(none.p)) ** 12));
});

test('the wall that is offered meets the burst factor, and the next thinner one does not', () => {
  for (const d of [SANDBOX, made(SANDBOX, { look: 'none' }), made(SANDBOX, { route: 'flow' }), metal('titanium'), metal('carbon')]) {
    const f = fitted(d), at = (w: number) => { const e = wall(d, w), hot = fire(e, { tempC: box.hot, holds: true }, burnBackOf(e)); return hot.burstPressure / maxExpected(e, hot).p; };
    assert.ok(!f.end); assert.equal(f.design.wall, f.to); near(at(f.to), f.after, 0.01, 'after'); assert.ok(at(f.to) >= box.factor - 0.005, `${f.to}: ${at(f.to)}`); assert.ok(at(f.to - 0.05) < box.factor, `a thinner wall would do: ${f.to}`); assert.deepEqual(makeOf(f.design), makeOf(d));
    const again = fitted(f.design); assert.equal(again.to, again.from); assert.match(sayFit(f.design, again, box), /this wall fits/); assert.doesNotMatch(sayFit(d, f, box), /NaN|undefined/);
  }
  // an inspected seam counts for more, so its wall may be thinner
  assert.ok(fitted(made(SANDBOX, { look: 'none' })).to > fitted(SANDBOX).to);
});

test('leak or burst: a crack through the wall is stable up to the length where its stress intensity meets the toughness', () => {
  const { d, b, p } = look(SANDBOX), c = throughCrack(d, b, p.critical!)!; assert.ok(!c.holds && c.half > c.stable); near(2 * c.stable, 2.9, 0.03); near(2 * c.half, 7.2, 0.03); assert.match(sayLeak(d, b, p.critical), /7\.2 mm long.*only 2\.9 mm.*bursts, with no leak/);
  assert.equal(throughCrack(metal('carbon'), b, 0.5), null);
});

test('the words fit the numbers for every kind of motor', () => {
  const roll = dice(7), many = [SANDBOX, metal('al2219'), metal('carbon'), metal('s4130'), wall(SANDBOX, 0.6), wall(SANDBOX, 4), ...Array.from({ length: 14 }, () => randomDesign(roll))];
  for (const d of many) for (const m of [{}, { look: 'none' }, { look: 'pt', proof: 1.1 }, { look: 'both', proof: 1.25, charge: 'both' }] as Partial<Make>[]) {
    const { d: e, p, b } = look(made(d, m)), text = [sayWall(e, p, b), sayLeak(e, b, p.critical), madeBy(e), ...p.slots.map(sayStep), ...p.warnings, ...causesOf(e, p).map((c) => `${c.name} ${percent(c.share)}`), pounds(p.cost), oneIn(shareLost(p), p.risk.n), atLeastOne(p)];
    for (const s of text) assert.doesNotMatch(s, /NaN|undefined|Infinity|null|\b0\.00 mm|(^|\s)-\d/, s); assert.ok(p.cost > 0 && p.days > 0);
    const stops = p.leaves !== null && p.critical !== null && p.critical > 0.05 && p.critical < e.wall && p.leaves < p.critical; if (stops) { assert.match(sayWall(e, p, b), /proof test leaves none deeper/); assert.ok(!p.warnings.some((w) => /mm would burst the case/.test(w)), p.warnings.join()); }
  }
  const weak = look(wall(metal('al2219'), 1.2)); assert.ok(weak.p.warnings.some((w) => /too weak/.test(w))); assert.match(sayWall(weak.d, weak.p, weak.b), /too weak/); assert.equal(oneIn(shareLost(weak.p)), 'all of them');
});

test('numbers in words', () => {
  assert.deepEqual([oneIn(0), oneIn(1 / 58), oneIn(0.42), oneIn(1), oneIn(0.36)], ['fewer than 1 in 830', '1 in 58', '42 in 100', 'all of them', '1 in 2.8']);
  assert.deepEqual([percent(0), percent(0.0001), percent(0.017), percent(0.42), percent(0.999), percent(1)], ['0%', 'under 0.1%', '1.7%', '42%', 'over 99%', '100%']);
  assert.deepEqual([more(690, pounds), more(-12, pounds), more(0.2, (v) => String(Math.round(v)))], ['+£690', '−£12', 'same']); assert.equal(pounds(8612), '£8,600');
});

test('the full results have a group Making when the batch is known, and its sums are right', () => {
  for (const d of [SANDBOX, metal('carbon'), wall(metal('al2219'), 1.2), made(SANDBOX, { proof: 1.25, look: 'both' })]) {
    const { bb, p, t } = look(d), f = fire(d, { tempC: 20, holds: true }, bb), of = { d, f, bb, tempC: 20, dry: 18 }, rows = resultsOf({ ...of, made: { p, t } }), mine = rows.filter((r) => r.group === 'Making'); assert.ok(!resultsOf(of).some((r) => r.group === 'Making'));
    assert.deepEqual(mine.map((r) => r.key), ['made', 'one', 'ready', 'gone', 'found', 'deadly']); assert.equal(new Set(rows.map((r) => r.key)).size, rows.length);
    for (const r of mine) { assert.ok(existsSync(new URL(`../src/content/docs/${r.page}.mdx`, import.meta.url)), r.page); assert.doesNotMatch([r.value, r.say, ...r.how].join(' '), /NaN|undefined|null|Infinity|\b0\.00 mm/); }
    const n = mine[1].how[0].replace(/,/g, '').match(/\d+/g)!.map(Number); near((n[0] + n[1] * n[2] + n[3]) / n[4], n[5], 0.002, 'the working of the cost');
  }
});

test('the lesson about the seam has three ways out, and the cheap ones do not work', () => {
  const l = LESSONS.find((q) => q.key === 'seam')!, met = (d: MotorDesign) => { const bb = burnBackOf(d), s = seen(d, fire(d, { tempC: 20, holds: true }, bb), bb); return l.goals.map((g) => (g.ok(s) ? 1 : 0)).join(''); }, s = l.start; assert.ok(l.make);
  assert.equal(met(s), '001'); for (const d of [made(s, { look: 'both' }), made(wall(s, 1.4), { look: 'ut' }), made(wall(s, 1.5), { proof: 1.1 })]) assert.equal(met(d), '111', madeBy(d));
  assert.equal(met(made(s, { look: 'rt' })), '011'); assert.equal(met(wall(s, 1.6)), '011'); assert.equal(met(made(s, { proof: 1.1 }))[1], '0'); // X-ray alone, a thicker wall alone, a proof test alone
  assert.equal(oneIn(shareLost(look(s).p)), '1 in 10'); // the text of the task says so
});
