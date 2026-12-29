// The files that a player can save: does the trace go back through the calculator of the site, is every number of the page in the table, and can a name do any harm in a spreadsheet?
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTrace, reduceFiring } from '../src/lib/firing.ts';
import { apart } from '../src/lib/game/apart.ts';
import { CONTRACT, SANDBOX, burnBackOf, nameIt, review, setField, setPort } from '../src/lib/game/contract.ts';
import { COLUMNS, calculatorFor, designOf, fileName, linesFor, numbersIn, resultFile, safe, traceFile, warmFile, type Shown, type Source } from '../src/lib/game/files.ts';
import { readLink } from '../src/lib/game/link.ts';
import { planOf, termsOf } from '../src/lib/game/making.ts';
import { massOf } from '../src/lib/game/mass.ts';
import { P_AMB, fire, type FiringConditions, type MotorDesign } from '../src/lib/game/motor.ts';
import { choiceOf, randomMotor } from '../src/lib/game/options.ts';
import { GENERATOR } from '../src/lib/game/orders.ts';
import { RIG, onTheStand, reportRows } from '../src/lib/game/record.ts';
import { resultsOf, shownRows } from '../src/lib/game/results.ts';
import { stepAt } from '../src/lib/game/sweep.ts';
import { withSure } from '../src/lib/game/sure.ts';

const near = (a: number, b: number, rel: number, m = '') => assert.ok(Math.abs(a - b) <= rel * Math.abs(b), `${m}: ${a}, not ${b}`), dice = (s: number) => () => ((s = (s * 48271) % 2147483647) / 2147483647);
const src = (d: MotorDesign, more: Partial<Source> = {}): Source => ({ d, motor: d.name ?? '', company: '', whose: 'Sandbox', which: 'As built in the sandbox', day: '2026-12-24', site: 'https://example.org/', tempC: 20, outside: P_AMB, told: true, ...more });
/** One motor with everything that a file is made from. */
function fired(d: MotorDesign, c: FiringConditions = { tempC: 20 }, seed = 3) {
  const bb = burnBackOf(d), f = fire(d, c, bb), outside = c.outside ?? P_AMB, got = onTheStand(d, f, bb, { seed, outside }), plan = onTheStand(d, fire(d, { ...c, holds: true, cracks: undefined, weldFlaw: undefined }, bb), bb, { outside }), t = termsOf(12);
  const n = { d, f, bb, tempC: c.tempC, dry: massOf(d).dry, cond: c, order: CONTRACT, made: { p: planOf(d, bb, t), t }, report: plan.report }, rows = (): Shown[] => [...withSure(resultsOf(n).filter((r) => !['Test report', 'The stand and the chamber'].includes(r.group)), n), ...reportRows(plan.report, got.report)]; return { d, bb, f, c, got, plan, rows, s: src(d, { tempC: c.tempC, outside, cond: c }) };
}
/** Read a file as a spreadsheet does (RFC 4180), with the separator of its country. */
function read(text: string, sep = ','): string[][] {
  const out: string[][] = [[]]; let cell = '', q = false; for (let i = 0; i < text.length; i++) { const c = text[i]; if (q) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += c; i++; } else q = false; } else if (c === '"' && !cell) q = true; else if (c === sep) { out[out.length - 1].push(cell); cell = ''; } else if (c === '\n') { out[out.length - 1].push(cell.replace(/\r$/, '')); cell = ''; out.push([]); } else cell += c; }
  assert.equal(q, false, 'every quote is closed'); out.pop(); return out;
}
const tiny: MotorDesign = { ...setPort(setField(SANDBOX, 'caseOd', 80, true), 'end'), throatD: 4, exitD: 10, grainLength: 60 }, bell = choiceOf('contour').set(SANDBOX, 'bell'), six = choiceOf('nozzles').set(SANDBOX, '6');

test('the trace with its lines of text goes back through the calculator of the site', () => {
  for (const [name, c, d] of [['plain', { tempC: 44 }, SANDBOX], ['tiny', { tempC: 20 }, tiny], ['bell', { tempC: 20 }, bell], ['six', { tempC: -40 }, six], ['high up', { tempC: 20, outside: 0.02 }, SANDBOX]] as [string, FiringConditions, MotorDesign][]) {
    const m = fired(d, c), text = traceFile(m.s, m.got.record, m.got.report), { trace, ok, skipped } = parseTrace(text), lines = text.split('\n'), head = lines.filter((l) => l.startsWith('#')), r = m.got.record; assert.ok(ok, name); assert.equal(trace.t.length, r.t.length); assert.equal(skipped, head.length + 1); assert.equal(lines[head.length], 'time (s),pressure (MPa),thrust (kN)', 'the columns come last');
    trace.t.forEach((t, i) => { if (Math.abs(t - r.t[i]) > 1e-9 || Math.abs(trace.p[i] - r.p[i]) > RIG.noise * r.range.p / 20 + 1e-9 || Math.abs(trace.F[i] - r.F[i]) > RIG.noise * r.range.F / 20 + 1e-9) assert.fail(`${name}, line ${i}: the last digit is coarser than a tenth of the noise`); }); assert.doesNotMatch(text, /-0\.0+(,|\n)|NaN|undefined/);
    // the link fills in the rest of the form, so the numbers are those of the report
    const link = calculatorFor(m.s, r, m.got.report), q = Object.fromEntries([...new URL(link).searchParams].map(([k, v]) => [k, +v])); assert.ok(text.includes(link)); const x = reduceFiring(trace, { mp: q.mp, web: q.web, dPre: q.d0, dPost: q.d1, de: q.de, g: q.g, pa: q.pa, thetaDeg: q.th }), a = m.got.report; assert.ok(q.th >= 0 && q.th <= 30, 'the field takes it');
    near(x.impulse / 1000, a.impulse.v, 1e-3, `${name} impulse`); near(x.isp, a.isp.v, 2e-3, `${name} Isp`); near(x.cStar, a.cStar.v, 3e-3, `${name} c*`); near(x.read.actionTime, a.action.v, 1e-3, `${name} action time`); if (Number.isFinite(a.etaF.v)) near(x.etaCf, a.etaF.v, 3e-3, `${name} nozzle efficiency`);
  }
});

test('its lines of text: the design, the conditions, the units and the version, in one cell each', () => {
  const r = dice(7); for (let i = 0; i < 40; i++) { const d = nameIt(i ? randomMotor(r) : SANDBOX, 'Kestrel 7'), m = src(d), rows = designOf(d), names = rows.map((q) => `${q.part} ${q.label}`); assert.equal(new Set(names).size, names.length, `each name once: ${names}`); for (const q of rows) assert.ok(typeof q.v === 'string' ? q.v : Number.isFinite(q.v), `${q.label}: ${q.v}`);
    const text = warmFile(m, []), head = text.split('\n').filter((l) => l.startsWith('#')); for (const l of head) { assert.match(l, /^# [\x20-\x7e]+$/, 'plain ASCII'); assert.doesNotMatch(l, /[,;"]|  | $/, l); } assert.ok(readLink(text.match(/#d=[\w-]+/)![0]), 'the link opens'); }
  const c = { tempC: -40, outside: 0.02, cracks: { count: 3, depth: 12 }, weldFlaw: 0.3, wear: 0.2, erosion: 1.5 }, m = fired(nameIt(SANDBOX, 'Kestrel, mark 2'), c), text = traceFile({ ...m.s, company: 'Tin; "Shed"' }, m.got.record, m.got.report); assert.equal(text[0], '#', 'nothing unseen before the first sign');
  for (const line of [`# Version of the model: ${GENERATOR}`, '# Motor: Kestrel - mark 2', '# Company: Tin - Shed', '# Saved on: 2026-12-24', '# Temperature of the motor: -40 deg C', '# Pressure outside: 0.02 MPa', '# Cracks in the charge: 3', '# Depth of the cracks: 12 mm', '# Depth of the flaw in the case: 0.3 mm', '# Wear of the throat - 1 is the model: 0.2', '# Erosive burning - 1 is the model: 1.5', '# Whole motor | case diameter: 200 mm']) assert.ok(text.includes(`${line}\n`), line);
  assert.deepEqual(readLink(text.match(/#d=[\w-]+/)![0]), nameIt(SANDBOX, 'Kestrel, mark 2'), 'the link brings the same motor back');
  // in a contract the flaws are for the test report to talk about: here they are no conditions that anybody set
  assert.doesNotMatch(traceFile({ ...m.s, told: false }, m.got.record, m.got.report), /Cracks|flaw in/); const lost = fired(SANDBOX, { tempC: 20, weldFlaw: 1.1 }); assert.match(traceFile(lost.s, lost.got.record, lost.got.report), /# The case burst at 0\.\d+ s and \d+\.\d+ MPa\. The record ends there\n/);
});

test('the table: every number of the page, with its digits, and one number on a line', () => {
  const r = dice(5); for (let i = 0; i < 24; i++) {
    const m = fired(i ? randomMotor(r) : SANDBOX, { tempC: [20, 44, -40][i % 3] }, i + 1), rows = m.rows(); for (const row of rows) {
      const lines = linesFor(row, 'https://example.org/'), all = lines.map((l) => l.slice(1, 7).join(' ')).join(' '), shown = row.predicted === undefined ? [row.value] : [row.predicted, row.measured!];
      for (const s of shown) for (const q of numbersIn(s)) for (const v of [q.v, q.u]) if (v) assert.ok(all.replace(/,/g, '').split(/[ %]/).includes(v), `${row.key}, "${s}": ${v} is not in "${all}"`); for (const l of lines) { assert.ok(l[1], row.key); assert.doesNotMatch(`${l[2]}`, /\d±|^–$/); if (l[3]) assert.ok(shown.some((s) => s.includes(l[3]!)), `${row.key}: "${l[3]}" is the unit in "${shown}"`); }
      if (lines.length > 1) for (const l of lines) for (const v of [l[2], l[4], l[5], l[6]]) if (v) assert.match(String(v), /^-?\d+(\.\d+)?$/, `${row.key}: a number and nothing else`);
    }
  }
  const m = fired(SANDBOX, { tempC: 44, cracks: { count: 3, depth: 12 } }), a = apart(m.d, m.bb, m.f, m.c, m.got.report)!, text = resultFile(m.s, m.rows(), a, 'This firing, at +44 °C'), table = read(text.slice(1)); assert.equal(text.charCodeAt(0), 0xfeff, 'Excel needs the mark'); assert.deepEqual(table[0], [...COLUMNS]); for (const l of table) assert.equal(l.length, COLUMNS.length, l.join('|')); assert.doesNotMatch(text, /NaN|undefined|Infinity|;/);
  const find = (group: string, name: string) => table.find((l) => l[0] === group && l[1] === name)!, peak = m.rows().find((q) => q.key === 'r-peak')!; assert.equal(find('Thrust', 'Total impulse')[2], (m.f.impulse / 1e3).toFixed(1)); assert.deepEqual(find('Test report', 'Peak pressure').slice(3, 7), ['MPa', peak.predicted!.split(' ')[0], peak.measured!.split(' ')[0], peak.measured!.split(' ')[2]]); assert.equal(find('Design', 'Case, wall')[2], String(SANDBOX.wall));
  for (const [name, key] of [['Total impulse', 'impulse'], ['Mean thrust', 'thrust'], ['Action time', 'time'], ['Case behind the charge at its hottest', 'bond']]) { const l = table.find((q) => q[1] === name && q[2])!, of = m.rows().find((q) => q.key === key)!; assert.equal(l[6], /± ?([\d.]+)/.exec(of.sure![1].replace('\u00a0', ' '))![1], `the ± of ${name} has a column of its own`); } assert.equal(table.find((q) => q[1] === 'Peak thrust')![6], '', 'a number without a ± has none');
  for (const name of ['Peak pressure', 'Mean thrust', 'Action time', 'Total impulse']) { const col = table.filter((l) => l[0] === 'Predicted against measured' && l[1].startsWith(`${name}, `)); let at = NaN; for (const l of col) { const v = +l[2]; if (l[1].endsWith(': change')) at += v; else { if (at === at) near(at, v, 1e-9, `${name} adds up`); at = v; } } assert.ok(col.length >= 5); }
});

test('what the page hides, the table hides too', () => {
  const m = fired(SANDBOX), rows = m.rows(), hidden = rows.map((r) => (r.margin ? { ...r, value: '–', hidden: true } : r)), text = resultFile({ ...m.s, told: false }, hidden, null, 'Predicted at 20 °C'), table = read(text.slice(1)), kept = rows.filter((r) => r.margin); assert.ok(kept.length > 5);
  for (const r of kept) { const l = table.filter((q) => q[0] === r.group && q[1] === r.label); assert.deepEqual(l.map((q) => q.slice(2)), [['Shown once the design is checked', '', '', '', '', '', '', '']], r.label); for (const s of r.how) assert.ok(!text.includes(s.replace(/"/g, '""')), 'nor how it is worked out'); }
});

test('no name can run as a formula, whatever the spreadsheet cuts at', () => {
  const nasty = ['=1+1', '+1+1', '-2+3', '@SUM(1)', '=cmd|\' /C calc\'!A0', 'a,=1+1', 'a;=1+1;b', '"=1+1"', '",=1+1,"', '\t=1+1', '\r\n=1+1', ' =1+1', '\u200b=1+1', '＝1+1', '＋1', '－1+1', '＠x', '=HYPERLINK("https://example.org","x")'], m = fired(SANDBOX), rows = m.rows();
  for (const s of nasty) for (const text of [resultFile({ ...m.s, motor: s, company: s }, rows, null, 'x').slice(1), traceFile({ ...m.s, motor: s, company: s }, m.got.record, m.got.report).split('\n').slice(0, 60).join('\n') + '\n', warmFile({ ...m.s, motor: s, company: s }, [stepAt(SANDBOX, m.bb, 20)])]) for (const sep of [',', ';', '\t']) for (const line of read(text, sep)) for (const cell of line) assert.ok(/^-?\d+(\.\d+)?$/.test(cell) || !/^[\s\p{C}]*[=+\-@＝＋－＠]/u.test(cell), `${JSON.stringify(s)} with "${sep}" gives the cell ${JSON.stringify(cell.slice(0, 60))}`);
  assert.equal(safe('Kestrel 7'), 'Kestrel 7'); assert.equal(safe('-0.74'), '-0.74', 'a number stays a number'); assert.equal(safe('+1, x'), "'+1, x"); const cell = read(resultFile({ ...m.s, company: 'Tin, "Shed" & Söhne' }, [], null, 'x').slice(1)).find((l) => l[1] === 'Company')!; assert.equal(cell[2], 'Tin, "Shed" & Söhne', 'and a plain name comes back as it was');
});

test('the names of the files', () => {
  const name = (motor: string, T?: number) => fileName({ motor }, 'trace', T); assert.equal(name('Kestrel 7', -40), 'Kestrel-7_trace_-40C.csv'); assert.equal(name('Kestrel 7', 44), 'Kestrel-7_trace_+44C.csv'); assert.equal(name('Кречет, 2', 0), 'Кречет-2_trace_+0C.csv'); assert.equal(name(''), 'motor_trace.csv');
  for (const s of ['...', '///', '- & +', '=1']) assert.match(name(s, 20), /^(motor|1)_trace_\+20C\.csv$/); for (const s of ['../../x', 'a/b\\c:d*e?f"g<h>i|j', 'CON', '.htaccess', 'x'.repeat(200), 'a\u202Egnp.exe']) { const n = name(s, 20); assert.match(n, /^[\p{L}\p{N}\p{M}][\p{L}\p{N}\p{M}-]*_trace_\+20C\.csv$/u); assert.ok(n.length < 70); }
});

test('the motor over temperature as a file: a line for each firing, and after a burst only the pressure', () => {
  const weak = { ...SANDBOX, wall: 0.65 }, bb = burnBackOf(weak), steps = [-40, 20, 60].map((T) => stepAt(weak, bb, T)); assert.deepEqual(steps.map((s) => s.burst), [false, false, true], 'it bursts when it is hot'); const lines = warmFile(src(weak), steps).trimEnd().split('\n').filter((l) => !l.startsWith('#'));
  assert.equal(lines[0], 'temperature (deg C),peak pressure (MPa),mean thrust (kN),action time (s),total impulse (kN s),burst (1 is yes)'); assert.equal(lines.length, 4); for (const [i, s] of steps.entries()) { const c = lines[i + 1].split(','); assert.equal(c.length, 6); assert.equal(+c[0], s.tempC); near(+c[1], s.peak, 1e-3); assert.equal(c[5], s.burst ? '1' : '0'); if (s.burst) assert.deepEqual(c.slice(2, 5), ['', '', '']); else near(+c[2], s.thrust, 1e-3); }
});

test('a file gives the propellant the name that the page gives it', () => {
  const file = (more: object) => { const m = fired({ ...SANDBOX, propellant: 'c', ...more }); return resultFile(m.s, [], null, 'x'); }, burn = { r7: 9, n: 0.3 };
  assert.match(file({ burn, mixName: 'Brisk 9' }), /"?Propellant, kind"?,Brisk 9/); assert.match(file({ burn }), /"?Propellant, kind"?,"Propellant C, changed"/); assert.match(file({}), /"?Propellant, kind"?,Propellant C\b(?!, changed)/); assert.match(file({ burn, mixName: '=1+1' }), /"?Propellant, kind"?,'=1\+1/);
});

test('before the check neither the page nor the file gives the burning area, a line of the order', () => {
  const d = SANDBOX, bb = burnBackOf(d), r = review(d, bb), rows = resultsOf({ d, f: r.nominal, bb, tempC: 20, dry: r.mass.dry }), area = `reaches the case: ${r.nominal.areaRatio.toFixed(2)}.`;
  assert.ok(JSON.stringify(shownRows(rows, false)).includes(area), 'after the check it is there'); const shut = shownRows(rows, true); assert.ok(!JSON.stringify(shut).includes('Burning area, largest')); assert.ok(shut.some((q) => q.hidden) && shut.length === rows.length); assert.ok(!resultFile(fired(d).s, shut, null, 'x').includes('Burning area, largest'));
});
