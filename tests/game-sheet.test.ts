// The data sheet of the motor game: is the drawing true to scale, does it stay on its paper, do the numbers belong to the motor, and does the sheet keep the secrets of a contract?
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTRACT, SANDBOX, batch, burnBackOf, linesOf, review, setField } from '../src/lib/game/contract.ts';
import { ITEMS, SCALES, acrossOf, drawingOf, hatch, keep, scaleFor } from '../src/lib/game/drawing.ts';
import { lotReport } from '../src/lib/game/lot.ts';
import { grainOd, type MotorDesign } from '../src/lib/game/motor.ts';
import { CHOICES, randomMotor } from '../src/lib/game/options.ts';
import { makeOrder } from '../src/lib/game/orders.ts';
import { overall, type Pt } from '../src/lib/game/outline.ts';
import { aboutOf, chargeWords, sheetOf } from '../src/lib/game/sheet.ts';
import { axisOf } from '../src/game/trace.ts';

const near = (a: number, b: number, tol: number, m = '') => assert.ok(Math.abs(a - b) <= tol, `${m}: ${a}, not ${b}`), clean = (v: unknown, m = '') => assert.doesNotMatch(JSON.stringify(v), /NaN|undefined|Infinity/, m);
const set = (d: MotorDesign, k: string, v: string) => CHOICES.find((c) => c.key === k)!.set(d, v), size = (d: MotorDesign, k: Parameters<typeof setField>[1], v: number) => setField(d, k, v, true, true);
const MOTORS: Record<string, MotorDesign> = {
  sandbox: SANDBOX, long: size(size(set(set(SANDBOX, 'joint', 'pins'), 'caseMat', 'aluminium'), 'caseOd', 400), 'grainLength', 4000), short: size(size(SANDBOX, 'caseOd', 80), 'grainLength', 64), six: set(size(SANDBOX, 'segments', 1), 'nozzles', '6'),
  thread: set(set(SANDBOX, 'joint', 'thread'), 'port', 'slots'), rear: set(set(SANDBOX, 'port', 'circular'), 'rear', 'slots'), tube: set(SANDBOX, 'seat', 'tube'), inside: set(SANDBOX, 'seat', 'inside'), end: set(SANDBOX, 'port', 'end'), wound: set(SANDBOX, 'caseMat', 'cfrp'),
};
/** The straight lines of a drawing between two points, and every point in it. */
const read = (svg: string) => { const paths = [...svg.matchAll(/ d="([^"]*)"/g)].flatMap((m) => m[1].split(/(?=M)/)).map((s) => [...s.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((q): Pt => [+q[1], +q[2]])); return { points: paths.flat(), bars: paths.filter((p) => p.length === 2) }; };
/** Is there a line of this length, lying (0) or standing (1)? */
const has = (bars: Pt[][], i: 0 | 1, long: number) => bars.some(([a, b]) => Math.abs(a[1 - i] - b[1 - i]) < 1e-9 && Math.abs(Math.abs(a[i] - b[i]) - long) < 0.021);

test('the section stays on its paper, at a scale from the list, whatever the motor', () => {
  let s = 11; const dice = () => ((s = (s * 48271) % 2147483647) / 2147483647), all = [...Object.entries(MOTORS), ...Array.from({ length: 25 }, (_, i): [string, MotorDesign] => [`random ${i}`, randomMotor(dice)])];
  for (const [name, d] of all) {
    const q = drawingOf(d), { points } = read(q.svg), xs = points.map((p) => p[0]), ys = points.map((p) => p[1]); clean(q.svg, name); assert.ok(SCALES.includes(q.scale), `${name}: 1:${q.scale}`); assert.ok(q.h <= 80 && q.w === 180, `${name}: ${q.h} mm high`);
    assert.ok(Math.min(...xs) >= 0 && Math.max(...xs) <= 180, `${name}: from ${Math.min(...xs)} to ${Math.max(...xs)} mm across`); assert.ok(Math.min(...ys) >= 0 && Math.max(...ys) <= q.h, `${name}: from ${Math.min(...ys)} to ${Math.max(...ys)} of ${q.h} mm down`);
    for (const c of q.cuts) { const a = acrossOf(d, c.x, q.scale), p = read(a.svg).points.flat(); clean(a, name); assert.ok(Math.min(...p) >= 0 && Math.max(...p) <= a.size, `${name}: the cut ${c.name}–${c.name}`); assert.ok(c.x > 0 && c.x < d.grainLength, `${name}: the cut is in the charge`); }
  }
});

test('the drawing is true to scale, and its break takes only propellant away', () => {
  for (const [name, d] of Object.entries(MOTORS)) {
    const q = drawingOf(d), { bars } = read(q.svg), all = overall(d), gap = q.gone ? 3 : 0;
    assert.ok(has(bars, 0, (d.grainLength - q.gone) / q.scale + gap), `${name}: the length of the charge`); assert.ok(has(bars, 0, (all.length - q.gone) / q.scale + gap), `${name}: the overall length`); assert.ok(has(bars, 1, d.caseOd / q.scale), `${name}: the case across`);
    if (q.gone) assert.ok(q.gone > 0 && d.grainLength - q.gone > 2 * 13 * q.scale, `${name}: ${q.gone} mm of ${d.grainLength} left out`); assert.ok(d.caseOd / q.scale >= 27 || q.scale === 50 || q.gone > 0, `${name}: the case is ${d.caseOd / q.scale} mm of paper`);
    const text = [...q.svg.matchAll(/>([^<>]+)<\/text>/g)].map((m) => m[1]); for (const want of [String(+d.grainLength.toFixed(1)), String(Math.round(all.length)), `Ø ${+d.caseOd.toFixed(1)}`]) assert.ok(text.includes(want), `${name}: ${want} is not among ${text.join(' ')}`);
  }
  assert.deepEqual(scaleFor(100, 50, 60, 150, 50), { scale: 1, gone: 0 }); assert.equal(scaleFor(100, 51, 60, 150, 50).scale, 2, 'a millimetre too high'); const s = scaleFor(5000, 400, 4000, 150, 50); assert.equal(s.scale, 10); near(s.gone, 5000 - 147 * 10, 1e-9, 'what is left out makes the rest fit');
});

test('hatching lies inside its outline, a hole stays empty, and a cut leaves the right side', () => {
  const box = (a: number, b: number): Pt[] => [[a, a], [b, a], [b, b], [a, b]], lines = hatch([box(0, 10), box(3, 7)], 45, 1); assert.ok(lines.length > 15);
  for (const [a, b] of lines) { near(b[1] - a[1], b[0] - a[0], 1e-9, '45°'); const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; assert.ok(m.every((v) => v > -1e-9 && v < 10 + 1e-9) && !m.every((v) => v > 3 && v < 7), `${m}`); }
  assert.deepEqual(keep(box(0, 10), 0, 4, 1).map((p) => p[0]).sort((a, b) => a - b), [4, 4, 10, 10]); assert.equal(keep(box(0, 10), 1, 12, 1).length, 0);
});

test('the parts on the sheet are those on the drawing, and their masses add up', () => {
  for (const [name, d] of Object.entries(MOTORS)) {
    const s = sheetOf({ d, bb: burnBackOf(d), order: CONTRACT, sandbox: true, review: null, called: false }); clean({ ...s, runs: [], batch: null }, name);
    assert.deepEqual(s.items.map((q) => q.no), drawingOf(d).items, name); for (const q of s.items) assert.equal(q.no, ITEMS[q.key]);
    near(s.items.reduce((a, q) => a + q.kg, 0), s.mass.total, 1e-9 * s.mass.total, `${name}: kg`); near(s.items.reduce((a, q) => a + q.share, 0), 1, 1e-9, `${name}: shares`); assert.ok(s.sizes.length <= 14 && s.items.length <= 9 && s.notes.length + s.left.length <= 6, `${name}: more rows than the page was laid out for`);
    assert.deepEqual(s.runs.map((r) => r.tempC), [-40, 20, 60]); for (const r of s.table) assert.equal(r.v.length, 3);
  }
  const mite = sheetOf({ d: MOTORS.short, bb: burnBackOf(MOTORS.short), order: CONTRACT, sandbox: true, review: null, called: false }); for (const r of mite.table) assert.ok(r.v[1].replace(/\D/g, '').replace(/^0+/, '').length >= 3, `${r.label}: ${r.v[1]} has too few figures for a small motor`);
});

test('a contract keeps its secrets on paper too', () => {
  const o = makeOrder(3, 1), d = o.rival.design, bb = burnBackOf(d), r = review(d, bb, o), of = (more: object) => sheetOf({ d, bb, order: o, sandbox: false, review: null, called: false, ...more });
  const shut = of({}); assert.deepEqual(shut.runs.map((q) => q.tempC), [20], 'no firing at the ends of the range before the call'); assert.equal(shut.status, 'Not checked'); assert.equal(shut.strength.length, 0); assert.ok(shut.lines.length === linesOf(o, d).length && shut.lines.every((l) => l.value === '–' && l.pass === null));
  assert.ok(shut.said.some((t) => t.includes('held back')) && shut.notes.some((t) => t.includes('not been checked')), 'and it says so'); const words = JSON.stringify({ ...shut, runs: [], mass: 0, left: [] }); for (const c of r.checks) if (/\d{3}/.test(c.value) && c.key !== 'length') assert.ok(!words.includes(c.value), `${c.label} ${c.value} is on the sheet`);
  assert.ok(!shut.charge.some((q) => /Port|area/.test(q.label)), 'two lines of the order stand among the facts of the charge');
  const checked = of({ review: r }); assert.deepEqual(checked.runs.map((q) => q.tempC), [20], 'the check does not open the firings'); assert.deepEqual(checked.lines.map((l) => [l.key, l.value, l.pass]), linesOf(o, d).map((l) => { const c = r.checks.find((q) => q.key === l.key)!; return [l.key, c.value, c.pass]; }));
  assert.equal(checked.status, 'Meets every line'); assert.deepEqual(of({ review: r, called: true }).runs.map((q) => q.tempC), [o.tCold, 20, o.tHot]); assert.equal(of({ called: true }).lines[0].value, '–', 'and the call does not open the margins'); assert.deepEqual(of({ called: true }).runs.map((q) => q.tempC), [20], 'nor the firings of a design that nobody has checked'); assert.ok(of({ called: true }).said.some((t) => t.includes('until the design has been checked')));
  const cell = (label: string, i: number) => +of({ review: r, called: true }).table.find((q) => q.label === label)!.v[i], line = (key: string) => r.checks.find((c) => c.key === key)!; near(Math.min(...[0, 1, 2].map((i) => cell('Total impulse', i))), parseFloat(line('impulse').value), 0.051, 'the impulse of the table and of the order, kN·s');
  const thin = { ...d, wall: d.wall * 0.8 }, b2 = burnBackOf(thin), bad = sheetOf({ d: thin, bb: b2, order: o, sandbox: false, review: review(thin, b2, o), called: true }); assert.match(bad.status, /^\d of \d+ lines? not met$/); assert.ok(bad.lines.some((l) => l.pass === false));
});

test('the batch on the sheet is the batch that was fired', () => {
  const shots = batch(SANDBOX, 5), s = sheetOf({ d: SANDBOX, bb: burnBackOf(SANDBOX), order: CONTRACT, sandbox: false, review: null, called: true, shots }), r = lotReport(shots, CONTRACT), T = shots.filter((q) => q.result).map((q) => q.tempC);
  assert.ok(s.batch!.said.startsWith(`${shots.length} motors made, `) && s.batch!.said.includes(`${r.fired} fired once each`), s.batch!.said); assert.ok(s.batch!.shown.includes(`at least ${Math.floor(100 * r.shown + 0.02)}%`)); assert.deepEqual([s.batch!.from, s.batch!.to], [Math.min(...T), Math.max(...T)]);
  assert.equal(sheetOf({ d: SANDBOX, bb: burnBackOf(SANDBOX), order: CONTRACT, sandbox: false, review: null, called: true, shots: shots.map((q) => ({ ...q, result: null })) }).batch, null, 'a batch that never left the shop shows nothing');
});

test('the sheet says what the motor is, in words that fit it', () => {
  assert.equal(chargeWords(MOTORS.end), 'End burner'); assert.match(chargeWords(MOTORS.rear), /^Round bore, \d+ slots at the nozzle end/); assert.match(aboutOf(MOTORS.six), /six nozzles\.$/); assert.match(aboutOf(MOTORS.tube), /one nozzle behind a blast tube\.$/); assert.match(aboutOf(MOTORS.inside), /reaches into the case\.$/); assert.match(aboutOf(MOTORS.thread), /threaded closure/); assert.match(aboutOf(MOTORS.long), /^Solid rocket motor of 400 mm\. .* aluminium 7075-T6, with a pinned closure/);
  const thin = { ...SANDBOX, wall: 0.5 }, s = sheetOf({ d: thin, bb: burnBackOf(thin), order: CONTRACT, sandbox: true, review: null, called: true }); assert.ok(s.runs.some((r) => r.f.burst)); assert.ok(s.said.some((t) => /^The motor bursts at −40 °C \(after [\d.]+ s, at [\d.]+ MPa\), at \+20 °C \([^)]*\) and at \+60 °C /.test(t)), `a burst is said in words: ${s.said}`); assert.ok(s.table.some((r) => r.v.includes('burst'))); assert.ok(grainOd(thin) > 0);
});

test('an axis always ends, also for a motor that bursts at ignition', () => {
  // the sheet of a motor that burst at every temperature before its first frame had passed kept the page busy for ever
  assert.deepEqual(axisOf(0, 0), [0, 1]); assert.deepEqual(axisOf(2, 2), [2, 3]); assert.deepEqual(axisOf(0, NaN), [0, 1]); for (const top of [1e-6, 0.03, 0.9, 7.94, 8, 8.01, 63, 4100]) { const [a, b] = axisOf(0, top); assert.equal(a, 0); assert.ok(b >= top && b <= 1.4 * top, `${b} for ${top}`); }
  const d = size(MOTORS.long, 'throatD', 128), bb = burnBackOf(d), s = sheetOf({ d, bb, order: CONTRACT, sandbox: true, review: review(d, bb, CONTRACT), called: true }); assert.ok(s.runs.every((r) => r.f.burst && r.f.burst.t < 0.01), 'this one does'); clean(s, 'burst at ignition'); assert.match(s.said.join(' '), /The motor bursts at −40 °C \(after 0\.00 s, at [\d.]+ MPa\), at \+20 °C .* and at \+60 °C/);
});
