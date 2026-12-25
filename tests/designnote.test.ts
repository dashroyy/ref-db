import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOST, clean, cleanSheet, differ, documentParts, emptyNote, figHtml, fileName, marginTable, margins, move, standing, unequal, unequalTable, type Fig, type Note, type NoteSheet } from '../src/lib/designnote.ts';

const sheet = (id: string, o: Partial<NoteSheet> = {}): NoteSheet => ({
  id, calc: 'pvcalc', link: '/motor/case-sizing/?calc=pvcalc&set=p~12', left: '', state: { p: '12' }, title: 'Case wall', page: 'Case sizing', at: '2026-05-01T10:00:00.000Z',
  inputs: [{ k: 'MEOP (MPa)', v: '12' }, { k: 'Yield factor', v: '' }], results: [{ k: 'Minimum wall', v: '1.654 mm' }, { k: 'MS burst', v: '+0.12' }], notes: [], method: 'Membrane only.', figs: [], remark: '', ...o });
const note = (...sheets: NoteSheet[]): Note => ({ ...emptyNote(), title: 'Case 300', ref: 'DN-7', rev: 'B', author: 'A. Reader', sheets });
const doc = (n: Note) => documentParts(n, { origin: 'https://x.test', date: '2 May 2026', math: [{ page: 'Case sizing', formulas: [{ under: 'Hoop', html: '<i>1</i>' }] }] });

test('the document has a cover with the contents, then each sheet in its order, then the formulas', () => {
  const d = doc(note(sheet('a'), sheet('b', { title: 'Bolts', page: 'Bolted joints' }))); assert.equal(d.length, 4);
  for (const x of ['Case 300', 'DN-7', '>B<', 'A. Reader', '2 May 2026', 'Checked by', 'href="#nd-1">Case wall', 'href="#nd-2">Bolts', '1 May 2026', '<h2>Margins</h2>', '+0.12']) assert.ok(d[0].includes(x), x);
  assert.ok(d[1].includes('id="nd-1"') && d[1].includes('Sheet 1 of 2') && d[1].includes('Case 300, revision B') && d[1].includes('href="https://x.test/motor/case-sizing/?calc=pvcalc&amp;set=p~12"') && d[1].includes('Yield factor</th><td><span class="cs-no">blank'));
  assert.ok(d[2].includes('Sheet 2 of 2') && d[2].includes('Bolts')); assert.ok(d[3].includes('<i>1</i>') && d[3].includes('id="nd-math"'));
  assert.equal(documentParts({ ...note(sheet('a')), formulas: false }, { origin: '', date: '', math: [{ page: 'x', formulas: [{ under: 'y', html: '<i>' }] }] }).length, 2);
});

test('nothing that somebody typed or put in a file becomes markup, in any field', () => {
  const bad = '"><img src=x onerror=alert(1)><script>alert(2)</script>\'';
  // the same text in every place that holds a text, also where a file could hide it
  const evil = (x: unknown): unknown => (typeof x === 'string' ? bad : Array.isArray(x) ? x.map(evil) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, evil(v)])) : x);
  const s = sheet('a', { later: { state: {}, diff: [{ k: 'a', was: 'b', now: 'c' }] }, notes: [{ text: 'n', bad: true }], remark: 'r', left: 'l', results: [{ k: 'Margin', v: '+0.1', d: 'd' }], inputs: [{ k: 'p', v: '1' }] });
  const e = { ...(evil(s) as NoteSheet), id: 'a', calc: 'pvcalc', link: s.link, at: s.at, checked: { at: s.at, diff: [{ k: bad, was: bad, now: bad }] }, results: [{ k: `Margin ${bad}`, v: '+0.1', d: bad }], inputs: [{ k: bad, v: '1' }],
    figs: [['svg', { viewBox: '0 0 1 1', onload: bad, class: bad, style: 'x' }, [['text', { x: bad }, [bad]], ['script', {}, ['alert(3)']], ['foreignObject', {}, []], ['use', { href: 'https://evil.test/a.svg#b' }, []], ['a', { href: 'javascript:alert(4)' }, ['x']], ['image', { href: 'x' }, []]]]] };
  const n = clean({ title: bad, ref: bad, rev: bad, author: bad, remarks: `${bad}\n${bad}`, sheets: [e, { ...e, id: 'b', inputs: [{ k: bad, v: '2' }] }] }); assert.equal(n.sheets.length, 2);
  const all = [...documentParts(n, { origin: 'https://x.test', date: '2 May 2026' }), marginTable(n), unequalTable(n)].join('\n');
  assert.doesNotMatch(all, /<(img|script|foreignObject|image)|<[^>]*\son\w+=|javascript:|evil\.test/i); assert.ok(all.includes('&lt;img src=x') && all.includes('&lt;script'));
  // each tag that the document has is one that this code writes, with its quotes closed
  for (const t of all.matchAll(/<\/?([a-z][\w]*)((?:\s+[\w-]+(?:="[^"<]*")?)*)\s*\/?>/gi)) assert.match(t[1], /^(header|p|b|h[123]|dl|div|dt|dd|section|table|thead|tbody|tr|th|td|a|small|span|ul|li|svg|text|use)$/, t[0]);
  assert.equal(all.replace(/<\/?[a-z][\w]*(?:\s+[\w-]+(?:="[^"<]*")?)*\s*\/?>/gi, '').includes('<'), false, 'a "<" that is no tag');
});

test('a link of a sheet opens only a calculator of this site', () => {
  for (const link of ['javascript:alert(1)', '//evil.test/?calc=a', 'https://evil.test/?calc=a', '/a/?set=1', '/a/?calc=a"b', '/a/../?calc=<b', '/\\evil.test/?calc=a', '']) assert.equal(cleanSheet({ ...sheet('a'), link }), null, link);
  for (const link of ['/a/b/?calc=pv', '/?calc=x', "/base/a/b-c/?calc=pv&set=p~1.2.t~it's%20(1)"]) assert.equal(cleanSheet({ ...sheet('a'), link })?.link, link);
});

test('a damaged or a strange note is read as far as it is sound', () => {
  for (const x of [null, 3, 'x', [], {}, { sheets: 'no' }, { sheets: [null, 3, {}, { id: 'a' }] }]) assert.deepEqual(clean(x), emptyNote());
  assert.equal(clean({ sheets: [sheet('a'), sheet('a')] }).sheets.length, 1); assert.equal(clean({ sheets: Array.from({ length: 200 }, (_, i) => sheet(`s${i}`)) }).sheets.length, MOST);
  const s = cleanSheet({ ...sheet('a'), at: 'never', state: JSON.parse('{"__proto__":"x","p":"1","q":2}'), figs: [['path', {}, []], 'x'] })!; assert.deepEqual([s.at, s.state, s.figs], ['', { p: '1' }, []]);
  const n = note(sheet('a', { later: { state: { p: '1' }, diff: [{ k: 'p', was: '1', now: '2' }] }, checked: { at: '2026-05-02T00:00:00.000Z', diff: [] }, figs: [['svg', { viewBox: '0 0 9 9' }, [['g', {}, ['x']]]]] })); assert.deepEqual(clean(JSON.parse(JSON.stringify(n))), n); // what is stored comes back whole
});

test('a drawing keeps its shapes, and its gradient has a name of its own', () => {
  const f: Fig = ['svg', { viewBox: '0 0 10 10' }, [['defs', {}, [['linearGradient', { id: 'g1' }, []]]], ['rect', { fill: 'url(#g1)', width: '4' }, []], ['use', { href: '#g1' }, []], ['text', {}, ['σ < 5 & "x"']]]];
  assert.equal(figHtml(f, 'n0-'), '<svg viewBox="0 0 10 10"><defs><linearGradient id="n0-g1"></linearGradient></defs><rect fill="url(#n0-g1)" width="4"></rect><use href="#n0-g1"></use><text>σ &lt; 5 &amp; &quot;x&quot;</text></svg>');
  assert.equal(figHtml(['rect', { fill: 'url(https://evil.test/a)', onclick: 'x', style: 'y' }, []], ''), '<rect></rect>');
});

test('the margins of all sheets are in one table, and one below zero is marked', () => {
  const of = (k: string, v: string, d = '') => margins([sheet('a', { results: [{ k, v, d }] })]).map((m) => m.x)[0];
  assert.deepEqual([of('Yield margin', '+0.30', 'bolt 48.9 kN'), of('Margin', 'MS -0.44', 'path 2'), of('MS burst', '−0.05'), of('Bond shear', '0.015 MPa', 'against 0.50 MPa: MS +6.39'), of('Margin of safety, yield', '+1.2'), of('MS burst', '0.000'), of('Margin of safety', '0.35')], [0.3, -0.44, -0.05, 6.39, 1.2, 0, 0.35]);
  assert.deepEqual([of('Margins with your factors', 'needs your factors'), of('Largest web fraction at MS ≥ 0', '0.62'), of('Temperature margin', '+12%'), of('Load factor', '0.147'), of('Lowest margin', '–'), of('Margin of safety', 'needs your factor'), of('Temperature margin', '12 °C')], Array(7).fill(undefined));
  assert.deepEqual(margins([sheet('a', { results: [{ k: 'MS a', v: '0.35' }, { k: 'MS b', v: '0.000' }, { k: 'MS c', v: '-0.2' }] })]).map((m) => m.v), ['+0.35', '0.000', '−0.2']);
  const t = marginTable(note(sheet('a'), sheet('b', { title: 'Bolts', results: [{ k: 'Margin', v: '-0.10' }] }))); assert.match(t, /class="bad"><td>2<\/td><td>Bolts<\/td><td>Margin<\/td><td>−0\.10<small>below zero/); assert.equal(marginTable(note(sheet('a', { results: [] }))), '');
});

test('one name with two values is told, and equal values are not', () => {
  const p = (id: string, v: string) => sheet(id, { inputs: [{ k: 'MEOP (MPa)', v }, { k: 'Material', v: id }, { k: 'Bore [2]', v }] });
  assert.deepEqual(unequal([p('a', '10'), p('b', '12'), p('c', '10')]), [{ k: 'MEOP (MPa)', at: [{ sheet: 1, v: '10' }, { sheet: 2, v: '12' }, { sheet: 3, v: '10' }] }]);
  assert.deepEqual(unequal([p('a', '10'), p('b', '10.0'), sheet('c', { inputs: [{ k: 'MEOP (MPa)', v: '' }] })]), []);
});

test('a sheet says when the values have changed since, and when the calculator gives another result', () => {
  assert.deepEqual(differ([{ k: 'p', v: '10' }, { k: 'Gone', v: '1' }, { k: 'same', v: '1' }], [{ k: 'p', v: '' }, { k: 'New', v: '2' }, { k: 'same', v: '1' }]), [{ k: 'p', was: '10', now: 'blank' }, { k: 'Gone', was: '1', now: 'not shown' }, { k: 'New', was: 'not shown', now: '2' }]);
  assert.deepEqual(differ([{ k: 'wall', v: '2 mm', d: 'burst governs' }], [{ k: 'wall', v: '2 mm', d: 'proof governs' }]), [{ k: 'wall', was: 'burst governs', now: 'proof governs' }]);
  const later = sheet('a', { later: { state: {}, diff: [{ k: 'MEOP', was: '10', now: '12' }] } }), at = '2026-05-03T00:00:00.000Z';
  assert.deepEqual(standing(later), [{ bad: true, text: 'Made with values that have changed since. MEOP: 10 → 12.' }]); assert.deepEqual(standing(sheet('a')), []);
  assert.deepEqual(standing(sheet('a', { checked: { at, diff: [] } })), [{ bad: false, text: 'Worked out again on 3 May 2026: the same results.' }]); assert.match(standing(sheet('a', { checked: { at, diff: [{ k: 'wall', was: '1', now: '2' }] } }))[0].text, /other results now.*wall: 1 → 2/);
  const d = doc(note(later)); assert.ok(d[0].includes('MEOP: 10 → 12') && d[1].includes('class="nd-now bad">Made with values')); // on the contents page and on the sheet
});

test('a sheet moves up and down, and stops at the ends', () => {
  const l = ['a', 'b', 'c'].map((x) => sheet(x)), ids = (x: NoteSheet[]) => x.map((s) => s.id).join('');
  assert.deepEqual([ids(move(l, 'a', 1)), ids(move(l, 'c', -1)), ids(move(l, 'a', -1)), ids(move(l, 'c', 1)), ids(move(l, 'x', 1)), ids(move(l, 'a', 9))], ['bac', 'acb', 'abc', 'abc', 'abc', 'bca']); assert.equal(ids(l), 'abc');
});

test('the file has a plain name', () => { assert.equal(fileName(note()), 'DN-7-Case-300-rev-B'); assert.equal(fileName(emptyNote()), 'design-note'); assert.equal(fileName({ ...emptyNote(), title: '../../a:b*' }), 'a-b'); });
