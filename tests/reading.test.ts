import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SOURCES, CATS, KINDS, PATHS, citation, citationToCopy, citedBy, filterSources, sourceById, type Doc } from '../src/lib/reading.ts';

const DOCS = fileURLToPath(new URL('../src/content/docs/', import.meta.url));
const walk = (dir: string, pre = ''): Doc[] => readdirSync(dir).flatMap((f) => {
  const full = join(dir, f);
  if (statSync(full).isDirectory()) return walk(full, `${pre}${f}/`);
  if (!/\.mdx?$/.test(f)) return [];
  const text = readFileSync(full, 'utf8');
  return [{ path: `${pre}${f.replace(/\.mdx?$/, '')}`.replace(/^index$/, ''), title: text.match(/^title:\s*(.+)$/m)?.[1] ?? f, text }];
});
const docs = walk(DOCS).filter((d) => d.path !== 'fundamentals/reading');
const pages = (id: string) => citedBy(sourceById(id)!, docs).map((p) => p.path);

test('every source is complete, in a known category, and its patterns compile', () => {
  assert.equal(new Set(SOURCES.map((s) => s.id)).size, SOURCES.length, 'ids unique');
  for (const s of SOURCES) {
    assert.ok(CATS.some((c) => c.key === s.cat), `${s.id}: category`);
    assert.ok(s.kind in KINDS, `${s.id}: kind`);
    assert.ok(s.title && s.who && s.what && s.why && s.get, `${s.id}: text`);
    assert.ok(s.find.length > 0, `${s.id}: a pattern`);
    for (const f of s.find) assert.doesNotThrow(() => new RegExp(f), `${s.id}: ${f}`);
    if (s.url) assert.match(s.url, /^https:\/\//, `${s.id}: url`);
    // energetic ignition and initiation are outside the scope; the initiation of a crack in fracture mechanics is not
    assert.doesNotMatch(s.title, /ignit|(?<!crack )initiat|explosiv|formulat/i, `${s.id}: outside the scope of the site`);
  }
  for (const c of CATS) assert.ok(SOURCES.some((s) => s.cat === c.key), `${c.key} has sources`);
});

test('reading paths use sources of the list', () => {
  for (const p of PATHS) {
    assert.ok(p.ids.length >= 5, `${p.key}: at least five`);
    for (const id of p.ids) assert.ok(sourceById(id), `${p.key}: ${id}`);
    assert.equal(new Set(p.ids).size, p.ids.length, `${p.key}: no repeats`);
  }
});

test('citations are found in the text of the pages that cite them', () => {
  assert.ok(pages('sutton').includes('motor/hardware'));
  assert.ok(pages('sp8007').includes('verify/shell-buckling'));
  assert.ok(pages('mmpds').includes('materials/allowables'));
  assert.ok(pages('parker').includes('seals/o-ring-design'));
  assert.ok(pages('vdi2230').includes('joints/bolted-joints'));
  assert.ok(pages('rubinstein').includes('fundamentals/molecular-sandbox'));
  // the sources of the primers find the pages that cite them
  const cited: [string, string][] = [
    ['vasiliev', 'motor/composite-cases'], ['vasmorozov', 'motor/composite-cases'], ['s081', 'motor/composite-cases'],
    ['culick', 'motor/combustion-instability'], ['deluca', 'motor/combustion-instability'], ['blomshield', 'motor/combustion-instability'],
    ['bartz', 'motor/nozzle'], ['summerfield', 'motor/nozzle'], ['huzel', 'motor/nozzle'],
    ['eckert', 'motor/external-heating'], ['andersonhyp', 'motor/external-heating'], ['ussa', 'motor/external-heating'],
    ['hdbk310', 'motor/external-heating'], ['incropera', 'motor/transient-thermal'], ['ptc191', 'verify/static-firing'], ['gum', 'verify/static-firing'],
    ['sp8114', 'motor/thrust-vector-control'], ['gent', 'motor/thrust-vector-control'], ['kelly', 'motor/thrust-vector-control'], ['en1337', 'motor/thrust-vector-control'],
    ['sp8073', 'motor/bondlines'], ['wbs', 'motor/bondlines'], ['volkersen', 'motor/bondlines'], ['bogy', 'motor/bondlines'],
    ['zick', 'verify/handling-and-transport'], ['moss', 'verify/handling-and-transport'], ['harris', 'verify/handling-and-transport'], ['harris', 'fundamentals/duty-cycle'],
    ['lenoir', 'motor/erosive-burning'], ['mukunda', 'motor/erosive-burning'], ['kuo', 'motor/erosive-burning'], ['kibbey', 'motor/erosive-burning'],
    ['culick66', 'motor/erosive-burning'], ['shapiro', 'motor/erosive-burning'], ['sp8076', 'motor/erosive-burning'],
    ['s120', 'motor/mass-properties'], ['naca467', 'motor/mass-properties'], ['thomson', 'motor/mass-properties'], ['sp8114', 'motor/mass-properties'],
    ['goodier', 'make/grain-flaws'], ['schapery', 'make/grain-flaws'], ['sp8073', 'make/grain-flaws'], ['anderson', 'make/grain-flaws'], ['mil1823', 'make/grain-flaws'],
    ['wlf55', 'motor/propellant-tests'], ['wlf55', 'motor/propellant'], ['smith63', 'motor/propellant-tests'], ['smith63', 'motor/propellant'],
    ['icrpg', 'motor/propellant-tests'], ['ferry', 'motor/propellant-tests'], ['cmh17', 'motor/propellant-tests'],
    ['carslaw', 'verify/thermal-cycles'], ['carslaw', 'motor/transient-thermal'], ['miner', 'verify/thermal-cycles'], ['miner', 'fundamentals/fatigue'],
    ['agard586', 'verify/thermal-cycles'], ['hdbk310', 'verify/thermal-cycles'], ['sp8073', 'verify/thermal-cycles'],
    ['clopper', 'verify/reliability'], ['kapur', 'verify/reliability'], ['oconnor', 'verify/reliability'], ['hdbk338', 'verify/reliability'],
    ['z14', 'verify/reliability'], ['std5001', 'verify/reliability'],
  ];
  for (const [id, page] of cited) assert.ok(pages(id).includes(page), `${id} on ${page}`);
  // no pattern is so loose that it finds a source on most pages
  for (const s of SOURCES) assert.ok(citedBy(s, docs).length <= docs.length * 0.5, `${s.id}: cited on ${citedBy(s, docs).length} of ${docs.length} pages`);
});

test('the numbers that the page states', () => {
  const page = readFileSync(join(DOCS, 'fundamentals/reading.mdx'), 'utf8').replace(/\s+/g, ' ');
  assert.equal(SOURCES.length, 120);
  assert.equal(+page.match(/searches the list: (\d+) sources in ten subjects/)![1], SOURCES.length, 'the page gives the number of sources');
  assert.equal(+page.match(/This list has (\d+) in ten subjects/)![1], SOURCES.length);
  assert.equal(CATS.length, 10, 'in ten subjects');
  assert.equal(SOURCES.filter((s) => s.start && s.free).length, 2, 'two of the start set are free');
  const casePath = PATHS.find((p) => p.key === 'case')!;
  assert.equal(casePath.ids.length, 8);
  assert.deepEqual(casePath.ids.filter((id) => sourceById(id)!.free).sort(), ['sp8007', 'sp8025', 'sp8040', 'std5019']);
});

test('a reference-list entry, and the filters', () => {
  assert.equal(citation(sourceById('sutton')!), 'G. P. Sutton & O. Biblarz, Rocket Propulsion Elements, 9th ed., Wiley (2017).');
  assert.equal(citation(sourceById('sp8025')!), 'NASA SP-8025, Solid Rocket Motor Metal Cases (1970).');
  // the copied reference of a free source keeps its official address; a paid one is unchanged
  assert.equal(citationToCopy(sourceById('sp8025')!), 'NASA SP-8025, Solid Rocket Motor Metal Cases (1970). https://ntrs.nasa.gov/search?q=SP-8025');
  assert.equal(citationToCopy(sourceById('sutton')!), citation(sourceById('sutton')!));
  for (const s of SOURCES) if (s.free && s.url) assert.ok(citationToCopy(s).endsWith(s.url), s.id);
  // Peterson: the current edition is the 4th (Wiley, 2020, ISBN 978-1-119-53251-4)
  assert.equal(citation(sourceById('peterson')!), "W. D. Pilkey, D. F. Pilkey & Z. Bi, Peterson's Stress Concentration Factors, 4th ed., Wiley (2020).");
  const knock = filterSources(SOURCES, { q: 'knockdown' }).map((s) => s.id);
  assert.ok(knock.includes('sp8007') && knock.includes('timogere'));
  assert.ok(filterSources(SOURCES, { free: true }).every((s) => s.free));
  assert.deepEqual(filterSources(SOURCES, { start: true }).map((s) => s.id).sort(), ['bruhn', 'mmpds', 'ntrs', 'shigley', 'sp8025', 'sutton']);
  assert.deepEqual(filterSources(SOURCES, { cat: 'draw' }).map((s) => s.id), ['bs8888', 'y145', 'krulikowski', 'drake']);
});
