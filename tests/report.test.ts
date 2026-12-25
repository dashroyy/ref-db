import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ISSUES, LONGEST, bodyOf, issueUrl, titleOf, type Report } from '../src/lib/report.ts';

const tool: Report = {
  kind: 'Calculator', name: 'Case sizing', page: 'https://rocketengdatabase.com/motor/case-sizing/', link: 'https://rocketengdatabase.com/motor/case-sizing/?calc=pv&set=p~12.5',
  values: [['Filled in', [{ k: 'Pressure (MPa)', v: '12.5' }, { k: 'Weld efficiency', v: '' }]], ['Results', [{ k: 'Wall', v: '4.27 mm', d: 'thin wall' }]]],
};

test('a report has the page, the name of the tool and each value, and opens as a new issue of this repository', () => {
  const body = bodyOf(tool), { url, whole } = issueUrl(titleOf(tool), body), u = new URL(url);
  for (const t of ['What is wrong?', `Page: ${tool.page}`, 'Calculator: Case sizing', `With these values: ${tool.link}`, 'Pressure (MPa): 12.5', 'Weld efficiency: blank', 'Wall: 4.27 mm (thin wall)']) assert.ok(body.includes(t), t);
  assert.ok(whole); assert.equal(`${u.origin}${u.pathname}`, 'https://github.com/dashroyy/ref-db/issues/new'); assert.equal(ISSUES, 'https://github.com/dashroyy/ref-db/issues/new');
  assert.equal(u.searchParams.get('title'), 'Error: Case sizing'); assert.equal(u.searchParams.get('body'), body); // what the reader sees is what GitHub gets
  assert.deepEqual([...u.searchParams.keys()], ['title', 'body']);
});

test('typed text cannot leave its block or its line: no mention, no markup, no second parameter', () => {
  const bad = '@someone ``` <img src=x onerror=alert(1)>\n# head & body=x #12', body = bodyOf({ ...tool, values: [['Filled in', [{ k: 'Name', v: bad }]]] }), lines = body.split('\n');
  assert.equal(lines.filter((l) => l.startsWith('```')).length, 2); assert.equal(body.split('```').length, 3);
  const at = lines.findIndex((l) => l.includes('@someone')); assert.ok(at > lines.indexOf('```') && at < lines.lastIndexOf('```')); assert.ok(lines[at].includes('body=x'));
  assert.equal(new URL(issueUrl('t & x=1', body).url).searchParams.get('body'), body); assert.equal(new URL(issueUrl('t & x=1', body).url).searchParams.get('title'), 't & x=1');
});

test('a long report is cut so that the address works, and it says so', () => {
  const many = Array.from({ length: 400 }, (_, i) => ({ k: `Row ${i + 1} (°C)`, v: '1234.5'.repeat(3) })), body = bodyOf({ ...tool, link: `${tool.page}?set=${'x'.repeat(5000)}`, values: [['Filled in', many]] });
  assert.ok(issueUrl(titleOf(tool), body).whole); assert.match(body, /\(\d+ more lines did not fit\)/); assert.ok(!body.includes('With these values')); assert.match(body, /Row 1 \(°C\)/);
  const own = issueUrl('A title', 'é'.repeat(LONGEST)); assert.equal(own.whole, false); assert.equal(own.url, `${ISSUES}?title=A%20title`); // the reader wrote too much: the box says to copy it
  assert.ok(titleOf({ ...tool, name: 'x'.repeat(500) }).length <= 120);
});

test('a table asks for the row, and a page has no list of values', () => {
  const t = bodyOf({ kind: 'Table', name: 'Dry film', detail: 'A, B', page: 'https://x.test/a/#dry' }); assert.match(t, /^Which row or value is wrong\?/); assert.ok(t.includes('Table: Dry film (A, B)')); assert.ok(!t.includes('```')); assert.equal(titleOf({ kind: 'Table', name: 'Dry film', detail: 'A, B', page: '' }), 'Error: Dry film');
  const p = bodyOf({ kind: 'Page', name: 'Fatigue', page: 'https://x.test/f/' }); assert.ok(p.endsWith('Page: https://x.test/f/'));
});
