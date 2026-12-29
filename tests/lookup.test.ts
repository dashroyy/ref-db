import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { answers, cells, fit, unit, wordsOf, type Lookup } from '../src/lib/lookup.ts';
import { anchor, lookupData } from '../src/lib/lookupdata.ts';
import { formulaEntries, formulaList } from '../src/lib/formulalist.ts';
import { SYMBOLS } from '../src/data/symbols.ts';
import { THREAD_TABLES } from '../src/lib/threadtables.ts';
import { ORING_TABLES } from '../src/lib/oringtables.ts';
import { MATERIALS } from '../src/lib/materials.ts';
import { isoFit } from '../src/lib/fits.ts';

const root = new URL('../src/content/docs/', import.meta.url);
const pages = new Map(readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((f) => /\.mdx?$/.test(f)).map((f) => [f.replace(/\\/g, '/').replace(/\.mdx?$/, ''), readFileSync(new URL(f.replace(/\\/g, '/'), root), 'utf8')]));
const field = (t: string, k: string) => (new RegExp(`^${k}: *(.+)$`, 'm').exec(t)?.[1] ?? '').replace(/^(['"])(.*)\1$/, '$2');
const data: Lookup = JSON.parse(JSON.stringify(lookupData(new Map([...pages].map(([k, t]) => [k, { title: field(t, 'title'), description: field(t, 'description') }])))));
const formulas = formulaEntries(formulaList(pages));
const full: Lookup = { ...data, entries: [...data.entries, ...formulas], tables: data.tables.map((t) => ({ ...t, list: t.file === 'thread-tables.json' ? THREAD_TABLES : ORING_TABLES })) }; // as when the rows are loaded
const ask = (q: string) => answers(q, full), first = (q: string) => ask(q)[0];

test('a thread size with a word finds the value itself', () => {
  assert.equal(first('M10 tap drill').v, 'Drill 8.50 mm');
  assert.match(first('M10 tap drill').t, /^M10x1\.5: Tap drills, metric/);
  assert.match(first('m8 clearance hole').s + first('m8 clearance hole').v, /Medium 9\.0 mm/);
  assert.match(first('M12 10.9').v!, /^Class 10\.9 70\.0 kN$/); // the class is a column of the proof loads
  assert.match(first('1/4-20 tap drill').t, /^1\/4-20: Tap drills, Unified/);
  assert.match(first('G1/4').t, /^G 1\/4: G threads/);
  assert.match(first('AS568-222').s, /Inside diameter 1\.484 ± 0\.015 in/);
});

test('each row is found by its own size, and the link opens its table at that row', () => {
  const t = THREAD_TABLES.find((x) => x.key === 'drillm')!;
  for (const r of t.rows.filter((r) => r[1] === 'coarse')) {
    const a = first(`${r[0]} tap drill`);
    assert.equal(a.u, `joints/thread-data/?table=drillm&q=${encodeURIComponent(String(r[0]))}&calc=reft`);
    assert.ok(a.v!.includes(` ${(r[2] as number).toFixed(t.cols[2].n)} mm`), `${r[0]}: ${a.v}`);
  }
});

test('a material is found by any of its names, with the property that is asked for', () => {
  assert.equal(first('6082-T6').t, 'Al 6082-T6');
  assert.equal(first('17-4 ph').t.slice(0, 6), '17-4PH'); assert.equal(first('300M').t, '300M');
  assert.match(first('1.4404').t, /316L/);
  const m = MATERIALS.find((x) => x.name === 'Inconel 718')!, a = first('yield strength of inconel 718');
  assert.equal(a.t, 'Inconel 718'); assert.equal(a.v, `yield ${m.Fty} MPa`); assert.match(a.u, /^materials\/datasheet\/\?m=inconel-718/);
  assert.match(first('density of titanium').t, /^Ti-6Al-4V/); // the family gives its common alloy first
  assert.equal(ask('hoop stress').some((x) => x.k === 'material'), false);
});

test('a symbol, a calculator, a topic and a standard', () => {
  for (const [q, t] of [['K_IC', 'K_IC'], ['kic', 'K_IC'], ['fracture toughness', 'K_IC'], ['c*', 'c*'], ['cpk', 'C_pk'], ['ra 0.8', 'Ra'], ['K', 'K'], ['isp', 'I_sp']]) assert.equal(first(q).t, t, q);
  assert.equal(first('wall thickness').u, 'motor/case-sizing/?calc=pvcalc');
  assert.equal(first('bolt torque').u, 'joints/bolted-joints/?calc=btcalc');
  assert.equal(first('nozzle').t, 'Nozzle design'); assert.equal(first('noz').t, 'Nozzle design'); assert.equal(first('case sizing').t, 'Case sizing');
  assert.match(first('ISO 286').t, /^ISO 286/);
  assert.equal(first('4340 heat treatment').t, 'Steel heat treatment'); // nothing holds all the words: the nearest things
  assert.deepEqual(ask(''), []); assert.deepEqual(ask('of the'), []); assert.deepEqual(ask('zzqx'), []);
});

test('a formula is found by its name and by its letters, after the calculator that works it out', () => {
  const at = (q: string, t: string) => ask(q).findIndex((a) => a.k === 'formula' && a.t === t);
  for (const [q, t] of [['tightening torque and preload', 'Tightening torque and preload'], ['saint robert', 'Burn rate against pressure (Saint-Robert’s law)'], ['peak acceleration drop', 'Peak acceleration of a drop'], ['formula hoop stress', 'Hoop stress and axial stress of a thin cylinder']]) assert.ok(at(q, t) >= 0, `${q}: ${ask(q).map((a) => a.t).join(' | ')}`);
  assert.equal(first('hoop stress').k === 'formula', false); assert.ok(ask('hoop stress').some((a) => a.k === 'formula'));
  assert.ok(formulas.every((f) => /^start\/formulas\/#f-[a-z0-9-]+$/.test(f.u!) && !/[\\{}]/.test(f.s + f.w))); assert.ok(JSON.stringify(formulas).length < 60_000);
});

test('an ISO fit has the same limits as the calculator of the page', () => {
  const f = isoFit(25, 'H', 7, 'g', 6), a = fit('25 H7/g6')!;
  assert.equal(a.s, `hole +${f.hole.ES} / 0 µm · shaft −${-f.shaft.es} / −${-f.shaft.ei} µm`);
  assert.equal(a.v, `clearance ${Math.round(f.cMin * 1000)} to ${Math.round(f.cMax * 1000)} µm`);
  assert.match(fit('⌀310 H7/s6')!.v!, /^interference \d+ to \d+ µm$/); assert.match(fit('50 H7/k6')!.v!, /interference to/);
  assert.equal(fit('25 H6/js5')!.v, '4.5 µm interference to 17.5 µm clearance', 'half micrometres of a js zone are kept');
  assert.equal(fit('25 K9/h6'), null, 'ISO 286 has no K hole above IT8 over 3 mm');
  assert.match(fit('H7/g6')!.u, /set=f_hl~H\.f_hg~7\.f_sl~g\.f_sg~6$/);
  for (const q of ['H7', '25 Z7/g6', 'M10', '6061 T6', '900 H7/g6']) assert.equal(fit(q), null, q);
});

test('a value with a unit is converted, and a designation is not taken for one', () => {
  for (const [q, v] of [['60 ksi', '413.69 MPa'], ['1500 psi in bar', '103.42 bar'], ['3/8 in', '9.525 mm'], ['1 1/2 in to mm', '38.1 mm'], ['25 lbf-ft', '33.895 N·m'], ['68 °F', '20 °C'], ['-40 f in c', '-40 °C'], ['1 ksi√in', '1.0988 MPa√m'], ['1,000 lbf', '4448.2 N']]) assert.equal(unit(q)?.v, v, q);
  // a number with more figures keeps them, in the question and in the answer
  for (const [q, t, v] of [['12.345 in', '12.345 in', '313.563 mm'], ['123456 psi', '123456 psi', '851.1992 MPa'], ['1 13/16 in', '1 13/16 in', '46.0375 mm'], ['29.125 in', '29.125 in', '739.775 mm'], ['0.0625 in', '0.0625 in', '1.5875 mm']]) assert.deepEqual([unit(q)?.t, unit(q)?.v], [t, v], q);
  for (const q of ['300M', '316L', '4340', '6 bananas', 'M10', '10 MPa in mm', '8.8']) assert.equal(unit(q), null, q);
});

test('each symbol is in the list once, and its heading is on its page', () => {
  assert.equal(new Set(SYMBOLS.map((s) => s.s)).size, SYMBOLS.length);
  for (const s of SYMBOLS) {
    const text = pages.get(s.page); assert.ok(text, `${s.s}: no page ${s.page}`);
    if (s.at) assert.ok([...text.matchAll(/^#{2,3} (.+)$/gm)].some((m) => anchor(m[1]) === anchor(s.at!)), `${s.s}: no heading "${s.at}" on ${s.page}`);
  }
});

test('a table is found by its name before its rows are loaded', () => {
  const a = answers('tap drill', data)[0];
  assert.equal(a.t, 'Tap drills, metric'); assert.match(a.s, / 46 rows$/); assert.equal(a.u, 'joints/thread-data/?table=drillm&calc=reft');
});

test('every answer has a page, and the file stays small', () => {
  for (const e of data.entries) if (e.u) assert.ok(e.k === 'game' ? existsSync(new URL(`../src/pages/${e.u}index.astro`, import.meta.url)) : pages.has(e.u.split(/\/(?:[?#]|$)/)[0]), e.u); // the game is a page of its own
  assert.ok(JSON.stringify(data).length < 200_000);
  assert.ok(data.materials.length > 400 && data.entries.length > 500);
});

test('the words of a query, the topics, and the cells of a row', () => {
  for (const e of data.entries.filter((x) => x.k === 'topic')) assert.ok(e.s.length > 3 && e.s.length <= 122, e.t);
  assert.deepEqual(wordsOf('What is the tap drill size for M10 × 1.5?'), ['tap', 'drill', 'm10x1.5']);
  const t = THREAD_TABLES.find((x) => x.key === 'stim')!, c = cells(t, t.rows[0]);
  assert.ok(c.every((x) => !/ (min|max) .* to /.test(x.text))); // a minimum with its maximum is one value
});

test('the design game is found by the word game, and stays out of the way of the topics', () => {
  for (const q of ['game', 'the game', 'design game', 'simulator', 'play', 'rocket engineer simulator', 'engineer simulator']) assert.equal(first(q)?.u, 'game/', q);
  for (const q of ['rocket', 'design', 'motor', 'rocket motor', 'gamma', 'plate', 'fire', 'engineer', 'rocket engineer']) assert.ok(ask(q).every((a) => a.k !== 'game'), q);
});
