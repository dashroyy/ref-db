import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CHANGES, day, lastCorrected } from '../src/data/changes.ts';
import { route } from '../src/data/zones.mjs';

const json = (p: string) => JSON.parse(readFileSync(new URL(`../src/${p}`, import.meta.url), 'utf8'));

test('each correction says what the page showed and what is right, on pages that exist', () => {
  const pages = new Set(route().map((z) => z.slug));
  for (const c of CHANGES) {
    assert.match(c.date, /^202[67]-\d\d-\d\d$/, c.title); assert.ok(c.pages.every((p) => pages.has(p)), `${c.title}: ${c.pages}`); assert.equal(new Set(c.pages).size, c.pages.length, c.title);
    for (const t of [c.title, c.before, c.now]) { assert.match(t, /^[\p{Lu}\d±]/u, `${c.title}: ${t}`); assert.ok(!/—|<|\s{2}/.test(t), t); }
    for (const t of [c.before, c.now]) assert.match(t, /[.”]$/, t);
    assert.notEqual(c.before, c.now); assert.ok(!c.title.endsWith('.'), c.title);
  }
  assert.equal(CHANGES.filter((c) => !c.pages.length).length, 1); // the review of all calculators
  assert.equal(new Set(CHANGES.map((c) => c.title)).size, CHANGES.length);
  assert.deepEqual(CHANGES.map((c) => c.date), CHANGES.map((c) => c.date).sort().reverse()); // the newest first
});

test('the foot of a page has the day of its newest correction, and nothing without one', () => {
  assert.deepEqual(lastCorrected('drawing/design-guides'), { date: '2026-12-25', n: CHANGES.filter((c) => c.pages.includes('drawing/design-guides')).length });
  assert.equal(lastCorrected('start/calculators'), undefined); assert.equal(day('2026-12-05'), '5 December 2026');
});

test('the numbers that the entries name as right are the numbers of the pages', () => {
  const says = (page: string, ...texts: string[]) => { const md = readFileSync(new URL(`../src/content/docs/${page}.mdx`, import.meta.url), 'utf8').replace(/\s+/g, ' '); for (const t of texts) assert.ok(md.includes(t), `${page}: ${t}`); };
  says('motor/case-sizing', '542 MPa axial'); says('verify/reliability', 'central factor of 1.99', '1.54', '2.61'); says('fundamentals/fatigue', '**4.0 service lives**', '**8.5 service lives**');
  says('verify/shell-buckling', '0.154'); says('joints/bolted-joints', 'only 31.9 kN'); says('motor/nozzle', '| 1.0 MPa | 4.1 | 0.876 | 1.136 |'); says('materials/coatings', '3.8 to 11 years'); says('motor/transient-thermal', '32 minutes');
  says('drawing/design-guides', '507 MPa'); says('motor/erosive-burning', '7.90 MPa'); says('drawing/tolerance-stack', '0.746 mm', '1 in 4 million'); says('motor/insulation', '| 145 °C |', '| 146 °C | 77 °C |', '72.5 kN·s', '84.8 kN·s', '11.3 mm and not 10.4 mm'); says('motor/nozzle', '| 17.41 kN | 2.4% |', '| 17.27 kN | 3.5% |', '| 17.10 kN | 5.4% |', '| 17.24 kN | 2.6% |'); says('materials/trade-study', '| 10.2 | 7.7 |', '10.2 kN for 7.7 s', 'equal within 1%'); says('motor/hardware', 'burns for 33 s', '2.0% lower', '3.2% of the motors'); says('verify/static-firing', '1.7% high with a long charge');
});

test('the table of the material library names materials that are still there', () => {
  const now = new Map(json('data/materials.json').materials.map((m: any) => [m.name, m])), old = json('data/changes-materials.json');
  assert.ok(old.materials.length > 80);
  for (const m of old.materials) { assert.ok(now.has(m.name), m.name); for (const [k, v] of Object.entries(m.was)) assert.equal(typeof v, 'number', `${m.name} ${k}`); }
  for (const [name, k, was] of [['4340 / EN24T', 'uts', 1280], ['D6AC (AMS 6431)', 'yield', 1450]] as const) assert.equal(old.materials.find((m: any) => m.name === name).was[k], was);
});
