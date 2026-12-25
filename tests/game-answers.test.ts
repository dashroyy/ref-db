import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CONTRACT, FIELDS, LATER, OPENING, SANDBOX, bidOf, burnBackOf, deliver, fireOne, firstOf, linesOf, review, setField, setMetal, setPort, toContract, type Extra } from '../src/lib/game/contract.ts';
import { TEMPLATES, buildTemplate } from '../src/lib/game/templates.ts';
import { startFor } from '../src/lib/game/orders.ts';
import { MISSIONS } from '../src/lib/game/missions.ts';
import { CHOICES, atSize, choiceOf, randomMotor } from '../src/lib/game/options.ts';
import { fire, type MotorDesign } from '../src/lib/game/motor.ts';
import { hotWall } from '../src/lib/game/hotwall.ts';
import { setMake } from '../src/lib/game/make.ts';
import { onTheStand } from '../src/lib/game/record.ts';
import { resultsOf } from '../src/lib/game/results.ts';
import { tally, type LineKey } from '../src/lib/game/score.ts';
import { moversOf, placesIn, valuesOf, type Place } from '../src/lib/game/places.ts';
import { SEALS } from '../src/lib/game/stock.ts';
import { bandFor, sealNote, sealOutside, usualCheck, whereOf, type Figure } from '../src/lib/game/usual.ts';
import { BANDS, PER_CELL, SPANS } from '../src/lib/game/usualbands.ts';
import { wordFor } from '../src/lib/game/words.ts';
import { besideGauges, gaugeLine, heatPairs, lowerSay } from '../src/game/twonumbers.ts';

const stream = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
/** The motor of the visitor: the first draft with a thicker wall and liner, a shorter charge and an X-ray of it. */
const theirs = setMake(setField(setField(setField(startFor(CONTRACT), 'wall', 0.9), 'insulation', 1.4), 'grainLength', 820, false, true), { charge: 'xray' });

test('one quantity, two numbers: each of the three pairs is two things, and the words say which', () => {
  // the heat of the case: at 20 °C, and on the hottest day, which the order asks about
  const d = theirs, bb = burnBackOf(d), ref = fire(d, { tempC: 20 }, bb), hot = review(d, bb).checks.find((c) => c.key === 'heat')!, at20 = hotWall(d, ref), rows = heatPairs(at20, hot.is, 60, 180);
  assert.ok(Math.max(at20.tube.peak, at20.ends.peak) < hot.is - 10); assert.equal(hotWall(d, fire(d, { tempC: 60, holds: true }, bb), 0, 180).peak, hot.is); // the same model, another start
  assert.deepEqual(rows.map((r) => r[1]), [`${at20.tube.peak.toFixed(0)} °C`, `${at20.ends.peak.toFixed(0)} °C`, `${hot.is.toFixed(0)} °C at +60 °C`, '180 °C']); assert.equal(heatPairs(at20, null, 60, 180)[2][1], 'not checked'); assert.deepEqual([180.3, 179.8, 184.4].map((v) => heatPairs(at20, v, 60, 180)[2][1]), ['180.3 °C at +60 °C', '180 °C at +60 °C', '184 °C at +60 °C']); for (const [name] of rows) assert.ok(wordFor(name), name);
  // the peak: of the design, and as the gauges read it
  const q = onTheStand(d, ref, bb).report; assert.equal(ref.peak.toFixed(1), '6.7'); assert.equal(q.peak.v.toFixed(1), '6.5'); assert.match(lowerSay(ref.peak, q.peak.v), /The design says 6\.7 MPa.*reads less/); assert.equal(lowerSay(6.71, 6.69), '');
  // the first firing and motor 1 of the batch are one motor: 6.9 MPa inside, 6.7 on the gauge
  const lot = deliver(d, CONTRACT, bb), i = firstOf(lot), shot = fireOne(lot, i), read = onTheStand(d, shot.result!.firing, bb, { seed: 1000 * CONTRACT.seed + i + 1 }).report; assert.equal(i, 0); assert.equal(shot.result!.firing.peak.toFixed(1), '6.9'); assert.equal(read.peak.v.toFixed(1), '6.7');
  assert.match(gaugeLine({ q: read, first: true }), /motor that you fired first.*6\.7 MPa, 78\.4 kN·s and 5\.88 s/); assert.doesNotMatch(gaugeLine({ q: read, first: false }), /fired first/); assert.doesNotMatch(gaugeLine(null), /gauges/);
});

test('the check without an order has the numbers of the review and of the results, and asks for no impulse', () => {
  for (const d of [OPENING, SANDBOX, atSize(OPENING, 60), setPort(OPENING, 'end'), setMetal(OPENING, 'carbon')]) {
    const bb = burnBackOf(d), u = usualCheck(d, bb), r = review(d, bb), rows = resultsOf({ d, bb, f: r.nominal, tempC: 20, dry: r.mass.total - r.nominal.propMass }), row = (key: string) => rows.find((q) => q.key === key)!, line = (key: string) => u.checks.find((c) => c.key === key);
    for (const key of ['burst', 'heat', 'port', 'nozzle']) { const a = line(key)!, b = r.checks.find((c) => c.key === key)!; assert.deepEqual([a.is, a.value, a.pass, a.limit], [b.is, b.value, b.pass, b.limit], key); }
    assert.equal(line('hotwall')!.value, row('hotwall').value); assert.equal(line('range')!.pass, row('peak').mark !== 'warn'); if (line('steady')) assert.equal(line('steady')!.pass, row('lstar').mark === 'ok'); assert.ok(line('closure')!.is >= line('burst')!.is - 1e-9); // the motor is as strong as its weakest place
    assert.ok(!u.checks.some((c) => ['impulse', 'area'].includes(c.key))); assert.equal(u.pass, u.checks.every((c) => c.pass)); assert.ok(!('score' in u) && !/point|score/i.test(JSON.stringify([u.checks, u.notes])));
  }
  for (const [throatD, grainLength, by] of [[28, OPENING.grainLength, 'high'], [68, 500, 'low']] as const) { const c = usualCheck({ ...OPENING, throatD, grainLength }).checks.find((q) => q.key === 'range')!; assert.equal(c.pass, false, by); assert.ok(by === 'high' ? c.is > 15 : c.is < 2, `${c.is}`); } // outside the range of the burn law on either side
  assert.ok(usualCheck(OPENING).pass); const weak = usualCheck(setField(OPENING, 'wall', 0.4)); assert.ok(!weak.pass && !weak.checks.find((c) => c.key === 'burst')!.pass);
});

test('it says why: a thick wall and a thick liner are named, and lead to their sizes', () => {
  const heavy = setField(setField(setField(OPENING, 'wall', 3), 'insulation', 6), 'endInsulation', 12), u = usualCheck(heavy); assert.ok(u.pass); assert.deepEqual(u.notes.slice(0, 2).map((n) => n.to), [{ part: 'case', size: 'wall' }, { part: 'insulation', size: 'insulation' }]);
  assert.ok(u.figures.find((f) => f.key === 'share')!.is < usualCheck(OPENING).figures.find((f) => f.key === 'share')!.is); for (const n of u.notes) assert.ok(!n.word || n.text.includes(n.word), n.text);
});

test('what is usual lies between the points of the table, and nothing is said outside it', () => {
  assert.ok(PER_CELL >= 4); for (const b of BANDS) for (const k of Object.keys(SPANS) as (keyof typeof SPANS)[]) assert.ok(b[k][0] < b[k][1] && b[k][0] > 0, `${b.od} ${b.step} ${k}`);
  const at = BANDS.find((b) => b.od === 320 && b.step === 5)!, near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ${b}`); for (const k of Object.keys(SPANS) as (keyof typeof SPANS)[]) for (const i of [0, 1]) near(bandFor(320, 8)![k][i], at[k][i]);
  const mid = bandFor(230, 6)!; assert.ok(mid.share[0] > 45 && mid.share[1] < 85); assert.equal(bandFor(200, 0.05), null); assert.equal(bandFor(200, 900), null); assert.ok(bandFor(1000, 25) && bandFor(40, 1));
  const f = (is: number, state: Figure['state']): Figure => ({ key: 'isp', label: '', is, lo: 214, hi: 227, unit: ' s', places: 0, state, better: 'more' }); assert.deepEqual([f(210, 'usual'), f(213.8, 'usual'), f(229, 'usual'), f(190, 'below')].map(whereOf), ['just below', 'usual', 'just above', 'below']); // 210 beside "214 to 227" is not called usual
});

test('forty motors of any kind get an answer without a hole in it', () => {
  const r = stream(11); for (let i = 0; i < 40; i++) { const d = randomMotor(r), u = usualCheck(d), said = JSON.stringify([u.checks.map((c) => [c.label, c.value, c.limit, c.when, c.say, c.working]), u.notes, u.figures.map((f) => [f.label, f.state])]); assert.doesNotMatch(said, /NaN|undefined|Infinity/, `motor ${i}`); assert.ok(u.checks.length >= 6 && u.checks.every((c) => c.say.length > 30 && c.label.length < 40)); for (const f of u.figures) assert.ok([f.is, f.lo, f.hi].every(Number.isFinite), f.key); }
});

const real = (to: Place) => { if (to.choice) assert.ok(CHOICES.some((c) => c.key === to.choice && c.part === to.part), JSON.stringify(to)); else if (to.size) assert.ok([...FIELDS, ...LATER].some((f) => f.key === to.size), to.size); else assert.ok(to.make || to.call); };
test('every advice leads somewhere, and its words stay as they are', () => {
  const extra = (key: Extra['key'], limit: number) => ({ ...CONTRACT, extra: [{ key, limit }] }), orders = [CONTRACT, extra('burnMin', 4), extra('burnMax', 9), ...MISSIONS.slice(0, 4).map((m) => m.order)], motors: MotorDesign[] = [theirs, CONTRACT.rival.design, ...MISSIONS.slice(0, 4).map((m) => m.order.rival.design)]; let linked = 0; const seen = new Set<string>();
  for (const o of orders) for (const d of motors) { const b = bidOf(d, o); for (const key of ['mass', 'cost', 'days', 'reliability'] as LineKey[]) for (const call of [100, 0]) {
    const worse = { ...b, ...(key === 'reliability' ? { lost: Math.max(0.09, b.lost) } : { [key]: 2 * o.rival[key] }) }, text = tally({ ...o, weights: { mass: 1, cost: 1, days: 1, reliability: 1, [key]: call ? 97 : 1 } }, { pass: true, bid: worse, call }, d).advice, bits = placesIn(text);
    assert.equal(bits.map((q) => q.t).join(''), text); const to = bits.filter((q) => q.to); for (const q of to) { real(q.to!); seen.add(JSON.stringify(q.to)); } if (/bad luck|nothing left to win/.test(text)) continue; assert.ok(to.length, text); linked++; assert.equal(valuesOf(d, text).length, to.length);
  } } assert.ok(linked > 200); assert.ok(seen.size >= 9, [...seen].join(' '));
  const loose = placesIn('A charge that is made beside the case, loose or potted, would save up to 8 days, and take some room from the propellant.'); assert.deepEqual(loose[1], { t: 'made beside the case, loose or potted', to: { part: 'charge', choice: 'mount' } });
  assert.deepEqual([...placesIn('What usually moves it: the step that the date waits for, here the case material (25 days).'), ...placesIn('What usually moves it: the largest parts of your bill, here the case (£2,670 for each motor).')].flatMap((q) => (q.to ? [q.to] : [])), [{ make: 'dates' }, { make: 'plan' }]); // the date leads to the schedule, and the cost to the bill
  const was = valuesOf(theirs, 'made beside the case, loose or potted'); assert.notDeepEqual(valuesOf(choiceOf('mount').set(theirs, 'loose'), 'made beside the case, loose or potted'), was); // the advice has been taken
});

test('every line of a check says what moves it', () => {
  const all = { ...CONTRACT, extra: (['length', 'ash', 'burnMin', 'burnMax', 'wear', 'skin', 'thrust', 'boost', 'sustain', 'tail'] as Extra['key'][]).map((key) => ({ key, limit: 1 })) };
  for (const key of [...linesOf(all).map((l) => l.key), ...usualCheck(OPENING).checks.map((c) => c.key)]) { const m = moversOf(key, OPENING); assert.ok(m.length, key); for (const q of m) real(q.to); } assert.equal(moversOf('heat', OPENING, true)[0].to.size, 'endInsulation'); assert.equal(moversOf('heat', OPENING)[0].to.size, 'insulation');
});

test('a motor of another diameter is changed by a contract, and one that fits goes as it is', () => {
  const big = atSize(OPENING, 320), { design, kept } = toContract(big); assert.equal(kept.length, 1); assert.equal(design.caseOd, 200); assert.ok(fire(design, { tempC: 20, holds: true }, burnBackOf(design)).peak > 1.1 * fire(big, { tempC: 20, holds: true }, burnBackOf(big)).peak); assert.deepEqual(toContract(OPENING).kept, []);
});

test('the help for the call leads to a section that is there', () => {
  assert.match(readFileSync(new URL('../src/content/docs/motor/propellant.mdx', import.meta.url), 'utf8'), /^### Temperature: why the hot day sets MEOP$/m); assert.match(readFileSync(new URL('../src/game/callhelp.ts', import.meta.url), 'utf8'), /#temperature-why-the-hot-day-sets-meop/);
});

test('the gauges stand beside the design in the same digits, for a motor of 40 mm and for one of a metre', () => {
  const rows = ['Impulse', 'Peak pressure', 'Action time'].map((textContent) => ({ querySelector: () => ({ textContent }), firstElementChild: null, lastElementChild: { textContent: '', dataset: {} as Record<string, string> } })), dl = { children: rows } as unknown as Element, say = (impulse: number) => { besideGauges(dl, { impulse: { v: impulse }, peak: { v: 7 }, action: { v: 1.3 } } as unknown as Parameters<typeof besideGauges>[1]); return rows[0].lastElementChild.textContent; };
  assert.equal(say(17087.6), 'gauge 17,088'); assert.equal(say(0.372), 'gauge 0.37'); assert.equal(say(88.31), 'gauge 88.3'); assert.equal(rows[1].lastElementChild.textContent, 'gauge 7.0'); besideGauges(dl, null); assert.equal(rows[0].lastElementChild.textContent, '');
});

test('a small motor that a contract scales up is not told that its charge is 160 mm long instead of 160 mm', () => {
  const by = (key: string) => toContract(buildTemplate(TEMPLATES.find((t) => t.key === key)!), CONTRACT).kept[0]; assert.match(by('bench'), /its charge stays 160 mm long, the shortest that is allowed/); assert.match(by('giant'), /its charge is now 2000 mm long instead of 8000 mm, the longest that is allowed/);
  // and its peak goes up at once although the charge gets no longer, so the reason beside the peak must not say that it does
  const d = buildTemplate(TEMPLATES.find((t) => t.key === 'bench')!), e = toContract(d, CONTRACT).design; assert.ok(e.grainLength / e.caseOd < d.grainLength / d.caseOd && review(e, undefined, CONTRACT).hot.peak > 1.15 * review(d, undefined, CONTRACT).hot.peak);
});

test('the check says it when the O-ring is outside its usual range on the days of the order, and it is a remark, not a line', () => {
  const days = { tCold: -54, tHot: 71 }, fkm = OPENING, vmq: MotorDesign = { ...OPENING, sealMat: 'vmq' }; const n = sealNote(fkm, days)!; assert.ok(n.text.includes('−54 to +71 °C') && n.text.includes('FKM O-ring is −20 to +200 °C') && n.text.includes('not simulated')); assert.ok(n.text.includes(n.word!)); assert.deepEqual(n.to, { part: 'seal', choice: 'sealMat' });
  assert.equal(sealNote(vmq, days), null); assert.equal(sealNote(fkm, { tCold: -20, tHot: 60 }), null, 'the end of the range is inside'); assert.ok(sealNote(fkm, { tCold: -21, tHot: 60 }));
  for (const [k, s] of Object.entries(SEALS)) for (const T of [-60, -44, -20, 20, 71, 120]) assert.equal(sealOutside({ ...OPENING, sealMat: k }, T), T < s.min || T > s.max, `${k} at ${T}`); // the same rule as after a firing
  const key = (d: MotorDesign) => usualCheck(d).checks.map((c) => [c.key, c.pass]); assert.deepEqual(key(fkm), key(vmq), 'the rubber moves no line of the check');
});
