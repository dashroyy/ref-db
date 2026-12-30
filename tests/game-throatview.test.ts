// What the player sees of the throat's wear: the rows of the full results, the wall of the cutaway, and the throat that the stand deduces from thrust ÷ pressure.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SANDBOX, burnBackOf, choose } from '../src/lib/game/contract.ts';
import { drawnTimes, linerOf, marginsOf, throatOf, wallNow, whereOf } from '../src/lib/game/liner.ts';
import { fire, type MotorDesign } from '../src/lib/game/motor.ts';
import { onTheStand } from '../src/lib/game/record.ts';
import { resultsOf } from '../src/lib/game/results.ts';
import { lookFor } from '../src/lib/game/asking.ts';
import { glossary } from '../src/lib/game/glossary.ts';
import { throatByTrace } from '../src/lib/game/throatread.ts';
import { SHAPES, shotOf } from '../src/lib/game/works.ts';

const at = (d: MotorDesign, wear = 1) => { const bb = burnBackOf(d), f = fire(d, { tempC: 20, holds: true, wear }, bb); return { d, bb, f }; }, near = (a: number, b: number, tol: number, m = '') => assert.ok(Math.abs(a - b) <= tol, `${m} ${a} vs ${b}`);
const KEYS = ['opens', 'wear-rate', 'throat-hot', 'deepest', 'liner', 'opening', 'isp-throat'], S = at(SANDBOX), W = at(choose(SANDBOX, 'insert', 'tungsten')), M = at(choose(SANDBOX, 'insert', 'moulded'));

test('the rows on the wear say what the story of the throat says, each with a reason and a page', () => {
  for (const { d, bb, f } of [S, W, M]) {
    const rows = resultsOf({ d, f, bb, tempC: 20, dry: 18 }), q = throatOf(d, f)!, l = linerOf(d, f)!, row = (k: string) => rows.find((r) => r.key === k); for (const k of ['wear', ...KEYS]) { const r = row(k); if (!r) { assert.ok(k === 'wear-rate' || k === 'opens', `${d.insert}: no row ${k}`); continue; } assert.ok(r.say.length > 20 && r.page.startsWith('motor/') && r.how.length > 0, k); assert.doesNotMatch(r.value + r.say + r.how.join(), /NaN|undefined|Infinity/, `${d.insert} ${k}`); }
    assert.ok(row('deepest')!.value.startsWith(`${l.lost[l.deepest].toFixed(2)} mm`), row('deepest')!.value); near(+row('throat-hot')!.value.replace(/[^\d]/g, ''), q.hot, 6); if (q.starts >= 0) near(parseFloat(row('opens')!.value), q.starts, 0.06);
    if (row('wear-rate')) near(parseFloat(row('wear-rate')!.value), q.rate, 0.0006); near(parseFloat(row('liner')!.value), Math.min(...marginsOf(l).map((m) => m.margin)), 0.6);
  }
  const [m, s, w] = [M, S, W].map((q) => throatOf(q.d, q.f)!.after); assert.ok(m > s && s > w, 'moulded wears more than graphite, and tungsten least');
});

test('a throat that is held as it was drawn has no rows on its wear, and loses no specific impulse to it', () => {
  const { d, bb, f } = at(SANDBOX, 0), rows = resultsOf({ d, f, bb, tempC: 20, dry: 18, cond: { tempC: 20, wear: 0 } }); assert.equal(throatOf(d, f), null); for (const k of ['opens', 'wear-rate', 'throat-hot', 'isp-throat']) assert.ok(!rows.some((r) => r.key === k), k);
});

test('the wall of the cutaway: nothing at ignition, the loss of the model at the end, and a deposit counts the other way', () => {
  for (const { d, f } of [S, W]) {
    const l = linerOf(d, f)!, q = throatOf(d, f)!, end = l.times[l.times.length - 1], wall = wallNow(l, end), first = wallNow(l, 0), i = l.worst.i, throat = l.spots[l.throat].x; for (const s of l.spots) assert.ok(Math.abs(first(s.x)) < 1e-9, `${s.x}`);
    near(wall(l.spots[i].x), l.lost[i] - l.dep[i], 1e-6, 'the worst place'); near(2 * wall(throat), q.after - q.before, 0.02, 'the throat opens by twice the loss of radius'); for (let t = 0.2, was = 0; t < end; t += 0.2) { const v = wallNow(l, t)(l.spots[i].x); assert.ok(v >= was - 0.02, `${t}: the wall does not grow back`); was = v; }
    const k = drawnTimes(l); assert.ok(Number.isInteger(k) && k >= 1 && k <= 100, String(k)); l.spots.forEach((s, j) => assert.ok(k === 1 || k * l.lost[j] <= 0.55 * s.t + k * l.dep[j], `${j}: drawn ${k} times as large the loss stays inside its part`)); assert.match(whereOf(l, i, q.before), /entrance|insert|cone|throat/);
  }
  const l = linerOf(W.d, W.f)!, v = wallNow(l, l.times[l.times.length - 1])(l.spots[l.throat].x); assert.ok(v < 0, `particles froze on the tungsten: ${v}`);
});

test('the throat from thrust ÷ pressure: exact on an exact record, and with gauges within the ± that is given', () => {
  for (const { d, bb, f } of [S, W, M]) {
    const real = (t: number) => { const a = f.frames; let i = 0; while (i < a.length - 2 && a[i + 1].t < t) i++; return a[i].throat + ((a[i + 1].throat - a[i].throat) * (t - a[i].t)) / (a[i + 1].t - a[i].t); }; let out = 0, of = 0;
    for (const seed of [undefined, 1, 2, 3, 4, 5]) {
      const s = onTheStand(d, f, bb, { seed }), q = throatByTrace(d, f, s.record)!; assert.ok(q && q.t.length > 20 && q.t.length === q.v.length, `${d.insert} ${seed}`); const grew = real(q.t[q.t.length - 1]) - real(q.t[0]);
      if (seed === undefined) { q.v.forEach((v, i) => near(v, real(q.t[i]), 0.03 + (0.05 * Math.abs(throatOf(d, f)!.after - d.throatD)) / f.action, `${d.insert} ${q.t[i]}`) /* a point is a mean over 0.1 s */); assert.equal(q.u, 0); near(q.grown.v, grew, 0.03 + 0.12 * Math.abs(grew)); /* from the mean of the first tenth to that of the last: about nine tenths of the whole */ } else { of++; if (Math.abs(q.start.v - real(q.t[Math.round(q.t.length / 20)])) > q.u) out++; /* the mean of the first tenth */ assert.ok(q.u > 0.1 && q.u < 0.6 && q.grown.u < 0.3 * q.u + 0.05 + 0.02 * Math.abs(grew), 'the growth is known far better than the size'); }
    }
    assert.ok(out <= 1, `${d.insert}: ${out} of ${of} outside two standard deviations`);
  }
});

test('the words beside the numbers: when the wear counts as begun, where carbon changes over, and the layer in the picture of the word', () => {
  // the first hundredth of a millimetre, and not a moment at which the rate was touched
  const q = throatOf(S.d, S.f)!, L = q.log, i = L.t.findIndex((t) => t >= q.starts), how = (k: string) => resultsOf({ d: S.d, f: S.f, bb: S.bb, tempC: 20, dry: 18 }).find((r) => r.key === k)!.how.join(' '); assert.ok(L.lost[i] >= 0.01 && L.lost[i - 1] < 0.012, `${L.lost[i - 1]} and ${L.lost[i]} mm`); assert.match(how('opens'), /0\.01 mm of the wall is gone/); assert.match(how('wear-rate'), /In this model bulk graphite/); assert.match(resultsOf({ d: S.d, f: S.f, bb: S.bb, tempC: 20, dry: 18 }).find((r) => r.key === 'wear')!.how.join(' '), /factor of 2 to 3/);
  // an exhaust with next to no particles leaves no layer to speak of, so nothing is said to cover a metal behind it
  const clean = at(choose({ ...SANDBOX, propellant: 'k' } as MotorDesign, 'insert', 'tungsten')), say = (m: typeof clean) => resultsOf({ d: m.d, f: m.f, bb: m.bb, tempC: 20, dry: 18 }).find((r) => r.key === 'wear-rate')?.say ?? ''; assert.doesNotMatch(say(clean), /frozen|deposit/); assert.ok(throatOf(clean.d, clean.f)!.most < 0.005);
  // Guide's picture of the frozen layer says that this small throat keeps it
  const end = throatOf(SHAPES.end, shotOf(SHAPES.end))!; assert.ok(end.most > 0.15 && end.dep > 0.6 * end.most, `${end.dep} of ${end.most} mm is left`); assert.ok(end.after - end.least < 0.4 * (end.before - end.least), 'and the throat stays narrower than it was made');
});

test('Guide knows the words of the wear: each is found first by its own name and by a question, and is short', () => {
  const first = (t: string) => lookFor(t).words[0]?.name; for (const [ask, name] of [['erosion', 'Wear of the throat (erosion)'], ['what is erosion?', 'Wear of the throat (erosion)'], ['throat wear', 'Throat wear'], ['deposit', 'Frozen layer (deposit)'], ['why does the throat get narrower?', 'Frozen layer (deposit)'], ['regime', 'Pace of the wear (regime)'], ['recession', 'Loss of the wall (recession)'], ['erosive burning', 'Erosive burning']]) assert.equal(first(ask), name, ask);
  for (const n of ['Wear of the throat (erosion)', 'Frozen layer (deposit)', 'Pace of the wear (regime)', 'Loss of the wall (recession)', 'Throat wear']) { const w = glossary().find((q) => q.name === n)!; assert.ok(w.say.length < 260 && w.pic === ({ 'Frozen layer (deposit)': 'own:layer', 'Pace of the wear (regime)': 'own:pace' }[n] ?? 'fig:wear'), `${n}: ${w.say.length} ${w.pic}`); }
});
