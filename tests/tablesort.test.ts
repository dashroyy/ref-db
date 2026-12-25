import { test } from 'node:test';
import assert from 'node:assert/strict';
import { numberIn, sortedOrder } from '../src/lib/tablesort.ts';
import { THREAD_TABLES } from '../src/lib/threadtables.ts';
import { ORING_TABLES } from '../src/lib/oringtables.ts';

const sort = (c: string[], down = false) => sortedOrder(c, down).map((i) => c[i]);

test('the number of a cell: signs, thousands, fractions, ranges, and units behind it', () => {
  for (const [s, n] of [['≈ 1,250 MPa', 1250], ['−40 °C', -40], ['1/4-20', 0.25], ['1 1/2', 1.5], ['0.4 – 0.8', 0.4], ['< 3', 3], ['⌀25', 25], ['.5', 0.5], ['1e-6', 1e-6]] as const) assert.equal(numberIn(s), n, s);
  for (const s of ['M10x1.5', 'steel', '—', '']) assert.equal(numberIn(s), undefined, s);
});

test('numbers sort as numbers in both directions, and empty cells stay at the end', () => {
  assert.deepEqual(sort(['100', '—', '20', '3']), ['3', '20', '100', '—']);
  assert.deepEqual(sort(['100', '—', '20', '3'], true), ['100', '20', '3', '—']);
  assert.deepEqual(sort(['1/2-13', '1/4-20', '3/8-16']), ['1/4-20', '3/8-16', '1/2-13']);
  assert.deepEqual(sort(['10', 'by test', '2', '5'], true), ['10', '5', '2', 'by test']); // a word in a column of numbers
});

test('names sort as an engineer reads them, and equal rows keep their order', () => {
  assert.deepEqual(sort(['M10', 'M2', 'M1.6', 'm3']), ['M1.6', 'M2', 'm3', 'M10']);
  assert.deepEqual(sort(['M10x1.5', 'M2.5x0.45', 'M2x0.4', 'M10x1.25', 'M3x0.5']), ['M2x0.4', 'M2.5x0.45', 'M3x0.5', 'M10x1.25', 'M10x1.5']);
  assert.deepEqual(sort(['over 120 to 180', 'over 18 to 30', 'up to 3', 'over 80 to 120']), ['over 18 to 30', 'over 80 to 120', 'over 120 to 180', 'up to 3']);
  assert.deepEqual(sortedOrder(['a', 'b', 'a', 'b']), [0, 2, 1, 3]); assert.deepEqual(sortedOrder(['a', 'b', 'a', 'b'], true), [1, 3, 0, 2]);
});

test('the sizes of a standard sort as the standard prints them: numbered inch sizes, dash numbers, pipe threads', () => {
  const c = ['1/4-20', '#10-32', '1 1/4-7', '4-40', '1-8']; assert.deepEqual(sortedOrder(c, false, true).map((i) => c[i]), ['4-40', '#10-32', '1/4-20', '1-8', '1 1/4-7']);
  assert.deepEqual(sort(['G 1', 'G 1/8', 'G 1 1/2', 'G 1/2', 'G 2']), ['G 1/8', 'G 1/2', 'G 1', 'G 1 1/2', 'G 2']);
  assert.deepEqual(sortedOrder(['-210', '-001', '-013'], false, true), [1, 2, 0]); // names of O-rings
  assert.deepEqual(sortedOrder(['-20', '-54', '-40'], false, false), [1, 2, 0]); // temperatures
  for (const key of ['drilli', 'b180', 'boss', 'r900', 'flare', 'g', 'r', 'as568', 'spring', 'buttin']) {
    const c = [...THREAD_TABLES, ...ORING_TABLES].find((t) => t.key === key)!.rows.map((r) => String(r[0])), size = (s: string) => s.replace(/^(#?[\d /]+)-.*/, '$1');
    assert.deepEqual(sortedOrder(c, false, true).map((i) => size(c[i])), c.map(size), key);
  }
});
