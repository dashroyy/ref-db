import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sheetHtml, type Sheet } from '../src/lib/calcsheet.ts';

const base: Sheet = {
  title: 'Case <sizing>', page: 'Case sizing', url: 'https://x.test/a/?calc=pv&set=p~12.pf~1.1', date: '1 May 2026',
  inputs: [{ k: 'MEOP', v: '12' }, { k: 'Yield factor', v: '' }], results: [{ k: 'Minimum wall', v: '1.654 mm', d: 'burst governs' }],
  notes: [{ text: 'It bursts & does not leak', bad: true }], method: 'Membrane only.',
};

test('the sheet has every input, result and note, the date, and the link to the case', () => {
  const h = sheetHtml(base);
  for (const x of ['MEOP', '>12<', 'Minimum wall', '1.654 mm', '<small>burst governs</small>', '1 May 2026', 'Membrane only.', 'class="bad"', 'Prepared by', 'Checked by']) assert.ok(h.includes(x), x);
  assert.ok(h.includes('href="https://x.test/a/?calc=pv&amp;set=p~12.pf~1.1"'));
  assert.match(h, /Yield factor<\/th><td><span class="cs-no">blank/); // an empty field is said, so that a checker sees it
});

test('text from the page cannot become markup', () => {
  const h = sheetHtml(base); assert.ok(h.includes('Case &lt;sizing>') && h.includes('It bursts &amp; does not leak') && !h.includes('<sizing>'));
});

test('formulas stand under their heading once, and a comparison needs two saved cases', () => {
  const c = (name: string, p: string) => ({ name, state: {}, inputs: [{ k: 'MEOP', v: p }], results: [{ k: 'Minimum wall', v: `${p} mm` }] });
  const h = sheetHtml({ ...base, formulas: [{ under: 'Hoop', html: '<i>1</i>' }, { under: 'Hoop', html: '<i>2</i>' }], cases: [c('A', '10'), c('B', '12')] });
  assert.equal(h.split('<h3>Hoop</h3>').length, 2); assert.ok(h.includes('<i>1</i><i>2</i>') && h.includes('Saved cases') && h.includes('<td>10 mm</td><td>12 mm</td>'));
  assert.ok(!sheetHtml({ ...base, cases: [c('A', '10')] }).includes('Saved cases')); assert.ok(!sheetHtml(base).includes('Formulas of the page'));
});
