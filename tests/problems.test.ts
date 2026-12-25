import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LOAD, PROBLEM_PAGES } from '../src/lib/problems/index.ts';
import { LAST, band, check, near, num, readAnswer, readSet, sayOf, setOf, show, within, type Problem } from '../src/lib/problems/core.ts';
import { ALLOYS, type Alloy } from '../src/lib/problems/selection.ts';
import { after, parse } from '../src/lib/problems/progress.ts';
import { material } from '../src/lib/materials.ts';

const alloys: Alloy[] = Object.entries(ALLOYS).map(([key, name]) => { const m = material(key)!; assert.ok(m, key); return { name, rho: m.rho!, Fty: m.Fty!, E: m.E!, kic: m.kic }; });
const all: { page: string; p: Problem }[] = [];
for (const x of PROBLEM_PAGES) for (const p of (await LOAD[x.key]()).problems(alloys)) all.push({ page: x.key, p });
const SETS = Array.from({ length: 200 }, (_, i) => 1 + i * 47);

/** Works out the line that the reader sees: "12.5 × 150 ÷ 1368 = 1.371 mm" gives [1.3706, 1.371]. */
function line(work: string): [number, number] {
  const parts = work.split(' = '); assert.equal(parts.length, 2, work);
  const sup = (t: string) => t.replace(/ × 10([⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+)/g, (_, e: string) => `e${[...e].map((c) => (c === '⁻' ? '-' : '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c))).join('')}`);
  const js = sup(parts[0]).replace(/<sup>/g, '**(').replace(/<\/sup>/g, ')').replace(/(\d),(?=\d{3})/g, '$1').replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/√(\d+)/g, '√($1)').replace(/√\(/g, 'Math.sqrt(')
    .replace(/ln\(/g, 'Math.log(').replace(/cos 30°/g, 'Math.cos(Math.PI/6)').replace(/π/g, 'Math.PI').replace(/min\(([^;]+); /g, 'Math.min($1, ').replace(/ceil\(/g, 'Math.ceil(');
  assert.match(js, /^(?:Math\.(?:sqrt|log|cos|PI|min|ceil)|e-?\d|[\d.\s()+*/,-])+$/, `${work} → ${js}`);
  const m = /^(−?[\d.,]+)(?: ?[^\d\s].*)?$/.exec(sup(parts[1])) ?? /^(−?[\d.]+e-?\d+)/.exec(sup(parts[1])); assert.ok(m, work);
  return [Function(`return ${js}`)() as number, Number(m![1].replace('−', '-').replace(/,/g, ''))];
}

test('ten pages with three problems each, and no two with the same name', () => {
  assert.equal(PROBLEM_PAGES.length, 10); assert.equal(all.length, 30);
  assert.equal(new Set(all.map((x) => `${x.page}/${x.p.id}`)).size, 30); assert.equal(new Set(all.map((x) => x.p.title)).size, 30);
  for (const { p } of all) { assert.match(p.id, /^[a-z-]+$/); assert.match(p.ask, /\?$/); assert.equal(p.ask.split('?').length, 2, `${p.id}: one question`); assert.ok(p.hint.length > 40 && p.steps.length >= 1 && p.slips.length >= 2, p.id); }
});

for (const { page, p } of all) test(`${page}/${p.id}: a sensible, unique answer over 200 sets, and the steps lead to it`, () => {
  const seen = new Set<string>();
  for (const n of SETS) {
    const v = setOf(p, n), a = p.answer(v), t = band(p, v), text = p.text(v), at = `set ${n}: ${JSON.stringify(v)}`;
    seen.add(text);
    assert.ok(Number.isFinite(a) && a > 0 && a < 1e6 && t > 0 && t < 0.12 * a, `${at} answer ${a} ± ${t}`);
    assert.ok(!/undefined|NaN|Infinity|null|\d\.\d{8}/.test(text + p.steps.map((s) => sayOf(s, v) + s.work(v)).join()), `${at} ${text}`);
    assert.deepEqual(setOf(p, n), v); // the number of a set gives the same set again
    // the steps: the arithmetic on the screen is right, and it ends at the answer
    let end = NaN;
    for (const s of p.steps) { const [is, says] = line(s.work(v)); assert.ok(near(is, says, 0.006) || Math.abs(is - says) < 6e-4, `${at}: ${s.work(v)} but it is ${is}`); end = says; }
    assert.ok(near(end, a, 0.002) && check(p, v, String(end), 0).ok, `${at}: the steps end at ${end}, the answer is ${a}`);
    // what counts as right, and what does not
    assert.ok(check(p, v, String(a), 0).ok && check(p, v, a.toPrecision(5), 0).ok, `${at}: ${a}`);
    p.units.forEach((u, i) => { if (u.k) assert.ok(check(p, v, String(a / u.k), i).ok, `${at} ${u.u}`); else if (u.of) assert.equal(check(p, v, String(a), i).kind, 'unit'); });
    for (const w of p.also ?? []) assert.ok(check(p, v, String(w(v)), 0).ok, `${at}: another right way gives ${w(v)}, the answer is ${a}`);
    for (const s of p.slips) { const w = s.at(v); if (Number.isNaN(w)) continue; const c = check(p, v, String(w), 0); assert.ok(!c.ok && c.kind === 'slip', `${at}: "${s.say}" gives ${w}, too near to ${a}`); }
    for (const w of [a * 1.3, a / 1.3, a * 2.2, -a]) assert.ok(!check(p, v, String(w), 0).ok, `${at}: ${w} is not ${a}`);
  }
  assert.ok(seen.size > 30, `${seen.size} different sets only`);
});

test('a slip has its own message for most sets, and the first one that fits is the right one', () => {
  for (const { page, p } of all) for (const s of p.slips) {
    const own = SETS.filter((n) => { const v = setOf(p, n), w = s.at(v); return check(p, v, String(w), 0).say === s.say; }).length;
    assert.ok(own > 60, `${page}/${p.id}: "${s.say}" ${own} of 200`);
  }
});

test('the alloys of the problems are in the library, with a toughness', () => { assert.equal(alloys.length, 8); for (const a of alloys) assert.ok(a.rho && a.Fty && a.E, a.name); assert.ok(alloys.filter((a) => a.kic).length >= 6); });

test('a number that a reader types is read as they mean it', () => {
  assert.deepEqual(readAnswer(' 1.371 '), [1.371]); assert.deepEqual(readAnswer('1,371'), [1.371, 1371]); assert.deepEqual(readAnswer('12,5'), [12.5]); assert.deepEqual(readAnswer('12 500'), [12500]);
  assert.deepEqual(readAnswer('1,234.5'), [1234.5]); assert.deepEqual(readAnswer('1.234,5'), [1234.5]); assert.deepEqual(readAnswer('−3'), [-3]); assert.deepEqual(readAnswer('.5'), [0.5]);
  for (const s of ['1.2e-3', '1.2×10^-3', '1.2 x 10⁻³', '1.2*10^(-3)']) assert.deepEqual(readAnswer(s), [0.0012], s);
  for (const s of ['', 'abc', '1/2', '3 mm', '--2', '1..2', '<b>1</b>']) assert.deepEqual(readAnswer(s), [], s);
});

test('the answer to a wrong answer says what is wrong', () => {
  const p = all.find((x) => x.p.id === 'wall')!.p, v = setOf(p, 1), a = p.answer(v), say = (t: string, u: number) => check(p, v, t, u);
  assert.equal(say('', 0).kind, 'none'); assert.equal(say(String(a), -1).kind, 'none'); assert.equal(say(String(a), 4).kind, 'unit');
  assert.equal(say(String(a * 1000), 0).kind, 'size'); assert.match(say(String(a * 1000), 0).say, /1000 too large/); assert.equal(say(String(a * 1.04), 0).kind, 'near');
  assert.equal(say(String(a * 7.7), 0).kind, 'high'); assert.equal(say(String(a / 7.7), 0).kind, 'low');
  assert.equal(within(p), 'within 2%'); assert.equal(within(all.find((x) => x.p.id === 'how-many-tests')!.p), 'a whole number'); assert.match(show(p, v), /^[\d.]+ mm$/);
});

test('numbers are written as on the pages', () => {
  assert.equal(num(1.3706), '1.371'); assert.equal(num(12500), '12,500'); assert.equal(num(1368), '1368'); assert.equal(num(-0.02), '−0.02'); assert.equal(num(0.00026), '2.6 × 10⁻⁴'); assert.equal(num(10), '10'); assert.equal(num(999.96), '1000'); assert.equal(num(0.0375), '0.0375');
});

test('the number of a set comes from an address: only 1 to 9999', () => { assert.equal(readSet('12'), 12); for (const s of [null, '', '0', '-1', '1.5', String(LAST + 1), 'x', '1e9', '<b>']) assert.equal(readSet(s), undefined, String(s)); });

test('the progress: solved stays solved, and a broken record does no harm', () => {
  let p = after({}, 'pv/wall', false, '2026-12-25'); assert.equal(p['pv/wall'].s, 'tried');
  p = after(p, 'pv/wall', true, '2026-12-26'); assert.equal(p['pv/wall'].s, 'solved'); assert.equal(after(p, 'pv/wall', false, '2026-12-27')['pv/wall'].s, 'solved');
  assert.deepEqual(parse(JSON.stringify(p)), p); for (const s of [null, '', '[]', '{"a":1}', 'x', '{"pv/wall":{"s":"<b>","d":"2026-12-25"}}', '{"<b>/x":{"s":"solved","d":"2026-12-25"}}']) assert.deepEqual(parse(s), {});
});

test('each page shows its problems once, near its worked example, and the overview knows the page', () => {
  for (const x of PROBLEM_PAGES) {
    const md = readFileSync(new URL(`../src/content/docs/${x.page}.mdx`, import.meta.url), 'utf8');
    assert.equal(md.split(`<Problems page="${x.key}" />`).length, 2, x.page); assert.match(md, /^## Problems to solve$/m, x.page);
    assert.ok(md.indexOf('<Problems') > md.search(/^## Worked example/m) && md.indexOf('<Problems') < md.search(/^## Where this (tool )?stops/m), x.page);
  }
});
