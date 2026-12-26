// Design studies (src/lib/game/study.ts): a step is what the bench would say of that motor, the steps lie on the sizes that the bench has, and the lines of a map run where the numbers say.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CONTRACT, OPENING, SANDBOX, bidOf, burnBackOf, getField, linesOf, review, setBolts, setField, setPort, sizeThroat, type Order } from '../src/lib/game/contract.ts';
import { beginAs, followed, unanswered } from '../src/lib/game/handnozzle.ts';
import { planOf, shareLost, termsOf } from '../src/lib/game/making.ts';
import { fire, type MotorDesign } from '../src/lib/game/motor.ts';
import { massOf } from '../src/lib/game/mass.ts';
import { choiceOf } from '../src/lib/game/options.ts';
import { startFor } from '../src/lib/game/orders.ts';
import { CALL_SHARE, compare, weighed } from '../src/lib/game/score.ts';
import { factsOf, swap } from '../src/lib/game/swap.ts';
import { TEMPLATES, buildTemplate } from '../src/lib/game/templates.ts';
import { usualCheck } from '../src/lib/game/usual.ts';
import { failsAt, placeTag, scaleOf, ticksOf, ticksUp, bandsOf } from '../src/game/studydraw.ts';
import { makeRunner, type Run } from '../src/game/studyrun.ts';
import { studyFile, type Source } from '../src/lib/game/files.ts';
import { entriesOf } from '../src/game/find.ts';
import { readFileSync } from 'node:fs';
import { BASE, alsoOf, barsOf, bestOf, blocky, checkAt, contourOf, drawnMargin, failsOf, filled, fullName, gapsOf, goneOf, headsOf, holdsFor, knobsOf, listsOf, marginsOf, noneHas, placesFor, shortName, motorAt, planAt, resultsFor, runsOf, say, sayOne, sayTwo, spanFor, spotsOf, stepsBy, tableOf, throughNow, turnedOf, valuesOf, type Ask, type Step } from '../src/lib/game/study.ts';

const ask = (d: MotorDesign, sandbox: boolean, q: Partial<Ask>, order: Order = CONTRACT): Ask => ({ kind: 'one', d, sandbox, order, asked: null, terms: termsOf(sandbox ? 12 : null, order), mixes: [], hold: 'none', ...q });
const knob = (d: MotorDesign, key: string, sandbox = true) => knobsOf(d, sandbox, { temp: true, qty: 12 }).find((k) => k.key === key)!;
const DRAFT = startFor(CONTRACT), close = (a: number, b: number, by: number, what: string) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a} and ${b}`);

test('each step of a study is what the bench says of that motor, to the last bit', () => {
  for (const [d, sandbox] of [[DRAFT, false], [OPENING, true], [choiceOf('rear').set(setPort(SANDBOX, 'circular'), 'slots'), true], [setPort(SANDBOX, 'sticks'), true]] as const) for (const key of ['throatD', 'wall', 'insulation', 'grainLength']) {
    const k = knob(d, key, sandbox), a = ask(d, sandbox, { x: { key, values: valuesOf(k, ...spanFor(k), 3) } }); a.x!.values.forEach((x, i) => {
      const e = setField(d, key, x, sandbox), s = checkAt(a, { i, j: 0 }); assert.deepEqual(s.d, e, `${key} ${x}`); const bb = burnBackOf(e), f = fire(e, { tempC: 20, holds: true }, bb), checks = sandbox ? usualCheck(e, bb).checks : review(e, bb, CONTRACT).checks;
      assert.equal(s.v.peak, f.peak); assert.equal(s.v.total, f.impulse / 1e3); assert.equal(s.v.time, f.action); assert.equal(s.v.mass, massOf(e, f.propMass).total); assert.deepEqual(s.lines.map((l) => [l.key, l.is, l.pass, l.value]), checks.map((c) => [c.key, c.is, c.pass, c.value])); assert.equal(s.pass, checks.every((c) => c.pass));
      for (const l of s.lines) assert.equal(l.m >= 0, l.pass, `${l.key}: ${l.m}`); assert.equal(s.trace!.p.length, f.frames.length);
      if (i === 1) { const p = planAt(a, { i, j: 0 }, s); if (sandbox) { const q = planOf(e, bb, termsOf(12)); assert.deepEqual([p.cost, p.days, p.lost], [q.cost, q.days, 100 * shareLost(q)]); assert.ok(!('points' in p)); } else { const b = bidOf(e, CONTRACT, bb); assert.deepEqual([p.cost, p.days, p.lost], [b.cost, b.days, 100 * b.lost]); if (s.pass) assert.equal(p.points, (1 - CALL_SHARE) * weighed(compare(CONTRACT, b))); else assert.ok(Number.isNaN(p.points)); } }
    });
  }
});

test('the present motor is the first of every study, and its numbers are those of the bench', () => {
  const k = knob(OPENING, 'throatD'), a = ask(OPENING, true, { x: { key: 'throatD', values: valuesOf(k, 40, 50, 9) } }), s = checkAt(a, spotsOf(a)[0]); assert.deepEqual(spotsOf(a)[0], BASE); assert.equal(s.d, OPENING); assert.equal(s.v.peak, factsOf(OPENING).peak);
});

test('a map has the motor of both sizes at every point, and says where there is none', () => {
  const d = SANDBOX, x = knob(d, 'tipD'), y = knob(d, 'valleyD'), a = ask(d, true, { kind: 'two', x: { key: 'tipD', values: [60, 90, 120, 164] }, y: { key: 'valleyD', values: [24, 60, 100] } }); assert.ok(x && y); let none = 0;
  for (const s of spotsOf(a)) { if (s.i < 0) continue; const q = checkAt(a, s), want = [a.x!.values[s.i], a.y!.values[s.j]]; assert.equal(q.trace, undefined); if (!q.d) { none++; assert.ok(q.no); assert.ok(want[1] > want[0] - 6, `${want}`); continue; } assert.deepEqual([getField(q.d, 'tipD'), getField(q.d, 'valleyD')], want); }
  assert.ok(none >= 2, `${none}`);
});

test('what is held stays: the peak pressure with the throat, the strength with the wall', () => {
  const d = OPENING, peak = factsOf(d).peak, hold = factsOf(d).hold;
  const a = ask(d, true, { hold: 'peak', x: { key: 'grainLength', values: [700, 850, 1000] } }); a.x!.values.forEach((_, i) => { const s = checkAt(a, { i, j: 0 }); close(s.v.peak, peak, 0.03 * peak, 'peak'); const e = setField(d, 'grainLength', a.x!.values[i], true); assert.deepEqual(s.d, sizeThroat(e, peak, burnBackOf(e))); });
  const b = ask(d, true, { hold: 'strength', x: { key: 'dome', values: [0.4, 0.6] } }); b.x!.values.forEach((_, i) => { const m = motorAt(b, { i, j: 0 }); assert.ok(factsOf(m.d!).hold >= hold * (1 - 1e-9)); });
  assert.deepEqual(holdsFor(['throatD']), ['none', 'strength']); assert.deepEqual(holdsFor(['wall', 'exitD']), ['none']); assert.deepEqual(holdsFor(['tempC']), ['none']); assert.deepEqual(holdsFor(['grainLength']), ['none', 'peak', 'strength']);
});

test('a list gives the swap of the bench, and a choice of Make the design of that page', () => {
  const all = listsOf(OPENING, null), l = all.find((q) => q.key === 'propellant')!, options = l.options.map((o) => o.v), a = ask(OPENING, true, { kind: 'list', list: 'propellant', options, hold: 'peak' }); for (const i of [0, 3]) { const m = motorAt(a, { i, j: 0 }), r = swap(OPENING, choiceOf('propellant'), options[i]); assert.deepEqual(m.d, r.design); if (r.said) assert.ok(m.said!.includes(r.said)); }
  const r = all.find((q) => q.key === 'make.route')!, b = ask(OPENING, true, { kind: 'list', list: 'make.route', options: r.options.map((o) => o.v) }), i = r.options.findIndex((o) => o.v !== r.now); assert.equal(motorAt(b, { i, j: 0 }).d!.make!.route, r.options[i].v);
});

test('an order keeps its diameter, its propellants and the days before the first firing', () => {
  const keys = knobsOf(DRAFT, false).map((k) => k.key); for (const k of ['caseOd', 'whole', 'r7', 'n', 'tempC', 'qty']) assert.ok(!keys.includes(k), k); for (const k of ['wall', 'throatD', 'insulation']) assert.ok(keys.includes(k), k); assert.equal(knobsOf(SANDBOX, false).some((k) => k.key === 'bolts.n'), true); assert.equal(knobsOf({ ...SANDBOX, joint: 'thread' }, false).some((k) => k.key === 'bolts.n'), false);
  assert.ok(knobsOf(DRAFT, false, { temp: true }).some((k) => k.key === 'tempC')); assert.ok(knobsOf(OPENING, true).some((k) => k.key === 'caseOd')); for (const k of knobsOf(OPENING, true, { temp: true, qty: 12 })) { assert.ok(Number.isFinite(k.now) && k.min < k.max && k.grid > 0 && k.label, k.key); const [a, b] = spanFor(k); assert.ok(a < b && a >= k.min && b <= k.max, `${k.key} ${a} ${b}`); }
});

test('a temperature belongs to the day: the motor stays, and only its firing changes', () => {
  const a = ask(OPENING, true, { x: { key: 'tempC', values: [-40, 60] } }), [c, h] = [0, 1].map((i) => checkAt(a, { i, j: 0 })); assert.equal(c.d, OPENING); assert.ok(h.v.peak > c.v.peak); assert.equal(c.v.peak, fire(OPENING, { tempC: -40, holds: true }, burnBackOf(OPENING)).peak); assert.deepEqual(c.lines, h.lines);
});

test('the values lie on the steps of the size, in its range, each once', () => {
  const wall = knob(OPENING, 'wall'), v = valuesOf(wall, 1, 1.5, 25); assert.equal(v.length, 11); for (const q of v) assert.equal(setField(OPENING, 'wall', q, true).wall, q); assert.deepEqual(valuesOf(knob(OPENING, 'slots'), 2, 10, 25), [2, 3, 4, 5, 6, 7, 8, 9, 10]); const t = knob(OPENING, 'throatD'), all = valuesOf(t, 0, 999, 5); assert.equal(all[0], t.min); assert.equal(all[4], t.max); assert.deepEqual(valuesOf(t, 50, 40, 3), [40, 45, 50]);
});

test('every motor of a study comes once, the coarse picture first', () => {
  for (const [nx, ny] of [[2, 2], [9, 9], [17, 5], [10, 33], [25, 25]]) {
    const a = ask(OPENING, true, { kind: 'two', x: { key: 'throatD', values: Array.from({ length: nx }, (_, i) => 40 + i / 10) }, y: { key: 'exitD', values: Array.from({ length: ny }, (_, i) => 100 + i) } }), all = spotsOf(a).slice(1); assert.equal(all.length, nx * ny); assert.equal(new Set(all.map((s) => `${s.i} ${s.j}`)).size, nx * ny);
    const first = all.slice(0, 25); for (const [i, j] of [[0, 0], [nx - 1, 0], [0, ny - 1], [nx - 1, ny - 1]]) assert.ok(first.some((s) => s.i === i && s.j === j), `${nx} × ${ny}: corner ${i} ${j}`);
    // what is not there yet is read from the coarse grid: a plane is right from the first round on
    const had = new Set(all.slice(0, Math.ceil(all.length / 3)).map((s) => `${s.i} ${s.j}`)), f = filled(nx, ny, (i, j) => (had.has(`${i} ${j}`) ? 3 * i - 2 * j : undefined)); if (had.size >= 9 && nx === ny && nx > 5) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) close(f[j * nx + i], 3 * i - 2 * j, 1e-9, `${i} ${j}`);
  }
  const b = ask(OPENING, true, { x: { key: 'throatD', values: Array.from({ length: 25 }, (_, i) => 40 + i / 10) } }); assert.deepEqual(spotsOf(b).slice(1, 6).map((s) => s.i).sort((p, q) => p - q), [0, 8, 16, 24, 4].sort((p, q) => p - q));
});

test('where a line is missed runs from edge to edge, and the words name only steps that were fired', () => {
  assert.deepEqual(failsOf([0, 1, 2, 3], [-1, -1, 1, 1]), [[0, 1.5]]); assert.deepEqual(failsOf([0, 1, 2, 3], [1, -3, 1, -1]), [[0.25, 1.75], [2.5, 3]]); assert.deepEqual(failsOf([0, 1], [1, 2]), []); assert.deepEqual(failsOf([0, 1, 2], [-1, undefined, -1]), [[0, 2]]); assert.deepEqual(failsOf([0], [-1]), [[0, 0]]);
  assert.deepEqual(runsOf([1, 2, 3, 4, 5], [false, true, true, false, true]), [[2, 3], [5, 5]]);
  const s = (pass: boolean): Step => ({ i: 0, j: 0, d: OPENING, v: {}, lines: [{ pass }, { pass: true }] as Step['lines'], pass, burst: false }), t = { label: 'Throat diameter', unit: 'mm' }; assert.equal(sayOne(t, [40, 41, 42], [s(false), s(true), s(true)]), 'Every line is met from 41 to 42 mm.'); assert.equal(sayOne(t, [40, 41], [s(false), s(false)]), 'No step meets every line. The best of them meets 1 of 2.'); assert.equal(sayOne(t, [40], [s(true)]), 'Every step meets every line.');
  assert.equal(sayTwo([s(true), s(false)]), '1 of 2 motors meet every line.');
});

test('a line of a map is a chain with the higher side on its left, and it closes round a hill', () => {
  const xs = Array.from({ length: 21 }, (_, i) => i - 10), f = Float64Array.from({ length: 441 }, (_, k) => 100 - xs[k % 21] ** 2 - xs[Math.floor(k / 21)] ** 2), lines = contourOf(xs, xs, f, 51); assert.equal(lines.length, 1); const l = lines[0]; assert.deepEqual(l[0], l[l.length - 1]); for (const [x, y] of l) close(Math.hypot(x, y), 7, 0.06, 'radius');
  let turn = 0; for (let i = 1; i < l.length; i++) turn += l[i - 1][0] * l[i][1] - l[i][0] * l[i - 1][1]; assert.ok(turn > 0, 'the hill is on the left: against the clock');
  const plane = Float64Array.from({ length: 9 }, (_, k) => k % 3), q = contourOf([0, 1, 2], [0, 1, 2], plane, 0.5); assert.equal(q.length, 1); assert.ok(q[0].every(([x]) => Math.abs(x - 0.5) < 1e-6)); assert.ok(q[0][0][1] > q[0][2][1], 'higher to the right, so it runs down'); plane[4] = NaN; assert.equal(contourOf([0, 1, 2], [0, 1, 2], plane, 0.5).length, 0);
  assert.equal(contourOf([0, 1], [0, 1], [1, 0, 0, 1], 0.4).length, 2); assert.deepEqual(blocky([3, 4, 5], true), { at: [2.5, 3.5, 3.5, 4.5, 4.5, 5.5], of: [0, 0, 1, 1, 2, 2] }); assert.deepEqual(blocky([1, 2], false).of, [0, 1]);
});

test('what moves a result: both sides of every size, sorted, and the lines that turn', () => {
  const knobs = knobsOf(DRAFT, false), a = ask(DRAFT, false, { kind: 'move', knobs: stepsBy(knobs, 0.05), by: 0.05 }), few = { ...a, knobs: a.knobs!.filter((k) => ['throatD', 'wall', 'points', 'tipD', 'slots'].includes(k.key)) }, steps = spotsOf(few).map((s) => checkAt(few, s)), rs = resultsFor(few, linesOf(CONTRACT, DRAFT)), peak = barsOf(few, knobs, steps, rs.find((r) => r.key === 'peak')!);
  assert.equal(peak[0].key, 'throatD'); assert.ok(peak[0].less > 0 && peak[0].more < 0 && peak[0].per < -2, `${peak[0].per}`); assert.ok(peak.every((b, i) => !i || b.size <= peak[i - 1].size)); const mass = barsOf(few, knobs, steps, rs.find((r) => r.key === 'mass')!).find((b) => b.key === 'wall')!; assert.ok(mass.more > 0 && mass.less < 0);
  for (const s of steps) { const t = turnedOf(steps[0], s); assert.ok(!t.breaks.some((k) => t.meets.includes(k))); } for (const p of a.knobs!) { const k = knobs.find((q) => q.key === p.key)!; if (k.whole) assert.ok((p.more ?? k.now + k.grid) - k.now === k.grid); if (p.less !== null) assert.ok(p.less >= k.min && p.less < k.now); }
});

test('every line of the check limits one result, and each reads with its unit', () => {
  const rs = resultsFor(ask(DRAFT, false, {}), linesOf({ ...CONTRACT, extra: [{ key: 'length', limit: 1200 }, { key: 'burnMin', limit: 2 }, { key: 'burnMax', limit: 5 }, { key: 'ash', limit: 0.3 }] }, DRAFT)), lines = rs.flatMap((r) => r.lines); assert.equal(new Set(lines).size, lines.length); assert.equal(new Set(rs.map((r) => r.key)).size, rs.length); for (const k of ['length', 'burnMin', 'burnMax', 'ash', 'burst', 'heat', 'area', 'impulse']) assert.ok(lines.includes(k), k);
  const r = (key: string) => rs.find((q) => q.key === key)!; assert.equal(say(r('peak'), 8.123), '8.12 MPa'); assert.equal(say(r('cost'), 17063), '£17,060'); assert.equal(say(r('c.port'), Infinity), 'no port'); assert.equal(say(r('peak'), NaN), '–'); assert.match(say(r('lost'), 1.7), /^1\.7%, 1 in 59$/); assert.equal(say(r('c.heat'), -0.2), '0 °C');
});

test('the best of the motors that pass is one that passes', () => {
  const s = (i: number, mass: number, pass: boolean): Step => ({ i, j: 0, d: OPENING, v: { mass }, lines: [], pass, burst: false }), r = resultsFor(ask(OPENING, true, {}), []).find((q) => q.key === 'mass')!; assert.equal(bestOf([s(0, 1, false), s(1, 3, true), s(2, 2, true)], r)!.i, 2); assert.equal(bestOf([s(0, 1, false)], r), null);
});

test('what went along with a size is told, and the size itself is not', () => {
  const k = knobsOf(SANDBOX, true), a = ask(SANDBOX, true, { x: { key: 'valleyD', values: [118] } }), s = checkAt(a, { i: 0, j: 0 }), also = alsoOf(a, s, k); assert.ok(also.some((w) => /^Tip diameter 120 to 124/.test(w)), also.join('; ')); assert.ok(!also.some((w) => /^Valley/.test(w))); const b = ask(SANDBOX, true, { x: { key: 'bolts.n', values: [20] } }); assert.deepEqual(checkAt(b, { i: 0, j: 0 }).d, setBolts(SANDBOX, { n: 20 })); assert.deepEqual(alsoOf(b, checkAt(b, { i: 0, j: 0 }), k), []);
});

test('the present motor is one of the steps, and the ends stay', () => {
  assert.deepEqual(throughNow([-40, -36, 18, 22, 60], 20), [-40, -36, 20, 22, 60]); assert.deepEqual(throughNow([1, 2, 3], 2), [1, 2, 3]); assert.deepEqual(throughNow([1, 3, 5], 1.2), [1, 1.2, 5]); assert.deepEqual(throughNow([1, 3, 5], 9), [1, 3, 5]); assert.deepEqual(throughNow([1, 5], 2), [1, 5]);
  for (const k of knobsOf(SANDBOX, true, { temp: true, qty: 12 })) { const xs = throughNow(valuesOf(k, ...spanFor(k), 25), k.now); assert.ok(xs.includes(k.now), k.key); assert.deepEqual(xs, [...new Set(xs)].sort((a, b) => a - b), k.key); }
});

test('a motor that bursts on the hottest day draws no limit of its impulse, but its line stays missed', () => {
  const o = ask(DRAFT, false, { x: { key: 'wall', values: [0.4] } }), s = checkAt(o, { i: 0, j: 0 }); assert.ok(s.broke, 'it bursts'); assert.equal(s.lines.find((l) => l.key === 'burst')!.pass, false); const l = s.lines.find((q) => q.key === 'impulse')!; assert.equal(l.pass, false);
  const least = Math.min(...[CONTRACT.tHot, CONTRACT.tCold].map((tempC) => fire(s.d!, { tempC, holds: true }, burnBackOf(s.d!)).impulse)) / 1e3; close(drawnMargin(s, 'impulse')!, (least - l.need) / l.need, 1e-12, 'as of a case that holds, on the worse of the two days'); assert.equal(drawnMargin(s, 'burst'), s.lines.find((q) => q.key === 'burst')!.m); assert.equal(drawnMargin(s, 'none'), undefined); const whole = checkAt(ask(DRAFT, false, { x: { key: 'wall', values: [3] } }), { i: 0, j: 0 }); assert.ok(!whole.broke); for (const q of whole.lines) assert.equal(drawnMargin(whole, q.key), q.m);
});

test('the table of a study has every motor on a line, with a unit in every head that has one', () => {
  const k = knobsOf(DRAFT, false), a = ask(DRAFT, false, { kind: 'two', x: { key: 'throatD', values: [44, 48] }, y: { key: 'wall', values: [0.8, 1] } }), base = { ...checkAt(a, BASE) }, steps = [[1, 1], [0, 0], [1, 0], [0, 1]].map(([i, j]) => { const s = checkAt(a, { i, j }); return { ...s, v: { ...s.v, ...planAt(a, { i, j }, s) } }; }), lines = linesOf(CONTRACT, DRAFT), rs = resultsFor(a, lines), t = tableOf(a, k, rs, Object.fromEntries(lines.map((l) => [l.key, l.label])), base, steps);
  assert.equal(t.rows.length, 5); for (const r of t.rows) assert.equal(r.length, t.head.length); assert.deepEqual(t.rows.slice(1).map((r) => r.slice(0, 2)), [[44, 0.8], [48, 0.8], [44, 1], [48, 1]]); assert.deepEqual(t.head.slice(0, 3), ['Throat diameter (mm)', 'Wall (mm)', 'peak pressure at 20 °C (MPa)']); assert.equal(t.rows[2][2], +steps[2].v.peak.toPrecision(8)); assert.ok(t.head.includes('cost of one motor (GBP)'));
  const src: Source = { d: DRAFT, motor: '=cmd(1), "x"', company: 'A; B', whose: '0-demo, Boost', which: 'As drawn', day: '2026-12-01', site: 'https://example.org/', tempC: 20, outside: 0.101325 } as Source, text = studyFile(src, 'Throat × wall', { ...t, rows: [...t.rows, ['=1+1, "a"\nb', ...t.rows[1].slice(1)]] }), body = text.trimEnd().split('\n').filter((l) => !l.startsWith('#')); assert.equal(body.length, 7); for (const l of text.split('\n').filter((q) => q.startsWith('#'))) assert.doesNotMatch(l, /[,;"]/, l);
  for (const l of body) { assert.equal(l.replace(/"(?:[^"]|"")*"/g, 'q').split(',').length, t.head.length, l); assert.doesNotMatch(l, /^"?[=@+]/, 'no spreadsheet runs it'); }
});

test('the axes have round numbers, a map at most twelve bands, and a number of things has nothing between two steps', () => {
  for (const [a, b] of [[0, 1], [42.3, 61.7], [-40, 60], [16950, 17230], [0.0012, 0.0019], [1.0000, 1.0001]]) { const B = bandsOf(a, b, 2); assert.ok(B.n >= 5 && B.n <= 12, `${a} to ${b}: ${B.n}`); assert.ok(B.from <= a + 1e-9 && B.from + B.n * B.step >= b - 1e-9); const T = ticksOf(a, b, 6); assert.ok(T.v.length >= 2 && T.v.length <= 7); for (const v of T.v) assert.ok(v >= a - 1e-9 && v <= b + 1e-9 && Math.abs(Number(v.toFixed(T.k)) - v) < 1e-9 * Math.max(1, Math.abs(v)), `${v} with ${T.k} places`); }
  assert.deepEqual(ticksUp(76.8, 81.2, 2, true).v.filter((v) => !Number.isInteger(v)), []); assert.ok(ticksUp(51.1, 53.9, 2, false).v.length >= 2);
  assert.ok(bandsOf(5, 5, 1).n >= 1); assert.deepEqual(failsAt([1, 2, 3, 4], [-1, -0.1, 0.2, -1], true), [[1, 2.5], [3.5, 4]]); assert.deepEqual(failsAt([1, 2, 3], [undefined, 1, 0], true), []); assert.deepEqual(failsAt([0, 1], [-1, 1], false), [[0, 0.5]]);
});

test('the search and the page lead to it, and the window never says which way a missed line is met', () => {
  const page = readFileSync('src/pages/game/index.astro', 'utf8'), look = readFileSync('src/game/looktest.ts', 'utf8'), win = readFileSync('src/game/study.ts', 'utf8'); assert.equal(entriesOf(SANDBOX, null).filter((e) => e.study).length, 1); for (const w of ['sensitivity', 'carpet', 'sweep', 'design study']) assert.ok(entriesOf(DRAFT, CONTRACT).find((e) => e.study)!.words.includes(w), w); assert.match(page, /id="b-study"/); assert.match(look, /\$\('b-study'\)\.onclick/);
  assert.doesNotMatch(win, /would meet|rival/i); const ids = [...win.matchAll(/id: '([\w-]+)'/g)].map((m) => m[1]); for (const id of ids) assert.ok(!page.includes(`id="${id}"`), `${id} is on the page already`); // two elements with one id: the wrong one answers
});

test('a small motor and a giant read with three or four digits that count', () => {
  const of = (v: number, d: MotorDesign, key: string) => say(resultsFor(ask(d, true, {}), [], placesFor(d)).find((r) => r.key === key)!, v), at = (i: number) => buildTemplate(TEMPLATES.find((t) => t.name === ['Bench size', 'Workhorse', 'Giant'][i])!);
  for (const [i, key, lo, hi] of [[0, 'total', 3, 3], [1, 'total', 3, 3], [2, 'total', 3, 5], [0, 'thrust', 3, 4], [1, 'thrust', 4, 4], [2, 'thrust', 4, 4], [0, 'mass', 3, 4], [1, 'mass', 4, 4], [2, 'mass', 4, 4]] as const) { const d = at(i), f = factsOf(d), v = key === 'total' ? f.impulse : f[key], n = of(v, d, key).replace(/ .*$/, ''), digits = n.replace(/^0\.0*|[.,]/g, '').length; assert.ok(digits >= lo && digits <= hi, `${key} ${n}`); }
  assert.equal(say({ key: 'total', unit: 'kN·s', k: 0 }, 17100.4), '17,100 kN·s');
});

test('in a study of the throat or the exit a drawn nozzle goes along, as it does on the bench, so no step loses its answer', () => {
  const d = beginAs(SANDBOX, 'bell'); let went = 0; for (const [key, lo, hi] of [['throatD', 40, 75], ['exitD', 70, 140]] as const) { const a = ask(d, true, { x: { key, values: Array.from({ length: 8 }, (_, i) => Math.round(lo + ((hi - lo) * i) / 7)) } });
    a.x!.values.forEach((x, i) => { const s = checkAt(a, { i, j: 0 }), e = setField(d, key, x, true), q = followed(d, e); if (!s.d) { assert.ok(s.no, `${key} ${x}: a step without a motor says why`); return; } assert.deepEqual(s.d, q, `${key} ${x}`); if (q !== e) went++; if (unanswered(e) !== null) assert.equal(unanswered(s.d!), null, `${key} ${x}`); }); } assert.ok(went > 0);
});

test('one study runs at a time: a second one stops the first, which is heard and can be run again', async () => {
  const k = knob(OPENING, 'throatD'), of = (values: number[]) => ask(OPENING, true, { x: { key: k.key, values } }), told: Run[] = [], ends = new Map<Run, () => void>(), runner = makeRunner((r) => { told.push(r); if (r.state !== 'going') ends.get(r)?.(); }), over = (r: Run) => new Promise<void>((ok) => { if (r.state !== 'going') ok(); else ends.set(r, ok); });
  const first = runner.go(of([40, 42, 44, 46, 48, 50])); await new Promise((ok) => setTimeout(ok, 60)); const second = runner.go(of([45, 47])); assert.equal(first.state, 'stopped'); assert.equal(first.ousted, true); assert.ok(told.includes(first), 'the page hears of it'); const had = first.steps.size; assert.ok(had < 6);
  await over(second); assert.equal(second.state, 'done'); assert.equal(second.done, second.todo); assert.equal(second.steps.size, 2); assert.ok(second.base); assert.equal(first.steps.size, had, 'nothing of the second goes into the first'); assert.equal(second.ousted, undefined);
  const again = runner.go(first.ask); assert.equal(second.state, 'done', 'one that has ended stays as it is'); await over(again); assert.equal(again.steps.size, 6); assert.ok([...again.steps.values()].every((s) => Number.isFinite(s.v.cost))); const last = runner.go(of([41, 43])); runner.stop(); assert.equal(last.state, 'stopped'); assert.equal(last.ousted, undefined);
});

test('a map draws the limits of a case that bursts where they are for one that holds: no line reads a firing that the burst cut short', () => {
  // a motor and the same with a wall that is far too thick to burst differ in nothing that the jet, the push and the impulse are read from. So their margins on the map are the same
  const o: Order = { ...CONTRACT, extra: [{ key: 'thrust', limit: 25 }, { key: 'burnMin', limit: 3 }, { key: 'burnMax', limit: 6 }] }, bell = beginAs(SANDBOX, 'bell'), strong = (d: MotorDesign): MotorDesign => ({ ...d, uts: 1e5, joint: 'flange', bolts: { n: 60, size: 30, cls: '12.9' } }); let cut = 0;
  for (const [d, sandbox, x, y] of [[bell, true, [20, 26], [100, 150]], [{ ...DRAFT, wall: 0.6 }, false, [30, 38], [90, 120]]] as const) {
    const a = ask(d, sandbox, { kind: 'two', x: { key: 'throatD', values: [...x] }, y: { key: 'exitD', values: [...y] } }, sandbox ? CONTRACT : o); for (const s of spotsOf(a).slice(1).map((q) => checkAt(a, q))) {
      if (!s.d) continue; assert.ok(s.broke, `${s.i} ${s.j} bursts`); const whole = sandbox ? usualCheck(strong(s.d)).checks : review(strong(s.d), burnBackOf(s.d), o).checks; assert.equal(whole.find((c) => c.key === 'burst')!.pass, true);
      for (const key of ['impulse', 'nozzle', 'thrust', 'burnMin', 'burnMax', 'area', 'port', 'range']) { const w = whole.find((c) => c.key === key), l = s.lines.find((c) => c.key === key); if (!w || !l || !Number.isFinite(w.is) || key === 'range') continue; const m = ((w.better === 'more' ? 1 : -1) * (w.is - w.need)) / w.need; close(drawnMargin(s, key)!, Math.max(-9, Math.min(9, m)), 1e-9, key); if (Math.abs(l.m - m) > 0.05) cut++; }
    }
  } assert.ok(cut > 0, 'the burst cuts some of them short');
});

test('an option of a list is the motor that the bench would make of it: a drawn nozzle goes along there too', () => {
  const d = { ...beginAs(SANDBOX, 'bell') }, wide = setField(setField(d, 'throatD', 50, true), 'exitD', 160, true), was = followed(d, wide); let went = 0;
  for (const l of listsOf(was, null)) { const a = ask(was, true, { kind: 'list', list: l.key, options: l.options.filter((o) => !o.no).map((o) => o.v), hold: 'peak' }); if (!l.fair) continue; a.options!.forEach((v, i) => { const m = motorAt(a, { i, j: 0 }).d!, raw = swap(was, choiceOf(l.key), v).design; assert.deepEqual(m, followed(was, raw), `${l.key} ${v}`); assert.deepEqual(followed(was, m), m, 'and the bench changes nothing more'); if (unanswered(was) === null && unanswered(raw) !== null) { went++; assert.equal(unanswered(m), null, `${l.key} ${v}`); assert.match(motorAt(a, { i, j: 0 }).said!, /The drawn nozzle goes along\.$/); } }); }
  assert.ok(went > 0, 'there are such options');
});

test('a column of a list draws a limit only where it lies, and says it of one that lies beyond its scale', () => {
  const l = listsOf(OPENING, null).find((q) => q.key === 'propellant')!, a = ask(OPENING, true, { kind: 'list', list: l.key, options: l.options.filter((o) => !o.no).map((o) => o.v), hold: 'peak' }), steps = a.options!.map((_, i) => checkAt(a, { i, j: 0 })), run = { ask: a, base: checkAt(a, BASE), steps: new Map(steps.map((s) => [s.i, s])) } as unknown as Run, rs = resultsFor(a, usualCheck(OPENING).checks);
  let out = 0; for (const r of rs.filter((q) => q.lines.length && !q.plan)) { const s = scaleOf(run, r, steps); if (!s.has) continue; for (const q of [run.base!, ...steps]) { const v = q.v[r.key]; if (Number.isFinite(v)) assert.ok(v >= s.lo && v <= s.hi, `${r.key} ${v}`); const m = q.lines.find((z) => r.lines.includes(z.key))!; if (r.key === 'peak' || !Number.isFinite(m.need)) continue; const beyond = m.need > s.hi ? 'above' : m.need < s.lo ? 'below' : ''; assert.equal(s.beyond.some((w) => w.endsWith(`, ${beyond} this scale`)), beyond !== '', `${r.key} ${m.need}`); if (beyond) out++; } }
  assert.ok(out > 0, 'some lie beyond'); const p = scaleOf(run, rs.find((r) => r.key === 'peak')!, steps); assert.deepEqual(p.beyond.map((w) => w.replace(/[\d.]+(?: to [\d.]+)?/, 'n')), ['≤ n, above this scale', '≥ n, below this scale']);
  assert.deepEqual(scaleOf(run, { ...rs[0], key: 'points' }, steps), { lo: 0, hi: 1, has: false, beyond: [] });
});

test('the name of a limit stands on its own line or has a leader to it, and no other limit runs through it', () => {
  const room = (x: number, y: number) => x - 60 > 0 && x + 60 < 700 && y - 9 > 0 && y + 9 < 600, up = (x: number, lean = 0) => Array.from({ length: 13 }, (_, i) => [x + lean * i * 50, 600 - i * 50]), inBox = (l: number[][], t: { x: number; y: number }) => { for (let i = 1; i < l.length; i++) for (let k = 0; k <= 50; k++) { const x = l[i - 1][0] + (k / 50) * (l[i][0] - l[i - 1][0]), y = l[i - 1][1] + (k / 50) * (l[i][1] - l[i - 1][1]); if (Math.abs(x - t.x) < 60 && Math.abs(y - t.y) < 9) return true; } return false; };
  assert.deepEqual(placeTag(up(300), [], 120, 18, room), { x: 300, y: 300, foot: null }); assert.deepEqual(placeTag(up(300), [up(500)], 120, 18, room), { x: 300, y: 300, foot: null });
  for (const [own, others] of [[up(300), [up(330)]], [up(330), [up(300)]], [up(300), [up(300)]], [up(300), [up(280), up(320), up(420)]], [up(200, 0.4), [up(230, 0.4)]], [up(30), [up(60)]]]) { const t = placeTag(own, others, 120, 18, room)!; assert.ok(t.foot, 'a leader'); assert.ok(own.some((_, i) => i > 0 && Math.abs(Math.hypot(own[i][0] - own[i - 1][0], own[i][1] - own[i - 1][1]) - Math.hypot(t.foot![0] - own[i][0], t.foot![1] - own[i][1]) - Math.hypot(t.foot![0] - own[i - 1][0], t.foot![1] - own[i - 1][1])) < 1e-6), 'it ends on its own line'); assert.ok(room(t.x, t.y)); for (const l of [own, ...others]) assert.equal(inBox(l, t), false); }
  assert.equal(placeTag(up(300), [], 120, 18, () => false), null);
});

test('every result has a name of its own that says on which day it is read, and what is varied is not named by one value', () => {
  const o: Order = { ...CONTRACT, extra: [{ key: 'thrust', limit: 40 }, { key: 'skin', limit: 90 }, { key: 'boost', limit: 1.5 }, { key: 'wear', limit: 9 }] }, lines = linesOf(o, DRAFT), a = ask(DRAFT, false, {}, o), rs = resultsFor(a, lines), names = rs.map(fullName); assert.equal(new Set(names).size, names.length); assert.equal(new Set(rs.map((r) => `${r.group} ${shortName(r)}`)).size, rs.length);
  for (const [key, name] of [['thrust', 'Peak thrust at 20 °C'], ['c.thrust', 'Peak thrust on the hottest day'], ['total', 'Impulse at 20 °C'], ['c.impulse', 'Total impulse on its worst day'], ['c.nozzle', 'Exit ÷ outside pressure on the coldest day'], ['mass', 'Mass']]) assert.equal(fullName(rs.find((r) => r.key === key)!), name); assert.equal(shortName(rs.find((r) => r.key === 'c.thrust')!), 'Peak thrust on the hottest day');
  const day = resultsFor(a, lines, {}, ['tempC']), lot = resultsFor(a, lines, {}, ['throatD', 'qty']); assert.ok(!day.some((r) => r.group.includes('20 °C') || (!r.key.startsWith('c.') && fullName(r).includes('20 °C')))); assert.ok(day.some((r) => r.group === `Batch of ${a.terms.qty}`)); assert.ok(!lot.some((r) => r.group === `Batch of ${a.terms.qty}`)); assert.ok(lot.some((r) => r.group === 'Firing at 20 °C')); assert.deepEqual(headsOf([], 12), { fire: 'Firing at 20 °C', batch: 'Batch of 12' }); assert.deepEqual(day.map((r) => [r.key, r.lines]), rs.map((r) => [r.key, r.lines]));
  assert.equal(noneHas(rs.find((r) => r.key === 'points')!, 'motor of this map'), 'No motor of this map meets every line, so none has points on paper.'); assert.equal(noneHas(rs.find((r) => r.key === 'c.port')!, 'step'), 'No step has a number for port ÷ throat area at ignition.');
});

test('the scale of a small chart has two numbers at least, with room for each', () => {
  for (const k of [0, 1, 2, 3]) for (const mid of [0.02, 0.7, 1.95, 8.52, 47.3, 80.1, 199.9, 1799, 17063, 217770]) for (const n of [2, 3, 5, 8]) for (const share of [0.04, 0.07, 0.3, 1.4]) for (const off of [0, 0.13, 0.41, 0.77]) {
    const span = Math.max(share * mid, 4 * 10 ** -k), all = 1.16 * span, lo = mid - (0.2 + 0.6 * off) * all, a = lo + (2 / 48) * all, b = lo + (42 / 48) * all, t = ticksUp(a, b, n, k === 0); assert.ok(t.v.length >= 2, `${a} to ${b}, ${n}: ${t.v}`); assert.ok(t.v.length <= Math.max(n + 1, 5), `${a} to ${b}, ${n}: ${t.v}`); for (const v of t.v) { assert.ok(v >= a - 1e-6 * span && v <= b + 1e-6 * span); if (k === 0) assert.ok(Number.isInteger(v)); }
  }
});

test('a step that cannot be built meets no line and misses none, and draws no edge', () => {
  assert.deepEqual(failsOf([0, 1, 2, 3], [null, 1, -1, -1]), [[1.5, 3]]); assert.deepEqual(failsOf([0, 1, 2], [-1, null, -1]), [[0, 0], [2, 2]]); assert.deepEqual(failsOf([0, 1, 2], [null, null, 1]), []); assert.deepEqual(failsAt([1, 2, 3], [null, -1, 1], true), [[1.5, 2.5]]);
  assert.deepEqual(gapsOf([0, 1, 2, 3, 4], [null, null, 1, -1, null]), [[0, 2], [3, 4]]); assert.deepEqual(gapsOf([0, 1, 2], [undefined, null, undefined]), [[1, 1]]); assert.deepEqual(gapsOf([1, 2, 3], [1, null, 1], true), [[1.5, 2.5]]); assert.deepEqual(gapsOf([1, 2], [1, -1]), []);
  const d = beginAs(SANDBOX, 'bell'), k = knob(d, 'exitD'), a = ask(d, true, { x: { key: 'exitD', values: [k.min, k.min + 20, k.min + 50, 170] } }), steps = a.x!.values.map((_, i) => checkAt(a, { i, j: 0 })); assert.equal(steps[0].d, null); assert.ok(steps[1].d && steps[0].no);
  for (const key of [undefined, ...steps[1].lines.map((l) => l.key)]) { const m = marginsOf(steps, key); assert.equal(m[0], null); assert.ok(failsOf(a.x!.values, m).every(([from]) => from >= a.x!.values[1]), `${key}`); assert.deepEqual(gapsOf(a.x!.values, m), [[a.x!.values[0], a.x!.values[1]]]); }
  assert.equal(goneOf(k, a.x!.values, steps), `${k.min} mm`); const said = sayOne(k, a.x!.values, steps); assert.ok(said.endsWith(` ${k.min} mm cannot be built.`), said); assert.match(sayTwo(steps), /^\d of 3 motors meet every line\. 1 more cannot be built\.$|^None of 3 motors .* 1 more cannot be built\.$/);
});

test('the heads of a saved table have their unit without a gap, and say the day', () => {
  const k = knobsOf(OPENING, true, { temp: true }), a = ask(OPENING, true, { x: { key: 'tempC', values: [-40, 60] } }), lines = usualCheck(OPENING).checks, t = tableOf(a, k, resultsFor(a, lines, {}, ['tempC']), Object.fromEntries(lines.map((l) => [l.key, l.label])), checkAt(a, BASE), [0, 1].map((i) => checkAt(a, { i, j: 0 }))), src: Source = { d: OPENING, motor: '', company: '', whose: 'Sandbox', which: 'As drawn', day: '2026-12-01', site: 'https://example.org/', tempC: 20, outside: 0.101325 } as Source, head = studyFile(src, 'Temperature', t).split('\n').find((l) => !l.startsWith('#'))!;
  assert.doesNotMatch(head, /\( |°/); assert.match(head, /^Temperature of the motor \(deg C\),peak pressure at each temperature \(MPa\),/); assert.match(head, /case behind insulation on the hottest day \(deg C\)/);
});
