import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { CONTRACT, SANDBOX, burnBackOf, choose, maxExpected, randomDesign, review, setBolts, setField, setMetal, setPort, type ChoiceKey, type Order, readDesign } from '../src/lib/game/contract.ts';
import { LESSONS, seen } from '../src/lib/game/lessons.ts';
import { looksFor, makeOf, routesFor, setMake, wallFor, type Make } from '../src/lib/game/make.ts';
import { chanceOf, LOOKS } from '../src/lib/game/make.ts';
import { QTY, atLeastOne, causesOf, changeOf, choicesOf, fitSteps, knownFit, knownPlan, knownSound, madeBy, more, oneIn, percent, planOf, pounds, readQty, sayFit, sayLeak, sayStep, sayWall, shareLost, soundOf, termsOf, throughCrack, work, type Fit, type Terms } from '../src/lib/game/making.ts';
import { fire, type MotorDesign } from '../src/lib/game/motor.ts';
import { resultsOf } from '../src/lib/game/results.ts';
import { MISSIONS } from '../src/lib/game/missions.ts';
import { choiceOf } from '../src/lib/game/options.ts';
import { WORDS } from '../src/lib/game/words.ts';

const near = (a: number, b: number, rel: number, m = '') => assert.ok(Math.abs(a - b) <= rel * Math.abs(b) + 1e-9, `${m} ${a} vs ${b}`), wall = (d: MotorDesign, v: number) => setField(d, 'wall', v, true), made = (d: MotorDesign, m: Partial<Make>) => setMake(d, m), metal = (k: string) => choose(SANDBOX, 'caseMat' as ChoiceKey, k);
const box = termsOf(120), look = (d: MotorDesign, t: Terms = box) => { const bb = burnBackOf(d); return { d, t, bb, p: planOf(d, bb, t), b: soundOf(d, bb, t).b }; }, fitted = (d: MotorDesign, t: Terms = box): Fit => { const s = fitSteps(d, burnBackOf(d), t); let r = s.next(); while (!r.done) r = s.next(); return r.value; };
/** The same "random" motors in every run. */
const dice = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

test('the terms come from the order, or from the sandbox with its own batch', () => {
  assert.deepEqual(termsOf(null), { qty: CONTRACT.qty, factor: CONTRACT.burstFactor, cold: CONTRACT.tCold, hot: CONTRACT.tHot, impulse: CONTRACT.impulse, order: CONTRACT });
  assert.deepEqual(termsOf(400), { qty: 400, factor: CONTRACT.burstFactor, cold: CONTRACT.tCold, hot: CONTRACT.tHot });
  const other = { ...CONTRACT, qty: 50, tHot: 45, burstFactor: 1.4 }; assert.deepEqual(termsOf(null, other), { ...termsOf(null), qty: 50, hot: 45, factor: 1.4, order: other }); // another order goes through this one door
  for (const [v, to] of [[0, QTY.min], [-3, QTY.min], [7.4, 7], [1e9, QTY.max], ['9', QTY.start], [NaN, QTY.start], [undefined, QTY.start]] as const) assert.equal(readQty(v), to, String(v));
});

test('the page works in small jobs, the present plan first, and does nothing twice', () => {
  const d = made(SANDBOX, { look: 'ut' }), bb = burnBackOf(d), t = termsOf(170); assert.equal(knownPlan(d, t), undefined);
  const jobs = [...work(d, bb, t)], first = jobs.findIndex((j) => j !== 'rest'); assert.equal(jobs[first], 'plan'); assert.equal(jobs.filter((j) => j === 'plan').length, 1); assert.equal(jobs[jobs.length - 1], 'fit');
  const all = choicesOf(d).flatMap((c) => c.options); for (const o of all) assert.ok(knownPlan(o.design, t), o.name); assert.ok(knownFit(d, t) && knownSound(d, t)); assert.deepEqual([...work(d, bb, t)], []);
  // a name and a paint are no other motor, and another batch is another plan of the same firing
  assert.equal(planOf({ ...d, name: 'X' }, bb, t), knownPlan(d, t)); const white = planOf({ ...d, paint: 'white' }, bb, t); assert.notEqual(white, knownPlan(d, t), 'paint cools the case after the burn'); assert.equal(planOf({ ...d, paint: 'red' }, bb, t), white, 'and its colour does not count'); assert.equal(knownPlan(d, termsOf(180)), undefined); assert.ok(knownSound(d, termsOf(180)));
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
  assert.match(atLeastOne(proof.p), /^below \d/); assert.equal(atLeastOne(none.p), percent(none.p.any)); near(none.p.any, 1 - (1 - shareLost(none.p)) ** 12, 0.02, 'flaws have little to do with the lot');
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

/** An order whose lines stand just beside what a design does: whatever gets worse by more than a hair is missed. */
const tight = (d: MotorDesign, o: Order, k: number): Order => { const keys = ['thrust', 'skin', 'burnMax', 'wear', 'length'] as const, q = Object.fromEntries(review(d, burnBackOf(d), { ...o, extra: keys.map((key) => ({ key, limit: 1e9 })) }).checks.map((c) => [c.key, c.is])); return { ...o, impulse: q.impulse * 1e3 * (1 - k), areaRatio: q.area * (1 + k), tCase: q.heat * (1 + k), extra: keys.map((key) => ({ key, limit: q[key] * (1 + k) })) }; };
test('after "Fit the wall" no line of the order that was met is missed', () => {
  // the designs of the report: the closure holds 1.51 now (with the throat of version 7, 45.8 mm for 45.3, which gives the same hot peak), and would hold 1.49 behind the thinner wall that the tube alone allows
  const draft = readDesign({ caseOd: 200, wall: 0.8, insulation: 0.6, grainLength: 935, port: { kind: 'circular', d: 84 }, throatD: 45.4, exitD: 100.5, coneDeg: 15, dome: 0.5, joint: 'flange', bolts: { n: 19, size: 6, cls: '10.9' }, propellant: 'a', insert: 'graphite', caseMat: 'd6ac', make: { route: 'weld', look: 'rt' }, endInsulation: 6.9 })!; // the first draft of that day
  const star = { ...setField(setField(setField(setPort(draft, 'star'), 'wall', 1.3), 'insulation', 5), 'throatD', 45.8), endInsulation: 7.6 } /* enough at the ends, so that the heat stops no thinner wall */, burst = (e: MotorDesign) => review(e).checks.find((c) => c.key === 'burst')!;
  for (const e of [star, made(wall(star, 1.5), { route: 'flow' })]) for (const t of [termsOf(null), box]) { const f = fitted(e, t), s = sayFit(e, f, t); assert.ok(burst(e).pass && f.to < f.from && burst(f.design).pass, `${burst(e).value} ${f.from} ${f.to} ${burst(f.design).value}`); assert.deepEqual(f.stop?.lines, ['Strength against bursting']); assert.match(s, /holds 1\.5[12] × .*A thinner wall would do.*Thinner than 1\.\d\d mm it would spoil “Strength against bursting/); assert.doesNotMatch(s, /weakest part/); }
  const roll = dice(11), seen = new Set<string>(); let stops = 0, moved = 0;
  for (let i = 0; i < 24; i++) {
    const mat = ['d6ac', 'al2219', 'aluminium', 'carbon', 'maraging', 'titanium'][i % 6], routes = routesFor(mat), route = routes[Math.floor(i / 6) % routes.length], looks = looksFor(route); let d = setMake(setMetal(i % 2 ? CONTRACT.rival.design : SANDBOX, mat), { route, look: looks[Math.floor(roll() * looks.length)] });
    d = setField(setBolts(d, { n: 14 + 12 * roll() }), 'insulation', 3 + 3 * roll(), true); d = setField(d, 'wall', wallFor(d, CONTRACT.burstFactor, 10) * (0.8 + 0.8 * roll()), true); const o = tight(d, CONTRACT, [0, 0.002, 0.01, 0.05][i % 4]), t = termsOf(null, o), f = fitted(d, t), met = (e: MotorDesign) => review(e, burnBackOf(e), o).checks.filter((c) => c.pass).map((c) => c.key), was = met(d), now = met(f.design);
    for (const k of was) assert.ok(now.includes(k), `${mat} ${route}: ${k} was met with ${f.from} mm and is missed with ${f.to} mm`); assert.ok(was.includes('burst') || f.after >= f.factor, `${mat} ${route}: the burst factor was missed at ${f.factor}, and is ${f.after} now`); assert.doesNotMatch(sayFit(d, f, t), /NaN|undefined/); if (f.stop) { stops++; if (f.factor >= t.factor) assert.match(sayFit(d, f, t), /spoil “/); } if (f.to !== f.from) moved++; seen.add(route);
  }
  assert.ok(stops > 7 && moved > 7 && seen.size === 4, `${stops} ${moved} ${[...seen]}`);
});

test('a factor that falls short is not rounded up to the one that is asked for', () => {
  let d = setField(made(metal('al2219'), { look: 'none' }), 'throatD', 43.1, true) /* with this throat a wall of 6.05 mm is just short */, short = 0; for (let w = 5.6; w < 6.4; w += 0.05) { const e = wall(d, w), f = fitted(e), s = sayFit(e, f, box); if (f.factor < box.factor) { assert.doesNotMatch(s, /(holds|at) 1\.50 ×/, s); if (f.factor > 1.495) short++; } else assert.doesNotMatch(s, /1\.4\d ×/, s); } assert.ok(short, 'one of them is just short');
});

test('no wall helps a closure that is too weak, and the sentence names what does: other bolts, or for a thread less pressure', () => {
  const tight = setField(setField(wall(SANDBOX, 7), 'throatD', 26, true), 'exitD', 60, true), thread = choose(tight, 'joint', 'thread'); for (const [d, way] of [[tight, 'change its bolts in Design'], [thread, 'lower the pressure in Design']] as const) { const f = fitted(d); assert.ok(f.weak === 'closure' && f.factor < box.factor); assert.ok(sayFit(d, f, box).endsWith(`no wall helps with that: ${way}.`), sayFit(d, f, box)); }
  // the tube has metal to spare, but a thinner wall would give the closure still more to hold, so none is offered until the bolts are right
  const few = setBolts(wall(CONTRACT.rival.design, 1.4), { n: 18 }), hold = (e: MotorDesign) => review(e).checks.find((c) => c.key === 'burst')!; for (const t of [termsOf(null), box]) { const f = fitted(few, t); assert.ok(f.weak === 'closure' && !hold(few).pass && hold(wall(few, 1.2)).is < hold(few).is); assert.ok(f.to === f.from && f.design === few && !f.end && !f.stop, `${f.from} ${f.to}`); assert.match(sayFit(few, f, t), /no wall helps with that: change its bolts/); const g = fitted(setBolts(few, { n: 28 }), t); assert.ok(g.to < g.from && hold(g.design).pass, `${g.from} ${g.to}`); }
  assert.ok(fitted(setField(thread, 'throatD', 32, true)).factor >= box.factor); assert.ok(fitted(setBolts(tight, { n: 28, size: 12, cls: '12.9' })).factor >= box.factor);
});

test('leak or burst: a crack through the wall is stable up to the length where its stress intensity meets the toughness', () => {
  const { d, b, p } = look(SANDBOX), c = throughCrack(d, b, p.critical!)!; assert.ok(!c.holds && c.half > c.stable); near(2 * c.stable, 2.8, 0.03); near(2 * c.half, 6.98, 0.01); assert.match(sayLeak(d, b, p.critical), /7\.0 mm long.*only 2\.8 mm.*bursts, with no leak/);
  assert.equal(throughCrack(metal('carbon'), b, 0.5), null);
});

test('the words fit the numbers for every kind of motor', () => {
  const roll = dice(7), many = [SANDBOX, metal('al2219'), metal('carbon'), metal('s4130'), wall(SANDBOX, 0.6), wall(SANDBOX, 4), ...Array.from({ length: 14 }, () => randomDesign(roll))];
  for (const d of many) for (const m of [{}, { look: 'none' }, { look: 'pt', proof: 1.1 }, { look: 'both', proof: 1.25, charge: 'both' }] as Partial<Make>[]) {
    const { d: e, p, b } = look(made(d, m)), text = [sayWall(e, p, b), sayLeak(e, b, p.critical), madeBy(e), ...p.slots.map(sayStep), ...p.warnings, ...causesOf(e, p).map((c) => `${c.name} ${percent(c.share)}`), pounds(p.cost), oneIn(shareLost(p), p.risk.n), atLeastOne(p)];
    for (const s of text) assert.doesNotMatch(s, /NaN|undefined|Infinity|null|\b0\.00 mm|(^|\s)-\d/, s); assert.ok(p.cost > 0 && p.days > 0);
    const stops = p.leaves !== null && p.critical !== null && p.critical > 0.05 && p.critical < e.wall && p.leaves < p.critical; if (stops) { assert.match(sayWall(e, p, b), /one of more than \d+\.\d\d mm would already fail the proof test \(both of the usual shape\)/); assert.ok(!p.warnings.some((w) => /mm would burst the case/.test(w)), p.warnings.join()); }
  }
  const deep = look(made(wall(SANDBOX, 1.2), { look: 'none', proof: 1.25 })); assert.match(sayWall(deep.d, deep.p, deep.b), new RegExp(`^A flaw of ${deep.p.critical!.toFixed(2)} mm bursts.*more than ${deep.p.leaves!.toFixed(2)} mm would already fail`));
  const weak = look(wall(metal('al2219'), 1.2)); assert.ok(weak.p.warnings.some((w) => /too weak/.test(w))); assert.match(sayWall(weak.d, weak.p, weak.b), /too weak/); assert.equal(oneIn(shareLost(weak.p)), 'all of them');
});

test('what is said about flaws holds for thick walls, thin walls and every inspection', () => {
  const row = (d: MotorDesign, key: string) => { const { bb, p, t } = look(d), f = fire(d, { tempC: 20, holds: true }, bb); return resultsOf({ d, f, bb, tempC: 20, dry: 18, made: { p, t } }).find((r) => r.key === key)!; };
  // a thick wall: no flaw of the usual shape bursts it, but a long one does, and the plan loses one motor in about fifty to it. The page must not call it safe, nor warn of a flaw as deep as the wall
  const thick = made(wall(SANDBOX, 3.6), { look: 'none' }), { p, b } = look(thick); assert.ok(p.critical === thick.wall && p.long! < 0.7 * thick.wall && p.risk.by.flaw > 0.01, `${p.critical} ${p.long} ${p.risk.by.flaw}`);
  assert.match(sayWall(thick, p, b), /^No flaw of the usual shape .* A long one does, from a depth of 2\.1\d mm\.$/); assert.ok(p.warnings.some((w) => /^Nobody looks for flaws\. A long one, 2\.1\d mm deep, would burst the case\.$/.test(w)), p.warnings.join()); assert.match(row(thick, 'deadly').value, /^Only a long one, 2\.1\d mm deep$/);
  for (const w of [2.4, 3, 4, 6]) for (const m of [{ look: 'none' }, { look: 'pt' }, { look: 'none', proof: 1.1 }] as Partial<Make>[]) { const q = look(made(wall(SANDBOX, w), m)); if (/^No flaw that stays/.test(sayWall(q.d, q.p, q.b))) assert.equal(q.p.risk.by.flaw, 0, `${w} ${JSON.stringify(m)}`); for (const v of q.p.warnings) { const at = /([\d.]+) mm(?: deep,)? would burst the case/.exec(v); if (at) assert.ok(+at[1] < q.d.wall, `${w} ${v}`); } }
  // a wall thinner than the 0.76 mm that ultrasonic finds 9 times out of 10: there is no depth that it finds so often
  const thin = made(wall(SANDBOX, 0.7), { look: 'ut' }), u = look(thin); assert.ok(chanceOf('ut', { a: thin.wall, open: false }, thin.wall) < 0.87); assert.equal(row(thin, 'found').value, 'None reliably'); assert.ok(u.p.warnings.some((w) => /^In a wall this thin the inspection can miss a flaw of any depth\. One of 0\.\d\d mm/.test(w)), u.p.warnings.join());
  // wherever a depth is said to be found 9 times out of 10, it is
  let said = 0; for (const w of [0.6, 0.8, 1.2, 2, 3]) for (const l of ['rt', 'ut', 'both'] as const) { const d = made(wall(SANDBOX, w), { look: l }), q = look(d); for (const v of [row(d, 'found').value, ...q.p.warnings.map((x) => /9 in 10 flaws of ([\d.]+ mm)/.exec(x)?.[1] ?? '')]) { const at = /^([\d.]+) mm$/.exec(v); if (at) { said++; near(chanceOf(l, { a: +at[1], open: false }, d.wall), 0.9, 0.01, `${w} ${l} ${v}`); } } } assert.ok(said > 16, String(said));
});

test('the words for days, losses, walls and insulation fit what the game works out', () => {
  // the chain of steps that sets the date goes from the drawings to the papers, and its rounded days need not add up to the days of the batch: the row says so
  const { d, bb, p, t } = look(SANDBOX), chain = p.slots.filter((s) => s.critical); assert.equal(chain[0].key, 'draw'); assert.equal(chain.at(-1)!.key, 'papers'); assert.match(WORDS.Delivery, /from the drawings to the papers\./);
  const ready = resultsOf({ d, f: fire(d, { tempC: 20, holds: true }, bb), bb, tempC: 20, dry: 18, made: { p, t } }).find((r) => r.key === 'ready')!.how[0], days = [...ready.matchAll(/ (\d+)(?=[,.])/g)].map((m) => +m[1]); assert.equal(days.length, chain.length); assert.ok(Math.abs(days.reduce((a, v) => a + v, 0) - p.days) <= 0.5 * days.length); assert.match(ready, /Each is rounded to a whole day\.$/);
  // most of what an uninspected charge costs is lost after the burn, with all of its impulse given: the word for the losses has to name that
  const bad = look(made(SANDBOX, { charge: 'none' }), termsOf(null)); assert.ok(bad.p.risk.by.charge > 0.02, String(bad.p.risk.by.charge)); assert.match(WORDS['Motors lost'], /too hot even after the burn/); assert.match(WORDS['Motors lost'], /cannot be delivered/);
  // the tube needs as much insulation as the ends where gaps or burning ends lay it bare
  assert.ok(MISSIONS.filter((m) => m.chief.ends === 2 && m.chief.insulation > m.chief.endInsulation!).length >= 2); assert.doesNotMatch(WORDS['Thickness at the ends'], /thicker than on the tube/);
  const as = (k: string) => wallFor(choose(SANDBOX, 'caseMat', k), 1.5, 9.57) / wallFor(SANDBOX, 1.5, 9.57); assert.ok(as('s4130') > 2.2, String(as('s4130'))); assert.equal(choiceOf('caseMat').options.find((o) => o.v === 's4130')!.price, 'More than twice the wall of D6AC.');
  // "90% of those deeper than this" is the share at that depth: of all that are deeper it is more
  for (const w of [1.2, 2, 3]) { near(chanceOf('rt', { a: 0.7 * w, open: false }, w), 0.9, 1e-3); assert.ok(chanceOf('rt', { a: 0.85 * w, open: false }, w) > 0.95); } assert.match(LOOKS.rt.about, /at least 90% of those deeper than 0\.7 of the wall/); assert.match(LOOKS.ut.about, /at least 90% of the flaws deeper than 0\.76 mm/);
});

test('numbers in words', () => {
  assert.deepEqual([oneIn(0), oneIn(1 / 58), oneIn(0.42), oneIn(1), oneIn(0.36)], ['fewer than 1 in 830', '1 in 58', '42 in 100', 'all of them', '1 in 2.8']);
  assert.deepEqual([percent(0), percent(0.0001), percent(0.017), percent(0.42), percent(0.999), percent(1)], ['0%', 'under 0.1%', '1.7%', '42%', 'over 99%', '100%']);
  assert.deepEqual([more(690, pounds), more(-12, pounds), more(0.2, (v) => String(Math.round(v)))], ['+£690', '−£10', 'same']); assert.equal(pounds(8612), '£8,610');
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
  assert.equal(oneIn(shareLost(look(s).p)), '1 in 10'); assert.match(l.task, /One motor in ten is lost/);
});
